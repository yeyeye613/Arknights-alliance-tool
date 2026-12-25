import { describe, expect, it } from "vitest";
import { sampleBans } from "@/features/research/domain/matchBans.js";
import { summarizeTimeline } from "@/features/research/domain/strategyTimeline.js";

const core = ["A", "B", "C", "D", "E", "F"];
const additional = ["a", "b", "c", "d", "e", "f"];
const state = { coreCovenants: core, strategy: "core" };
const operators = { 双阵营: { covenants: ["A", "B"] }, 仅附加: { covenants: ["a", "b"] } };

describe("假设 Ban", () => {
  it("只阻止整个干员出池，不强制保护其每个盟约", () => {
    const result = sampleBans([core, additional], state, operators, {
      requiredOperators: ["双阵营", "仅附加"],
    }, () => 0);
    expect(result).toHaveLength(10);
    expect(result.filter(name => ["A", "B"].includes(name))).toHaveLength(1);
    expect(result.filter(name => ["a", "b"].includes(name))).toHaveLength(1);
  });

  it("不能同时满足硬约束时不返回不足额或会禁用目标的组合", () => {
    expect(sampleBans([core, additional], state, operators, {
      requiredOperators: ["双阵营"], requiredCovenants: ["C"],
    }, () => 0)).toBeNull();
  });
});

it("旧日志的总张数继续计入对应商店，但不猜测干员的阶数", () => {
  const timeline = summarizeTimeline([
    { round: 1, draw: { source: "opening", level: 2, shown: 4 } },
    { round: 1, draw: { source: "free", level: 2, shownTiers: [1, 1, 2, 2] } },
    { round: 2, draw: { source: "paid", level: 2, shownTiers: [1, 1, 2, 2] } },
  ], 1);
  expect(timeline.tiers[1]).toMatchObject({ shown: 8, free: 1, paid: 0, automatic: 1 });
  expect(timeline.operatorTiers).toEqual([2, 2, 0, 0, 0, 0]);
  expect(timeline.unknownTierCards).toBe(4);
});
