import { computeCovenantStats } from "@/features/covenants";
import { computed, ref, watch } from "vue";
import { equipToOperator, removeOperatorEquipment } from "@/features/equipment";
import { getEffectiveOperatorCovenants } from "@/entities/operator";
import {
  adjacentUnit,
  battleTriggerLimit,
  obtainedEquipment,
  simulationCovenants,
  traitLayerChanges,
  triggeredTraits,
} from "@/features/research/domain/simulationEffects.js";
import {
  drawPromotionReward,
  drawPoolCard,
  drawShop,
  drawShopEquipment,
  incomeForRound,
  operatorPrice,
  operatorTier,
  promotionCopies,
  shopPool,
  recruit,
  remainingCopies,
  SHOP_SLOTS,
  TIER_COPIES,
  upgradeCost,
} from "@/features/research/domain/simulation.js";

export function useSimulation(operators, equipments, covenants = ref({}), eligibleOperators = operators) {
  const round = ref(1),
    level = ref(1),
    roundsSinceUpgrade = ref(0);
  const money = ref(incomeForRound(1)),
    units = ref([]),
    shop = ref([]);
  const shopEquipment = ref(null),
    equipmentBag = ref([]);
  const rewards = ref([]),
    frozen = ref(false);
  const layers = ref({}),
    freeRefreshes = ref(0),
    battleCounts = ref({});
  const finished = ref(false);
  const foresightPeak = ref(0),
    miracleUnlocked = ref(false);
  const roundRefreshes = ref(0),
    roundObtained = ref(0),
    roundSpent = ref(0);
  const version = computed(() => ({
    operators: operators.value,
    equipments: equipments.value,
    covenants: covenants.value,
  }));
  const activeCovenants = computed(() =>
    simulationCovenants(units.value, version.value),
  );
  const miracle = computed({
    get: () => layers.value["奇迹"] || 0,
    set: (value) => setLayers("奇迹", value),
  });
  const foresight = computed({
    get: () => layers.value["远见"] || 0,
    set: (value) => setLayers("远见", value),
  });
  const investor = computed({
    get: () => layers.value["投资人"] || 0,
    set: (value) => setLayers("投资人", value),
  });
  const investorTriggersAtLevel = computed(() =>
    investor.value >= 100 ? 3 : 2,
  );
  const investorMultiplier = computed(() =>
    activeCovenants.value["投资人"] ? investorTriggersAtLevel.value : 1,
  );
  const miracleChanceAtLevel = computed(() =>
    Math.min(1, (18 + 0.25 * miracle.value) / 100),
  );
  const miracleChance = computed(() =>
    activeCovenants.value["奇迹"] ? miracleChanceAtLevel.value : 0,
  );
  const refreshPrice = computed(() => (freeRefreshes.value > 0 ? 0 : 1));
  const extraIncome = ref(0),
    teammateCopies = ref({});
  const teammateName = ref(Object.keys(eligibleOperators.value)[0]),
    teammateAmount = ref(0);
  const history = ref([]),
    message = ref("购买干员后，拖入亮起的部署格；也可点选干员再点格子。");
  const feedbackId = ref(0);
  let nextId = 1;
  let nextRoundIncome = 0;
  const canPromote = (name) => promotionCopies(units.value, name).length === 2;
  const miracleActive = computed(() => miracleUnlocked.value);
  watch(
    miracle,
    (value) => {
      if (value >= 100) miracleUnlocked.value = true;
    },
    { flush: "sync" },
  );
  watch(
    foresight,
    (value) => {
      if (value <= foresightPeak.value) return;
      const income =
        (Math.floor(value / 10) - Math.floor(foresightPeak.value / 10)) * 2;
      foresightPeak.value = value;
      if (income) {
        money.value += income;
        record(`远见达到 ${value} 层 · +${income} 资金`);
      }
    },
    { flush: "sync" },
  );
  const battleEffects = computed(() =>
    units.value
      .filter((unit) => unit.x !== undefined)
      .flatMap((unit) =>
        triggeredTraits(unit, operators.value).flatMap((trait, index) => {
          if (
            !/战斗|开启技能|部署时/.test(trait.trigger || "") ||
            !/层数\+/.test(trait.description)
          )
            return [];
          const key = `${unit.id}:${index}`;
          return [
            {
              key,
              unit,
              trait,
              limit: battleTriggerLimit(trait),
              count: battleCounts.value[key] ?? battleTriggerLimit(trait),
            },
          ];
        }),
      ),
  );
  function setLayers(name, value) {
    if (!Number.isSafeInteger(value) || value < 0)
      return notify("盟约层数请输入非负整数");
    layers.value[name] = value;
  }
  function purchasePrice(name) {
    const discount =
      (foresightPeak.value >= 80 ? 1 : 0) +
      (foresightPeak.value >= 150 ? 1 : 0);
    return Math.max(
      0,
      operatorPrice(operators.value, name) -
        (operators.value[name].covenants?.includes("远见") ? discount : 0),
    );
  }
  function applyLayers(changes) {
    for (const [name, amount] of Object.entries(changes)) {
      if (amount) layers.value[name] = (layers.value[name] || 0) + amount;
    }
  }
  function effectContext() {
    return {
      units: units.value,
      version: version.value,
      active: activeCovenants.value,
      layers: layers.value,
      refreshes: roundRefreshes.value,
      obtained: roundObtained.value,
      spent: roundSpent.value,
      level: level.value,
    };
  }
  function runTrait(unit, trait, battleEvents) {
    const changes = traitLayerChanges(unit, trait, {
      ...effectContext(),
      battleEvents,
    });
    applyLayers(changes);
    const details = Object.entries(changes)
      .filter(([, amount]) => amount)
      .map(([name, amount]) => `${name} +${amount}`);
    if (details.length)
      record(`${unit.name} · ${trait.trigger} · ${details.join("、")}`);
    if (trait.trigger !== "获得时") return;
    const reward = obtainedEquipment(unit, trait, equipments.value);
    if (reward) {
      // 凯瑟琳暂按形态对应的候选锤子等概率抽取。
      const choices = reward.choices || reward.names;
      const gained = Array.from(
        { length: reward.count || 1 },
        () => choices[Math.floor(Math.random() * choices.length)],
      );
      equipmentBag.value.push(...gained);
      record(`${unit.name} 获得装备：${gained.join("、")}`);
    }
    if (/获得[一两12]次?免费刷新/.test(trait.description)) {
      let amount = /获得[两2]/.test(trait.description) ? 2 : 1;
      if (trait.description.includes("触发2次后升级")) {
        unit.refreshTriggers = (unit.refreshTriggers || 0) + 1;
        amount = Math.min(3, 1 + Math.floor((unit.refreshTriggers - 1) / 2));
      }
      freeRefreshes.value += amount;
      record(`${unit.name} · 免费刷新 +${amount}`);
    }
  }
  function triggerObtained(unit) {
    const times = investorMultiplier.value;
    for (let count = 0; count < times; count += 1) {
      for (const trait of triggeredTraits(unit, operators.value).filter(
        (item) => item.trigger === "获得时",
      ))
        runTrait(unit, trait);
    }
  }
  function settlePhase(phase) {
    for (const unit of units.value) {
      for (const trait of triggeredTraits(unit, operators.value)) {
        if (unit.x === undefined && !trait.description.includes("整备区也生效"))
          continue;
        const matches =
          phase === "start"
            ? /进入休整期时|休整期开始时/.test(trait.trigger || "")
            : trait.trigger === "休整期结束时";
        if (!matches) continue;
        runTrait(unit, trait);
        if (trait.description.includes("其他干员的“获得时”")) {
          for (
            let distance = 1;
            distance <= (unit.copies === 3 ? 2 : 1);
            distance += 1
          ) {
            const target = adjacentUnit(unit, units.value, distance);
            if (target) triggerObtained(target);
          }
        }
      }
    }
  }
  const cost = computed(() =>
    level.value === 6 ? 0 : upgradeCost(level.value, roundsSinceUpgrade.value),
  );
  const maxCopies = computed(
    () => teammateName.value ? TIER_COPIES[operatorTier(operators.value, teammateName.value) - 1] : 0,
  );
  function notify(text) {
    message.value = text;
    feedbackId.value += 1;
  }
  let transactionEffects = null;
  function record(action, draw) {
    if (transactionEffects) {
      transactionEffects.set(action, (transactionEffects.get(action) || 0) + 1);
      return;
    }
    history.value.push({ round: round.value, action, ...(draw && { draw }) });
    notify(action);
  }
  function recordTransaction(action, settle, trade) {
    const effects = new Map();
    transactionEffects = effects;
    try {
      settle();
    } finally {
      transactionEffects = null;
    }
    const details = Array.from(effects, ([text, count]) =>
      count > 1 ? `${text} ×${count}` : text,
    );
    const text = [action, ...details].join(" ｜ ");
    const previous = history.value.at(-1);
    if (
      trade &&
      previous?.trade?.kind === trade.kind &&
      previous.round === round.value
    ) {
      previous.trade.names.push(trade.name);
      previous.trade.cost += trade.price;
      previous.trade.effects.push(...details);
      const { names, cost, effects } = previous.trade;
      previous.action = [
        `${trade.kind} ${names.join("、")} ${trade.kind === "已出售" ? "+" : "−"}${cost}`,
        ...effects,
      ].join(" ｜ ");
      notify(text);
    } else {
      record(text);
      if (trade)
        history.value.at(-1).trade = {
          kind: trade.kind,
          names: [trade.name],
          cost: trade.price,
          effects: details,
        };
    }
  }
  function refill(source, retained = [], retainedEquipment = null) {
    shop.value = drawShop(
      eligibleOperators.value,
      units.value,
      teammateCopies.value,
      level.value,
      { miracle: miracleActive.value, retained },
    );
    shopEquipment.value =
      retainedEquipment || drawShopEquipment(equipments.value, level.value);
    return {
      source,
      level: level.value,
      shown: shop.value.filter((name, index) => name && !retained[index]).length,
      miracle: miracleActive.value,
    };
  }
  function shopDescription() {
    return `商店：${shop.value.map((name) => name || "空").join("、")}；装备：${shopEquipment.value || "空"}`;
  }
  history.value.push({ round: round.value, draw: refill("opening"), action: shopDescription() });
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
  watch(eligibleOperators, allowed => {
    teammateCopies.value = Object.fromEntries(
      Object.entries(teammateCopies.value).filter(([name]) => name in allowed),
    );
    if (!(teammateName.value in allowed))
      teammateName.value = Object.keys(allowed)[0];
    if (history.value.length === 1) {
      const draw = refill("opening");
      history.value[0] = { round: 1, action: shopDescription(), draw };
    } else {
      shop.value = shop.value.map(name => name && name in allowed ? name : null);
    }
  });
  watch(teammateName, (name) => {
    teammateAmount.value = teammateCopies.value[name] || 0;
  });
  function setTeammateCopies(
    name = teammateName.value,
    amount = teammateAmount.value,
  ) {
    const available =
      remainingCopies(operators.value, units.value, {}, name) -
      shop.value.filter((card) => card === name).length;
    if (!Number.isInteger(amount) || amount < 0 || amount > available) {
      return notify(
        `队友占池请输入 0～${available} 的整数（已扣除己方与商店持有）`,
      );
    }
    teammateCopies.value = {
      ...teammateCopies.value,
      [name]: amount,
    };
    if (teammateName.value === name) teammateAmount.value = amount;
    notify(`已录入队友持有 ${name} ×${amount}`);
  }
  function upgrade() {
    if (level.value === 6) return notify("商店已达到最高等级");
    if (money.value < cost.value)
      return notify(`升级还需 ${cost.value - money.value} 资金`);
    const spent = cost.value;
    money.value -= spent;
    roundSpent.value += spent;
    level.value += 1;
    roundsSinceUpgrade.value = 0;
    while (shop.value.length < SHOP_SLOTS[level.value - 1])
      shop.value.push(null);
    record(
      `商店升至 ${level.value} 级 · −${spent} 资金 · 刷新后抽取新阶数干员`,
    );
  }
  function refresh() {
    const price = refreshPrice.value;
    if (money.value < price) return notify("资金不足，刷新需要 1 资金");
    money.value -= price;
    roundSpent.value += price;
    if (!price) freeRefreshes.value -= 1;
    roundRefreshes.value += 1;
    const draw = refill(price ? "paid" : "free");
    const bonus = miracleChance.value && Math.random() < miracleChance.value;
    if (bonus) freeRefreshes.value += 1;
    record(
      [
        `刷新${price ? "" : "（免费）"}`,
        shopDescription(),
        bonus ? "奇迹 · 下次免费" : "",
      ]
        .filter(Boolean)
        .join(" ｜ "),
      draw,
    );
    notify(
      `商店已刷新${miracleActive.value ? " · 本阶保底" : ""}${freeRefreshes.value ? " · 剩余免费刷新 " + freeRefreshes.value + " 次" : ""}`,
    );
  }
  function obtain(name) {
    const beforeEliteIds = new Set(
      units.value.filter((unit) => unit.copies === 3).map((unit) => unit.id),
    );
    const outcome = recruit(units.value, name, nextId++);
    units.value = outcome.units;
    equipmentBag.value.push(...outcome.returnedEquipment);
    roundObtained.value += 1;
    const unit = outcome.promoted
      ? units.value.find(
          (item) =>
            item.name === name &&
            item.copies === 3 &&
            item.id !== nextId - 1 &&
            !beforeEliteIds.has(item.id),
        )
      : units.value.find((item) => item.id === nextId - 1);
    triggerObtained(unit);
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
    const price = purchasePrice(name);
    if (money.value < price)
      return notify(`招募 ${name} 还需 ${price - money.value} 资金`);
    money.value -= price;
    roundSpent.value += price;
    shop.value[index] = null;
    recordTransaction(`已招募 ${name} −${price}`, () => obtain(name), {
      kind: "已招募",
      name,
      price,
    });
  }
  function takeReward(name) {
    if (!rewards.value[0]?.includes(name)) return;
    rewards.value.shift();
    recordTransaction(`已领取免费干员 ${name}`, () => obtain(name));
  }
  function buyEquipment() {
    const name = shopEquipment.value;
    if (!name) return;
    const price = equipments.value[name].price;
    if (money.value < price)
      return notify(`购买 ${name} 还需 ${price - money.value} 资金`);
    money.value -= price;
    roundSpent.value += price;
    equipmentBag.value.push(name);
    shopEquipment.value = null;
    record(`已购买 ${name} · −${price} 资金 · 已放入装备包`);
  }
  function sell(id) {
    const unit = units.value.find((item) => item.id === id);
    if (!unit) return;
    const name = unit.name + (unit.copies === 3 ? "（精锐）" : "");
    recordTransaction(
      `已出售 ${name} +1`,
      () => {
        const traits = triggeredTraits(unit, operators.value).filter(
          (trait) => trait.trigger === "售出时",
        );
        const deployed = units.value.filter((item) => item.x !== undefined);
        units.value = units.value.filter((item) => item.id !== id);
        money.value += 1;
        if (unit.equipments?.length) {
          equipmentBag.value.push(...unit.equipments);
          record(`返还 ${unit.equipments.join("、")}`);
        }
        for (const { description } of traits) {
          const income = /下回合额外获得(\d+)资金/.exec(description);
          if (income) {
            nextRoundIncome += Number(income[1]);
            record(`${unit.name} · 下回合资金 +${income[1]}`);
          } else if (description.includes("免费特殊招募")) {
            const tier = unit.copies === 3 ? 5 : 1;
            const choices = drawPromotionReward(
              operators.value,
              units.value,
              teammateCopies.value,
              level.value,
              Math.random,
              shop.value,
              [tier],
            );
            if (choices.length) rewards.value.push(choices);
            record(
              `吉星 · ${tier} 阶特殊招募${choices.length ? "" : "（候选池已空）"}`,
            );
          } else if (description.includes("当前人数最多盟约")) {
            const counts = computeCovenantStats(deployed, version.value).counts;
            const max = Math.max(...Object.values(counts));
            const candidates = shopPool(
              operators.value,
              units.value,
              teammateCopies.value,
              level.value,
              shop.value,
            ).filter(
              ({ name }) =>
                name !== unit.name &&
                operators.value[name].covenants?.some((c) => counts[c] === max),
            );
            const card = drawPoolCard(candidates);
            if (card) {
              record(`伊桑 · 获得 ${card.name}`);
              obtain(card.name);
            } else record("伊桑 · 无符合条件的干员");
          }
        }
      },
      { kind: "已出售", name, price: 1 },
    );
  }
  function nextRound(fieldId = "02") {
    if (finished.value) return;
    const positions = units.value
      .filter((unit) => unit.x !== undefined)
      .sort((a, b) => a.y - b.y || a.x - b.x)
      .map(
        (unit) =>
          `${unit.name}（${unit.x + 1},${unit.y + 1} ${["↑", "→", "↓", "←"][unit.direction ?? 1]}）`,
      );
    record(`最终站位 #${fieldId} · ${positions.join("、") || "无人部署"}`);
    const previousMoney = money.value;
    settlePhase("end");
    for (const effect of battleEffects.value)
      runTrait(effect.unit, effect.trait, effect.count);
    const earned = money.value - previousMoney;
    if (round.value === 14) {
      finished.value = true;
      record("对局结束");
      return;
    }
    round.value += 1;
    roundsSinceUpgrade.value += 1;
    money.value = incomeForRound(round.value) + earned + nextRoundIncome;
    nextRoundIncome = 0;
    roundRefreshes.value = 0;
    roundObtained.value = 0;
    roundSpent.value = 0;
    battleCounts.value = {};
    settlePhase("start");
    extraIncome.value = 0;
    const wasFrozen = frozen.value;
    const draw = refill(wasFrozen ? "frozen" : "round", wasFrozen ? shop.value : [], wasFrozen ? shopEquipment.value : null);
    frozen.value = false;
    record(
      `资金重置为 ${money.value} · ${wasFrozen ? "已保留冻结卡牌并补位，冻结已解除" : "商店已自动刷新"}`,
    );
    history.value.push({ round: round.value, action: shopDescription(), draw });
  }
  function equip(id, name) {
    const unit = units.value.find((item) => item.id === id);
    const index = equipmentBag.value.indexOf(name);
    if (!unit || index < 0) return notify("请先选择干员和装备包中已有的装备");
    const result = equipToOperator(unit, name);
    if (!result.ok)
      return notify(
        result.reason === "duplicated"
          ? "不能重复穿戴同名装备"
          : "每名干员最多穿戴两件装备",
      );
    equipmentBag.value.splice(index, 1);
    if (name === "盟约之币") money.value += unit.copies === 3 ? 2 : 1;
    else if (name === "随身身份牌")
      applyLayers(
        Object.fromEntries(
          getEffectiveOperatorCovenants(unit, version.value).map((covenant) => [
            covenant,
            unit.copies === 3 ? 6 : 3,
          ]),
        ),
      );
    else unit.equipments = result.equipments;
    record(
      `${unit.name} ${name === "盟约之币" || name === "随身身份牌" ? "使用" : "装备"}了 ${name}`,
    );
  }
  function unequip(id, slot) {
    const unit = units.value.find((item) => item.id === id);
    const name = unit.equipments[slot];
    equipmentBag.value.push(name);
    unit.equipments = removeOperatorEquipment(unit, slot);
    record(`${unit.name} 卸下了 ${name} · 已放回装备包`);
  }
  function setBattleCount(key, value) {
    if (!Number.isSafeInteger(value) || value < 0)
      return notify("战斗触发次数请输入非负整数");
    battleCounts.value[key] = value;
  }
  return {
    finished,
    layers,
    foresight,
    investor,
    activeCovenants,
    investorMultiplier,
    investorTriggersAtLevel,
    miracleChanceAtLevel,
    miracleChance,
    freeRefreshes,
    refreshPrice,
    purchasePrice,
    canPromote,
    battleEffects,
    setBattleCount,
    setLayers,
    equip,
    unequip,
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
