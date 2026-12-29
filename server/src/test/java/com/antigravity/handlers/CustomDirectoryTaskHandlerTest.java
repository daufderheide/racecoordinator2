package com.antigravity.handlers;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.antigravity.context.DatabaseContext;
import com.antigravity.service.ServerConfigService;
import com.antigravity.util.NativeDirectoryChooser;
import com.antigravity.util.NativeFolderOpener;
import io.javalin.Javalin;
import io.javalin.http.Context;
import java.io.File;
import java.nio.file.Files;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.After;
import org.junit.Before;
import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;
import org.mockito.ArgumentCaptor;

public class CustomDirectoryTaskHandlerTest {

  @Rule public TemporaryFolder tempFolder = new TemporaryFolder();

  private Javalin app;
  private ServerConfigService configService;
  private CustomDirectoryTaskHandler handler;
  private Context ctx;

  @Before
  public void setUp() {
    app = mock(Javalin.class);
    configService = mock(ServerConfigService.class);
    ctx = mock(Context.class);
    handler = new CustomDirectoryTaskHandler(app, configService);

    when(ctx.status(anyInt())).thenReturn(ctx);
  }

  @After
  public void tearDown() {
    NativeDirectoryChooser.setCommandRunner(null);
    NativeFolderOpener.setCommandRunner(null);
  }

  @Test
  public void testGetDirectories() {
    when(ctx.ip()).thenReturn("127.0.0.1");
    when(configService.getCustomUiDirectory()).thenReturn("/custom/ui");
    when(configService.getCustomWidgetDirectory()).thenReturn("/custom/widgets");

    ArgumentCaptor<Map<String, Object>> captor = ArgumentCaptor.forClass(Map.class);
    handler.getDirectories(ctx);

    verify(ctx).json(captor.capture());
    Map<String, Object> response = captor.getValue();
    assertEquals("/custom/ui", response.get("customUiDirectory"));
    assertEquals("/custom/widgets", response.get("customWidgetDirectory"));
    assertEquals(true, response.get("isLocalhost"));
  }

  @Test
  public void testSetDirectory_ValidPath() throws Exception {
    File folder = tempFolder.newFolder("my_widgets");
    CustomDirectoryTaskHandler.SetDirectoryRequest req =
        new CustomDirectoryTaskHandler.SetDirectoryRequest();
    req.type = "widgets";
    req.path = folder.getAbsolutePath();

    when(ctx.bodyAsClass(CustomDirectoryTaskHandler.SetDirectoryRequest.class)).thenReturn(req);

    ArgumentCaptor<Map<String, Object>> captor = ArgumentCaptor.forClass(Map.class);
    handler.setDirectory(ctx);

    verify(configService).setCustomWidgetDirectory(folder.getCanonicalPath());
    verify(ctx).json(captor.capture());
    assertEquals(true, captor.getValue().get("success"));
  }

  @Test
  public void testSetDirectory_InvalidPath() {
    CustomDirectoryTaskHandler.SetDirectoryRequest req =
        new CustomDirectoryTaskHandler.SetDirectoryRequest();
    req.type = "widgets";
    req.path = "/invalid/non_existent_folder_xyz_123";

    when(ctx.bodyAsClass(CustomDirectoryTaskHandler.SetDirectoryRequest.class)).thenReturn(req);

    handler.setDirectory(ctx);

    verify(ctx).status(400);
  }

  @Test
  public void testClearDirectory() {
    CustomDirectoryTaskHandler.ClearDirectoryRequest req =
        new CustomDirectoryTaskHandler.ClearDirectoryRequest();
    req.type = "ui";
    when(ctx.bodyAsClass(CustomDirectoryTaskHandler.ClearDirectoryRequest.class)).thenReturn(req);

    handler.clearDirectory(ctx);
    verify(configService).setCustomUiDirectory(null);

    req.type = "widgets";
    handler.clearDirectory(ctx);
    verify(configService).setCustomWidgetDirectory(null);
  }

  @Test
  public void testChooseFolder_RemoteBlocked() {
    when(ctx.ip()).thenReturn("192.168.1.100");

    handler.chooseFolder(ctx);
    verify(ctx).status(400);
  }

  @Test
  public void testChooseFolder_Success() throws Exception {
    File folder = tempFolder.newFolder("picked_widgets");
    when(ctx.ip()).thenReturn("127.0.0.1");

    CustomDirectoryTaskHandler.ChooseFolderRequest req =
        new CustomDirectoryTaskHandler.ChooseFolderRequest();
    req.type = "widgets";
    when(ctx.bodyAsClass(CustomDirectoryTaskHandler.ChooseFolderRequest.class)).thenReturn(req);

    NativeDirectoryChooser.setCommandRunner((cmd, timeout) -> folder.getAbsolutePath() + "\n");

    ArgumentCaptor<Map<String, Object>> captor = ArgumentCaptor.forClass(Map.class);
    handler.chooseFolder(ctx);

    verify(configService).setCustomWidgetDirectory(folder.getCanonicalPath());
    verify(ctx).json(captor.capture());
    assertEquals(true, captor.getValue().get("success"));
  }

  @Test
  public void testWidgetLifecycleAndDiscovery() throws Exception {
    File widgetRoot = tempFolder.newFolder("widgets_root");
    when(configService.getCustomWidgetDirectory()).thenReturn(widgetRoot.getAbsolutePath());

    // 1. Write widget files
    CustomDirectoryTaskHandler.WriteWidgetFileRequest writeReq =
        new CustomDirectoryTaskHandler.WriteWidgetFileRequest();
    writeReq.path = "sample/my-widget";
    writeReq.file = "widget.json";
    writeReq.content = "{\"id\":\"my-widget\"}";

    when(ctx.bodyAsClass(CustomDirectoryTaskHandler.WriteWidgetFileRequest.class))
        .thenReturn(writeReq);
    handler.writeWidgetFile(ctx);

    assertTrue(Files.exists(widgetRoot.toPath().resolve("sample/my-widget/widget.json")));

    // 2. Read widget file
    org.mockito.Mockito.reset(ctx);
    when(ctx.status(anyInt())).thenReturn(ctx);
    when(ctx.queryParam("path")).thenReturn("sample/my-widget");
    when(ctx.queryParam("file")).thenReturn("widget.json");
    handler.getWidgetFile(ctx);
    verify(ctx).result("{\"id\":\"my-widget\"}");

    // Also create an empty directory without widget.json (e.g. dopamine) to verify it is not
    // discovered
    Files.createDirectories(widgetRoot.toPath().resolve("empty_folder"));

    // 3. List discovered widgets
    org.mockito.Mockito.reset(ctx);
    when(ctx.status(anyInt())).thenReturn(ctx);
    ArgumentCaptor<List<CustomDirectoryTaskHandler.DiscoveredWidgetDirDto>> listCaptor =
        ArgumentCaptor.forClass(List.class);
    handler.listWidgets(ctx);
    verify(ctx).json(listCaptor.capture());

    List<CustomDirectoryTaskHandler.DiscoveredWidgetDirDto> discovered = listCaptor.getValue();
    assertEquals(1, discovered.size());
    assertEquals("my-widget", discovered.get(0).name);
    assertEquals("sample/my-widget", discovered.get(0).relativePath);
    assertEquals("sample", discovered.get(0).group);

    // 4. Delete widget directory
    org.mockito.Mockito.reset(ctx);
    when(ctx.status(anyInt())).thenReturn(ctx);
    CustomDirectoryTaskHandler.DeleteWidgetDirRequest delReq =
        new CustomDirectoryTaskHandler.DeleteWidgetDirRequest();
    delReq.path = "sample";
    when(ctx.bodyAsClass(CustomDirectoryTaskHandler.DeleteWidgetDirRequest.class))
        .thenReturn(delReq);

    handler.deleteWidgetDirectory(ctx);
    assertFalse(Files.exists(widgetRoot.toPath().resolve("sample")));
  }

  @Test
  public void testCustomUiFileOperations() throws Exception {
    File uiRoot = tempFolder.newFolder("ui_root");
    when(configService.getCustomUiDirectory()).thenReturn(uiRoot.getAbsolutePath());

    // 1. Append/create file
    CustomDirectoryTaskHandler.AppendCustomUiFileRequest appendReq =
        new CustomDirectoryTaskHandler.AppendCustomUiFileRequest();
    appendReq.filename = "raceday.component.html";
    appendReq.content = "<div>Custom Raceday</div>";
    when(ctx.bodyAsClass(CustomDirectoryTaskHandler.AppendCustomUiFileRequest.class))
        .thenReturn(appendReq);
    handler.appendCustomUiFile(ctx);

    // 2. Check hasCustomUiFiles
    org.mockito.Mockito.reset(ctx);
    when(ctx.status(anyInt())).thenReturn(ctx);
    ArgumentCaptor<Map<String, Object>> hasCaptor = ArgumentCaptor.forClass(Map.class);
    when(ctx.queryParam("filename")).thenReturn("raceday.component.html");
    handler.hasCustomUiFiles(ctx);
    verify(ctx).json(hasCaptor.capture());
    assertEquals(true, hasCaptor.getValue().get("exists"));

    // 3. Read custom UI file
    org.mockito.Mockito.reset(ctx);
    when(ctx.status(anyInt())).thenReturn(ctx);
    when(ctx.queryParam("filename")).thenReturn("raceday.component.html");
    handler.getCustomUiFile(ctx);
    verify(ctx).result("<div>Custom Raceday</div>");

    // 4. Delete custom UI file
    org.mockito.Mockito.reset(ctx);
    when(ctx.status(anyInt())).thenReturn(ctx);
    CustomDirectoryTaskHandler.DeleteCustomUiFileRequest delReq =
        new CustomDirectoryTaskHandler.DeleteCustomUiFileRequest();
    delReq.filename = "raceday.component.html";
    when(ctx.bodyAsClass(CustomDirectoryTaskHandler.DeleteCustomUiFileRequest.class))
        .thenReturn(delReq);
    handler.deleteCustomUiFile(ctx);

    assertFalse(Files.exists(uiRoot.toPath().resolve("raceday.component.html")));
  }

  @Test
  public void testPathTraversalBlocked() {
    File widgetRoot = tempFolder.getRoot();
    when(configService.getCustomWidgetDirectory()).thenReturn(widgetRoot.getAbsolutePath());

    when(ctx.queryParam("path")).thenReturn("../");
    when(ctx.queryParam("file")).thenReturn("etc/passwd");

    handler.getWidgetFile(ctx);
    verify(ctx).status(400);
  }

  @Test
  public void testHasWidgetFile() throws Exception {
    File widgetRoot = tempFolder.newFolder("widgets_check_root");
    when(configService.getCustomWidgetDirectory()).thenReturn(widgetRoot.getAbsolutePath());

    File sampleDir = new File(widgetRoot, "sample");
    sampleDir.mkdirs();
    File widgetJson = new File(sampleDir, "widget.json");
    Files.write(widgetJson.toPath(), "{}".getBytes());

    // 1. Existing file
    when(ctx.queryParam("path")).thenReturn("sample");
    when(ctx.queryParam("file")).thenReturn("widget.json");
    ArgumentCaptor<Map<String, Object>> captor = ArgumentCaptor.forClass(Map.class);
    handler.hasWidgetFile(ctx);
    verify(ctx).json(captor.capture());
    assertEquals(true, captor.getValue().get("exists"));

    // 2. Non-existent file
    org.mockito.Mockito.reset(ctx);
    when(ctx.status(anyInt())).thenReturn(ctx);
    when(ctx.queryParam("path")).thenReturn("sample");
    when(ctx.queryParam("file")).thenReturn("widget.css");
    captor = ArgumentCaptor.forClass(Map.class);
    handler.hasWidgetFile(ctx);
    verify(ctx).json(captor.capture());
    assertEquals(false, captor.getValue().get("exists"));

    // 3. Path traversal blocked
    org.mockito.Mockito.reset(ctx);
    when(ctx.status(anyInt())).thenReturn(ctx);
    when(ctx.queryParam("path")).thenReturn("../");
    when(ctx.queryParam("file")).thenReturn("etc/passwd");
    captor = ArgumentCaptor.forClass(Map.class);
    handler.hasWidgetFile(ctx);
    verify(ctx).json(captor.capture());
    assertEquals(false, captor.getValue().get("exists"));

    // 4. Missing file parameter
    org.mockito.Mockito.reset(ctx);
    when(ctx.status(anyInt())).thenReturn(ctx);
    when(ctx.queryParam("path")).thenReturn("sample");
    when(ctx.queryParam("file")).thenReturn("");
    captor = ArgumentCaptor.forClass(Map.class);
    handler.hasWidgetFile(ctx);
    verify(ctx).json(captor.capture());
    assertEquals(false, captor.getValue().get("exists"));
  }

  @Test
  public void testGetDirectories_RemoteAndHeadlessReasons() {
    when(ctx.ip()).thenReturn("192.168.1.50");
    ArgumentCaptor<Map<String, Object>> captor = ArgumentCaptor.forClass(Map.class);
    handler.getDirectories(ctx);
    verify(ctx).json(captor.capture());
    assertEquals(false, captor.getValue().get("isLocalhost"));
    assertEquals(false, captor.getValue().get("canOpenFolders"));
    assertEquals("NOT_LOCALHOST", captor.getValue().get("openFoldersUnavailableReason"));

    CustomDirectoryTaskHandler headlessHandler =
        new CustomDirectoryTaskHandler(app, configService) {
          @Override
          boolean isFolderOpeningSupported() {
            return false;
          }
        };
    org.mockito.Mockito.reset(ctx);
    when(ctx.status(anyInt())).thenReturn(ctx);
    when(ctx.ip()).thenReturn("127.0.0.1");
    captor = ArgumentCaptor.forClass(Map.class);
    headlessHandler.getDirectories(ctx);
    verify(ctx).json(captor.capture());
    assertEquals(true, captor.getValue().get("isLocalhost"));
    assertEquals(false, captor.getValue().get("canOpenFolders"));
    assertEquals("HEADLESS", captor.getValue().get("openFoldersUnavailableReason"));
  }

  @Test
  public void testOpenFolder_DatabaseRootAndInstallDir() throws Exception {
    File dbRoot = tempFolder.newFolder("db_root");
    File installRoot = tempFolder.newFolder("install_root");
    DatabaseContext dbContext = mock(DatabaseContext.class);
    when(dbContext.getDataRoot()).thenReturn(dbRoot.getAbsolutePath());

    CustomDirectoryTaskHandler dbHandler =
        new CustomDirectoryTaskHandler(app, configService, dbContext) {
          @Override
          boolean isFolderOpeningSupported() {
            return true;
          }
        };
    dbHandler.setInstallDirectoryOverride(installRoot.toPath());

    AtomicReference<String[]> capturedCmd = new AtomicReference<>();
    NativeFolderOpener.setCommandRunner((cmd, wait) -> capturedCmd.set(cmd));

    String prevOs = System.getProperty("os.name");
    try {
      System.setProperty("os.name", "Mac OS X");
      when(ctx.ip()).thenReturn("127.0.0.1");

      CustomDirectoryTaskHandler.OpenFolderRequest req =
          new CustomDirectoryTaskHandler.OpenFolderRequest();
      req.target = "database";
      when(ctx.bodyAsClass(CustomDirectoryTaskHandler.OpenFolderRequest.class)).thenReturn(req);

      ArgumentCaptor<Map<String, Object>> captor = ArgumentCaptor.forClass(Map.class);
      dbHandler.openFolder(ctx);
      verify(ctx).json(captor.capture());
      assertEquals(true, captor.getValue().get("success"));
      assertEquals(
          dbRoot.toPath().toAbsolutePath().normalize().toString(), captor.getValue().get("path"));
      assertEquals(dbRoot.toPath().toAbsolutePath().normalize().toString(), capturedCmd.get()[1]);

      org.mockito.Mockito.reset(ctx);
      when(ctx.status(anyInt())).thenReturn(ctx);
      when(ctx.ip()).thenReturn("127.0.0.1");
      req.target = "install";
      when(ctx.bodyAsClass(CustomDirectoryTaskHandler.OpenFolderRequest.class)).thenReturn(req);

      captor = ArgumentCaptor.forClass(Map.class);
      dbHandler.openFolder(ctx);
      verify(ctx).json(captor.capture());
      assertEquals(true, captor.getValue().get("success"));
      assertEquals(
          installRoot.toPath().toAbsolutePath().normalize().toString(),
          captor.getValue().get("path"));
      assertEquals(
          installRoot.toPath().toAbsolutePath().normalize().toString(), capturedCmd.get()[1]);
    } finally {
      System.setProperty("os.name", prevOs);
    }
  }

  @Test
  public void testOpenFolder_ValidationAndErrors() throws Exception {
    // 1. Remote blocked
    when(ctx.ip()).thenReturn("10.0.0.5");
    handler.openFolder(ctx);
    verify(ctx).status(400);

    // 2. Headless blocked
    CustomDirectoryTaskHandler headlessHandler =
        new CustomDirectoryTaskHandler(app, configService) {
          @Override
          boolean isFolderOpeningSupported() {
            return false;
          }
        };
    org.mockito.Mockito.reset(ctx);
    when(ctx.status(anyInt())).thenReturn(ctx);
    when(ctx.ip()).thenReturn("127.0.0.1");
    headlessHandler.openFolder(ctx);
    verify(ctx).status(400);

    // 3. Invalid target
    CustomDirectoryTaskHandler supportedHandler =
        new CustomDirectoryTaskHandler(app, configService) {
          @Override
          boolean isFolderOpeningSupported() {
            return true;
          }
        };
    org.mockito.Mockito.reset(ctx);
    when(ctx.status(anyInt())).thenReturn(ctx);
    when(ctx.ip()).thenReturn("127.0.0.1");
    CustomDirectoryTaskHandler.OpenFolderRequest badReq =
        new CustomDirectoryTaskHandler.OpenFolderRequest();
    badReq.target = "unknown";
    when(ctx.bodyAsClass(CustomDirectoryTaskHandler.OpenFolderRequest.class)).thenReturn(badReq);
    supportedHandler.openFolder(ctx);
    verify(ctx).status(400);

    // 4. Missing target directory
    org.mockito.Mockito.reset(ctx);
    when(ctx.status(anyInt())).thenReturn(ctx);
    when(ctx.ip()).thenReturn("127.0.0.1");
    supportedHandler.setInstallDirectoryOverride(
        tempFolder.getRoot().toPath().resolve("missing_dir"));
    CustomDirectoryTaskHandler.OpenFolderRequest installReq =
        new CustomDirectoryTaskHandler.OpenFolderRequest();
    installReq.target = "install";
    when(ctx.bodyAsClass(CustomDirectoryTaskHandler.OpenFolderRequest.class))
        .thenReturn(installReq);
    supportedHandler.openFolder(ctx);
    verify(ctx).status(404);

    // 5. Runner error returns 500
    File existingDir = tempFolder.newFolder("open_fail_dir");
    supportedHandler.setInstallDirectoryOverride(existingDir.toPath());
    NativeFolderOpener.setCommandRunner(
        (cmd, wait) -> {
          throw new RuntimeException("explorer failed");
        });
    String prevOs = System.getProperty("os.name");
    try {
      System.setProperty("os.name", "Mac OS X");
      org.mockito.Mockito.reset(ctx);
      when(ctx.status(anyInt())).thenReturn(ctx);
      when(ctx.ip()).thenReturn("127.0.0.1");
      when(ctx.bodyAsClass(CustomDirectoryTaskHandler.OpenFolderRequest.class))
          .thenReturn(installReq);
      supportedHandler.openFolder(ctx);
      verify(ctx).status(500);
    } finally {
      System.setProperty("os.name", prevOs);
    }
  }
}
