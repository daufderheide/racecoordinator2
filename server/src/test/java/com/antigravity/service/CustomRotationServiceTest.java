package com.antigravity.service;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertTrue;

import com.antigravity.context.DatabaseContext;
import com.antigravity.models.CustomRotationSet;
import com.antigravity.proto.AssetMessage;
import com.antigravity.proto.CustomHeat;
import com.antigravity.proto.CustomRotation;
import java.io.File;
import java.nio.file.Paths;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import org.junit.After;
import org.junit.Before;
import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;

public class CustomRotationServiceTest {

  @Rule public TemporaryFolder tempFolder = new TemporaryFolder();

  private DatabaseContext databaseContext;
  private AssetService assetService;

  @Before
  public void setUp() throws Exception {
    String rootDir = tempFolder.newFolder("db_root").getAbsolutePath() + File.separator;
    databaseContext = new DatabaseContext("test_db", null, rootDir);
    assetService =
        new AssetService(databaseContext, Paths.get(rootDir, "test_db", "assets").toString());
  }

  @After
  public void tearDown() {
    if (databaseContext != null && databaseContext.getConnection() != null) {
      try {
        databaseContext.getConnection().close();
      } catch (Exception ignored) {
      }
    }
  }

  @Test
  public void testMigrateFromAssetsPreservesIdAndRemovesFromAssets() {
    CustomHeat heat =
        CustomHeat.newBuilder().addAllDriverIndices(Arrays.asList(1, 2, 3, 4)).build();
    CustomRotation rot = CustomRotation.newBuilder().setNumDrivers(4).addHeats(heat).build();
    AssetMessage legacy =
        assetService.saveCustomRotation(
            "legacy-rot-id", "Legacy 4L", 4, Collections.singletonList(rot));
    assertEquals("legacy-rot-id", legacy.getModel().getEntityId());

    int migrated = CustomRotationService.migrateFromAssets(databaseContext);
    assertEquals(1, migrated);

    CustomRotationSet set =
        CustomRotationService.repository(databaseContext).findByEntityId("legacy-rot-id");
    assertNotNull(set);
    assertEquals("Legacy 4L", set.getName());
    assertEquals(4, set.getNumLanes());
    assertEquals(1, set.getCustomRotations().size());

    List<AssetMessage> remainingAssets = assetService.getAllAssets();
    assertTrue(
        remainingAssets.stream().noneMatch(a -> "custom_rotation".equalsIgnoreCase(a.getType())));

    // Resolving still finds it by id, name, or lane count
    assertNotNull(CustomRotationService.resolve(databaseContext, assetService, "legacy-rot-id", 4));
    assertNotNull(CustomRotationService.resolve(databaseContext, assetService, "Legacy 4L", 4));
    assertNotNull(CustomRotationService.resolve(databaseContext, assetService, null, 4));
  }
}
