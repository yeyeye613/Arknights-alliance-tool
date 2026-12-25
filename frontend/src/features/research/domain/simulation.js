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
  Number(
    operators[name].traits
      ?.find((t) => t.description.startsWith("购买价格为"))
      ?.description.match(/\d+/)?.[0] ??
      OPERATOR_PRICES[operatorTier(operators, name) - 1],
  );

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
  const exactTotal = pool.reduce((sum, card) => sum + (card.tier === level ? card.copies : 0), 0);
  const cards = targets.map(name => pool.find(card => card.name === name));
  // 保底按本阶抽取。普通商店所有目标等价，只需记录已买总数。
  const groups = cards.map(card => ({
    copies: card?.copies ?? 0,
    exact: miracle && card?.tier === level,
  }));
  const exact = groups.reduce((sum, g) => sum + (g.exact ? g.copies : 0), 0);
  const other = groups.reduce((sum, g) => sum + (g.exact ? 0 : g.copies), 0);
  const stride = other + 1;
  const transitions = new Map();
  function nextShop(key) {
    if (transitions.has(key)) return transitions.get(key);
    const boughtExact = Math.floor(key / stride), boughtOther = key % stride;
    const e = exact - boughtExact, o = other - boughtOther;
    const n = total - boughtExact - boughtOther;
    const guaranteed = miracle && exactTotal > boughtExact;
    const first = guaranteed ? e / (exactTotal - boughtExact) : 0;
    // 一刷中每条路径记录抽到的本阶和其他目标数。非目标同刷也不放回。
    let draws = new Map();
    if (first < 1) draws.set(0, 1 - first);
    if (first > 0) draws.set(stride, first);
    const available = n - Number(guaranteed);
    for (let slot = 0; slot < Math.min(slots - Number(Boolean(miracle)), available); slot++) {
      const next = new Map();
      for (const [hits, mass] of draws) {
        const pe = (e - Math.floor(hits / stride)) / (available - slot);
        const po = (o - hits % stride) / (available - slot);
        const misses = available - slot - (e - Math.floor(hits / stride)) - (o - hits % stride);
        for (const [delta, chance] of [[stride, pe], [1, po], [0, misses / (available - slot)]]) {
          if (chance > 0) next.set(hits + delta, (next.get(hits + delta) ?? 0) + mass * chance);
        }
      }
      draws = next;
    }
    transitions.set(key, draws);
    return draws;
  }
  const singleMiss = nextShop(0).get(0) ?? 0;
  let states = new Map([[0, 1]]);
  for (let d = 0; d < refreshes; d++) {
    const next = new Map();
    for (const [key, mass] of states) {
      for (const [delta, chance] of nextShop(key)) {
        const weight = mass * chance;
        if (weight === 0) continue;
        next.set(key + delta, (next.get(key + delta) ?? 0) + weight);
      }
    }
    const stable = next.size === states.size && [...next].every(([key, p]) => states.get(key) === p);
    states = next;
    if (stable) break;
  }

  // 同一组内副本等概率：给定购入数，未购入指定干员的概率服从超几何分布。
  const countOdds = [], individual = groups.map(() => 0);
  function absence(size, omitted, bought) {
    let probability = 1;
    for (let i = 0; i < Math.min(bought, omitted); i++)
      probability *= Math.max(0, 1 - Math.max(bought, omitted) / (size - i));
    return probability;
  }
  const countStates = [];
  for (const [key, weight] of states) {
    const a = Math.floor(key / stride), b = key % stride;
    countOdds[a + b] = (countOdds[a + b] ?? 0) + weight;
    countStates.push({ a, b, weight });
    groups.forEach((g, i) => {
      individual[i] += weight * (1 - absence(g.exact ? exact : other, g.copies, g.exact ? a : b));
    });
  }
  let all = 0;
  if (groups.every(g => g.copies > 0)) {
    function subsets(i, e, o, sign) {
      if (i === groups.length) {
        for (const {a, b, weight} of countStates)
          all += sign * weight * absence(exact, e, a) * absence(other, o, b);
        return;
      }
      const g = groups[i];
      subsets(i + 1, e, o, sign);
      subsets(i + 1, e + (g.exact ? g.copies : 0), o + (g.exact ? 0 : g.copies), -sign);
    }
    subsets(0, 0, 0, 1);
  }
  const atLeast = [1];
  let tail = 0;
  for (let k = countOdds.length - 1; k >= 1; k--) {
    tail += countOdds[k] ?? 0;
    atLeast[k] = Math.min(1, tail);
  }
  const any = atLeast[1] ?? 0;
  return {
    any, all: Math.max(0, Math.min(any, all)), individual, countOdds, atLeast,
    singleMiss, total, targetCopies: exact + other, exactTotal, exactHits: exact,
    expectedCount: countOdds.reduce((sum, p, k) => sum + p * k, 0),
  };
}

// Mixed shop levels change which target tiers are eligible. Reuse the exact
// solver for uniform runs; simulate mixed runs with a fixed seed for repeatability.
export function timelineOdds(pool, targets, refreshes) {
  const { level, miracle } = refreshes[0];
  if (refreshes.every(draw => draw.level === level && draw.miracle === miracle)) {
    return listeningOdds(pool.filter(card => card.tier <= level), level, targets, refreshes.length, miracle);
  }
  const samples = 20000;
  let seed = 0x627183a1;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  // Non-targets of the same tier are interchangeable within a draw.
  const cards = TIER_COPIES.map((_, i) => ({ tier: i + 1, copies: 0, target: -1 }));
  for (const card of pool) {
    const target = targets.indexOf(card.name);
    if (target < 0) cards[card.tier - 1].copies += card.copies;
    else cards.push({ ...card, target });
  }
  const initial = cards.map(card => card.copies);
  const countOdds = [], individual = targets.map(() => 0);
  let all = 0, total = 0;
  for (let trial = 0; trial < samples; trial++) {
    const remaining = initial.slice();
    const working = initial.slice();
    const hits = targets.map(() => 0);
    for (const draw of refreshes) {
      for (let i = 0; i < cards.length; i++) working[i] = remaining[i];
      for (let slot = 0; slot < SHOP_SLOTS[draw.level - 1]; slot++) {
        const exact = draw.miracle && slot === 0;
        let copies = 0;
        for (let i = 0; i < cards.length; i++) {
          if (exact ? cards[i].tier === draw.level : cards[i].tier <= draw.level) copies += working[i];
        }
        if (!copies) continue;
        let ticket = Math.floor(random() * copies);
        for (let i = 0; i < cards.length; i++) {
          if (exact ? cards[i].tier !== draw.level : cards[i].tier > draw.level) continue;
          ticket -= working[i];
          if (ticket >= 0) continue;
          working[i]--;
          if (cards[i].target >= 0) {
            remaining[i]--;
            hits[cards[i].target]++;
          }
          break;
        }
      }
    }
    const count = hits.reduce((sum, hit, i) => {
      if (hit) individual[i]++;
      return sum + hit;
    }, 0);
    if (hits.every(Boolean)) all++;
    total += count;
    countOdds[count] = (countOdds[count] ?? 0) + 1;
  }
  const atLeast = [1];
  let tail = 0;
  for (let k = countOdds.length - 1; k >= 1; k--) {
    tail += countOdds[k] ?? 0;
    atLeast[k] = tail / samples;
  }
  return { atLeast, all: all / samples, individual: individual.map(n => n / samples), expectedCount: total / samples, samples };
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
  { miracle = false, retained = [], preferred, preferredCount = Infinity } = {},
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
    const priority =
      preferred &&
      preferredCount > 0 &&
      candidates.filter(
        (card) =>
          card.copies && operators[card.name].covenants?.includes(preferred),
      );
    const card = drawPoolCard(priority?.length ? priority : candidates, random);
    if (!card) return null;
    if (preferred && operators[card.name].covenants?.includes(preferred))
      preferredCount--;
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
      removed: [],
    };
  const first = matching.find((unit) => unit.x !== undefined) || matching[0];
  return {
    units: units
      .filter((unit) => !matching.some((matched) => matched.id === unit.id))
      .concat({ ...first, copies: 3 }),
    promoted: true,
    removed: matching.filter((unit) => unit.id !== first.id),
  };
}
