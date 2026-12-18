import { formatMoney, Currency } from "./types";

export interface InvoiceItem {
  description: string;
  quantity: number;
  amountMinor: number;
}

export interface BusinessDetails {
  legalName?: string;
  financeEmail?: string;
  refundPolicyUrl?: string;
}

export interface InvoicePdfParams {
  invoiceNumber: string;
  issuedAt: Date | string;
  currency: Currency;
  amountMinor: number;
  customerName: string;
  customerEmail: string;
  paymentReference: string;
  items: InvoiceItem[];
  businessDetails?: BusinessDetails;
}

function escapePdfText(str: string): string {
  if (!str) return "";
  return str
    .replace(/\u20A6/g, "NGN ")
    .replace(/[\u2014\u2013]/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function wrapText(text: string, maxChars: number): string[] {
  const words = text.trim().split(/\s+/);
  const out: string[] = [];
  let current = "";
  for (const w of words) {
    if (!current) {
      current = w;
    } else if (current.length + 1 + w.length <= maxChars) {
      current += " " + w;
    } else {
      out.push(current);
      current = w;
    }
  }
  if (current) out.push(current);
  return out.length > 0 ? out : [text];
}

/**
 * Builds a clean, executive PDF 1.4 Payment Receipt buffer for
 * Gradedge Edu Consult Services (Deep Navy #14263F, Gold #C8963E, Paper #FAF8F4).
 */
export function generateInvoicePdfBuffer(params: InvoicePdfParams): Buffer {
  const business = {
    legalName: "Gradedge Edu Consult Services",
    financeEmail: params.businessDetails?.financeEmail || "support@getgradedge.com",
    refundPolicyUrl:
      params.businessDetails?.refundPolicyUrl || "https://getgradedge.com/legal/terms#refunds",
  };

  const issuedDateStr =
    typeof params.issuedAt === "string"
      ? new Date(params.issuedAt).toLocaleDateString("en-US", {
          year: "numeric",
          month: "long",
          day: "numeric",
        })
      : params.issuedAt.toLocaleDateString("en-US", {
          year: "numeric",
          month: "long",
          day: "numeric",
        });

  const totalFormatted = formatMoney(params.amountMinor, params.currency);

  const lines: string[] = [];

  // Page background subtle top tint
  lines.push("1 1 1 rg 0 0 595.28 841.89 re f");

  // 1. Deep Navy Header Banner (RGB 0.078, 0.149, 0.247)
  lines.push("0.078 0.149 0.247 rg 0 748 595.28 93.89 re f");

  // 2. Gold Accent Bar (RGB 0.784, 0.588, 0.243)
  lines.push("0.784 0.588 0.243 rg 0 744 595.28 4 re f");

  // 3. Header Typography
  lines.push("BT /F1 19 Tf 1 1 1 rg 42 798 Td (GRADEDGE) Tj ET");
  lines.push(
    `BT /F2 9 Tf 0.85 0.88 0.92 rg 42 781 Td (${escapePdfText(business.legalName)}) Tj ET`
  );
  lines.push("BT /F1 12 Tf 0.784 0.588 0.243 rg 415 798 Td (PAYMENT RECEIPT) Tj ET");
  lines.push(
    `BT /F2 9.5 Tf 1 1 1 rg 415 781 Td (Receipt ID: ${escapePdfText(params.invoiceNumber)}) Tj ET`
  );

  // 4. Meta Strip: Date Issued & Payment Status Pill
  lines.push("0.98 0.973 0.957 rg 42 696 511.28 32 re f");
  lines.push("0.894 0.875 0.835 RG 0.75 w 42 696 511.28 32 re S");
  lines.push(
    `BT /F2 9 Tf 0.294 0.333 0.388 rg 54 709 Td (Date Issued: ${escapePdfText(issuedDateStr)}) Tj ET`
  );

  // Status pill (emerald background)
  lines.push("0.91 0.969 0.933 rg 402 702 139 20 re f");
  lines.push("0.18 0.52 0.34 RG 0.75 w 402 702 139 20 re S");
  lines.push("BT /F1 8.5 Tf 0.09 0.42 0.25 rg 414 709 Td (PAYMENT SUCCESSFUL) Tj ET");

  // 5. Two-Column Party Details (No street address, no Tax ID)
  lines.push("BT /F1 8.5 Tf 0.784 0.588 0.243 rg 42 668 Td (ISSUED BY) Tj ET");
  lines.push(
    `BT /F1 10 Tf 0.078 0.149 0.247 rg 42 652 Td (${escapePdfText(business.legalName)}) Tj ET`
  );
  lines.push(
    `BT /F2 8.5 Tf 0.294 0.333 0.388 rg 42 637 Td (Contact Email: ${escapePdfText(business.financeEmail)}) Tj ET`
  );

  lines.push("BT /F1 8.5 Tf 0.784 0.588 0.243 rg 325 668 Td (BILLED TO) Tj ET");
  lines.push(
    `BT /F1 10 Tf 0.078 0.149 0.247 rg 325 652 Td (${escapePdfText(params.customerName)}) Tj ET`
  );
  lines.push(
    `BT /F2 8.5 Tf 0.294 0.333 0.388 rg 325 637 Td (${escapePdfText(params.customerEmail)}) Tj ET`
  );
  lines.push(
    `BT /F2 8 Tf 0.42 0.45 0.50 rg 325 623 Td (Ref: ${escapePdfText(params.paymentReference)}) Tj ET`
  );

  // Divider
  lines.push("0.894 0.875 0.835 RG 0.75 w 42 604 m 553.28 604 l S");

  // 6. Items Table Header
  lines.push("0.078 0.149 0.247 rg 42 570 511.28 24 re f");
  lines.push("BT /F1 8.5 Tf 1 1 1 rg 54 579 Td (SERVICE / ITEM DESCRIPTION) Tj ET");
  lines.push("BT /F1 8.5 Tf 1 1 1 rg 390 579 Td (QTY) Tj ET");
  lines.push("BT /F1 8.5 Tf 1 1 1 rg 462 579 Td (AMOUNT) Tj ET");

  // 7. Table Rows with clean wrapping
  let y = 550;
  const items =
    params.items.length > 0
      ? params.items
      : [{ description: "Academic Advisory Service", quantity: 1, amountMinor: params.amountMinor }];

  for (const item of items) {
    const descLines = wrapText(item.description, 56);
    const rowHeight = Math.max(28, descLines.length * 13 + 14);

    // Subtle row border
    lines.push(`0.894 0.875 0.835 RG 0.5 w 42 ${y - rowHeight + 12} m 553.28 ${y - rowHeight + 12} l S`);

    descLines.forEach((lineText, idx) => {
      lines.push(
        `BT /F1 9 Tf 0.078 0.149 0.247 rg 54 ${y - idx * 13} Td (${escapePdfText(lineText)}) Tj ET`
      );
    });

    lines.push(
      `BT /F2 9 Tf 0.294 0.333 0.388 rg 396 ${y} Td (${item.quantity}) Tj ET`
    );
    lines.push(
      `BT /F1 9 Tf 0.078 0.149 0.247 rg 462 ${y} Td (${escapePdfText(formatMoney(item.amountMinor, params.currency))}) Tj ET`
    );

    y -= rowHeight;
  }

  // 8. Total Summary Card
  const boxTop = y - 16;
  lines.push(`0.98 0.973 0.957 rg 325 ${boxTop - 38} 228.28 38 re f`);
  lines.push(`0.784 0.588 0.243 RG 1.25 w 325 ${boxTop - 38} 228.28 38 re S`);
  lines.push(`BT /F2 8.5 Tf 0.42 0.45 0.50 rg 340 ${boxTop - 15} Td (TOTAL AMOUNT PAID) Tj ET`);
  lines.push(
    `BT /F1 12 Tf 0.078 0.149 0.247 rg 340 ${boxTop - 30} Td (${escapePdfText(totalFormatted)} (${escapePdfText(params.currency)})) Tj ET`
  );

  // 9. Confirmation Note
  const noteY = boxTop - 72;
  lines.push(
    `BT /F2 8.5 Tf 0.294 0.333 0.388 rg 42 ${noteY} Td (Payment Method: Electronic Card / Bank Transfer via Paystack) Tj ET`
  );
  lines.push(
    `BT /F2 8.5 Tf 0.294 0.333 0.388 rg 42 ${noteY - 14} Td (This receipt confirms your payment has been received by ${escapePdfText(business.legalName)}.) Tj ET`
  );

  // 10. Footer
  lines.push("0.894 0.875 0.835 RG 0.75 w 42 74 m 553.28 74 l S");
  lines.push(
    `BT /F1 8 Tf 0.078 0.149 0.247 rg 42 58 Td (${escapePdfText(business.legalName)}) Tj ET`
  );
  lines.push(
    `BT /F2 7.5 Tf 0.42 0.45 0.50 rg 42 46 Td (Support: ${escapePdfText(business.financeEmail)}  |  Refund Policy: ${escapePdfText(business.refundPolicyUrl)}) Tj ET`
  );

  const streamContent = lines.join("\n");
  const streamLength = Buffer.byteLength(streamContent, "latin1");

  let out = "%PDF-1.4\n";
  const offsets: number[] = [];

  function addObj(str: string) {
    offsets.push(Buffer.byteLength(out, "latin1"));
    out += str + "\n";
  }

  addObj("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj");
  addObj("2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj");
  addObj(
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>\nendobj"
  );
  addObj(`4 0 obj\n<< /Length ${streamLength} >>\nstream\n${streamContent}\nendstream\nendobj`);
  addObj("5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj");
  addObj("6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj");

  const xrefOffset = Buffer.byteLength(out, "latin1");
  out += `xref\n0 ${offsets.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) {
    out += `${off.toString().padStart(10, "0")} 00000 n \n`;
  }
  out += `trailer\n<< /Size ${offsets.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(out, "latin1");
}
