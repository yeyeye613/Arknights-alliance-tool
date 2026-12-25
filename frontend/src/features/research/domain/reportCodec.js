import pako from "pako";
import operators from "@/data/opCodebook.json";
import equipment from "@/data/equipCodebook.json";
import { BATTLEFIELDS } from "./battlefields.js";

// 固定分区，码表末尾追加名称时不移动已发出的编号。
const words = new Map();
function register(names, offset) {
  names.forEach((word, i) => words.set(word, String.fromCharCode(offset + i)));
}
register(operators, 0x100);
register(equipment, 0x500);
register(
  [
    "卫戍协议 · 策略轴",
    "★ 精锐 ⁺ 进阶装备",
    " 阶商店 · 资金 ",
    "收入明细 ",
    "部署（上限 ",
    "整备区 ",
    "装备包 ",
    "层数 ",
    "商店：",
    "；装备：",
    "商店 ",
    "刷新",
    "、",
    " · ",
    " ｜ ",
    "自然收入",
    "结算前",
    "进行中",
    "资金重置为 ",
    "商店已自动刷新",
    "战场 #",
    " · 截至第 ",
    " 回合",
    "新看牌 ",
    "自选 ",
    "免费刷新 ",
    "（免费）",
    "购买",
    "出售",
    "获得",
    "晋升",
    "下回合",
    "规程·",
    "装备",
    "干员",
    "盟约",
    "奇迹",
    "远见",
    "投资人",
  ],
  0x700,
);
const reverse = new Map([...words].map(([word, code]) => [code, word]));
const tokens = new RegExp(
  [
    "[\\u0100-\\u07ff]",
    ...[...words.keys()]
      .sort((a, b) => b.length - a.length)
      .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
  ].join("|"),
  "gu",
);
function pack(report) {
  let previous = [];
  const rounds = report.rounds.map(({ lines, actions, board }) => {
    const state = [...lines, board?.field ?? "", ...(board?.units ?? [])];
    const changes = [];
    state.forEach((v, i) => {
      if (JSON.stringify(v) !== JSON.stringify(previous[i])) changes.push(i, v);
    });
    previous = state;
    return [lines.length, state.length, changes, actions];
  });
  const json = JSON.stringify([report.title, report.info, rounds]);
  return json.replace(
    tokens,
    (w) =>
      words.get(w) ?? "\\u" + w.charCodeAt(0).toString(16).padStart(4, "0"),
  );
}
function unpack(text, invalid) {
  const json = text.replace(/[\u0100-\u07ff]/g, (c) => {
    if (!reverse.has(c)) throw invalid;
    return reverse.get(c);
  });
  const [title, info, records] = JSON.parse(json);
  if (!Array.isArray(records) || records.length > 14) throw invalid;
  const state = [];
  const rounds = records.map(([count, length, changes, actions], i) => {
    if (
      !Number.isInteger(count) ||
      count < 0 ||
      count > 16 ||
      !Number.isInteger(length) ||
      length < count + 1 ||
      length > count + 37 ||
      !Array.isArray(changes) ||
      changes.length % 2
    )
      throw invalid;
    state.length = length;
    for (let j = 0; j < changes.length; j += 2) {
      const k = changes[j];
      if (!Number.isInteger(k) || k < 0 || k >= length) throw invalid;
      state[k] = changes[j + 1];
    }
    const field = state[count],
      units = state.slice(count + 1);
    if (
      field !== "" &&
      (typeof field !== "string" || !Object.hasOwn(BATTLEFIELDS, field))
    )
      throw invalid;
    if (
      !Array.from(units).every(
        (u) =>
          Array.isArray(u) &&
          u.length === 3 &&
          typeof u[0] === "string" &&
          u[0].length <= 80 &&
          Number.isInteger(u[1]) &&
          u[1] >= 0 &&
          u[1] < 144 &&
          [0, 1].includes(u[2]),
      )
    )
      throw invalid;
    return {
      round: i + 1,
      lines: Array.from(state.slice(0, count)),
      actions,
      ...(field && { board: { field, units } }),
    };
  });
  return { title, info, rounds };
}
const maxBytes = 512 * 1024;
const maxCode = 32000;
export function encodeReport(report) {
  const encoder = new TextEncoder();
  if (encoder.encode(JSON.stringify(report)).length > maxBytes)
    throw new Error("策略轴过长，请分享 PDF");
  const bytes = encoder.encode(pack(report));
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
  const text = new TextDecoder("utf-8", { fatal: true }).decode(
    output.subarray(0, size),
  );
  const legacy = text.startsWith("{");
  const data = legacy ? JSON.parse(text) : unpack(text, invalid);
  if (legacy) for (const r of data.rounds) delete r.board;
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
