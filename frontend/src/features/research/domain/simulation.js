export const TIER_COPIES = [24, 28, 36, 32, 16, 10];
const LEVEL_COSTS = [5, 8, 11, 12, 13];
const OPERATOR_PRICES = [2, 3, 3, 3, 4, 4];
export const SHOP_SLOTS = [3, 4, 4, 5, 5, 5];
export const TIERS = ["Ⅰ", "Ⅱ", "Ⅲ", "Ⅳ", "Ⅴ", "Ⅵ"];

export const incomeForRound = (round) => Math.min(12, round + 3);
export const upgradeCost = (level, roundsSinceUpgrade) =>
  Math.max(0, LEVEL_COSTS[level - 1] - roundsSinceUpgrade);
export const operatorTier = (operators, name) =>
  TIERS.indexOf(operators[name].tier) + 1;
export const operatorPrice = (operators, name) =>
  OPERATOR_PRICES[operatorTier(operators, name) - 1];

const isShopOperator = (name) =>
  name !== "“暴躁铁皮”" && name !== "暴躁铁皮" && name !== "盟约·辅助干员";

export function drawShopEquipment(equipments, level, random = Math.random) {
  const candidates = Object.keys(equipments).filter(
    (name) =>
      equipments[name].tier <= level &&
      !equipments[name].parts &&
      name !== "终极维式重锤",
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

export function shopPool(
  operators,
  units,
  teammateCopies,
  level,
  reserved = [],
) {
  return Object.keys(operators)
    .filter(
      (name) => isShopOperator(name) && operatorTier(operators, name) <= level,
    )
    .map((name) => ({
      name,
      tier: operatorTier(operators, name),
      copies:
        remainingCopies(operators, units, teammateCopies, name) -
        reserved.filter((card) => card === name).length,
    }))
    .filter((card) => card.copies > 0);
}

// 每次 D 先归还上一刷未买的卡。同一刷内按剩余副本无放回抽取。
export function listeningOdds(pool, level, targets, refreshes, miracle) {
  const slots = SHOP_SLOTS[level - 1];
  const total = pool.reduce((sum, card) => sum + card.copies, 0);
  const exactTotal = pool
    .filter((card) => card.tier === level)
    .reduce((sum, card) => sum + card.copies, 0);
  const cards = targets.map((name) => pool.find((card) => card.name === name));
  function miss(selected) {
    let copies = 0,
      exactCopies = 0;
    for (const card of selected) {
      if (!card) continue;
      copies += card.copies;
      if (card.tier === level) exactCopies += card.copies;
    }
    let probability = 1,
      available = total,
      ordinary = slots;
    if (miracle) {
      ordinary--;
      if (exactTotal) {
        probability = 1 - exactCopies / exactTotal;
        available--;
      }
    }
    for (let slot = 0; slot < Math.min(ordinary, available); slot++) {
      probability *= Math.max(0, 1 - copies / (available - slot));
    }
    return probability ** refreshes;
  }
  const targetCopies = cards.reduce((n, card) => n + (card?.copies ?? 0), 0);
  const exactHits = cards.reduce((n, card) => n + (card?.tier === level ? card.copies : 0), 0);
  const guaranteedDraw = miracle && exactTotal > 0;
  const guaranteedHit = guaranteedDraw ? exactHits / exactTotal : 0;
  const available = total - Number(guaranteedDraw);
  const ordinary = Math.min(slots - Number(Boolean(miracle)), available);
  const single = Array(slots + 1).fill(0);
  for (const firstHit of [0, 1]) {
    let counts = [firstHit ? guaranteedHit : 1 - guaranteedHit];
    if (!counts[0]) continue;
    for (let drawn = 0; drawn < ordinary; drawn++) {
      const next = Array(counts.length + 1).fill(0);
      counts.forEach((mass, hits) => {
        if (!mass) return;
        const hit = (targetCopies - firstHit - hits) / (available - drawn);
        next[hits] += mass * (1 - hit);
        next[hits + 1] += mass * hit;
      });
      counts = next;
    }
    counts.forEach((mass, hits) => { single[firstHit + hits] += mass; });
  }
  // 最后一档合并超过一刷栏位数的累计张数。
  const overflow = slots + 1;
  function combine(left, right) {
    const result = Array(overflow + 1).fill(0);
    left.forEach((a, i) => right.forEach((b, j) => {
      result[Math.min(i + j, overflow)] += a * b;
    }));
    const mass = result.reduce((sum, p) => sum + p, 0);
    return result.map((p) => p / mass);
  }
  let countOdds = [1];
  let block = single;
  for (let d = refreshes; d > 0; d = Math.floor(d / 2)) {
    if (d % 2) countOdds = combine(countOdds, block);
    if (d > 1) block = combine(block, block);
  }
  const any = 1 - miss(cards);
  // 容斥：扣除每一种“至少一个目标全程未出现”的情况。
  let all = 1;
  function subsets(start, selected, sign) {
    for (let i = start; i < cards.length; i++) {
      selected.push(cards[i]);
      all += sign * miss(selected);
      subsets(i + 1, selected, -sign);
      selected.pop();
    }
  }
  if (refreshes && cards.every(Boolean) && cards.length <= slots * refreshes)
    subsets(0, [], -1);
  else all = 0;
  return {
    any,
    all: Math.max(0, Math.min(any, all)),
    countOdds,
    expectedCount: refreshes * single.reduce((sum, p, k) => sum + p * k, 0),
    individual: cards.map((card) => 1 - miss([card])),
  };
}

export function drawPoolCard(candidates, random = Math.random) {
  const total = candidates.reduce((sum, card) => sum + card.copies, 0);
  if (!total) return null;
  let ticket = Math.floor(random() * total);
  for (const card of candidates) {
    if (ticket < card.copies) return card;
    ticket -= card.copies;
  }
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
  const pool = shopPool(operators, units, teammateCopies, level, result);
  const draw = (exactTier) => {
    const candidates = exactTier
      ? pool.filter((card) => card.tier === level)
      : pool;
    const card = drawPoolCard(candidates, random);
    if (!card) return null;
    card.copies--;
    return card.name;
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
  tiers = [Math.min(6, level + 1), Math.min(5, level)],
) {
  const available = Object.keys(operators).filter(
    (name) =>
      isShopOperator(name) &&
      remainingCopies(operators, units, teammateCopies, name) >
        reserved.filter((card) => card === name).length,
  );
  const result = [];
  for (const tier of tiers) {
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

export function promotionCopies(units, name) {
  return units.filter((unit) => unit.name === name && unit.copies === 1);
}

export function recruit(units, name, nextId) {
  const matching = promotionCopies(units, name);
  if (matching.length < 2)
    return {
      units: [...units, { id: nextId, name, copies: 1 }],
      promoted: false,
      returnedEquipment: [],
    };
  const first = matching.find((unit) => unit.x !== undefined) || matching[0];
  return {
    units: units
      .filter((unit) => !matching.some((matched) => matched.id === unit.id))
      .concat({ ...first, copies: 3 }),
    promoted: true,
    returnedEquipment: matching
      .filter((unit) => unit.id !== first.id)
      .flatMap((unit) => unit.equipments || []),
  };
}
