package com.antigravity.handlers;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.antigravity.context.DatabaseContext;
import com.antigravity.models.CustomHeat;
import com.antigravity.models.CustomRotation;
import com.antigravity.models.CustomRotationSet;
import com.antigravity.repository.SqliteRepository;
import com.antigravity.service.CustomRotationService;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.javalin.Javalin;
import io.javalin.http.Context;
import java.io.File;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import org.junit.After;
import org.junit.Before;
import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;
import org.mockito.ArgumentCaptor;

public class CustomRotationTaskHandlerTest {

  @Rule public TemporaryFolder tempFolder = new TemporaryFolder();

  private DatabaseContext databaseContext;
  private CustomRotationTaskHandler handler;
  private SqliteRepository<CustomRotationSet> repository;
  private final ObjectMapper mapper = new ObjectMapper();

  @Before
  public void setUp() throws Exception {
    String rootDir = tempFolder.newFolder("db_root").getAbsolutePath() + File.separator;
    databaseContext = new DatabaseContext("test_db", null, rootDir);
    Javalin app = mock(Javalin.class);
    handler = new CustomRotationTaskHandler(databaseContext, app);
    repository = CustomRotationService.repository(databaseContext);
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

  private Context mockContext() {
    Context ctx = mock(Context.class);
    when(ctx.status(anyInt())).thenReturn(ctx);
    when(ctx.result(anyString())).thenReturn(ctx);
    return ctx;
  }

  @Test
  public void testCreateListGetUpdateDuplicateDelete() throws Exception {
    CustomHeat heat = new CustomHeat(Arrays.asList(1, 2, 3, 4), 0, false, 1);
    CustomRotation rotation = new CustomRotation(4, Collections.singletonList(heat), "Round 1");
    CustomRotationSet payload =
        new CustomRotationSet.Builder()
            .withName("  4-Lane Club  ")
            .withNumLanes(4)
            .withCustomRotations(Collections.singletonList(rotation))
            .build();

    Context createCtx = mockContext();
    when(createCtx.body()).thenReturn(mapper.writeValueAsString(payload));
    handler.createCustomRotation(createCtx);

    verify(createCtx).status(201);
    ArgumentCaptor<CustomRotationSet> createdCaptor =
        ArgumentCaptor.forClass(CustomRotationSet.class);
    verify(createCtx).json(createdCaptor.capture());
    CustomRotationSet created = createdCaptor.getValue();
    assertNotNull(created.getEntityId());
    assertEquals("4-Lane Club", created.getName());
    assertEquals(4, created.getNumLanes());

    // Duplicate name rejected with 409
    Context dupNameCtx = mockContext();
    when(dupNameCtx.body()).thenReturn(mapper.writeValueAsString(payload));
    handler.createCustomRotation(dupNameCtx);
    verify(dupNameCtx).status(409);

    // List returns created record
    Context listCtx = mockContext();
    handler.listCustomRotations(listCtx);
    ArgumentCaptor<Object> listCaptor = ArgumentCaptor.forClass(Object.class);
    verify(listCtx).json(listCaptor.capture());
    @SuppressWarnings("unchecked")
    List<CustomRotationSet> listed = (List<CustomRotationSet>) listCaptor.getValue();
    assertEquals(1, listed.size());
    assertEquals(created.getEntityId(), listed.get(0).getEntityId());

    // Get by id
    Context getCtx = mockContext();
    when(getCtx.pathParam("id")).thenReturn(created.getEntityId());
    handler.getCustomRotation(getCtx);
    verify(getCtx).json(org.mockito.ArgumentMatchers.any(CustomRotationSet.class));

    // Update
    CustomRotationSet updatePayload =
        CustomRotationSet.Builder.from(created).withName("Renamed 4-Lane").withNumLanes(6).build();
    Context updateCtx = mockContext();
    when(updateCtx.pathParam("id")).thenReturn(created.getEntityId());
    when(updateCtx.body()).thenReturn(mapper.writeValueAsString(updatePayload));
    handler.updateCustomRotation(updateCtx);
    CustomRotationSet reloaded = repository.findByEntityId(created.getEntityId());
    assertEquals("Renamed 4-Lane", reloaded.getName());
    assertEquals(6, reloaded.getNumLanes());

    // Duplicate endpoint creates a distinct copy
    Context copyCtx = mockContext();
    when(copyCtx.pathParam("id")).thenReturn(created.getEntityId());
    handler.duplicateCustomRotation(copyCtx);
    verify(copyCtx).status(201);
    ArgumentCaptor<CustomRotationSet> copyCaptor = ArgumentCaptor.forClass(CustomRotationSet.class);
    verify(copyCtx).json(copyCaptor.capture());
    CustomRotationSet copy = copyCaptor.getValue();
    assertEquals("Renamed 4-Lane (Copy)", copy.getName());
    assertTrue(!copy.getEntityId().equals(created.getEntityId()));

    // Delete
    Context deleteCtx = mockContext();
    when(deleteCtx.pathParam("id")).thenReturn(created.getEntityId());
    handler.deleteCustomRotation(deleteCtx);
    verify(deleteCtx).status(204);
    assertNull(repository.findByEntityId(created.getEntityId()));
  }

  @Test
  public void testEmptyNameReturnsBadRequest() throws Exception {
    CustomRotationSet emptyName = new CustomRotationSet.Builder().withName("   ").build();
    Context ctx = mockContext();
    when(ctx.body()).thenReturn(mapper.writeValueAsString(emptyName));
    handler.createCustomRotation(ctx);
    verify(ctx).status(400);
  }
}
