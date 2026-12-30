package com.antigravity.util;

import java.util.Locale;
import java.util.Set;

/**
 * Shared helper for trimming leading/trailing whitespace from entity names and resolving unique
 * disambiguated names using the {@code _#} suffix convention.
 */
public final class NameNormalizer {

  private NameNormalizer() {}

  /** Returns {@code value.trim()} when non-null, or {@code null}. */
  public static String trim(String value) {
    return value == null ? null : value.trim();
  }

  /** Returns {@code value.trim()} when non-null, or {@code ""}. */
  public static String trimToEmpty(String value) {
    return value == null ? "" : value.trim();
  }

  /**
   * Trims {@code rawBase} (falling back to {@code fallbackBase} if empty) and, if its
   * case-insensitive form is already present in {@code takenLowerCase}, appends {@code _1}, {@code
   * _2}, ... until unique. Always adds the returned name's lower-case form to {@code
   * takenLowerCase}.
   */
  public static String claimUniqueUnderscoreName(
      String rawBase, Set<String> takenLowerCase, String fallbackBase) {
    String trimmed = trimToEmpty(rawBase);
    if (trimmed.isEmpty()) {
      trimmed = fallbackBase;
    }
    String lower = trimmed.toLowerCase(Locale.ROOT);
    if (!takenLowerCase.contains(lower)) {
      takenLowerCase.add(lower);
      return trimmed;
    }

    String stem = trimmed.replaceFirst("(_\\d+)$", "").trim();
    if (stem.isEmpty()) {
      stem = fallbackBase;
    }

    int counter = 1;
    while (true) {
      String candidate = stem + "_" + counter;
      String candidateLower = candidate.toLowerCase(Locale.ROOT);
      if (!takenLowerCase.contains(candidateLower)) {
        takenLowerCase.add(candidateLower);
        return candidate;
      }
      counter++;
    }
  }
}
