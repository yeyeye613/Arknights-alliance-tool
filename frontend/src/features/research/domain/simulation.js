export const TIER_COPIES = [24, 28, 36, 32, 16, 10];
const LEVEL_COSTS = [5, 8, 11, 12, 13];
const OPERATOR_PRICES = [2, 3, 3, 3, 4, 4];
export const SHOP_SLOTS = [3, 4, 4, 5, 5, 5];
export const TIERS = ["Ⅰ", "Ⅱ", "Ⅲ", "Ⅳ", "Ⅴ", "Ⅵ"];

export const incomeForRound = (round) => Math.min(12, round + 3);
export const upgradeCost = (level, roundsSinceUpgrade) =>
  Math.max(0, LEVEL_COSTS[level - 1] - roundsSinceUpgrade);
export const operatorTier = (operators, name) => TIERS.indexOf(operators[name].tier) + 1;
export const operatorPrice = (operators, name) => OPERATOR_PRICES[operatorTier(operators, name) - 1];

export function remainingCopies(operators, units, teammateCopies, name) {
  const tier = operatorTier(operators, name);
  const own = units.filter((unit) => unit.name === name).reduce((sum, unit) => sum + unit.copies, 0);
  return Math.max(0, TIER_COPIES[tier - 1] - own - (teammateCopies[name] || 0));
}

export function drawShop(operators, units, teammateCopies, level, weights, count, random = Math.random) {
  const result = [];
  const drawn = {};
  for (let slot = 0; slot < count; slot += 1) {
    const candidates = Object.keys(operators).filter((name) => {
      const tier = operatorTier(operators, name);
      return tier <= level && remainingCopies(operators, units, teammateCopies, name) > (drawn[name] || 0);
    });
    const chance = (name) => Math.max(0, weights[operatorTier(operators, name) - 1]) * (remainingCopies(operators, units, teammateCopies, name) - (drawn[name] || 0));
    const total = candidates.reduce((sum, name) => sum + chance(name), 0);
    if (!total) { result.push(null); continue; }
    let roll = random() * total;
    result.push(candidates.find((name) => {
      roll -= chance(name);
      return roll < 0;
    }) || candidates.at(-1));
    drawn[result.at(-1)] = (drawn[result.at(-1)] || 0) + 1;
  }
  return result;
}

export function drawPromotionReward(operators, units, teammateCopies, level, random = Math.random) {
  const available = Object.keys(operators).filter((name) => remainingCopies(operators, units, teammateCopies, name) > 0);
  const result = [];
  for (const tier of [Math.min(6, level + 1), Math.min(5, level)]) {
    const candidates = available.filter((name) => operatorTier(operators, name) === tier);
    while (result.length < 3 && candidates.length) {
      const index = Math.floor(random() * candidates.length);
      result.push(candidates.splice(index, 1)[0]);
    }
    if (result.length === 3) break;
  }
  return result;
}

export function recruit(units, name, nextId) {
  const matching = units.filter((unit) => unit.name === name && unit.copies === 1);
  if (matching.length < 2) return { units: [...units, { id: nextId, name, copies: 1 }], promoted: false };
  const first = matching.find((unit) => unit.x !== undefined) || matching[0];
  return {
    units: units.filter((unit) => !matching.some((matched) => matched.id === unit.id)).concat({ ...first, copies: 3 }),
    promoted: true,
  };
}
