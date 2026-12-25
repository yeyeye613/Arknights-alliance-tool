import pako from "pako";
const maxBytes = 512 * 1024;
const maxCode = 32000;
export function encodeReport(report) {
  const bytes = new TextEncoder().encode(JSON.stringify(report));
  if (bytes.length <= maxBytes) {
    const packed = pako.deflate(bytes, { level: 9 });
    if (packed.length <= (maxCode * 3) / 4)
      return btoa(String.fromCharCode(...packed))
        .replaceAll("+", "-")
        .replaceAll("/", "_")
        .replace(/=+$/, "");
  }
  throw new Error("策略轴过长，请缩小统计范围或分享图片");
}
export function decodeReport(code) {
  const invalid = new Error("策略轴链接无效或不完整，请重新获取完整链接。");
  if (code.length > maxCode || !/^[\w-]+$/.test(code)) throw invalid;
  const input = Uint8Array.from(
    atob(code.replaceAll("-", "+").replaceAll("_", "/")),
    (c) => c.charCodeAt(0),
  );
  const output = new Uint8Array(maxBytes);
  let size = 0;
  const inflater = new pako.Inflate();
  inflater.onData = (chunk) => {
    if (size + chunk.length > maxBytes) throw invalid;
    output.set(chunk, size);
    size += chunk.length;
  };
  if (!inflater.push(input, true) || inflater.err || !inflater.ended)
    throw invalid;
  const data = JSON.parse(
    new TextDecoder("utf-8", { fatal: true }).decode(output.subarray(0, size)),
  );
  const strings = (list) =>
    Array.isArray(list) && list.every((value) => typeof value === "string");
  if (
    typeof data.title !== "string" ||
    !strings(data.info) ||
    !Array.isArray(data.rounds) ||
    !data.rounds.length ||
    data.rounds.length > 14 ||
    !data.rounds.every(
      (r, i) => r.round === i + 1 && strings(r.lines) && strings(r.actions),
    )
  )
    throw invalid;
  return data;
}
