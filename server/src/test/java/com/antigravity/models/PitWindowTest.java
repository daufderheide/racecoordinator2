package com.antigravity.models;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotEquals;

import org.junit.Test;

public class PitWindowTest {

  @Test
  public void testDefaultAndNullHandling() {
    PitWindow empty = new PitWindow();
    assertEquals(0.0, empty.getOpenValue(), 0.0001);
    assertEquals(0.0, empty.getCloseValue(), 0.0001);

    PitWindow nulled = new PitWindow(null, null);
    assertEquals(0.0, nulled.getOpenValue(), 0.0001);
    assertEquals(0.0, nulled.getCloseValue(), 0.0001);
    assertEquals(empty, nulled);
    assertEquals(empty.hashCode(), nulled.hashCode());
  }

  @Test
  public void testEqualityAndValues() {
    PitWindow w1 = new PitWindow(30.0, 90.0);
    PitWindow w2 = new PitWindow(30.0, 90.0);
    PitWindow w3 = new PitWindow(30.0, 100.0);
    assertEquals(30.0, w1.getOpenValue(), 0.0001);
    assertEquals(90.0, w1.getCloseValue(), 0.0001);
    assertEquals(w1, w1);
    assertEquals(w1, w2);
    assertEquals(w1.hashCode(), w2.hashCode());
    assertNotEquals(w1, w3);
    assertNotEquals(w1, "not a window");
  }
}
