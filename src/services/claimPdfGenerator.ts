import { CHECKLIST_LABELS, CHECKLIST_ORDER } from '../data/i18n';
import type {
  ChecklistItemKey,
  ChecklistItemState,
  LanguageCode,
  SubmittedClaimReceipt,
} from '../types/khetsaathi';

const PAGE_W = 1240;
const PAGE_H = 1754;
const PDF_PT_W = 595.28;
const PDF_PT_H = 841.89;

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/);
  if (words.length === 0 || !words[0]) return ['—'];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function renderClaimPageCanvas(
  receipt: SubmittedClaimReceipt,
  checklist: Record<ChecklistItemKey, ChecklistItemState>,
  language: LanguageCode
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = PAGE_W;
  canvas.height = PAGE_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not create canvas context for PDF generation.');
  }

  // Background
  ctx.fillStyle = '#FFFBF5';
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);

  // Header Banner
  ctx.fillStyle = '#14532D';
  ctx.fillRect(0, 0, PAGE_W, 195);
  ctx.fillStyle = '#EA580C';
  ctx.fillRect(0, 195, PAGE_W, 12);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 48px system-ui, "Noto Sans Devanagari", sans-serif';
  ctx.fillText('KhetSaathi', 64, 84);

  ctx.fillStyle = '#FED7AA';
  ctx.font = 'bold 28px system-ui, "Noto Sans Devanagari", sans-serif';
  ctx.fillText('PM Fasal Bima Yojana — Crop Loss Intimation Receipt', 64, 134);

  ctx.fillStyle = '#BBF7D0';
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText(`Generated: ${new Date(receipt.submittedAt).toLocaleString()}`, 64, 172);

  // Claim Number Highlight Card
  drawRoundedRect(ctx, 64, 238, PAGE_W - 128, 132, 18);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#14532D';
  ctx.stroke();

  ctx.fillStyle = '#C2410C';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('CLAIM REFERENCE NUMBER', 96, 282);

  ctx.fillStyle = '#14532D';
  ctx.font = 'bold 46px system-ui, sans-serif';
  ctx.fillText(receipt.referenceId, 96, 338);

  // Status badge inside claim card
  drawRoundedRect(ctx, PAGE_W - 310, 274, 214, 58, 29);
  ctx.fillStyle = '#14532D';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('SUBMITTED', PAGE_W - 270, 311);

  // Section Title
  ctx.fillStyle = '#14532D';
  ctx.font = 'bold 30px system-ui, "Noto Sans Devanagari", sans-serif';
  ctx.fillText('Claim Questions & Filled Answers', 64, 424);

  // Table Container
  const tableX = 64;
  let cursorY = 446;
  const tableW = PAGE_W - 128;
  const colQWidth = 440;
  const colAWidth = tableW - colQWidth - 48;

  // Table Header Row
  ctx.fillStyle = '#14532D';
  ctx.fillRect(tableX, cursorY, tableW, 52);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 22px system-ui, "Noto Sans Devanagari", sans-serif';
  ctx.fillText('Question / Checklist Item', tableX + 20, cursorY + 34);
  ctx.fillText('Filled Answer', tableX + colQWidth + 24, cursorY + 34);
  cursorY += 52;

  CHECKLIST_ORDER.forEach((key, idx) => {
    const label = CHECKLIST_LABELS[key][language].title;
    const rawVal = checklist[key]?.value?.trim() || getFallbackFromReceipt(key, receipt);
    const answerText = rawVal || '—';

    ctx.font = 'bold 21px system-ui, "Noto Sans Devanagari", sans-serif';
    const qLines = wrapText(ctx, `${idx + 1}. ${label}`, colQWidth - 28);

    ctx.font = '22px system-ui, "Noto Sans Devanagari", sans-serif';
    const aLines = wrapText(ctx, answerText, colAWidth - 20);

    const lineCount = Math.max(qLines.length, aLines.length);
    const rowHeight = Math.max(62, lineCount * 30 + 26);

    ctx.fillStyle = idx % 2 === 0 ? '#FFFFFF' : '#FFF7ED';
    ctx.fillRect(tableX, cursorY, tableW, rowHeight);

    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#CBD5E1';
    ctx.strokeRect(tableX, cursorY, tableW, rowHeight);

    // Draw question lines
    ctx.fillStyle = '#14532D';
    ctx.font = 'bold 21px system-ui, "Noto Sans Devanagari", sans-serif';
    qLines.forEach((line, lIdx) => {
      ctx.fillText(line, tableX + 20, cursorY + 36 + lIdx * 30);
    });

    // Draw answer lines
    ctx.fillStyle = '#111827';
    ctx.font = '22px system-ui, "Noto Sans Devanagari", sans-serif';
    aLines.forEach((line, lIdx) => {
      ctx.fillText(line, tableX + colQWidth + 24, cursorY + 36 + lIdx * 30);
    });

    cursorY += rowHeight;
  });

  // Footer box
  const footerY = Math.max(cursorY + 36, PAGE_H - 120);
  ctx.fillStyle = '#475569';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(
    `Attached Media Evidence: ${receipt.evidenceCount} item(s) • Saved on device`,
    64,
    footerY
  );
  ctx.fillStyle = '#64748B';
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText(
    'KhetSaathi Voice-First Claim Assistant — Official Intake Summary Copy',
    64,
    footerY + 32
  );

  return canvas;
}

function getFallbackFromReceipt(
  key: ChecklistItemKey,
  receipt: SubmittedClaimReceipt
): string {
  switch (key) {
    case 'farmer_name':
      return receipt.farmerName;
    case 'village_district':
      return receipt.villageDistrict;
    case 'khasra_number':
      return receipt.khasraNumber;
    case 'policy_number':
      return receipt.policyNumber;
    case 'insured_crop':
      return receipt.insuredCrop;
    case 'loss_cause':
      return receipt.lossCause;
    case 'loss_date':
      return receipt.lossDate;
    case 'affected_area_pct':
      return receipt.affectedAreaPct;
    case 'crop_damage_media':
      return `${receipt.evidenceCount} item(s)`;
    case 'farmer_confirmation':
      return 'Confirmed (Yes)';
    default:
      return '';
  }
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Builds a standards-compliant single-page A4 PDF containing the rendered JPEG
 * image so Devanagari (Hindi/Marathi) and English text render accurately everywhere.
 */
function buildSingleImagePdfBytes(
  jpegBytes: Uint8Array,
  imgWidth: number,
  imgHeight: number
): Uint8Array {
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  let offset = 0;
  const objectOffsets: number[] = [];

  const pushStr = (s: string) => {
    const b = encoder.encode(s);
    chunks.push(b);
    offset += b.length;
  };
  const pushBytes = (b: Uint8Array) => {
    chunks.push(b);
    offset += b.length;
  };

  pushStr('%PDF-1.4\n');
  pushBytes(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

  // 1: Catalog
  objectOffsets[1] = offset;
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  // 2: Pages
  objectOffsets[2] = offset;
  pushStr('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');

  // 3: Page
  objectOffsets[3] = offset;
  pushStr(
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PDF_PT_W} ${PDF_PT_H}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`
  );

  // 4: Image XObject (DCTDecode JPEG)
  objectOffsets[4] = offset;
  pushStr(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${imgWidth} /Height ${imgHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`
  );
  pushBytes(jpegBytes);
  pushStr('\nendstream\nendobj\n');

  // 5: Page Content Stream
  const contentStream = `q\n${PDF_PT_W} 0 0 ${PDF_PT_H} 0 0 cm\n/Im0 Do\nQ\n`;
  objectOffsets[5] = offset;
  pushStr(
    `5 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`
  );

  // XRef Table
  const xrefStart = offset;
  pushStr('xref\n0 6\n0000000000 65535 f \n');
  for (let i = 1; i <= 5; i++) {
    const padded = String(objectOffsets[i]).padStart(10, '0');
    pushStr(`${padded} 00000 n \n`);
  }

  pushStr(
    `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`
  );

  const totalLen = chunks.reduce((acc, c) => acc + c.length, 0);
  const out = new Uint8Array(totalLen);
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return out;
}

export function downloadClaimReceiptPdf(
  receipt: SubmittedClaimReceipt,
  checklist: Record<ChecklistItemKey, ChecklistItemState>,
  language: LanguageCode
): void {
  const canvas = renderClaimPageCanvas(receipt, checklist, language);
  const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
  const commaIdx = dataUrl.indexOf(',');
  const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  const jpegBytes = base64ToUint8Array(base64);
  const pdfBytes = buildSingleImagePdfBytes(jpegBytes, canvas.width, canvas.height);

  const blob = new Blob([pdfBytes.slice()], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `KhetSaathi-Claim-${receipt.referenceId}.pdf`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
