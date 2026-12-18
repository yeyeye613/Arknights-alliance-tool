import { describe, expect, it } from "vitest";
import {
  drawPromotionReward,
  drawShop,
  listeningOdds,
  timelineOdds,
  drawShopEquipment,
  incomeForRound,
  operatorPrice,
  recruit,
  remainingCopies,
  upgradeCost,
} from "@/features/research/domain/simulation.js";
import {
  BATTLEFIELDS,
  deploymentCells,
} from "@/features/research/domain/battlefields.js";

const operators = { A: { tier: "Ⅰ" }, B: { tier: "Ⅱ" }, C: { tier: "Ⅱ" } };

describe("规程终极同盟模拟", () => {
  it("一至六本分别抽取 3、4、4、5、5、5 名干员", () => {
    expect(
      [1, 2, 3, 4, 5, 6].map(
        (level) => drawShop(operators, [], {}, level).length,
      ),
    ).toEqual([3, 4, 4, 5, 5, 5]);
  });
  it("装备仅从不高于商店等级的装备中等概率抽取", () => {
    const equipments = { A: { tier: 1 }, B: { tier: 2 }, C: { tier: 6 } };
    expect(drawShopEquipment(equipments, 1, () => 0.99)).toBe("A");
    expect(drawShopEquipment(equipments, 2, () => 0.49)).toBe("A");
    expect(drawShopEquipment(equipments, 2, () => 0.5)).toBe("B");
    expect(drawShopEquipment(equipments, 6, () => 0.99)).toBe("C");
    expect(drawShopEquipment({}, 1)).toBeNull();
  });
  it("晋升奖励不会抽出已被商店占完的干员", () => {
    expect(
      drawPromotionReward(operators, [], { B: 27, C: 28 }, 1, () => 0, ["B"]),
    ).toEqual(["A"]);
  });
  it("按回合发放自然收入，并逐回合降低当前升级费用", () => {
    expect([1, 2, 9, 14].map(incomeForRound)).toEqual([4, 5, 12, 12]);
    expect(upgradeCost(1, 1)).toBe(4);
    expect(upgradeCost(2, 0)).toBe(8);
    expect(upgradeCost(3, 20)).toBe(0);
  });

  it("按自己与队友持有量扣减公共卡池，并且商店一次抽取不会超额", () => {
    const units = [{ id: 1, name: "A", copies: 3 }];
    expect(remainingCopies(operators, units, { A: 20 }, "A")).toBe(1);
    expect(drawShop(operators, units, { A: 20 }, 1, {}, () => 0)).toEqual([
      "A",
      null,
      null,
    ]);
  });

  it("普通栏位按副本数抽取未耗尽且不超过商店等级的干员", () => {
    expect(drawShop(operators, [], {}, 1, {}, () => 0.99)).toEqual([
      "A",
      "A",
      "A",
    ]);
    // A / B / C 有 24 / 28 / 28 张，首抽 A 的分界是 0.30。
    expect(drawShop(operators, [], {}, 2, {}, () => 0.299)[0]).toBe("A");
    expect(drawShop(operators, [], {}, 2, {}, () => 0.3)[0]).toBe("B");
    expect(drawShop(operators, [], { A: 20 }, 2, {}, () => 0.1)[0]).toBe("B");
  });

  it("三张听牌跨两刷累计，同刷无放回，奇迹先抽本阶", () => {
    const pool = ["A", "B", "C", "D"].map((name, i) => ({
      name,
      copies: 1,
      tier: i === 3 ? 2 : 1,
    }));
    const targets = ["A", "B", "C"];
    const odds = listeningOdds(pool, 1, targets, 2, false);
    // 首刷买二或三张；若买二张，第二刷池中仅余目标和一张非目标。
    expect(odds.any).toBe(1);
    expect(odds.countOdds[3]).toBe(1);
    expect(odds.atLeast).toEqual([1, 1, 1, 1]);
    const four = listeningOdds([{ name: "A", copies: 4, tier: 2 }], 2, ["A"], 1, false);
    expect(four.atLeast[3]).toBe(1);
    expect(four.countOdds[3] ?? 0).toBe(0);
    expect(odds.expectedCount).toBe(3);
    expect(odds.countOdds[5] ?? 0).toBe(0);
    expect(listeningOdds(pool, 1, targets, 1, false).countOdds[2]).toBe(0.75);
    expect(listeningOdds(pool, 1, targets, 0, true).countOdds).toEqual([1]);
    expect(odds.all).toBeCloseTo(1);
    expect(odds.individual[0]).toBeCloseTo(1);
    const guaranteed = listeningOdds(
      [...pool, { name: "E", copies: 2, tier: 1 }],
      2,
      ["D", "E"],
      1,
      true,
    );
    expect(guaranteed.individual[0]).toBe(1);
    expect(guaranteed.all).toBeCloseTo(0.9);
  });

  it("奇迹优先预留最后一张本阶卡，固定在最右栏", () => {
    const result = drawShop(
      operators,
      [],
      { B: 27, C: 28 },
      2,
      { miracle: true },
      () => 0,
    );
    expect(result).toEqual(["A", "A", "A", "B"]);
    expect(
      drawShop(operators, [], { B: 28, C: 28 }, 2, { miracle: true }, () => 0),
    ).toEqual(["A", "A", "A", null]);
  });

  it("冻结补位扣除保留卡牌，并保持原位置", () => {
    expect(
      drawShop(
        operators,
        [],
        { A: 22 },
        1,
        { retained: ["A", null, "A"] },
        () => 0,
      ),
    ).toEqual(["A", null, "A"]);
    expect(
      drawShop(
        operators,
        [],
        {},
        2,
        { miracle: true, retained: [null, null, null, "A"] },
        () => 0,
      ),
    ).toEqual(["A", "A", "A", "A"]);
  });

  it("每张地图有独立地形，并排除入口、敌方区、阻隔工事", () => {
    for (const field of Object.keys(BATTLEFIELDS)) {
      const cells = deploymentCells(field);
      expect(cells).toHaveLength(36);
      expect(cells.filter((cell) => cell.deployable).length).toBeGreaterThan(
        10,
      );
      expect(
        cells
          .filter((cell) => "fSdE#".includes(cell.terrain))
          .every((cell) => !cell.deployable),
      ).toBe(true);
    }
    expect(
      deploymentCells("02").find((cell) => cell.id === "1,0").deployable,
    ).toBe(true);
    expect(
      deploymentCells("04").find((cell) => cell.id === "1,0").deployable,
    ).toBe(false);
    expect(
      deploymentCells("03").find((cell) => cell.id === "1,2"),
    ).toMatchObject({ terrain: "h", deployable: true });
  });

  it("购入第三名初始干员时晋升，仍占用三张卡池副本", () => {
    const units = [
      { id: 1, name: "A", copies: 1, x: 20 },
      { id: 2, name: "A", copies: 1 },
    ];
    const result = recruit(units, "A", 3);
    expect(result.promoted).toBe(true);
    expect(result.units).toEqual([{ id: 1, name: "A", copies: 3, x: 20 }]);
    expect(remainingCopies(operators, result.units, {}, "A")).toBe(21);
  });

  it("晋升时沿用已部署干员的站位", () => {
    const units = [
      { id: 1, name: "A", copies: 1 },
      { id: 2, name: "A", copies: 1, x: 40, y: 60, direction: 3 },
    ];
    expect(recruit(units, "A", 3).units).toEqual([
      { id: 2, name: "A", copies: 3, x: 40, y: 60, direction: 3 },
    ]);
  });

  it("使用规程招募价格，晋升奖励为不重复的高一阶干员", () => {
    expect([
      operatorPrice(operators, "A"),
      operatorPrice(operators, "B"),
    ]).toEqual([2, 3]);
    expect(drawPromotionReward(operators, [], {}, 1, () => 0)).toEqual([
      "B",
      "C",
      "A",
    ]);
  });
});


describe("策略轴听牌", () => {
  it("同阶同保底的记录与手动 D 精确结果相同", () => {
    const pool = [{ name: "A", tier: 1, copies: 2 }, { name: "B", tier: 1, copies: 3 }];
    const draws = Array.from({ length: 3 }, () => ({ level: 1, miracle: false }));
    expect(timelineOdds(pool, ["A"], draws)).toEqual(listeningOdds(pool, 1, ["A"], 3, false));
  });

  it("跨阶计算会先抽低阶、再用保底抽本阶，已购买副本不归池", () => {
    const pool = [{ name: "A", tier: 1, copies: 1 }, { name: "B", tier: 2, copies: 1 }];
    const draws = [{ level: 1, miracle: false }, { level: 2, miracle: true }];
    expect(timelineOdds(pool, ["A", "B"], draws)).toMatchObject({
      all: 1, individual: [1, 1], atLeast: [1, 1, 1], expectedCount: 2,
    });
    expect(timelineOdds(pool, ["A", "B"], [...draws, draws[1]]).expectedCount).toBe(2);
  });
});
