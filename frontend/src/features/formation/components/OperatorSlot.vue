<template>
  <OperatorCard
    :op="op"
    :missing="missing"
    :drop-ready="dropReady"
    :drag-over="dragOver"
    pick-on="image"
    @pick="emit('pick')"
    @mouseenter="emit('hover', $event)"
    @mousemove="emit('move', $event)"
    @mouseleave="emit('leave')"
    @dragenter.prevent="emit('dragover', $event)"
    @dragover.prevent="emit('dragover', $event)"
    @dragleave="emit('dragleave', $event)"
    @drop.prevent="emit('drop', $event)"
  >
    <button
      type="button"
      class="remove-btn"
      :aria-label="'移除' + op.name"
      @click.stop="emit('remove')"
    >
      ×
    </button>

    <template #equipment>
      <div v-if="showSlots" class="equip-badges">
        <button
          v-for="slot in 2"
          :key="slot"
          class="equip-slot"
          :class="{ 'equip-badge': equippedNames[slot - 1] }"
          :title="equippedNames[slot - 1] || '空装备槽'"
          :aria-label="op.name + ' 装备槽 ' + slot"
          @click.stop="emit('slot', slot - 1)"
        >
          <img
            v-if="equippedNames[slot - 1]"
            :src="getEquipmentIconUrl(equippedNames[slot - 1])"
            :alt="equippedNames[slot - 1]"
            @error="handleImgError"
          />
          <span v-else class="empty-slot-mark">＋</span>
        </button>
      </div>
    </template>
  </OperatorCard>
</template>

<script setup>
  import { computed } from "vue";

  import { OperatorCard } from "@/features/roster";
  import { getOperatorEquipmentNames } from "@/features/equipment";
  import { getEquipmentIconUrl, handleImgError } from "@/shared/lib/assets.js";

  /**
   * 编队槽位：提供移除、装备槽与拖放操作。
   *
   * 拖拽与悬停一律以事件上抛，载荷解析与装配规则仍在 TeamPanel / domain；
   * 本组件不认识 equipToOperator，也不认识 props.team。
   */
  const props = defineProps({
    op: { type: Object, required: true },
    /** 不在当前版本干员池中 */
    missing: Boolean,
    showSlots: Boolean,
    /** 临时装备池有货，头像显示可放置提示 */
    dropReady: Boolean,
    /** 装备正拖到本槽位上 */
    dragOver: Boolean,
  });

  const emit = defineEmits([
    "pick",
    "remove",
    "slot",
    "hover",
    "move",
    "leave",
    "dragover",
    "dragleave",
    "drop",
  ]);

  /** 已装备的装备名（最多两个，空槽不占位） */
  const equippedNames = computed(() => getOperatorEquipmentNames(props.op));
</script>

<style scoped>
  .remove-btn {
    position: absolute;
    top: -6px;
    right: -6px;
    background: #ff4d4f;
    border: none;
    color: #fff;
    border-radius: 50%;
    width: 26px;
    height: 26px;
    cursor: pointer;
    font-weight: bold;
  }

  .equip-badges {
    display: flex;
    justify-content: center;
    margin-top: 4px;
    gap: 2px;
    pointer-events: none;
  }

  .equip-slot {
    position: relative;
    width: 26px;
    height: 26px;
    padding: 1px;
    box-sizing: border-box;
    background: rgba(10, 10, 10, 0.85);
    border: 1px solid #4c6b3f;
    border-radius: 4px;
    cursor: pointer;
    pointer-events: auto;
    transition:
      border-color 0.15s,
      transform 0.15s;
  }

  .empty-slot-mark { opacity: 0.35; }

  .equip-slot img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    display: block;
    border-radius: 2px;
    background: #111;
  }

  .equip-slot {
    color: white;
  }
  @media (max-width: 768px) {
    .equip-slot {
      width: 28px;
      height: 28px;
    }

    .equip-badges {
      gap: 3px;
    }

    .remove-btn {
      width: 28px;
      height: 28px;
      top: -8px;
      right: -8px;
      font-size: 14px;
      line-height: 1;
    }
  }
</style>
