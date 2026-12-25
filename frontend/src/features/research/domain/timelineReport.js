import { getGameVersion } from "@/data/versions.js";

function describeUnit(unit) {
  const gear = unit.equipments
    ?.map((name) => name + (unit.advanced?.includes(name) ? "⁺" : ""))
    .join("/");
  return `${unit.name}${unit.copies === 3 ? "★" : ""}${gear ? `[${gear}]` : ""}`;
}
function snapshotLines(s, live) {
  const list = (values) => values.join("、") || "无";
  const counts = (obj) =>
    list(
      Object.entries(obj)
        .filter(([, n]) => n)
        .map(([k, n]) => `${k} ${n}`),
    );
  return [
    `${live ? "进行中" : "结算前"} · ${s.level} 阶商店 · 资金 ${s.money}${s.free ? ` · 免费刷新 ${s.free}` : ""}`,
    `收入明细 ${counts(s.income)}`,
    `部署（上限 ${s.limit}） ${list(s.units.filter((u) => u.x !== undefined).map(describeUnit))}`,
    `整备区 ${list(s.units.filter((u) => u.x === undefined).map(describeUnit))}`,
    `装备包 ${list(s.bag.map((i) => i.name + (i.advanced ? "⁺" : "") + (i.balance ? `(${i.balance})` : "")))}`,
    `层数 ${counts(s.layers)}`,
    `商店${s.frozen ? "（冻结）" : ""} ${s.shop.map((n) => n || "空").join("、")} ｜ ${s.shopEquipment || "空"}`,
  ].filter((line) => !line.endsWith(" 无"));
}
// 分享只包含展示文本，不携带本地续玩状态或概率面板参数。
export function makeReport(versionId, timeline, source) {
  const rounds = timeline.rounds.map(({ round, entries }) => {
    const live = source.current?.round === round;
    const snapshot = live
      ? source.current
      : entries.find((e) => e.snapshot)?.snapshot;
    return {
      round,
      lines: snapshot ? snapshotLines(snapshot, live) : [],
      ...(snapshot &&
        source.fieldId && {
          board: {
            field: source.fieldId,
            units: snapshot.units
              .filter((u) => u.x !== undefined)
              .map((u) => [
                u.name,
                (u.y * 9 + u.x) * 4 + (u.direction ?? 1),
                Number(u.copies === 3),
              ]),
          },
        }),
      actions: entries.filter((e) => !e.snapshot).map((e) => e.action),
    };
  });
  const shown = timeline.tiers.reduce((total, t) => total + t.shown, 0);
  return {
    title: source.name || "卫戍协议 · 策略轴",
    info: [
      `${getGameVersion(versionId).shortLabel} · 战场 ${source.fieldId ? "#" + source.fieldId : "未记录"} · 截至第 ${rounds.at(-1)?.round} 回合`,
      `Ban ${source.bans.join("、") || "无"}`,
      `自选 ${source.picked ? source.picked.join("、") || "无" : "未记录"}`,
      `刷新 ${timeline.refreshes.length} 次 · 新看牌 ${shown} 张`,
      "★ 精锐 ⁺ 进阶装备",
    ],
    rounds,
  };
}
