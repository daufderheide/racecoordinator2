package com.antigravity.service;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.BufferedReader;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Paths;
import java.time.Duration;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.Comparator;
import java.util.Deque;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Collects and PII-scrubs diagnostic logs, then relays bug reports to the Cloudflare Bug Report
 * Relay so users can file public GitHub issues without personal GitHub credentials.
 */
public class BugReportService {

  private static final Logger logger = LoggerFactory.getLogger(BugReportService.class);
  private static final ObjectMapper OBJECT_MAPPER = new ObjectMapper();

  public static final String DEFAULT_RELAY_URL =
      "https://rc2-bug-report-relay.daufderh.workers.dev";
  public static final int MAX_LOG_LINES = 25_000;
  public static final int MAX_LOG_CHARS = 2 * 1024 * 1024;

  private static final Pattern MAC_HOME_PATTERN = Pattern.compile("(/Users/)([^/\\\\\\s:\"'<>]+)");
  private static final Pattern LINUX_HOME_PATTERN = Pattern.compile("(/home/)([^/\\\\\\s:\"'<>]+)");
  private static final Pattern WIN_HOME_PATTERN =
      Pattern.compile("([A-Za-z]:\\\\+Users\\\\+)([^\\\\/\\s:\"'<>]+)", Pattern.CASE_INSENSITIVE);
  private static final Pattern CLIENT_TAG_PATTERN =
      Pattern.compile("\\[CLIENT\\s+([^\\]#\\s]+)(#[^\\]]+)?\\]");
  private static final Pattern EMAIL_PATTERN =
      Pattern.compile("[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}");
  private static final Pattern BEARER_PATTERN =
      Pattern.compile("(Bearer\\s+)[A-Za-z0-9._~+/-]+=*", Pattern.CASE_INSENSITIVE);
  private static final Pattern GITHUB_TOKEN_PATTERN =
      Pattern.compile("(?:gh[pousr]_|github_pat_)[A-Za-z0-9_]+");
  private static final Pattern IPV4_PATTERN =
      Pattern.compile(
          "\\b(?:(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)\\.){3}(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)\\b");
  private static final Pattern LOG_TIMESTAMP_PATTERN =
      Pattern.compile("^(\\d{4}-\\d{2}-\\d{2} \\d{2}:\\d{2}:\\d{2}\\.\\d{3})\\b");
  private static final DateTimeFormatter LOG_TIMESTAMP_FORMATTER =
      DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss.SSS");

  public interface HttpTransport {
    HttpResponse postJson(String url, String jsonBody) throws IOException;

    HttpResponse get(String url) throws IOException;
  }

  public static final class HttpResponse {
    private final int status;
    private final String body;

    public HttpResponse(int status, String body) {
      this.status = status;
      this.body = body != null ? body : "";
    }

    public int getStatus() {
      return status;
    }

    public String getBody() {
      return body;
    }
  }

  private final HttpTransport transport;
  private final String defaultRelayUrl;

  public BugReportService() {
    this(new DefaultHttpTransport(), DEFAULT_RELAY_URL);
  }

  public BugReportService(HttpTransport transport, String defaultRelayUrl) {
    this.transport = transport;
    this.defaultRelayUrl = defaultRelayUrl != null ? defaultRelayUrl : DEFAULT_RELAY_URL;
  }

  public String resolveRelayUrl() {
    String prop = System.getProperty("rc2.bugReportRelay");
    if (prop != null && !prop.trim().isEmpty()) {
      return trimTrailingSlashes(prop.trim());
    }
    String env = System.getenv("RC2_BUG_REPORT_RELAY");
    if (env != null && !env.trim().isEmpty()) {
      return trimTrailingSlashes(env.trim());
    }
    return trimTrailingSlashes(defaultRelayUrl);
  }

  private static String trimTrailingSlashes(String url) {
    String result = url;
    while (result.endsWith("/")) {
      result = result.substring(0, result.length() - 1);
    }
    return result;
  }

  public File getLogFile() {
    String appDataDir = System.getProperty("app.data.dir");
    if (appDataDir != null && !appDataDir.isEmpty()) {
      return Paths.get(appDataDir, "racecoordinator.log").toFile();
    }
    return new File("racecoordinator.log");
  }

  private static final class LogChunk {
    final File file;
    final List<String> lines;

    LogChunk(File file, List<String> lines) {
      this.file = file;
      this.lines = lines;
    }
  }

  public ScrubbedLogsResult getScrubbedLogs() {
    File logFile = getLogFile();
    boolean activeExists = logFile.exists() && logFile.canRead();
    List<File> rolledFiles = findRolledLogFiles(logFile);
    if (!activeExists && rolledFiles.isEmpty()) {
      return new ScrubbedLogsResult("", 0, false);
    }

    int remainingLines = MAX_LOG_LINES;
    int remainingChars = MAX_LOG_CHARS;
    List<LogChunk> chunks = new ArrayList<LogChunk>();
    boolean anyReadSucceeded = false;

    if (activeExists) {
      try {
        List<String> activeLines = readTailLines(logFile, remainingLines, remainingChars, true);
        anyReadSucceeded = true;
        if (!activeLines.isEmpty()) {
          chunks.add(new LogChunk(logFile, activeLines));
          remainingLines -= activeLines.size();
          remainingChars -= joinedLength(activeLines);
        }
      } catch (IOException e) {
        logger.warn("Failed to read log file for bug report: {}", logFile.getName(), e);
      }
    }

    if (appendRolledChunks(logFile, rolledFiles, chunks, remainingLines, remainingChars)) {
      anyReadSucceeded = true;
    }

    if (!anyReadSucceeded) {
      return new ScrubbedLogsResult("", 0, false);
    }
    if (chunks.isEmpty()) {
      return new ScrubbedLogsResult("", 0, activeExists);
    }

    String joined = trimToMaxChars(joinLogChunks(logFile, chunks), MAX_LOG_CHARS);
    String scrubbed = scrubLogText(joined);
    int lineCount = scrubbed.isEmpty() ? 0 : scrubbed.split("\n", -1).length;
    return buildScrubbedLogsResult(scrubbed, lineCount, true);
  }

  private static ScrubbedLogsResult buildScrubbedLogsResult(
      String scrubbed, int lineCount, boolean available) {
    LocalDateTime firstTimestamp = null;
    LocalDateTime lastTimestamp = null;
    if (scrubbed != null && !scrubbed.isEmpty()) {
      String[] lines = scrubbed.split("\n", -1);
      for (String line : lines) {
        LocalDateTime parsed = parseLogTimestamp(line);
        if (parsed != null) {
          if (firstTimestamp == null) {
            firstTimestamp = parsed;
          }
          lastTimestamp = parsed;
        }
      }
    }

    if (firstTimestamp == null || lastTimestamp == null) {
      return new ScrubbedLogsResult(scrubbed, lineCount, available);
    }

    ZoneId zone = ZoneId.systemDefault();
    long startEpochMs = firstTimestamp.atZone(zone).toInstant().toEpochMilli();
    long endEpochMs = lastTimestamp.atZone(zone).toInstant().toEpochMilli();
    long durationSeconds =
        Math.max(0L, Duration.between(firstTimestamp, lastTimestamp).getSeconds());
    return new ScrubbedLogsResult(
        scrubbed, lineCount, available, durationSeconds, startEpochMs, endEpochMs);
  }

  private static LocalDateTime parseLogTimestamp(String line) {
    if (line == null || line.length() < 23) {
      return null;
    }
    Matcher matcher = LOG_TIMESTAMP_PATTERN.matcher(line);
    if (!matcher.find()) {
      return null;
    }
    try {
      return LocalDateTime.parse(matcher.group(1), LOG_TIMESTAMP_FORMATTER);
    } catch (DateTimeParseException e) {
      return null;
    }
  }

  private boolean appendRolledChunks(
      File activeLogFile,
      List<File> rolledFiles,
      List<LogChunk> chunks,
      int remainingLines,
      int remainingChars) {
    boolean anyReadSucceeded = false;
    for (File rolledFile : rolledFiles) {
      if (remainingLines <= 0 || remainingChars <= 0) {
        break;
      }
      String rolledHeader = formatLogHeader(rolledFile);
      boolean addingFirstRolledAlongsideActive =
          chunks.size() == 1 && chunks.get(0).file.equals(activeLogFile);
      int overheadLines = addingFirstRolledAlongsideActive ? 2 : 1;
      int overheadChars = rolledHeader.length() + 1 + (chunks.isEmpty() ? 0 : 1);
      if (addingFirstRolledAlongsideActive) {
        overheadChars += formatLogHeader(activeLogFile).length() + 1;
      }

      int availLines = remainingLines - overheadLines;
      int availChars = remainingChars - overheadChars;
      if (availLines <= 0 || availChars <= 0) {
        break;
      }

      try {
        List<String> rolledLines = readTailLines(rolledFile, availLines, availChars, false);
        anyReadSucceeded = true;
        if (!rolledLines.isEmpty()) {
          chunks.add(new LogChunk(rolledFile, rolledLines));
          remainingLines -= (rolledLines.size() + overheadLines);
          remainingChars -= (joinedLength(rolledLines) + overheadChars);
        }
      } catch (IOException e) {
        logger.warn("Failed to read rolled log file for bug report: {}", rolledFile.getName(), e);
      }
    }
    return anyReadSucceeded;
  }

  private static String joinLogChunks(File activeLogFile, List<LogChunk> newestFirstChunks) {
    List<LogChunk> chronological = new ArrayList<LogChunk>(newestFirstChunks);
    Collections.reverse(chronological);
    boolean includeHeaders =
        chronological.size() > 1 || !chronological.get(0).file.equals(activeLogFile);
    StringBuilder sb = new StringBuilder();
    for (LogChunk chunk : chronological) {
      if (sb.length() > 0) {
        sb.append('\n');
      }
      if (includeHeaders) {
        sb.append(formatLogHeader(chunk.file)).append('\n');
      }
      for (int i = 0; i < chunk.lines.size(); i++) {
        if (i > 0) {
          sb.append('\n');
        }
        sb.append(chunk.lines.get(i));
      }
    }
    return sb.toString();
  }

  private static String formatLogHeader(File file) {
    return "--- Log file: " + file.getName() + " ---";
  }

  private static int joinedLength(List<String> lines) {
    if (lines.isEmpty()) {
      return 0;
    }
    int len = lines.size() - 1;
    for (String line : lines) {
      len += line.length();
    }
    return len;
  }

  private static List<File> findRolledLogFiles(final File activeLogFile) {
    File parentDir = activeLogFile.getParentFile();
    if (parentDir == null) {
      parentDir = new File(".");
    }
    final String activeName = activeLogFile.getName();
    File[] matches =
        parentDir.listFiles(
            file -> {
              if (!file.isFile() || !file.canRead()) {
                return false;
              }
              String name = file.getName();
              return !name.equals(activeName)
                  && name.startsWith("racecoordinator.")
                  && name.endsWith(".log");
            });
    if (matches == null || matches.length == 0) {
      return Collections.emptyList();
    }
    List<File> rolled = new ArrayList<File>(Arrays.asList(matches));
    Collections.sort(
        rolled,
        new Comparator<File>() {
          @Override
          public int compare(File a, File b) {
            int byTime = Long.compare(b.lastModified(), a.lastModified());
            if (byTime != 0) {
              return byTime;
            }
            return b.getName().compareTo(a.getName());
          }
        });
    return rolled;
  }

  private static List<String> readTailLines(
      File file, int maxLines, int maxChars, boolean allowOversizedSingleLine) throws IOException {
    Deque<String> tail = new ArrayDeque<String>(Math.min(maxLines, 4096));
    int currentChars = 0;
    try (BufferedReader reader =
        new BufferedReader(
            new InputStreamReader(new FileInputStream(file), StandardCharsets.UTF_8))) {
      String line;
      while ((line = reader.readLine()) != null) {
        if (tail.size() >= maxLines) {
          String removed = tail.removeFirst();
          currentChars -= removed.length() + (tail.isEmpty() ? 0 : 1);
        }
        int addedChars = line.length() + (tail.isEmpty() ? 0 : 1);
        tail.addLast(line);
        currentChars += addedChars;
        while (currentChars > maxChars && tail.size() > 1) {
          String removed = tail.removeFirst();
          currentChars -= removed.length() + 1;
        }
      }
    }
    if (!allowOversizedSingleLine && tail.size() == 1 && currentChars > maxChars) {
      return Collections.emptyList();
    }
    return new ArrayList<String>(tail);
  }

  private static String trimToMaxChars(String text, int maxChars) {
    if (text == null || text.length() <= maxChars) {
      return text;
    }
    String sliced = text.substring(text.length() - maxChars);
    int firstNewline = sliced.indexOf('\n');
    if (firstNewline >= 0) {
      return sliced.substring(firstNewline + 1);
    }
    return sliced;
  }

  public static String scrubLogText(String raw) {
    if (raw == null || raw.isEmpty()) {
      return "";
    }
    String result = raw;
    result = MAC_HOME_PATTERN.matcher(result).replaceAll("$1<redacted>");
    result = LINUX_HOME_PATTERN.matcher(result).replaceAll("$1<redacted>");
    result = WIN_HOME_PATTERN.matcher(result).replaceAll("$1<redacted>");
    result = redactClientTags(result);
    result = EMAIL_PATTERN.matcher(result).replaceAll("<redacted-email>");
    result = BEARER_PATTERN.matcher(result).replaceAll("$1<redacted-token>");
    result = GITHUB_TOKEN_PATTERN.matcher(result).replaceAll("<redacted-token>");
    result = redactIpAddresses(result);
    return result;
  }

  private static String redactClientTags(String text) {
    Matcher m = CLIENT_TAG_PATTERN.matcher(text);
    StringBuffer sb = new StringBuffer();
    while (m.find()) {
      String suffix = m.group(2) != null ? m.group(2) : "";
      m.appendReplacement(sb, Matcher.quoteReplacement("[CLIENT <redacted>" + suffix + "]"));
    }
    m.appendTail(sb);
    return sb.toString();
  }

  private static String redactIpAddresses(String text) {
    Matcher m = IPV4_PATTERN.matcher(text);
    StringBuffer sb = new StringBuffer();
    while (m.find()) {
      String ip = m.group();
      if ("127.0.0.1".equals(ip) || "0.0.0.0".equals(ip) || "255.255.255.255".equals(ip)) {
        m.appendReplacement(sb, Matcher.quoteReplacement(ip));
      } else {
        m.appendReplacement(sb, "<redacted-ip>");
      }
    }
    m.appendTail(sb);
    return sb.toString();
  }

  public SubmitOutcome submitBugReport(BugReportSubmitRequest request) {
    if (request == null) {
      return SubmitOutcome.error(400, "Request body is required");
    }
    String title = request.title != null ? request.title.trim() : "";
    String body = request.body != null ? request.body.trim() : "";
    if (title.isEmpty()) {
      return SubmitOutcome.error(400, "Bug report title is required");
    }
    if (body.isEmpty()) {
      return SubmitOutcome.error(400, "Bug report description is required");
    }

    String logsToSend = "";
    if (request.includeLogs) {
      if (request.logs != null && !request.logs.trim().isEmpty()) {
        logsToSend = scrubLogText(request.logs);
      } else {
        logsToSend = getScrubbedLogs().logs;
      }
      logsToSend = trimToMaxChars(logsToSend, MAX_LOG_CHARS);
    }

    Map<String, Object> relayPayload = new HashMap<String, Object>();
    relayPayload.put("title", title);
    relayPayload.put("body", body);
    if (request.githubUsername != null && !request.githubUsername.trim().isEmpty()) {
      relayPayload.put("githubUsername", request.githubUsername.trim());
    }
    relayPayload.put("includeLogs", request.includeLogs);
    relayPayload.put("logs", logsToSend);
    relayPayload.put(
        "screenshots",
        request.screenshots != null ? request.screenshots : new ArrayList<ScreenshotAttachment>());

    String relayUrl = resolveRelayUrl() + "/api/report";
    try {
      String json = OBJECT_MAPPER.writeValueAsString(relayPayload);
      HttpResponse response = transport.postJson(relayUrl, json);
      JsonNode node = parseJsonOrNull(response.getBody());

      if (response.getStatus() >= 200 && response.getStatus() < 300 && node != null) {
        int issueNumber = node.path("issueNumber").asInt(0);
        String issueUrl = node.path("issueUrl").asText("");
        String reportId = node.path("reportId").asText("");
        return SubmitOutcome.success(response.getStatus(), issueNumber, issueUrl, reportId);
      }

      String errMsg =
          node != null && node.has("error")
              ? node.get("error").asText()
              : "Relay returned status " + response.getStatus();
      int status = response.getStatus() >= 400 ? response.getStatus() : 502;
      return SubmitOutcome.error(status, errMsg);
    } catch (IOException e) {
      logger.warn("Failed to submit bug report to relay {}", relayUrl, e);
      return SubmitOutcome.error(502, "Failed to reach bug report service: " + e.getMessage());
    }
  }

  public GithubUserLookupResult lookupGithubUser(String rawUsername) {
    String username = rawUsername != null ? rawUsername.trim().replaceFirst("^@+", "") : "";
    if (username.isEmpty()) {
      return GithubUserLookupResult.error(400, "Username is required");
    }
    try {
      String encoded = URLEncoder.encode(username, "UTF-8");
      String url = resolveRelayUrl() + "/api/github-user?username=" + encoded;
      HttpResponse response = transport.get(url);
      JsonNode node = parseJsonOrNull(response.getBody());
      if (response.getStatus() == 200 && node != null && node.path("exists").asBoolean(false)) {
        return GithubUserLookupResult.found(
            node.path("login").asText(username),
            node.path("name").asText(""),
            node.path("avatarUrl").asText(""));
      }
      String errMsg =
          node != null && node.has("error") ? node.get("error").asText() : "GitHub user not found";
      int status = response.getStatus() >= 400 ? response.getStatus() : 404;
      return GithubUserLookupResult.error(status, errMsg);
    } catch (IOException e) {
      logger.warn("Failed to lookup GitHub user {}", username, e);
      return GithubUserLookupResult.error(502, "Failed to verify GitHub username");
    }
  }

  private static JsonNode parseJsonOrNull(String text) {
    if (text == null || text.trim().isEmpty()) {
      return null;
    }
    try {
      return OBJECT_MAPPER.readTree(text);
    } catch (IOException e) {
      return null;
    }
  }

  private static final class DefaultHttpTransport implements HttpTransport {
    @Override
    public HttpResponse postJson(String urlString, String jsonBody) throws IOException {
      URL url = new URL(urlString);
      HttpURLConnection conn = (HttpURLConnection) url.openConnection();
      conn.setRequestMethod("POST");
      conn.setConnectTimeout(15_000);
      conn.setReadTimeout(30_000);
      conn.setDoOutput(true);
      conn.setRequestProperty("Content-Type", "application/json; charset=utf-8");
      conn.setRequestProperty("Accept", "application/json");
      byte[] payload = jsonBody.getBytes(StandardCharsets.UTF_8);
      try (OutputStream os = conn.getOutputStream()) {
        os.write(payload);
      }
      int status = conn.getResponseCode();
      InputStream stream = status >= 400 ? conn.getErrorStream() : conn.getInputStream();
      String body = readStream(stream);
      return new HttpResponse(status, body);
    }

    @Override
    public HttpResponse get(String urlString) throws IOException {
      URL url = new URL(urlString);
      HttpURLConnection conn = (HttpURLConnection) url.openConnection();
      conn.setRequestMethod("GET");
      conn.setConnectTimeout(10_000);
      conn.setReadTimeout(15_000);
      conn.setRequestProperty("Accept", "application/json");
      int status = conn.getResponseCode();
      InputStream stream = status >= 400 ? conn.getErrorStream() : conn.getInputStream();
      String body = readStream(stream);
      return new HttpResponse(status, body);
    }

    private static String readStream(InputStream stream) throws IOException {
      if (stream == null) {
        return "";
      }
      try (BufferedReader reader =
          new BufferedReader(new InputStreamReader(stream, StandardCharsets.UTF_8))) {
        StringBuilder sb = new StringBuilder();
        String line;
        while ((line = reader.readLine()) != null) {
          if (sb.length() > 0) {
            sb.append('\n');
          }
          sb.append(line);
        }
        return sb.toString();
      }
    }
  }

  public static class ScrubbedLogsResult {
    @JsonProperty("logs")
    public String logs;

    @JsonProperty("lineCount")
    public int lineCount;

    @JsonProperty("available")
    public boolean available;

    @JsonProperty("durationSeconds")
    public Long durationSeconds;

    @JsonProperty("startTimeEpochMs")
    public Long startTimeEpochMs;

    @JsonProperty("endTimeEpochMs")
    public Long endTimeEpochMs;

    public ScrubbedLogsResult() {}

    public ScrubbedLogsResult(String logs, int lineCount, boolean available) {
      this(logs, lineCount, available, null, null, null);
    }

    public ScrubbedLogsResult(
        String logs,
        int lineCount,
        boolean available,
        Long durationSeconds,
        Long startTimeEpochMs,
        Long endTimeEpochMs) {
      this.logs = logs;
      this.lineCount = lineCount;
      this.available = available;
      this.durationSeconds = durationSeconds;
      this.startTimeEpochMs = startTimeEpochMs;
      this.endTimeEpochMs = endTimeEpochMs;
    }
  }

  public static class ScreenshotAttachment {
    @JsonProperty("filename")
    public String filename;

    @JsonProperty("contentType")
    public String contentType;

    @JsonProperty("dataBase64")
    public String dataBase64;
  }

  public static class BugReportSubmitRequest {
    @JsonProperty("title")
    public String title;

    @JsonProperty("body")
    public String body;

    @JsonProperty("githubUsername")
    public String githubUsername;

    @JsonProperty("includeLogs")
    public boolean includeLogs = true;

    @JsonProperty("logs")
    public String logs;

    @JsonProperty("screenshots")
    public List<ScreenshotAttachment> screenshots;
  }

  public static class SubmitOutcome {
    @JsonProperty("ok")
    public boolean ok;

    @JsonProperty("statusCode")
    public int statusCode;

    @JsonProperty("issueNumber")
    public int issueNumber;

    @JsonProperty("issueUrl")
    public String issueUrl;

    @JsonProperty("reportId")
    public String reportId;

    @JsonProperty("error")
    public String error;

    public static SubmitOutcome success(
        int statusCode, int issueNumber, String issueUrl, String reportId) {
      SubmitOutcome o = new SubmitOutcome();
      o.ok = true;
      o.statusCode = statusCode;
      o.issueNumber = issueNumber;
      o.issueUrl = issueUrl;
      o.reportId = reportId;
      return o;
    }

    public static SubmitOutcome error(int statusCode, String error) {
      SubmitOutcome o = new SubmitOutcome();
      o.ok = false;
      o.statusCode = statusCode;
      o.error = error;
      return o;
    }
  }

  public static class GithubUserLookupResult {
    @JsonProperty("exists")
    public boolean exists;

    @JsonProperty("statusCode")
    public int statusCode;

    @JsonProperty("login")
    public String login;

    @JsonProperty("name")
    public String name;

    @JsonProperty("avatarUrl")
    public String avatarUrl;

    @JsonProperty("error")
    public String error;

    public static GithubUserLookupResult found(String login, String name, String avatarUrl) {
      GithubUserLookupResult r = new GithubUserLookupResult();
      r.exists = true;
      r.statusCode = 200;
      r.login = login;
      r.name = name;
      r.avatarUrl = avatarUrl;
      return r;
    }

    public static GithubUserLookupResult error(int statusCode, String error) {
      GithubUserLookupResult r = new GithubUserLookupResult();
      r.exists = false;
      r.statusCode = statusCode;
      r.error = error;
      return r;
    }
  }
}
