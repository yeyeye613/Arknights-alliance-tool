<template>
  <div v-if="bans.length" class="ban-summary" aria-label="本局 Ban">
    <span v-for="name in bans" :key="name">
      <img v-if="view === 'icon'" :src="getIconUrl(name)" alt="" @error="handleImgError" />
      {{ name }}
    </span>
  </div>
  <p v-else>本局无 Ban</p>
</template>
<script setup>
  import { getIconUrl, handleImgError } from '@/shared/lib/assets.js';
  defineProps({ bans: Array, view: { type: String, default: 'icon' } });
</script>
<style scoped>
  .ban-summary { display:grid; grid-template-columns:repeat(5,minmax(0,1fr)); gap:6px; margin:14px 0; max-width:600px; }
  span { display:flex; flex-direction:column; align-items:center; gap:5px; padding:8px 0; background:#252525; border:1px solid #393939; border-radius:5px; font-size:12px; text-align:center; }
  img { width:30px; height:30px; }
</style>
