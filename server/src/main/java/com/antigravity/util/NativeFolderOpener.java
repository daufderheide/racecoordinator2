package com.antigravity.util;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Locale;
import java.util.concurrent.TimeUnit;

/**
 * Cross-platform helper to open a directory in the native OS file manager (Windows Explorer, macOS
 * Finder, or Linux xdg-open).
 */
public class NativeFolderOpener {

  /** Interface for executing OS commands, allowing unit testing without launching GUI apps. */
  public interface CommandRunner {
    void runCommand(String[] command, boolean waitForSuccess) throws Exception;
  }

  private static CommandRunner commandRunner = new DefaultCommandRunner();

  /** Public setter to allow unit testing with mock command runners. */
  public static void setCommandRunner(CommandRunner runner) {
    commandRunner = runner != null ? runner : new DefaultCommandRunner();
  }

  /**
   * Returns true if opening a folder in a native desktop file manager is supported in the current
   * OS and environment.
   */
  public static boolean isSupported() {
    return isSupported(
        System.getProperty("os.name", ""),
        System.getenv("DISPLAY"),
        System.getenv("WAYLAND_DISPLAY"));
  }

  static boolean isSupported(String osName, String display, String waylandDisplay) {
    String os = osName != null ? osName.toLowerCase(Locale.ROOT) : "";
    if (os.contains("win") || os.contains("mac")) {
      return true;
    }
    return isNonEmpty(display) || isNonEmpty(waylandDisplay);
  }

  private static boolean isNonEmpty(String value) {
    return value != null && !value.trim().isEmpty();
  }

  /**
   * Builds the OS-specific command to open a directory in the native file manager.
   *
   * @param osName the operating system name
   * @param folderPath the directory path to open
   * @return array of command arguments
   */
  static String[] buildCommand(String osName, String folderPath) {
    String os = osName != null ? osName.toLowerCase(Locale.ROOT) : "";
    if (os.contains("win")) {
      return new String[] {"explorer.exe", folderPath};
    } else if (os.contains("mac")) {
      return new String[] {"open", folderPath};
    } else {
      return new String[] {"xdg-open", folderPath};
    }
  }

  /**
   * Opens the specified directory in the native OS file manager.
   *
   * @param folderPath the directory to open
   * @throws IOException if the folder is invalid, unsupported, or launching fails
   */
  public static void openFolder(Path folderPath) throws IOException {
    if (folderPath == null || !Files.exists(folderPath) || !Files.isDirectory(folderPath)) {
      throw new IOException("Target path is not an existing directory: " + folderPath);
    }
    if (!isSupported()) {
      throw new IOException("Desktop file manager is not available in this environment.");
    }

    String os = System.getProperty("os.name", "").toLowerCase(Locale.ROOT);
    String normalizedPath = folderPath.toAbsolutePath().normalize().toString();
    String[] command = buildCommand(os, normalizedPath);
    boolean waitForSuccess = !os.contains("win");

    try {
      commandRunner.runCommand(command, waitForSuccess);
    } catch (IOException e) {
      throw e;
    } catch (Exception e) {
      throw new IOException("Failed to open folder: " + e.getMessage(), e);
    }
  }

  static class DefaultCommandRunner implements CommandRunner {
    @Override
    public void runCommand(String[] command, boolean waitForSuccess) throws Exception {
      ProcessBuilder pb = new ProcessBuilder(command);
      pb.redirectErrorStream(true);
      Process process = pb.start();
      if (!waitForSuccess) {
        return;
      }

      boolean exited = process.waitFor(1000, TimeUnit.MILLISECONDS);
      if (exited && process.exitValue() != 0) {
        String output = readAll(process.getInputStream());
        throw new IOException(
            "Command exited with code "
                + process.exitValue()
                + (output.isEmpty() ? "" : ": " + output));
      }
    }

    private String readAll(InputStream stream) throws IOException {
      StringBuilder sb = new StringBuilder();
      try (BufferedReader reader =
          new BufferedReader(new InputStreamReader(stream, StandardCharsets.UTF_8))) {
        String line;
        while ((line = reader.readLine()) != null) {
          if (sb.length() > 0) {
            sb.append(' ');
          }
          sb.append(line.trim());
        }
      }
      return sb.toString();
    }
  }
}
