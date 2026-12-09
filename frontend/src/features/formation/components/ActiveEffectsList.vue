<template>
  <div v-if="activeCovList.length > 0" class="active-effects-wrap">
    <button
      type="button"
      :aria-expanded="isExpanded"
      class="collapse-header"
      @click="isExpanded = !isExpanded"
    >
      <span>已激活效果详情 ({{ activeCovList.length }})</span>
      <span class="arrow" :class="{ rotated: isExpanded }">▼</span>
    </button>
    <div v-show="isExpanded" class="collapse-content">
      <label v-if="versionId === 'guicheng-12-02'" class="strategy-control">
        策略
        <select v-model="strategyId" aria-label="盟约效果策略">
          <option value="">默认</option>
          <option
            v-for="strategy in STRATEGY_EFFECTS"
            :key="strategy.id"
            :value="strategy.id"
          >
            {{ strategy.covenant }} · {{ strategy.label }}
          </option>
        </select>
      </label>
      <p
        v-if="
          selectedStrategy &&
          !activeCovList.some((cov) => cov.name === selectedStrategy.covenant)
        "
      >
        当前编队尚未激活【{{ selectedStrategy.covenant }}】
      </p>
      <ul>
        <li v-for="cov in displayedCovenants" :key="cov.name">
          <span class="gold">【{{ cov.name }}】</span>
          <p
            v-for="(effect, i) in cov.effects"
            :key="i"
            class="activatedListDetails"
          >
            <strong>{{ effectStatus(cov, effect) }}</strong>
            <em
              v-if="
                selectedStrategy?.covenant === cov.name &&
                !cov.defaultEffects.includes(effect)
              "
              >策略效果</em
            >
            {{ effect.condition }} {{ effect.description }}
          </p>
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup>
  import { computed, ref } from "vue";
  import {
    STRATEGY_EFFECTS,
    resolveCovenantEffects,
    effectOperatorThreshold,
  } from "@/features/covenants";

  /** 已激活盟约的效果明细与策略展示切换 */
  const props = defineProps({
    /** useCovenantStats 的 activeCovList：{ name, effects[] }[] */
    activeCovList: { type: Array, default: () => [] },
    counts: { type: Object, default: () => ({}) },
    versionId: { type: String, required: true },
  });

  const isExpanded = ref(false);
  const strategyId = ref("");
  const selectedStrategy = computed(() =>
    STRATEGY_EFFECTS.find((item) => item.id === strategyId.value),
  );
  function effectStatus(cov, effect) {
    const threshold = effectOperatorThreshold(effect.condition);
    if (!threshold && effect.condition) return "按条件触发";
    const missing = threshold - props.counts[cov.name];
    return missing > 0 ? "还差 " + missing + " 人" : "已生效";
  }
  const displayedCovenants = computed(() =>
    props.activeCovList.map((cov) => ({
      ...cov,
      defaultEffects: cov.effects,
      effects: resolveCovenantEffects(cov, strategyId.value),
    })),
  );
</script>

<style scoped>
  .active-effects-wrap {
    margin-top: auto;
    border: 1px solid #444;
    border-radius: 4px;
    background: #1e1e1e;
  }

  .collapse-header {
    width: 100%;
    border: 0;
    color: inherit;
    padding: 12px 15px;
    cursor: pointer;
    display: flex;
    justify-content: space-between;
    align-items: center;
    background: #252525;
  }

  .arrow {
    transition: 0.3s;
    font-size: 12px;
  }

  .arrow.rotated {
    transform: rotate(180deg);
  }

  .collapse-content {
    padding: 15px;
    max-height: 250px;
    overflow-y: auto;
  }

  .collapse-content ul {
    list-style: none;
    padding: 0;
    margin: 0;
  }

  .strategy-control {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 12px;
    font-size: 13px;
  }

  .strategy-control select {
    max-width: 100%;
    padding: 5px 8px;
    border: 1px solid #555;
    border-radius: 4px;
    background: #252525;
    color: #ddd;
  }

  .collapse-content li {
    margin-bottom: 12px;
    border-bottom: 1px solid #333;
    padding-bottom: 8px;
  }

  .collapse-content p {
    margin: 4px 0;
    font-size: 13px;
    color: #bbb;
    line-height: 1.4;
  }

  .gold {
    color: #ffcf00;
    font-weight: bold;
    margin-bottom: 5px;
    display: inline-block;
  }

  .activatedListDetails {
    text-align: left;
  }

  @media (max-width: 1024px) {
    /* 已激活效果详情：移动端取消 250px 内部滚动上限，
       随页面自然滚动，避免手指落在详情区时只滚详情不滚页面 */
    .collapse-content {
      max-height: none;
      overflow-y: visible;
    }
  }

  @media (max-width: 768px) {
    .collapse-header {
      padding: 10px 12px;
      font-size: 13px;
    }

    .collapse-content {
      padding: 12px;
      /* max-height 已在 1024 媒体查询中清除 */
    }

    .collapse-content p {
      font-size: 12px;
    }
  }
</style>
