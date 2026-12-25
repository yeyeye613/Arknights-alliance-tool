import { afterEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import { getGameVersion } from "@/data/versions.js";
import { useSimulation } from "@/features/research/composables/useSimulation.js";
import { remainingCopies } from "@/features/research/domain/simulation.js";
import { banCandidates } from "@/features/research/domain/matchBans.js";

const version = getGameVersion("guicheng-12-02");
const operators = {
  A: { tier: "Ⅰ", covenants: ["甲", "乙"] },
  B: { tier: "Ⅰ", covenants: ["乙"] },
  C: { tier: "Ⅵ", covenants: ["丙", "甲"] },
};
function setup(pool = operators, target = "A") {
  vi.spyOn(Math, "random").mockReturnValue(0);
  const sim = useSimulation(
    ref(pool),
    ref(version.equipments),
    ref({
      ...version.covenants,
      甲: { group: "core", activateCount: 1 },
      乙: { group: "additional", activateCount: 2 },
    }),
  );
  sim.units.value = [{ id: 100, name: target, copies: 1 }];
  sim.money.value = 100;
  return sim;
}
function use(sim, name, advanced = false) {
  sim.equipmentBag.value.unshift({ name, advanced });
  sim.equip(100, 0);
}
function purchase(sim, name) {
  sim.shopEquipment.value = name;
  sim.buyEquipment();
}
afterEach(() => vi.restoreAllMocks());

describe("战前和道具结算", () => {
  it("调和及受保护盟约不进入禁用候选", () => {
    const groups = banCandidates(version).flat();
    expect(groups).toContain("炎");
    for (const name of ["调和", "投资人", "独行", "绝技", "协防干员"])
      expect(groups).not.toContain(name);
  });
  it("一阶通讯机只读第一盟约，优先六阶异名，进阶可重复并触发晋升", () => {
    const sim = setup();
    use(sim, "简易通讯机", true);
    expect(sim.units.value.map((u) => u.name)).toEqual(["A", "C", "C"]);
    use(sim, "简易通讯机");
    expect(sim.units.value[1].copies).toBe(3);
    expect(sim.rewards.value.length).toBe(1);
    expect(sim.money.value).toBe(100);
  });
  it("异名均出池时复制本体", () => {
    const sim = setup({ A: operators.A, B: operators.B });
    use(sim, "简易通讯机");
    expect(sim.units.value.map((u) => u.name)).toEqual(["A", "A"]);
  });
  it.each(["寻呼模块", "人事部记录"])(
    "%s 没有等级内候选时消耗且不改店",
    (name) => {
      const sim = setup({ B: operators.B, C: operators.C }, "C");
      const before = [...sim.shop.value];
      use(sim, name);
      expect(sim.equipmentBag.value).toHaveLength(0);
      expect(sim.shop.value).toEqual(before);
      expect(sim.rewards.value).toHaveLength(0);
      expect(sim.message.value).toContain("无符合条件");
    },
  );
  it("特殊刷新优先第一盟约，不耗免费 D，寻呼只给等级内候选", () => {
    const sim = setup();
    sim.freeRefreshes.value = 1;
    sim.shop.value = ["B", "B", "B"];
    use(sim, "人事部记录");
    expect(sim.shop.value).toEqual(["A", "A", "A"]);
    expect(sim.history.value.at(-1).draw.source).toBe("special");
    expect(sim.freeRefreshes.value).toBe(1);
    use(sim, "寻呼模块");
    expect(sim.rewards.value).toEqual([["A"]]);
  });
  it("玩偶出售后仍生效，存折单独累积，跨回合撤销重做不重复结算", () => {
    const sim = setup();
    use(sim, "精打细算玩偶", true);
    use(sim, "精打细算玩偶");
    use(sim, "见钱眼开玩偶", true);
    purchase(sim, "定期存折");
    purchase(sim, "定期存折");
    sim.units.value.push({ id: 102, name: "B", copies: 1 });
    sim.sell(100);
    sim.nextRound();
    expect(sim.money.value).toBe(12);
    expect(sim.equipmentBag.value.map((i) => i.balance)).toEqual([1, 1]);
    sim.undo();
    expect(sim.round.value).toBe(1);
    sim.redo();
    expect(sim.money.value).toBe(12);
    sim.nextRound();
    expect(sim.money.value).toBe(9);
    sim.equip(102, 0);
    expect(sim.money.value).toBe(11);
    expect(sim.equipmentBag.value[0].balance).toBe(2);
  });
  it("品质独立于干员精锐状态，满槽阻止消耗，替换销毁旧装备", () => {
    const sim = setup();
    const unit = sim.units.value[0];
    unit.copies = 3;
    use(sim, "盟约之币");
    expect(sim.money.value).toBe(101);
    use(sim, "随身身份牌", true);
    expect(sim.layers.value).toEqual({ 甲: 6, 乙: 6 });
    use(sim, "卫戍推荐信");
    use(sim, "维式重锤");
    use(sim, "精打细算玩偶");
    expect(sim.equipmentBag.value).toHaveLength(1);
    sim.destroy(0);
    purchase(sim, "坚守盾牌");
    sim.equip(100, 0, 1);
    expect(unit.equipments).toEqual(["卫戍推荐信", "坚守盾牌"]);
    expect(sim.equipmentBag.value).toHaveLength(0);
    sim.place(100, 1, 0);
    sim.nextRound();
    expect(sim.layers.value).toEqual({ 甲: 7, 乙: 6 });
    expect(sim.money.value).toBe(5);
  });
  it.each([true, false])(
    "博士投影进阶=%s，按时晋升占三张且没有奖励",
    (advanced) => {
      const sim = setup();
      use(sim, "博士投影", advanced);
      expect(sim.units.value[0].copies).toBe(advanced ? 3 : 1);
      sim.nextRound();
      expect(remainingCopies(operators, sim.units.value, {}, "A")).toBe(21);
      expect(sim.rewards.value).toEqual([]);
      expect(sim.units.value[0].equipments ?? []).toEqual([]);
    },
  );
  it("整备区满时原地合成，额外获得溢出后补位或清理", () => {
    const sim = setup();
    sim.units.value.push(
      { id: 101, name: "A", copies: 1 },
      ...Array.from({ length: 8 }, (_, i) => ({
        id: 102 + i,
        name: "B",
        copies: 3,
      })),
    );
    sim.shop.value = ["B", "A"];
    sim.buy(0);
    expect(sim.money.value).toBe(100);
    sim.buy(1);
    expect(sim.units.value).toHaveLength(9);
    const elite = sim.units.value.find((u) => u.name === "A");
    sim.equipmentBag.value.push({ name: "简易通讯机", advanced: true });
    sim.equip(elite.id, 0);
    expect(sim.units.value).toHaveLength(11);
    expect(sim.visibleUnits.value).toHaveLength(10);
    sim.place(102, 1, 0);
    expect(sim.visibleUnits.value).toHaveLength(11);
    sim.withdraw(102);
    expect(sim.units.value.find((u) => u.id === 102).x).toBe(1);
    sim.equipmentBag.value.push({ name: "紧急调度券" });
    sim.equip(elite.id, 0);
    expect(sim.units.value).toHaveLength(12);
    sim.nextRound();
    expect(sim.units.value).toHaveLength(11);
  });
  it("背包满格允许同名进阶，拒绝普通购买，溢出物品不能使用", () => {
    const sim = setup();
    for (let i = 0; i < 4; i++) purchase(sim, "定期存折");
    purchase(sim, "盟约之币");
    purchase(sim, "盟约之币");
    expect(sim.equipmentBag.value[4]).toMatchObject({ advanced: true });
    const before = sim.money.value;
    purchase(sim, "简易通讯机");
    expect(sim.money.value).toBe(before);
    sim.equipmentBag.value.push({ name: "盟约之币" });
    sim.equip(100, 5);
    expect(sim.money.value).toBe(before);
    sim.nextRound();
    expect(sim.equipmentBag.value.length).toBe(5);
  });
  it("调度券从现店取走干员，拟态物质补第三张", () => {
    const sim = setup();
    sim.shop.value = ["B", null, "A"];
    use(sim, "紧急调度券", true);
    expect(sim.shop.value).toEqual([null, null, null]);
    use(sim, "拟态物质");
    expect(sim.units.value.find((u) => u.name === "A").copies).toBe(3);
  });
  it("促销券六选二，重复候选分别领取并进阶", () => {
    const sim = setup();
    use(sim, "一次性促销券", true);
    expect(sim.equipmentRewards.value[0].choices).toHaveLength(6);
    sim.takeEquipment(0);
    sim.takeEquipment(0);
    expect(sim.equipmentRewards.value).toHaveLength(0);
    expect(sim.equipmentBag.value[0].advanced).toBe(true);
  });
  it("信标返还装备不加钱，同阶二选一", () => {
    const sim = setup();
    use(sim, "卫戍推荐信");
    use(sim, "信标");
    expect(sim.units.value).toEqual([]);
    expect(sim.money.value).toBe(100);
    expect(sim.rewards.value).toEqual([["A", "B"]]);
    expect(sim.equipmentBag.value[0].name).toBe("卫戍推荐信");
  });
  it("冻结主动解除，免费次数跨回合，撤销后重抽结果相同", () => {
    const sim = setup();
    sim.freeRefreshes.value = 2;
    sim.nextRound();
    sim.toggleFreeze();
    sim.refresh();
    expect(sim.freeRefreshes.value).toBe(1);
    expect(sim.frozen.value).toBe(false);
    const cards = [...sim.shop.value];
    sim.undo();
    expect(sim.frozen.value).toBe(true);
    vi.mocked(Math.random).mockReturnValue(0.99);
    sim.refresh();
    expect(sim.shop.value).toEqual(cards);
    expect(sim.canRedo.value).toBe(false);
  });
  it("部署上限、交换、撤销、重做及额外收入", () => {
    const sim = setup();
    sim.units.value.push(
      ...Array.from({ length: 8 }, (_, i) => ({
        name: "B",
        id: 200 + i,
        copies: 1,
        x: i,
        y: 0,
      })),
    );
    sim.place(100, 8, 0);
    expect(sim.units.value[0].x).toBeUndefined();
    use(sim, "人事部文档");
    sim.place(100, 8, 0);
    sim.place(100, 0, 0);
    expect(sim.units.value[1].x).toBe(8);
    sim.undo();
    expect(sim.units.value[1].x).toBe(0);
    sim.redo();
    expect(sim.units.value[1].x).toBe(8);
    sim.extraIncome.value = -2;
    sim.incomeNote.value = "更正";
    sim.addIncome();
    expect(sim.money.value).toBe(98);
    expect(sim.history.value.at(-1).action).toContain("更正");
  });
  it("存钱罐随机区间，远见奖励撤销后不重复", () => {
    const sim = setup();
    use(sim, "驮兽储蓄罐");
    expect(sim.money.value).toBe(101);
    vi.mocked(Math.random).mockReturnValue(0.999);
    use(sim, "驮兽储蓄罐", true);
    expect(sim.money.value).toBe(113);
    sim.setLayers("远见", 80);
    sim.undo();
    expect(sim.money.value).toBe(113);
    sim.redo();
    expect(sim.money.value).toBe(129);
  });
  it("低价招募、老鲤整备收入与温蒂出售价格", () => {
    const sim = setup(version.operators, "老鲤");
    expect(sim.purchasePrice("真理")).toBe(1);
    sim.nextRound();
    expect(sim.money.value).toBe(6);
    sim.rewards.value = [["温蒂"]];
    sim.takeReward("温蒂");
    sim.sell(sim.units.value.at(-1).id);
    expect(sim.money.value).toBe(9);
  });
  it("连续交易回滚保留历史条目，分支不改写旧成交", () => {
    const sim = setup();
    sim.buy(0);
    const first = sim.history.value.at(-1).action;
    sim.buy(1);
    const merged = sim.history.value.at(-1).action;
    sim.undo();
    expect(sim.history.value.at(-1).action).toBe(first);
    sim.redo();
    expect(sim.history.value.at(-1).action).toBe(merged);
    sim.undo();
    sim.refresh();
    expect(sim.history.value.at(-2).action).toBe(first);
  });
  it("临时乌萨斯层数只保留已转化部分，战斗开始固定一次", () => {
    const sim = setup(version.operators);
    sim.units.value = ["烈夏", "折桠", "真理"].map((name, i) => ({
      id: 100 + i,
      name,
      copies: 1,
      x: i,
      y: 0,
    }));
    expect(sim.activeCovenants.value.乌萨斯).toBe(true);
    expect(
      sim.battleEffects.value.find((e) => e.unit.name === "烈夏").count,
    ).toBe(1);
    sim.nextRound();
    expect(sim.layers.value.乌萨斯).toBe(2);
    sim.withdraw(100);
    sim.nextRound();
    expect(sim.layers.value.乌萨斯).toBe(2);
  });
  it("首刷触发复奏，重复刷新不再加层", () => {
    const sim = setup(version.operators, "复奏");
    sim.units.value.push(
      ...Object.entries(version.operators)
        .filter(
          ([name, op]) => name !== "复奏" && op.covenants.includes("叙拉古"),
        )
        .slice(0, 4)
        .map(([name], i) => ({ id: 200 + i, name, copies: 1, x: i, y: 0 })),
    );
    sim.refresh();
    expect(sim.layers.value.叙拉古).toBe(3);
    sim.refresh();
    expect(sim.layers.value.叙拉古).toBe(3);
  });
  it("第十四回合结束锁定操作，撤销后可继续操作", () => {
    const sim = setup();
    sim.round.value = 14;
    sim.nextRound();
    sim.refresh();
    expect(sim.money.value).toBe(100);
    sim.undo();
    expect(sim.finished.value).toBe(false);
    sim.refresh();
    expect(sim.money.value).toBe(99);
  });
});
