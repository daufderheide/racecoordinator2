export interface HeatSummaryColumnSettings {
  pos: boolean;
  driver: boolean;
  laps: boolean;
  bestLap: boolean;
  gap: boolean;
  avgLap: boolean;
  medianLap: boolean;
}

export interface ScalerCardDimensions {
  cardWidth: number;
  cardHeight: number;
  contentWidth: number;
  contentHeight: number;
}

export function calculateCardDimensions(
  containerWidth: number,
  containerHeight: number,
  cols: number,
  rows: number,
  scale: number,
): ScalerCardDimensions {
  const gridGap = 8;
  const safeCols = Math.max(1, cols);
  const safeRows = Math.max(1, rows);

  const cardWidth = Math.max(
    20,
    (containerWidth - (safeCols - 1) * gridGap) / safeCols,
  );
  const cardHeight = Math.max(
    20,
    (containerHeight - (safeRows - 1) * gridGap) / safeRows,
  );

  const padX = Math.round(12 * scale);
  const padY = Math.round(8 * scale);
  const cardGap = Math.round(3 * scale);
  const headerFont = Math.max(11, Math.min(20, Math.round(13 * scale)));
  const headerHeight = Math.round(headerFont * 1.2 + 4);

  const contentWidth = Math.max(20, cardWidth - padX);
  const contentHeight = Math.max(
    20,
    cardHeight - padY - cardGap - headerHeight,
  );

  return { cardWidth, cardHeight, contentWidth, contentHeight };
}

export function calculateOptimalSummaryHeaderFontSize(params: {
  contentWidth: number;
  contentHeight: number;
  scale: number;
  maxLanes: number;
  columns: HeatSummaryColumnSettings;
}): number {
  const { contentWidth, contentHeight, scale, maxLanes, columns } = params;
  if (contentWidth <= 0 || contentHeight <= 0) return 12;

  const totalRows = Math.max(1, maxLanes) + 1;
  const tableHeight = Math.max(20, contentHeight - 2);
  const rowHeight = tableHeight / totalRows;

  const vertPad = Math.max(2, Math.round(2 * scale));
  const maxFontH = Math.max(8, (rowHeight - vertPad) / 1.15);

  let explicitPct = 0;
  if (columns.pos) explicitPct += 0.14;
  if (columns.laps) explicitPct += 0.16;
  if (columns.bestLap) explicitPct += 0.28;
  if (columns.gap) explicitPct += 0.18;
  if (columns.avgLap) explicitPct += 0.24;
  if (columns.medianLap) explicitPct += 0.24;

  const driverPct = columns.driver ? Math.max(0.15, 1.0 - explicitPct) : 0;
  const totalPct = explicitPct + driverPct;
  const normFactor = totalPct > 1.0 ? 1.0 / totalPct : 1.0;

  const colPad = Math.max(4, Math.round(8 * scale));
  const limits: number[] = [maxFontH];

  const checkCol = (active: boolean, pct: number, headerChars: number) => {
    if (!active) return;
    const effectiveWidth = Math.max(
      10,
      contentWidth * pct * normFactor - colPad,
    );
    const maxFont = effectiveWidth / (headerChars * 0.68);
    limits.push(maxFont);
  };

  checkCol(columns.pos, 0.14, 3.2); // "POS"
  checkCol(columns.driver, driverPct, 6.0); // "DRIVER"
  checkCol(columns.laps, 0.16, 4.2); // "LAPS"
  checkCol(columns.bestLap, 0.28, 8.2); // "BEST LAP"
  checkCol(columns.gap, 0.18, 3.2); // "GAP"
  checkCol(columns.avgLap, 0.24, 7.2); // "AVG LAP"
  checkCol(columns.medianLap, 0.24, 10.2); // "MEDIAN LAP"

  const optimalFont = Math.min(...limits);
  return Math.max(8, Math.min(32, Math.floor(optimalFont)));
}

export function calculateOptimalSummaryRowFontSize(params: {
  contentWidth: number;
  contentHeight: number;
  scale: number;
  maxLanes: number;
  columns: HeatSummaryColumnSettings;
}): number {
  const { contentWidth, contentHeight, scale, maxLanes, columns } = params;
  if (contentWidth <= 0 || contentHeight <= 0) return 12;

  const totalRows = Math.max(1, maxLanes) + 1;
  const tableHeight = Math.max(20, contentHeight - 2);
  const rowHeight = tableHeight / totalRows;

  const vertPad = Math.max(2, Math.round(2 * scale));
  const maxFontH = Math.max(8, (rowHeight - vertPad) / 1.15);

  let totalChars = 0;
  let colCount = 0;
  if (columns.pos) {
    totalChars += 2.0; // rank is 1-2 digits
    colCount++;
  }
  if (columns.driver) {
    totalChars += 8.5;
    colCount++;
  }
  if (columns.laps) {
    totalChars += 4.0;
    colCount++;
  }
  if (columns.bestLap) {
    totalChars += 6.0;
    colCount++;
  }
  if (columns.gap) {
    totalChars += 6.0;
    colCount++;
  }
  if (columns.avgLap) {
    totalChars += 6.0;
    colCount++;
  }
  if (columns.medianLap) {
    totalChars += 6.0;
    colCount++;
  }
  if (colCount === 0) {
    totalChars = 10;
    colCount = 1;
  }

  const horizPadPerCol = Math.max(4, Math.round(8 * scale));
  const totalColPad = colCount * horizPadPerCol;
  const netWidthForText = Math.max(20, contentWidth - totalColPad);
  const maxFontW = netWidthForText / (totalChars * 0.56);

  const optimalFont = Math.min(maxFontH, maxFontW);
  return Math.max(8, Math.min(48, Math.floor(optimalFont)));
}

export function calculateOptimalSummaryFontSize(params: {
  contentWidth: number;
  contentHeight: number;
  scale: number;
  maxLanes: number;
  columns: HeatSummaryColumnSettings;
}): number {
  return calculateOptimalSummaryRowFontSize(params);
}

export function calculateOptimalNonSummaryFontSize(params: {
  contentWidth: number;
  contentHeight: number;
  scale: number;
  maxLanes: number;
  laneColumns: number;
  hasTeam: boolean;
  longestDriverNameLength: number;
}): number {
  const {
    contentWidth,
    contentHeight,
    scale,
    maxLanes,
    laneColumns,
    hasTeam,
    longestDriverNameLength,
  } = params;
  if (contentWidth <= 0 || contentHeight <= 0) return 12;

  const laneCols = Math.max(1, laneColumns);
  const laneRows = Math.max(1, Math.ceil(Math.max(1, maxLanes) / laneCols));

  const laneGridGap = Math.max(2, Math.round(2 * scale));
  const badgeWidth = Math.max(
    20,
    (contentWidth - (laneCols - 1) * laneGridGap) / laneCols,
  );
  const badgeHeight = Math.max(
    20,
    (contentHeight - (laneRows - 1) * laneGridGap) / laneRows,
  );

  // Vertical constraint: nickname (1 line) + optional team name (0.78em line) + padding
  const badgePadY = Math.max(2, Math.round(4 * scale));
  const heightMultiplier = hasTeam ? 2.05 : 1.15;
  const maxFontH = Math.max(8, (badgeHeight - badgePadY) / heightMultiplier);

  // Horizontal constraint: "L1" tag (~2.2 chars) + gap (~0.5 chars) + nickname
  const effectiveChars = Math.min(
    12,
    Math.max(7, longestDriverNameLength || 8),
  );
  const totalBadgeChars = 2.2 + effectiveChars;

  const badgePadX = Math.max(4, Math.round(10 * scale));
  const badgeGap = Math.max(2, Math.round(4 * scale));
  const netBadgeWidth = Math.max(10, badgeWidth - badgePadX - badgeGap);
  const maxFontW = netBadgeWidth / (totalBadgeChars * 0.58);

  const optimalFont = Math.min(maxFontH, maxFontW);
  return Math.max(8, Math.min(48, Math.floor(optimalFont)));
}

export function calculateOptimalHeatGridFit(
  n: number,
  width: number,
  height: number,
): { columns: number; rows: number; scale: number } {
  if (n <= 0) return { columns: 1, rows: 1, scale: 1 };

  if (width > 0 && height > 0) {
    const targetAspect = 2.2;
    let bestCols = 1;
    let bestRows = n;
    let bestScore = Infinity;

    const maxCols = Math.min(n, 12);
    for (let c = 1; c <= maxCols; c++) {
      const r = Math.ceil(n / c);
      const cellW = (width - (c - 1) * 6) / c;
      const cellH = (height - (r - 1) * 6) / r;
      if (cellW <= 0 || cellH <= 0) continue;

      const aspect = cellW / cellH;
      const aspectDiff = Math.abs(Math.log(aspect / targetAspect));
      const emptySlots = c * r - n;
      const emptyPenalty = (emptySlots / n) * 0.25;
      const squishPenalty = cellH < 35 ? (35 - cellH) * 0.1 : 0;

      const totalScore = aspectDiff + emptyPenalty + squishPenalty;
      if (totalScore < bestScore) {
        bestScore = totalScore;
        bestCols = c;
        bestRows = r;
      }
    }

    const finalCellW = (width - (bestCols - 1) * 6) / bestCols;
    const finalCellH = (height - (bestRows - 1) * 6) / bestRows;
    const scaleW = finalCellW / 240;
    const scaleH = finalCellH / 110;
    const scale = Math.max(0.4, Math.min(2.0, Math.min(scaleW, scaleH)));

    return { columns: bestCols, rows: bestRows, scale };
  }

  let cols = 1;
  if (n <= 2) cols = n;
  else if (n <= 4) cols = 2;
  else if (n <= 6) cols = 3;
  else if (n <= 8) cols = 4;
  else if (n <= 12) cols = 4;
  else if (n <= 16) cols = 4;
  else if (n <= 20) cols = 5;
  else if (n <= 30) cols = 6;
  else cols = 8;

  const rows = Math.ceil(n / cols);
  const scale = Math.max(0.4, Math.min(1.0, 1.2 / Math.sqrt(rows)));
  return { columns: cols, rows, scale };
}
