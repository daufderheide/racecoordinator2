package com.antigravity.util;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import java.util.HashSet;
import java.util.Set;
import org.junit.Test;

public class NameNormalizerTest {

  @Test
  public void testTrimAndTrimToEmpty() {
    assertNull(NameNormalizer.trim(null));
    assertEquals("Alice", NameNormalizer.trim("  Alice \t "));
    assertEquals("", NameNormalizer.trimToEmpty(null));
    assertEquals("", NameNormalizer.trimToEmpty("   "));
    assertEquals("Bob", NameNormalizer.trimToEmpty(" Bob "));
  }

  @Test
  public void testClaimUniqueUnderscoreName_UsesUnderscoreSuffixAndRespectsCase() {
    Set<String> taken = new HashSet<>();
    assertEquals("Dave", NameNormalizer.claimUniqueUnderscoreName("  Dave  ", taken, "Driver"));
    assertEquals("dave_1", NameNormalizer.claimUniqueUnderscoreName("dave", taken, "Driver"));
    assertEquals("Dave_2", NameNormalizer.claimUniqueUnderscoreName(" Dave ", taken, "Driver"));
    assertEquals("Dave_3", NameNormalizer.claimUniqueUnderscoreName("Dave_1", taken, "Driver"));
    assertTrue(taken.contains("dave_3"));
  }

  @Test
  public void testClaimUniqueUnderscoreName_EmptyFallsBackAndDisambiguates() {
    Set<String> taken = new HashSet<>();
    assertEquals("Driver", NameNormalizer.claimUniqueUnderscoreName("   ", taken, "Driver"));
    assertEquals("Driver_1", NameNormalizer.claimUniqueUnderscoreName(null, taken, "Driver"));
  }
}
