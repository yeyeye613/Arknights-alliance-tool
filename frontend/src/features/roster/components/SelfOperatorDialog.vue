<template>
  <BaseModal
    :show="show"
    title="导入自选干员"
    content-class="self-op-modal"
    @close="closeModal"
  >
    <div class="self-op-panel">
      <p class="desc">
        点击干员可在未选择、五阶、六阶之间切换，再点一次取消。五阶和六阶分别最多选择
        {{ maxPerTier }} 名，也可以一个都不选。
      </p>
      <p class="desc version-desc">
        当前为「{{ currentVersion.label }}」：候选为本版预设干员以外的全部六星与六星原型，
        五阶另有六名四星原型。所属势力命中某核心盟约的归入该盟约，否则为【协防干员】。
      </p>
      <p
        v-if="bannedCovenants.length > 0"
        class="desc version-desc"
      >
        已 Ban 的盟约：{{ bannedCovenants.join("、") }}。所属盟约全部被 Ban 的干员不能选入。
      </p>

      <div class="toolbar">
        <input
          v-model="searchQuery"
          type="text"
          class="search-input"
          placeholder="搜索自选干员名称..."
        />
        <div class="toolbar-actions">
          <span class="count-tag">五阶 {{ selectedTierFive.length }}/{{ maxPerTier }}</span>
          <span class="count-tag">六阶 {{ selectedTierSix.length }}/{{ maxPerTier }}</span>
          <button
            type="button"
            class="clear-btn"
            :disabled="selectedTierFive.length === 0"
            @click="selectedTierFive = []"
          >
            清空五阶
          </button>
          <button
            type="button"
            class="clear-btn"
            :disabled="selectedTierSix.length === 0"
            @click="selectedTierSix = []"
          >
            清空六阶
          </button>
        </div>
      </div>

      <p class="hint">候选 {{ candidateNames.length }} 名</p>

      <div class="operator-grid">
        <button
          v-for="name in filteredCandidateNames"
          :key="name"
          type="button"
          class="operator-card"
          :class="{
            active: getSelectedTier(name),
            'tier-five': getSelectedTier(name) === 'Ⅴ',
            'tier-six': getSelectedTier(name) === 'Ⅵ',
            disabled: isBlocked(name),
          }"
          :disabled="isBlocked(name)"
          :title="isBlocked(name) ? `所属盟约【${covenantOf(name).join('】【')}】已禁用` : covenantOf(name).join(' / ')"
          @click="toggleSelection(name)"
        >
          <img
            :src="getAvatarUrl(name)"
            :alt="name"
            @error="handleImgError"
          />
          <span>{{ name }}</span>
          <span class="covenant-tag">{{ covenantOf(name).join(" / ") }}</span>
          <span
            v-if="getSelectedTier(name)"
            class="selected-tier-tag"
          >
            {{ getSelectedTier(name) }}
          </span>
        </button>
      </div>
    </div>

    <template #footer>
      <button
        type="button"
        class="btn cancel-btn"
        @click="closeModal"
      >
        取消
      </button>
      <button
        type="button"
        class="btn confirm-btn"
        @click="confirmSelection"
      >
        确认添加
      </button>
    </template>
  </BaseModal>
</template>
<script setup>
  import { computed, ref, watch } from "vue";

  import BaseModal from "@/shared/components/BaseModal.vue";
  import { createOperatorInstance } from "@/entities/operator";
  import { useGameVersion } from "@/features/game-version";
  import {
    getOperatorCovenants,
    getOperatorTier,
    getSelfOperatorCandidates,
  } from "@/data/versions.js";
  import { getAvatarUrl, handleImgError } from "@/shared/lib/assets.js";
  import { isBannedByCovenants } from "@/features/roster/domain/filterOperators";

  const { currentVersion, coreCovenants } = useGameVersion();

  const props = defineProps({
    show: Boolean,
    selectedOperators: {
      type: Array,
      default: () => [],
    },
    /** 已 Ban 的盟约名，用于置灰不可选 */
    banned: {
      type: Array,
      default: () => [],
    },
  });

  const emit = defineEmits(["close", "confirm", "notify"]);

  /** 每个阶数最多可选的干员数，文案与计数都用它插值 */
  const maxPerTier = computed(() => currentVersion.value.selfPickPerTier);

  const candidateNames = computed(() =>
    getSelfOperatorCandidates(currentVersion.value),
  );
  const bannedCovenants = computed(() => props.banned || []);
  const selectedTierFive = ref([]);
  const selectedTierSix = ref([]);
  const searchQuery = ref("");

  const filteredCandidateNames = computed(() =>
    candidateNames.value.filter((name) => name.includes(searchQuery.value)),
  );

  const syncSelections = () => {
    const selected = props.selectedOperators || [];
    selectedTierFive.value = selected
      .filter((op) => op.tier === "Ⅴ")
      .map((op) => op.name);
    selectedTierSix.value = selected
      .filter((op) => op.tier === "Ⅵ")
      .map((op) => op.name);
  };

  watch(
    () => props.show,
    (value) => {
      if (value) {
        searchQuery.value = "";
        syncSelections();
      }
    },
    { immediate: true },
  );

  /** 该干员在当前版本的盟约（自选按势力派生，可能只有「协防干员」） */
  const covenantOf = (name) => {
    const list = getOperatorCovenants(name, currentVersion.value);
    return list.length > 0 ? list : ["协防干员"];
  };

  /** 所属盟约全部被 Ban 时不可选，判定与干员池共用一套（口径随版本） */
  const isBlocked = (name) =>
    isBannedByCovenants(covenantOf(name), {
      banned: bannedCovenants.value,
      coreCovenants: coreCovenants.value,
      strategy: currentVersion.value?.banStrategy ?? "core",
    });

  const getSelectedTier = (name) => {
    if (selectedTierFive.value.includes(name)) {
      return "Ⅴ";
    }
    if (selectedTierSix.value.includes(name)) {
      return "Ⅵ";
    }
    return "";
  };

  /** 四星原型只能放 Ⅴ 阶，不参与 Ⅵ 阶循环 */
  const canUseTierSix = (name) =>
    getOperatorTier(name, currentVersion.value) !== "Ⅴ";

  const toggleSelection = (name) => {
    if (isBlocked(name)) {
      emit("notify", `${name} 的所属盟约已被禁用，不能选入`);
      return;
    }

    const currentTier = getSelectedTier(name);

    if (currentTier === "") {
      if (selectedTierFive.value.length >= maxPerTier.value) {
        emit("notify", `五阶自选干员最多只能选择 ${maxPerTier.value} 名`);
        return;
      }
      selectedTierFive.value.push(name);
      return;
    }

    if (currentTier === "Ⅴ") {
      if (!canUseTierSix(name)) {
        selectedTierFive.value = selectedTierFive.value.filter(
          (item) => item !== name,
        );
        return;
      }
      if (selectedTierSix.value.length >= maxPerTier.value) {
        emit("notify", `六阶自选干员最多只能选择 ${maxPerTier.value} 名`);
        return;
      }
      selectedTierFive.value = selectedTierFive.value.filter(
        (item) => item !== name,
      );
      selectedTierSix.value.push(name);
      return;
    }

    selectedTierSix.value = selectedTierSix.value.filter(
      (item) => item !== name,
    );
  };

  const confirmSelection = () => {
    const toInstance = (tier) => (name) =>
      createOperatorInstance({ name, tier, isSelfOperator: true });

    const selectedOperators = [
      ...selectedTierFive.value.map(toInstance("Ⅴ")),
      ...selectedTierSix.value.map(toInstance("Ⅵ")),
    ];

    emit("confirm", selectedOperators);
  };

  const closeModal = () => {
    emit("close");
  };
</script>
<style scoped>
  .self-op-panel {
    display: flex;
    flex-direction: column;
    gap: 18px;
  }

  .desc {
    margin: 0;
    color: #bbb;
    font-size: 13px;
    line-height: 1.5;
  }

  .hint {
    margin: 0;
    color: #888;
    font-size: 12px;
  }

  .version-desc {
    color: #ffcf00;
    font-size: 12px;
    background: rgba(255, 207, 0, 0.08);
    border-left: 2px solid rgba(255, 207, 0, 0.5);
    padding: 6px 10px;
    border-radius: 3px;
  }

  .toolbar {
    display: flex;
    gap: 10px;
    align-items: center;
    flex-wrap: wrap;
  }

  .search-input {
    flex: 1 1 220px;
    background: #2a2a2a;
    border: 1px solid #444;
    color: #fff;
    padding: 10px 12px;
    border-radius: 4px;
    font-size: 13px;
  }

  .toolbar-actions {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  .clear-btn {
    background: transparent;
    border: 1px solid #555;
    color: #bbb;
    border-radius: 4px;
    padding: 5px 10px;
    font-size: 12px;
    cursor: pointer;
    transition: 0.2s;
  }

  .clear-btn:hover:not(:disabled) {
    border-color: #ffcf00;
    color: #ffcf00;
  }

  .clear-btn:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }

  .count-tag {
    color: #ffcf00;
    font-size: 12px;
    padding: 5px 8px;
    border-radius: 4px;
    background: #252525;
    border: 1px solid #333;
  }

  .operator-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(86px, 1fr));
    gap: 10px;
    max-height: 52vh;
    overflow-y: auto;
  }

  .operator-card {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    background: #252525;
    border: 1px solid #333;
    border-radius: 6px;
    color: #fff;
    padding: 8px 6px;
    cursor: pointer;
    transition: 0.2s;
  }

  .operator-card:hover:not(:disabled) {
    border-color: #ffcf00;
    background: #2e2e2e;
  }

  .operator-card.active {
    border-color: #ffcf00;
    background: rgba(255, 207, 0, 0.12);
  }

  .operator-card.tier-five {
    border-color: #6ec1ff;
    background: rgba(110, 193, 255, 0.12);
  }

  .operator-card.tier-six {
    border-color: #ffcf00;
    background: rgba(255, 207, 0, 0.12);
  }

  .operator-card.disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .operator-card img {
    width: 56px;
    height: 56px;
    object-fit: cover;
    border-radius: 4px;
    background: #333;
  }

  .operator-card span {
    font-size: 12px;
    text-align: center;
    line-height: 1.3;
    word-break: break-all;
  }

  .covenant-tag {
    color: #8ab4f8;
    font-size: 10px;
  }

  .selected-tier-tag {
    position: absolute;
    top: 0;
    right: 0;
    font-size: 10px;
    font-weight: bold;
    padding: 1px 5px;
    border-radius: 0 6px 0 6px;
    background: #ffcf00;
    color: #121212;
  }

  .operator-card.tier-five .selected-tier-tag {
    background: #6ec1ff;
    color: #121212;
  }

  .confirm-btn {
    background: #ffcf00;
    color: #121212;
  }

  .confirm-btn:hover {
    background: #ffdd44;
  }
</style>
