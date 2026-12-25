export function summarizeTimeline(entries, cutoff) {
  const rounds = [];
  const tiers = Array.from({ length: 6 }, (_, i) => ({ level: i + 1, paid: 0, free: 0, automatic: 0, shown: 0 }));
  const refreshes = [];
  const operatorTiers = Array(6).fill(0);
  let unknownTierCards = 0;
  for (const entry of entries) {
    if (entry.round > cutoff) break;
    if (rounds.at(-1)?.round !== entry.round)
      rounds.push({ round: entry.round, entries: [] });
    rounds.at(-1).entries.push(entry);
    const draw = entry.draw;
    if (!draw) continue;
    const tier = tiers[draw.level - 1];
    if (draw.shownTiers) {
      tier.shown += draw.shownTiers.length;
      for (const operatorTier of draw.shownTiers) operatorTiers[operatorTier - 1]++;
    } else {
      tier.shown += draw.shown;
      unknownTierCards += draw.shown;
    }
    if (draw.source === "paid" || draw.source === "free") {
      tier[draw.source]++;
      refreshes.push(draw);
    } else {
      tier.automatic++;
    }
  }
  return { rounds, tiers, refreshes, operatorTiers, unknownTierCards };
}
