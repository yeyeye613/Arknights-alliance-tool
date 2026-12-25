import { paginate } from "../domain/reportPages.js";
import { drawBoard } from "./drawBoard.js";
const width = 1080;
const maxHeight = 15000;
const rowHeight = 48;
const margin = 142;
function toBlob(canvas, type) {
  return new Promise((resolve) => canvas.toBlob(resolve, type, 0.94));
}

export async function renderReport(report, asPdf = false) {
  const canvas = document.createElement("canvas"),
    ctx = canvas.getContext("2d"),
    rows = [];
  function add(text, kind = "body") {
    const font =
      kind === "heading" ? "bold 34px sans-serif" : "29px sans-serif";
    ctx.font = font;
    let line = "",
      w = 0;
    for (const ch of text) {
      const size = ctx.measureText(ch).width;
      if (w + size > 954 || ch === "\n") {
        rows.push({ line, font, kind, height: rowHeight });
        line = "";
        w = 0;
      }
      if (ch !== "\n") {
        line += ch;
        w += size;
      }
    }
    rows.push({ line, font, kind, height: rowHeight });
  }
  add(report.title, "heading");
  report.info.forEach((line) => add(line, "info"));
  for (const r of report.rounds) {
    add(`第 ${r.round} 回合   /   ${r.actions.length} 条操作`, "heading");
    if (r.board) rows.push({ board: r.board, height: 456 });
    r.lines.forEach((line) => add(line, "info"));
    r.actions.forEach((line, i) => add(`${i + 1}.  ${line}`));
  }
  const cache = new Map(),
    buffer = document.createElement("canvas");
  async function paint(page, height, number) {
    canvas.width = width;
    canvas.height = height;
    ctx.fillStyle = "#111b1d";
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = "#8ce6ce";
    ctx.font = "bold 26px sans-serif";
    ctx.fillText("卫戍协议练功房     /     策略轴", 54, 56);
    if (number) ctx.fillText(number, 890, 56);
    let y = 88;
    for (const row of page) {
      if (row.board) {
        await drawBoard(buffer, row.board, cache);
        ctx.drawImage(buffer, 54, y + 12);
      } else {
        if (row.kind === "heading") {
          ctx.fillStyle = "#24443f";
          ctx.fillRect(40, y, 1000, row.height);
        }
        ctx.font = row.font;
        ctx.fillStyle =
          row.kind === "heading"
            ? "#9fffe1"
            : row.kind === "info"
              ? "#b6ceca"
              : "#f2f6f5";
        ctx.fillText(row.line, 60, y + 35, 960);
      }
      y += row.height;
    }
  }
  const height = rows.reduce((sum, row) => sum + row.height, margin);
  if (!asPdf && height <= maxHeight) {
    await paint(rows, height);
    const png = await toBlob(canvas, "image/png");
    if (png) return png;
  }
  // 单张画布过高或浏览器拒绝编码时，整份打包在同一个文件内。
  const { PDFDocument } = await import("pdf-lib");
  const doc = await PDFDocument.create();
  doc.setTitle(report.title);
  const pageHeight = 2160;
  const pages = paginate(rows, pageHeight - margin);
  for (const [i, part] of pages.entries()) {
    await paint(part, pageHeight, `${i + 1} / ${pages.length}`);
    const jpeg = await toBlob(canvas, "image/jpeg");
    if (!jpeg) throw new Error("无法生成 PDF 页面");
    const image = await doc.embedJpg(await jpeg.arrayBuffer());
    doc
      .addPage([540, pageHeight / 2])
      .drawImage(image, { width: 540, height: pageHeight / 2 });
  }
  return new Blob([await doc.save()], { type: "application/pdf" });
}
