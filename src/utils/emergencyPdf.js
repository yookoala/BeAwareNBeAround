const PAGE_WIDTH_PT = 595.28;
const PAGE_HEIGHT_PT = 841.89;
const CANVAS_WIDTH_PX = 1240;
const CANVAS_HEIGHT_PX = 1754;

const MARGIN_X = 72;
const MARGIN_TOP = 64;
const FOOTER_HEIGHT = 64;
const CONTENT_WIDTH = CANVAS_WIDTH_PX - MARGIN_X * 2;
const HEADER_HEIGHT = 128;
const META_BOX_HEIGHT = 112;
const TABLE_HEADER_HEIGHT = 48;
const ROW_PADDING_Y = 14;
const ROW_LINE_HEIGHT = 28;
const MIN_ROW_HEIGHT = 50;
const REVOKE_DELAY_MS = 60_000;

const COLUMNS = [
  { key: 'index', width: 76, align: 'center' },
  { key: 'time', width: 296, align: 'left' },
  { key: 'action', width: 572, align: 'left' },
  { key: 'timer', width: 152, align: 'right' },
];

const pad2 = (value) => String(value).padStart(2, '0');

export function formatLocalTimestamp(timestampMs) {
  const date = new Date(timestampMs);
  if (Number.isNaN(date.getTime())) return '—';
  return (
    `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())} `
    + `${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`
  );
}

export function formatUtcOffset(timezoneOffsetMinutes) {
  const safeOffset = Number.isFinite(timezoneOffsetMinutes) ? Math.trunc(timezoneOffsetMinutes) : 0;
  // Date#getTimezoneOffset() returns minutes behind UTC (e.g. -480 for UTC+08:00).
  const eastMinutes = -safeOffset;
  const sign = eastMinutes >= 0 ? '+' : '-';
  const absMinutes = Math.abs(eastMinutes);
  const hours = Math.floor(absMinutes / 60);
  const mins = absMinutes % 60;
  return `UTC${sign}${pad2(hours)}:${pad2(mins)}`;
}

export function getDeviceTimeZoneLabel(date = new Date(), explicitTimeZoneId) {
  const offsetText = formatUtcOffset(date.getTimezoneOffset());
  let tzId = explicitTimeZoneId;
  if (tzId === undefined) {
    try {
      tzId = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    } catch {
      tzId = '';
    }
  }
  const trimmed = typeof tzId === 'string' ? tzId.trim() : '';
  return trimmed ? `${trimmed} (${offsetText})` : offsetText;
}

export function buildEmergencyLogFilename(date = new Date()) {
  const stamp = `${date.getFullYear()}${pad2(date.getMonth() + 1)}${pad2(date.getDate())}`
    + `-${pad2(date.getHours())}${pad2(date.getMinutes())}${pad2(date.getSeconds())}`;
  return `EFHK-emergency-log-${stamp}.pdf`;
}

export function formatTimerDuration(totalSeconds) {
  const safe = Number.isFinite(totalSeconds) && totalSeconds >= 0 ? Math.floor(totalSeconds) : 0;
  const mins = String(Math.floor(safe / 60)).padStart(2, '0');
  const secs = String(safe % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

function getFontFamily(locale) {
  if (locale === 'zh-CN') {
    return '"PingFang SC", "Noto Sans SC", "Microsoft YaHei", "Hiragino Sans GB", sans-serif';
  }
  if (locale === 'zh-HK') {
    return '"PingFang HK", "Noto Sans TC", "Microsoft JhengHei", "Hiragino Sans CNS", sans-serif';
  }
  return 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
}

function drawRoundedRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapText(ctx, text, maxWidth) {
  const raw = String(text ?? '');
  if (!raw) return [''];
  if (ctx.measureText(raw).width <= maxWidth) return [raw];

  const lines = [];
  let current = '';
  // Tokenize by whitespace runs so English wraps at word boundaries while CJK wraps cleanly by char.
  const tokens = raw.split(/(\s+)/).filter((part) => part.length > 0);
  for (const token of tokens) {
    const candidate = current ? `${current}${token}` : token.trimStart();
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
      continue;
    }
    if (current.trim()) {
      lines.push(current.trimEnd());
      current = '';
    }
    const cleanToken = token.trimStart();
    if (!cleanToken) continue;
    if (ctx.measureText(cleanToken).width <= maxWidth) {
      current = cleanToken;
      continue;
    }
    for (const ch of cleanToken) {
      const nextCharLine = current + ch;
      if (current && ctx.measureText(nextCharLine).width > maxWidth) {
        lines.push(current);
        current = ch;
      } else {
        current = nextCharLine;
      }
    }
  }
  if (current.trim()) {
    lines.push(current.trimEnd());
  }
  return lines.length > 0 ? lines : [''];
}

function dataUrlToUint8Array(dataUrl) {
  const commaIdx = dataUrl.indexOf(',');
  const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function encodePdfString(value) {
  const text = String(value ?? '');
  let isAscii = true;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code < 0x20 || code > 0x7e) {
      isAscii = false;
      break;
    }
  }
  if (isAscii) {
    const escaped = text
      .replace(/\\/g, '\\\\')
      .replace(/\(/g, '\\(')
      .replace(/\)/g, '\\)');
    return `(${escaped})`;
  }
  // PDF 1.4 UTF-16BE hex string with BOM (FEFF)
  let hex = 'FEFF';
  for (let i = 0; i < text.length; i += 1) {
    hex += text.charCodeAt(i).toString(16).toUpperCase().padStart(4, '0');
  }
  return `<${hex}>`;
}

function formatPdfDate(date = new Date()) {
  const eastMinutes = -date.getTimezoneOffset();
  const sign = eastMinutes >= 0 ? '+' : '-';
  const abs = Math.abs(eastMinutes);
  const hh = pad2(Math.floor(abs / 60));
  const mm = pad2(abs % 60);
  return (
    `D:${date.getFullYear()}${pad2(date.getMonth() + 1)}${pad2(date.getDate())}`
    + `${pad2(date.getHours())}${pad2(date.getMinutes())}${pad2(date.getSeconds())}`
    + `${sign}${hh}'${mm}'`
  );
}

export function buildPdfFromJpegPages(pages, metadata = {}) {
  if (!Array.isArray(pages) || pages.length === 0) {
    throw new Error('At least one rendered page is required to build a PDF.');
  }

  const encoder = new TextEncoder();
  const chunks = [];
  let offset = 0;

  const pushBytes = (bytes) => {
    chunks.push(bytes);
    offset += bytes.length;
  };
  const pushAscii = (str) => {
    pushBytes(encoder.encode(str));
  };

  // Header + binary comment
  pushAscii('%PDF-1.4\n');
  pushBytes(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

  const totalPages = pages.length;
  const infoObjNum = 3 + totalPages * 3;
  const totalObjects = infoObjNum;
  const xrefOffsets = new Array(totalObjects + 1).fill(0);

  const beginObject = (objNum) => {
    xrefOffsets[objNum] = offset;
    pushAscii(`${objNum} 0 obj\n`);
  };
  const endObject = () => {
    pushAscii('\nendobj\n');
  };

  // 1: Catalog
  beginObject(1);
  pushAscii('<< /Type /Catalog /Pages 2 0 R >>');
  endObject();

  // 2: Pages
  const kidsRefs = pages.map((_, idx) => `${3 + idx * 3} 0 R`).join(' ');
  beginObject(2);
  pushAscii(`<< /Type /Pages /Kids [${kidsRefs}] /Count ${totalPages} >>`);
  endObject();

  // Per-page objects: Page, Image XObject, Content stream
  pages.forEach((page, idx) => {
    const pageObjNum = 3 + idx * 3;
    const imgObjNum = pageObjNum + 1;
    const contentObjNum = pageObjNum + 2;
    const contentStream = `q\n${PAGE_WIDTH_PT} 0 0 ${PAGE_HEIGHT_PT} 0 0 cm\n/Im0 Do\nQ\n`;
    const contentBytes = encoder.encode(contentStream);

    beginObject(pageObjNum);
    pushAscii(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH_PT} ${PAGE_HEIGHT_PT}] `
      + `/Resources << /XObject << /Im0 ${imgObjNum} 0 R >> >> /Contents ${contentObjNum} 0 R >>`,
    );
    endObject();

    beginObject(imgObjNum);
    pushAscii(
      `<< /Type /XObject /Subtype /Image /Width ${page.widthPx} /Height ${page.heightPx} `
      + `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.jpegBytes.length} >>\nstream\n`,
    );
    pushBytes(page.jpegBytes);
    pushAscii('\nendstream');
    endObject();

    beginObject(contentObjNum);
    pushAscii(`<< /Length ${contentBytes.length} >>\nstream\n`);
    pushBytes(contentBytes);
    pushAscii('endstream');
    endObject();
  });

  // Info dictionary
  const createdAt = metadata.createdAt instanceof Date ? metadata.createdAt : new Date();
  beginObject(infoObjNum);
  pushAscii(
    `<< /Title ${encodePdfString(metadata.title || 'Emergency Mode Usage Record')} `
    + `/Creator ${encodePdfString(metadata.creator || 'EFHK Epilepsy Toolkit')} `
    + `/Producer ${encodePdfString('EFHK Epilepsy Toolkit')} `
    + `/CreationDate (${formatPdfDate(createdAt)}) >>`,
  );
  endObject();

  // Cross-reference table
  const xrefStart = offset;
  pushAscii(`xref\n0 ${totalObjects + 1}\n`);
  pushAscii('0000000000 65535 f \n');
  for (let i = 1; i <= totalObjects; i += 1) {
    pushAscii(`${String(xrefOffsets[i]).padStart(10, '0')} 00000 n \n`);
  }

  pushAscii(
    `trailer\n<< /Size ${totalObjects + 1} /Root 1 0 R /Info ${infoObjNum} 0 R >>\n`
    + `startxref\n${xrefStart}\n%%EOF\n`,
  );

  const output = new Uint8Array(offset);
  let cursor = 0;
  for (const chunk of chunks) {
    output.set(chunk, cursor);
    cursor += chunk.length;
  }
  return output;
}

function drawPageHeader(ctx, { labels, fontFamily, logoImage }) {
  const headerTop = MARGIN_TOP;
  const logoSize = 90;
  const logoX = MARGIN_X;
  const logoY = headerTop + 6;

  if (logoImage && logoImage.complete && logoImage.naturalWidth > 0) {
    ctx.drawImage(logoImage, logoX, logoY, logoSize, logoSize);
  } else {
    // Offline/fallback brand emblem
    ctx.save();
    drawRoundedRect(ctx, logoX, logoY, logoSize, logoSize, 22);
    ctx.fillStyle = '#fff3e0';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#e67e22';
    ctx.stroke();
    ctx.fillStyle = '#e67e22';
    ctx.font = `900 26px ${fontFamily}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('EFHK', logoX + logoSize / 2, logoY + logoSize / 2);
    ctx.restore();
  }

  const textX = logoX + logoSize + 22;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  ctx.fillStyle = '#c25e00';
  ctx.font = `700 20px ${fontFamily}`;
  ctx.fillText(labels.organizationName, textX, headerTop + 4);

  ctx.fillStyle = '#111827';
  ctx.font = `800 30px ${fontFamily}`;
  const brandLine = labels.campaignSubtitle
    ? `${labels.appTitle} · ${labels.campaignSubtitle}`
    : labels.appTitle;
  ctx.fillText(brandLine, textX, headerTop + 32);

  ctx.fillStyle = '#4b5563';
  ctx.font = `700 22px ${fontFamily}`;
  ctx.fillText(labels.documentTitle, textX, headerTop + 72);

  // Right-aligned Emergency pill badge
  if (labels.badge) {
    ctx.save();
    ctx.font = `800 18px ${fontFamily}`;
    const pillPadX = 18;
    const pillTextWidth = ctx.measureText(labels.badge).width;
    const pillW = pillTextWidth + pillPadX * 2;
    const pillH = 38;
    const pillX = CANVAS_WIDTH_PX - MARGIN_X - pillW;
    const pillY = headerTop + 8;

    drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 19);
    ctx.fillStyle = '#fef2f2';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#dc2626';
    ctx.stroke();

    ctx.fillStyle = '#dc2626';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(labels.badge, pillX + pillW / 2, pillY + pillH / 2 + 1);
    ctx.restore();
  }

  // Brand accent divider
  const dividerY = headerTop + HEADER_HEIGHT - 12;
  ctx.fillStyle = '#e67e22';
  ctx.fillRect(MARGIN_X, dividerY, CONTENT_WIDTH, 4);

  return headerTop + HEADER_HEIGHT;
}

function drawMetadataSummary(ctx, startY, { labels, fontFamily, exportedAt, timeZoneLabel, totalActions, appVersion }) {
  const boxY = startY + 8;
  ctx.save();
  drawRoundedRect(ctx, MARGIN_X, boxY, CONTENT_WIDTH, META_BOX_HEIGHT, 14);
  ctx.fillStyle = '#fffaf0';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#eadbc8';
  ctx.stroke();

  const col1X = MARGIN_X + 24;
  const col2X = MARGIN_X + Math.floor(CONTENT_WIDTH * 0.56);
  const row1Y = boxY + 20;
  const row2Y = boxY + 64;

  const drawField = (x, y, label, value) => {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#6b7280';
    ctx.font = `700 17px ${fontFamily}`;
    ctx.fillText(`${label}:`, x, y);
    const labelW = ctx.measureText(`${label}: `).width;
    ctx.fillStyle = '#111827';
    ctx.font = `700 19px ${fontFamily}`;
    ctx.fillText(String(value), x + labelW + 4, y - 1);
  };

  drawField(col1X, row1Y, labels.exportedAtLabel, formatLocalTimestamp(exportedAt.getTime()));
  drawField(col2X, row1Y, labels.totalActionsLabel, String(totalActions));
  drawField(col1X, row2Y, labels.timeZoneLabel, timeZoneLabel);
  drawField(col2X, row2Y, labels.appVersionLabel, appVersion || '—');

  ctx.restore();
  return boxY + META_BOX_HEIGHT + 20;
}

function drawTableHeader(ctx, y, { labels, fontFamily }) {
  ctx.save();
  ctx.fillStyle = '#1f2937';
  ctx.fillRect(MARGIN_X, y, CONTENT_WIDTH, TABLE_HEADER_HEIGHT);

  const headerTexts = {
    index: labels.colIndex,
    time: labels.colTime,
    action: labels.colAction,
    timer: labels.colTimer,
  };

  ctx.fillStyle = '#ffffff';
  ctx.font = `700 20px ${fontFamily}`;
  ctx.textBaseline = 'middle';

  let colX = MARGIN_X;
  for (const col of COLUMNS) {
    const text = headerTexts[col.key];
    if (col.align === 'center') {
      ctx.textAlign = 'center';
      ctx.fillText(text, colX + col.width / 2, y + TABLE_HEADER_HEIGHT / 2);
    } else if (col.align === 'right') {
      ctx.textAlign = 'right';
      ctx.fillText(text, colX + col.width - 16, y + TABLE_HEADER_HEIGHT / 2);
    } else {
      ctx.textAlign = 'left';
      ctx.fillText(text, colX + 16, y + TABLE_HEADER_HEIGHT / 2);
    }
    colX += col.width;
  }
  ctx.restore();
  return y + TABLE_HEADER_HEIGHT;
}

function drawTableRow(ctx, y, rowData, rowIndex, { fontFamily }) {
  const { rowHeight, indexText, timeText, actionLines, timerText, isEmergencyCall } = rowData;

  ctx.save();
  if (isEmergencyCall) {
    ctx.fillStyle = '#fef2f2';
  } else {
    ctx.fillStyle = rowIndex % 2 === 0 ? '#ffffff' : '#f9fafb';
  }
  ctx.fillRect(MARGIN_X, y, CONTENT_WIDTH, rowHeight);

  // Row borders
  ctx.strokeStyle = '#e5e7eb';
  ctx.lineWidth = 1;
  ctx.strokeRect(MARGIN_X, y, CONTENT_WIDTH, rowHeight);

  // Column dividers
  let colX = MARGIN_X;
  for (let i = 0; i < COLUMNS.length - 1; i += 1) {
    colX += COLUMNS[i].width;
    ctx.beginPath();
    ctx.moveTo(colX, y);
    ctx.lineTo(colX, y + rowHeight);
    ctx.stroke();
  }

  // Draw cell contents
  const singleLineY = y + ROW_PADDING_Y + 3;
  ctx.textBaseline = 'top';

  // #
  let x = MARGIN_X;
  ctx.fillStyle = '#4b5563';
  ctx.font = `700 19px ${fontFamily}`;
  ctx.textAlign = 'center';
  ctx.fillText(indexText, x + COLUMNS[0].width / 2, singleLineY);
  x += COLUMNS[0].width;

  // Time (local)
  ctx.fillStyle = '#111827';
  ctx.font = `600 19px ${fontFamily}`;
  ctx.textAlign = 'left';
  ctx.fillText(timeText, x + 16, singleLineY);
  x += COLUMNS[1].width;

  // Action (supports multi-line wrap)
  ctx.fillStyle = isEmergencyCall ? '#b91c1c' : '#111827';
  ctx.font = `${isEmergencyCall ? '800' : '600'} 20px ${fontFamily}`;
  ctx.textAlign = 'left';
  actionLines.forEach((line, lineIdx) => {
    ctx.fillText(line, x + 16, y + ROW_PADDING_Y + lineIdx * ROW_LINE_HEIGHT);
  });
  x += COLUMNS[2].width;

  // Timer
  ctx.fillStyle = '#1f2937';
  ctx.font = `700 20px ${fontFamily}`;
  ctx.textAlign = 'right';
  ctx.fillText(timerText, x + COLUMNS[3].width - 16, singleLineY);

  ctx.restore();
  return y + rowHeight;
}

function drawPageFooter(ctx, { labels, fontFamily, pageNumber, totalPages }) {
  const footerY = CANVAS_HEIGHT_PX - FOOTER_HEIGHT;
  ctx.save();
  ctx.strokeStyle = '#e5e7eb';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(MARGIN_X, footerY);
  ctx.lineTo(CANVAS_WIDTH_PX - MARGIN_X, footerY);
  ctx.stroke();

  ctx.fillStyle = '#6b7280';
  ctx.font = `500 17px ${fontFamily}`;
  ctx.textBaseline = 'middle';

  ctx.textAlign = 'left';
  ctx.fillText(labels.footerNote, MARGIN_X, footerY + FOOTER_HEIGHT / 2);

  const pageText = typeof labels.pageOf === 'function'
    ? labels.pageOf(pageNumber, totalPages)
    : `${pageNumber} / ${totalPages}`;
  ctx.textAlign = 'right';
  ctx.fillText(pageText, CANVAS_WIDTH_PX - MARGIN_X, footerY + FOOTER_HEIGHT / 2);
  ctx.restore();
}

function defaultCreateCanvas() {
  return document.createElement('canvas');
}

export function renderEmergencyLogPages({
  entries,
  labels,
  locale = 'en',
  exportedAt = new Date(),
  timeZoneId,
  appVersion = '',
  logoImage = null,
  createCanvas = defaultCreateCanvas,
}) {
  const fontFamily = getFontFamily(locale);
  const timeZoneLabel = getDeviceTimeZoneLabel(exportedAt, timeZoneId);

  // Step 1: Measure rows & paginate before rendering so totalPages is known on Page 1.
  const measureCanvas = createCanvas();
  measureCanvas.width = 1;
  measureCanvas.height = 1;
  const measureCtx = measureCanvas.getContext('2d');
  measureCtx.font = `600 20px ${fontFamily}`;
  const actionMaxWidth = COLUMNS[2].width - 32;

  const preparedRows = entries.map((entry, idx) => {
    const actionLabel = labels.actionLabels?.[entry.actionType] ?? entry.actionType;
    const actionLines = wrapText(measureCtx, actionLabel, actionMaxWidth);
    const contentHeight = actionLines.length * ROW_LINE_HEIGHT + ROW_PADDING_Y * 2;
    return {
      indexText: String(idx + 1),
      timeText: formatLocalTimestamp(entry.timestampMs),
      actionLines,
      timerText: formatTimerDuration(entry.elapsedSeconds),
      rowHeight: Math.max(MIN_ROW_HEIGHT, contentHeight),
      isEmergencyCall: entry.actionType === 'call_999' || entry.actionType === 'timer_5min_alert',
    };
  });
  measureCanvas.width = 0;
  measureCanvas.height = 0;

  const footerTopY = CANVAS_HEIGHT_PX - FOOTER_HEIGHT - 16;
  const page1TableStartY = MARGIN_TOP + HEADER_HEIGHT + 8 + META_BOX_HEIGHT + 20 + TABLE_HEADER_HEIGHT;
  const nextPageTableStartY = MARGIN_TOP + HEADER_HEIGHT + 18 + TABLE_HEADER_HEIGHT;

  const paginatedRows = [];
  let currentPageRows = [];
  let cursorY = page1TableStartY;

  for (const row of preparedRows) {
    if (currentPageRows.length > 0 && cursorY + row.rowHeight > footerTopY) {
      paginatedRows.push(currentPageRows);
      currentPageRows = [];
      cursorY = nextPageTableStartY;
    }
    currentPageRows.push(row);
    cursorY += row.rowHeight;
  }
  if (currentPageRows.length > 0 || paginatedRows.length === 0) {
    paginatedRows.push(currentPageRows);
  }

  // Step 2: Render one A4 canvas at a time and release backing store immediately after JPEG encoding.
  const totalPages = paginatedRows.length;
  const renderedPages = [];

  for (let pageIdx = 0; pageIdx < totalPages; pageIdx += 1) {
    const canvas = createCanvas();
    canvas.width = CANVAS_WIDTH_PX;
    canvas.height = CANVAS_HEIGHT_PX;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, CANVAS_WIDTH_PX, CANVAS_HEIGHT_PX);

    let y = drawPageHeader(ctx, { labels, fontFamily, logoImage });
    if (pageIdx === 0) {
      y = drawMetadataSummary(ctx, y, {
        labels,
        fontFamily,
        exportedAt,
        timeZoneLabel,
        totalActions: entries.length,
        appVersion,
      });
    } else {
      y += 18;
    }

    y = drawTableHeader(ctx, y, { labels, fontFamily });

    const pageRows = paginatedRows[pageIdx];
    pageRows.forEach((row, rowIdx) => {
      y = drawTableRow(ctx, y, row, rowIdx, { fontFamily });
    });

    drawPageFooter(ctx, {
      labels,
      fontFamily,
      pageNumber: pageIdx + 1,
      totalPages,
    });

    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    const jpegBytes = dataUrlToUint8Array(dataUrl);
    canvas.width = 0;
    canvas.height = 0;

    renderedPages.push({
      jpegBytes,
      widthPx: CANVAS_WIDTH_PX,
      heightPx: CANVAS_HEIGHT_PX,
    });
  }

  return renderedPages;
}

export function exportEmergencyLogPdf({
  entries,
  labels,
  locale = 'en',
  exportedAt = new Date(),
  timeZoneId,
  appVersion = '',
  logoImage = null,
  createCanvas = defaultCreateCanvas,
}) {
  const renderedPages = renderEmergencyLogPages({
    entries,
    labels,
    locale,
    exportedAt,
    timeZoneId,
    appVersion,
    logoImage,
    createCanvas,
  });

  const pdfBytes = buildPdfFromJpegPages(renderedPages, {
    title: labels.documentTitle,
    creator: labels.appTitle,
    createdAt: exportedAt,
  });

  const filename = buildEmergencyLogFilename(exportedAt);
  const blob = new Blob([pdfBytes], { type: 'application/pdf' });
  const blobUrl = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = filename;
  link.rel = 'noopener';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  setTimeout(() => {
    URL.revokeObjectURL(blobUrl);
  }, REVOKE_DELAY_MS);

  return {
    filename,
    pdfBytes,
    pageCount: renderedPages.length,
  };
}
