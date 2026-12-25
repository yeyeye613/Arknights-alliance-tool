<template>
  <ResearchPanel :key="session" :initial-archive="initial" @restart="restart" />
</template>

<script setup>
  import { ref } from "vue";
  import ResearchPanel from "@/features/research/components/ResearchPanel.vue";

  const session = ref(0);
  const initial = ref(null);
  function restart(item = null) {
    initial.value = item;
    session.value++;
  }
</script>
