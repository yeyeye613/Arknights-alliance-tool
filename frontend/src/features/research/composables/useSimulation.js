import { useMatchHistory } from "@/features/research/composables/useMatchHistory.js";
import {
  BAG_LIMIT,
  BENCH_LIMIT,
  communicatorCards,
  itemChoices,
  itemEffect,
  mergeTarget,
  wornItems,
} from "@/features/research/domain/simulationItems.js";
import { computeCovenantStats } from "@/features/covenants";
import { computed, ref, watch } from "vue";
import { equipToOperator, removeOperatorEquipment } from "@/features/equipment";
import { getEffectiveOperatorCovenants } from "@/entities/operator";
import {
  adjacentUnit,
  battleTriggerLimit,
  obtainedEquipment,
  simulationCovenantStats,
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
  SHOP_SLOTS,
  upgradeCost,
} from "@/features/research/domain/simulation.js";

export function useSimulation(
  operators,
  equipments,
  covenants = ref({}),
  { deferStart = false, selfNames = ref([]) } = {},
) {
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
  const covenantStats = computed(() => simulationCovenantStats(visibleUnits.value, version.value));
  const activeCovenants = computed(() => covenantStats.value.active);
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
  const extraIncome = ref(0);
  const history = ref([]),
    message = ref("购买干员后，拖入亮起的部署格；也可点选干员再点格子。");
  const feedbackId = ref(0);
  const nextId = ref(1),
    nextRoundIncome = ref(0);
  const temporary = ref(0),
    guaranteedFaction = ref(0),
    phaseIncome = ref(0);
  const permanent = ref(0),
    oneTime = ref(0),
    deployLimit = ref(8);
  const equipmentRewards = ref([]),
    incomeNote = ref("");
  const income = ref({ 自然收入: money.value });
  const benchCount = computed(
    () => units.value.filter((u) => u.x === undefined).length,
  );
  const visibleUnits = computed(() => {
    let count = 0;
    return units.value.filter(
      (u) => u.x !== undefined || ++count <= BENCH_LIMIT,
    );
  });
  const { random, action, ...undoState } = useMatchHistory(
    {
      round,
      level,
      roundsSinceUpgrade,
      units,
      shop,
      shopEquipment,
      equipmentBag,
      rewards,
      frozen,
      foresightPeak,
      miracleUnlocked,
      layers,
      freeRefreshes,
      battleCounts,
      finished,
      roundRefreshes,
      roundObtained,
      roundSpent,
      nextId,
      nextRoundIncome,
      permanent,
      oneTime,
      deployLimit,
      equipmentRewards,
      temporary,
      guaranteedFaction,
      phaseIncome,
      income,
      money,
    },
    history,
    finished,
    notify,
  );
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
          const target = trait.grantsFront ? adjacentUnit(unit, units.value) : unit;
          if (!target) return [];
          const key = `${unit.id}:${index}`;
          return [
            {
              key,
              unit: target,
              source: trait.grantsFront ? unit.name : undefined,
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
      units: visibleUnits.value,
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
    const text = trait.description;
    const gain = /下个休整期额外获得(\d+)资金/.exec(text);
    if (gain) {
      phaseIncome.value += Number(gain[1]);
      record(`${unit.name} · 下回合资金 +${gain[1]}`);
    }
    const price = /自身售出价格\+(\d+).*至多为(\d+)/.exec(text);
    if (price) {
      unit.sellPrice = Math.min(
        Number(price[2]),
        (unit.sellPrice || 1) + Number(price[1]),
      );
      record(`${unit.name} · 售价 ${unit.sellPrice}`);
    }
    if (text.includes("下次刷新至少出现"))
      guaranteedFaction.value += text.includes("两名") ? 2 : 1;
    if (text.includes("件随机装备")) {
      for (let i = 0; i < (text.includes("两件") ? 2 : 1); i++) {
        const name = drawShopEquipment(equipments.value, level.value, random);
        if (name) {
          receive({ name });
          record(`${unit.name} 获得装备：${name}`);
        }
      }
    }
    if (
      text.includes("当前人数最多盟约") &&
      (!text.includes("同一行") ||
        units.value.filter((u) => u.y === unit.y).length >= 3)
    ) {
      grantLargestGroup(unit, false);
    }
    const tempGain = /【乌萨斯】临时层数\+(\d+)/.exec(text);
    if (tempGain && activeCovenants.value.乌萨斯) {
      temporary.value += Number(tempGain[1]) * battleEvents;
      record(
        `${unit.name} · 乌萨斯临时层数 +${Number(tempGain[1]) * battleEvents}`,
      );
    }
    const convert = /转化(\d+)层【乌萨斯】临时层数/.exec(text);
    if (convert && temporary.value) {
      const count = text.includes("每有一名")
        ? units.value.filter(
            (u) =>
              u.x !== undefined &&
              getEffectiveOperatorCovenants(u, version.value).includes(
                "乌萨斯",
              ),
          ).length
        : 1;
      const value = Math.min(temporary.value, Number(convert[1]) * count);
      temporary.value -= value;
      applyLayers({ 乌萨斯: value });
      record(`${unit.name} · 乌萨斯转化 ${value} 层`);
    }
    const changes = traitLayerChanges(unit, trait, {
      ...effectContext(),
      battleEvents,
    });
    if (text.includes("每次触发后升级")) {
      unit.layerTriggers = (unit.layerTriggers || 0) + 1;
      for (const name of Object.keys(changes))
        changes[name] = Math.min(
          unit.layerTriggers,
          Number(/至多叠加(\d+)/.exec(text)[1]),
        );
    }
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
        () => choices[Math.floor(random() * choices.length)],
      );
      gained.forEach((name) => receive({ name }));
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
  function applySalePrice(unit) {
    const fixed = triggeredTraits(unit, operators.value).find((t) =>
      t.description.startsWith("售出价格为"),
    );
    if (fixed) unit.sellPrice = Number(fixed.description.match(/\d+/)[0]);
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
    for (const unit of visibleUnits.value) {
      for (const trait of triggeredTraits(unit, operators.value)) {
        if (unit.x === undefined && !trait.description.includes("整备区也生效"))
          continue;
        const matches =
          phase === "start"
            ? /进入休整期时|休整期开始时/.test(trait.trigger || "")
            : phase === "refresh"
              ? trait.trigger === "刷新时" &&
                (!trait.description.includes("首次主动刷新") ||
                  roundRefreshes.value === 1)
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
  function refill(source, retained = [], retainedEquipment = null, preferred) {
    const guarantee =
      (source === "paid" || source === "free") && guaranteedFaction.value;
    shop.value = drawShop(
      operators.value,
      units.value,
      {},
      level.value,
      {
        miracle: miracleActive.value,
        retained,
        preferred: guarantee ? "谢拉格" : preferred,
        preferredCount: guarantee || Infinity,
      },
      random,
    );
    if (guarantee) guaranteedFaction.value = 0;
    shopEquipment.value =
      retainedEquipment ||
      drawShopEquipment(equipments.value, level.value, random);
    return {
      source,
      level: level.value,
      shownTiers: shop.value.flatMap((name, index) =>
        name && !retained[index] ? [operatorTier(operators.value, name)] : [],
      ),
      miracle: miracleActive.value,
    };
  }
  function shopDescription() {
    return `商店：${shop.value.map((name) => name || "空").join("、")}；装备：${shopEquipment.value || "空"}`;
  }
  function start() {
    history.value.push({
      round: round.value,
      draw: refill("opening"),
      action: shopDescription(),
    });
  }
  if (!deferStart) start();
  function toggleFreeze() {
    frozen.value = !frozen.value;
    record(
      frozen.value
        ? "商店已冻结：下回合保留现有卡牌，补齐空位"
        : "已取消冻结：下回合自动刷新商店",
    );
  }
  function addIncome() {
    if (
      !Number.isSafeInteger(extraIncome.value) ||
      !extraIncome.value ||
      money.value + extraIncome.value < 0
    )
      return notify("请输入非零整数，调整后资金不能为负");
    money.value += extraIncome.value;
    income.value.手动调整 = (income.value.手动调整 || 0) + extraIncome.value;
    record(
      `额外收入 ${extraIncome.value > 0 ? "+" : ""}${extraIncome.value} ${incomeNote.value} · 当前资金 ${money.value}`,
    );
    incomeNote.value = "";
    extraIncome.value = 0;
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
    frozen.value = false;
    roundRefreshes.value += 1;
    const draw = refill(price ? "paid" : "free");
    settlePhase("refresh");
    const bonus = miracleChance.value && random() < miracleChance.value;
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
    const outcome = recruit(units.value, name, nextId.value++);
    units.value = outcome.units;
    for (const removed of outcome.removed) wornItems(removed).forEach(receive);
    roundObtained.value += 1;
    const unit = units.value.at(-1);
    applySalePrice(unit);
    triggerObtained(unit);
    if (outcome.promoted) {
      record(`${name} 三合一晋升精锐 · 保留已部署站位`);
      const choices = drawPromotionReward(
        operators.value,
        units.value,
        {},
        level.value,
        random,
        shop.value,
      );
      if (choices.length) rewards.value.push(choices);
    }
    return unit;
  }
  function buy(index, cell) {
    const name = shop.value[index];
    if (!name) return;
    if (!cell && benchCount.value >= BENCH_LIMIT && !canPromote(name))
      return notify("整备区已满");
    if (
      cell &&
      (!cell.deployable ||
        units.value.some((u) => u.x === cell.x && u.y === cell.y))
    )
      return notify("请选择空的部署格");
    if (
      cell &&
      units.value.length - benchCount.value >= deployLimit.value &&
      !(
        canPromote(name) &&
        promotionCopies(units.value, name).some((u) => u.x !== undefined)
      )
    )
      return notify("部署人数已满");
    const price = purchasePrice(name);
    if (money.value < price)
      return notify(`招募 ${name} 还需 ${price - money.value} 资金`);
    money.value -= price;
    roundSpent.value += price;
    shop.value[index] = null;
    recordTransaction(
      `已招募 ${name} −${price}`,
      () => {
        const unit = obtain(name);
        if (cell && unit.x === undefined) place(unit.id, cell.x, cell.y);
      },
      {
        kind: "已招募",
        name,
        price,
      },
    );
  }
  function takeReward(name) {
    if (!rewards.value[0]?.includes(name)) return;
    if (benchCount.value >= BENCH_LIMIT && !canPromote(name))
      return notify("整备区已满，请先腾出空位");
    rewards.value.shift();
    recordTransaction(`已领取免费干员 ${name}`, () => obtain(name));
  }
  function buyEquipment() {
    const name = shopEquipment.value;
    if (!name) return;
    if (!canReceive(name)) return notify("装备包已满");
    const price = equipments.value[name].price;
    if (money.value < price)
      return notify(`购买 ${name} 还需 ${price - money.value} 资金`);
    money.value -= price;
    roundSpent.value += price;
    receive({ name });
    shopEquipment.value = null;
    record(`已购买 ${name} · −${price} 资金 · 已放入装备包`);
  }
  function grantLargestGroup(
    unit,
    excludeSelf,
    deployed = units.value.filter((u) => u.x !== undefined),
  ) {
    const counts = computeCovenantStats(deployed, version.value).counts;
    const max = Math.max(...Object.values(counts));
    const candidates = shopPool(
      operators.value,
      units.value,
      {},
      excludeSelf ? level.value : 6,
      shop.value,
    ).filter(
      ({ name }) =>
        (!excludeSelf || name !== unit.name) &&
        operators.value[name].covenants?.some((c) => counts[c] === max),
    );
    const card = drawPoolCard(candidates, random);
    if (card) {
      record(`${unit.name} · 获得 ${card.name}`);
      obtain(card.name);
    } else record(`${unit.name} · 无符合条件的干员`);
  }
  function sell(id) {
    const unit = units.value.find((item) => item.id === id);
    if (!unit) return;
    const name = unit.name + (unit.copies === 3 ? "（精锐）" : "");
    const price = unit.sellPrice || 1;
    recordTransaction(
      `已出售 ${name} +${price}`,
      () => {
        const traits = triggeredTraits(unit, operators.value).filter(
          (trait) => trait.trigger === "售出时",
        );
        const deployed = units.value.filter((item) => item.x !== undefined);
        units.value = units.value.filter((item) => item.id !== id);
        money.value += price;
        if (unit.equipments?.length) {
          wornItems(unit).forEach(receive);
          record(`返还 ${unit.equipments.join("、")}`);
        }
        for (const { description } of traits) {
          const income = /下回合额外获得(\d+)资金/.exec(description);
          if (income) {
            nextRoundIncome.value += Number(income[1]);
            record(`${unit.name} · 下回合资金 +${income[1]}`);
          } else if (description.includes("免费特殊招募")) {
            const tier = unit.copies === 3 ? 5 : 1;
            const choices = drawPromotionReward(
              operators.value,
              units.value,
              {},
              level.value,
              random,
              shop.value,
              [tier],
            );
            if (choices.length) rewards.value.push(choices);
            record(
              `吉星 · ${tier} 阶特殊招募${choices.length ? "" : "（候选池已空）"}`,
            );
          } else if (description.includes("当前人数最多盟约")) {
            grantLargestGroup(unit, true, deployed);
          }
        }
      },
      { kind: "已出售", name, price },
    );
  }
  function roundSnapshot() {
    return JSON.parse(JSON.stringify({ round: round.value, level: level.value, money: money.value,
      units: units.value, bag: equipmentBag.value, layers: layers.value, shop: shop.value,
      shopEquipment: shopEquipment.value, frozen: frozen.value, free: freeRefreshes.value,
      income: income.value, limit: deployLimit.value }));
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
    history.value.at(-1).snapshot = roundSnapshot();
    const previousMoney = money.value;
    const lost =
      units.value.length -
      visibleUnits.value.length +
      Math.max(0, equipmentBag.value.length - BAG_LIMIT);
    if (lost) record(`清除溢出物资 ${lost} 件`);
    units.value = visibleUnits.value;
    equipmentBag.value.splice(BAG_LIMIT);
    settlePhase("end");
    for (const unit of visibleUnits.value) {
      if (unit.x !== undefined && unit.equipments?.includes("卫戍推荐信")) {
        const amount = unit.advanced?.includes("卫戍推荐信") ? 2 : 1;
        const active = getEffectiveOperatorCovenants(
          unit,
          version.value,
        ).filter((name) => activeCovenants.value[name]);
        applyLayers(Object.fromEntries(active.map((name) => [name, amount])));
        if (active.length)
          record(`卫戍推荐信 · ${active.join("、")} +${amount}`);
      }
    }
    temporary.value = battleCounts.value.temporary || 0;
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
    income.value = {
      自然收入: incomeForRound(round.value),
      远见: earned,
      出售特质: nextRoundIncome.value,
      休整特质: phaseIncome.value,
      精打细算玩偶: permanent.value,
      见钱眼开玩偶: oneTime.value,
    };
    money.value = Object.values(income.value).reduce(
      (sum, amount) => sum + amount,
      0,
    );
    phaseIncome.value = nextRoundIncome.value = oneTime.value = 0;
    for (const item of equipmentBag.value)
      if (item.name === "定期存折") item.balance = (item.balance || 0) + 1;
    for (const unit of units.value) {
      if (unit.equipments?.includes("博士投影")) {
        unit.equipments = unit.equipments.filter((name) => name !== "博士投影");
        promoteDirect(unit);
      }
    }
    roundRefreshes.value = 0;
    roundObtained.value = 0;
    roundSpent.value = 0;
    battleCounts.value = {};
    const beforeStart = money.value;
    settlePhase("start");
    temporary.value = 0;
    income.value.远见 += money.value - beforeStart;
    record(
      Object.entries(income.value)
        .filter(([, n]) => n)
        .map(([name, n]) => `${name} +${n}`)
        .join(" ｜ "),
    );
    extraIncome.value = 0;
    const wasFrozen = frozen.value;
    const draw = refill(
      wasFrozen ? "frozen" : "round",
      wasFrozen ? shop.value : [],
      wasFrozen ? shopEquipment.value : null,
    );
    frozen.value = false;
    record(
      `资金重置为 ${money.value} · ${wasFrozen ? "已保留冻结卡牌并补位，冻结已解除" : "商店已自动刷新"}`,
    );
    history.value.push({ round: round.value, action: shopDescription(), draw });
  }
  function canReceive(name) {
    return (
      equipmentBag.value.length < BAG_LIMIT ||
      mergeTarget(
        { name },
        equipmentBag.value,
        units.value,
        equipments.value[name],
      )?.index !== undefined
    );
  }
  function receive(item) {
    if (item.name === "定期存折") item.balance = 0;
    const match = mergeTarget(
      item,
      equipmentBag.value,
      units.value,
      equipments.value[item.name],
    );
    if (match) {
      if (match.wearer)
        match.wearer.equipments = match.wearer.equipments.filter(
          (name) => name !== item.name,
        );
      else equipmentBag.value.splice(match.index, 1);
      item.advanced = true;
      record(`${item.name} 自动进阶，已放回装备包`);
    }
    equipmentBag.value.push(item);
  }
  function destroy(index) {
    if (index < 0 || index >= BAG_LIMIT || !equipmentBag.value[index]) return;
    const [item] = equipmentBag.value.splice(index, 1);
    record(`销毁 ${item.name}`);
  }
  function takeEquipment(index) {
    const reward = equipmentRewards.value[0];
    const name = reward.choices[index];
    if (!canReceive(name)) return notify("装备包已满，请先腾出空位");
    reward.choices.splice(index, 1);
    if (!--reward.remaining) equipmentRewards.value.shift();
    receive({ name });
    record(`免费领取装备 ${name}`);
  }
  function promoteDirect(unit) {
    if (unit.copies === 3) return record(`${unit.name} 已是精锐，博士投影销毁`);
    unit.copies = 3;
    applySalePrice(unit);
    record(`博士投影 · ${unit.name} 晋升精锐，无晋升奖励`);
  }
  function equip(id, index, replaceSlot) {
    const unit = visibleUnits.value.find((item) => item.id === id);
    const item = equipmentBag.value[index];
    if (!unit || !item || index >= BAG_LIMIT)
      return notify("请先选择干员和装备");
    const { name, advanced } = item;
    const effect = itemEffect(item, equipments.value[name]);
    const instant = effect?.startsWith("装备时");
    if (name === "投机骰子") return notify("本局未启用策略指令");
    if (name === "信标" && selfNames.value.includes(unit.name))
      return notify("信标无法用于自选干员");
    if (name === "博士投影" && unit.copies === 3) return notify("已是精锐干员");
    const worn = unit.equipments || [];
    if (worn.length >= 2 && (instant || !worn[replaceSlot]))
      return notify(
        instant ? "装备已满，不能使用消耗品" : "请选择要销毁并替换的装备",
      );
    const prior =
      replaceSlot === undefined
        ? worn
        : removeOperatorEquipment(unit, replaceSlot);
    const result = equipToOperator({ equipments: prior }, name);
    if (!result.ok) return notify("不能重复穿戴同名装备");
    equipmentBag.value.splice(index, 1);
    let specialDraw;
    recordTransaction(
      `${unit.name} ${instant ? "使用" : "装备"}了 ${advanced ? "进阶" : ""}${name}`,
      () => {
        if (!instant) {
          if (worn[replaceSlot]) record(`销毁 ${worn[replaceSlot]}`);
          unit.equipments = result.equipments;
          unit.advanced = (unit.advanced || []).filter((n) =>
            prior.includes(n),
          );
          if (advanced) unit.advanced.push(name);
          return;
        }
        const amount = advanced ? 2 : 1;
        const first = operators.value[unit.name].covenants?.[0];
        const tier = operatorTier(operators.value, unit.name);
        const pool = (limit, reserved = shop.value) =>
          shopPool(operators.value, units.value, {}, limit, reserved);
        const matches = (card) =>
          first && operators.value[card.name].covenants?.includes(first);
        const grant = (cards) => {
          if (!cards.length) record("无符合条件的干员，道具已消耗");
          for (const card of cards) {
            record(`获得 ${card}`);
            obtain(card);
          }
        };
        const offer = (choices) => {
          if (choices.length) rewards.value.push(choices);
          record(
            choices.length
              ? `候选：${choices.join("、")}`
              : "无符合条件的干员，道具已消耗",
          );
        };
        switch (name) {
          case "盟约之币":
          case "定期存折":
          case "驮兽储蓄罐": {
            const value =
              name === "盟约之币"
                ? amount
                : name === "定期存折"
                  ? item.balance || 0
                  : amount + Math.floor(random() * (5 * amount + 1));
            money.value += value;
            record(`资金 +${value}`);
            break;
          }
          case "随身身份牌": {
            const names = getEffectiveOperatorCovenants(unit, version.value);
            applyLayers(Object.fromEntries(names.map((n) => [n, 3 * amount])));
            record(`${names.join("、")} +${3 * amount}`);
            break;
          }
          case "精打细算玩偶":
            permanent.value += amount;
            record(`此后每回合 +${amount} 资金`);
            break;
          case "见钱眼开玩偶":
            oneTime.value += amount * 2;
            record(`下回合 +${amount * 2} 资金`);
            break;
          case "紧急调度券": {
            const slots = shop.value.flatMap((card, i) => (card ? [i] : []));
            const cards = [];
            while (slots.length && cards.length < amount) {
              const [slot] = slots.splice(
                Math.floor(random() * slots.length),
                1,
              );
              cards.push(shop.value[slot]);
              shop.value[slot] = null;
            }
            grant(cards);
            break;
          }
          case "简易通讯机":
            grant(
              communicatorCards(
                pool(6),
                operators.value,
                unit.name,
                amount,
                random,
              ),
            );
            break;
          case "寻呼模块":
            offer(itemChoices(pool(level.value).filter(matches), 3, random));
            break;
          case "信标":
            units.value = units.value.filter((u) => u.id !== id);
            wornItems(unit).forEach(receive);
            offer(
              itemChoices(
                pool(tier).filter((c) => c.tier === tier),
                2,
                random,
              ),
            );
            break;
          case "拟态物质":
            grant(
              itemChoices(
                pool(tier).filter((c) =>
                  canPromote(unit.name)
                    ? c.name === unit.name
                    : c.tier === tier,
                ),
                1,
                random,
              ),
            );
            break;
          case "博士投影":
            promoteDirect(unit);
            break;
          case "人事部文档":
            deployLimit.value = 9;
            record("部署上限 9");
            break;
          case "一次性促销券": {
            const choices = Array.from({ length: 3 * amount }, () =>
              drawShopEquipment(equipments.value, level.value, random),
            ).filter(Boolean);
            if (choices.length)
              equipmentRewards.value.push({
                choices,
                remaining: Math.min(amount, choices.length),
              });
            record(`候选装备：${choices.join("、") || "无"}`);
            break;
          }
          case "人事部记录": {
            if (!pool(level.value, []).some(matches)) {
              record("无符合条件的干员，道具已消耗");
              break;
            }
            frozen.value = false;
            specialDraw = refill("special", [], null, first);
            record(shopDescription());
            break;
          }
        }
      },
    );
    if (specialDraw) history.value.at(-1).draw = specialDraw;
  }
  function place(id, x, y) {
    const unit = units.value.find((u) => u.id === id);
    const other = units.value.find((u) => u.x === x && u.y === y);
    if (
      unit.x === undefined &&
      (other || units.value.length - benchCount.value >= deployLimit.value)
    )
      return notify("部署人数已满或格位已占用");
    if (other) {
      other.x = unit.x;
      other.y = unit.y;
    }
    unit.x = x;
    unit.y = y;
    unit.direction ??= 1;
    notify(`${unit.name} 已部署至 ${x + 1}列${y + 1}行 · 可在地图下方调整朝向`);
  }
  function withdraw(id) {
    if (benchCount.value >= BENCH_LIMIT) return notify("整备区已满");
    const unit = units.value.find((u) => u.id === id);
    delete unit.x;
    delete unit.y;
    notify(`${unit.name} 已撤回整备区`);
  }
  function face(id, direction) {
    const unit = units.value.find((u) => u.id === id);
    unit.direction = direction;
    notify(`${unit.name} 朝向已设为${["上", "右", "下", "左"][direction]}`);
  }

  function setBattleCount(key, value) {
    if (!Number.isSafeInteger(value) || value < 0)
      return notify("战斗触发次数请输入非负整数");
    battleCounts.value[key] = value;
  }
  return {
    start, roundSnapshot,
    finished,
    layers,
    foresight,
    investor,
    activeCovenants,
    covenantStats,
    investorMultiplier,
    investorTriggersAtLevel,
    miracleChanceAtLevel,
    miracleChance,
    freeRefreshes,
    refreshPrice,
    purchasePrice,
    canPromote,
    battleEffects,
    battleCounts,
    setBattleCount: action(setBattleCount),
    setLayers: action(setLayers),
    equip: action(equip),
    ...undoState,
    visibleUnits,
    deployLimit,
    income,
    incomeNote,
    equipmentRewards,
    destroy: action(destroy),
    takeEquipment: action(takeEquipment),
    place: action(place),
    withdraw: action(withdraw),
    face: action(face),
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
    history,
    message,
    feedbackId,
    cost,
    notify,
    record,
    toggleFreeze: action(toggleFreeze),
    addIncome: action(addIncome),
    upgrade: action(upgrade),
    refresh: action(refresh),
    buy: action(buy),
    buyEquipment: action(buyEquipment),
    takeReward: action(takeReward),
    sell: action(sell),
    nextRound: action(nextRound),
  };
}
