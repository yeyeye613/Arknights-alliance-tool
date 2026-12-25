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

  function persist(updated) {
    if (!writeJSON(key, updated)) return false;
    archives.value = updated;
    return true;
  }

  function openArchive(index) {
    archiveIndex.value = index;
    cutoff.value = 0;
  }

  function saveArchive(snapshot) {
    if (!persist([{ ...JSON.parse(snapshot), savedAt: Date.now() }, ...archives.value])) return false;
    if (archiveIndex.value >= 0) archiveIndex.value++;
    return true;
  }

  function renameArchive(index, name) {
    return persist(archives.value.map((item, i) => i === index ? { ...item, name } : item));
  }

  function deleteArchive(index) {
    if (!persist(archives.value.filter((_, i) => i !== index))) return false;
    if (archiveIndex.value === index) openArchive(-1);
    else if (archiveIndex.value > index) archiveIndex.value--;
    return true;
  }

  return { archives, archiveIndex, archive, cutoff, lastRound, timeline, openArchive, saveArchive, renameArchive, deleteArchive };
}
