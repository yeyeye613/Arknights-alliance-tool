# 架构

纯前端单页应用：没有后端与账号，业务数据是打包进产物的 JSON，用户数据（编队、合集、偏好、自选干员、策略轴存档）只存在浏览器 `localStorage`，跨设备交流靠自研分享码。部署为 GitHub Pages 静态站点，子路径 `/Arknights-alliance-tool/`；无路由，面板靠标签页切换。

## 目录

| 路径 | 职责 |
| --- | --- |
| `app` | 组合根。`App.vue` 持有跨面板状态并实例化全部 composable；`main.ts` 挂载、注册 Service Worker |
| `features/*` | 按功能切分，每个 feature 内自带 `components` / `composables` / `domain` / `tests` 与一个 `index.ts` 桶 |
| `entities` | 跨 feature 的类型与访问器（干员 / 盟约 / 装备 / 编队 / 版本），不放规则 |
| `shared` | 无业务含义的通用件：`BaseModal`、浮层控制器、图片地址、PWA 提示条 |
| `infrastructure` | 与浏览器打交道：存储键、读写封装、仓储、Service Worker |
| `data` | 版本注册表 `versions.js`、装备数据访问、各赛季数据集与码表 |

八个 feature：`game-version` → `equipment` → `covenants` → `roster` → `formation`，加 `library`、`sharing`、`research`。前者是允许的依赖方向，无环。`research` 的商店规则在 `domain/simulation.js`，特质触发段、盟约激活与叠层计算在 `domain/simulationEffects.js`，道具候选与进阶判定在 `domain/simulationItems.js`，常规战场地形在 `domain/battlefields.js`；`useSimulation` 管理运营状态，复用装备装配规则与盟约计数规则。`ResearchWorkspace.vue` 通过重建会话重置本局；`ResearchPanel.vue` 组合战前流程、操作区和研究侧栏，`BattlefieldBoard.vue` 处理格位选择和拖放。`useStrategyArchive` 按版本把策略轴快照写入浏览器存储；未结束的对局附带 schema 1 续玩状态，按字段名保存模拟状态和撤销后尚未重用的随机数。恢复时重建会话，清空撤销与重做栈，旧档和终局仅供复盘。

`nextRound` 在清除溢出和结算前把快照附到最终站位记录，进行中的回合使用即时快照。`makeReport` 按统计截止回合生成摘要和站位，供只读页、PNG 和 PDF 共用。`?r#s=` 按回合保存摘要和站位的变化项与当回合操作。站位按行优先的格号乘 4 加朝向编码。名称与常用短语使用只追加码表，随后经 UTF-8、deflate 和无填充 Base64URL 编码。兼容旧 `#strategy1=` 文字链接，编码上限 32000 字符，解压上限 512 KiB，不含续玩状态或队友占池配置。

### 对局模拟

- 商店使用简化模型：从阶数不超过商店等级且有公共池余量的干员中，按剩余副本数加权无放回抽取。“暴躁铁皮”、盟约·辅助干员不进入商店或晋升候选池。模拟中己方及同批商店卡牌共同占池；队友占池只在概率分析中录入。不使用游戏实际阶数概率表。
- 一至六级商店的干员栏位数依次为 3、4、4、5、5、5，另固定增加一个装备栏。装备按名称等概率抽取，阶数不超过商店等级，排除带 `parts` 的合成装备和终极维式重锤，按当前版本数据标价；装备不计入干员公共池。
- 商店和免费招募标记可与已有两张普通干员合成的第三张牌。出售伊桑按出售前场上人数最多的盟约取并集，按剩余副本抽取不高于当前商店等级的其他干员。吉星出售时提供一阶（精锐时为五阶）免费特殊招募。售出特质发放的下回合资金在重置时一次结清。
- 装备包按件保存 `{ name, advanced?, balance? }`，存折余额独立。`units[].equipments` 存放装备名称，`units[].advanced` 记录其中的进阶装备。出售和三合一返还时保留品质。装备进阶可从已穿戴槽取回，禁止直接卸下。整备区和背包分别展示前 10 名未部署干员和前 5 件物品，溢出随空位补入，跨阶段清理。
- `useMatchHistory` 保存单局操作前的状态、策略轴末笔交易和随机序列位置。撤销、重做可跨回合，撤销后执行新操作清空重做记录。战前配置、概率面板和本地存档管理不参与撤销。
- 远见、奇迹、投资人计入整备区的不同干员；其余盟约按部署者统计。投资人激活后，获得时特质触发两次，达到 100 层时触发三次；晋升后的获得特质使用精锐文本。凯瑟琳普通形态从普通及特殊锤中、精锐形态从特殊及终极锤中等概率抽取，待补充实际概率。
- 远见每跨越 10 层获得 2 资金，首次达到 80 / 150 层时分别永久降低远见干员购买价格 1。手动调低层数不会收回已解锁折扣，也不会重置发奖进度。奇迹激活时，每次主动刷新按 `(18 + 0.25 × 层数)%` 概率获得一次免费刷新，概率上限 100%；免费刷新同样可触发。
- 「听牌概率」按同一副本池和奇迹保底计算。本局 Ban、战场与自选入池名单在第 1 回合开始前确定。`domain/matchBans.js` 复用规程出池判定，假设 Ban 的必保条件与本局状态分离。从下一次主动刷新算起，假设资金充足，出现的目标全部买入并扣池，其他牌在下次刷新前归池。可指定商店阶数、D 次数和多个目标，按实际购入副本累计目标张数，并计算至少出现一个目标、各目标均出现和单个目标出现的概率。
- 奇迹首次达到 100 层后永久解锁刷新保底：最右侧干员栏限定为当前商店阶数。先预留该栏，再抽普通栏；本阶池耗尽时保底栏留空。冻结跨回合保留原卡牌位置与装备，只补空位，随后解除冻结。
- 特质按当前版本的触发字段与文本内附加触发段分别结算；整备区只执行明确注明可在整备区生效的持续特质。结束回合依次结算休整期结束、战斗叠层、下一回合休整期开始；结算中获得的远见资金计入下一回合收入。战斗直接叠层按特质上限推导默认触发次数，战斗开始时默认 1 次，其余无上限时默认 0，可逐项修改；次数每回合重置，不模拟实际击杀、技能与伤害过程。层数可在结算侧栏手动校正。第 14 回合仍需结算一次，随后结束对局。
- 策略轴按回合保存一份最终部署格位和朝向。商店出牌记录包含来源、商店阶数、新出干员牌的阶数与保底状态；存档附本局 Ban 位、战场、Ban 前后名单与独立的队友占池参数，供按回合汇总和多阶听牌复盘。连续买入、连续出售分别合并。买入、出售或领取干员引发的叠层、资金、装备和晋升合并到该笔记录，重复效果标出次数。结算侧栏合并显示阵营与盟约，按激活、有人但未激活、无人排序，层数可手动校正。
- 干员站位使用零起始整数格坐标 `x` / `y`，未部署时省略；`direction` 为上、右、下、左的索引。地图、装置和占位限制在部署交互中校验。地图仅覆盖常规场地，暂不校验地面 / 高台职业限制，不模拟战斗。

## 分层规则

| 规则 | 由什么强制 |
| --- | --- |
| 视图层不 `import` `*.json`，走 `useGameVersion()` 或 `data/versions.js` 的解析函数 | 代码审查 |
| `localStorage` 只在 `infrastructure/storage/`，键名只在 `keys.ts` | 代码审查 |
| `domain/` 不 `import` vue，不用 `ref` / `computed` / `watch`，不读写存储、不碰 DOM、不调 `alert` / `prompt` | `src/tests/domainBoundaries.spec.js` |
| `domain/` 不 `import` 视图层、composables、`shared/lib/assets`（它读 `import.meta.env`） | `domainBoundaries.spec.js` |
| `domain/` 抛错只带错误码，用户可见文案在 `messages.ts` | `domainBoundaries.spec.js` |
| 跨 feature 与 `app/` 引用 feature 只从 `@/features/<name>` 导入 | `src/tests/featureBoundaries.spec.js` |
| `entities` 只放形状与访问器，`data` 不反向 `import` `entities` | 代码审查 |
| `shared` 与 `infrastructure` 不依赖 `features` | 代码审查 |
| import 一律 `@/` 绝对路径，不留跨目录 `../` | 代码审查 |
| composable 不弹对话框，拒绝用返回值表达（`addToTeam` / `openSaveTeamModal` 返回 `boolean`），提示文案留视图层 | 代码审查 |
| 基础设施不判断数据合法性，只说怎么存取 | 代码审查 |

`domain/` 之间可以直连（纯规则互调不算耦合），这是桶规则的唯一例外。

唯一组合根是 `app/App.vue`：状态单向流动 `App.vue → props → 子组件 → emits → App.vue`。需要写别的模块的状态时用回调注入（`importFromCode(data, { addTeam })`），不把别人的 `ref` 传进去 push。

## 关键决策

- **版本注册表驱动，不按赛季 fork 代码**。各版本的数据结构一致，差异集中在数据与 `selfPickPerTier`、`supportsResearch` 这类字段。业务代码只读 `version.*`。
- **不用 Pinia**。状态只有会话级（当前编队、弹窗）与持久级（已保存编队、版本偏好）两类，`ref` + 模块级单例够用。`useGameVersion` 是唯一真单例，其余在 `App.vue` 实例化一次后按需传参。
- **无路由**。三块面板是同一屏内的标签页，切换不改 URL。代价是无法分享「某个面板」的链接，而分享的真实需求是编队内容，已由分享码覆盖。
- **自研二进制分享码**。同一份 12 人编队，v1/v2 的 `JSON → deflate → base64` 要 179 字符，v3 的二进制 + 码表引用 + varint + Base62 是 40–50 字符。代价是码表顺序进协议，因此有「只追加」的铁律。
- **PWA 外壳预缓存、图片运行时缓存**。头像 304 张共 13 MB，全部预缓存会拖慢首装，故 `/resource/image/**` 走 `CacheFirst`（400 条上限、30 天过期）。更新用 `prompt` 模式，正在编辑的编队只在内存里，强制刷新会丢。
- **移动端整页滚动**。桌面两栏各自 `overflow-y: auto`；`≤1024px` 时两栏改为 `overflow: visible`、容器 `height: auto`，否则触屏上手指落在侧栏只会滚侧栏。

## 数据

三类：打包进产物的静态数据、浏览器内的用户数据、跨设备传输的分享码载荷。静态数据求可读，用户数据求简单，分享码求短。

### 版本

| id | 活动 | 干员 | 盟约（核心） | 装备 |
| --- | --- | --- | --- | --- |
| `mengyue-up` | 卫戍协议：盟约 | 96 | 18（6） | 43 |
| `mengyue` | 卫戍协议：盟约 下半 | 115 | 23（8） | 56 |
| `guicheng` | 卫戍协议·规程 | 143 | 26（10） | 70 |
| `guicheng-12-02` | 卫戍协议·规程 12.02 更新后 | 144 | 26（10） | 70 |

三个赛季、四个版本的干员池、盟约表、装备表按版本隔离。规程热更新通过 `data/guichengHotfix.js` 在 11.08 初版上叠加变化，不修改 `guicheng` 的数据；自选候选池复用初版的势力归属，依据是更新资料未给出该部分变动。`mengyue` 是历史数据的缺省版本：未标记版本的存档与分享码都按它解释，改名会让这些数据指向错的赛季。12.02 的逐项变更见 [热更新数据](rules/guicheng-2026-12-02.md)。

Ban 判定有两套口径，由版本的 `banStrategy` 决定（实现在 `isBannedByCovenants`）：

- `core`（规程）：只看主盟约（`group: "core"` 的阵营盟约）。干员的主盟约全部被 Ban 才隐藏，只要还剩一条就保留——锏在规程属于谢拉格、卡西米尔、莱塔尼亚三条，要三条全 Ban。附加盟约（职业 / 战术）不能单独支撑干员，雪猎是「谢拉格 + 精准」，Ban 掉谢拉格就没了，精准还在也不管用；只有附加盟约的干员（承曦格雷伊「精准 + 灵巧」）退化为全部被 Ban 才隐藏。
- `all`（盟约上 / 下半）：不分主次，干员的盟约全部被 Ban 才隐藏。同名干员在两套口径下结果可能不同，雪猎 Ban 掉谢拉格在规程会消失，在盟约版要连精准一起 Ban。

### 数据集

| 文件 | 内容 |
| --- | --- |
| `operators.<id>.json` | 键为干员名，值 `{ tier, covenants[], traits[] }`；`tier` 取 `Ⅰ`–`Ⅵ` |
| `covenants.<id>.json` | 键为盟约名，值 `{ name, group, activateCount, effects[] }`；`group` 是 `core` / `additional`，阵营与盟约两组筛选项都由它推导 |
| `equipment.<id>.json` | 键为装备名，值 `{ tier, price, base, advanced, desc, morph?, combo?, parts? }` |
| `guichengHotfix.js` | 12.02 规程热更新差量；只覆盖变化的盟约效果、干员和装备，初版 JSON 不变 |
| `selfOperatorPool.json` | 自选候选池 157 条，每条按赛季存好盟约 |
| `opCodebook.json` / `equipCodebook.json` | 纯字符串数组，下标即分享码里的码值 |

进阶等级是从 `effects[].condition` 反推的：`useCovenantStats` 用 `/^在场(\d+)名不同/` 提取阈值，满足几个阈值就是几级。这条句式属于隐性契约，改文案时破坏句式会让进阶展示静默失效。

自选候选池的盟约由 gamedata 势力表预计算：`nationId` / `groupId` / `teamId` 命中某核心盟约的主势力即归该盟约，都不命中则为「协防干员」。候选 = 池 − 当前赛季预设干员，三季分别 111 / 98 / 81 名。

### 持久化

键名集中在 `keys.ts` 的 `STORAGE_KEYS`，只允许新增：改名等于老用户存档全丢。读写统一经 `localStore`，每次访问各自 `try/catch`，解析失败回退默认值，写入失败只告警。

| 键 | 内容 |
| --- | --- |
| `arknights_saved_teams` | 未归类编队 `SavedTeam[]` |
| `arknights_team_collections` | 合集 `TeamCollection[]`（不含 `expanded`） |
| `arknights_game_version` | 版本 id |
| `arknights_selected_self_operators_by_version` | `{ [versionId]: [{ name, tier }] }` |
| `arknights_selected_self_operators` | 旧的自选单表，只在首次读取时迁移后弃用 |
| `arknights_pool_filter_view` | 筛选区 `icon` / `text` |
| `arknights_pool_filter_collapsed` | 筛选区折叠 `"1"` / `"0"` |

合集与编队的位置一律用**名字**定位（`collectionName` + `teamIndex` 只用于渲染），索引会随增删漂移。合集为空时自动删除。

### 分享码

整体是 `A` + Base62，解码后为字节流：

```text
头部  1B  0xc0 | 类型（0xd0 | 类型 表示携带装备）
标志  1B  bit0 已 deflate，bit1 带版本
版本  1B  VERSION_CODES 下标（mengyue 0 / guicheng 1 / mengyue-up 2 / guicheng-12-02 3）
载荷     单编队 1：name(string) → count(varint) → Operator…
         合集   2：name(string) → teamCount(varint) → Team…
```

`Operator` = `varint(ref << 1 | 自选标记)`，自选时跟 1B 阶数，带装备时跟 `equipCount` + 装备引用；`ref === 8191` 表示码表外，随后写名字字面量。载荷超过 72 字节才 deflate（短码压缩反而更胖）。新的 magic 是唯一安全的扩展方式：旧解码器读到未知 magic 直接判无效，不会把装备字节读成干员下标。

`v1` / `v2` 的 `ARKTEAM` / `ARKCOL` 前缀码只读不写，解析时要先判历史前缀——它们也以 `A` 开头。`parseCode()` 把三个版本归一到同一形状，上层不区分。

### 不变量

改动数据时这些断言必须继续成立：

1. 干员 `covenants` 里每个名字都能在同赛季 `covenants` 找到，否则统计漏计
2. 每赛季至少一个 `group: "core"`，否则阵营筛选为空
3. 自选阶数只能是 Ⅴ / Ⅵ，每阶上限在盟约版本为 2 名、规程版本为 6 名；六个四星原型固定 Ⅴ 阶
4. 干员装备槽 ≤ 2 且不重复
5. `morph` 指向的盟约必须存在于**当前**赛季，否则该加成被忽略
6. 码表与 `VERSION_CODES` 只追加
7. 存档缺 `version` 时按 `mengyue` 处理，不抛错
8. 分享码解析失败必须是可读中文（「分享码数据不完整」之类），不抛底层异常

## 流程要点

- **启动**：版本在模块加载期就读出（模块级 `ref`），优先恢复用户上次选择；没有有效版本偏好时进入 `guicheng-12-02`。历史存档与分享码缺省版本仍为 `mengyue`。
- **特殊盟约效果**：`covenants/domain/strategyEffects.js` 解析策略对应的效果替换，干员池编队区的「已激活效果详情」提供 12.02 策略切换。选择仅影响详情文案，不改变盟约人数、激活统计或分享数据；切换版本时重置。
- **版本切换**：所有派生数据都是 `computed`，没有「刷新」动作；需要手工处理的是不该跨赛季的会话态——临时装备池与装备标签页。
- **编队编辑**：新建草稿每次保存都创建独立编队并保留阵容。仅载入编辑绑定来源存档，保存修改更新来源，清空退出编辑。重命名只改名称。降低人数上限保留现有干员，超员时只能移除或调整顺序。
- **盟约统计**：`team` → 按名字去重计数 → 加上变形同构体授予的盟约 →「调和」达标时核心盟约 +1（加成的 +1 不再触发其他加成）→ 激活列表与进阶等级。变形同构体的贡献单独记一份，界面才能标注「这 3 人里有 1 人来自装备」。
- **装备**：点选、拖拽、选择器三条入口都收敛到 `TeamPanel.applyEquipment`。拖拽载荷用自定义 MIME `application/x-arknights-equipment`，因为干员排序也写 `text/plain`，按文本回退会把干员名当装备名。
- **导入容错**：非法字符、载荷截断、varint 溢出、下标超出码表各有对应中文错误；干员名查不到则跳过并 `console.warn`，不阻断整份导入。
- **PWA 更新**：`onNeedRefresh` 后只置提示标志，用户点刷新才 `updateServiceWorker(true)`。

## 扩展点

| 想做的事 | 落点 |
| --- | --- |
| 新增赛季 | `data/` 加三份数据集 → `versions.js` 注册 → `shareCodec.ts` 追加 `VERSION_CODES` → `npm run codebook` |
| 新增装备 | `data/equipment.<id>.json` → `npm run codebook` → 补 `features/equipment/tests/equipment.spec.js` |
| 新增筛选维度 | `usePoolFilters` 的状态 + `PoolFilters` 的控件 + `domain/filterOperators` 的匹配 |
| 新增分享内容 | `shareCodec.ts` 开新 magic + 新 type，旧解码器判无效 |
| 新增统计规则 | `features/covenants/domain/covenantStats.ts`（纯函数 + 单测），再由 `useCovenantStats` 包成 computed |

## 非目标

- 不做对局记录与战绩统计：没有数据源，也超出配队工具范围
- 不做多端同步：需要账号与后端，与纯前端定位冲突
- 不做装备的自动最优解：效果存在组合与场景依赖，工具只呈现事实
- 构建期不访问外网：数据人工校对后落库

## 待办

- **S11 渐进类型化**：`vue-tsc` 只查 `.ts`，14 个 composable 仍是 `.js`、24 个 SFC 不带 `lang="ts"`。起手前先按 `docs/archive/debt-plan.md §3` 重测错误数，再按「错误数 × churn」逐个处理。
- **对局研究扩展**：已实现基础商店、资金与等级、队友占池、常规格位部署和操作记录；完整战斗模拟与策略分支尚未实现。详细需求整理不入库，只在本地 `tmp/` 留一份。
