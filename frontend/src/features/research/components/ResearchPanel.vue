<template>
  <section class="research">
    <div class="play-area">
      <header class="summary">
        <div class="round">
          <small>终极同盟</small
          ><strong>第 {{ round }} <span>/ 14 回合</span></strong>
        </div>
        <div class="funds">
          <small>可用资金</small><strong :key="money">{{ money }}</strong>
        </div>
        <label class="miracle"
          >奇迹层数
          <input
            v-model.number="miracle"
            aria-label="奇迹层数"
            type="number"
            min="0"
            step="1"
          /><span :class="{ active: miracleActive }">{{
            miracleActive ? "本阶保底已启用" : "100 层解锁保底"
          }}</span></label
        >
        <button
          class="next-round"
          :disabled="round === 14"
          :title="
            round === 14 ? '已到最终回合' : '进入下回合，资金重置为自然收入'
          "
          @click="nextRound"
        >
          {{ round === 14 ? "已到最终回合" : "结束本回合 →" }}
        </button>
      </header>
      <BattlefieldBoard
        :units="units"
        @place="place"
        @withdraw="withdraw"
        @face="face"
        @sell="sell"
        @change-field="changeField"
        @notify="notify"
      />
      <section class="shop" :class="{ frozen }">
        <div class="section-head">
          <h2>
            调度中心 <span>{{ level }} 级</span>
          </h2>
          <span class="shop-state">{{
            frozen ? "❄ 已冻结 · 下回合保留" : "每回合自动刷新"
          }}</span>
          <button
            class="equipment-bag-button"
            @click="equipmentDialog.showModal()"
          >
            装备包 {{ equipmentBag.length }}
          </button>
          <button
            class="freeze-button"
            :aria-pressed="frozen"
            @click="toggleFreeze"
          >
            {{ frozen ? "❄ 解除冻结" : "❄ 冻结" }}
          </button>
          <button
            class="refresh-button"
            :disabled="money < 1"
            :title="money < 1 ? '资金不足，刷新需要 1 资金' : '刷新当前商店'"
            @click="refresh"
          >
            刷新 <b>1</b>
          </button>
        </div>
        <div class="shop-bottom">
          <button
            class="upgrade-button"
            :disabled="level === 6 || money < cost"
            :title="
              level === 6
                ? '已达到最高等级'
                : `升级需要 ${cost} 资金，每回合降低 1`
            "
            @click="upgrade"
          >
            <small>商店等级</small><strong>{{ TIERS[level - 1] }}</strong
            ><span>{{ level === 6 ? "已满级" : `升级 · ${cost}` }}</span
            ><small v-if="level < 6 && money < cost"
              >还差 {{ cost - money }}</small
            >
          </button>
          <div class="shop-cards" :style="{ '--slots': shop.length + 1 }">
            <button
              class="shop-card equipment-card"
              :class="{ empty: !shopEquipment }"
              :disabled="
                !shopEquipment || money < equipments[shopEquipment].price
              "
              :title="
                shopEquipment
                  ? equipments[shopEquipment].base
                  : '刷新后补充装备'
              "
              :aria-label="
                shopEquipment
                  ? `购买装备 ${shopEquipment}，${equipments[shopEquipment].price} 资金`
                  : '装备空栏位'
              "
              @click="buyEquipment"
            >
              <template v-if="shopEquipment">
                <img
                  :src="getEquipmentIconUrl(shopEquipment)"
                  alt=""
                  draggable="false"
                />
                <span class="tier">{{
                  TIERS[equipments[shopEquipment].tier - 1]
                }}</span><b class="price">{{
                  equipments[shopEquipment].price
                }}</b>
                <div class="card-caption">
                  <strong>{{ shopEquipment }}</strong
                  ><small>装备 · 独立栏位</small
                  ><span v-if="money < equipments[shopEquipment].price"
                    >还差
                    {{ equipments[shopEquipment].price - money }} 资金</span
                  >
                </div>
              </template>
              <span v-else class="empty-slot"
                >—<small>装备 · 待刷新补位</small></span
              >
            </button>
            <button
              v-for="(name, index) in shop"
              :key="index"
              class="shop-card operator-card"
              :class="{
                empty: !name,
                guaranteed: miracleActive && index === shop.length - 1,
              }"
              :disabled="!name || money < operatorPrice(operators, name)"
              :aria-label="
                name
                  ? `购买 ${name}，${operatorPrice(operators, name)} 资金`
                  : '空栏位'
              "
              @click="buy(index)"
            >
              <template v-if="name">
                <img :src="getAvatarUrl(name)" alt="" draggable="false" />
                <span class="tier">{{ operators[name].tier }}</span><b
                  class="price"
                  >{{ operatorPrice(operators, name) }}</b
                >
                <div class="card-caption">
                  <strong>{{ name }}</strong><small>{{
                    operators[name].covenants?.join(" · ")
                  }}</small
                  ><span v-if="money < operatorPrice(operators, name)"
                    >还差
                    {{ operatorPrice(operators, name) - money }} 资金</span
                  >
                </div>
              </template>
              <span v-else class="empty-slot"
                >—<small>{{
                  miracleActive && index === shop.length - 1
                    ? "待刷新 / 本阶池已空"
                    : "待刷新补位"
                }}</small></span
              >
              <em
                v-if="miracleActive && index === shop.length - 1"
                class="guarantee-label"
                >本阶保底 · 刷新生效</em
              >
            </button>
          </div>
        </div>
      </section>
      <div class="feedback" role="status" aria-live="polite" aria-atomic="true">
        <span :key="feedbackId">{{ message }}</span>
      </div>
    </div>
    <aside class="research-sidebar">
      <div class="sidebar-heading">
        <strong>研究工具</strong><small>独立于主操作区</small>
      </div>
      <div class="sidebar-tabs" role="tablist" aria-label="研究工具">
        <button
          v-for="tab in sidebarTabs"
          :id="`research-tab-${tab.id}`"
          :key="tab.id"
          role="tab"
          :aria-selected="sidebarTab === tab.id"
          :aria-controls="`research-pane-${tab.id}`"
          @click="sidebarTab = tab.id"
        >
          {{ tab.label
          }}<small v-if="tab.id === 'history'">{{ history.length }}</small>
        </button>
      </div>
      <div
        :id="`research-pane-${sidebarTab}`"
        class="sidebar-content"
        role="tabpanel"
        :aria-labelledby="`research-tab-${sidebarTab}`"
      >
        <template v-if="sidebarTab === 'history'">
          <form class="income-form" @submit.prevent="addIncome">
            <label for="extra-income">额外收入</label>
            <div>
              <input
                id="extra-income"
                v-model.number="extraIncome"
                type="number"
                min="1"
                step="1"
                placeholder="输入资金"
              /><button type="submit">录入</button>
            </div>
          </form>
          <p class="side-note">
            自然收入在下回合重置；特质等额外收入在此手动录入。
          </p>
          <ol class="history">
            <li
              v-for="(entry, index) in [...history].reverse()"
              :key="history.length - index"
            >
              <small>第 {{ entry.round }} 回合</small>
              <p>{{ entry.action }}</p>
            </li>
          </ol>
        </template>
        <template v-else-if="sidebarTab === 'teammates'">
          <h3>队友卡牌占池</h3>
          <p class="side-note">
            填写队友合计持有的副本数，精锐按 3 张计入。后续刷新会扣除这些卡牌。
          </p>
          <form class="teammate-form" @submit.prevent="setTeammateCopies">
            <label
              >干员<select v-model="teammateName">
                <option v-for="name in operatorNames" :key="name">
                  {{ name }}
                </option>
              </select></label
            >
            <label
              >持有副本<input
                v-model.number="teammateAmount"
                type="number"
                min="0"
                :max="maxCopies"
                step="1"
            /></label>
            <button type="submit">更新占池</button>
          </form>
          <p class="pool-count">
            公共池余量
            <strong>{{
              remainingCopies(operators, units, teammateCopies, teammateName) -
              shop.filter((name) => name === teammateName).length
            }}</strong>
          </p>
          <ul class="teammate-list">
            <li v-for="[name, count] in teammateEntries" :key="name">
              <img :src="getAvatarUrl(name)" alt="" /><span>{{ name }}</span
              ><b>×{{ count }}</b
              ><button
                :aria-label="`编辑 ${name} 占池`"
                @click="teammateName = name"
              >
                编辑
              </button>
            </li>
          </ul>
          <p v-if="!teammateEntries.length" class="side-note">
            尚未录入队友卡牌。
          </p>
        </template>
        <template v-else>
          <h3>刷新概率参考</h3>
          <p class="side-note">
            简化模型：从阶数 ≤
            商店等级且有余量的干员中等概率抽取，每张卡扣减余量。这里显示普通栏首抽概率，未计奇迹保底预留。
          </p>
          <label class="target-select"
            >目标干员<select v-model="targetName">
              <option v-for="name in operatorNames" :key="name">
                {{ name }}
              </option>
            </select></label
          >
          <div class="probability">
            <strong>{{ targetChance }}</strong><span>普通栏首抽命中</span>
          </div>
          <p class="side-note">
            当前可抽
            {{ candidates.length }}
            种干员。队友占池使某名干员耗尽时，会将其移出候选池。
          </p>
          <div class="miracle-note">
            <strong>奇迹 100 层</strong>
            <p>
              在主操作区填写层数。达到 100
              层后，刷新时最右栏固定抽当前商店阶数；本阶池耗尽则留空。冻结保留原卡，空位再补。
            </p>
          </div>
          <p class="side-note">
            地图为常规格位示意，暂不校验干员的地面 / 高台职业限制，不模拟战斗。
          </p>
        </template>
      </div>
    </aside>
    <dialog
      ref="equipmentDialog"
      class="equipment-dialog"
      aria-labelledby="equipment-title"
    >
      <header>
        <h2 id="equipment-title">装备包 · {{ equipmentBag.length }} 件</h2>
        <button aria-label="关闭装备包" @click="equipmentDialog.close()">
          ×
        </button>
      </header>
      <p class="side-note">记录本局购买的装备，装备效果暂不自动结算。</p>
      <p v-if="!equipmentBag.length" class="side-note">
        暂无装备，从商店最左侧装备栏购买。
      </p>
      <ul class="equipment-inventory">
        <li v-for="[name, count] in equipmentEntries" :key="name">
          <img :src="getEquipmentIconUrl(name)" alt="" />
          <div>
            <strong>{{ name }} ×{{ count }}</strong
            ><small>{{ TIERS[equipments[name].tier - 1] }} 阶</small>
            <p>{{ equipments[name].base }}</p>
          </div>
        </li>
      </ul>
    </dialog>
    <dialog
      ref="rewardDialog"
      class="reward-dialog"
      aria-labelledby="reward-title"
      @cancel.prevent
    >
      <section v-if="rewards.length" class="reward">
        <small>晋升奖励 · 还有 {{ rewards.length }} 次选择</small>
        <h2 id="reward-title">免费选择一名干员</h2>
        <div>
          <button
            v-for="name in rewards[0]"
            :key="name"
            @click="takeReward(name)"
          >
            <img :src="getAvatarUrl(name)" alt="" /><strong>{{ name }}</strong
            ><small>{{ operators[name].tier }} 阶 · 免费领取</small>
          </button>
        </div>
      </section>
    </dialog>
  </section>
</template>

<script setup>
  import { computed, ref, toRef, watch } from "vue";
  import BattlefieldBoard from "@/features/research/components/BattlefieldBoard.vue";
  import { useSimulation } from "@/features/research/composables/useSimulation.js";
  import {
    operatorPrice,
    remainingCopies,
    shopCandidates,
    TIERS,
  } from "@/features/research/domain/simulation.js";
  import { getAvatarUrl, getEquipmentIconUrl } from "@/shared/lib/assets.js";

  const props = defineProps({
    operators: { type: Object, required: true },
    equipments: { type: Object, required: true },
  });
  const {
    round,
    level,
    money,
    units,
    shop,
    shopEquipment,
    equipmentBag,
    rewards,
    frozen,
    miracle,
    miracleActive,
    extraIncome,
    teammateCopies,
    teammateName,
    teammateAmount,
    maxCopies,
    history,
    message,
    feedbackId,
    cost,
    notify,
    record,
    toggleFreeze,
    addIncome,
    setTeammateCopies,
    upgrade,
    refresh,
    buy,
    buyEquipment,
    takeReward,
    sell,
    nextRound,
  } = useSimulation(toRef(props, "operators"), toRef(props, "equipments"));
  const equipmentDialog = ref(null);
  const equipmentEntries = computed(() =>
    Object.entries(
      equipmentBag.value.reduce((counts, name) => {
        counts[name] = (counts[name] || 0) + 1;
        return counts;
      }, {}),
    ),
  );
  const rewardDialog = ref(null);
  watch(
    () => rewards.value.length,
    (count) => {
      if (count && !rewardDialog.value.open) rewardDialog.value.showModal();
      else if (!count) rewardDialog.value.close();
    },
    { flush: "post" },
  );
  const sidebarTabs = [
    { id: "history", label: "策略轴" },
    { id: "teammates", label: "队友卡牌" },
    { id: "probability", label: "概率参考" },
  ];
  const sidebarTab = ref("history");
  const operatorNames = computed(() => Object.keys(props.operators));
  const teammateEntries = computed(() =>
    Object.entries(teammateCopies.value).filter(([, count]) => count > 0),
  );
  const targetName = ref(operatorNames.value[0]);
  const candidates = computed(() =>
    shopCandidates(
      props.operators,
      units.value,
      teammateCopies.value,
      level.value,
    ),
  );
  const targetChance = computed(
    () =>
      `${candidates.value.includes(targetName.value) ? (100 / candidates.value.length).toFixed(1) : "0"}%`,
  );
  function place(id, x, y) {
    const unit = units.value.find((item) => item.id === id);
    unit.x = x;
    unit.y = y;
    unit.direction ??= 1;
    record(`${unit.name} 已部署至 ${x + 1}列${y + 1}行 · 可在地图下方调整朝向`);
  }
  function withdraw(id) {
    const unit = units.value.find((item) => item.id === id);
    delete unit.x;
    delete unit.y;
    record(`${unit.name} 已撤回整备区`);
  }
  function face(id, direction) {
    const unit = units.value.find((item) => item.id === id);
    unit.direction = direction;
    record(`${unit.name} 朝向已设为${["上", "右", "下", "左"][direction]}`);
  }
  function changeField(id) {
    for (const unit of units.value) {
      delete unit.x;
      delete unit.y;
    }
    record(`已切换战场 #${id} · 干员已返回整备区`);
  }
</script>

<style scoped>
  .equipment-card {
    border-color: #817858;
  }
  .equipment-dialog {
    width: min(480px, 94vw);
    padding: 18px;
    color: #e4edf3;
    background: #1b2730;
    border: 1px solid #817858;
    border-radius: 8px;
    max-height: 80vh;
  }
  .equipment-dialog::backdrop {
    background: #0c141bd9;
  }
  .equipment-dialog header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }
  .equipment-inventory {
    list-style: none;
    padding: 0;
    margin: 0;
  }
  .equipment-inventory li {
    display: flex;
    gap: 12px;
    padding: 10px 0;
    border-top: 1px solid #394b55;
  }
  .equipment-inventory img {
    width: 48px;
    height: 48px;
    object-fit: contain;
  }
  .equipment-inventory small {
    margin-left: 8px;
    color: #e4cf98;
  }
  .equipment-inventory p {
    margin-top: 6px;
    font-size: 12px;
    line-height: 1.6;
    color: #a6b5bf;
  }
  .research {
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(270px, 30%);
    gap: 14px;
    flex: 1;
    min-height: 0;
    width: 100%;
    color: #e4edf3;
    font-size: 13px;
    line-height: 1.4;
    text-align: left;
  }
  .play-area {
    min-width: 0;
    min-height: 550px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  button,
  input,
  select {
    font: inherit;
    color: inherit;
    background: #26333d;
    border: 1px solid #495963;
    border-radius: 5px;
    padding: 7px 10px;
  }
  button {
    cursor: pointer;
    transition:
      background 0.15s,
      border-color 0.15s;
  }
  button:hover:enabled {
    border-color: #86d6c7;
    background: #324a50;
  }
  button:active:enabled {
    transform: translateY(1px);
  }
  button:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }
  button:focus-visible,
  input:focus-visible,
  select:focus-visible {
    outline: 2px solid #95eddb;
    outline-offset: 2px;
  }
  input {
    width: 70px;
  }
  h2,
  h3,
  p {
    margin: 0;
  }
  h2 {
    font-size: 14px;
  }
  h3 {
    font-size: 14px;
    margin-bottom: 10px;
  }
  .summary {
    display: flex;
    align-items: center;
    gap: 20px;
    padding: 6px 12px;
    border: 1px solid #3b4b55;
    background: #1c2a32;
    border-radius: 7px;
    flex: none;
  }
  .round,
  .funds {
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .summary small {
    color: #97aab8;
    font-size: 10px;
  }
  .round strong {
    font-size: 19px;
  }
  .round strong span {
    font-size: 11px;
    font-weight: 400;
    color: #a7b5bf;
  }
  .funds {
    border-left: 1px solid #42505b;
    padding-left: 18px;
  }
  .funds strong {
    font-size: 25px;
    color: #f5d88f;
    line-height: 1;
    font-variant-numeric: tabular-nums;
    animation: feedback-in 0.25s ease-out;
  }
  .miracle {
    display: flex;
    align-items: center;
    gap: 7px;
    flex-wrap: wrap;
    font-size: 11px;
    color: #acbdc8;
  }
  .miracle input {
    width: 58px;
    padding: 4px;
  }
  .miracle span {
    color: #889aa8;
  }
  .miracle span.active {
    color: #e8d089;
  }
  .next-round {
    margin-left: auto;
    white-space: nowrap;
    background: #375b58;
    border-color: #638c81;
  }
  .shop {
    border: 1px solid #40505c;
    background: #1b2730;
    border-radius: 7px;
    padding: 8px;
    flex: none;
  }
  .shop.frozen {
    border-color: #78b9dc;
    box-shadow: inset 0 0 18px #3b80aa16;
  }
  .section-head {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 8px;
  }
  .section-head h2 span {
    margin-left: 5px;
    color: #e6d395;
  }
  .shop-state {
    color: #94a9b7;
    font-size: 11px;
    margin-right: auto;
  }
  .frozen .shop-state {
    color: #a9ddf7;
  }
  .section-head button {
    padding: 5px 10px;
  }
  .freeze-button[aria-pressed="true"] {
    color: #caf1ff;
    background: #2b536f;
    border-color: #80c4e8;
  }
  .refresh-button {
    background: #cfb767;
    color: #162026;
    border-color: #ead589;
  }
  .refresh-button b {
    margin-left: 8px;
  }
  .shop-bottom {
    display: flex;
    gap: 8px;
  }
  .upgrade-button {
    flex: 0 0 82px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 5px;
    padding: 6px;
    background: #303c41;
  }
  .upgrade-button small {
    color: #adbbc4;
    font-size: 10px;
  }
  .upgrade-button strong {
    font-size: 26px;
    color: #eadbb6;
    line-height: 1.1;
  }
  .upgrade-button > span {
    font-size: 12px;
  }
  .shop-cards {
    flex: 1;
    display: grid;
    grid-template-columns: repeat(var(--slots), minmax(0, 1fr));
    gap: 7px;
    min-width: 0;
  }
  .shop-card {
    height: clamp(100px, 14vh, 145px);
    min-width: 0;
    overflow: hidden;
    position: relative;
    padding: 0;
    text-align: left;
    background: #2a3b45;
  }
  .shop-card > img {
    width: 100%;
    height: calc(100% - 38px);
    position: absolute;
    top: 0;
    left: 0;
    object-fit: contain;
    object-position: 50% 30%;
    opacity: 1;
  }
  .shop-card:disabled:not(.empty) {
    opacity: 0.7;
  }
  .shop-card:enabled:hover {
    box-shadow: 0 0 0 1px #8ad6c5;
  }
  .tier,
  .price {
    position: absolute;
    top: 5px;
    padding: 2px 6px;
    border-radius: 4px;
    background: #101c28ed;
  }
  .tier {
    left: 5px;
    color: #a8e6ec;
    font-size: 17px;
    font-weight: bold;
  }
  .price {
    right: 5px;
    color: #fce39e;
    border: 1px solid #947e4b;
  }
  .card-caption {
    position: absolute;
    inset: auto 0 0;
    padding: 5px 7px;
    background: #101c29e8;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .card-caption strong {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 13px;
  }
  .card-caption small {
    color: #a6b6c1;
    font-size: 10px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .card-caption > span {
    font-size: 10px;
    color: #a2d5bd;
  }
  .shop-card:disabled .card-caption > span {
    color: #e9b7a0;
  }
  .empty-slot {
    display: flex;
    height: 100%;
    align-items: center;
    justify-content: center;
    flex-direction: column;
    color: #7d929f;
    gap: 8px;
  }
  .empty-slot small {
    font-size: 10px;
  }
  .guaranteed {
    border-color: #b99e55;
  }
  .guarantee-label {
    position: absolute;
    top: 29px;
    left: 0;
    right: 0;
    background: #4a3d20db;
    color: #f5dda2;
    font-style: normal;
    font-size: 9px;
    text-align: center;
  }
  .feedback {
    flex: none;
    min-height: 28px;
    display: flex;
    align-items: center;
    color: #a9e0ce;
    background: #182a27;
    border-left: 3px solid #70b39a;
    padding: 4px 10px;
    font-size: 12px;
    line-height: 1.5;
  }
  .feedback span {
    animation: feedback-in 0.2s ease-out;
  }
  @keyframes feedback-in {
    from {
      opacity: 0.4;
      transform: translateY(3px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }
  .research-sidebar {
    min-width: 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
    border: 1px solid #39474f;
    background: #1b2228;
    border-radius: 7px;
  }
  .sidebar-heading {
    padding: 15px 14px 12px;
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .sidebar-heading small {
    color: #81939e;
    font-size: 10px;
  }
  .sidebar-tabs {
    display: flex;
    border-bottom: 1px solid #36454f;
    padding: 0 8px;
    gap: 2px;
  }
  .sidebar-tabs button {
    flex: 1;
    padding: 9px 4px;
    border: 0;
    border-bottom: 2px solid transparent;
    background: transparent;
    color: #93a5b2;
    border-radius: 0;
    font-size: 12px;
    white-space: nowrap;
  }
  .sidebar-tabs button[aria-selected="true"] {
    color: #a3e3d1;
    border-bottom-color: #90d6c3;
  }
  .sidebar-tabs small {
    margin-left: 4px;
    font-size: 9px;
  }
  .sidebar-content {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 14px;
    scrollbar-width: thin;
  }
  .side-note {
    color: #94a5b2;
    font-size: 12px;
    line-height: 1.8;
    margin: 8px 0 14px;
  }
  .income-form label {
    display: block;
    margin-bottom: 8px;
  }
  .income-form > div {
    display: flex;
    gap: 8px;
  }
  .income-form input {
    flex: 1;
    min-width: 0;
  }
  .history {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .history li {
    border-left: 1px solid #43525b;
    padding: 0 0 16px 13px;
    position: relative;
  }
  .history li::before {
    content: "";
    position: absolute;
    width: 5px;
    height: 5px;
    background: #75b4a4;
    border-radius: 50%;
    left: -3px;
    top: 5px;
  }
  .history small {
    color: #8298a6;
    font-size: 10px;
  }
  .history p {
    line-height: 1.7;
    font-size: 12px;
    margin-top: 3px;
    overflow-wrap: anywhere;
  }
  .teammate-form {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .teammate-form label,
  .target-select {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .teammate-form input,
  .teammate-form select,
  .target-select select {
    width: 100%;
  }
  .pool-count {
    margin: 18px 0;
    color: #a4b7c4;
  }
  .pool-count strong {
    color: #a2e2d0;
    margin-left: 12px;
  }
  .teammate-list {
    list-style: none;
    padding: 0;
  }
  .teammate-list li {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 8px;
  }
  .teammate-list img {
    width: 32px;
    height: 32px;
    object-fit: contain;
  }
  .teammate-list b {
    margin-left: auto;
  }
  .teammate-list button {
    padding: 4px 6px;
    font-size: 11px;
  }
  .probability {
    margin-top: 16px;
    padding: 18px;
    background: #263b3b;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    border-radius: 6px;
  }
  .probability strong {
    color: #a0ead3;
    font-size: 32px;
  }
  .probability span {
    font-size: 11px;
    color: #a4b6c3;
  }
  .miracle-note {
    border-top: 1px solid #394b55;
    padding-top: 16px;
    font-size: 12px;
  }
  .miracle-note strong {
    color: #dfcc98;
  }
  .miracle-note p {
    margin-top: 8px;
    color: #a6b5bf;
    line-height: 1.8;
  }
  .reward-dialog {
    width: min(520px, 95vw);
    max-width: none;
    padding: 0;
    border: 0;
    border-radius: 10px;
    background: transparent;
    color: #e4edf3;
  }
  .reward-dialog::backdrop {
    background: #0c141bd9;
    backdrop-filter: blur(5px);
  }
  .reward {
    width: 100%;
    background: #26343d;
    border: 1px solid #bda463;
    padding: 24px;
    border-radius: 10px;
  }
  .reward > small {
    color: #e4cf98;
  }
  .reward h2 {
    margin: 8px 0 20px;
    font-size: 20px;
  }
  .reward > div {
    display: flex;
    gap: 12px;
  }
  .reward button {
    flex: 1;
    min-width: 0;
    padding: 8px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    align-items: center;
  }
  .reward img {
    width: 80px;
    height: 80px;
    object-fit: contain;
  }
  .reward button small {
    font-size: 11px;
    color: #b6c4cc;
  }
  @media (max-width: 1200px) {
    .research {
      grid-template-columns: minmax(0, 1fr) 270px;
      gap: 10px;
    }
    .summary {
      gap: 12px;
    }
    .miracle > span {
      display: none;
    }
    .shop-state {
      font-size: 10px;
    }
    .upgrade-button {
      flex-basis: 68px;
    }
  }
  @media (min-width: 1025px) and (max-height: 800px) {
    .round,
    .funds {
      flex-direction: row;
      align-items: baseline;
      gap: 8px;
    }
    .round > small {
      display: none;
    }
    .summary {
      padding: 6px 12px;
    }
    .shop-card {
      height: 96px;
    }
    .upgrade-button {
      gap: 3px;
    }
    .upgrade-button > small:first-child {
      display: none;
    }
  }
  @media (max-width: 1024px) {
    .research {
      flex: none;
      grid-template-columns: minmax(0, 1fr);
    }
    .play-area {
      min-height: 640px;
    }
    .research-sidebar {
      min-height: 320px;
      max-height: 450px;
    }
    .sidebar-content {
      max-height: 360px;
    }
    .shop-card {
      height: 140px;
    }
  }
  @media (max-width: 600px) {
    .section-head {
      flex-wrap: wrap;
    }
    .shop-cards {
      grid-template-columns: repeat(var(--slots), minmax(82px, 1fr));
      overflow-x: auto;
      padding-bottom: 4px;
    }
    .summary {
      flex-wrap: wrap;
      padding: 8px;
      gap: 10px;
    }
    .round strong {
      font-size: 16px;
    }
    .funds {
      padding-left: 10px;
    }
    .miracle {
      margin-left: auto;
    }
    .next-round {
      width: 100%;
    }
    .shop-state {
      display: none;
    }
    .section-head h2 {
      margin-right: auto;
    }
    .shop {
      padding: 7px;
    }
    .shop-bottom {
      flex-direction: column;
    }
    .upgrade-button {
      flex-basis: auto;
      flex-direction: row;
      padding: 5px;
    }
    .upgrade-button strong {
      font-size: 19px;
    }
    .shop-cards {
      gap: 4px;
    }
    .shop-card {
      height: 125px;
    }
    .tier {
      font-size: 13px;
      left: 2px;
    }
    .price {
      right: 2px;
      padding: 1px 4px;
    }
    .card-caption {
      padding: 18px 3px 4px;
    }
    .card-caption strong {
      font-size: 11px;
    }
    .card-caption small {
      display: none;
    }
    .reward {
      padding: 16px;
    }
    .reward img {
      width: 55px;
      height: 55px;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    *,
    *::before,
    *::after {
      animation: none !important;
      transition: none !important;
    }
  }
</style>
