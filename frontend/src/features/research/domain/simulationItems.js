import { drawPoolCard } from "@/features/research/domain/simulation.js";

export const BAG_LIMIT = 5;
export const BENCH_LIMIT = 10;

export function wornItems(unit) {
  return (unit.equipments ?? []).map((name) => ({
    name,
    advanced: !!unit.advanced?.includes(name),
  }));
}

export function mergeTarget(item, bag, units, equipment) {
  if (
    item.advanced ||
    !equipment.advanced ||
    equipment.base === equipment.advanced
  )
    return null;
  const index = bag.findIndex(
    (other) => other.name === item.name && !other.advanced,
  );
  if (index >= 0) return { index };
  const wearer = units.find(
    (unit) =>
      unit.equipments?.includes(item.name) &&
      !unit.advanced?.includes(item.name),
  );
  return wearer ? { wearer } : null;
}

export function itemEffect(item, equipment) {
  if (item.name === "定期存折")
    return "装备时销毁，领取累计资金（初始 0，每回合 +1，不合并）";
  return item.advanced ? equipment.advanced : equipment.base;
}

export function itemChoices(pool, count, random, distinct = true) {
  const result = [];
  const candidates = pool.map((card) => ({ ...card }));
  while (result.length < count) {
    const card = drawPoolCard(candidates, random);
    if (!card) break;
    result.push(card.name);
    if (distinct || --card.copies === 0)
      candidates.splice(candidates.indexOf(card), 1);
  }
  return result;
}

export function communicatorCards(pool, operators, target, count, random) {
  const first = operators[target].covenants[0];
  const others = pool.filter(
    (card) =>
      card.name !== target && operators[card.name].covenants?.includes(first),
  );
  const cards = itemChoices(others, count, random, false);
  return cards.concat(
    itemChoices(
      pool.filter((card) => card.name === target),
      count - cards.length,
      random,
      false,
    ),
  );
}
