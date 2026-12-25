<template>
  <canvas ref="canvas" role="img" :aria-label="description" />
</template>
<script setup>
  import { ref, computed, watchPostEffect } from "vue";
  import { drawBoard } from "../infrastructure/drawBoard.js";
  const props = defineProps({ board: { type: Object, required: true } });
  const canvas = ref(null);
  const description = computed(
    () =>
      `战场 #${props.board.field} ` +
      props.board.units
        .map(
          ([name, p]) =>
            `${name} 第${(Math.floor(p / 4) % 9) + 1}列第${Math.floor(p / 36) + 1}行 朝${"上右下左"[p % 4]}`,
        )
        .join("、"),
  );
  watchPostEffect((invalidate) => {
    const target = canvas.value;
    const board = props.board;
    if (!target || !window.CanvasRenderingContext2D) return;
    let valid = true;
    invalidate(() => {
      valid = false;
    });
    const buffer = document.createElement("canvas");
    drawBoard(buffer, board).then(() => {
      if (valid) {
        target.width = buffer.width;
        target.height = buffer.height;
        target.getContext("2d").drawImage(buffer, 0, 0);
      }
    });
  });
</script>
<style scoped>
  canvas {
    display: block;
    width: 100%;
    aspect-ratio: 9/4;
    margin: 10px 0;
    border-radius: 6px;
  }
</style>
