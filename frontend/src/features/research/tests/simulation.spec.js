import { describe, expect, it } from "vitest";
import {
  drawPromotionReward,
  drawShop,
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
  it("一至六本分别抽取 3、4、4、5、6、6 名干员", () => {
    expect(
      [1, 2, 3, 4, 5, 6].map(
        (level) => drawShop(operators, [], {}, level).length,
      ),
    ).toEqual([3, 4, 4, 5, 6, 6]);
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

  it("普通栏位等概率抽取未耗尽且不超过商店等级的干员", () => {
    expect(drawShop(operators, [], {}, 1, {}, () => 0.99)).toEqual([
      "A",
      "A",
      "A",
    ]);
    // A / B / C 各占三分之一，不使用不同阶数的副本数作权重。
    expect(drawShop(operators, [], {}, 2, {}, () => 0.32)).toEqual([
      "A",
      "A",
      "A",
      "A",
    ]);
    expect(drawShop(operators, [], {}, 2, {}, () => 0.34)).toEqual([
      "B",
      "B",
      "B",
      "B",
    ]);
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
