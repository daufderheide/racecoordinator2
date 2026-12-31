package com.antigravity.service;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import com.antigravity.context.DatabaseContext;
import com.antigravity.proto.AssetMessage;
import java.io.File;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import org.junit.After;
import org.junit.Before;
import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;

public class AssetFolderServiceTest {

  @Rule public TemporaryFolder tempFolder = new TemporaryFolder();

  private DatabaseContext databaseContext;
  private AssetService assetService;

  @Before
  public void setup() throws Exception {
    String rootDir = tempFolder.newFolder("db_root").getAbsolutePath() + File.separator;
    databaseContext = new DatabaseContext("test_db", null, rootDir);
    String assetsDir = tempFolder.newFolder("assets").getAbsolutePath();
    assetService = new AssetService(databaseContext, assetsDir);
  }

  @After
  public void teardown() throws IOException {
    if (databaseContext != null && databaseContext.getConnection() != null) {
      try {
        databaseContext.getConnection().close();
      } catch (Exception ignored) {
      }
    }
  }

  @Test
  public void testNormalizeFolderPath() {
    assertEquals("", AssetFolderService.normalizeFolderPath(null));
    assertEquals("", AssetFolderService.normalizeFolderPath("   "));
    assertEquals("", AssetFolderService.normalizeFolderPath("///"));
    assertEquals(
        "Defaults/Images/Flags",
        AssetFolderService.normalizeFolderPath(" /Defaults\\\\Images//Flags/ "));
  }

  @Test(expected = IllegalArgumentException.class)
  public void testNormalizeFolderPath_RejectsParentTraversal() {
    AssetFolderService.normalizeFolderPath("Defaults/../Secret");
  }

  @Test
  public void testCreateRenameDeleteFolderAndMoveAssets() throws Exception {
    List<String> created = assetService.createFolder("Custom/GT3/Cars");
    assertTrue(created.contains("Custom"));
    assertTrue(created.contains("Custom/GT3"));
    assertTrue(created.contains("Custom/GT3/Cars"));

    AssetMessage car1 =
        assetService.saveAsset(
            null, "car1.png", "image", "car1".getBytes(StandardCharsets.UTF_8), "Custom/GT3/Cars");
    AssetMessage snd1 =
        assetService.saveAsset(
            null, "horn.wav", "audio", "snd1".getBytes(StandardCharsets.UTF_8), "Custom/GT3");
    assertEquals("Custom/GT3/Cars", car1.getFolder());
    assertEquals("Custom/GT3", snd1.getFolder());

    List<String> renamed = assetService.renameFolder("Custom/GT3", "Custom/GTE");
    assertTrue(renamed.contains("Custom/GTE"));
    assertTrue(renamed.contains("Custom/GTE/Cars"));
    assertFalse(renamed.contains("Custom/GT3"));

    assertEquals(
        "Custom/GTE/Cars", assetService.getAssetById(car1.getModel().getEntityId()).getFolder());
    assertEquals(
        "Custom/GTE", assetService.getAssetById(snd1.getModel().getEntityId()).getFolder());

    // Delete with deleteAssets = false moves assets up to parent ("Custom")
    List<String> afterMoveUp = assetService.deleteFolder("Custom/GTE", false);
    assertFalse(afterMoveUp.contains("Custom/GTE"));
    assertFalse(afterMoveUp.contains("Custom/GTE/Cars"));
    assertEquals("Custom", assetService.getAssetById(car1.getModel().getEntityId()).getFolder());
    assertEquals("Custom", assetService.getAssetById(snd1.getModel().getEntityId()).getFolder());

    // Move one asset to a new folder and delete with deleteAssets = true
    assetService.moveAssets(
        Collections.singletonList(car1.getModel().getEntityId()), "TrashFolder");
    assertEquals(
        "TrashFolder", assetService.getAssetById(car1.getModel().getEntityId()).getFolder());

    assetService.deleteFolder("TrashFolder", true);
    assertNull(assetService.getAssetById(car1.getModel().getEntityId()));
    assertNotNull(assetService.getAssetById(snd1.getModel().getEntityId()));

    // Move remaining asset back to root
    assetService.moveAssets(Arrays.asList(snd1.getModel().getEntityId()), "");
    assertEquals("", assetService.getAssetById(snd1.getModel().getEntityId()).getFolder());
  }

  @Test(expected = IllegalArgumentException.class)
  public void testRenameFolder_RejectsCycleIntoDescendant() {
    assetService.createFolder("Defaults/Images");
    assetService.renameFolder("Defaults", "Defaults/Images/Nested");
  }

  @Test
  public void testDefaultFolderMappings() {
    assertEquals(
        "Defaults/Images/Helmets", AssetFolderService.getDefaultFolderForAssetId("default_black"));
    assertEquals(
        "Defaults/Images/Flags/Classic",
        AssetFolderService.getDefaultFolderForAssetId("default_flag_green"));
    assertEquals(
        "Defaults/Images/Flags/Neon",
        AssetFolderService.getDefaultFolderForAssetId("default_flag_neon_red"));
    assertEquals(
        "Defaults/Images/Flags/Animated",
        AssetFolderService.getDefaultFolderForAssetId("default_flag_waving_checkered"));
    assertEquals(
        "Defaults/Images/Flags/Animated",
        AssetFolderService.getDefaultFolderForAssetId("default_flag_neon_moving_green"));
    assertEquals(
        "Defaults/Images/Start Lights",
        AssetFolderService.getDefaultFolderForAssetId("default_start_red_on"));
    assertEquals(
        "Defaults/Images/Fuel Gauges",
        AssetFolderService.getDefaultFolderForAssetId("default_fuel_gauge"));
    assertEquals(
        "Defaults/Images/Fuel Gauges/Parts",
        AssetFolderService.getDefaultFolderForAssetId("default_fuel_dial_50"));
    assertEquals(
        "Defaults/Audio/Race Events",
        AssetFolderService.getDefaultFolderForAssetId("default_yellow_flag"));
    assertEquals(
        "Defaults/Audio/Countdown",
        AssetFolderService.getDefaultFolderForAssetId("default_countdown"));
    assertEquals(
        "Defaults/Audio/Timers & Laps",
        AssetFolderService.getDefaultFolderForAssetId("default_seconds_left_30"));
    assertEquals(
        "Defaults/Audio/Leaders & Records",
        AssetFolderService.getDefaultFolderForAssetId("default_best_lap"));
    assertEquals(
        "Defaults/Audio/Pit & Fuel",
        AssetFolderService.getDefaultFolderForAssetId("default_fuel_low"));
  }
}
