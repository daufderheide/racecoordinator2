package com.antigravity.util;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import java.io.File;
import java.io.IOException;
import java.nio.file.Path;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.After;
import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;

public class NativeFolderOpenerTest {

  @Rule public TemporaryFolder tempFolder = new TemporaryFolder();

  @After
  public void tearDown() {
    NativeFolderOpener.setCommandRunner(null);
  }

  @Test
  public void testIsSupported_WindowsAndMacAlwaysSupported() {
    assertTrue(NativeFolderOpener.isSupported("Windows 11", null, null));
    assertTrue(NativeFolderOpener.isSupported("Mac OS X", null, null));
  }

  @Test
  public void testIsSupported_LinuxRequiresDisplayOrWayland() {
    assertFalse(NativeFolderOpener.isSupported("Linux", null, null));
    assertFalse(NativeFolderOpener.isSupported("Linux", "   ", ""));
    assertTrue(NativeFolderOpener.isSupported("Linux", ":0", null));
    assertTrue(NativeFolderOpener.isSupported("Linux", null, "wayland-0"));
  }

  @Test
  public void testBuildCommand_AllPlatforms() {
    String[] winCmd = NativeFolderOpener.buildCommand("Windows 11", "C:\\Data");
    assertEquals("explorer.exe", winCmd[0]);
    assertEquals("C:\\Data", winCmd[1]);

    String[] macCmd = NativeFolderOpener.buildCommand("Mac OS X", "/Users/test/data");
    assertEquals("open", macCmd[0]);
    assertEquals("/Users/test/data", macCmd[1]);

    String[] linuxCmd = NativeFolderOpener.buildCommand("Linux", "/opt/rc2");
    assertEquals("xdg-open", linuxCmd[0]);
    assertEquals("/opt/rc2", linuxCmd[1]);
  }

  @Test
  public void testOpenFolder_Success() throws Exception {
    File dir = tempFolder.newFolder("db_root");
    AtomicReference<String[]> capturedCmd = new AtomicReference<>();
    AtomicBoolean capturedWait = new AtomicBoolean();
    NativeFolderOpener.setCommandRunner(
        (cmd, waitForSuccess) -> {
          capturedCmd.set(cmd);
          capturedWait.set(waitForSuccess);
        });

    String prevOs = System.getProperty("os.name");
    try {
      System.setProperty("os.name", "Mac OS X");
      NativeFolderOpener.openFolder(dir.toPath());
      assertEquals("open", capturedCmd.get()[0]);
      assertEquals(dir.toPath().toAbsolutePath().normalize().toString(), capturedCmd.get()[1]);
      assertTrue(capturedWait.get());

      System.setProperty("os.name", "Windows 11");
      NativeFolderOpener.openFolder(dir.toPath());
      assertEquals("explorer.exe", capturedCmd.get()[0]);
      assertFalse(capturedWait.get());
    } finally {
      System.setProperty("os.name", prevOs);
    }
  }

  @Test(expected = IOException.class)
  public void testOpenFolder_NonExistentThrows() throws Exception {
    Path missing = tempFolder.getRoot().toPath().resolve("does_not_exist");
    NativeFolderOpener.openFolder(missing);
  }

  @Test(expected = IOException.class)
  public void testOpenFolder_FileInsteadOfDirectoryThrows() throws Exception {
    File file = tempFolder.newFile("not_a_dir.txt");
    NativeFolderOpener.openFolder(file.toPath());
  }

  @Test(expected = IOException.class)
  public void testOpenFolder_RunnerFailurePropagatesAsIOException() throws Exception {
    File dir = tempFolder.newFolder("db_root");
    NativeFolderOpener.setCommandRunner(
        (cmd, waitForSuccess) -> {
          throw new RuntimeException("boom");
        });
    String prevOs = System.getProperty("os.name");
    try {
      System.setProperty("os.name", "Mac OS X");
      NativeFolderOpener.openFolder(dir.toPath());
    } finally {
      System.setProperty("os.name", prevOs);
    }
  }

  @Test
  public void testDefaultCommandRunner_SuccessAndNonZeroExit() throws Exception {
    NativeFolderOpener.DefaultCommandRunner runner = new NativeFolderOpener.DefaultCommandRunner();
    String os = System.getProperty("os.name", "").toLowerCase();
    if (os.contains("mac") || os.contains("linux")) {
      runner.runCommand(new String[] {"true"}, true);
      boolean threw = false;
      try {
        runner.runCommand(new String[] {"sh", "-c", "echo err_msg; exit 2"}, true);
      } catch (IOException e) {
        threw = true;
        assertTrue(e.getMessage().contains("exit"));
        assertTrue(e.getMessage().contains("err_msg"));
      }
      assertTrue(threw);
    }
  }
}
