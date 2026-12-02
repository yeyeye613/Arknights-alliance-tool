<template>
  <section class="research">
    <header class="summary">
      <strong>规程 · 终极同盟 · 第 {{ round }} 回合</strong>
      <span>资金 {{ money }}</span><span>调度中心 {{ level }} 级</span>
      <button :disabled="level === 6 || money < cost" @click="upgrade">升级 · {{ cost }}</button>
      <button :disabled="round === 14" @click="nextRound">结束本回合</button>
    </header>
    <div class="controls">
      <label>额外收入 <input v-model.number="extraIncome" type="number" min="0" /></label>
      <button @click="addIncome">录入 +{{ extraIncome || 0 }}</button>
      <label>队友占池：<select v-model="teammateName"><option v-for="name in operatorNames" :key="name">{{ name }}</option></select></label>
      <input v-model.number="teammateAmount" type="number" min="0" :max="maxCopies" />
      <button @click="setTeammateCopies">录入</button>
      <span v-if="teammateName">剩余 {{ remainingCopies(operators, units, teammateCopies, teammateName) }}</span>
    </div>
    <div class="layout">
      <section class="shop">
        <div class="section-head"><h2>商店</h2><button @click="toggleFreeze">{{ frozen ? '取消冻结' : '冻结' }}</button><button :disabled="money < 1" @click="refresh">刷新 · 1</button></div>
        <div class="shop-cards"><button v-for="(name, index) in shop" :key="index" :disabled="!name || money < operatorPrice(operators, name)" @click="buy(index)"><img v-if="name" :src="avatar(name)" alt="" /> <span>{{ name || '空栏位' }}</span><small v-if="name">{{ operators[name].tier }}阶 · {{ operatorPrice(operators, name) }} 资金</small></button></div>
        <div v-if="rewards.length" class="reward"><strong>晋升奖励 · 免费选一</strong><div><button v-for="(name, index) in rewards[0]" :key="index" @click="takeReward(name)">{{ name }}</button></div></div>
        <details><summary>商店概率配置</summary><p>当前仅确认最高阶限制。以下权重可调整；各阶实际概率还需按规程数据核实。</p><label v-for="tier in level" :key="tier">{{ TIERS[tier - 1] }}阶 <input v-model.number="weights[tier - 1]" type="number" min="0" /></label></details>
      </section>
      <section class="board-area">
        <div class="section-head"><h2>最终站位</h2><select v-model="field"><option v-for="id in fields" :key="id" :value="id">战场 #{{ id }}</option></select></div>
        <div ref="mapElement" class="map" :style="{ backgroundImage: `url(${mapUrl})` }" @click="clickMap">
          <button v-for="unit in deployed" :key="unit.id" class="marker" :style="{ left: `${unit.x}%`, top: `${unit.y}%` }" @click.stop="removePlacement(unit)"><img :src="avatar(unit.name)" alt="" /><b>{{ arrows[unit.direction] }}</b></button>
          <div v-if="drag?.onMap" class="marker preview" :style="{ left: `${drag.x}%`, top: `${drag.y}%` }">{{ arrows[drag.direction] }}</div>
        </div>
        <p class="hint">把干员拖到目标位置，继续向朝向滑动并在地图上松手。也可先点选干员，再点地图放置；点地图上的头像可撤回站位。地图仅作最终站位草图。</p>
      </section>
    </div>
    <section class="bench"><div class="section-head"><h2>干员列表 · {{ units.length }}</h2><span>{{ selectedId ? '已选中干员，点击地图放置' : '' }}</span></div><div class="unit-row"><div v-for="unit in units" :key="unit.id" class="unit" :class="{ selected: selectedId === unit.id }" @pointerdown="startDrag($event, unit.id)" @click="selectUnit(unit.id)"><img :src="avatar(unit.name)" alt="" /><span>{{ unit.name }}{{ unit.copies === 3 ? ' · 精锐' : '' }}</span><small>{{ unit.x === undefined ? '整备区' : `已部署 ${arrows[unit.direction]}` }}</small><button @pointerdown.stop @click.stop="sell(unit.id)">出售 +1</button></div></div></section>
    <details class="history"><summary>策略轴 · {{ history.length }} 条操作</summary><ol><li v-for="(entry, index) in history" :key="index">第 {{ entry.round }} 回合 · {{ entry.action }}</li></ol></details>
    <p v-if="message" class="message">{{ message }}</p>
  </section>
</template>

<script setup>
import { computed, onUnmounted, ref, watch } from 'vue';
import { drawPromotionReward, drawShop, incomeForRound, operatorPrice, operatorTier, recruit, remainingCopies, SHOP_SLOTS, TIER_COPIES, TIERS, upgradeCost } from '@/features/research/domain/simulation.js';
import { getAvatarUrl } from '@/shared/lib/assets.js';

const props = defineProps({ operators: { type: Object, required: true } });
const fields = ['02', '03', '04', '05', '06', '09', '10'];
const arrows = ['↑', '→', '↓', '←'];
const round = ref(1), level = ref(1), roundsSinceUpgrade = ref(0), money = ref(incomeForRound(1));
const units = ref([]), shop = ref([]), rewards = ref([]), frozen = ref(false), nextId = ref(1);
const extraIncome = ref(0), teammateCopies = ref({}), teammateName = ref(''), teammateAmount = ref(0);
const weights = ref([1, 1, 1, 1, 1, 1]);
const selectedId = ref(null), field = ref('02'), message = ref('');
const history = ref([]);
const mapElement = ref(null);
const deployed = computed(() => units.value.filter((unit) => unit.x !== undefined));
const operatorNames = computed(() => Object.keys(props.operators));
teammateName.value = operatorNames.value[0];
const maxCopies = computed(() => TIER_COPIES[operatorTier(props.operators, teammateName.value) - 1]);
const cost = computed(() => level.value === 6 ? 0 : upgradeCost(level.value, roundsSinceUpgrade.value));
const mapUrl = computed(() => `${import.meta.env.BASE_URL}resource/battlefields/field-${field.value}.png`);
const avatar = getAvatarUrl;
function refill() { shop.value = drawShop(props.operators, units.value, teammateCopies.value, level.value, weights.value, SHOP_SLOTS[level.value - 1]); }
function record(action) { history.value.push({ round: round.value, action }); }
refill();
record(`自然收入 ${money.value}；商店：${shop.value.map((name) => name || '空').join('、')}`);
function toggleFreeze() { frozen.value = !frozen.value; record(frozen.value ? '冻结商店' : '取消冻结'); }
function addIncome() { if (extraIncome.value > 0) { money.value += extraIncome.value; record(`额外收入 +${extraIncome.value}`); message.value = `已录入第 ${round.value} 回合额外收入 ${extraIncome.value}`; } }
function setTeammateCopies() { const count = Math.max(0, Math.min(maxCopies.value, teammateAmount.value || 0)); teammateCopies.value = { ...teammateCopies.value, [teammateName.value]: count }; record(`队友占池 ${teammateName.value} ${count}`); }
function upgrade() { if (level.value === 6 || money.value < cost.value) return; record(`升至 ${level.value + 1} 级，花费 ${cost.value}`); money.value -= cost.value; level.value += 1; roundsSinceUpgrade.value = 0; while (shop.value.length < SHOP_SLOTS[level.value - 1]) shop.value.push(null); }
function refresh() { if (money.value < 1) return; money.value -= 1; refill(); record(`刷新商店：${shop.value.map((name) => name || '空').join('、')}`); }
function buy(index) { const name = shop.value[index]; if (!name || money.value < operatorPrice(props.operators, name)) return; money.value -= operatorPrice(props.operators, name); shop.value[index] = null; record(`招募 ${name}，花费 ${operatorPrice(props.operators, name)}`); obtain(name); }
function obtain(name) { const outcome = recruit(units.value, name, nextId.value++); units.value = outcome.units; if (outcome.promoted) { record(`${name} 晋升精锐`); const choices = drawPromotionReward(props.operators, units.value, teammateCopies.value, level.value); if (choices.length) rewards.value.push(choices); } }
function takeReward(name) { rewards.value.shift(); record(`免费选择 ${name}`); obtain(name); }
function sell(id) { const unit = units.value.find((item) => item.id === id); if (!unit) return; units.value = units.value.filter((item) => item.id !== id); money.value += 1; record(`出售 ${unit.name}${unit.copies === 3 ? '（精锐）' : ''}，收入 1`); if (selectedId.value === id) selectedId.value = null; }
function nextRound() { if (round.value >= 14) return; round.value += 1; roundsSinceUpgrade.value += 1; money.value = incomeForRound(round.value); extraIncome.value = 0; if (frozen.value) { const missing = shop.value.filter((name) => !name).length; const drawn = drawShop(props.operators, units.value, teammateCopies.value, level.value, weights.value, missing); shop.value = shop.value.map((name) => name || drawn.shift()); } else refill(); frozen.value = false; record(`自然收入 ${money.value}；商店：${shop.value.map((name) => name || '空').join('、')}`); message.value = `第 ${round.value} 回合，自然收入 ${money.value}`; }
function placeSelected(x, y, direction = 1) { const unit = units.value.find((item) => item.id === selectedId.value); if (!unit) return; unit.x = x; unit.y = y; unit.direction = direction; selectedId.value = null; }
function removePlacement(unit) { unit.x = undefined; unit.y = undefined; }
function mapPoint(event) { const rect = mapElement.value.getBoundingClientRect(); return { x: Math.max(0, Math.min(100, (event.clientX - rect.left) / rect.width * 100)), y: Math.max(0, Math.min(100, (event.clientY - rect.top) / rect.height * 100)) }; }
const drag = ref(null);
function selectUnit(id) { selectedId.value = id; }
function startDrag(event, id) { if (event.target.closest('button')) return; selectedId.value = id; drag.value = { id, onMap: false, x: 0, y: 0, originX: event.clientX, originY: event.clientY, direction: 1 }; window.addEventListener('pointermove', moveDrag); window.addEventListener('pointerup', endDrag, { once: true }); }
function moveDrag(event) { if (!drag.value) return; const onMap = mapElement.value.contains(document.elementFromPoint(event.clientX, event.clientY)); if (!onMap) return; const point = mapPoint(event); if (!drag.value.onMap) { drag.value.originX = event.clientX; drag.value.originY = event.clientY; drag.value.x = point.x; drag.value.y = point.y; drag.value.onMap = true; } const dx = event.clientX - drag.value.originX, dy = event.clientY - drag.value.originY; if (Math.abs(dx) + Math.abs(dy) > 12) drag.value.direction = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0); }
function endDrag(event) { window.removeEventListener('pointermove', moveDrag); if (drag.value?.onMap && mapElement.value.contains(document.elementFromPoint(event.clientX, event.clientY))) { selectedId.value = drag.value.id; placeSelected(drag.value.x, drag.value.y, drag.value.direction); } drag.value = null; }
function clickMap(event) { if (selectedId.value !== null) { const point = mapPoint(event); placeSelected(point.x, point.y); } }
watch(field, () => { for (const unit of units.value) removePlacement(unit); });
onUnmounted(() => { window.removeEventListener('pointermove', moveDrag); window.removeEventListener('pointerup', endDrag); });
</script>

<style scoped>
.research { color:#e8e8e8; overflow:auto; width:100%; display:grid; gap:14px; font-size:14px; }
button,select,input { background:#222d37; color:#fff; border:1px solid #536170; border-radius:5px; padding:7px; cursor:pointer; } button:disabled { opacity:.45; cursor:default; } input { width:65px; }
.summary,.controls,.section-head { display:flex; align-items:center; flex-wrap:wrap; gap:10px; } .summary { background:#1b2730; padding:12px; } .summary strong { font-size:18px; margin-right:auto; } .controls { background:#202020; padding:10px; }.controls label { display:flex; align-items:center; gap:6px; }
.layout { display:grid; grid-template-columns:minmax(290px,360px) minmax(0,1fr); gap:14px; }.shop,.board-area,.bench { background:#1d1d1d; padding:12px; border:1px solid #393939; }.section-head { justify-content:space-between; margin-bottom:10px; }.section-head h2 { font-size:16px; margin:0 auto 0 0; }
.shop-cards { display:grid; grid-template-columns:repeat(auto-fit,minmax(92px,1fr)); gap:7px; }.shop-cards button { min-height:125px; display:flex; flex-direction:column; align-items:center; gap:4px; }.shop-cards img,.unit img { width:54px; height:54px; object-fit:cover; }.shop-cards small,.unit small { color:#bbb; }.reward { margin-top:12px; color:#ffcf62; }.reward div { display:flex; gap:5px; margin-top:5px; } details { margin-top:12px; } details label { display:inline-flex; align-items:center; gap:4px; margin:4px; } details p,.hint { color:#aaa; font-size:12px; }
.map { position:relative; width:100%; aspect-ratio:910/512; background-size:100% 100%; background-color:#303030; cursor:crosshair; touch-action:none; }.marker { position:absolute; transform:translate(-50%,-50%); display:flex; align-items:center; gap:2px; padding:2px; background:#14232c; border:2px solid #ffdb72; border-radius:4px; }.marker img { width:36px; height:36px; }.marker b,.preview { color:#ffdb72; font-size:24px; }.preview { pointer-events:none; }
.unit-row { display:flex; gap:8px; overflow-x:auto; padding-bottom:6px; }.unit { min-width:106px; max-width:106px; display:flex; flex-direction:column; align-items:center; gap:3px; padding:6px; background:#28323b; touch-action:none; cursor:grab; }.unit.selected { outline:2px solid #f5c452; }.unit button { width:100%; font-size:11px; }.message { color:#f5c452; margin:0; }
.history { background:#1d1d1d; padding:12px; border:1px solid #393939; }.history ol { margin:10px 0 0; padding-left:26px; max-height:220px; overflow:auto; }.history li { padding:3px 0; }
@media(max-width:900px) { .layout { grid-template-columns:1fr; } }
</style>
