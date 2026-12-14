// @ts-check
/**
 * 游戏版本注册表
 *
 * 每个版本对应一次「卫戍协议」活动的独立数据：
 * - covenants：盟约（核心盟约 / 附加盟约），包含激活人数与效果描述
 * - operators：干员池，包含等阶与所属盟约
 *
 * 数据来源：PRTS 明日方舟中文 Wiki
 * - 卫戍协议：盟约  https://prts.wiki/w/卫戍协议：盟约
 * - 卫戍协议：盟约 下半  https://prts.wiki/w/卫戍协议：盟约_下半
 * - 卫戍协议·规程  https://prts.wiki/w/卫戍协议·规程/PRTS盟约记录
 */
import covenantsMengyueUp from "@/data/covenants.mengyue-up.json";
import operatorsMengyueUp from "@/data/operators.mengyue-up.json";
import equipmentsMengyueUp from "@/data/equipment.mengyue-up.json";
import covenantsMengyue from "@/data/covenants.mengyue.json";
import operatorsMengyue from "@/data/operators.mengyue.json";
import equipmentsMengyue from "@/data/equipment.mengyue.json";
import covenantsGuicheng from "@/data/covenants.guicheng.json";
import operatorsGuicheng from "@/data/operators.guicheng.json";
import equipmentsGuicheng from "@/data/equipment.guicheng.json";
import {
  covenantsGuichengHotfix,
  operatorsGuichengHotfix,
  equipmentGuichengHotfix,
} from "@/data/guichengHotfix.js";
import selfOperatorPool from "@/data/selfOperatorPool.json";
import {
  getMorphCovenant,
  getOperatorEquipmentNames,
} from "@/features/equipment/domain/equipRules";

/**
 * 自选干员候选池
 *
 * 由 gamedata 生成：全部六星干员 + 六星原型 + 六名四星原型（Ⅴ 阶可选）。
 * `covenants` 已经按版本算好，规则是「干员所属势力命中该盟约的主势力就归该盟约，
 * 都不命中则为协防干员」。
 * @type {Record<string, { tier?: string, proto?: boolean, proto4?: boolean, covenants: Record<string, string[]> }>}
 */
const SELF_OPS = selfOperatorPool;


/** 默认版本：保持与历史存档兼容 */
export const DEFAULT_VERSION_ID = "mengyue";

/** 核心盟约分组标识 */
export const CORE_GROUP = "core";
/** 附加盟约分组标识 */
export const ADDITIONAL_GROUP = "additional";

/**
 * 版本注册表条目
 *
 * 这是 data 层自己的契约，不从 entities 反向 import 类型——
 * 依赖方向只能是 entities → data。
 * @typedef {Object} VersionEntry
 * @property {string} id
 * @property {string} label
 * @property {string} [shortLabel]
 * @property {string} [badge]
 * @property {string} [desc]
 * @property {string} [source]
 * @property {number} [selfPickPerTier]
 * @property {"core" | "all"} [banStrategy] - Ban 判定口径，缺省 core
 * @property {string} [selfOperatorPoolId] - 自选候选池复用的版本 id
 * @property {boolean} [supportsResearch]
 * @property {Record<string, any>} covenants
 * @property {Record<string, any>} operators
 * @property {Record<string, any>} [equipments]
 */

/**
 * 领域函数可以接受的最小版本形状
 * 允许注册表条目、ref 里的对象，或测试里手工构造的桩
 * @typedef {Object} VersionLike
 * @property {string} [id]
 * @property {Record<string, any>} [covenants]
 * @property {Record<string, any>} [operators]
 * @property {Record<string, any>} [equipments]
 * @property {number} [selfPickPerTier]
 * @property {"core" | "all"} [banStrategy]
 * @property {string} [selfOperatorPoolId]
 */

/** @type {VersionEntry[]} */
export const GAME_VERSIONS = [
  {
    id: "mengyue-up",
    selfPickPerTier: 2,
    label: "卫戍协议：盟约",
    shortLabel: "盟约 上",
    badge: "",
    desc: "2025-11 赛季，6 个核心盟约、96 名参战干员",
    source: "https://prts.wiki/w/卫戍协议：盟约/PRTS盟约记录",
    banStrategy: "all",
    covenants: covenantsMengyueUp,
    operators: operatorsMengyueUp,
    equipments: equipmentsMengyueUp,
  },
  {
    id: "mengyue",
    selfPickPerTier: 2,
    label: "卫戍协议：盟约 下半",
    shortLabel: "盟约 下",
    badge: "",
    desc: "2026-03 下半赛季，8 个核心盟约、115 名参战干员",
    source: "https://prts.wiki/w/卫戍协议：盟约_下半/PRTS盟约记录",
    banStrategy: "all",
    covenants: covenantsMengyue,
    operators: operatorsMengyue,
    equipments: equipmentsMengyue,
  },
  {
    id: "guicheng",
    selfPickPerTier: 6,
    label: "卫戍协议·规程（更新前）",
    shortLabel: "规程·11.08",
    badge: "",
    desc: "2026-11-08 初版，12.02 热更新前，10 个核心盟约、143 名参战干员",
    source: "https://prts.wiki/w/卫戍协议·规程/PRTS盟约记录",
    banStrategy: "core",
    supportsResearch: true,
    covenants: covenantsGuicheng,
    operators: operatorsGuicheng,
    equipments: equipmentsGuicheng,
  },
  {
    id: "guicheng-12-02",
    selfPickPerTier: 6,
    label: "卫戍协议·规程（12.02 更新后）",
    shortLabel: "规程·12.02",
    badge: "NEW",
    desc: "2026-12-02 热更新后，10 个核心盟约、144 名参战干员",
    source: "https://prts.wiki/w/卫戍协议·规程/PRTS盟约记录",
    banStrategy: "core",
    supportsResearch: true,
    selfOperatorPoolId: "guicheng",
    covenants: covenantsGuichengHotfix,
    operators: operatorsGuichengHotfix,
    equipments: equipmentGuichengHotfix,
  },
];

/** @type {Record<string, VersionEntry>} */
const VERSION_MAP = GAME_VERSIONS.reduce((acc, version) => {
  acc[version.id] = version;
  return acc;
}, /** @type {Record<string, VersionEntry>} */ ({}));

/**
 * 按 id 获取版本数据，找不到时回退到默认版本
 * @param {string} id - 版本 id
 * @returns {VersionEntry} 版本数据
 */
export function getGameVersion(id) {
  return VERSION_MAP[id] || VERSION_MAP[DEFAULT_VERSION_ID];
}

/**
 * 判断版本 id 是否有效
 * @param {string} id - 版本 id
 * @returns {boolean} 是否有效
 */
export function isValidVersionId(id) {
  return Boolean(VERSION_MAP[id]);
}

/**
 * 取某个版本指定分组的盟约名称列表
 * @param {VersionLike} version - 版本数据
 * @param {string} group - core / additional
 * @returns {Array<string>} 盟约名称
 */
export function getCovenantsByGroup(version, group) {
  const covenants = version?.covenants || {};
  return Object.keys(covenants).filter(
    (name) => covenants[name]?.group === group,
  );
}

/**
 * 解析干员的盟约列表（兼容自选干员）
 * - 版本干员池中存在的干员直接取数据
 * - 自选干员取候选池里按版本算好的结果（势力命中核心盟约的主势力，否则协防干员）
 * @param {string|undefined} name - 干员名
 * @param {VersionLike} version - 版本数据
 * @returns {Array<string>} 盟约名称列表
 */
export function getOperatorCovenants(name, version) {
  const key = name ?? "";
  const direct = version?.operators?.[key];
  if (direct?.covenants) {
    return direct.covenants;
  }

  const versionId = version?.id;
  if (!versionId) {
    return [];
  }
  return SELF_OPS[key]?.covenants?.[version.selfOperatorPoolId ?? versionId] ?? [];
}

/**
 * 该干员是否可以走「自选」进入当前版本
 *
 * 规则要求候选排除本版全部预设干员，所以同名干员在本版池子里时不算候选。
 * @param {string} name - 干员名
 * @param {VersionLike} version - 版本数据
 * @returns {boolean}
 */
export function isSelfOperatorCandidate(name, version) {
  return Boolean(SELF_OPS[name]) && !version?.operators?.[name];
}

/**
 * 当前版本的自选候选名单（按名字排序）
 * @param {VersionLike} version - 版本数据
 * @returns {Array<string>}
 */
export function getSelfOperatorCandidates(version) {
  return Object.keys(SELF_OPS)
    .filter((name) => isSelfOperatorCandidate(name, version))
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

/**
 * 解析干员的有效盟约（含装备加成）
 * 「变形同构体」与指定装备同携时，携带者视为对应盟约成员
 * @param {{ name?: string, equipments?: string[] }|string} op - 编队干员或干员名
 * @param {VersionLike} version - 版本数据
 * @returns {Array<string>} 盟约名称列表
 */
export function getEffectiveOperatorCovenants(op, version) {
  const name = typeof op === "string" ? op : op?.name;
  const base = getOperatorCovenants(name, version);
  const extra =
    typeof op === "string"
      ? ""
      : getMorphCovenant(getOperatorEquipmentNames(op), version);

  if (!extra || base.includes(extra)) return base;
  return [...base, extra];
}

/**
 * 解析干员等阶（兼容自选干员）
 * @param {string|undefined} name - 干员名
 * @param {VersionLike} version - 版本数据
 * @returns {string} 等阶，如 Ⅰ Ⅱ
 */
export function getOperatorTier(name, version) {
  const key = name ?? "";
  return version?.operators?.[key]?.tier || SELF_OPS[key]?.tier || "";
}

/**
 * 解析干员特质列表（兼容自选干员）
 * @param {string|undefined} name - 干员名
 * @param {VersionLike} version - 版本数据
 * @returns {Array<Object>} 特质列表 [{ type, trigger?, description, upgraded? }]
 */
export function getOperatorTraits(name, version) {
  const key = name ?? "";
  return (version?.operators?.[key]?.traits || []).filter(Boolean);
}

/**
 * 该名字是否在「自选干员」候选池里
 *
 * 注意：在候选池里 ≠ 本次是自选干员。候选池含全部六星，其中许多人同时是
 * 某个版本的预设干员，只有「当前版本没有它」时才按自选处理。
 * @param {string} name - 干员名
 * @returns {boolean}
 */
export function isSelfOperatorRegistered(name) {
  return Boolean(SELF_OPS[name]);
}

/**
 * 在所有版本与自选候选池中查找干员数据（用于解析分享码等跨版本场景）
 *
 * 自选干员的盟约依赖版本，这里只回答「这个干员存在吗」，不返回盟约。
 * @param {string} name - 干员名
 * @returns {Object|null} 干员数据
 */
export function findOperatorEverywhere(name) {
  for (const version of GAME_VERSIONS) {
    const data = version.operators[name];
    if (data) {
      return data;
    }
  }
  const poolEntry = SELF_OPS[name];
  if (!poolEntry) {
    return null;
  }
  return { tier: poolEntry.tier || "", covenants: [], traits: [] };
}

