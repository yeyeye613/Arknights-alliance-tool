<template>
  <section class="battlefield">
    <header class="board-heading">
      <h2>
        部署区 <small>{{ deployed.length }} 人 / {{ limit }}</small>
      </h2>
      <span class="board-field">常规战场 #{{ fieldId }}</span>
      <span class="legend">亮格可部署 · 暗格不可部署</span>
    </header>
    <div class="map-stage" :style="{ '--map-image': `url(${mapUrl})` }">
      <div class="map" role="group" aria-label="地图部署格">
        <div v-for="cell in cells" :key="cell.id" class="cell-wrapper">
          <button
            class="deployment-cell"
            :class="[
              `terrain-${cell.terrain === '#' ? 'void' : cell.terrain}`,
              {
                deployable: cell.deployable,
                occupied: occupants[cell.id],
                selected: occupants[cell.id]?.id === selectedId,
                target: drag?.cellId === cell.id,
                invalid: drag?.cellId === cell.id && !canPlace(cell, drag.id),
              },
            ]"
            @dragover.prevent @drop.prevent.stop="drop($event, occupants[cell.id], cell)"
            :title="unitInfo(occupants[cell.id])"
            :data-cell="cell.id"
            :aria-label="`${cell.x + 1}列${cell.y + 1}行 · ${cell.label}${occupants[cell.id] ? ` · ${occupants[cell.id].name}` : ''}`"
            :aria-pressed="
              !!occupants[cell.id] && occupants[cell.id].id === selectedId
            "
            @pointerdown="
              occupants[cell.id] && startDrag($event, occupants[cell.id].id)
            "
            @click="clickCell(cell)"
            @dragstart.prevent
          >
            <template v-if="occupants[cell.id]">
              <img
                :src="getAvatarUrl(occupants[cell.id].name)"
                alt=""
                draggable="false"
              />
              <span class="deployed-name">{{ occupants[cell.id].name }}</span>
              <b class="direction">{{
                arrows[occupants[cell.id].direction]
              }}</b>
              <i v-if="occupants[cell.id].copies === 3" class="elite">精锐</i>
              <span class="equipment-icons"
                ><img
                  v-for="name in occupants[cell.id].equipments"
                  :key="name"
                  :src="getEquipmentIconUrl(name)"
                  :alt="name"
                  :title="name"
              /></span>
            </template>
            <template v-else
              ><span class="terrain-label">{{
                cell.terrain === "." ? "" : cell.label
              }}</span
              ><small v-if="cell.deployable" class="coordinate"
                >{{ cell.x + 1 }},{{ cell.y + 1 }}</small
              ></template
            >
          </button>
          <button
            v-if="occupants[cell.id]"
            class="unit-sell"
            :aria-label="`出售 ${occupants[cell.id].name}，获得 ${occupants[cell.id].sellPrice || 1} 资金`"
            :title="`出售，获得 ${occupants[cell.id].sellPrice || 1} 资金`"
            @pointerdown.stop
            @click.stop="emit('sell', occupants[cell.id].id)"
          >
            ×
          </button>
        </div>
      </div>
    </div>
    <div class="placement-tools">
      <template v-if="selectedUnit">
        <strong>{{ selectedUnit.name }}</strong>
        <template v-if="selectedUnit.x !== undefined">
          <span>朝向</span
          ><button
            v-for="(arrow, index) in arrows"
            :key="arrow"
            :aria-label="`朝${directions[index]}`"
            :aria-pressed="selectedUnit.direction === index"
            @click="emit('face', selectedId, index)"
          >
            {{ arrow }}
          </button>
          <button @click="emit('withdraw', selectedId)">撤回整备区</button>
        </template>
        <span v-else>点击亮格部署</span>
        <button @click="emit('equipment', selectedId)">
          装备 {{ selectedUnit.equipments?.length || 0 }}/2
        </button>
        <button aria-label="取消选择" @click="selectedId = null">×</button>
      </template>
      <span v-else>拖动或点选部署 · 放置后选择朝向 · 已部署干员可再次拖动</span>
    </div>
    <section
      ref="benchElement"
      class="bench"
      :class="{ 'drop-bench': drag?.moved && drag.onBench }"
      @dragover.prevent @drop.prevent="drop($event)"
      aria-label="整备区"
    >
      <div class="bench-heading">
        <h2>
          整备区 <small>{{ bench.length }} 人 / 10</small>
        </h2>
        <span>拖回此处可撤下干员</span>
        <span class="sell-zone" :class="{active:drag?.onSell}">拖到此处出售</span>
      </div>
      <div class="unit-row">
        <div
          v-for="unit in bench"
          :key="unit.id"
          class="unit" :title="unitInfo(unit)"
          @dragover.prevent @drop.prevent.stop="drop($event, unit)"
          :class="{ selected: selectedId === unit.id }"
        >
          <button
            class="unit-select"
            :aria-label="`选择 ${unit.name}`"
            :aria-pressed="selectedId === unit.id"
            @pointerdown="startDrag($event, unit.id)"
            @click="selectUnit(unit.id)"
            @dragstart.prevent
          >
            <img
              :src="getAvatarUrl(unit.name)"
              alt=""
              draggable="false"
            /><span>{{ unit.name }}</span
            ><b v-if="unit.copies === 3">精锐</b>
            <span class="equipment-icons"
              ><img
                v-for="name in unit.equipments"
                :key="name"
                :src="getEquipmentIconUrl(name)"
                :alt="name"
                :title="name"
            /></span>
          </button>
          <button
            class="unit-sell"
            :aria-label="`出售 ${unit.name}，获得 ${unit.sellPrice || 1} 资金`"
            :title="`出售，获得 ${unit.sellPrice || 1} 资金`"
            @pointerdown.stop
            @click.stop="emit('sell', unit.id)"
          >
            ×
          </button>
        </div>
        <p v-if="!bench.length" class="empty-bench">
          {{
            units.length
              ? "干员已全部部署，可拖回这里整备"
              : "暂无干员 · 从下方商店购买"
          }}
        </p>
      </div>
    </section>
    <Teleport to="body">
      <div
        v-if="drag?.moved"
        class="research-drag-ghost"
        :style="{ left: `${drag.clientX}px`, top: `${drag.clientY}px` }"
      >
        <img :src="getAvatarUrl(dragUnit.name)" alt="" /><span>{{
          dragUnit.name
        }}</span>
      </div>
    </Teleport>
  </section>
</template>

<script setup>
  import { onMounted, computed, onUnmounted, ref, watch } from "vue";
  import {
    deploymentCells,
  } from "@/features/research/domain/battlefields.js";
  import { getAvatarUrl, getEquipmentIconUrl } from "@/shared/lib/assets.js";

  const props = defineProps({ operators: Object, limit: Number, units: { type: Array, required: true }, fieldId: { type: String, required: true } });
  const emit = defineEmits([
    "buy", "equip", "place",
    "withdraw",
    "face",
    "sell",
    "equipment",
    "notify",
  ]);
  const arrows = ["↑", "→", "↓", "←"],
    directions = ["上", "右", "下", "左"];
  const selectedId = ref(null),
    drag = ref(null),
    benchElement = ref(null);
  let suppressClickUntil = 0;
  const cells = computed(() => deploymentCells(props.fieldId));
  const mapUrl = computed(
    () =>
      `${import.meta.env.BASE_URL}resource/battlefields/field-${props.fieldId}.png`,
  );
  const deployed = computed(() =>
    props.units.filter((unit) => unit.x !== undefined),
  );
  const bench = computed(() =>
    props.units.filter((unit) => unit.x === undefined),
  );
  const occupants = computed(() =>
    Object.fromEntries(
      deployed.value.map((unit) => [`${unit.x},${unit.y}`, unit]),
    ),
  );
  const selectedUnit = computed(() =>
    props.units.find((unit) => unit.id === selectedId.value),
  );
  const dragUnit = computed(() =>
    props.units.find((unit) => unit.id === drag.value?.id),
  );
  function canPlace(cell, id) {
    return (
      cell.deployable &&
      (!occupants.value[cell.id] || occupants.value[cell.id].id === id || props.units.some(u => u.id === id && u.x !== undefined))
    );
  }
  function unitInfo(unit) {
    if (!unit) return '';
    const op = props.operators[unit.name];
    return [unit.name, ...(op.covenants || []), ...(op.traits || []).map(t => unit.copies === 3 && t.upgraded ? t.upgraded : t.description), ...(unit.equipments || [])].join(' · ');
  }
  function drop(event, unit, cell) {
    const shop = event.dataTransfer.getData('application/x-research-shop');
    const item = event.dataTransfer.getData('application/x-research-item');
    if (shop && Number.isInteger(+shop)) emit('buy', +shop, cell);
    else if (item && unit && Number.isInteger(+item)) emit('equip', unit.id, +item);
  }
  function selectUnit(id) {
    if (Date.now() >= suppressClickUntil) selectedId.value = id;
  }
  function place(id, cell) {
    if (!cell.deployable)
      return emit("notify", `${cell.label}不可部署，请选择亮起的格子`);
    if (!canPlace(cell, id)) return emit("notify", "该格已有干员，请选择空格");
    selectedId.value = id;
    emit("place", id, cell.x, cell.y);
  }
  function clickCell(cell) {
    if (Date.now() < suppressClickUntil) return;
    const occupant = occupants.value[cell.id];
    if (occupant) {
      selectedId.value = occupant.id;
      return;
    }
    if (selectedUnit.value) place(selectedId.value, cell);
    else
      emit(
        "notify",
        cell.deployable
          ? "先从整备区或地图上选择一名干员"
          : `${cell.label}不可部署`,
      );
  }
  function startDrag(event, id) {
    if (event.button !== 0 || drag.value) return;
    selectedId.value = id;
    drag.value = {
      id,
      pointerId: event.pointerId,
      originX: event.clientX,
      originY: event.clientY,
      clientX: event.clientX,
      clientY: event.clientY,
      moved: false,
      cellId: null,
      onBench: false,
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
    window.addEventListener("pointermove", moveDrag);
    window.addEventListener("pointerup", endDrag);
    window.addEventListener("pointercancel", cancelDrag);
    window.addEventListener("blur", cancelDrag);
    window.addEventListener("keydown", escapeDrag);
  }
  function moveDrag(event) {
    const current = drag.value;
    if (!current || event.pointerId !== current.pointerId) return;
    current.clientX = event.clientX;
    current.clientY = event.clientY;
    current.moved ||=
      Math.hypot(
        event.clientX - current.originX,
        event.clientY - current.originY,
      ) > 6;
    if (!current.moved) return;
    const target = document.elementFromPoint(event.clientX, event.clientY);
    current.cellId = target?.closest(".deployment-cell")?.dataset.cell || null;
    current.onSell = !!target?.closest(".sell-zone");
    current.onBench = benchElement.value.contains(target);
  }
  function cleanupDrag() {
    window.removeEventListener("pointermove", moveDrag);
    window.removeEventListener("pointerup", endDrag);
    window.removeEventListener("pointercancel", cancelDrag);
    window.removeEventListener("blur", cancelDrag);
    window.removeEventListener("keydown", escapeDrag);
    drag.value = null;
  }
  function endDrag(event) {
    if (event.pointerId !== drag.value?.pointerId) return;
    moveDrag(event);
    const current = drag.value;
    if (current.moved) {
      suppressClickUntil = Date.now() + 250;
      const cell = cells.value.find((item) => item.id === current.cellId);
      if (current.onSell) emit("sell", current.id);
      else if (cell) place(current.id, cell);
      else if (current.onBench && dragUnit.value.x !== undefined)
        emit("withdraw", current.id);
      else emit("notify", "已取消移动，干员保留原位");
    }
    cleanupDrag();
  }
  function cancelDrag() {
    if (drag.value?.moved) suppressClickUntil = Date.now() + 250;
    cleanupDrag();
  }
  function escapeDrag(event) {
    if (event.key === "Escape") {
      cancelDrag();
      emit("notify", "已取消移动，干员保留原位");
    }
  }
  watch(
    () => props.units.map((unit) => unit.id),
    (ids) => {
      if (!ids.includes(selectedId.value)) selectedId.value = null;
      if (drag.value && !ids.includes(drag.value.id)) cancelDrag();
    },
  );
  function deselect(event) {
    if (event.key === 'Escape') selectedId.value = null;
  }
  onMounted(() => window.addEventListener('keydown', deselect));
  onUnmounted(() => { cleanupDrag(); window.removeEventListener('keydown', deselect); });
</script>

<style scoped>
  .bench-heading > .sell-zone { color:#ffcda3; padding:5px 10px; border:1px dashed #bf895d; border-radius:5px; }
  .sell-zone.active { background:#8b452b; }
  .cell-wrapper {
    position: relative;
    min-width: 0;
    min-height: 0;
  }
  .cell-wrapper > .deployment-cell {
    width: 100%;
    height: 100%;
  }
  .equipment-icons,
  .unit-select .equipment-icons {
    position: absolute;
    bottom: 18px;
    left: 2px;
    right: auto;
    display: flex;
    gap: 2px;
    background: #182229dd;
  }
  .equipment-icons img,
  .unit-select .equipment-icons img,
  .deployment-cell .equipment-icons img {
    width: 18px;
    height: 18px;
    object-fit: contain;
  }
  .battlefield {
    display: flex;
    flex-direction: column;
    gap: 8px;
    flex: 1;
    min-height: 320px;
  }
  .board-heading,
  .bench-heading {
    display: flex;
    align-items: center;
    gap: 12px;
    flex: none;
  }
  h2 {
    margin: 0;
    font-size: 14px;
  }
  h2 small {
    color: #a7b5bd;
    font-weight: 400;
    margin-left: 5px;
  }
  .board-field {
    margin-left: auto;
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .legend,
  .bench-heading > span {
    color: #94a4b0;
    font-size: 11px;
  }
  .map-stage {
    flex: 1;
    min-height: 140px;
    display: flex;
    align-items: center;
    justify-content: center;
    border: 1px solid #39434b;
    border-radius: 8px;
    background:
      linear-gradient(#121c22d9, #121c22d9),
      var(--map-image) center/cover;
    padding: 12px;
    overflow: hidden;
  }
  .map {
    display: grid;
    grid-template-columns: repeat(9, minmax(0, 1fr));
    grid-template-rows: repeat(4, minmax(0, 1fr));
    gap: 5px;
    width: 100%;
    max-width: 850px;
    height: 100%;
    max-height: 380px;
  }
  .deployment-cell {
    position: relative;
    min-width: 0;
    min-height: 0;
    padding: 0;
    border: 1px solid #34424a;
    border-radius: 3px;
    background: #1e292eb3;
    color: #7a8b93;
    overflow: hidden;
  }
  .deployment-cell.deployable {
    background: #334850e8;
    border-color: #70858a;
    cursor: pointer;
  }
  .deployment-cell.deployable:hover {
    border-color: #8be5d9;
    background: #41616b;
  }
  .terrain-void {
    opacity: 0.25;
    border-color: transparent;
  }
  .terrain-b {
    box-shadow: inset 0 0 0 3px #68736b;
  }
  .terrain-h {
    background: #5b5850e8 !important;
    border-color: #c7b48d !important;
  }
  .terrain-g {
    background: #36584be8 !important;
  }
  .terrain-x {
    background: #6d4e32e8 !important;
  }
  .terrain-m {
    background: #41475ae8 !important;
  }
  .terrain-S {
    border-color: #a94c50;
    color: #e89292;
    background: #492c33ba;
  }
  .terrain-E {
    border-color: #4e9bc0;
    color: #a2dcf7;
    background: #274856ba;
  }
  .terrain-d {
    background: repeating-linear-gradient(
      135deg,
      #343c40,
      #343c40 6px,
      #20292e 6px,
      #20292e 12px
    );
  }
  .terrain-label {
    font-size: 11px;
  }
  .coordinate {
    position: absolute;
    bottom: 3px;
    right: 5px;
    font-size: 9px;
    opacity: 0.5;
  }
  .deployment-cell img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    pointer-events: none;
    background: #182229;
  }
  .occupied {
    cursor: grab;
    touch-action: none;
    user-select: none;
  }
  .deployed-name {
    position: absolute;
    bottom: 0;
    left: 0;
    right: 0;
    color: white;
    background: #0c1416d9;
    font-size: 11px;
    line-height: 18px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .direction {
    position: absolute;
    right: 17px;
    top: 0;
    color: #ffe188;
    font-size: 23px;
    line-height: 1;
    text-shadow: 0 1px 3px #000;
  }
  .elite {
    position: absolute;
    left: 2px;
    top: 2px;
    font-size: 10px;
    font-style: normal;
    color: #ffe188;
    background: #182229;
  }
  .deployment-cell.selected,
  .unit.selected {
    outline: 2px solid #ffcf00;
    outline-offset: -2px;
  }
  .deployment-cell.target {
    outline: 3px solid #ffcf00;
    outline-offset: -3px;
    background: #3b8a7b;
  }
  .deployment-cell.target.invalid {
    outline-color: #ed8585;
    background: #6b353e;
  }
  .placement-tools {
    min-height: 28px;
    flex: none;
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
    color: #9fb2bf;
    font-size: 12px;
  }
  .placement-tools strong {
    color: #edf3f6;
    margin-right: 4px;
  }
  .placement-tools button {
    padding: 4px 8px;
  }
  .placement-tools button[aria-pressed="true"] {
    background: #355c57;
    border-color: #ffcf00;
    color: #a7ffee;
  }
  .bench {
    flex: none;
    display: flex;
    gap: 10px;
    padding: 6px 8px;
    border: 1px solid #383838;
    background: #1c1c1c;
    border-radius: 6px;
  }
  .bench.drop-bench {
    border-color: #ffcf00;
    background: #223d39;
  }
  .bench-heading {
    width: 112px;
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
    gap: 4px;
  }
  .unit-row {
    display: flex;
    flex: 1;
    min-width: 0;
    gap: 8px;
    overflow-x: auto;
    height: 74px;
    padding: 6px 4px;
    scrollbar-width: thin;
  }
  .unit {
    position: relative;
    flex: 0 0 72px;
    display: flex;
    flex-direction: column;
    border: 1px solid #46535a;
    border-radius: 4px;
    overflow: visible;
  }
  .unit-select {
    position: relative;
    min-height: 56px;
    padding: 0;
    background: #292929;
    border: 0;
    cursor: grab;
    touch-action: none;
    user-select: none;
    border-radius: 0;
  }
  .unit-select img {
    display: block;
    width: 100%;
    height: 54px;
    object-fit: contain;
    pointer-events: none;
  }
  .unit-select span {
    position: absolute;
    bottom: 0;
    left: 0;
    right: 0;
    font-size: 11px;
    background: #111c23df;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .unit-select b {
    position: absolute;
    top: 0;
    right: 0;
    font-size: 10px;
    background: #29251b;
    color: #ffe188;
  }
  .unit-sell {
    position: absolute;
    top: -5px;
    right: -5px;
    z-index: 2;
    width: 20px;
    height: 20px;
    padding: 0;
    font-size: 15px;
    line-height: 20px;
    border: 0;
    border-radius: 50%;
    background: #d74b50;
    color: white;
  }
  .empty-bench {
    margin: auto;
    color: #7d909e;
    font-size: 12px;
  }
  button,
  select {
    font: inherit;
    color: #e5eef4;
    border: 1px solid #444;
    background: #292929;
    border-radius: 4px;
    padding: 5px 8px;
    cursor: pointer;
  }
  button:focus-visible,
  select:focus-visible {
    outline: 2px solid #a1f2df;
    outline-offset: 2px;
  }
  .research-drag-ghost {
    position: fixed;
    z-index: 1000;
    transform: translate(-50%, -50%);
    width: 64px;
    height: 76px;
    pointer-events: none;
    border: 2px solid #8ce9d5;
    background: #182a32e6;
    box-shadow: 0 8px 25px #0009;
    border-radius: 5px;
    overflow: hidden;
  }
  .research-drag-ghost img {
    width: 100%;
    height: 58px;
    object-fit: contain;
  }
  .research-drag-ghost span {
    display: block;
    color: white;
    text-align: center;
    font-size: 10px;
  }
  @media (max-width: 700px) {
    .legend {
      display: none;
    }
    .map-stage {
      min-height: 220px;
      padding: 6px;
    }
    .map {
      gap: 3px;
    }
    .terrain-label {
      font-size: 9px;
    }
    .placement-tools {
      min-height: 40px;
    }
    .deployed-name {
      font-size: 9px;
    }
  }
  @media (min-width: 1025px) and (max-height: 800px) {
    .map-stage { min-height:128px; padding:6px; }
    .battlefield { min-height: 265px;
      gap: 6px;
    }
    .unit-row {
      height: 56px;
    }
    .unit-select {
      min-height: 38px;
    }
    .unit-select img {
      height: 36px;
    }
    .unit-select span {
      font-size: 10px;
      line-height: 13px;
    }
    .bench-heading {
      width: 112px;
    }
    .bench-heading > span:not(.sell-zone) { display:none; }
    .bench-heading > span {
      font-size: 10px;
    }
  }
</style>
