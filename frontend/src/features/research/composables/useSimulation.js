import { computed, ref, watch } from "vue";
import {
  drawPromotionReward,
  drawShop,
  drawShopEquipment,
  incomeForRound,
  operatorPrice,
  operatorTier,
  recruit,
  remainingCopies,
  SHOP_SLOTS,
  TIER_COPIES,
  upgradeCost,
} from "@/features/research/domain/simulation.js";

export function useSimulation(operators, equipments) {
  const round = ref(1),
    level = ref(1),
    roundsSinceUpgrade = ref(0);
  const money = ref(incomeForRound(1)),
    units = ref([]),
    shop = ref([]);
  const shopEquipment = ref(null),
    equipmentBag = ref([]);
  const rewards = ref([]),
    frozen = ref(false),
    miracle = ref(0);
  const extraIncome = ref(0),
    teammateCopies = ref({});
  const teammateName = ref(Object.keys(operators.value)[0]),
    teammateAmount = ref(0);
  const history = ref([]),
    message = ref("购买干员后，拖入亮起的部署格；也可点选干员再点格子。");
  const feedbackId = ref(0);
  let nextId = 1;
  const miracleActive = computed(
    () => Number.isFinite(miracle.value) && miracle.value >= 100,
  );
  const cost = computed(() =>
    level.value === 6 ? 0 : upgradeCost(level.value, roundsSinceUpgrade.value),
  );
  const maxCopies = computed(
    () => TIER_COPIES[operatorTier(operators.value, teammateName.value) - 1],
  );
  function notify(text) {
    message.value = text;
    feedbackId.value += 1;
  }
  function record(action) {
    history.value.push({ round: round.value, action });
    notify(action);
  }
  function refill(retained = [], retainedEquipment = null) {
    shop.value = drawShop(
      operators.value,
      units.value,
      teammateCopies.value,
      level.value,
      { miracle: miracleActive.value, retained },
    );
    shopEquipment.value =
      retainedEquipment || drawShopEquipment(equipments.value, level.value);
  }
  function logShop() {
    history.value.push({
      round: round.value,
      action: `商店：${shop.value.map((name) => name || "空").join("、")}；装备：${shopEquipment.value || "空"}`,
    });
  }
  refill();
  logShop();
  function toggleFreeze() {
    frozen.value = !frozen.value;
    record(
      frozen.value
        ? "商店已冻结：下回合保留现有卡牌，补齐空位"
        : "已取消冻结：下回合自动刷新商店",
    );
  }
  function addIncome() {
    if (!Number.isSafeInteger(extraIncome.value) || extraIncome.value <= 0)
      return notify("额外收入请输入大于 0 的整数");
    money.value += extraIncome.value;
    record(`额外收入 +${extraIncome.value} · 当前资金 ${money.value}`);
    extraIncome.value = 0;
  }
  watch(teammateName, (name) => {
    teammateAmount.value = teammateCopies.value[name] || 0;
  });
  function setTeammateCopies() {
    const name = teammateName.value;
    const available =
      remainingCopies(operators.value, units.value, {}, name) -
      shop.value.filter((card) => card === name).length;
    if (
      !Number.isInteger(teammateAmount.value) ||
      teammateAmount.value < 0 ||
      teammateAmount.value > available
    ) {
      return notify(
        `队友占池请输入 0～${available} 的整数（已扣除己方与商店持有）`,
      );
    }
    teammateCopies.value = {
      ...teammateCopies.value,
      [name]: teammateAmount.value,
    };
    record(`已录入队友持有 ${name} ×${teammateAmount.value}`);
  }
  function upgrade() {
    if (level.value === 6) return notify("商店已达到最高等级");
    if (money.value < cost.value)
      return notify(`升级还需 ${cost.value - money.value} 资金`);
    const spent = cost.value;
    money.value -= spent;
    level.value += 1;
    roundsSinceUpgrade.value = 0;
    while (shop.value.length < SHOP_SLOTS[level.value - 1])
      shop.value.push(null);
    record(
      `商店升至 ${level.value} 级 · −${spent} 资金 · 刷新后抽取新阶数干员`,
    );
  }
  function refresh() {
    if (money.value < 1) return notify("资金不足，刷新需要 1 资金");
    money.value -= 1;
    refill();
    logShop();
    record(
      `商店已刷新 · −1 资金${miracleActive.value ? " · 最右栏为本阶保底" : ""}${frozen.value ? " · 继续保持冻结" : ""}`,
    );
  }
  function obtain(name) {
    const outcome = recruit(units.value, name, nextId++);
    units.value = outcome.units;
    if (outcome.promoted) {
      record(`${name} 三合一晋升精锐 · 保留已部署站位`);
      const choices = drawPromotionReward(
        operators.value,
        units.value,
        teammateCopies.value,
        level.value,
        Math.random,
        shop.value,
      );
      if (choices.length) rewards.value.push(choices);
    }
  }
  function buy(index) {
    const name = shop.value[index];
    if (!name) return;
    const price = operatorPrice(operators.value, name);
    if (money.value < price)
      return notify(`招募 ${name} 还需 ${price - money.value} 资金`);
    money.value -= price;
    shop.value[index] = null;
    record(`已招募 ${name} · −${price} 资金 · 已加入整备区`);
    obtain(name);
  }
  function takeReward(name) {
    rewards.value.shift();
    record(`已领取免费干员 ${name}`);
    obtain(name);
  }
  function buyEquipment() {
    const name = shopEquipment.value;
    if (!name) return;
    const price = equipments.value[name].price;
    if (money.value < price)
      return notify(`购买 ${name} 还需 ${price - money.value} 资金`);
    money.value -= price;
    equipmentBag.value.push(name);
    shopEquipment.value = null;
    record(`已购买 ${name} · −${price} 资金 · 已放入装备包`);
  }
  function sell(id) {
    const unit = units.value.find((item) => item.id === id);
    units.value = units.value.filter((item) => item.id !== id);
    money.value += 1;
    record(
      `已出售 ${unit.name}${unit.copies === 3 ? "（精锐）" : ""} · +1 资金`,
    );
  }
  function nextRound() {
    if (round.value >= 14) return;
    round.value += 1;
    roundsSinceUpgrade.value += 1;
    money.value = incomeForRound(round.value);
    extraIncome.value = 0;
    const wasFrozen = frozen.value;
    refill(wasFrozen ? shop.value : [], wasFrozen ? shopEquipment.value : null);
    frozen.value = false;
    logShop();
    record(
      `第 ${round.value} 回合 · 资金重置为 ${money.value} · ${wasFrozen ? "已保留冻结卡牌并补位，冻结已解除" : "商店已自动刷新"}`,
    );
  }
  return {
    round,
    level,
    money,
    units,
    shop,
    shopEquipment,
    equipmentBag,
    rewards,
    frozen,
    miracle,
    miracleActive,
    extraIncome,
    teammateCopies,
    teammateName,
    teammateAmount,
    maxCopies,
    history,
    message,
    feedbackId,
    cost,
    notify,
    record,
    toggleFreeze,
    addIncome,
    setTeammateCopies,
    upgrade,
    refresh,
    buy,
    buyEquipment,
    takeReward,
    sell,
    nextRound,
  };
}
