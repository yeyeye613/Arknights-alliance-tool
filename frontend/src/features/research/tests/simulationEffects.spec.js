import { afterEach, describe, expect, it, vi } from "vitest";
import { effectScope, ref } from "vue";
import { getGameVersion } from "@/data/versions.js";
import { useSimulation } from "@/features/research/composables/useSimulation.js";
import {
  drawShop,
  drawShopEquipment,
  drawPromotionReward,
} from "@/features/research/domain/simulation.js";
import {
  triggeredTraits,
  traitLayerChanges,
  simulationCovenantStats,
} from "@/features/research/domain/simulationEffects.js";

const scopes = [];
function setup(versionId = "guicheng-12-02") {
  const version = getGameVersion(versionId);
  const scope = effectScope();
  scopes.push(scope);
  vi.spyOn(Math, "random").mockReturnValue(0);
  const sim = scope.run(() =>
    useSimulation(
      ref(version.operators),
      ref(version.equipments),
      ref(version.covenants),
    ),
  );
  sim.money.value = 100;
  return sim;
}
function buy(sim, name) {
  sim.shop.value = [name];
  sim.buy(0);
}
function investors(sim) {
  sim.units.value.push(
    ...["锡人", "凛御银灰", "可露希尔"].map((name, index) => ({
      id: 100 + index,
      name,
      copies: 1,
    })),
  );
}
afterEach(() => {
  scopes.splice(0).forEach((scope) => scope.stop());
  vi.restoreAllMocks();
});

describe("运营特质与装备", () => {
  it.each([[1, 0, 0], [1, 4, 4], [1, 9, 9], [1, 12, 9], [3, 9, 18]])(
    "佩佩 %i 副本触发 %i 次，自身灵巧增加 %i 层",
    (copies, battleEvents, expected) => {
      const version = getGameVersion("guicheng-12-02");
      const unit = { name: "佩佩", copies, x: 2, y: 1 };
      const context = { units: [unit], version, active: { 灵巧: true }, battleEvents };
      const effects = triggeredTraits(unit, version.operators);
      expect(traitLayerChanges(unit, effects[0], context).灵巧).toBe(expected);
      if (copies === 1) expect(traitLayerChanges(unit, effects[1], context)).toEqual({});
    },
  );

  it("伊桑使用售前场上的并列盟约，获得的第三张随出售记录晋升", () => {
    const sim = setup();
    const ops = getGameVersion("guicheng-12-02").operators;
    const eligible = Object.keys(ops).filter(
      (name) =>
        ops[name].tier === "Ⅰ" &&
        ops[name].covenants?.some((c) => ops["伊桑"].covenants.includes(c)) &&
        name !== "伊桑" &&
        name !== "盟约·辅助干员" &&
        !name.includes("暴躁铁皮"),
    );
    const target = eligible[0];
    sim.shop.value = [];
    sim.units.value = [
      { id: 10, name: "伊桑", copies: 1, x: 0, y: 0 },
      { id: 11, name: target, copies: 1 },
      { id: 12, name: target, copies: 1 },
    ];
    expect(sim.canPromote(target)).toBe(true);
    sim.sell(10);
    expect(sim.units.value).toMatchObject([{ name: target, copies: 3 }]);
    expect(sim.canPromote(target)).toBe(false);
    expect(sim.history.value.at(-1).action).toContain("三合一晋升精锐");
  });

  it.each([
    [1, "Ⅰ"],
    [3, "Ⅴ"],
  ])("吉星形态 %i 仅发放对应阶的免费候选，领取第三张可碰", (copies, tier) => {
    const sim = setup();
    sim.units.value = [{ id: 10, name: "吉星", copies }];
    sim.sell(10);
    const choices = sim.rewards.value[0];
    expect(new Set(choices).size).toBe(3);
    const ops = getGameVersion("guicheng-12-02").operators;
    expect(choices.every((name) => ops[name].tier === tier)).toBe(true);
    const name = choices[0];
    sim.units.value.push(
      { id: 11, name, copies: 1 },
      { id: 12, name, copies: 1 },
    );
    sim.takeReward(name);
    expect(sim.units.value).toMatchObject([{ name, copies: 3 }]);
    expect(sim.money.value).toBe(101);
  });

  it("连续出售合并，普通和精锐褐果的资金只在下一回合到账", () => {
    const sim = setup();
    sim.units.value = [
      { id: 10, name: "褐果", copies: 1 },
      { id: 11, name: "褐果", copies: 3 },
    ];
    sim.sell(10);
    sim.sell(11);
    expect(sim.history.value).toHaveLength(2);
    expect(sim.history.value.at(-1).action).toMatch(
      /已出售 褐果、褐果（精锐） \+2.*下回合资金 \+1.*下回合资金 \+2/,
    );
    expect(sim.money.value).toBe(102);
    sim.nextRound();
    expect(sim.money.value).toBe(8);
    sim.nextRound();
    expect(sim.money.value).toBe(6);
  });

  it("特殊干员、合成装和终极锤不进入商店或晋升候选池", () => {
    const operators = {
      "“暴躁铁皮”": { tier: "Ⅰ" },
      "盟约·辅助干员": { tier: "Ⅰ" },
      A: { tier: "Ⅰ" },
    };
    expect(drawShop(operators, [], {}, 1, {}, () => 0)).toEqual([
      "A",
      "A",
      "A",
    ]);
    expect(drawPromotionReward(operators, [], {}, 1, () => 0)).toEqual(["A"]);
    const equipments = {
      合成装: { tier: 1, parts: ["A", "B"] },
      终极维式重锤: { tier: 6 },
      普通: { tier: 1 },
    };
    expect(drawShopEquipment(equipments, 6, () => 0)).toBe("普通");
    expect(drawShopEquipment({ 终极维式重锤: { tier: 6 } }, 6)).toBeNull();
  });

  it("投资人按不同干员计数，整备区也生效，获得装备分别触发 1/2/3 次", () => {
    const sim = setup();
    buy(sim, "耶拉");
    expect(sim.equipmentBag.value).toEqual([{ name: "谢拉格不融冰" }]);
    investors(sim);
    buy(sim, "耶拉");
    expect(sim.equipmentBag.value).toHaveLength(2);
    sim.investor.value = 100;
    buy(sim, "耶拉");
    // 第三名合并为精锐，每次获得两件，投资人触发三次。
    expect(sim.equipmentBag.value.filter(item => item.advanced)).toHaveLength(4);
    expect(sim.equipmentBag.value).toHaveLength(5);
    expect(sim.units.value.filter((unit) => unit.name === "耶拉")).toHaveLength(
      1,
    );
    sim.sell(101);
    expect(sim.investorMultiplier.value).toBe(1);
  });

  it("第三名投资人自身的获得特质也享受已激活的投资人", () => {
    const sim = setup();
    sim.units.value = [
      { id: 10, name: "凛御银灰", copies: 1 },
      { id: 11, name: "可露希尔", copies: 1 },
    ];
    buy(sim, "锡人");
    expect(sim.investor.value).toBe(8);
    expect(sim.history.value).toHaveLength(2);
    expect(sim.history.value.at(-1).action).toMatch(
      /已招募 锡人.*投资人 \+4 ×2/,
    );
    sim.units.value.push({ id: 12, name: "锡人", copies: 1 });
    expect(sim.investorMultiplier.value).toBe(2);
    sim.sell(10);
    expect(sim.investorMultiplier.value).toBe(1);
  });

  it("免费晋升奖励同样触发获得装备，购买失败不触发", () => {
    const sim = setup();
    sim.money.value = 0;
    buy(sim, "耶拉");
    expect(sim.equipmentBag.value).toEqual([]);
    sim.rewards.value = [["耶拉"]];
    sim.takeReward("耶拉");
    expect(sim.equipmentBag.value).toEqual([{ name: "谢拉格不融冰" }]);
  });

  it("凯瑟琳按形态候选锤池等概率抽取，终极锤只在精锐奖励出现", () => {
    const sim = setup();
    vi.mocked(Math.random).mockReturnValue(0.999);
    buy(sim, "凯瑟琳");
    expect(sim.equipmentBag.value[0].name).not.toBe("终极维式重锤");
    buy(sim, "凯瑟琳");
    buy(sim, "凯瑟琳");
    expect(sim.equipmentBag.value.at(-1).name).toBe("终极维式重锤");
  });

  it('穿戴中的装备也会进阶回包，晋升保留主干员装备，出售返还品质', () => {
    const sim = setup();
    buy(sim, '耶拉');
    const first = sim.units.value[0];
    sim.equip(first.id, 0);
    expect(first.equipments).toEqual(['谢拉格不融冰']);
    buy(sim, '耶拉');
    expect(first.equipments).toEqual([]);
    expect(sim.equipmentBag.value).toEqual([{ name:'谢拉格不融冰', advanced:true }]);
    sim.equip(first.id, 0);
    first.x = 1; first.y = 0;
    buy(sim, '耶拉');
    expect(sim.units.value[0].advanced).toEqual(['谢拉格不融冰']);
    sim.sell(first.id);
    expect(sim.equipmentBag.value.filter(item => item.advanced)).toHaveLength(2);
  });

  it("多段特质分别结算：黍的获得层数、寒檀的结束和开始阶段", () => {
    const sim = setup();
    buy(sim, "黍");
    expect(sim.foresight.value).toBe(8);
    const unit = { id: 50, name: "寒檀", copies: 1, x: 1, y: 0 };
    sim.units.value.push(unit);
    expect(
      triggeredTraits(unit, getGameVersion("guicheng-12-02").operators).map(
        (trait) => trait.trigger,
      ),
    ).toEqual(["休整期结束时", "休整期开始时"]);
    sim.nextRound();
    expect(sim.foresight.value).toBe(14);
    expect(sim.money.value).toBe(7);
  });

  it("远见跨越十层获得资金，80/150 永久折扣只影响远见，回调层数不重复发奖", () => {
    const sim = setup();
    sim.foresight.value = 79;
    expect(sim.money.value).toBe(114);
    expect(sim.purchasePrice("寒檀")).toBe(3);
    sim.foresight.value = 80;
    expect(sim.money.value).toBe(116);
    expect(sim.purchasePrice("寒檀")).toBe(2);
    sim.foresight.value = 150;
    expect(sim.purchasePrice("寒檀")).toBe(1);
    expect(sim.purchasePrice("耶拉")).toBe(3);
    sim.foresight.value = 0;
    sim.foresight.value = 150;
    expect(sim.money.value).toBe(130);
    expect(sim.purchasePrice("寒檀")).toBe(1);
    sim.money.value = 1;
    buy(sim, "寒檀");
    expect(sim.money.value).toBe(0);
  });

  it("奇迹只在激活时按概率给下次免费刷新，零资金可刷新且保底永久解锁", () => {
    const sim = setup();
    sim.units.value = ["耶拉", "遥"].map((name, id) => ({
      id: 20 + id,
      name,
      copies: 1,
    }));
    sim.miracle.value = 100;
    expect(sim.miracleChance.value).toBe(0.43);
    sim.money.value = 1;
    sim.refresh();
    expect(sim.money.value).toBe(0);
    expect(sim.freeRefreshes.value).toBe(1);
    vi.mocked(Math.random).mockReturnValue(0.99);
    sim.refresh();
    expect(sim.freeRefreshes.value).toBe(0);
    expect(sim.money.value).toBe(0);
    expect(sim.history.value.slice(-2).map(entry => entry.draw)).toMatchObject([
      { source: "paid", level: 1, miracle: true },
      { source: "free", level: 1, miracle: true },
    ]);
    sim.miracle.value = 0;
    sim.sell(20);
    expect(sim.miracleChance.value).toBe(0);
    expect(sim.miracleActive.value).toBe(true);
  });

  it("战斗叠层默认满，可改次数，只有部署者触发且下回合重置", () => {
    const sim = setup();
    sim.units.value = [
      { id: 10, name: "遥", copies: 1, x: 1, y: 0 },
      { id: 11, name: "耶拉", copies: 1 },
    ];
    expect(sim.battleEffects.value[0].count).toBe(12);
    sim.setBattleCount(sim.battleEffects.value[0].key, 3);
    sim.nextRound();
    expect(sim.miracle.value).toBe(3);
    expect(sim.battleEffects.value[0].count).toBe(12);
    sim.nextRound();
    expect(sim.miracle.value).toBe(15);
    delete sim.units.value[0].x;
    sim.nextRound();
    expect(sim.miracle.value).toBe(15);
  });

  it("安洁莉娜按主动刷新次数叠层，可露希尔按获得次数叠层并受上限限制", () => {
    const sim = setup();
    investors(sim);
    sim.units.value.find((unit) => unit.name === "可露希尔").x = 1;
    sim.units.value.push(
      { id: 200, name: "安洁莉娜", copies: 1, x: 2, y: 0 },
      { id: 201, name: "耶拉", copies: 1 },
    );
    for (let index = 0; index < 6; index += 1) sim.refresh();
    buy(sim, "耶拉");
    sim.nextRound();
    expect(sim.miracle.value).toBe(4);
    expect(sim.investor.value).toBe(2);
  });

  it("整备区参与经济盟约激活，其他盟约只计算部署者", () => {
    const version = getGameVersion("guicheng-12-02");
    const units = [
      { name: "遥", copies: 1 },
      { name: "耶拉", copies: 1 },
    ];
    expect(simulationCovenantStats(units, version).active["奇迹"]).toBe(true);
    expect(
      simulationCovenantStats([...units, { name: "耶拉", copies: 1 }], version).active[
        "谢拉格"
      ],
    ).toBe(false);
  });

  it("最终回合仍结算战斗层数，结束后不重复结算", () => {
    const sim = setup();
    sim.round.value = 14;
    sim.units.value = [
      { id: 10, name: "遥", copies: 1, x: 1, y: 0 },
      { id: 11, name: "耶拉", copies: 1 },
    ];
    sim.nextRound();
    expect(sim.finished.value).toBe(true);
    expect(sim.miracle.value).toBe(12);
    sim.nextRound();
    expect(sim.miracle.value).toBe(12);
  });
});

it.each([[1, 7], [3, 14]])('华法琳 %i 副本只给正前方一格的已激活盟约叠层', (copies, amount) => {
  const sim = setup();
  sim.units.value = [
    { id: 1, name: '华法琳', x: 1, y: 1, direction: 0, copies },
    { id: 2, name: '耶拉', x: 2, y: 1, copies: 1 },
    { id: 3, name: '遥', copies: 1 },
  ];
  expect(sim.battleEffects.value.some(e => e.source === '华法琳')).toBe(false);
  sim.face(1, 1);
  const effect = sim.battleEffects.value.find(e => e.source === '华法琳');
  expect(effect.unit.name).toBe('耶拉');
  sim.setBattleCount(effect.key, 20);
  sim.nextRound();
  expect(sim.miracle.value).toBe(amount);
  expect(sim.layers.value.谢拉格).toBeUndefined();
  sim.withdraw(2);
  sim.nextRound();
  expect(sim.miracle.value).toBe(amount);
});
