export interface AgreementPdfParams {
  version: string;
  title: string;
  renderedText: string;
  signerName: string;
  signedAt: string;
  ipAddress: string;
  userAgentHash: string;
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

function wrapLine(text: string, maxChars: number): string[] {
  const words = text.trim().split(/\s+/);
  const out: string[] = [];
  let current = "";
  for (const w of words) {
    if (!current) current = w;
    else if (current.length + 1 + w.length <= maxChars) current += " " + w;
    else {
      out.push(current);
      current = w;
    }
  }
  if (current) out.push(current);
  return out.length > 0 ? out : [""];
}

/**
 * Generates a clean PDF 1.4 copy of the signed Mentor Services Agreement.
 */
export function generateAgreementPdfBuffer(params: AgreementPdfParams): Buffer {
  const plainLines: string[] = [];
  const rawParagraphs = params.renderedText
    .replace(/^#+\s*/gm, "")
    .replace(/\*\*/g, "")
    .split(/\r?\n/);

  for (const line of rawParagraphs) {
    if (!line.trim()) {
      plainLines.push("");
      continue;
    }
    plainLines.push(...wrapLine(line, 86));
  }

  plainLines.push("");
  plainLines.push("--------------------------------------------------------------------------------");
  plainLines.push(`Electronic Signature: ${params.signerName}`);
  plainLines.push(`Agreement Version: v${params.version}`);
  plainLines.push(`Signed At (UTC): ${params.signedAt}`);
  plainLines.push(`IP Address: ${params.ipAddress}`);
  plainLines.push(`User Agent Hash: ${params.userAgentHash}`);

  // Paginate lines (max ~46 lines per page)
  const linesPerPage = 46;
  const pages: string[][] = [];
  for (let i = 0; i < plainLines.length; i += linesPerPage) {
    pages.push(plainLines.slice(i, i + linesPerPage));
  }
  if (pages.length === 0) pages.push(["GradEdge Mentor Agreement"]);

  const objects: string[] = [];
  const pageObjNums: number[] = [];

  // Obj 1: Catalog, Obj 2: Pages, Obj 3: Helvetica, Obj 4: Helvetica-Bold
  const fontRegularNum = 3;
  const fontBoldNum = 4;
  let nextObj = 5;

  const contentObjs: Array<{ pageObj: number; streamObj: number; stream: string }> = [];
  for (let pIdx = 0; pIdx < pages.length; pIdx++) {
    const pageObj = nextObj++;
    const streamObj = nextObj++;
    pageObjNums.push(pageObj);

    const cmds: string[] = [];
    // Navy top accent bar
    cmds.push("0.078 0.149 0.247 rg 0 765 612 27 re f");
    cmds.push("BT /F2 11 Tf 1 1 1 rg 50 774 Td (" + escapePdfText(`${params.title} (v${params.version})`) + ") Tj ET");

    let y = 735;
    for (const ln of pages[pIdx]) {
      cmds.push(`BT /F1 9.5 Tf 0.1 0.12 0.16 rg 50 ${y} Td (${escapePdfText(ln)}) Tj ET`);
      y -= 14;
    }

    cmds.push(`BT /F1 8 Tf 0.45 0.48 0.52 rg 50 32 Td (${escapePdfText(`GradEdge Edu Consult Services | Page ${pIdx + 1} of ${pages.length}`)}) Tj ET`);
    contentObjs.push({ pageObj, streamObj, stream: cmds.join("\n") });
  }

  objects[1] = `1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj`;
  objects[2] = `2 0 obj\n<< /Type /Pages /Kids [${pageObjNums.map((n) => `${n} 0 R`).join(" ")}] /Count ${pageObjNums.length} >>\nendobj`;
  objects[fontRegularNum] = `${fontRegularNum} 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj`;
  objects[fontBoldNum] = `${fontBoldNum} 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj`;

  for (const item of contentObjs) {
    objects[item.pageObj] = `${item.pageObj} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${fontRegularNum} 0 R /F2 ${fontBoldNum} 0 R >> >> /Contents ${item.streamObj} 0 R >>\nendobj`;
    objects[item.streamObj] = `${item.streamObj} 0 obj\n<< /Length ${Buffer.byteLength(item.stream, "utf8")} >>\nstream\n${item.stream}\nendstream\nendobj`;
  }

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  for (let i = 1; i < nextObj; i++) {
    offsets[i] = Buffer.byteLength(pdf, "utf8");
    pdf += objects[i] + "\n";
  }
  const xrefOffset = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${nextObj}\n0000000000 65535 f \n`;
  for (let i = 1; i < nextObj; i++) {
    pdf += String(offsets[i]).padStart(10, "0") + " 00000 n \n";
  }
  pdf += `trailer\n<< /Size ${nextObj} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, "utf8");
}

