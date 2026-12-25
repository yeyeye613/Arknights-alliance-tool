import { deploymentCells } from "../domain/battlefields.js";
import { getAvatarUrl } from "@/shared/lib/assets.js";

// 复盘和导出共用 9 × 4 格画布。离线缺图时保留地形、姓名和朝向。
export async function drawBoard(canvas, board, cache = new Map()) {
  function load(url) {
    if (!cache.has(url))
      cache.set(
        url,
        new Promise((resolve) => {
          const image = new Image();
          image.onload = () => resolve(image);
          image.onerror = () => resolve(null);
          image.src = url;
        }),
      );
    return cache.get(url);
  }
  const [map, ...faces] = await Promise.all([
    load(
      `${import.meta.env.BASE_URL}resource/battlefields/field-${board.field}.png`,
    ),
    ...board.units.map(([name]) =>
      load(getAvatarUrl(encodeURIComponent(name))),
    ),
  ]);
  canvas.width = 972;
  canvas.height = 432;
  const ctx = canvas.getContext("2d");
  if (map) ctx.drawImage(map, 0, 0, 972, 432);
  ctx.fillStyle = map ? "#07172099" : "#071720";
  ctx.fillRect(0, 0, 972, 432);
  ctx.textAlign = "center";
  for (const cell of deploymentCells(board.field)) {
    if (cell.terrain === "#") continue;
    const x = cell.x * 108,
      y = cell.y * 108;
    ctx.fillStyle = cell.deployable
      ? "#4267659c"
      : cell.terrain === "E"
        ? "#245fa6bb"
        : "#993c35a6";
    ctx.fillRect(x + 2, y + 2, 104, 104);
    if (cell.terrain !== ".") {
      ctx.fillStyle = "#dfebed";
      ctx.font = "22px sans-serif";
      ctx.fillText(cell.label, x + 54, y + 62, 98);
    }
  }
  board.units.forEach(([name, position, elite], i) => {
    const x = (Math.floor(position / 4) % 9) * 108,
      y = Math.floor(position / 36) * 108;
    ctx.fillStyle = "#102229";
    ctx.fillRect(x + 2, y + 2, 104, 104);
    if (faces[i]) ctx.drawImage(faces[i], x + 3, y + 3, 102, 102);
    ctx.fillStyle = "#061118de";
    ctx.fillRect(x + 2, y + 75, 104, 31);
    ctx.fillStyle = elite ? "#ffda7e" : "#ffffff";
    ctx.font = "bold 24px sans-serif";
    ctx.fillText((elite ? "★" : "") + name, x + 54, y + 99, 100);
    ctx.save();
    ctx.translate(x + 54, y + 54);
    ctx.rotate(((position % 4) * Math.PI) / 2);
    ctx.beginPath();
    ctx.moveTo(0, -53);
    ctx.lineTo(19, -31);
    ctx.lineTo(-19, -31);
    ctx.closePath();
    ctx.strokeStyle = "#172325";
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = "#ffe175";
    ctx.fill();
    ctx.restore();
  });
}
