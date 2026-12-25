<template>
  <div class="share">
    <button type="button" @click="copy">复制复盘链接</button>
    <button type="button" :disabled="busy" @click="images(false)">
      {{ busy ? "生成中…" : "生成长图" }}
    </button>
    <button type="button" :disabled="busy" @click="images(true)">
      生成 PDF
    </button>
    <p role="status" v-if="status">{{ status }}</p>
    <textarea
      v-if="fallback"
      readonly
      aria-label="复盘链接"
      :value="fallback"
      @focus="$event.target.select()"
    />
    <template v-if="url">
      <a :href="url" :download="`策略轴.${extension}`"
        >下载完整{{ extension === "png" ? "长图" : "PDF"
        }}<img v-if="extension === 'png'" :src="url" alt="策略轴长图预览"
      /></a>
      <button type="button" @click="clear">收起</button>
    </template>
  </div>
</template>
<script setup>
  import { ref, watch, onUnmounted } from "vue";
  import { encodeReport } from "../domain/reportCodec.js";
  import { renderReport } from "../infrastructure/reportImage.js";
  const props = defineProps({ report: { type: Object, required: true } });
  const url = ref(""),
    extension = ref(""),
    busy = ref(false),
    status = ref(""),
    fallback = ref("");
  let generation = 0;
  function clear() {
    generation++;
    if (url.value) URL.revokeObjectURL(url.value);
    url.value = "";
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
      url = `${location.origin}${location.pathname}?r#s=${encodeReport(props.report)}`;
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
  async function images(asPdf) {
    clear();
    busy.value = true;
    const id = generation;
    try {
      const blob = await renderReport(props.report, asPdf);
      if (id === generation) {
        url.value = URL.createObjectURL(blob);
        extension.value = blob.type === "image/png" ? "png" : "pdf";
        status.value =
          extension.value === "png"
            ? "点击下载或长按图片保存。"
            : asPdf
              ? "全部回合已合并为一个 PDF。"
              : "长图超出画布容量，已合并为一个 PDF。";
      }
    } catch {
      if (id === generation)
        status.value = "导出失败，请检查网络和浏览器可用内存。";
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
