package com.antigravity.service;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;

import com.antigravity.context.DatabaseContext;
import com.antigravity.models.Car;
import com.antigravity.models.CarField;
import com.antigravity.models.CustomUI;
import com.antigravity.models.Driver;
import com.antigravity.models.DriverLabel;
import com.antigravity.models.Event;
import com.antigravity.models.Race;
import com.antigravity.models.Season;
import com.antigravity.models.Team;
import com.antigravity.models.Track;
import com.antigravity.repository.SqliteRepository;
import java.io.File;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import org.junit.After;
import org.junit.Before;
import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;

public class EntityNameNormalizerMigratorTest {

  @Rule public TemporaryFolder tempFolder = new TemporaryFolder();

  private DatabaseContext context;

  @Before
  public void setUp() throws Exception {
    String rootDir = tempFolder.newFolder("db_root").getAbsolutePath() + File.separator;
    context = new DatabaseContext("test_db", null, rootDir);
  }

  @After
  public void tearDown() {
    if (context != null && context.getConnection() != null) {
      try {
        context.getConnection().close();
      } catch (Exception ignored) {
      }
    }
  }

  @Test
  public void testMigrate_TrimsAndDisambiguatesWithUnderscoreSuffix() {
    SqliteRepository<Driver> driverRepo = new SqliteRepository<>(context, "drivers", Driver.class);
    // Dirty record comes BEFORE clean record; clean record must keep "Dave".
    driverRepo.insert(new Driver("  Dave ", "  D1 ", "d_dirty", null));
    driverRepo.insert(new Driver("Dave", "D1", "d_clean", null));
    driverRepo.insert(new Driver("   ", "  ", "d_empty", null));

    SqliteRepository<Team> teamRepo = new SqliteRepository<>(context, "teams", Team.class);
    teamRepo.insert(new Team("  Apex  ", null, Collections.emptyList(), "t1", null));

    SqliteRepository<Track> trackRepo = new SqliteRepository<>(context, "tracks", Track.class);
    trackRepo.insert(new Track.Builder().name("  Oval  ").entityId("tr1").build());

    SqliteRepository<Race> raceRepo = new SqliteRepository<>(context, "races", Race.class);
    raceRepo.insert(new Race.Builder().withName("  Sprint  ").withEntityId("r1").build());

    SqliteRepository<Event> eventRepo = new SqliteRepository<>(context, "events", Event.class);
    eventRepo.insert(new Event("  GP  ", "", 0.0, Collections.emptyList(), "e1", null));

    SqliteRepository<Season> seasonRepo = new SqliteRepository<>(context, "seasons", Season.class);
    seasonRepo.insert(new Season("  2026  ", 0, Collections.emptyList(), "s1", null));

    SqliteRepository<Car> carRepo = new SqliteRepository<>(context, "cars", Car.class);
    carRepo.insert(new Car.Builder().withName("  Porsche  ").withEntityId("c1").build());

    SqliteRepository<DriverLabel> labelRepo =
        new SqliteRepository<>(context, "driver_labels", DriverLabel.class);
    labelRepo.insert(
        new DriverLabel.Builder().withName("  Pro  ").withEntityId("l1").withColor("#fff").build());

    SqliteRepository<CarField> fieldRepo =
        new SqliteRepository<>(context, "car_fields", CarField.class);
    fieldRepo.insert(
        new CarField.Builder()
            .withName("  Tires  ")
            .withType(CarField.TYPE_CHOICE)
            .withOptions(Arrays.asList(" Soft ", "soft", "  ", "Medium "))
            .withEntityId("cf1")
            .build());

    SqliteRepository<CustomUI> uiRepo =
        new SqliteRepository<>(context, "custom_uis", CustomUI.class);
    uiRepo.insert(
        new CustomUI("  Custom  ", false, "{}", "[]", "{}", "{}", "{}", "{}", "ui1", null));
    uiRepo.insert(new CustomUI("Custom", false, "{}", "[]", "{}", "{}", "{}", "{}", "ui2", null));

    EntityNameNormalizerMigrator.migrate(context);

    Driver cleanDriver = driverRepo.findByEntityId("d_clean");
    Driver dirtyDriver = driverRepo.findByEntityId("d_dirty");
    Driver emptyDriver = driverRepo.findByEntityId("d_empty");
    assertNotNull(cleanDriver);
    assertNotNull(dirtyDriver);
    assertNotNull(emptyDriver);
    assertEquals("Dave", cleanDriver.getName());
    assertEquals("D1", cleanDriver.getNickname());
    assertEquals("Dave_1", dirtyDriver.getName());
    assertEquals("D1_1", dirtyDriver.getNickname());
    assertEquals("Driver", emptyDriver.getName());
    assertEquals("Driver", emptyDriver.getNickname());

    assertEquals("Apex", teamRepo.findByEntityId("t1").getName());
    assertEquals("Oval", trackRepo.findByEntityId("tr1").getName());
    assertEquals("Sprint", raceRepo.findByEntityId("r1").getName());
    assertEquals("GP", eventRepo.findByEntityId("e1").getName());
    assertEquals("2026", seasonRepo.findByEntityId("s1").getName());
    assertEquals("Porsche", carRepo.findByEntityId("c1").getName());
    assertEquals("Pro", labelRepo.findByEntityId("l1").getName());

    CarField migratedField = fieldRepo.findByEntityId("cf1");
    assertEquals("Tires", migratedField.getName());
    assertEquals(Arrays.asList("Soft", "Medium"), migratedField.getOptions());

    assertEquals("Custom", uiRepo.findByEntityId("ui2").getName());
    assertEquals("Custom_1", uiRepo.findByEntityId("ui1").getName());
  }

  @Test
  public void testBackfillDatabase_NormalizesLegacyDrivers() {
    SqliteRepository<Driver> driverRepo = new SqliteRepository<>(context, "drivers", Driver.class);
    driverRepo.insert(new Driver("  Leading", "Trailing  ", "d1", null));
    context.setSystemInfo("backfill_version", "1.2.5");

    new DatabaseInitializer().backfillDatabase(context);

    Driver migrated = driverRepo.findByEntityId("d1");
    assertNotNull(migrated);
    assertEquals("Leading", migrated.getName());
    assertEquals("Trailing", migrated.getNickname());
    assertEquals(
        DatabaseInitializer.CURRENT_BACKFILL_VERSION, context.getSystemInfo("backfill_version"));
    List<Driver> all = driverRepo.findAll();
    assertEquals(1, all.size());
  }
}
