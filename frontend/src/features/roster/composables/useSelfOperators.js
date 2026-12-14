import { computed, onMounted, ref, watch } from "vue";

import { createOperatorInstance } from "@/entities/operator";
import { useGameVersion } from "@/features/game-version";
import {
  DEFAULT_VERSION_ID,
  getGameVersion,
  getOperatorTier,
  isSelfOperatorCandidate,
} from "@/data/versions.js";
import {
  getSelfOperators,
  getSelfOperatorsByVersion,
  setSelfOperatorsByVersion,
} from "@/infrastructure/storage/preferencesRepository";

/**
 * 自选（甄选）干员
 *
 * 候选范围由 `data/selfOperatorPool.json` 决定：全部六星、六星原型，另加六名
 * 四星原型（只能放 Ⅴ 阶）。本版预设干员不算候选，所以同一份名单在不同版本下
 * 长度不同。Ⅴ / Ⅵ 各按版本限额带入，两份名单按版本分开存，切换版本不会互相覆盖。
 */

/** 允许自选的阶数 */
const ALLOWED_TIERS = ["Ⅴ", "Ⅵ"];

/**
 * 过滤并补齐展示字段：非法的历史缓存会被丢弃
 * @param {Array} operators 缓存里的原始数据
 * @param {Object} version 当前版本，用来判断候选资格
 */
function normalize(operators, version) {
  if (!Array.isArray(operators)) {
    return [];
  }

  const perTier = { Ⅴ: 0, Ⅵ: 0 };

  return operators
    .filter((op) => {
      const name = op?.name;
      if (typeof name !== "string" || !ALLOWED_TIERS.includes(op?.tier)) {
        return false;
      }
      if (!isSelfOperatorCandidate(name, version)) {
        return false;
      }
      // 四星原型只有 Ⅴ 阶；其余候选两阶都可
      const fixedTier = getOperatorTier(name, version);
      if (fixedTier && fixedTier !== op.tier) {
        return false;
      }
      if (perTier[op.tier] >= version.selfPickPerTier) {
        return false;
      }
      perTier[op.tier] += 1;
      return true;
    })
    .map((op) =>
      createOperatorInstance({
        name: op.name,
        tier: op.tier,
        isSelfOperator: true,
      }),
    );
}

/** 自选干员列表：按版本读取缓存 + 变更落盘 */
export function useSelfOperators() {
  const { currentVersionId, currentVersion } = useGameVersion();

  /** 全局分表，形如 { mengyue: [...], guicheng: [...] } */
  const byVersion = ref({});
  const selfOperators = ref([]);

  const load = () => {
    const version = getGameVersion(currentVersionId.value);
    selfOperators.value = normalize(byVersion.value[currentVersionId.value], version);
  };

  onMounted(() => {
    const stored = getSelfOperatorsByVersion();
    if (Object.keys(stored).length === 0) {
      // 旧版把自选干员存在单一键里，那会儿只有盟约版（现为下半）
      const legacy = getSelfOperators();
      if (legacy.length > 0) {
        stored[DEFAULT_VERSION_ID] = legacy;
        setSelfOperatorsByVersion(stored);
      }
    }
    byVersion.value = stored;
    load();
  });

  watch(currentVersionId, load);

  watch(
    selfOperators,
    (value) => {
      const next = { ...byVersion.value, [currentVersionId.value]: value };
      byVersion.value = next;
      setSelfOperatorsByVersion(next);
    },
    { deep: true },
  );

  return { selfOperators, currentVersion, maxPerTier: computed(() => currentVersion.value.selfPickPerTier) };
}
