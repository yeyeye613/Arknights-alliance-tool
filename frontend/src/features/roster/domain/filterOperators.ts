/**
 * 干员池筛选与 Ban 判定（纯函数）
 *
 * 原实现是 PoolPanel.vue 里一串 `matchXxx && ...` 的单体 computed，
 * 既无法分粒度单测，Ban 策略（faction / covenant）也埋在模板组件里。
 * 这里抽成纯函数，输入是「筛选项 + Ban 状态 + 版本数据」，输出是干员列表。
 */
import type { OperatorBase } from "@/entities/operator";
import {
  findOperatorEverywhere,
  getOperatorCovenants,
  getOperatorTier,
  getOperatorTraits,
} from "@/entities/operator";
import type { BanStrategy, GameVersionLike } from "@/entities/version";

/** 六个维度的筛选条件，空串表示不限 */
export interface PoolFilter {
  query: string;
  tier: string;
  mainCovenant: string;
  subCovenant: string;
  traitType: string;
  traitTrigger: string;
}

export const EMPTY_POOL_FILTER: PoolFilter = {
  query: "",
  tier: "",
  mainCovenant: "",
  subCovenant: "",
  traitType: "",
  traitTrigger: "",
};

/** Ban 状态 */
export interface BanState {
  banned: readonly string[];
  /** 当前版本的核心盟约，用于区分「主盟约」与附加盟约 */
  coreCovenants: readonly string[];
  /** 判定口径，缺省按 core（规程的规则） */
  strategy?: BanStrategy;
}

/**
 * Ban 命中判定
 *
 * 两个赛季的口径不一样，由版本的 `banStrategy` 决定：
 *
 * - `core`（规程）：只看主盟约（核心盟约 / 阵营）。主盟约全部被 Ban 才隐藏，
 *   附加盟约不单独支撑干员。雪猎是「谢拉格 + 精准」，Ban 掉谢拉格就没了，
 *   精准还在也不管用；锏有谢拉格、卡西米尔、莱塔尼亚三条主盟约，要三条全
 *   Ban 才算没。只有附加盟约的干员（承曦格雷伊「精准 + 灵巧」）没有主盟约
 *   可言，退化为「全部盟约被 Ban 才隐藏」。
 * - `all`（盟约上下半）：不看主次，干员的盟约全部被 Ban 才隐藏。
 */
export function isBannedByCovenants(
  covenants: readonly string[],
  ban: BanState,
): boolean {
  if (ban.banned.length === 0 || covenants.length === 0) {
    return false;
  }

  if (ban.strategy === "all") {
    return covenants.every((cov) => ban.banned.includes(cov));
  }

  const factions = covenants.filter((cov) => ban.coreCovenants.includes(cov));
  if (factions.length > 0) {
    return factions.every((cov) => ban.banned.includes(cov));
  }

  return covenants.every((cov) => ban.banned.includes(cov));
}

/** 干员的显示等阶：编队/干员池里的实例可能自带 tier（自选干员） */
export function resolveTier(
  op: { name?: string; tier?: string } | string | null | undefined,
  version: GameVersionLike,
): string {
  if (!op) return "";
  const name = typeof op === "string" ? op : op.name;
  if (!name) return "";
  const ownTier = typeof op === "string" ? "" : op.tier;
  return ownTier || getOperatorTier(name, version) || "";
}

/**
 * 按条件筛选干员
 * @param pool 待筛选的干员列表
 * @param filter 筛选条件
 * @param ban Ban 状态
 * @param version 版本数据
 */
export function filterOperators(
  pool: readonly (OperatorBase & { name: string; tier?: string })[],
  filter: PoolFilter,
  ban: BanState,
  version: GameVersionLike,
): (OperatorBase & { name: string; tier?: string })[] {
  return pool.filter((op) => {
    // 数据里查不到的干员直接不展示（自选干员也只认登记过的）
    if (!findOperatorEverywhere(op.name)) {
      return false;
    }

    if (filter.query && !op.name.includes(filter.query)) {
      return false;
    }

    if (filter.tier && resolveTier(op, version) !== filter.tier) {
      return false;
    }

    const covenants = getOperatorCovenants(op.name, version);

    if (filter.mainCovenant && !covenants.includes(filter.mainCovenant)) {
      return false;
    }
    if (filter.subCovenant && !covenants.includes(filter.subCovenant)) {
      return false;
    }

    if (filter.traitType || filter.traitTrigger) {
      const traits = getOperatorTraits(op.name, version);
      if (
        filter.traitType &&
        !traits.some((trait) => trait.type === filter.traitType)
      ) {
        return false;
      }
      if (
        filter.traitTrigger &&
        !traits.some((trait) => trait.trigger === filter.traitTrigger)
      ) {
        return false;
      }
    }

    return !isBannedByCovenants(covenants, ban);
  });
}

/**
 * 收集当前版本出现过的特质选项
 * @param version 版本数据
 * @param field 取 type 还是 trigger
 */
export function collectTraitOptions(
  version: GameVersionLike,
  field: "type" | "trigger",
): string[] {
  const values = new Set<string>();

  for (const data of Object.values(version?.operators ?? {})) {
    for (const trait of data?.traits ?? []) {
      const value = trait?.[field];
      if (value) {
        values.add(value);
      }
    }
  }

  return [...values];
}
