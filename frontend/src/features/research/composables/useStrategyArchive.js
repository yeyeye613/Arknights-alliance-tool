import { computed, ref } from "vue";
import { STORAGE_KEYS } from "@/infrastructure/storage/keys";
import { readJSON, writeJSON } from "@/infrastructure/storage/localStore";
import { summarizeTimeline } from "@/features/research/domain/strategyTimeline.js";

export function useStrategyArchive(versionId, history) {
  const key = `${STORAGE_KEYS.researchArchives}_${versionId}`;
  const stored = readJSON(key, []);
  const archives = ref(Array.isArray(stored) ? stored : []);
  const archiveIndex = ref(-1);
  const cutoff = ref(0);
  const archive = computed(() => archives.value[archiveIndex.value]);
  const entries = computed(() => archive.value?.entries ?? history.value);
  const lastRound = computed(() => entries.value.at(-1)?.round ?? 1);
  const timeline = computed(() => summarizeTimeline(entries.value, cutoff.value || lastRound.value));

  function saveArchive(context) {
    const snapshot = JSON.parse(JSON.stringify({ ...context, entries: history.value, savedAt: Date.now() }));
    const updated = [snapshot, ...archives.value];
    if (!writeJSON(key, updated)) return false;
    archives.value = updated;
    archiveIndex.value = 0;
    cutoff.value = 0;
    return true;
  }

  return { archives, archiveIndex, archive, cutoff, lastRound, timeline, saveArchive };
}
