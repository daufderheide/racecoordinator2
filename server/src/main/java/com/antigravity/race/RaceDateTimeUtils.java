package com.antigravity.race;

import java.time.Instant;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;

public final class RaceDateTimeUtils {
  private static final DateTimeFormatter DISPLAY_DATE_TIME_FORMATTER =
      DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");

  private RaceDateTimeUtils() {}

  public static String formatStartTime(String raw) {
    if (raw == null || raw.trim().isEmpty()) {
      return "";
    }
    String trimmed = raw.trim();
    try {
      OffsetDateTime odt = OffsetDateTime.parse(trimmed);
      return odt.format(DISPLAY_DATE_TIME_FORMATTER);
    } catch (Exception e1) {
      try {
        LocalDateTime ldt = LocalDateTime.parse(trimmed);
        return ldt.format(DISPLAY_DATE_TIME_FORMATTER);
      } catch (Exception e2) {
        try {
          Instant inst = Instant.parse(trimmed);
          return inst.atZone(ZoneId.systemDefault()).format(DISPLAY_DATE_TIME_FORMATTER);
        } catch (Exception e3) {
          try {
            LocalDateTime ldt = LocalDateTime.parse(trimmed, DISPLAY_DATE_TIME_FORMATTER);
            return ldt.format(DISPLAY_DATE_TIME_FORMATTER);
          } catch (Exception e4) {
            return trimmed;
          }
        }
      }
    }
  }

  public static String formatMillis(long millis) {
    if (millis <= 0) {
      return "";
    }
    try {
      return Instant.ofEpochMilli(millis)
          .atZone(ZoneId.systemDefault())
          .format(DISPLAY_DATE_TIME_FORMATTER);
    } catch (Exception e) {
      return "";
    }
  }

  public static String resolveStartTime(
      RaceStatistics statistics, List<Heat> heats, String fallbackStartTime) {
    if (statistics != null) {
      if (statistics.getStartTime() != null && !statistics.getStartTime().trim().isEmpty()) {
        return formatStartTime(statistics.getStartTime());
      }
      if (statistics.getStartMillis() > 0) {
        return formatMillis(statistics.getStartMillis());
      }
    }
    if (heats != null) {
      for (Heat h : heats) {
        if (h.getStatistics() != null) {
          if (h.getStatistics().getStartTime() != null
              && !h.getStatistics().getStartTime().trim().isEmpty()) {
            return formatStartTime(h.getStatistics().getStartTime());
          }
          if (h.getStatistics().getStartMillis() > 0) {
            return formatMillis(h.getStatistics().getStartMillis());
          }
        }
      }
    }
    if (fallbackStartTime != null && !fallbackStartTime.trim().isEmpty()) {
      return formatStartTime(fallbackStartTime);
    }
    return "";
  }
}
