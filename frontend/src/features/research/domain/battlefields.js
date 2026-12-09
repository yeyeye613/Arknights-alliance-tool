// 常规战场地形；编号沿用 PRTS。格位据规程阵容编辑器交叉核对，来源见 THIRD-PARTY.md。
// . 地面，b 围栏，h 高台（含射击台），x 热泵，m 沼泽，g 草丛，f 敌方区，d 阻隔工事。
export const BATTLEFIELDS = {
  "02": ["#......fS", "#.bb...f#", "#.bb.##f#", "E....##.S"],
  "03": ["###b...fS", "###d.hhd#", "#hh..bbd#", "E.......S"],
  "04": ["#dd###dfS", "#b..x..f#", "#b..x..f#", "E..###..S"],
  "05": ["##h...#fS", "##h.b.#f#", "##h.#.#f#", "E...#...S"],
  "06": ["####hm.fS", "###hbmbd#", "##hbbmbd#", "E.......S"],
  "09": ["#......fS", "#.b.gg#d#", "#.#.hg#d#", "E...#g..S"],
  10: ["#h.....fS", "#h.b...##", "#h.b.b.f#", "E....b#.S"],
};

const TERRAIN = {
  ".": { label: "地面", deployable: true },
  b: { label: "围栏", deployable: true },
  h: { label: "高台", deployable: true },
  x: { label: "热泵", deployable: true },
  m: { label: "沼泽", deployable: true },
  g: { label: "草丛", deployable: true },
  f: { label: "敌方区", deployable: false },
  d: { label: "阻隔工事", deployable: false },
  E: { label: "防守点", deployable: false },
  S: { label: "敌方入口", deployable: false },
  "#": { label: "不可部署", deployable: false },
};

export function deploymentCells(field) {
  return BATTLEFIELDS[field].flatMap((row, y) =>
    [...row].map((terrain, x) => ({
      id: `${x},${y}`,
      x,
      y,
      terrain,
      ...TERRAIN[terrain],
    })),
  );
}
