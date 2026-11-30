/**
 * 干员池筛选与 Ban 判定测试
 *
 * Ban 的两种口径（core / all）过去埋在 PoolPanel 的模板组件里，
 * 只能靠 mount 组件 + 点击按钮间接验证；现在直接测纯函数。
 */
import { describe, it, expect } from "vitest";
import { getGameVersion } from "@/data/versions.js";
import {
  EMPTY_POOL_FILTER,
  collectTraitOptions,
  filterOperators,
  isBannedByCovenants,
  resolveTier,
} from "@/features/roster/domain/filterOperators";
import { ADDITIONAL_GROUP, CORE_GROUP } from "@/data/versions.js";
import { getCovenantsByGroup } from "@/entities/covenant";

const guicheng = getGameVersion("guicheng");

/** 用真实数据构造干员池，形状与 PoolPanel 里的 operatorPool 一致 */
const poolOf = (version) =>
  Object.keys(version.operators).map((name, index) => ({
    id: index,
    name,
  }));

const CORE_COVENANTS = getCovenantsByGroup(guicheng, CORE_GROUP);
const NO_BAN = { banned: [], coreCovenants: CORE_COVENANTS };

const names = (list) => list.map((op) => op.name);

describe("isBannedByCovenants", () => {
  it("没有 Ban 项时不会命中", () => {
    expect(isBannedByCovenants(["乌萨斯"], NO_BAN)).toBe(false);
  });

  it("干员没有任何盟约时不会命中", () => {
    expect(
      isBannedByCovenants([], { banned: ["乌萨斯"], coreCovenants: CORE_COVENANTS }),
    ).toBe(false);
  });

  it("主盟约被 Ban 就隐藏，附加盟约还在也留不住", () => {
    // 雪猎是「谢拉格 + 精准」，谢拉格被 Ban 就没了
    expect(
      isBannedByCovenants(["谢拉格", "精准"], {
        banned: ["谢拉格"],
        coreCovenants: CORE_COVENANTS,
      }),
    ).toBe(true);
  });

  it("多主盟约干员要全部主盟约被 Ban 才隐藏", () => {
    // 规程里的锏同时属于谢拉格 / 卡西米尔 / 莱塔尼亚
    const jian = ["谢拉格", "卡西米尔", "莱塔尼亚"];
    const base = { coreCovenants: CORE_COVENANTS };
    expect(isBannedByCovenants(jian, { ...base, banned: ["谢拉格"] })).toBe(
      false,
    );
    expect(
      isBannedByCovenants(jian, { ...base, banned: ["谢拉格", "卡西米尔"] }),
    ).toBe(false);
    expect(
      isBannedByCovenants(jian, {
        ...base,
        banned: ["谢拉格", "卡西米尔", "莱塔尼亚"],
      }),
    ).toBe(true);
  });

  it("只有附加盟约的干员要全部被 Ban 才隐藏", () => {
    // 承曦格雷伊是「精准 + 灵巧」，没有主盟约
    const base = { coreCovenants: CORE_COVENANTS };
    expect(
      isBannedByCovenants(["精准", "灵巧"], { ...base, banned: ["精准"] }),
    ).toBe(false);
    expect(
      isBannedByCovenants(["精准", "灵巧"], {
        ...base,
        banned: ["精准", "灵巧"],
      }),
    ).toBe(true);
  });

  it("附加盟约单独被 Ban 不影响有主盟约的干员", () => {
    const ban = { banned: ["不屈"], coreCovenants: CORE_COVENANTS };
    expect(isBannedByCovenants(["乌萨斯", "不屈"], ban)).toBe(false);
    expect(isBannedByCovenants(["不屈"], ban)).toBe(true);
  });
});

describe("isBannedByCovenants / 盟约版口径", () => {
  const all = { coreCovenants: CORE_COVENANTS, strategy: "all" };

  it("主盟约与附加盟约都要 Ban 才隐藏", () => {
    // 雪猎在盟约版是「谢拉格 + 精准」，规程下 Ban 谢拉格就没了，这里还留得住
    expect(
      isBannedByCovenants(["谢拉格", "精准"], { ...all, banned: ["谢拉格"] }),
    ).toBe(false);
    expect(
      isBannedByCovenants(["谢拉格", "精准"], {
        ...all,
        banned: ["谢拉格", "精准"],
      }),
    ).toBe(true);
  });

  it("同一名干员在规程按主盟约判定，在盟约版按全部盟约判定", () => {
    const ban = { banned: ["谢拉格"], coreCovenants: CORE_COVENANTS };
    expect(isBannedByCovenants(["谢拉格", "精准"], ban)).toBe(true);
    expect(isBannedByCovenants(["谢拉格", "精准"], { ...ban, strategy: "all" })).toBe(
      false,
    );
  });

  it("单盟约干员两种口径结果一致", () => {
    const ban = { banned: ["卡西米尔"], coreCovenants: CORE_COVENANTS };
    expect(isBannedByCovenants(["卡西米尔"], ban)).toBe(true);
    expect(isBannedByCovenants(["卡西米尔"], { ...ban, strategy: "all" })).toBe(
      true,
    );
  });

  it("真实数据：Ban 谢拉格后雪猎在规程消失，在盟约下半仍可选", () => {
    const mengyue = getGameVersion("mengyue");
    const ban = (version) => ({
      banned: ["谢拉格"],
      coreCovenants: getCovenantsByGroup(version, CORE_GROUP),
      strategy: version.banStrategy,
    });

    expect(
      names(
        filterOperators(poolOf(guicheng), EMPTY_POOL_FILTER, ban(guicheng), guicheng),
      ),
    ).not.toContain("雪猎");
    expect(
      names(filterOperators(poolOf(mengyue), EMPTY_POOL_FILTER, ban(mengyue), mengyue)),
    ).toContain("雪猎");
  });
});

describe("resolveTier", () => {
  it("实例自带 tier 时优先（自选干员）", () => {
    expect(resolveTier({ name: "卡达", tier: "Ⅵ" }, guicheng)).toBe("Ⅵ");
  });

  it("没有 tier 时回退到版本数据", () => {
    expect(resolveTier({ name: "卡达" }, guicheng)).toBe("Ⅰ");
  });

  it("未知干员返回空串", () => {
    expect(resolveTier({ name: "并不存在的干员" }, guicheng)).toBe("");
    expect(resolveTier(null, guicheng)).toBe("");
  });
});

describe("filterOperators", () => {
  const pool = poolOf(guicheng);

  it("空条件返回整个干员池", () => {
    expect(filterOperators(pool, EMPTY_POOL_FILTER, NO_BAN, guicheng)).toHaveLength(
      pool.length,
    );
  });

  it("按名字搜索", () => {
    const result = filterOperators(
      pool,
      { ...EMPTY_POOL_FILTER, query: "卡达" },
      NO_BAN,
      guicheng,
    );
    expect(names(result)).toEqual(["卡达"]);
  });

  it("按阶数筛选", () => {
    const result = filterOperators(
      pool,
      { ...EMPTY_POOL_FILTER, tier: "Ⅲ" },
      NO_BAN,
      guicheng,
    );
    expect(result.length).toBeGreaterThan(0);
    expect(result.every((op) => resolveTier(op, guicheng) === "Ⅲ")).toBe(true);
  });

  it("按核心盟约筛选", () => {
    const result = filterOperators(
      pool,
      { ...EMPTY_POOL_FILTER, mainCovenant: "乌萨斯" },
      NO_BAN,
      guicheng,
    );
    expect(names(result)).toContain("折桠");
    expect(names(result)).not.toContain("逻各斯");
  });

  it("按附加盟约筛选", () => {
    const result = filterOperators(
      pool,
      { ...EMPTY_POOL_FILTER, subCovenant: "不屈" },
      NO_BAN,
      guicheng,
    );
    expect(names(result)).toContain("折桠");
    expect(names(result)).toContain("宴");
  });

  it("按特质类型筛选", () => {
    const result = filterOperators(
      pool,
      { ...EMPTY_POOL_FILTER, traitType: "特异化" },
      NO_BAN,
      guicheng,
    );
    expect(result.length).toBeGreaterThan(0);
    expect(result.length).toBeLessThan(pool.length);
  });

  it("按特质触发时机筛选", () => {
    const result = filterOperators(
      pool,
      { ...EMPTY_POOL_FILTER, traitTrigger: "获得时" },
      NO_BAN,
      guicheng,
    );
    expect(names(result)).toContain("逻各斯");
    expect(names(result)).not.toContain("折桠");
  });

  it("多个条件同时生效（与关系）", () => {
    const result = filterOperators(
      pool,
      { ...EMPTY_POOL_FILTER, traitType: "特异化", tier: "Ⅰ" },
      NO_BAN,
      guicheng,
    );
    expect(result.every((op) => resolveTier(op, guicheng) === "Ⅰ")).toBe(true);
  });

  it("数据中不存在的干员不会出现在结果里", () => {
    const result = filterOperators(
      [{ name: "并不存在的干员" }],
      EMPTY_POOL_FILTER,
      NO_BAN,
      guicheng,
    );
    expect(result).toEqual([]);
  });

  it("faction 策略下 Ban 阵营会隐藏核心盟约全被 Ban 的干员", () => {
    const ban = {
      banned: ["乌萨斯"],
      strategy: "faction",
      coreCovenants: CORE_COVENANTS,
    };
    const result = names(filterOperators(pool, EMPTY_POOL_FILTER, ban, guicheng));
    // 折桠只有乌萨斯一个核心盟约，Ban 掉就没了
    expect(result).not.toContain("折桠");
    expect(result).toContain("逻各斯");
  });

  it("faction 策略下多主盟约干员仍留在池里", () => {
    const ban = {
      banned: ["卡西米尔"],
      strategy: "faction",
      coreCovenants: CORE_COVENANTS,
    };
    const result = names(filterOperators(pool, EMPTY_POOL_FILTER, ban, guicheng));
    // 薇薇安娜还有莱塔尼亚，锏还有谢拉格和莱塔尼亚
    expect(result).toContain("薇薇安娜");
    expect(result).toContain("锏");
  });

  it("covenant 策略下需要 Ban 掉全部盟约才隐藏", () => {
    const onlySub = names(
      filterOperators(
        pool,
        EMPTY_POOL_FILTER,
        { banned: ["不屈"], coreCovenants: CORE_COVENANTS },
        guicheng,
      ),
    );
    expect(onlySub).toContain("折桠");

    const both = names(
      filterOperators(
        pool,
        EMPTY_POOL_FILTER,
        { banned: ["不屈", "乌萨斯"], coreCovenants: CORE_COVENANTS },
        guicheng,
      ),
    );
    expect(both).not.toContain("折桠");
  });

  it("不修改传入的干员池", () => {
    const snapshot = pool.slice();
    filterOperators(pool, { ...EMPTY_POOL_FILTER, query: "卡达" }, NO_BAN, guicheng);
    expect(pool).toEqual(snapshot);
  });
});

describe("collectTraitOptions", () => {
  it("收集当前版本出现过的特质类型（去重）", () => {
    const types = collectTraitOptions(guicheng, "type");
    expect(types).toContain("特异化");
    expect(new Set(types).size).toBe(types.length);
  });

  it("收集触发时机", () => {
    expect(collectTraitOptions(guicheng, "trigger")).toContain("获得时");
  });

  it("版本没有干员时返回空数组", () => {
    expect(collectTraitOptions({ operators: {} }, "type")).toEqual([]);
  });
});

describe("附加盟约分组", () => {
  it("不屈属于附加盟约，乌萨斯属于核心盟约", () => {
    const additional = getCovenantsByGroup(guicheng, ADDITIONAL_GROUP);
    expect(additional).toContain("不屈");
    expect(CORE_COVENANTS).toContain("乌萨斯");
  });
});
