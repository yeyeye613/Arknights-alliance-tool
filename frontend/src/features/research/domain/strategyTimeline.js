export function summarizeTimeline(entries, cutoff) {
  const rounds = [];
  const tiers = Array.from({ length: 6 }, (_, i) => ({ level: i + 1, paid: 0, free: 0, automatic: 0, shown: 0 }));
  const refreshes = [];
  for (const entry of entries) {
    if (entry.round > cutoff) break;
    if (rounds.at(-1)?.round !== entry.round)
      rounds.push({ round: entry.round, entries: [] });
    rounds.at(-1).entries.push(entry);
    const draw = entry.draw;
    if (!draw) continue;
    const tier = tiers[draw.level - 1];
    tier.shown += draw.shown;
    if (draw.source === "paid" || draw.source === "free") {
      tier[draw.source]++;
      refreshes.push(draw);
    } else {
      tier.automatic++;
    }
  }
  return { rounds, tiers, refreshes };
}
