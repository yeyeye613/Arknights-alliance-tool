<template>
  <fieldset v-for="(group, i) in groups" :key="i" class="ban-group">
    <legend>{{ i ? '附加盟约' : '阵营' }} · {{ counts[i] }}{{ limit ? ` / ${limit}` : '' }}</legend>
    <label v-for="name in group" :key="name" :class="{ selected: model.includes(name), danger: limit }">
      <input type="checkbox" v-model="model" :value="name" :disabled="!!limit && counts[i] >= limit && !model.includes(name)" />
      <img v-if="view === 'icon'" :src="getIconUrl(name)" alt="" @error="handleImgError" />
      {{ name }}
    </label>
  </fieldset>
</template>
<script setup>
  import { computed } from 'vue';
  import { getIconUrl, handleImgError } from '@/shared/lib/assets.js';
  const model = defineModel({ type: Array, required: true });
  const props = defineProps({ groups: Array, view: String, limit: Number });
  const counts = computed(() => props.groups.map(group => group.filter(name => model.value.includes(name)).length));
</script>
<style scoped>
  .ban-group { margin:12px 0; padding:0; border:0; min-width:0; display:flex; flex-wrap:wrap; gap:6px; }
  legend { margin-bottom:7px; color:#aaa; font-size:12px; }
  label { position:relative; display:inline-flex; gap:5px; align-items:center; padding:5px 5px; border-radius:5px; background:#232323; border:1px solid #414141; cursor:pointer; }
  img { width:23px; height:23px; }
  input { position:absolute; width:1px; height:1px; opacity:0; }
  label:focus-within, label:hover { border-color:#ffcf00; }
  label:has(:disabled) { opacity:.45; cursor:not-allowed; }
  .selected { background:#403615; color:#ffdb54; border-color:#ffcf00; }
  .selected.danger { background:#482629; color:#ff9999; border-color:#ef6767; }
</style>
