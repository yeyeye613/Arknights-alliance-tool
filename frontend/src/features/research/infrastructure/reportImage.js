export async function renderReport(report) {
  const canvas = document.createElement("canvas"),
    ctx = canvas.getContext("2d"),
    rows = [];
  function add(text, kind = "body") {
    const font =
      kind === "heading" ? "bold 38px sans-serif" : "30px sans-serif";
    ctx.font = font;
    let line = "",
      width = 0;
    for (const ch of text) {
      const w = ctx.measureText(ch).width;
      if (width + w > 952 || ch === "\n") {
        rows.push({ line, font, kind });
        line = "";
        width = 0;
      }
      if (ch !== "\n") {
        line += ch;
        width += w;
      }
    }
    rows.push({ line, font, kind });
  }
  add(report.title, "heading");
  report.info.forEach((line) => add(line, "info"));
  for (const r of report.rounds) {
    add(`第 ${r.round} 回合   /   ${r.actions.length} 条操作`, "heading");
    r.lines.forEach((line) => add(line, "info"));
    r.actions.forEach((line, i) => add(`${i + 1}.  ${line}`));
  }
  // 限制单页高度，避免移动端长局导出空图。
  const pages = [],
    perPage = 75;
  for (let i = 0; i < rows.length; i += perPage) {
    const page = rows.slice(i, i + perPage);
    canvas.width = 1080;
    canvas.height = page.length * 52 + 154;
    ctx.fillStyle = "#111b1d";
    ctx.fillRect(0, 0, 1080, canvas.height);
    ctx.fillStyle = "#8ce6ce";
    ctx.font = "bold 26px sans-serif";
    ctx.fillText("卫戍协议练功房     /     策略轴", 56, 58);
    ctx.fillText(
      `${pages.length + 1}  /  ${Math.ceil(rows.length / perPage)}`,
      880,
      58,
    );
    page.forEach(({ line, font, kind }, j) => {
      const y = 94 + j * 52;
      if (kind === "heading") {
        ctx.fillStyle = "#24443f";
        ctx.fillRect(40, y, 1000, 52);
      }
      ctx.font = font;
      ctx.fillStyle =
        kind === "heading"
          ? "#9fffe1"
          : kind === "info"
            ? "#b6ceca"
            : "#f2f6f5";
      ctx.fillText(line, 60, y + 38, 960);
    });
    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, "image/png"),
    );
    if (!blob) throw new Error("图片生成失败");
    pages.push(blob);
  }
  return pages;
}
