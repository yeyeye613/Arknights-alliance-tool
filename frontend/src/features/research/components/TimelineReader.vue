<template>
  <main class="reader">
    <template v-if="report">
      <small>卫戍协议练功房 / 只读复盘</small>
      <h1>{{ report.title }}</h1>
      <p v-for="line in report.info" :key="line">{{ line }}</p>
      <nav aria-label="回合导航">
        <button :disabled="index === 0" @click="go(index - 1)">上一回合</button>
        <select
          aria-label="选择回合"
          :value="index"
          @change="go(Number($event.target.value))"
        >
          <option v-for="(item, i) in report.rounds" :key="i" :value="i">
            第 {{ item.round }} 回合
          </option>
        </select>
        <button
          :disabled="index === report.rounds.length - 1"
          @click="go(index + 1)"
        >
          下一回合
        </button>
      </nav>
      <article ref="content">
        <h2>第 {{ current.round }} 回合</h2>
        <TimelineBoard v-if="current.board" :board="current.board" />
        <section v-if="current.lines.length">
          <p v-for="line in current.lines" :key="line">{{ line }}</p>
        </section>
        <ol>
          <li v-for="(action, i) in current.actions" :key="i">{{ action }}</li>
        </ol>
      </article>
    </template>
    <p v-else role="alert">策略轴链接无效或不完整，请重新获取完整链接。</p>
    <a :href="home">打开卫戍协议练功房</a>
  </main>
</template>
<script setup>
  import TimelineBoard from "./TimelineBoard.vue";
  import { computed, ref, shallowRef, onUnmounted, nextTick } from "vue";
  import { decodeReport } from "../domain/reportCodec.js";
  const home = location.pathname;
  const report = shallowRef(null),
    index = ref(0),
    content = ref(null);
  const current = computed(() => report.value?.rounds[index.value]);
  function read() {
    index.value = 0;
    try {
      report.value = decodeReport(
        location.hash.replace(/^#(strategy1|s)=/, ""),
      );
    } catch {
      report.value = null;
    }
  }
  read();
  window.addEventListener("hashchange", read);
  onUnmounted(() => window.removeEventListener("hashchange", read));
  async function go(i) {
    index.value = i;
    await nextTick();
    content.value.scrollIntoView?.();
  }
</script>
<style scoped>
  .reader {
    max-width: 40rem;
    margin: auto;
    padding: 24px 14px 64px;
    text-align: left;
    overflow-wrap: anywhere;
    font-size: 16px;
    line-height: 1.65;
  }
  h1 {
    font-size: 1.55rem;
    line-height: 1.3;
  }
  h2 {
    font-size: 1.1rem;
  }
  small,
  a,
  h2 {
    color: #8be2cb;
  }
  p {
    margin: 0.35rem 0;
  }
  nav {
    display: flex;
    position: sticky;
    top: 0;
    background: #121212;
    padding: 10px 0;
    gap: 6px;
  }
  button,
  select {
    flex: 1;
    min-width: 0;
    font-size: 15px;
    padding: 0;
    min-height: 46px;
    border: 1px solid #41605b;
    color: #cff9ec;
    background: #1d3330;
    border-radius: 8px;
  }
  button:disabled {
    opacity: 0.45;
  }
  article {
    scroll-margin-top: 76px;
  }
  section {
    padding: 10px 14px;
    background: #192825;
    border-left: 3px solid #79cbb8;
  }
  ol {
    padding-left: 2em;
  }
  li {
    padding: 10px 0;
    border-bottom: 1px solid #333;
  }
  li::marker {
    color: #79cbb8;
  }
</style>
