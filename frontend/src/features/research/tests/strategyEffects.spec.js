import { describe, expect, it } from "vitest";
import { getGameVersion } from "@/data/versions.js";
import {
  STRATEGY_EFFECTS,
  resolveCovenantEffects,
} from "@/features/covenants/domain/strategyEffects.js";

describe("规程盟约效果切换", () => {
  const before = getGameVersion("guicheng").covenants;
  const after = getGameVersion("guicheng-12-02").covenants;

  it("12.02 默认文本使用给定数值，11.08 数据保持不变", () => {
    expect(after["谢拉格"].effects[0].description).toBe(
      before["谢拉格"].effects[0].description,
    );
    expect(after["谢拉格"].effects[1].description).toBe(
      before["谢拉格"].effects[1].description,
    );
    expect(after["谢拉格"].effects[2].description).toContain("(20+0.1×层数)秒");
    expect(before["谢拉格"].effects[2].description).toContain("雪山巨人");
    expect(after["叙拉古"].effects[0].description).toBe(
      before["叙拉古"].effects[0].description,
    );
    expect(after["叙拉古"].effects[1].description).toContain(
      "(5000+50×层数)点真实伤害",
    );
    expect(after["叙拉古"].effects[1].description).toContain("3%概率");
    expect(before["叙拉古"].effects[1].description).toContain("30%概率");
  });

  it("策略仅替换对应六人效果，保留原始版本数据", () => {
    expect(STRATEGY_EFFECTS).toHaveLength(7);
    const kjera = resolveCovenantEffects(after["谢拉格"], "kjera");
    expect(kjera[0]).toBe(after["谢拉格"].effects[0]);
    expect(kjera[1]).toBe(after["谢拉格"].effects[1]);
    expect(kjera[2].description).toContain("不眠雪山");
    expect(resolveCovenantEffects(after["谢拉格"], "tribunal")).toBe(
      after["谢拉格"].effects,
    );
    const tribunal = resolveCovenantEffects(after["叙拉古"], "tribunal");
    expect(tribunal[1].description).toContain("65%概率");
    const wang = resolveCovenantEffects(after["炎"], "wang");
    expect(wang.at(-1).condition).toContain("9名");
    expect(after["叙拉古"].effects[1].description).toContain("隐匿状态");
    expect(resolveCovenantEffects(after["叙拉古"], "")).toBe(
      after["叙拉古"].effects,
    );
  });
});
