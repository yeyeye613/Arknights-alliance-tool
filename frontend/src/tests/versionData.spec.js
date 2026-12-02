/**
 * 版本数据护栏
 *
 * 各版本的数据由 PRTS 和热更新对比图整理，最容易出的错是「引用了本版不存在的
 * 盟约」「阶数留空」「人数与活动页对不上」。这些错误在界面上只表现为筛选少了人
 * 或盟约统计不对，很难被顺手发现，所以在这里用快照卡住。
 */
import { describe, it, expect } from "vitest";

import { GAME_VERSIONS, getGameVersion, getCovenantsByGroup, CORE_GROUP } from "@/data/versions.js";
import selfOperatorPool from "@/data/selfOperatorPool.json";

/** 各版本的规模：来自 PRTS 对应赛季资料与规程 12.02 热更新图流 */
const EXPECTED = {
  "mengyue-up": { operators: 96, covenants: 18, core: 6, equipments: 43, ban: "all" },
  mengyue: { operators: 115, covenants: 23, core: 8, equipments: 56, ban: "all" },
  guicheng: { operators: 143, covenants: 26, core: 10, equipments: 70, ban: "core" },
  "guicheng-12-02": { operators: 144, covenants: 26, core: 10, equipments: 70, ban: "core" },
};

const TIERS = ["Ⅰ", "Ⅱ", "Ⅲ", "Ⅳ", "Ⅴ", "Ⅵ"];

describe("版本数据规模", () => {
  for (const [id, expected] of Object.entries(EXPECTED)) {
    it(`${id} 的干员、盟约、装备数量与 PRTS 一致`, () => {
      const version = getGameVersion(id);
      expect(Object.keys(version.operators)).toHaveLength(expected.operators);
      expect(Object.keys(version.covenants)).toHaveLength(expected.covenants);
      expect(getCovenantsByGroup(version, CORE_GROUP)).toHaveLength(expected.core);
      expect(Object.keys(version.equipments ?? {})).toHaveLength(expected.equipments);
    });

    it(`${id} 的 Ban 口径与官方规则一致`, () => {
      // 规程按主盟约判定，盟约上下半按全部盟约判定
      expect(getGameVersion(id).banStrategy).toBe(expected.ban);
    });
  }
});

describe("干员数据完整性", () => {
  for (const version of GAME_VERSIONS) {
    it(`${version.id}：干员引用的盟约都存在，阶数都合法`, () => {
      const covenantNames = new Set(Object.keys(version.covenants));
      const badCovenants = [];
      const badTiers = [];

      for (const [name, data] of Object.entries(version.operators)) {
        if (!TIERS.includes(data.tier)) {
          badTiers.push(`${name}(${data.tier || "空"})`);
        }
        for (const covenant of data.covenants ?? []) {
          if (!covenantNames.has(covenant)) {
            badCovenants.push(`${name}→${covenant}`);
          }
        }
      }

      expect(badCovenants).toEqual([]);
      expect(badTiers).toEqual([]);
    });
  }
});

describe("装备数据完整性", () => {
  for (const version of GAME_VERSIONS) {
    it(`${version.id}：变形同构体指向的盟约存在于本版`, () => {
      const covenantNames = new Set(Object.keys(version.covenants));
      const bad = Object.entries(version.equipments ?? {})
        .filter(([, item]) => item.morph && !covenantNames.has(item.morph))
        .map(([name, item]) => `${name}→${item.morph}`);
      expect(bad).toEqual([]);
    });
  }
});

describe("规程 12.02 热更新", () => {
  const before = getGameVersion("guicheng");
  const after = getGameVersion("guicheng-12-02");

  it("更新前后保留各自的干员池和数值", () => {
    expect(before.operators["矩"]).toBeDefined();
    expect(after.operators["矩"]).toBeUndefined();
    expect(before.operators["镜匠"]).toBeUndefined();
    expect(after.operators["镜匠"].covenants).toEqual(["协防干员"]);
    expect(before.operators["拜松"].covenants).toEqual(["炎"]);
    expect(after.operators["拜松"].covenants).toEqual(["炎", "坚守"]);
    expect(after.operators["幽灵鲨"].covenants).toContain("不屈");
    expect(after.operators["海沫"].covenants).not.toContain("不屈");
    expect(before.equipments["定期存折"].base).toContain("获得0资金");
    expect(after.equipments["定期存折"].base).toContain("获得1资金");
  });

  it("附加盟约成员变动已进入数据集", () => {
    const counts = {
      精准: 13, 迅捷: 14, 灵巧: 15, 坚守: 13, 奇迹: 11,
      不屈: 10, 协防干员: 9, 独行: 5, 聚合: 13, 奥术: 15,
    };
    for (const [covenant, count] of Object.entries(counts)) {
      expect(Object.values(after.operators).filter((op) => op.covenants.includes(covenant)), covenant).toHaveLength(count);
    }
  });

  it("新增干员排在各自阶数内", () => {
    const names = Object.keys(after.operators);
    expect(names.indexOf("镜匠")).toBeLessThan(names.indexOf("Miss.Christine"));
    expect(names.indexOf("截云")).toBeLessThan(names.indexOf("乌啾"));
    expect(names.indexOf("诗怀雅")).toBeLessThan(names.indexOf("W"));
  });
});

describe("自选干员候选池", () => {
  it("每条候选在各版本下的盟约都合法", () => {
    const bad = [];
    for (const [name, entry] of Object.entries(selfOperatorPool)) {
      for (const version of GAME_VERSIONS) {
        const list = entry.covenants?.[version.selfOperatorPoolId ?? version.id];
        if (!Array.isArray(list) || list.length === 0) {
          bad.push(`${name}@${version.id}: 缺失`);
          continue;
        }
        for (const covenant of list) {
          if (covenant !== "协防干员" && !version.covenants[covenant]) {
            bad.push(`${name}@${version.id}: ${covenant}`);
          }
        }
      }
    }
    expect(bad).toEqual([]);
  });

  it("六名四星原型只在 Ⅴ 阶出现", () => {
    const proto4 = Object.entries(selfOperatorPool).filter(([, e]) => e.proto4);
    expect(proto4).toHaveLength(6);
    expect(proto4.every(([, e]) => e.tier === "Ⅴ")).toBe(true);
  });
});
