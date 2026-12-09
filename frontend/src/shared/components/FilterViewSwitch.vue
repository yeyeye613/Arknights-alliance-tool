<template>
  <div class="view-switch" role="group" aria-label="筛选展示方式">
    <button
      type="button"
      class="view-btn"
      :class="{ active: mode === 'icon' }"
      :aria-pressed="mode === 'icon'"
      @click="mode = 'icon'"
    >
      图标
    </button>
    <button
      type="button"
      class="view-btn"
      :class="{ active: mode === 'text' }"
      :aria-pressed="mode === 'text'"
      @click="mode = 'text'"
    >
      文字
    </button>
  </div>
</template>
<script setup>
  const mode = defineModel({ type: String, required: true });
</script>
<style scoped>
  .view-switch {
    display: inline-flex;
    border: 1px solid #444;
    border-radius: 4px;
    overflow: hidden;
  }
  .view-btn {
    background: #2a2a2a;
    border: none;
    color: #888;
    font-size: 12px;
    padding: 6px 8px;
    cursor: pointer;
    line-height: 1;
  }
  .view-btn:hover {
    color: #ddd;
  }
  .view-btn.active {
    background: rgba(255, 207, 0, 0.18);
    color: #ffcf00;
  }
</style>
