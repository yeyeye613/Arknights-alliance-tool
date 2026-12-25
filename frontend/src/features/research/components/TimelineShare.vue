<template>
  <div class="share">
    <button type="button" @click="copy">复制复盘链接</button>
    <button type="button" :disabled="busy" @click="images">
      {{ busy ? "生成中…" : "生成分享图片" }}
    </button>
    <p role="status" v-if="status">{{ status }}</p>
    <textarea
      v-if="fallback"
      readonly
      aria-label="复盘链接"
      :value="fallback"
      @focus="$event.target.select()"
    />
    <template v-if="pages.length"
      ><button type="button" @click="clear">收起图片</button>
      <a
        v-for="(url, i) in pages"
        :key="url"
        :href="url"
        :download="`策略轴-${i + 1}.png`"
        >下载第 {{ i + 1 }} / {{ pages.length }} 页<img
          :src="url"
          alt="策略轴预览" /></a
    ></template>
  </div>
</template>
<script setup>
  import { ref, watch, onUnmounted } from "vue";
  import { encodeReport } from "../domain/reportCodec.js";
  import { renderReport } from "../infrastructure/reportImage.js";
  const props = defineProps({ report: { type: Object, required: true } });
  const pages = ref([]),
    busy = ref(false),
    status = ref(""),
    fallback = ref("");
  let generation = 0;
  function clear() {
    generation++;
    pages.value.forEach((url) => URL.revokeObjectURL(url));
    pages.value = [];
    status.value = "";
    fallback.value = "";
  }
  watch(() => props.report, clear);
  onUnmounted(clear);
  async function copy() {
    clear();
    const id = generation;
    let url;
    try {
      url = `${location.origin}${location.pathname}?replay=1#strategy1=${encodeReport(props.report)}`;
    } catch (error) {
      status.value = error.message;
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      if (id === generation)
        status.value =
          "已复制只读链接，包含操作备注。" +
          (url.length > 2000 ? "链接较长，请确认发送时未截断。" : "");
    } catch {
      if (id === generation) {
        fallback.value = url;
        status.value = "无法自动复制，请手动复制完整链接。";
      }
    }
  }
  async function images() {
    clear();
    busy.value = true;
    const id = generation;
    try {
      const blobs = await renderReport(props.report);
      if (id === generation) {
        pages.value = blobs.map((blob) => URL.createObjectURL(blob));
        status.value = "点击下载或长按图片保存。";
      }
    } catch {
      if (id === generation)
        status.value = "图片生成失败，请缩小统计范围后重试。";
    } finally {
      busy.value = false;
    }
  }
</script>
<style scoped>
  .share {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin: 10px 0;
    font-size: 0.85rem;
  }
  a,
  textarea,
  img {
    display: block;
    width: 100%;
    color: #91dfce;
  }
  img {
    margin-top: 6px;
  }
  p {
    margin: 0;
  }
</style>
