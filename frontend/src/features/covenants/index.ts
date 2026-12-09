/**
 * covenants 的公开出口
 */
export { default as CovenantsPanel } from "./components/CovenantsPanel.vue";
export { default as CovenantTooltip } from "./components/CovenantTooltip.vue";
export { useCovenantStats } from "./composables/useCovenantStats.js";
export { computeCovenantStats } from "./domain/covenantStats";
export { STRATEGY_EFFECTS, resolveCovenantEffects } from "./domain/strategyEffects.js";
export {
  hideCovenantTooltip,
  isCoarsePointer,
  moveCovenantTooltip,
  showCovenantTooltip,
} from "./composables/useCovenantTooltip.js";

export { effectOperatorThreshold } from "./domain/covenantStats";
