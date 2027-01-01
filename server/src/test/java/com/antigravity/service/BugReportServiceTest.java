package com.antigravity.service;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import com.antigravity.service.BugReportService.BugReportSubmitRequest;
import com.antigravity.service.BugReportService.GithubUserLookupResult;
import com.antigravity.service.BugReportService.HttpResponse;
import com.antigravity.service.BugReportService.HttpTransport;
import com.antigravity.service.BugReportService.ScreenshotAttachment;
import com.antigravity.service.BugReportService.ScrubbedLogsResult;
import com.antigravity.service.BugReportService.SubmitOutcome;
import java.io.File;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.Collections;
import org.junit.After;
import org.junit.Before;
import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;

public class BugReportServiceTest {

  @Rule public TemporaryFolder tempFolder = new TemporaryFolder();

  private String originalAppDataDir;
  private String originalRelayProp;

  @Before
  public void setUp() {
    originalAppDataDir = System.getProperty("app.data.dir");
    originalRelayProp = System.getProperty("rc2.bugReportRelay");
  }

  @After
  public void tearDown() {
    if (originalAppDataDir != null) {
      System.setProperty("app.data.dir", originalAppDataDir);
    } else {
      System.clearProperty("app.data.dir");
    }
    if (originalRelayProp != null) {
      System.setProperty("rc2.bugReportRelay", originalRelayProp);
    } else {
      System.clearProperty("rc2.bugReportRelay");
    }
  }

  @Test
  public void testScrubLogText_RemovesPiiWhilePreservingVersions() {
    String raw =
        "2026-12-15 INFO Starting RaceCoordinator 1.2.0 on macOS\n"
            + "2026-12-15 INFO Data dir: /Users/alice/Library/Application Support/rc\n"
            + "2026-12-15 INFO Linux path: /home/bob/rc/data\n"
            + "2026-12-15 INFO Win path: C:\\Users\\Charlie\\AppData\\Local\\rc\n"
            + "2026-12-15 WARN [CLIENT 192.168.1.45#abc123] Socket timeout on 10.0.0.12\n"
            + "2026-12-15 INFO Localhost 127.0.0.1 kept\n"
            + "2026-12-15 ERROR Contact driver@example.com failed auth Bearer secretToken123 github_pat_123456\n";

    String scrubbed = BugReportService.scrubLogText(raw);

    assertTrue(scrubbed.contains("RaceCoordinator 1.2.0"));
    assertTrue(scrubbed.contains("/Users/<redacted>/Library"));
    assertFalse(scrubbed.contains("alice"));
    assertTrue(scrubbed.contains("/home/<redacted>/rc"));
    assertFalse(scrubbed.contains("bob"));
    assertTrue(scrubbed.contains("C:\\Users\\<redacted>\\AppData"));
    assertFalse(scrubbed.contains("Charlie"));
    assertTrue(scrubbed.contains("[CLIENT <redacted>#abc123]"));
    assertFalse(scrubbed.contains("192.168.1.45"));
    assertFalse(scrubbed.contains("10.0.0.12"));
    assertTrue(scrubbed.contains("Localhost 127.0.0.1 kept"));
    assertFalse(scrubbed.contains("driver@example.com"));
    assertTrue(scrubbed.contains("<redacted-email>"));
    assertFalse(scrubbed.contains("secretToken123"));
    assertFalse(scrubbed.contains("github_pat_123456"));
  }

  @Test
  public void testGetScrubbedLogs_ReadsTailAndScrubs() throws Exception {
    File dir = tempFolder.newFolder("app_data");
    System.setProperty("app.data.dir", dir.getAbsolutePath());
    File logFile = new File(dir, "racecoordinator.log");
    String content =
        "2026-12-15 INFO Boot\n" + "2026-12-15 ERROR Failed loading /Users/dave/track.db\n";
    Files.write(logFile.toPath(), content.getBytes(StandardCharsets.UTF_8));

    BugReportService service = new BugReportService();
    ScrubbedLogsResult result = service.getScrubbedLogs();

    assertTrue(result.available);
    assertEquals(2, result.lineCount);
    assertTrue(result.logs.contains("/Users/<redacted>/track.db"));
    assertFalse(result.logs.contains("/Users/dave"));
  }

  @Test
  public void testGetScrubbedLogs_MissingFileReturnsUnavailable() throws Exception {
    File dir = tempFolder.newFolder("empty_data");
    System.setProperty("app.data.dir", dir.getAbsolutePath());

    BugReportService service = new BugReportService();
    ScrubbedLogsResult result = service.getScrubbedLogs();

    assertFalse(result.available);
    assertEquals("", result.logs);
    assertEquals(0, result.lineCount);
  }

  @Test
  public void testGetScrubbedLogs_PrependsRolledSessionLogsChronologicallyAndScrubs()
      throws Exception {
    File dir = tempFolder.newFolder("rolled_logs");
    System.setProperty("app.data.dir", dir.getAbsolutePath());

    File oldestRolled = new File(dir, "racecoordinator.2026-12-31_20-00-00_session.log");
    File previousRolled = new File(dir, "racecoordinator.2026-12-31_21-59-24_session.log");
    File activeLog = new File(dir, "racecoordinator.log");
    File unrelatedLog = new File(dir, "other-app.log");

    Files.write(
        oldestRolled.toPath(),
        "2026-12-31 20:00:01 INFO Oldest session /Users/alice/race.db\n"
            .getBytes(StandardCharsets.UTF_8));
    Files.write(
        previousRolled.toPath(),
        "2026-12-31 21:55:00 WARN Track call on D12 for driver@example.com\n"
            .getBytes(StandardCharsets.UTF_8));
    Files.write(
        activeLog.toPath(),
        "2026-12-31 22:00:35 INFO Paused state entered\n".getBytes(StandardCharsets.UTF_8));
    Files.write(unrelatedLog.toPath(), "SHOULD_NOT_APPEAR\n".getBytes(StandardCharsets.UTF_8));

    long now = System.currentTimeMillis();
    oldestRolled.setLastModified(now - 20_000L);
    previousRolled.setLastModified(now - 10_000L);
    activeLog.setLastModified(now);

    BugReportService service = new BugReportService();
    ScrubbedLogsResult result = service.getScrubbedLogs();

    assertTrue(result.available);
    assertFalse(result.logs.contains("SHOULD_NOT_APPEAR"));
    assertFalse(result.logs.contains("alice"));
    assertFalse(result.logs.contains("driver@example.com"));
    assertTrue(result.logs.contains("/Users/<redacted>/race.db"));
    assertTrue(result.logs.contains("<redacted-email>"));

    int idxOldest = result.logs.indexOf("--- Log file: " + oldestRolled.getName() + " ---");
    int idxPrevious = result.logs.indexOf("--- Log file: " + previousRolled.getName() + " ---");
    int idxActive = result.logs.indexOf("--- Log file: racecoordinator.log ---");
    assertTrue(idxOldest >= 0);
    assertTrue(idxPrevious > idxOldest);
    assertTrue(idxActive > idxPrevious);
    assertTrue(result.logs.indexOf("Paused state entered") > idxActive);
  }

  @Test
  public void testGetScrubbedLogs_FallsBackToRolledLogWhenActiveLogIsMissing() throws Exception {
    File dir = tempFolder.newFolder("missing_active");
    System.setProperty("app.data.dir", dir.getAbsolutePath());

    File rolled = new File(dir, "racecoordinator.2026-12-31_0.log");
    Files.write(
        rolled.toPath(), "2026-12-31 21:55:00 INFO Rolled line\n".getBytes(StandardCharsets.UTF_8));

    BugReportService service = new BugReportService();
    ScrubbedLogsResult result = service.getScrubbedLogs();

    assertTrue(result.available);
    assertTrue(result.logs.contains("--- Log file: racecoordinator.2026-12-31_0.log ---"));
    assertTrue(result.logs.contains("Rolled line"));
  }

  @Test
  public void testGetScrubbedLogs_SupportsOver1500LinesAndRespectsMaxLineCap() throws Exception {
    File dir = tempFolder.newFolder("large_lines");
    System.setProperty("app.data.dir", dir.getAbsolutePath());

    File oldRolled = new File(dir, "racecoordinator.2026-12-31_20-00-00_session.log");
    Files.write(oldRolled.toPath(), "OLD_ROLLED_LINE\n".getBytes(StandardCharsets.UTF_8));

    int totalLines = BugReportService.MAX_LOG_LINES + 500;
    StringBuilder sb = new StringBuilder();
    for (int i = 0; i < totalLines; i++) {
      sb.append("line-").append(i).append('\n');
    }
    File activeLog = new File(dir, "racecoordinator.log");
    Files.write(activeLog.toPath(), sb.toString().getBytes(StandardCharsets.UTF_8));

    BugReportService service = new BugReportService();
    ScrubbedLogsResult result = service.getScrubbedLogs();

    assertTrue(result.available);
    assertEquals(BugReportService.MAX_LOG_LINES, result.lineCount);
    assertFalse(result.logs.contains("OLD_ROLLED_LINE"));
    assertFalse(result.logs.contains("line-499\n"));
    assertTrue(result.logs.contains("line-500\n"));
    assertTrue(result.logs.contains("line-" + (totalLines - 1)));
  }

  @Test
  public void testGetScrubbedLogs_StopsPullingOlderFilesWhenCharLimitIsReached() throws Exception {
    File dir = tempFolder.newFolder("char_cap");
    System.setProperty("app.data.dir", dir.getAbsolutePath());

    File olderRolled = new File(dir, "racecoordinator.2026-12-31_19-00-00_session.log");
    File newerRolled = new File(dir, "racecoordinator.2026-12-31_20-00-00_session.log");
    File activeLog = new File(dir, "racecoordinator.log");

    StringBuilder padLine = new StringBuilder();
    for (int i = 0; i < 400; i++) {
      padLine.append('x');
    }
    String chunkLine = padLine.toString();

    StringBuilder olderSb = new StringBuilder();
    for (int i = 0; i < 3000; i++) {
      olderSb.append("OLDER_").append(i).append('_').append(chunkLine).append('\n');
    }
    StringBuilder newerSb = new StringBuilder();
    for (int i = 0; i < 3000; i++) {
      newerSb.append("NEWER_").append(i).append('_').append(chunkLine).append('\n');
    }
    StringBuilder activeSb = new StringBuilder();
    for (int i = 0; i < 3000; i++) {
      activeSb.append("ACTIVE_").append(i).append('_').append(chunkLine).append('\n');
    }

    Files.write(olderRolled.toPath(), olderSb.toString().getBytes(StandardCharsets.UTF_8));
    Files.write(newerRolled.toPath(), newerSb.toString().getBytes(StandardCharsets.UTF_8));
    Files.write(activeLog.toPath(), activeSb.toString().getBytes(StandardCharsets.UTF_8));

    long now = System.currentTimeMillis();
    olderRolled.setLastModified(now - 20_000L);
    newerRolled.setLastModified(now - 10_000L);
    activeLog.setLastModified(now);

    BugReportService service = new BugReportService();
    ScrubbedLogsResult result = service.getScrubbedLogs();

    assertTrue(result.available);
    assertTrue(result.logs.length() <= BugReportService.MAX_LOG_CHARS);
    assertTrue(result.logs.contains("ACTIVE_2999_"));
    assertTrue(result.logs.contains("NEWER_2999_"));
    assertFalse(result.logs.contains("OLDER_0_"));
  }

  @Test
  public void testGetScrubbedLogs_CalculatesDurationAndTimestampsFromLogLines() throws Exception {
    File dir = tempFolder.newFolder("duration_logs");
    System.setProperty("app.data.dir", dir.getAbsolutePath());

    File rolled = new File(dir, "racecoordinator.2026-12-31_21-55-00_session.log");
    File active = new File(dir, "racecoordinator.log");

    Files.write(
        rolled.toPath(),
        ("2026-12-31 21:55:00.100 [main] INFO  com.antigravity.App - Started\n"
                + "non-timestamped continuation line\n")
            .getBytes(StandardCharsets.UTF_8));
    Files.write(
        active.toPath(),
        "2026-12-31 22:09:30.600 [Thread-1] INFO  com.antigravity.race.Race - Paused\n"
            .getBytes(StandardCharsets.UTF_8));

    long now = System.currentTimeMillis();
    rolled.setLastModified(now - 10_000L);
    active.setLastModified(now);

    BugReportService service = new BugReportService();
    ScrubbedLogsResult result = service.getScrubbedLogs();

    assertTrue(result.available);
    assertEquals(Long.valueOf(870L), result.durationSeconds);
    assertTrue(result.startTimeEpochMs != null && result.endTimeEpochMs != null);
    assertEquals(870_500L, result.endTimeEpochMs - result.startTimeEpochMs);
  }

  @Test
  public void testSubmitBugReport_PostsToRelayAndReturnsIssueInfo() {
    final String[] capturedUrl = new String[1];
    final String[] capturedBody = new String[1];
    HttpTransport transport =
        new HttpTransport() {
          @Override
          public HttpResponse postJson(String url, String jsonBody) {
            capturedUrl[0] = url;
            capturedBody[0] = jsonBody;
            return new HttpResponse(
                201,
                "{\"ok\":true,\"issueNumber\":77,\"issueUrl\":\"https://github.com/daufderheide/racecoordinator2/issues/77\",\"reportId\":\"abc\"}");
          }

          @Override
          public HttpResponse get(String url) {
            return new HttpResponse(200, "{}");
          }
        };

    System.setProperty("rc2.bugReportRelay", "https://custom.relay.dev/");
    BugReportService service = new BugReportService(transport, BugReportService.DEFAULT_RELAY_URL);

    BugReportSubmitRequest req = new BugReportSubmitRequest();
    req.title = "[Track Editor] -- Broken color picker";
    req.body = "### What happened?\nPicker fails.";
    req.includeLogs = true;
    req.logs = "Path /Users/tester/file.db";
    ScreenshotAttachment shot = new ScreenshotAttachment();
    shot.filename = "s1.png";
    shot.contentType = "image/png";
    shot.dataBase64 = "ZmFrZQ==";
    req.screenshots = Collections.singletonList(shot);

    SubmitOutcome outcome = service.submitBugReport(req);

    assertTrue(outcome.ok);
    assertEquals(201, outcome.statusCode);
    assertEquals(77, outcome.issueNumber);
    assertEquals("https://github.com/daufderheide/racecoordinator2/issues/77", outcome.issueUrl);
    assertEquals("https://custom.relay.dev/api/report", capturedUrl[0]);
    assertTrue(capturedBody[0].contains("/Users/<redacted>/file.db"));
    assertFalse(capturedBody[0].contains("/Users/tester"));
  }

  @Test
  public void testSubmitBugReport_RespectsOptOutAndHandlesNetworkError() {
    HttpTransport failingTransport =
        new HttpTransport() {
          @Override
          public HttpResponse postJson(String url, String jsonBody) throws IOException {
            throw new IOException("No internet");
          }

          @Override
          public HttpResponse get(String url) throws IOException {
            throw new IOException("No internet");
          }
        };

    BugReportService service = new BugReportService(failingTransport, "https://relay.example.com");
    BugReportSubmitRequest req = new BugReportSubmitRequest();
    req.title = "Title";
    req.body = "Body";
    req.includeLogs = false;

    SubmitOutcome outcome = service.submitBugReport(req);
    assertFalse(outcome.ok);
    assertEquals(502, outcome.statusCode);
    assertTrue(outcome.error.contains("No internet"));
  }

  @Test
  public void testSubmitBugReport_ValidatesRequiredFields() {
    BugReportService service = new BugReportService();
    BugReportSubmitRequest req = new BugReportSubmitRequest();
    req.title = "  ";
    req.body = "Details";

    SubmitOutcome outcome = service.submitBugReport(req);
    assertFalse(outcome.ok);
    assertEquals(400, outcome.statusCode);
  }

  @Test
  public void testLookupGithubUser_FoundAndNotFound() {
    HttpTransport transport =
        new HttpTransport() {
          @Override
          public HttpResponse postJson(String url, String jsonBody) {
            return new HttpResponse(200, "{}");
          }

          @Override
          public HttpResponse get(String url) {
            if (url.endsWith("username=daufderheide")) {
              return new HttpResponse(
                  200,
                  "{\"exists\":true,\"login\":\"daufderheide\",\"name\":\"Dave\",\"avatarUrl\":\"https://avatar\"}");
            }
            return new HttpResponse(404, "{\"exists\":false,\"error\":\"GitHub user not found\"}");
          }
        };

    BugReportService service = new BugReportService(transport, "https://relay.example.com");

    GithubUserLookupResult found = service.lookupGithubUser("@daufderheide");
    assertTrue(found.exists);
    assertEquals("daufderheide", found.login);
    assertEquals("Dave", found.name);
    assertEquals("https://avatar", found.avatarUrl);

    GithubUserLookupResult missing = service.lookupGithubUser("unknown-user");
    assertFalse(missing.exists);
    assertEquals(404, missing.statusCode);
  }
}
