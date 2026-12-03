export const TIER_COPIES = [24, 28, 36, 32, 16, 10];
const LEVEL_COSTS = [5, 8, 11, 12, 13];
const OPERATOR_PRICES = [2, 3, 3, 3, 4, 4];
export const SHOP_SLOTS = [3, 4, 4, 5, 6, 6];
export const TIERS = ["Ⅰ", "Ⅱ", "Ⅲ", "Ⅳ", "Ⅴ", "Ⅵ"];

export const incomeForRound = (round) => Math.min(12, round + 3);
export const upgradeCost = (level, roundsSinceUpgrade) =>
  Math.max(0, LEVEL_COSTS[level - 1] - roundsSinceUpgrade);
export const operatorTier = (operators, name) =>
  TIERS.indexOf(operators[name].tier) + 1;
export const operatorPrice = (operators, name) =>
  OPERATOR_PRICES[operatorTier(operators, name) - 1];

export function drawShopEquipment(equipments, level, random = Math.random) {
  const candidates = Object.keys(equipments).filter(
    (name) => equipments[name].tier <= level,
  );
  return candidates.length
    ? candidates[Math.floor(random() * candidates.length)]
    : null;
}

export function remainingCopies(operators, units, teammateCopies, name) {
  const tier = operatorTier(operators, name);
  const own = units
    .filter((unit) => unit.name === name)
    .reduce((sum, unit) => sum + unit.copies, 0);
  return Math.max(0, TIER_COPIES[tier - 1] - own - (teammateCopies[name] || 0));
}

export function shopCandidates(
  operators,
  units,
  teammateCopies,
  level,
  reserved = [],
  exactTier = false,
) {
  return Object.keys(operators).filter((name) => {
    const tier = operatorTier(operators, name);
    const held = reserved.filter((card) => card === name).length;
    return (
      (exactTier ? tier === level : tier <= level) &&
      remainingCopies(operators, units, teammateCopies, name) > held
    );
  });
}

export function drawShop(
  operators,
  units,
  teammateCopies,
  level,
  { miracle = false, retained = [] } = {},
  random = Math.random,
) {
  const result = Array.from(
    { length: SHOP_SLOTS[level - 1] },
    (_, index) => retained[index] || null,
  );
  const draw = (exactTier) => {
    const candidates = shopCandidates(
      operators,
      units,
      teammateCopies,
      level,
      result,
      exactTier,
    );
    return candidates.length
      ? candidates[Math.floor(random() * candidates.length)]
      : null;
  };
  const last = result.length - 1;
  // 先预留保底，避免普通栏位抽完本阶最后一张；冻结中的已有卡牌保持原样。
  if (miracle && !result[last]) result[last] = draw(true);
  for (let slot = 0; slot < result.length; slot += 1) {
    if (!result[slot] && !(miracle && slot === last))
      result[slot] = draw(false);
  }
  return result;
}

export function drawPromotionReward(
  operators,
  units,
  teammateCopies,
  level,
  random = Math.random,
  reserved = [],
) {
  const available = Object.keys(operators).filter(
    (name) =>
      remainingCopies(operators, units, teammateCopies, name) >
      reserved.filter((card) => card === name).length,
  );
  const result = [];
  for (const tier of [Math.min(6, level + 1), Math.min(5, level)]) {
    const candidates = available.filter(
      (name) => operatorTier(operators, name) === tier,
    );
    while (result.length < 3 && candidates.length) {
      const index = Math.floor(random() * candidates.length);
      result.push(candidates.splice(index, 1)[0]);
    }
    if (result.length === 3) break;
  }
  return result;
}

export function recruit(units, name, nextId) {
  const matching = units.filter(
    (unit) => unit.name === name && unit.copies === 1,
  );
  if (matching.length < 2)
    return {
      units: [...units, { id: nextId, name, copies: 1 }],
      promoted: false,
    };
  const first = matching.find((unit) => unit.x !== undefined) || matching[0];
  return {
    units: units
      .filter((unit) => !matching.some((matched) => matched.id === unit.id))
      .concat({ ...first, copies: 3 }),
    promoted: true,
  };
}
