/**
 * 版本数据护栏
 *
 * 三个赛季的数据都是手工从 PRTS 抄下来的，最容易出的错是「引用了本版不存在的
 * 盟约」「阶数留空」「人数与活动页对不上」。这些错误在界面上只表现为筛选少了人
 * 或盟约统计不对，很难被顺手发现，所以在这里用快照卡住。
 */
import { describe, it, expect } from "vitest";

import { GAME_VERSIONS, getGameVersion, getCovenantsByGroup, CORE_GROUP } from "@/data/versions.js";
import selfOperatorPool from "@/data/selfOperatorPool.json";

/** 各版本的规模：来自 PRTS 对应赛季的「干员数据库」与「盟约报告」 */
const EXPECTED = {
  "mengyue-up": { operators: 96, covenants: 18, core: 6, equipments: 43, ban: "all" },
  mengyue: { operators: 115, covenants: 23, core: 8, equipments: 56, ban: "all" },
  guicheng: { operators: 143, covenants: 26, core: 10, equipments: 70, ban: "core" },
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

describe("自选干员候选池", () => {
  it("每条候选在三个版本下的盟约都合法", () => {
    const bad = [];
    for (const [name, entry] of Object.entries(selfOperatorPool)) {
      for (const version of GAME_VERSIONS) {
        const list = entry.covenants?.[version.id];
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
