<template>
  <section class="research" @input.capture="boundNumber" @change.capture="boundNumber">
    <div class="play-area">
      <section v-if="openingStep !== 'playing'" :key="openingStep" class="opening-flow" aria-labelledby="opening-title">
        <small class="eyebrow">终极同盟 / 战前准备</small>
        <h2 id="opening-title">{{ { ban: '本局 Ban 位', map: '战前简报', pick: '确认自选干员' }[openingStep] }}</h2>
        <template v-if="openingStep === 'ban'">
          <div class="ban-toolbar">
            <button :aria-pressed="!manual" @click="manual = false">随机禁用</button>
            <button :aria-pressed="manual" @click="manual = true">指定 Ban</button>
            <FilterViewSwitch v-model="banView" />
          </div>
          <BanGroups v-if="manual" v-model="manualBans" :groups="availableBans" :view="banView" :limit="BAN_PER_GROUP" />
          <template v-else>
            <BanSummary v-if="drawnBans" :bans="drawnBans" :view="banView" />
            <p v-else role="alert">无法抽满 5 + 5，请减少必保项或跳过 Ban。</p>
            <details>
              <summary>必保盟约 · {{ protectedGroups.length }}</summary>
              <BanGroups v-model="protectedGroups" :groups="availableBans" :view="banView" />
            </details>
          </template>
          <details :key="manual">
            <summary>{{ manual ? `禁用干员 · ${previewBanned.size}` : `必保干员 · ${protectedNames.length}` }}</summary>
            <div class="pool-head">
              <input v-model.trim="openingQuery" type="search" aria-label="搜索干员或盟约" placeholder="搜索干员或盟约" />
            </div>
            <div class="operator-grid">
              <label v-for="name in openingNames" :key="name" :class="{ chosen: !manual && protectedNames.includes(name), excluded: manual }" :title="operatorInfo(openingPool[name])">
                <input v-if="!manual" v-model="protectedNames" :value="name" type="checkbox" />
                <img :src="getAvatarUrl(name)" alt="" loading="lazy" />
                <small>{{ openingPool[name].tier }}</small><span>{{ name }}</span>
              </label>
              <p v-if="!openingNames.length">没有匹配的干员</p>
            </div>
          </details>
          <footer class="opening-actions">
            <button type="button" @click="advanceToMap('skip')">跳过 Ban</button>
            <button v-if="!manual" @click="drawBans">重抽 Ban</button>
            <button class="primary" :disabled="!manual && !drawnBans" @click="advanceToMap(manual ? 'manual' : 'random')">{{ manual ? '确认指定 Ban' : '确认 Ban' }}</button>
          </footer>
        </template>
        <template v-else-if="openingStep === 'map'">
          <BanSummary :bans="openingBans" />
          <details v-if="openingBans.length">
            <summary>禁用干员（{{ bannedNames.size }}）</summary>
            <div class="brief-list"><span v-for="name in bannedNames" :key="name"><img :src="getAvatarUrl(name)" alt="" />{{ name }}</span></div>
          </details>
          <button v-if="banMode === 'random'" @click="drawBans(); advanceToMap('random')">重抽 Ban</button>
          <p class="opening-map">战场 #{{ fieldId }}</p>
          <select v-model="fieldId" aria-label="选择战场"><option v-for="field in fields" :key="field" :value="field">战场 #{{ field }}</option></select>
          <button @click="randomMap">重新随机地图</button>
          <img class="opening-map-preview" :src="mapPreview" :alt="`战场 #${fieldId} 地图`" />
          <footer class="opening-actions">
          <button type="button" @click="openingStep = 'ban'">返回 Ban 位</button>
          <button class="primary" type="button" @click="selfCandidates.length ? openingStep = 'pick' : startGame()">确认战场</button>
          </footer>
        </template>
        <template v-else>
          <p>战场 #{{ fieldId }} · {{ openingBans.length ? `已 Ban ${openingBans.length} 个盟约` : '已跳过 Ban' }}</p>
          <fieldset v-if="selfCandidates.length">
            <legend>本局自选干员（{{ pickedOperators.length }}/{{ pickLimit * 2 }}）</legend>
            <p class="side-note">从干员池已配置名单中选择，五阶、六阶各最多 {{ pickLimit }} 名。</p>
            <label v-for="op in selfCandidates" :key="op.name" class="opening-option">
              <input v-model="pickedOperators" :value="op.name" type="checkbox" :disabled="bannedNames.has(op.name) || (!pickedOperators.includes(op.name) && pickedTierCounts[op.tier] >= pickLimit)">
              <img :src="getAvatarUrl(op.name)" width="38" alt="" />{{ op.name }} · {{ op.tier }} 阶<span v-if="bannedNames.has(op.name)">（本局禁用）</span>
            </label>
          </fieldset>
          <button type="button" @click="openingStep = 'map'">返回战场</button>
          <button class="primary" type="button" @click="startGame">进入第 1 回合</button>
        </template>
      </section>
      <template v-else>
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
          @click="endRound"
        >
          {{
            finished
              ? "对局已结束"
              : round === 14
                ? "结算最终回合"
                : "结束本回合 →"
          }}
        </button>
        <button type="button" class="restart-game" @click="requestRestart">重新开局</button>
      </header>
      <section v-if="confirmRestart" class="restart-confirm" aria-label="确认重新开局">
        <strong>{{ archiveSnapshot() !== lastSaved ? '当前策略轴有未保存的操作。' : '确认重新开局？' }}</strong>
        <button type="button" @click="saveAndRestart">保存后重开</button>
        <button type="button" @click="emit('restart')">不保存重开</button>
        <button type="button" @click="confirmRestart = false">取消</button>
      </section>
      <div class="match-actions">
        <button :disabled="!canUndo" title="Ctrl + Z" @click="undo">撤销</button>
        <button :disabled="!canRedo" title="Ctrl + Y" @click="redo">重做</button>
        <button aria-haspopup="dialog" @click="matchDialog.showModal()">本局信息</button>
        <button v-if="pending" @click="rewardDialog.showModal()">待领取 {{ pending }}</button>
        <span v-if="units.length > visibleUnits.length || equipmentBag.length > BAG_LIMIT">溢出 {{ units.length - visibleUnits.length }} 名干员、{{ Math.max(0,equipmentBag.length - BAG_LIMIT) }} 件装备，回合结束清除</span>
        <button v-for="(item, i) in equipmentBag.slice(0,BAG_LIMIT)" :key="i" draggable="true" :title="item.name + ' · ' + itemEffect(item, equipments[item.name])" @dragstart="dragItem($event,'item',i)" @click="openEquipment()"><img :src="getEquipmentIconUrl(item.name)" :alt="item.name">{{ item.advanced ? '进' : '' }}</button>
      </div>
      <BattlefieldBoard
        :units="visibleUnits"
        :limit="deployLimit"
        :operators="baseOperators"
        @buy="buy"
        @equip="useItem"
        :field-id="fieldId"
        @equipment="openEquipment"
        @place="place"
        @withdraw="withdraw"
        @face="face"
        @sell="sell"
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
            装备包 {{ Math.min(BAG_LIMIT, equipmentBag.length) }}/5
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
                  ? itemEffect({name:shopEquipment}, equipments[shopEquipment])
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
              :draggable="!!name"
              :title="name ? operatorInfo(baseOperators[name]) : ''"
              @dragstart="dragItem($event,'shop',index)"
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
      </template>
      <div v-if="started || feedbackId" class="feedback" role="status" aria-live="polite" aria-atomic="true">
        <span :key="feedbackId">{{ message }}</span>
      </div>
    </div>
    <aside class="research-sidebar">
      <div class="sidebar-heading">
        <strong>研究工具</strong><small>{{ started ? `第 ${round} 回合` : "战前准备" }}</small>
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
          {{ tab.label }}<small v-if="tab.id === 'history'">{{ history.length }}</small>
        </button>
      </div>
      <div
        :id="`research-pane-${sidebarTab}`"
        :key="sidebarTab" class="sidebar-content"
        role="tabpanel"
        :aria-labelledby="`research-tab-${sidebarTab}`"
      >
        <div v-if="(started || archives.length) && (sidebarTab === 'history' || (sidebarTab === 'probability' && replayOdds))" class="odds-inputs timeline-controls">
          <label>对局记录<select v-model.number="archiveIndex" @change="cutoff = 0">
            <option :value="-1" :disabled="!started">{{ started ? "当前对局" : "先选择存档" }}</option>
            <option v-for="(item, index) in archives" :key="index" :value="index">
              {{ archiveName(item) }} · 第 {{ item.entries.at(-1).round }} 回合
            </option>
          </select></label>
          <label v-if="started || archive">统计到<select v-model.number="cutoff">
            <option :value="0">全部 · 第 {{ lastRound }} 回合</option>
            <option v-for="turn in lastRound" :key="turn" :value="turn">第 {{ turn }} 回合（含）</option>
          </select></label>
          <button v-if="sidebarTab === 'history' && started && !archive" type="button" @click="saveCurrentGame">保存策略轴</button>
        </div>
        <template v-if="sidebarTab === 'history'">
          <section v-if="!started && !archive" class="getting-started">
            <h3>开始一局研究</h3>
            <ol><li>设置 Ban，或跳过禁用。</li><li>确认战场和本局自选干员。</li><li>从商店招募干员，拖入地图部署。</li></ol>
            <p>这里会自动记录招募、刷新、资金变化和回合结束时的站位。</p>
            <button v-if="archives.length" @click="sidebarTab = 'archives'">查看本地存档</button>
          </section>

          <p v-if="archive" class="side-note">
            {{ archive.fieldId ? `战场 #${archive.fieldId} · ` : '' }}{{ archive.bans.length ? `本局 Ban：${archive.bans.join('、')}` : '本局无 Ban' }}
          </p>
          <form v-if="started && !archive" class="income-form" @submit.prevent="addIncome">
            <label for="extra-income">额外收入</label>
            <div>
              <input
                id="extra-income"
                v-model.number="extraIncome"
                :min="-maxAmount" :max="maxAmount"
                type="number"
                step="1"
                placeholder="增减资金"
              /><input v-model.trim="incomeNote" placeholder="备注（可选）" maxlength="60"><button type="submit">录入</button>
            </div>
          </form>
          <p v-if="started && !archive" class="side-note">
            回合收入 · {{ Object.entries(income).filter(([,value]) => value).map(([key,value]) => `${key} ${value}`).join(' / ') }}
          </p>
          <template v-if="started || archive">

            <p class="guide" v-if="!archive && round === 1">操作自动记录。点击回合标题可收起，保存后可在「存档管理」中复盘。</p>
            <div ref="historyPanel" class="history" :key="archiveIndex">
              <details v-for="(group, i) in timeline.rounds" :key="group.round" open>
                <summary>第 {{ group.round }} 回合 · {{ report.rounds[i].actions.length }} 条操作</summary>

                <ol>
                  <li v-for="(action, index) in report.rounds[i].actions" :key="index">{{ action }}</li>
                </ol>
                <TimelineBoard v-if="report.rounds[i].board" :board="report.rounds[i].board" />
                <div v-if="report.rounds[i].lines.length" class="round-state"><p v-for="line in report.rounds[i].lines" :key="line">{{ line }}</p></div>
              </details>
            </div>
            <section class="stats-block">
            <h3>累计统计 <small>截至第 {{ cutoff || lastRound }} 回合</small></h3>
            <table class="timeline-stats" aria-label="按商店阶数统计">
              <thead><tr><th>商店</th><th>主动 D（免费）</th><th>自动出牌</th><th>新看牌</th></tr></thead>
              <tbody><tr v-for="tier in timeline.tiers" :key="tier.level">
                <th>{{ tier.level }} 阶</th><td>{{ tier.paid + tier.free }}（{{ tier.free }}）</td>
                <td>{{ tier.automatic }}</td><td>{{ tier.shown }}</td>
              </tr></tbody>
            </table>
            <table class="timeline-stats" aria-label="按干员阶数统计">
              <thead><tr><th>干员阶数</th><th v-for="tier in 6" :key="tier">{{ tier }} 阶</th></tr></thead>
              <tbody><tr><th>新看牌</th><td v-for="(count, i) in timeline.operatorTiers" :key="i">{{ count }}</td></tr></tbody>
            </table>
            <small v-if="timeline.unknownTierCards" class="side-note">旧记录有 {{ timeline.unknownTierCards }} 张牌未记录干员阶数，已计入商店统计。</small>
            </section>
            <button type="button" @click="hypothetical = false; replayOdds = true; sidebarTab = 'probability'">按此策略轴计算听牌</button>
            <TimelineShare :report="report" />
          </template>
        </template>
        <template v-else-if="sidebarTab === 'archives'">
          <div class="pool-head"><h3>本地存档 · {{ archives.length }}</h3><button v-if="started" class="primary" @click="saveCurrentGame">保存当前对局</button></div>
          <p class="guide">复盘可随时查看。继续对局会载入保存时的进度。</p>
          <input v-if="archives.length" class="archive-query" type="search" v-model.trim="archiveQuery" placeholder="搜索名称、战场或日期" aria-label="搜索存档" />
          <p v-if="archives.length && !filteredArchives.length" class="side-note">没有匹配的存档</p>
          <p v-if="!archives.length" class="side-note">本版本还没有存档。在策略轴中点「保存策略轴」创建。</p>
          <ul class="archive-list">
            <li v-for="{item,index} in filteredArchives" :key="item.savedAt" :class="{ reviewing: index === archiveIndex }">
              <span class="archive-status">{{ item.checkpoint?.schema === 1 ? '可继续' : '仅复盘' }}</span>
              <form v-if="renameIndex === index" @submit.prevent="confirmArchiveRename(index)" @keydown.esc="renameIndex = -1">
                <input v-select-title v-model.trim="archiveTitle" aria-label="存档名称" required maxlength="60" />
                <button type="submit">保存名称</button>
                <button type="button" @click="renameIndex = -1">取消</button>
              </form>
              <strong v-else>{{ archiveName(item) }}</strong>
              <small>第 {{ item.entries.at(-1).round }} 回合 · {{ item.entries.length }} 条操作{{ item.fieldId ? ` · 战场 #${item.fieldId}` : '' }}</small>
              <small v-if="item.name">{{ formatSavedAt(item.savedAt) }}</small>
              <div v-if="deleteIndex === index">
                <span>删除后无法恢复，确定删除？</span>
                <button type="button" @click="confirmArchiveDelete(index)">确认删除</button>
                <button type="button" @click="deleteIndex = -1">取消</button>
              </div>
              <div v-else-if="renameIndex !== index">
                <button type="button" @click="openArchive(index); sidebarTab = 'history'">打开复盘</button>
                <button v-if="item.checkpoint?.schema === 1" class="primary" type="button" @click="continueGame(item)">继续对局</button>

                <button type="button" @click="deleteIndex = -1; renameIndex = index; archiveTitle = archiveName(item)">重命名</button>
                <button type="button" class="danger" @click="renameIndex = -1; deleteIndex = index">删除</button>
              </div>
            </li>
          </ul>
        </template>
        <template v-else-if="sidebarTab === 'settlement'">
          <p v-if="!started" class="side-note">进入第 1 回合后可校正结算。</p>
          <template v-else>
          <strong>盟约层数</strong> <FilterViewSwitch v-model="settlementView" />
          <CovenantFilterRow
            label=""
            :names="covenantStats.ordered"
            :activated="activeCovenants"
            :view-mode="settlementView"
          >
            <template #control="{ covenant: name }">
              <span v-if="settlementView === 'icon'" class="cov-label">{{ name }}</span>
              <span v-if="covenantStats.counts[name]" class="member-count">{{ covenantStats.counts[name] }}</span>
              <input
                :value="layers[name] || 0"
                :aria-label="name + '层数'"
                type="number"
                min="0"
                step="1"
                @change="updateLayers(name, $event)"
              />
              <small v-if="name === '奇迹'"
                >免费刷新
                {{ Number((miracleChanceAtLevel * 100).toFixed(2)) }}%{{
                  miracleActive ? " · 已保底" : ""
                }}</small
              >
              <small v-if="name === '远见'">每 10 层 +2 资金</small>
              <small v-if="name === '投资人'"
                >获得时 ×{{
                  investorTriggersAtLevel
                }}</small
              >
            </template>
          </CovenantFilterRow>
          <h3>本回合战斗叠层</h3>
          <label v-if="activeCovenants.乌萨斯" class="battle-effect">乌萨斯额外临时层数（击倒等）<input type="number" min="0" :value="battleCounts.temporary || 0" @change="setBattleCount('temporary', Number($event.target.value))"></label>
          <p class="side-note">
            默认触发至层数上限，可修改次数；结束回合时结算。战斗开始默认 1 次，其余无上限的特质默认 0
            次。
          </p>
          <label
            v-for="effect in battleEffects"
            :key="effect.key"
            class="battle-effect"
          >
            <strong>{{ effect.source ? `${effect.source} → ` : '' }}{{ effect.unit.name }}</strong><small>{{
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
        </template>
        <template v-else>
          <h3>听牌概率</h3>
          <label class="opening-option"><input v-model="replayOdds" type="checkbox" :disabled="!started && !archives.length">从策略轴带入</label>
          <label class="opening-option"><input v-model="hypothetical" type="checkbox" :disabled="!canHypothesize">假设 Ban</label>
          <p v-if="!canHypothesize" class="side-note">旧存档没有 Ban 前的名单，仍可按本局实际 Ban 复盘。</p>
          <p v-if="replayOdds" class="side-note">使用所选记录的主动 D 顺序和保底状态。队友占池按面板输入固定，历史买卖不代入。</p>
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
              >D 几次（最多 {{ maxRefreshes }}）<input
                v-model.number="refreshCount"
                :max="maxRefreshes"
                type="number"
                min="0"
                step="1"
                aria-label="D 几次" :title="`最多 ${maxRefreshes} 次`"
            /></label>
          </div>
          <template v-if="hypothetical">
            <p class="side-note">只改变本次计算，不影响模拟商店或存档。每组必须抽满 {{ BAN_PER_GROUP }} 个。</p>
            <details class="ban-requirements">
              <summary>必保干员（{{ requiredOperators.length }}）和盟约（{{ requiredCovenants.length }}）</summary>
              <button type="button" :disabled="!targets.length" @click="requireTargets">加入当前听牌目标</button>
              <p v-if="requiredOperators.length" class="required-operators">
                <button v-for="name in requiredOperators" :key="name" type="button" :aria-label="`移除必保干员 ${name}`" @click="requiredOperators = requiredOperators.filter(item => item !== name)">{{ name }} ×</button>
              </p>
              <label>搜索必保干员<input v-model.trim="requiredQuery" type="search" /></label>
              <div v-if="requiredQuery" class="required-operators">
                <label v-for="name in matchingRequirements" :key="name" class="opening-option">
                  <input v-model="requiredOperators" :value="name" type="checkbox" />{{ name }}
                </label>
                <span v-if="!matchingRequirements.length">无匹配干员</span>
              </div>
              <FilterViewSwitch v-model="banView" />
              <BanGroups v-model="requiredCovenants" :groups="availableBans" :view="banView" />
            </details>
            <div class="ban-controls">
              <button type="button" @click="randomizeHypothetical">随机假设 Ban</button>
              <label v-if="!replayOdds" class="opening-option"><input v-model="hypotheticalMiracle" type="checkbox" />奇迹保底</label>
            </div>
            <p v-if="hypotheticalError" class="ban-note" role="alert">{{ hypotheticalError }}</p>
          </template>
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
          <small v-if="!hypothetical || hypotheticalBans" class="side-note">
            {{ hypothetical ? '假设' : '实际' }} Ban：{{ oddsBans.join('、') || '无' }}
          </small>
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
                :max="remainingCopies(oddsOperators, oddsOwnUnits, {}, name)"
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
              hypothetical && !hypotheticalBans
                ? "请先生成合法的假设 Ban。"
                : replayOdds && !timeline.refreshes.length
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
            <p v-if="!replayOdds">当前商店牌库 <b>{{ tierPool.reduce((sum, n) => sum + n, 0) }} 张</b>，每刷 {{ SHOP_SLOTS[analysisLevel - 1] }} 栏。{{ hypothetical ? "已扣除录入的队友占池。" : "已扣除己方持有及录入的队友占池。" }}</p>
            <template v-if="odds && !replayOdds">
              <p>首刷至少买到一张 = 1 − 整刷都没出目标<br/><b>1 − {{ percent(odds.singleMiss) }} ≈ {{ percent(1 - odds.singleMiss) }}</b></p>
              <p v-if="!oddsMiracle">本刷有 {{ odds.targetCopies }} 张目标。从 {{ odds.total }} 张中抽 {{ Math.min(SHOP_SLOTS[analysisLevel - 1], odds.total) }} 张，全空概率 = C({{ odds.total - odds.targetCopies }}, {{ Math.min(SHOP_SLOTS[analysisLevel - 1], odds.total) }}) ÷ C({{ odds.total }}, {{ Math.min(SHOP_SLOTS[analysisLevel - 1], odds.total) }})。C 表示组合数。</p>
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
                  oddsOwnUnits,
                  oddsCopies,
                  oddsTeammateName,
                )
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
    <dialog ref="matchDialog" class="match-dialog" aria-labelledby="match-title" @click.self="matchDialog.close()">
      <header><strong id="match-title">本局信息 · 战场 #{{ fieldId }}</strong><button aria-label="关闭本局信息" @click="matchDialog.close()">×</button></header>
      <template v-if="started">
        <p>自选干员 · {{ pickedOperators.join('、') || '无' }}</p>
        <p>禁用干员 · {{ bannedNames.size }}</p>
        <div v-for="group in bannedGroups" :key="group.name" class="ban-members">
          <strong><img :src="getIconUrl(group.name)" alt="" />{{ group.name }}</strong>
          <div class="brief-list"><span v-for="name in group.members" :key="name"><img :src="getAvatarUrl(name)" alt="" />{{ name }}</span></div>
        </div>
        <footer class="guide">D 刷新 · F 升级 · L 冻结 / 解冻</footer>
      </template>
    </dialog>
    <dialog
      ref="equipmentDialog"
      class="equipment-dialog"
      aria-labelledby="equipment-title" @close="replacement = null"
    >
      <header>
        <h2 id="equipment-title">装备包 · {{ equipmentBag.length }} 件</h2>
        <button aria-label="关闭装备包" @click="equipmentDialog.close()">
          ×
        </button>
      </header>
      <p class="side-note">
        选择干员后穿戴，每人最多两件且不可同名。满槽时需销毁一件才能替换，消耗品也需要空槽。出售或晋升合并时返还多余装备；战斗装备效果仅作展示。
      </p>
      <label class="equipment-target"
        >穿戴干员
        <select v-model="equipmentTargetId" aria-label="穿戴干员">
          <option :value="null" disabled>请选择干员</option>
          <option v-for="unit in visibleUnits" :key="unit.id" :value="unit.id">
            {{ unit.name }} #{{ unit.id }}{{ unit.copies === 3 ? " · 精锐" : ""
            }}{{ unit.x === undefined ? " · 整备区" : " · 已部署" }}
          </option>
        </select>
      </label>
      <div v-if="equipmentTarget" class="worn-equipment">
        <span v-for="name in equipmentTarget.equipments" :key="name" :title="equipmentTarget.advanced?.includes(name) ? equipments[name].advanced : equipments[name].base">{{ name }}{{ equipmentTarget.advanced?.includes(name) ? ' · 进阶' : '' }}</span>
        <p v-for="combined in combinedEquipment" :key="combined.name">
          组合效果：{{ combined.name }}
        </p>
      </div>
      <p class="side-note" role="status">{{ message }}</p>
      <p v-if="!equipmentBag.length" class="side-note">
        暂无装备，从商店最左侧装备栏购买。
      </p>
      <ul class="equipment-inventory">
              <li v-for="(item,index) in equipmentBag.slice(0,BAG_LIMIT)" :key="index">
          <img :src="getEquipmentIconUrl(item.name)" alt="">
          <div>
            <strong>{{ item.name }} ×1</strong><small>{{ item.advanced ? '进阶' : '初始' }} · {{ TIERS[equipments[item.name].tier - 1] }} 阶</small>
            <p>{{ itemEffect(item, equipments[item.name]) }}</p>
            <p v-if="item.name === '定期存折'">当前可取 {{ item.balance || 0 }} 资金</p>
            <p v-if="!item.advanced && equipments[item.name].advanced && equipments[item.name].advanced !== equipments[item.name].base">进阶后 · {{ equipments[item.name].advanced }}</p>
            <template v-if="replacement === index">
              <button v-for="(old,slot) in equipmentTarget.equipments" :key="old" @click="equip(equipmentTargetId,index,slot); replacement = null">销毁并替换 {{ old }}</button>
              <button @click="replacement = null">取消</button>
            </template>
          </div>
          <button :disabled="!equipmentTarget" :aria-label="`穿戴 ${item.name}`" @click="useItem(equipmentTargetId,index)">{{ itemEffect(item,equipments[item.name]).startsWith('装备时') ? '使用' : '穿戴' }}</button>
          <button @click="destroy(index); replacement = null">销毁</button>
        </li>
      </ul>
    </dialog>
    <dialog
      ref="rewardDialog"
      class="reward-dialog"
      aria-labelledby="reward-title"
      @cancel="replacement = null"
    >
      <button @click="rewardDialog.close()">稍后领取</button>
      <p role="status">{{ message }}</p>
      <section v-if="equipmentRewards.length" class="reward">
        <h2 id="reward-title">免费选择装备 · 还可领取 {{ equipmentRewards[0].remaining }} 件</h2>
        <div><button v-for="(name,index) in equipmentRewards[0].choices" :key="index" :title="equipments[name].base" @click="takeEquipment(index)"><img :src="getEquipmentIconUrl(name)" alt="">{{ name }}</button></div>
      </section>
      <section v-else-if="rewards.length" class="reward">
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
  import TimelineBoard from './TimelineBoard.vue';
  import { computed, ref, toRef, watch, onMounted, onUnmounted } from "vue";
  import { BAG_LIMIT, itemEffect } from '@/features/research/domain/simulationItems.js';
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
  import { CovenantFilterRow, isBannedByCovenants } from "@/features/roster";
  import { getCovenantsByGroup } from "@/entities/covenant";
  import { getAvatarUrl, getEquipmentIconUrl, getIconUrl } from "@/shared/lib/assets.js";
  import { getCombinedEquipments } from "@/features/equipment";
  import { BATTLEFIELDS } from "@/features/research/domain/battlefields.js";
  import { BAN_PER_GROUP, banCandidates, operatorPoolAfterBans, sampleBans } from "@/features/research/domain/matchBans.js";

  import { getGameVersion } from '@/data/versions.js';
  import BanSummary from './BanSummary.vue';
  import BanGroups from '@/features/research/components/BanGroups.vue';
  import TimelineShare from './TimelineShare.vue';
  import { makeReport } from '../domain/timelineReport.js';
  const props = defineProps({
    initialArchive: Object,
    active: { type: Boolean, default: true },
    versionId: { type: String, default: "guicheng" },
    selfCandidates: { type: Array, default: () => [] },
    operators: { type: Object, required: true },
    equipments: { type: Object, required: true },
    banStrategy: { type: String, default: "core" },
    covenants: { type: Object, default: () => ({}) },
  });
  const emit = defineEmits(["restart"]);
  const openingStep = ref("ban");
  const matchDialog = ref(null);
  const drawnBans = ref(null);
  const openingBans = ref([]);
  const started = computed(() => openingStep.value === "playing");
  const fieldId = ref("");
  const mapPreview = computed(() => `${import.meta.env.BASE_URL}resource/battlefields/field-${fieldId.value}.png`);
  const availableBans = computed(() => banCandidates(props));
  const banRules = computed(() => ({ coreCovenants: getCovenantsByGroup(props, "core"), strategy: props.banStrategy }));
  const matchBanState = computed(() => ({ ...banRules.value, banned: openingBans.value }));

  const fields = Object.keys(BATTLEFIELDS).sort();
  const protectedGroups = ref([]), protectedNames = ref([]), manualBans = ref([]);
  const openingQuery = ref(''), banMode = ref('');
  const manual = ref(false), banView = ref('icon');
  watch(manual, () => { openingQuery.value = ''; });
  const pickLimit = computed(() => getGameVersion(props.versionId).selfPickPerTier);
  const previewBanned = computed(() => new Set(Object.keys(openingPool.value).filter(name => isBannedByCovenants(openingPool.value[name].covenants ?? [], { ...banRules.value, banned: manualBans.value }))));
  const openingNames = computed(() => (manual.value ? [...previewBanned.value] : Object.keys(openingPool.value)).filter(name => name.includes(openingQuery.value) || openingPool.value[name].covenants?.some(c => c.includes(openingQuery.value))).sort((a,b) => TIERS.indexOf(openingPool.value[a].tier) - TIERS.indexOf(openingPool.value[b].tier)));
  const openingPool = computed(() => ({ ...props.operators, ...Object.fromEntries(props.selfCandidates.map(op => [op.name, op])) }));
  const bannedNames = computed(() => new Set(Object.keys(openingPool.value).filter(name => isBannedByCovenants(openingPool.value[name].covenants ?? [], matchBanState.value))));
  watch(openingPool, pool => {
    if (started.value) return;
    protectedNames.value = protectedNames.value.filter(name => name in pool);
    pickedOperators.value = pickedOperators.value.filter(name => props.selfCandidates.some(op => op.name === name));
  });
  function randomMap() { fieldId.value = fields[Math.floor(Math.random() * fields.length)]; }
  const bannedGroups = computed(() => {
    // 多盟约干员只列一次，优先归到被禁用的阵营。
    const groups = availableBans.value.flat().filter(name => openingBans.value.includes(name))
      .map(name => ({ name, members: [] }));
    for (const op of bannedNames.value) {
      groups.find(group => openingPool.value[op].covenants.includes(group.name)).members.push(op);
    }
    return groups;
  });
  function drawBans() {
    drawnBans.value = sampleBans(availableBans.value, banRules.value, openingPool.value, {
      requiredOperators: protectedNames.value, requiredCovenants: protectedGroups.value,
    });
  }
  watch([availableBans, banRules, protectedNames, protectedGroups], () => {
    if (!props.initialArchive && openingStep.value === 'ban') drawBans();
  }, { immediate: true });
  function advanceToMap(mode) {
    openingBans.value = mode === 'skip' ? [] : mode === 'manual' ? [...manualBans.value] : drawnBans.value;
    pickedOperators.value = pickedOperators.value.filter(name => {
      const op = props.selfCandidates.find(item => item.name === name);
      return op && !isBannedByCovenants(op.covenants, matchBanState.value);
    });
    banMode.value = mode;
    if (!fieldId.value) randomMap();
    openingStep.value = "map";
  }
  function startGame() {
    lockedOperators.value = baseOperators.value;
    start();
    openingStep.value = "playing";
    openArchive(-1);
    replayOdds.value = false;
    sidebarTab.value = "history";
  }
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
  const eligibleOperators = computed(() => operatorPoolAfterBans(baseOperators.value, matchBanState.value));
  const {
    start, checkpoint, resume, roundSnapshot,
    finished,
    layers,
    activeCovenants, covenantStats,
    investorTriggersAtLevel,
    miracleChanceAtLevel,
    freeRefreshes,
    refreshPrice,
    purchasePrice,
    canPromote,
    battleEffects, battleCounts,
    setBattleCount,
    setLayers,
    equip,
    visibleUnits, deployLimit, income, incomeNote, equipmentRewards, destroy, takeEquipment,
    undo, redo, canUndo, canRedo, place, withdraw, face,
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
    history,
    message,
    feedbackId,
    cost,
    notify,
    toggleFreeze,
    addIncome,
    upgrade,
    refresh,
    buy,
    buyEquipment,
    takeReward,
    sell,
    nextRound,
  } = useSimulation(
    eligibleOperators,
    toRef(props, "equipments"),
    toRef(props, "covenants"),
    { deferStart: true, selfNames: pickedOperators },
  );
  const { archives, archiveIndex, archive, cutoff, lastRound, timeline, openArchive, saveArchive, renameArchive, deleteArchive } = useStrategyArchive(props.versionId, history);
  const formatSavedAt = (date) => new Intl.DateTimeFormat("zh-CN", { dateStyle: "short", timeStyle: "medium" }).format(date);
  const archiveName = (item) => item.name || `对局 ${formatSavedAt(item.savedAt)}`;
  const archiveQuery = ref('');
  const filteredArchives = computed(() => archives.value.map((item,index) => ({item,index})).filter(({item}) => `${archiveName(item)} #${item.fieldId} ${formatSavedAt(item.savedAt)}`.toLowerCase().includes(archiveQuery.value.toLowerCase())));
  const confirmRestart = ref(false);
  const lastSaved = ref("");
  const vSelectTitle = { mounted(input) { input.focus(); input.select(); } };
  const renameIndex = ref(-1);
  const deleteIndex = ref(-1);
  const archiveTitle = ref("");
  function archiveSnapshot() {
    return JSON.stringify({
      checkpoint: finished.value ? undefined : checkpoint(),
      current: finished.value ? undefined : roundSnapshot(),
      picked: pickedOperators.value,
      selfData: Object.fromEntries(pickedOperators.value.map(name => [name, baseOperators.value[name]])),
      bans: openingBans.value,
      fieldId: fieldId.value,
      excludedOperators: Object.fromEntries(Object.entries(baseOperators.value)
        .filter(([name]) => !(name in eligibleOperators.value))
        .map(([name, op]) => [name, { tier: op.tier, covenants: op.covenants }])),
      operators: Object.fromEntries(Object.entries(eligibleOperators.value).map(([name, op]) => [name, { tier: op.tier, covenants: op.covenants }])),
      teammateCopies: currentCopies.value,
      entries: history.value,
    });
  }
  function saveCurrentGame() {
    const snapshot = archiveSnapshot();
    const saved = saveArchive(snapshot);
    if (saved) {
      lastSaved.value = snapshot;
      renameIndex.value = deleteIndex.value = -1;
      archiveQuery.value = '';
    }
    notify(saved ? "已保存策略轴" : "无法保存策略轴，请检查浏览器存储空间");
    return saved;
  }
  function requestRestart() {
    confirmRestart.value = true;
  }
  function saveAndRestart() {
    if (saveCurrentGame()) emit("restart");
  }
  function confirmArchiveRename(index) {
    if (!archiveTitle.value) return;
    if (renameArchive(index, archiveTitle.value)) renameIndex.value = -1;
    else notify("无法重命名存档，请检查浏览器存储空间");
  }
  function confirmArchiveDelete(index) {
    if (deleteArchive(index)) deleteIndex.value = -1;
    else notify("无法删除存档，请检查浏览器存储空间");
  }
  const equipmentDialog = ref(null);
  const equipmentTargetId = ref(null);
  const equipmentTarget = computed(() =>
    visibleUnits.value.find((unit) => unit.id === equipmentTargetId.value),
  );
  const combinedEquipment = computed(() =>
    getCombinedEquipments(equipmentTarget.value?.equipments, {
      equipments: props.equipments,
    }),
  );
  function openEquipment(id) {
    equipmentTargetId.value =
      id ?? equipmentTarget.value?.id ?? visibleUnits.value[0]?.id ?? null;
    equipmentDialog.value.showModal();
  }
  const replacement = ref(null);
  watch(equipmentTargetId, () => { replacement.value = null; }, { flush: 'sync' });
  function useItem(id, index) {
    const item = equipmentBag.value[index];
    const unit = visibleUnits.value.find(u => u.id === id);
    if (!item || !unit) return;
    replacement.value = null;
    if (unit.equipments?.length === 2 && !itemEffect(item, props.equipments[item.name]).startsWith('装备时')) {
      if (!equipmentDialog.value.open) openEquipment(id);
      replacement.value = index;
    } else equip(id, index);
  }
  const rewardDialog = ref(null);
  const pending = computed(() => rewards.value.length + equipmentRewards.value.length);
  watch(pending, count => {
    if (count && !rewardDialog.value.open) {
      if (equipmentDialog.value.open) equipmentDialog.value.close();
      rewardDialog.value.showModal();
    } else if (!count && rewardDialog.value.open) rewardDialog.value.close();
  }, { flush: 'post' });
  function endRound() {
    if (pending.value && !window.confirm('还有未领取的奖励，仍要结束本回合吗？')) return;
    nextRound(fieldId.value);
  }
  function dragItem(event, type, index) {
    event.dataTransfer.setData(`application/x-research-${type}`, String(index));
  }
  function operatorInfo(op) {
    return [...(op.covenants || []), ...(op.traits || []).map(t => t.description)].join(' · ');
  }
  const sidebarTabs = [
    { id: "history", label: "策略轴" },
    { id: "archives", label: "存档管理" },
    { id: "settlement", label: "结算" },
    { id: "probability", label: "听牌概率" },
  ];
  const sidebarTab = ref("history");
  const historyPanel = ref(null);
  watch([historyPanel, () => history.value.length, () => history.value.at(-1)?.action], ([panel]) => {
    if (panel && !archive.value && !cutoff.value) {
      const latest = panel.querySelector('details:last-child li:last-child');
      if (latest?.offsetHeight) panel.scrollTop += latest.getBoundingClientRect().bottom - panel.getBoundingClientRect().bottom + 8;
    }
  }, { flush: 'post' });
  const replayOdds = ref(false);
  const hypothetical = ref(false);
  const hypotheticalBans = ref(null);
  const hypotheticalError = ref("");
  const hypotheticalMiracle = ref(false);
  const requiredOperators = ref([]);
  const requiredCovenants = ref([]);
  const requiredQuery = ref("");
  const targets = ref([]);
  const currentCopies = ref({});
  const report = computed(() => makeReport(props.versionId, timeline.value, archive.value ?? {
    fieldId: fieldId.value, bans: openingBans.value, picked: pickedOperators.value,
    current: finished.value ? undefined : roundSnapshot(),
  }));
  function continueGame(item) {
    if (!fields.includes(item.fieldId)) {
      notify('战场数据已变更，仅可复盘');
      return;
    }
    if (!started.value || window.confirm('继续此存档将替换当前对局，未保存的进度会丢失。继续吗？')) emit('restart', item);
  }
  const replayCopies = ref({});
  const replayArchive = computed(() => replayOdds.value ? archive.value : undefined);
  const liveBase = computed(() => started.value ? baseOperators.value : props.operators);
  const scenarioBase = computed(() => {
    if (!replayArchive.value) return liveBase.value;
    const { operators, excludedOperators } = replayArchive.value;
    return excludedOperators && { ...operators, ...excludedOperators };
  });
  const canHypothesize = computed(() => Boolean(scenarioBase.value));
  const actualBans = computed(() => replayArchive.value?.bans ?? (started.value ? openingBans.value : []));
  const oddsBans = computed(() => hypothetical.value ? hypotheticalBans.value ?? [] : actualBans.value);
  const oddsOperators = computed(() => hypothetical.value && canHypothesize.value
    ? operatorPoolAfterBans(scenarioBase.value, { ...banRules.value, banned: oddsBans.value })
    : replayArchive.value?.operators ?? (started.value ? eligibleOperators.value : liveBase.value));
  const matchingRequirements = computed(() => Object.keys(scenarioBase.value ?? {}).filter(name =>
    name.toLowerCase().includes(requiredQuery.value.toLowerCase()),
  ));
  function requireTargets() {
    requiredOperators.value = [...new Set([...requiredOperators.value, ...targets.value])];
  }
  function randomizeHypothetical() {
    hypotheticalBans.value = sampleBans(availableBans.value, banRules.value, scenarioBase.value, {
      requiredOperators: requiredOperators.value,
      requiredCovenants: requiredCovenants.value,
    });
    hypotheticalError.value = hypotheticalBans.value ? "" : "没有满足必保条件的 5 + 5 Ban 组合，请减少必保项。";
  }
  watch(scenarioBase, base => {
    if (!base) hypothetical.value = false;
    requiredOperators.value = requiredOperators.value.filter(name => name in (base ?? {}));
  });
  watch([scenarioBase, requiredOperators, requiredCovenants], () => {
    hypotheticalBans.value = null;
    hypotheticalError.value = "";
  });
  watch(replayOdds, enabled => {
    if (enabled && !started.value && !archive.value && archives.value.length) openArchive(0);
  });
  watch([replayOdds, replayArchive], () => {
    replayCopies.value = { ...(replayArchive.value?.teammateCopies ?? currentCopies.value) };
  });
  const oddsCopies = computed(() => replayOdds.value ? replayCopies.value : currentCopies.value);
  const oddsOwnUnits = computed(() => replayOdds.value || hypothetical.value ? [] : units.value);
  const operatorNames = computed(() => Object.keys(oddsOperators.value));
  const teammateEntries = computed(() => Object.entries(oddsCopies.value).filter(([name, count]) => count > 0 && name in oddsOperators.value));
  const teammateSelection = ref("");
  const oddsTeammateName = computed({
    get: () => operatorNames.value.includes(teammateSelection.value) ? teammateSelection.value : operatorNames.value[0],
    set: (name) => { teammateSelection.value = name; },
  });
  const oddsTeammateAmount = ref(0);
  watch([oddsTeammateName, () => oddsCopies.value[oddsTeammateName.value] || 0], ([, count]) => {
    oddsTeammateAmount.value = count;
  });
  const oddsMaxCopies = computed(() => oddsTeammateName.value
    ? remainingCopies(oddsOperators.value, oddsOwnUnits.value, {}, oddsTeammateName.value) : 0);
  function setOddsCopies(name, amount) {
    const max = remainingCopies(oddsOperators.value, oddsOwnUnits.value, {}, name);
    if (!Number.isInteger(amount) || amount < 0 || amount > max) return notify(`队友占池请输入 0～${max} 的整数`);
    oddsCopies.value[name] = amount;
  }
  function updateOtherCopies() {
    setOddsCopies(oddsTeammateName.value, oddsTeammateAmount.value);
    oddsTeammateAmount.value = oddsCopies.value[oddsTeammateName.value] || 0;
  }
  const previewLevel = ref(0);
  const analysisLevel = computed(() => replayOdds.value
    ? Math.max(1, ...timeline.value.refreshes.map(draw => draw.level))
    : previewLevel.value || level.value);
  const maxRefreshes = 100;
  const maxAmount = 9999;
  function boundNumber({ target }) {
    if (target.type !== 'number' || !target.value) return;
    const limit = Number(target.max || maxAmount);
    const minimum = Number(target.min || 0);
    if (target.valueAsNumber > limit) target.value = String(limit);
    if (target.valueAsNumber < minimum) target.value = String(minimum);
  }
  const refreshCount = ref(1);
  watch(oddsOperators, allowed => {
    targets.value = targets.value.filter(name => name in allowed);
  });
  const pool = computed(() => shopPool(oddsOperators.value, oddsOwnUnits.value, oddsCopies.value, analysisLevel.value));
  const oddsMiracle = computed(() => hypothetical.value ? hypotheticalMiracle.value : miracleActive.value);
  const targetQuery = ref("");
  const targetTier = ref("");
  const targetGroups = ref({ core: "", additional: "" });
  function toggleTargetGroup(group, name) {
    targetGroups.value[group] = targetGroups.value[group] === name ? "" : name;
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
    hypothetical.value && !hypotheticalBans.value ? null : replayOdds.value
      ? (targets.value.length && timeline.value.refreshes.length ? timelineOdds(pool.value, targets.value, timeline.value.refreshes) : null)
      : targets.value.length &&
    Number.isSafeInteger(refreshCount.value) &&
    refreshCount.value >= 0 && refreshCount.value <= maxRefreshes
      ? listeningOdds(
          pool.value,
          analysisLevel.value,
          targets.value,
          refreshCount.value,
          oddsMiracle.value,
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
  const settlementGroups = [
    { id: "core", label: "阵营" },
    { id: "additional", label: "盟约" },
  ];
  function updateLayers(name, event) {
    setLayers(name, event.target.valueAsNumber);
    event.target.value = layers.value[name] || 0;
  }
  function shortcut(event) {
    if (!props.active || !started.value || event.defaultPrevented || event.isComposing || event.altKey || event.repeat || event.target.closest?.('input,textarea,select,[contenteditable=true]')) return;
    if (event.key === 'Escape') { confirmRestart.value = false; replacement.value = null; return; }
    if (matchDialog.value.open || confirmRestart.value || equipmentDialog.value.open || rewardDialog.value.open) return;
    if (event.shiftKey) return;
    const commands = event.ctrlKey || event.metaKey ? { z: undo, y: redo } : { d: refresh, f: upgrade, l: toggleFreeze };
    const command = commands[event.key.toLowerCase()];
    if (command) { event.preventDefault(); command(); }
  }
  onMounted(() => window.addEventListener('keydown', shortcut));
  onUnmounted(() => window.removeEventListener('keydown', shortcut));
  if (props.initialArchive) {
    const item = props.initialArchive;
    fieldId.value = item.fieldId;
    openingBans.value = [...item.bans];
    pickedOperators.value = [...item.picked];
    lockedOperators.value = { ...props.operators, ...item.selfData };
    currentCopies.value = { ...item.teammateCopies };
    resume(item.checkpoint, item.entries);
    openingStep.value = 'playing';
    lastSaved.value = archiveSnapshot();
    notify(`已恢复第 ${round.value} 回合`);
  }
</script>

<style scoped>
  .icon-filter-row {
    margin: 6px 0 12px;
  }
  .icon-filter-row input {
    width: 90%;
    text-align: center;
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
    background: #1b1b1b;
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
    flex-wrap: wrap;
    gap: 8px;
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
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  button,
  input,
  select {
    font: inherit;
    color: inherit;
    background: #292929;
    border: 1px solid #454545;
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
    border-color: #ffcf00;
    background: #393939;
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
    outline: 2px solid #ffcf00;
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
    border: 1px solid #404040;
    background: #1e1e1e;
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
    color: #aaa;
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
    background: #ffcf00;
    color:#151515;
    font-weight:600;
    border-color: #ffcf00;
  }
  .shop {
    border: 1px solid #3b3b3b;
    background: #1b1b1b;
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
    background: #ffcf00;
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
    background: #303030;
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
    background: #303030;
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
    box-shadow: 0 0 0 1px #ffcf00;
  }
  .tier,
  .price {
    position: absolute;
    top: 5px;
    padding: 2px 6px;
    border-radius: 4px;
    background: #151515ee;
  }
  .tier {
    left: 5px;
    color: #ddd;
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
    background: #151515ee;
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
    color: #bcbcbc;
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
    color: #eee;
    background: #242424;
    border-left: 3px solid #ffcf00;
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
    border: 1px solid #383838;
    background: #191919;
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
    border-bottom: 1px solid #383838;
    padding: 0 8px;
    gap: 2px;
  }
  .sidebar-tabs button {
    flex: 1;
    padding: 9px 4px;
    border: 0;
    border-bottom: 2px solid transparent;
    background: transparent;
    color: #aaa;
    border-radius: 0;
    font-size: 12px;
    white-space: nowrap;
  }
  .sidebar-tabs button[aria-selected="true"] {
    color: #ffcf00;
    border-bottom-color: #ffcf00;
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
  .match-actions { display:flex; flex-wrap:wrap; align-items:center; gap:6px; font-size:13px; }
  .match-actions button { padding: 3px 7px; }
  .match-actions button[draggable] { cursor:grab; padding:0 4px; }
  .match-actions img { width:26px; height:26px; vertical-align:middle; }
  .match-dialog { width:min(620px,94vw); max-height:80dvh; padding:0 16px; background:#191919; color:#eee; border:1px solid #494949; border-radius:8px; }
  .match-dialog::backdrop { background:#000a; }
  .match-dialog header { position:sticky; top:0; background:#191919; display:flex; align-items:center; justify-content:space-between; padding:12px 0; border-bottom:2px solid #ffcf00; }
  .match-dialog p,.match-dialog footer { margin:12px 0; }
  .ban-members { display:grid; grid-template-columns:100px 1fr; gap:8px; align-items:center; border-top:1px solid #363636; font-size:13px; min-height:42px; }
  .ban-members strong { display:flex; align-items:center; gap:6px; color:#ffdb54; }
  .ban-members strong img { width:24px; }
  .ban-members .brief-list { max-height:none; }
  .opening-flow, .restart-confirm { background:#191919; border:1px solid #373737; padding:18px; border-radius:8px; }
  .opening-flow { min-height:0; overflow-y:auto; scrollbar-width:thin; flex:1; padding-bottom:0; }
  .opening-flow h2 { font-size:21px; margin:5px 0 16px; }
  .eyebrow,.cov-label { color:#ffcf00; font-size:12px; }
  .opening-flow details,.opening-flow fieldset:not(.ban-group) { padding:10px; margin:10px 0; border:1px solid #383838; border-radius:6px; }
  .opening-flow summary,.history summary { cursor:pointer; }
  .opening-flow button,.opening-flow input[type=search],.archive-list button,.archive-query { border-color:#454545; background:#292929; }
  .opening-flow button { margin:2px; }
  .ban-toolbar,.pool-head,.opening-actions,.archive-list li > div,.archive-list form { display:flex; align-items:center; flex-wrap:wrap; gap:6px; }
  .pool-head { justify-content:space-between; margin:14px 0 10px; }
  .pool-head h3 { margin:0; }
  .pool-head input { width:200px; max-width:100%; }
  .ban-toolbar .view-switch { margin-left:auto; }
  .opening-flow button[aria-pressed=true], .research button.primary { color:#151515; background:#ffcf00; border-color:#ffcf00; font-weight:600; }
  .guide { font-size:12px; line-height:1.6; color:#aaa; margin:10px 0; }
  .operator-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(71px,1fr)); gap:7px; }
  .operator-grid label { position:relative; background:#252525; cursor:pointer; border:1px solid #383838; border-radius:5px; overflow:hidden; text-align:center; }
  .operator-grid input { position:absolute; opacity:0; }
  .operator-grid label:is(.chosen,:focus-within,:hover) { color:#ffcf00; border-color:#ffcf00; }
  .operator-grid .chosen::after,.operator-grid .excluded::after { content:'✓'; position:absolute; right:0; top:0; padding:2px 5px; color:#111; background:#ffcf00; }
  .operator-grid .excluded::after { content:'禁'; background:#ff7878; }
  .operator-grid .excluded img { filter:grayscale(1); opacity:.45; }
  .operator-grid img { display:block; width:100%; aspect-ratio:1; object-fit:cover; }
  .operator-grid small { position:absolute; top:0; left:0; background:#111d; padding:2px 5px; }
  .operator-grid span { display:block; font-size:12px; padding:4px 1px; white-space:nowrap; text-overflow:ellipsis; overflow:hidden; }
  .opening-actions { position:sticky; bottom:0; padding:10px 0; background:#191919fa; border-top:1px solid #444; justify-content:flex-end; }
  .opening-actions [role=alert],.archive-list button.danger { color:#ff9191; }
  .brief-list { display:flex; gap:8px; flex-wrap:wrap; margin:8px 0; max-height:175px; overflow:auto; }
  .brief-list span { display:flex; align-items:center; gap:5px; }
  .brief-list img { width:32px; }
  .opening-map-preview { display:block; max-width:min(100%,480px); max-height:220px; margin:12px 0; }
  .archive-query { width:100%; }
  .archive-list { padding:0; list-style:none; }
  .archive-list li,.stats-block { padding:12px; margin-top:10px; background:#202020; border:1px solid #404040; border-radius:7px; overflow-wrap:anywhere; }
  .archive-status { float:right; color:#ffda57; font-size:11px; margin-left:6px; }
  .archive-list small { display:block; font-size:12px; color:#aaa; margin:5px 0; }
  .archive-list li > div { margin-top:10px; }
  .archive-list button { font-size:12px; padding:6px 8px; }
  .archive-list input { min-width:85px; width:0; flex:1; }
  .archive-list .reviewing { border-color:#ffcf00; }
  .history details { margin-top:10px; border-bottom:1px solid #383838; padding-bottom:10px; }
  .history summary { color:#ffdb65; margin-bottom:6px; font-weight:600; }
  .history li:last-child { color:#fff; }
  .round-state { background:#ffffff08; border-radius:4px; padding:6px 9px; margin-top:6px; }
  .round-state p { margin:0; color:#aaa; font-size:12px; line-height:1.55; }
  .stats-block { margin:22px 0 12px; border-top:3px solid #ffcf00; }
  .stats-block h3 { display:flex; align-items:center; justify-content:space-between; margin:0; }
  .stats-block small { font-size:11px; color:#aaa; font-weight:400; }
  .timeline-stats :is(th,td) { padding:4px 1px; }
  .timeline-stats tbody tr:nth-child(odd) { background:#ffffff07; }
  .timeline-stats thead { color:#d5ba65; }

  .icon-filter-row input { padding:4px 1px; }
  @media(max-width:1024px) { .opening-flow { max-height:75vh; flex:auto; } }
  .timeline-stats { width: 100%; margin: 0.75rem 0; text-align: center; font-size: 0.85rem; }
  .sidebar-content .timeline-controls { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1fr) auto; margin:0 0 10px; align-items:end; }
  .timeline-controls label { min-width:0; }
  .timeline-controls select { width:100%; margin-top:4px; text-overflow:ellipsis; }
  .timeline-controls button { white-space:nowrap; padding:7px 6px; }
  .getting-started { color:#bdbdbd; line-height:1.7; }
  .getting-started h3 { color:#fff; }
  .getting-started ol { padding-left:20px; }
  .getting-started li { padding:4px 0; }
  .getting-started li::marker { color:#ffcf00; }
  .getting-started button { margin-top:14px; }
  .sidebar-content :deep(.share button) { background:#292929; color:#eee; border:1px solid #454545; padding:7px 10px; border-radius:5px; cursor:pointer; }
  .sidebar-content :deep(.share button:hover) { border-color:#ffcf00; }
  .history { max-height:clamp(200px,32vh,430px); overflow:auto; scrollbar-width:thin; }
  .history details[open] summary { position:sticky; top:0; background:#191919; padding:4px 0; }
  .icon-filter-row :deep(.control-item) { position:relative; border-color:#393939; }
  .icon-filter-row :deep(.control-item.active) { background:#332f1d; border-color:#dcbf44; }
  .member-count { position:absolute; right:3px; top:2px; color:#eee; font-size:11px; }
  .icon-filter-row :deep(.control-item:not(.active)) .cov-label { color:#929292; }
  .opening-option input[type=checkbox], .operator-grid input { width:auto; accent-color:#ffcf00; }
  .opening-flow .opening-option { border:1px solid #444; border-radius:5px; padding:5px; background:#252525; }
  .opening-option:has(:checked) { border-color:#ffcf00; }
  .opening-option:has(:disabled) { opacity:.55; }
  .research button:is(.primary,.refresh-button,.next-round):hover:enabled { background:#ffe268; color:#151515; }
  .opening-option { display: inline-flex; align-items: center; gap: 0.35rem; margin: 0.25rem 0.55rem 0.25rem 0; }
  .required-operators { max-height: 12rem; overflow: auto; }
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
  .count-grid strong { color: #ffcf00; font-size: 20px; }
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
      overflow:visible;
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
    .summary, .section-head {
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
