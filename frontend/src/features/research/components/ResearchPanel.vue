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
        <button
          class="next-round"
          :disabled="finished"
          :title="
            finished
              ? '对局已结束'
              : round === 14
                ? '结算最终回合'
                : '结算本回合并进入下回合'
          "
          @click="nextRound(fieldId)"
        >
          {{
            finished
              ? "对局已结束"
              : round === 14
                ? "结算最终回合"
                : "结束本回合 →"
          }}
        </button>
      </header>
      <BattlefieldBoard
        :units="units"
        @equipment="openEquipment"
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
          <button class="equipment-bag-button" @click="openEquipment()">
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
            :disabled="money < refreshPrice"
            :title="
              freeRefreshes
                ? `剩余 ${freeRefreshes} 次免费刷新`
                : '刷新需要 1 资金'
            "
            @click="refresh"
          >
            刷新 <b>{{ refreshPrice || "免费" }}</b>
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
                  <strong>{{ shopEquipment }}</strong><small
                    >装备 · 独立栏位</small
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
              :disabled="!name || money < purchasePrice(name)"
              :aria-label="
                name
                  ? `购买 ${name}，${purchasePrice(name)} 资金${canPromote(name) ? '，可碰' : ''}`
                  : '空栏位'
              "
              @click="buy(index)"
            >
              <template v-if="name">
                <img :src="getAvatarUrl(name)" alt="" draggable="false" />
                <span class="tier">{{ baseOperators[name].tier }}</span><b
                  class="price"
                  >{{ purchasePrice(name) }}</b
                >
                <div class="card-caption">
                  <strong
                    >{{ name
                    }}<b v-if="canPromote(name)" class="meld-label"
                      >可碰</b
                    ></strong
                  ><small>{{ baseOperators[name].covenants?.join(" · ") }}</small
                  ><span v-if="money < purchasePrice(name)"
                    >还差 {{ purchasePrice(name) - money }} 资金</span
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
        <div v-if="sidebarTab === 'history' || (sidebarTab === 'probability' && replayOdds)" class="odds-inputs timeline-controls">
          <label>对局记录<select v-model.number="archiveIndex" @change="cutoff = 0">
            <option :value="-1">当前对局</option>
            <option v-for="(item, index) in archives" :key="index" :value="index">
              {{ formatSavedAt(item.savedAt) }} · 第 {{ item.entries.at(-1).round }} 回合
            </option>
          </select></label>
          <label>统计到<select v-model.number="cutoff">
            <option :value="0">记录末尾（第 {{ lastRound }} 回合）</option>
            <option v-for="turn in lastRound" :key="turn" :value="turn">第 {{ turn }} 回合（含）</option>
          </select></label>
          <button v-if="sidebarTab === 'history' && !archive" type="button" @click="saveCurrentGame">保存策略轴</button>
        </div>
        <template v-if="sidebarTab === 'history'">
          <form v-if="!archive" class="income-form" @submit.prevent="addIncome">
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
          <p v-if="!archive" class="side-note">
            自然收入在下回合重置；特质等额外收入在此手动录入。
          </p>
          <table class="timeline-stats" aria-label="按商店阶数统计">
            <thead><tr><th>商店</th><th>主动 D（免费）</th><th>自动出牌</th><th>新看干员牌</th></tr></thead>
            <tbody><tr v-for="tier in timeline.tiers" :key="tier.level">
              <th>{{ tier.level }} 阶</th><td>{{ tier.paid + tier.free }}（{{ tier.free }}）</td>
              <td>{{ tier.automatic }}</td><td>{{ tier.shown }}</td>
            </tr></tbody>
          </table>
          <button type="button" @click="replayOdds = true; sidebarTab = 'probability'">按此策略轴计算听牌</button>
          <div class="history">
            <section v-for="group in timeline.rounds" :key="group.round">
              <h3>第 {{ group.round }} 回合</h3>
              <ol>
                <li v-for="(entry, index) in group.entries" :key="index">
                  {{ entry.action }}
                </li>
              </ol>
            </section>
          </div>
        </template>
        <template v-else-if="sidebarTab === 'opening'">
          <h3>本局开局配置</h3>
          <p v-if="!selfCandidates.length" class="side-note">可在干员池配置自选干员，再为本局勾选。</p>
          <p class="side-note">{{ banLocked ? '对局已开始，Ban 位已固定。' : '可随机或手选 Ban 位，也可留空用于研究。' }}</p>
          <details v-if="selfCandidates.length">
            <summary>本局自选干员（{{ pickedOperators.length }}/4）</summary>
            <p class="side-note">从干员池已配置名单中选择，五阶、六阶各最多 2 名。</p>
            <label v-for="op in selfCandidates" :key="op.name" class="opening-option">
              <input v-model="pickedOperators" :value="op.name" type="checkbox" :disabled="banLocked || isBannedByCovenants(op.covenants, targetBanState) || (!pickedOperators.includes(op.name) && pickedTierCounts[op.tier] >= 2)">
              {{ op.name }} · {{ op.tier }} 阶
            </label>
          </details>
          <p class="side-note">开局策略：待实现</p>
          <div class="ban-controls">
            <button type="button" :disabled="banLocked" @click="randomizeBans">随机 Ban</button>
            <span>阵营 {{ banCounts.core }}/{{ BAN_PER_GROUP }} · 盟约 {{ banCounts.additional }}/{{ BAN_PER_GROUP }}</span>
          </div>
          <fieldset v-for="group in settlementGroups" :key="group.id" :disabled="banLocked">
            <legend>{{ group.label }}</legend>
            <label v-for="name in banCandidates[group.id]" :key="name" class="opening-option">
              <input v-model="targetBans" :value="name" type="checkbox" :disabled="banCounts[group.id] >= BAN_PER_GROUP && !targetBans.includes(name)">
              {{ name }}
            </label>
          </fieldset>
        </template>
        <template v-else-if="sidebarTab === 'settlement'">
          <div class="group-switch" role="group" aria-label="层数分类">
            <button
              v-for="group in settlementGroups"
              :key="group.id"
              :aria-pressed="settlementGroup === group.id"
              @click="settlementGroup = group.id"
            >
              {{ group.label }}
            </button>
          </div>
          <FilterViewSwitch v-model="settlementView" />
          <CovenantFilterRow
            label=""
            :names="visibleCovenants"
            :activated="activeCovenants"
            :view-mode="settlementView"
          >
            <template #control="{ covenant: name }">
              <small
                class="activation-state"
                :class="{ active: activeCovenants[name] }"
                >{{ activeCovenants[name] ? "已激活" : "未激活" }}</small
              >
              <input
                :value="layers[name] || 0"
                :aria-label="name + '层数'"
                type="number"
                min="0"
                step="1"
                @change="updateLayers(name, $event)"
              />
              <small v-if="name === '奇迹'"
                >{{ activeCovenants[name] ? "免费刷新" : "激活后免费刷新" }}
                {{ Number((miracleChanceAtLevel * 100).toFixed(2)) }}%{{
                  miracleActive ? " · 已保底" : ""
                }}</small
              >
              <small v-if="name === '远见'">每 10 层 +2 资金</small>
              <small v-if="name === '投资人'"
                >{{ activeCovenants[name] ? "获得时" : "激活后获得时" }} ×{{
                  investorTriggersAtLevel
                }}</small
              >
            </template>
          </CovenantFilterRow>
          <h3>本回合战斗叠层</h3>
          <p class="side-note">
            默认触发至层数上限，可修改次数；结束回合时结算。无上限的特质默认 0
            次。
          </p>
          <label
            v-for="effect in battleEffects"
            :key="effect.key"
            class="battle-effect"
          >
            <strong>{{ effect.unit.name }}</strong><small>{{
              effect.trait.description
            }}</small>
            <span
              >触发次数<input
                :value="effect.count"
                :aria-label="`${effect.unit.name} 战斗触发次数 ${effect.key}`"
                type="number"
                min="0"
                step="1"
                @change="
                  setBattleCount(effect.key, Number($event.target.value))
                "
            /></span>
          </label>
          <p v-if="!battleEffects.length" class="side-note">
            部署带有战斗叠层特质的干员后可调整。
          </p>
        </template>
        <template v-else>
          <h3>听牌概率</h3>
          <label class="opening-option"><input v-model="replayOdds" type="checkbox">从策略轴带入</label>
          <p v-if="replayOdds" class="side-note">使用所选记录的 Ban 位和主动 D 顺序。队友占池按面板输入固定，历史买卖不代入。</p>
          <div v-else class="odds-inputs">
            <label
              >商店阶数<select v-model="previewLevel">
                <option :value="0">跟随当前（{{ level }} 阶）</option>
                <option v-for="tier in 6" :key="tier" :value="tier">
                  {{ tier }} 阶
                </option>
              </select></label
            >
            <label
              >D 几次<input
                v-model.number="refreshCount"
                type="number"
                min="0"
                step="1"
                aria-label="D 几次"
            /></label>
          </div>
          <div v-if="!replayOdds" class="ban-controls">
            <button type="button" :disabled="banLocked" @click="randomizeBans">随机 Ban</button>
            <button type="button" @click="sidebarTab = 'opening'">开局配置</button>
            <span>阵营 {{ banCounts.core }}/{{ BAN_PER_GROUP }} · 盟约 {{ banCounts.additional }}/{{ BAN_PER_GROUP }}</span>
          </div>
          <details class="target-picker">
            <summary>筛选听牌干员（{{ targets.length }}/8）</summary>
            <input
              v-model.trim="targetQuery"
              type="search"
              aria-label="搜索听牌干员"
              placeholder="搜索干员名称"
            />
            <div class="target-filters">
              <FilterViewSwitch v-model="settlementView" />
              <CovenantFilterRow label="阶数" :names="TIERS.slice(0,analysisLevel)" :selected="targetTier" view-mode="text" @toggle="targetTier = targetTier === $event ? '' : $event" />
              <CovenantFilterRow v-for="group in settlementGroups" :key="group.id" :label="group.label" :names="getCovenantsByGroup(props,group.id)" :selected="targetGroups[group.id]" :banned="oddsBans" :view-mode="settlementView" @toggle="toggleTargetGroup(group.id,$event)" />
              <div class="target-summary" v-if="targetQuery || targetTier || targetGroups.core || targetGroups.additional || oddsBans.length">
                <small>{{ [targetQuery,targetTier,targetGroups.core,targetGroups.additional,...oddsBans.map(name=>'Ban '+name)].filter(Boolean).join(' · ') }}</small>
                <button v-if="targetQuery || targetTier || targetGroups.core || targetGroups.additional" @click="clearTargetFilters">清除筛选</button>
              </div>
            </div>
            <div class="target-matches">
              <button
                v-for="name in availableTargets"
                :key="name"
                :aria-pressed="targets.includes(name)"
                :disabled="targets.length >= 8 && !targets.includes(name)"
                @click="toggleTarget(name)"
              >
                {{ name }}
              </button>
              <span v-if="!availableTargets.length">无匹配干员</span>
            </div>
          </details>
          <small v-if="oddsBans.length" class="side-note">已 Ban：{{ oddsBans.join("、") }}</small>
          <div v-for="(name, index) in targets" :key="name" class="listen-row">
            <div>
              <strong>{{ name }}</strong><small
                >可抽
                {{ pool.find((card) => card.name === name)?.copies || 0 }} 张 ·
                单人命中
                {{ odds ? percent(odds.individual[index]) : "—" }}</small
              >
            </div>
            <label
              >队友占池<input
                type="number"
                min="0"
                step="1"
                :aria-label="name + ' 队友占池'"
                :value="oddsCopies[name] || 0"
                @change="updateTargetCopies(name, $event)"
            /></label>
            <button
              :aria-label="'移除听牌 ' + name"
              @click="targets.splice(index, 1)"
            >
              ×
            </button>
          </div>
          <small v-if="!replayOdds && (banCounts.core < BAN_PER_GROUP || banCounts.additional < BAN_PER_GROUP)" class="ban-note">
            Ban 数量不足：阵营还差 {{ Math.max(0, BAN_PER_GROUP - banCounts.core) }} 个，盟约还差 {{ Math.max(0, BAN_PER_GROUP - banCounts.additional) }} 个。概率按当前牌库计算。
          </small>
          <div v-if="odds" class="odds-results" aria-live="polite">
            <h4>{{ replayOdds ? timeline.refreshes.length : refreshCount }} 刷累计购入</h4>
            <small v-if="odds.samples">跨阶或保底变化：{{ odds.samples }} 次模拟估算</small>
            <div class="count-grid">
              <div v-for="k in [1, 3]" :key="k"><span>至少 {{ k }} 张</span><strong>{{ percent(odds.atLeast[k] ?? 0) }}</strong></div>
            </div>
            <label class="custom-count">至少买到
              <input v-model.number="customCount" type="number" min="0" step="1" placeholder="张数" aria-label="自定义至少购入张数" /> 张
              <strong>{{ validCount ? percent(odds.atLeast[customCount] ?? 0) : "—" }}</strong>
            </label>
            <small v-if="customCount !== '' && !validCount">请输入非负整数</small>
            <dl class="odds-totals">
              <div v-if="targets.length > 1"><dt>每位目标都命中</dt><dd>{{ percent(odds.all) }}</dd></div>
              <div><dt>平均购入张数</dt><dd>{{ odds.expectedCount.toLocaleString("zh-CN", { maximumFractionDigits: 2 }) }} 张</dd></div>
            </dl>
          </div>
          <p v-else class="side-note">
            {{
              replayOdds && !timeline.refreshes.length
                ? "所选回合内没有主动刷新。"
                : targets.length
                ? "D 次数请输入非负整数。"
                : "选择想听的干员后查看概率。"
            }}
          </p>
          <details class="pool-math">
            <summary>牌库与计算公式</summary>
            <table>
              <thead><tr><th>阶数</th><th>每位初始</th><th>当前可抽</th></tr></thead>
              <tbody><tr v-for="(copies, i) in tierPool" :key="i"><th>{{ TIERS[i] }}</th><td>{{ TIER_COPIES[i] }} 张</td><td>{{ copies }} 张</td></tr></tbody>
            </table>
            <p v-if="!replayOdds">当前商店牌库 <b>{{ tierPool.reduce((sum, n) => sum + n, 0) }} 张</b>，每刷 {{ SHOP_SLOTS[analysisLevel - 1] }} 栏。已扣除己方和队友持有的副本。</p>
            <template v-if="odds && !replayOdds">
              <p>首刷至少买到一张 = 1 − 整刷都没出目标<br/><b>1 − {{ percent(odds.singleMiss) }} ≈ {{ percent(1 - odds.singleMiss) }}</b></p>
              <p v-if="!miracleActive">本刷有 {{ odds.targetCopies }} 张目标。从 {{ odds.total }} 张中抽 {{ Math.min(SHOP_SLOTS[analysisLevel - 1], odds.total) }} 张，全空概率 = C({{ odds.total - odds.targetCopies }}, {{ Math.min(SHOP_SLOTS[analysisLevel - 1], odds.total) }}) ÷ C({{ odds.total }}, {{ Math.min(SHOP_SLOTS[analysisLevel - 1], odds.total) }})。C 表示组合数。</p>
              <p v-else>奇迹先从本阶 {{ odds.exactTotal }} 张中抽一张（其中目标 {{ odds.exactHits }} 张），再从剩余牌库抽普通栏。本阶无牌时保底栏留空。</p>
              <p>{{ refreshCount }} 刷至少买到三张 = 1 − 买到 0、1、2 张的概率之和<br/><b>1 − ({{ [0, 1, 2].map(k => percent(odds.countOdds[k] ?? 0)).join(" + ") }}) ≈ {{ percent(odds.atLeast[3] ?? 0) }}</b></p>
            </template>
            <p>假设资金充足，刷到所选目标就全部买下。每买一张，下一刷的目标余量和牌库总量各减一；未买的牌归池。</p>
          </details>
          <details>
            <summary>其他干员占池</summary>
            <p v-if="!operatorNames.length" class="side-note">当前无可录入占池的干员。</p>
            <form v-else class="teammate-form" @submit.prevent="updateOtherCopies">
              <label
                >干员<select v-model="oddsTeammateName">
                  <option v-for="name in operatorNames" :key="name">
                    {{ name }}
                  </option>
                </select></label
              >
              <label
                >持有副本<input
                  v-model.number="oddsTeammateAmount"
                  type="number"
                  min="0"
                  :max="oddsMaxCopies"
                  step="1"
              /></label>
              <button type="submit">更新占池</button>
            </form>
            <p v-if="oddsTeammateName" class="pool-count">
              公共池余量
              <strong>{{
                remainingCopies(
                  oddsOperators,
                  replayOdds ? [] : units,
                  oddsCopies,
                  oddsTeammateName,
                ) - (replayOdds ? 0 : shop.filter((name) => name === oddsTeammateName).length)
              }}</strong>
            </p>
            <ul class="teammate-list">
              <li v-for="[name, count] in teammateEntries" :key="name">
                <img :src="getAvatarUrl(name)" alt="" /><span>{{ name }}</span
                ><b>×{{ count }}</b
                ><button
                  :aria-label="`编辑 ${name} 占池`"
                  @click="oddsTeammateName = name"
                >
                  编辑
                </button>
              </li>
            </ul>
          </details>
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
      <p class="side-note">
        选择干员后穿戴，每人最多两件且不可同名。出售或晋升合并时返还多余装备；战斗装备效果仅作展示。
      </p>
      <label class="equipment-target"
        >穿戴干员
        <select v-model="equipmentTargetId" aria-label="穿戴干员">
          <option :value="null" disabled>请选择干员</option>
          <option v-for="unit in units" :key="unit.id" :value="unit.id">
            {{ unit.name }} #{{ unit.id }}{{ unit.copies === 3 ? " · 精锐" : ""
            }}{{ unit.x === undefined ? " · 整备区" : " · 已部署" }}
          </option>
        </select>
      </label>
      <div v-if="equipmentTarget" class="worn-equipment">
        <button
          v-for="(name, slot) in equipmentTarget.equipments"
          :key="slot"
          :aria-label="`卸下 ${name}`"
          @click="unequip(equipmentTargetId, slot)"
        >
          {{ name }} ×
        </button>
        <p v-for="combined in combinedEquipment" :key="combined.name">
          组合效果：{{ combined.name }}
        </p>
      </div>
      <p class="side-note" role="status">{{ message }}</p>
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
          <button
            :disabled="!equipmentTarget"
            :aria-label="`穿戴 ${name}`"
            @click="equip(equipmentTargetId, name)"
          >
            穿戴
          </button>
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
        <small>免费招募 · 还有 {{ rewards.length }} 次选择</small>
        <h2 id="reward-title">免费选择一名干员</h2>
        <div>
          <button
            v-for="name in rewards[0]"
            :key="name"
            @click="takeReward(name)"
          >
            <img :src="getAvatarUrl(name)" alt="" /><strong
              >{{ name
              }}<b v-if="canPromote(name)" class="meld-label">可碰</b></strong
            ><small>{{ baseOperators[name].tier }} 阶 · 免费领取</small>
          </button>
        </div>
      </section>
    </dialog>
  </section>
</template>

<script setup>
  import { computed, ref, toRef, watch } from "vue";
  import BattlefieldBoard from "@/features/research/components/BattlefieldBoard.vue";
  import { useStrategyArchive } from "@/features/research/composables/useStrategyArchive.js";
  import { useSimulation } from "@/features/research/composables/useSimulation.js";
  import {
    remainingCopies,
    shopPool,
    listeningOdds,
    timelineOdds,
    TIER_COPIES,
    SHOP_SLOTS,
    TIERS,
  } from "@/features/research/domain/simulation.js";
  import FilterViewSwitch from "@/shared/components/FilterViewSwitch.vue";
  import { CovenantFilterRow, cycleCovenantFilter, isBannedByCovenants } from "@/features/roster";
  import { getCovenantsByGroup } from "@/entities/covenant";
  import { getAvatarUrl, getEquipmentIconUrl } from "@/shared/lib/assets.js";
  import { getCombinedEquipments } from "@/features/equipment";

  const props = defineProps({
    versionId: { type: String, default: "guicheng" },
    selfCandidates: { type: Array, default: () => [] },
    operators: { type: Object, required: true },
    equipments: { type: Object, required: true },
    banStrategy: { type: String, default: "core" },
    covenants: { type: Object, default: () => ({}) },
  });
  const targetBans = ref([]);
  const pickedOperators = ref([]);
  const pickedTierCounts = computed(() => props.selfCandidates.reduce((counts, op) => {
    if (pickedOperators.value.includes(op.name)) counts[op.tier] = (counts[op.tier] || 0) + 1;
    return counts;
  }, {}));
  const lockedOperators = ref(null);
  const baseOperators = computed(() => lockedOperators.value ?? Object.fromEntries([
    ...Object.entries(props.operators),
    ...props.selfCandidates.filter(op => pickedOperators.value.includes(op.name)).map(op => [op.name, op]),
  ]));
  const targetBanState = computed(() => ({banned:targetBans.value, coreCovenants:getCovenantsByGroup(props,"core"), strategy:props.banStrategy}));
  const eligibleOperators = computed(() => Object.fromEntries(
    Object.entries(baseOperators.value).filter(([, op]) =>
      !isBannedByCovenants(op.covenants || [], targetBanState.value),
    ),
  ));
  const {
    finished,
    layers,
    activeCovenants,
    investorTriggersAtLevel,
    miracleChanceAtLevel,
    freeRefreshes,
    refreshPrice,
    purchasePrice,
    canPromote,
    battleEffects,
    setBattleCount,
    setLayers,
    equip,
    unequip,
    round,
    level,
    money,
    units,
    shop,
    shopEquipment,
    equipmentBag,
    rewards,
    frozen,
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
  } = useSimulation(
    baseOperators,
    toRef(props, "equipments"),
    toRef(props, "covenants"),
    eligibleOperators,
  );
  const banLocked = computed(() => history.value.length > 1);
  watch(banLocked, locked => {
    if (locked) lockedOperators.value = baseOperators.value;
  }, { flush: "sync" });
  const { archives, archiveIndex, archive, cutoff, lastRound, timeline, saveArchive } = useStrategyArchive(props.versionId, history);
  const formatSavedAt = (date) => new Intl.DateTimeFormat("zh-CN", { dateStyle: "short", timeStyle: "medium" }).format(date);
  function saveCurrentGame() {
    const saved = saveArchive({
      bans: targetBans.value,
      operators: Object.fromEntries(Object.entries(eligibleOperators.value).map(([name, op]) => [name, { tier: op.tier, covenants: op.covenants }])),
      teammateCopies: teammateCopies.value,
    });
    notify(saved ? "已保存策略轴" : "无法保存策略轴，请检查浏览器存储空间");
  }
  const equipmentDialog = ref(null);
  const equipmentTargetId = ref(null);
  const equipmentTarget = computed(() =>
    units.value.find((unit) => unit.id === equipmentTargetId.value),
  );
  const combinedEquipment = computed(() =>
    getCombinedEquipments(equipmentTarget.value?.equipments, {
      equipments: props.equipments,
    }),
  );
  function openEquipment(id) {
    equipmentTargetId.value =
      id ?? equipmentTarget.value?.id ?? units.value[0]?.id ?? null;
    equipmentDialog.value.showModal();
  }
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
    { id: "opening", label: "开局" },
    { id: "settlement", label: "结算" },
    { id: "probability", label: "听牌概率" },
  ];
  const sidebarTab = ref("history");
  const replayOdds = ref(false);
  const oddsBans = computed(() => replayOdds.value && archive.value ? archive.value.bans : targetBans.value);
  const oddsOperators = computed(() => replayOdds.value && archive.value ? archive.value.operators : eligibleOperators.value);
  const operatorNames = computed(() => Object.keys(oddsOperators.value));
  const replayCopies = ref({});
  watch([replayOdds, archive], () => {
    replayCopies.value = { ...(archive.value?.teammateCopies ?? teammateCopies.value) };
  });
  const oddsCopies = computed(() => replayOdds.value ? replayCopies.value : teammateCopies.value);
  const teammateEntries = computed(() => Object.entries(oddsCopies.value).filter(([name, count]) => count > 0 && name in oddsOperators.value));
  const replayTeammateName = ref("");
  const replayTeammateAmount = ref(0);
  const oddsTeammateName = computed({
    get: () => replayOdds.value ? (operatorNames.value.includes(replayTeammateName.value) ? replayTeammateName.value : operatorNames.value[0]) : teammateName.value,
    set: (name) => { if (replayOdds.value) replayTeammateName.value = name; else teammateName.value = name; },
  });
  watch([oddsTeammateName, replayCopies], ([name]) => { replayTeammateAmount.value = replayCopies.value[name] || 0; });
  const oddsTeammateAmount = computed({
    get: () => replayOdds.value ? replayTeammateAmount.value : teammateAmount.value,
    set: (count) => { if (replayOdds.value) replayTeammateAmount.value = count; else teammateAmount.value = count; },
  });
  const oddsMaxCopies = computed(() => replayOdds.value && oddsTeammateName.value
    ? remainingCopies(oddsOperators.value, [], {}, oddsTeammateName.value) : maxCopies.value);
  function setOddsCopies(name, amount) {
    if (!replayOdds.value) return setTeammateCopies(name, amount);
    const max = remainingCopies(oddsOperators.value, [], {}, name);
    if (!Number.isInteger(amount) || amount < 0 || amount > max) return notify(`队友占池请输入 0～${max} 的整数`);
    replayCopies.value[name] = amount;
    if (oddsTeammateName.value === name) replayTeammateAmount.value = amount;
  }
  function updateOtherCopies() {
    setOddsCopies(oddsTeammateName.value, oddsTeammateAmount.value);
    if (replayOdds.value) replayTeammateAmount.value = oddsCopies.value[oddsTeammateName.value] || 0;
  }
  const previewLevel = ref(0);
  const analysisLevel = computed(() => replayOdds.value
    ? Math.max(1, ...timeline.value.refreshes.map(draw => draw.level))
    : previewLevel.value || level.value);
  const refreshCount = ref(1);
  const targets = ref([]);
  watch(oddsOperators, allowed => {
    targets.value = targets.value.filter(name => name in allowed);
  });
  const pool = computed(() => shopPool(oddsOperators.value, replayOdds.value ? [] : units.value, oddsCopies.value, analysisLevel.value));
  const targetQuery = ref("");
  const targetTier = ref("");
  const targetGroups = ref({ core: "", additional: "" });
  const BAN_PER_GROUP = 5;
  const banCandidates = computed(() => Object.fromEntries(settlementGroups.map(({ id }) => [id,
    getCovenantsByGroup(props, id).filter(name => !["协防干员", "独行", "绝技", "投资人"].includes(name)),
  ])));
  watch(targetBanState, (state) => {
    pickedOperators.value = props.selfCandidates.filter(op => pickedOperators.value.includes(op.name) && !isBannedByCovenants(op.covenants, state)).map(op => op.name);
  });
  const banCounts = computed(() => {
    const counts = { core: 0, additional: 0 };
    for (const name of targetBans.value) counts[props.covenants[name].group]++;
    return counts;
  });
  function randomizeBans() {
    if (banLocked.value) return;
    const bans = [];
    for (const { id } of settlementGroups) {
      const candidates = [...banCandidates.value[id]];
      const count = Math.min(BAN_PER_GROUP, candidates.length);
      for (let i = 0; i < count; i++) {
        const index = Math.floor(Math.random() * candidates.length);
        bans.push(candidates.splice(index, 1)[0]);
      }
      if (bans.includes(targetGroups.value[id])) targetGroups.value[id] = "";
    }
    targetBans.value = bans;
  }
  function toggleTargetGroup(group, name) {
    if (replayOdds.value || banLocked.value || !banCandidates.value[group].includes(name)) {
      targetGroups.value[group] = targetGroups.value[group] === name ? "" : name;
      return;
    }
    const next = cycleCovenantFilter(targetGroups.value[group], targetBans.value, name);
    if (next.banned.length > targetBans.value.length && banCounts.value[group] >= BAN_PER_GROUP) return;
    targetGroups.value[group] = next.selected;
    targetBans.value = next.banned;
  }
  function clearTargetFilters() {
    targetQuery.value = "";
    targetTier.value = "";
    targetGroups.value = {core:"", additional:""};
  }

  watch(analysisLevel, () => {
    if (!TIERS.slice(0, analysisLevel.value).includes(targetTier.value))
      targetTier.value = "";
  });
  const availableTargets = computed(() =>
    shopPool(oddsOperators.value, [], {}, analysisLevel.value)
      .map((card) => card.name)
      .filter((name) => {
        const operator = oddsOperators.value[name];
        return (
          name.toLowerCase().includes(targetQuery.value.toLowerCase()) &&
          (!targetTier.value || operator.tier === targetTier.value) &&
          Object.values(targetGroups.value).every(
            (group) => !group || operator.covenants?.includes(group),
          )
        );
      }),
  );
  const customCount = ref("");
  const validCount = computed(() => Number.isSafeInteger(customCount.value) && customCount.value >= 0);
  const tierPool = computed(() => {
    const totals = Array(analysisLevel.value).fill(0);
    for (const card of pool.value) totals[card.tier - 1] += card.copies;
    return totals;
  });
  const odds = computed(() =>
    replayOdds.value
      ? (targets.value.length && timeline.value.refreshes.length ? timelineOdds(pool.value, targets.value, timeline.value.refreshes) : null)
      : targets.value.length &&
    Number.isSafeInteger(refreshCount.value) &&
    refreshCount.value >= 0
      ? listeningOdds(
          pool.value,
          analysisLevel.value,
          targets.value,
          refreshCount.value,
          miracleActive.value,
        )
      : null,
  );
  const percent = (value) =>
    new Intl.NumberFormat("zh-CN", {
      style: "percent",
      maximumFractionDigits: 2,
    }).format(value);
  function toggleTarget(name) {
    if (targets.value.includes(name))
      targets.value = targets.value.filter((item) => item !== name);
    else targets.value.push(name);
  }
  const settlementView = ref("icon");
  function updateTargetCopies(name, event) {
    setOddsCopies(name, event.target.valueAsNumber);
    event.target.value = oddsCopies.value[name] || 0;
  }
  const fieldId = ref("02");
  const settlementGroups = [
    { id: "core", label: "阵营" },
    { id: "additional", label: "盟约" },
  ];
  const settlementGroup = ref("additional");
  const visibleCovenants = computed(() =>
    getCovenantsByGroup(props, settlementGroup.value),
  );
  function updateLayers(name, event) {
    setLayers(name, event.target.valueAsNumber);
    event.target.value = layers.value[name] || 0;
  }
  function place(id, x, y) {
    const unit = units.value.find((item) => item.id === id);
    unit.x = x;
    unit.y = y;
    unit.direction ??= 1;
    notify(`${unit.name} 已部署至 ${x + 1}列${y + 1}行 · 可在地图下方调整朝向`);
  }
  function withdraw(id) {
    const unit = units.value.find((item) => item.id === id);
    delete unit.x;
    delete unit.y;
    notify(`${unit.name} 已撤回整备区`);
  }
  function face(id, direction) {
    const unit = units.value.find((item) => item.id === id);
    unit.direction = direction;
    notify(`${unit.name} 朝向已设为${["上", "右", "下", "左"][direction]}`);
  }
  function changeField(id) {
    fieldId.value = id;
    for (const unit of units.value) {
      delete unit.x;
      delete unit.y;
    }
    notify(`已切换战场 #${id} · 干员已返回整备区`);
  }
</script>

<style scoped>
  .group-switch {
    display: flex;
    gap: 4px;
    margin-bottom: 10px;
  }
  .group-switch button {
    flex: 1;
  }
  .group-switch button[aria-pressed="true"] {
    border-color: #79cbb8;
    color: #b9f4e4;
    background: #28423e;
  }
  .icon-filter-row {
    margin: 6px 0 12px;
  }
  .icon-filter-row input {
    width: 90%;
    text-align: center;
  }
  .activation-state {
    color: #a4afb6;
  }
  .activation-state.active {
    color: #91e7bd;
    font-weight: bold;
  }
  .icon-filter-row small {
    font-size: 10px;
  }
  .target-picker {
    margin: 10px 0;
  }
  .target-picker input {
    width: 100%;
    margin-top: 6px;
  }
  .target-filters { display:grid; gap:5px; margin:6px 0; }
  .target-filters .view-switch { justify-self:start; margin-left:38px; }
  .target-filters .icon-filter-row { margin:0; }
  .target-summary { display:flex; align-items:center; justify-content:space-between; gap:5px; }
  .target-matches {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    max-height: 8rem;
    overflow: auto;
  }
  .target-matches [aria-pressed="true"] {
    border-color: #79cbb8;
    color: #b9f4e4;
  }
  .equipment-target {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin: 8px 0;
  }
  .battle-effect input {
    width: 70px;
  }
  .battle-effect small {
    color: #a6b5bf;
    font-size: 12px;
  }
  .battle-effect {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin: 12px 0;
  }
  .battle-effect span {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .equipment-target select {
    min-width: 0;
    max-width: 78%;
  }
  .worn-equipment {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin: 12px 0;
  }
  .equipment-inventory li > div {
    flex: 1;
    min-width: 0;
  }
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
  .meld-label {
    margin-inline-start: 4px;
    padding: 0 3px;
    background: #f4c768;
    color: #231d11;
    font-size: 11px;
  }
  .timeline-stats { width: 100%; margin: 0.75rem 0; text-align: center; font-size: 0.85rem; }
  .timeline-controls button { align-self: end; }
  .opening-option { display: inline-flex; align-items: center; gap: 0.35rem; margin: 0.25rem 0.55rem 0.25rem 0; }
  .history h3 {
    margin: 10px 0 3px;
    font-size: 13px;
  }
  .history ol {
    list-style: none;
    margin: 0;
    padding: 0 0 0 8px;
    border-left: 1px solid #43525b;
  }
  .history li {
    padding: 2px 0;
    font-size: 12px;
    line-height: 1.45;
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
  .odds-inputs,
  .listen-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin: 10px 0;
  }
  .odds-inputs label,
  .listen-row label,
  .listen-row small {
    display: block;
    font-size: 12px;
  }
  .odds-inputs input,
  .listen-row input {
    display: block;
    width: 60px;
  }
  .odds-inputs select {
    display: block;
  }
  .listen-row > div {
    flex: 1;
  }
  .listen-row small {
    color: #a6b5bf;
  }
  .ban-controls { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin: 10px 0; }
  .ban-controls span, .ban-note { font-size: 12px; color: #bdc9cf; }
  .ban-note { display: block; margin: 10px 0; line-height: 1.5; }
  .odds-results { margin: 14px 0; padding: 14px; border: 1px solid #40505b; border-radius: 8px; background: #1d2931; font-variant-numeric: tabular-nums; }
  .odds-results h4 { margin: 0 0 12px; color: #e4edf3; font-size: 14px; }
  .count-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
  .count-grid > div { display: grid; gap: 4px; padding: 10px; background: #283a41; border-radius: 5px; }
  .count-grid span, .odds-totals dt { color: #bfccd2; font-size: 12px; }
  .count-grid strong { color: #a3e3d1; font-size: 20px; }
  .custom-count, .odds-totals div { display: flex; align-items: center; gap: 8px; }
  .custom-count { margin: 12px 0; font-size: 13px; }
  .custom-count input { width: 5em; min-width: 0; }
  .custom-count strong, .odds-totals dd { margin-left: auto; }
  .odds-totals { border-top: 1px solid #40505b; margin: 0; padding-top: 8px; }
  .odds-totals div { padding: 3px 0; }
  .odds-totals dd { font-size: 13px; }
  .pool-math { font-size: 13px; color: #c3cfd5; }
  .pool-math summary { cursor: pointer; color: #e4edf3; }
  .pool-math table { width: 100%; border-collapse: collapse; margin: 10px 0; font-variant-numeric: tabular-nums; }
  .pool-math th, .pool-math td { text-align: right; padding: 5px 4px; border-bottom: 1px solid #40505b; }
  .pool-math th:first-child { text-align: left; }
  .pool-math p { margin: 9px 0; line-height: 1.55; }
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
