# 卫戍协议练功房

明日方舟「卫戍协议」配队工具。把干员池、盟约层数、装备槽、分享码收进一个页面，用来试阵容、比盟约、存编队。

纯前端应用，无需后端，数据保存在浏览器本地。

**[在线体验](https://yeyeye613.github.io/Arknights-alliance-tool/)**

> 非官方工具，与鹰角网络 / 明日方舟官方无关。数据整理自 [PRTS 明日方舟中文 Wiki](https://prts.wiki)。

## 功能

- **三赛季、四份版本数据**：右上角切换「盟约 上 / 下 / 规程 11.08 / 规程 12.02」，干员池、筛选、盟约文案、已存编队都跟着换；编队里残留的其他版本干员用红色虚线标出且不计入层数。
- **干员池**：按名称、阶数、阵营、盟约、特质类型与触发时机筛选；盟约按钮三态切换，一次点击完成「只看这个」或「Ban 掉这个」。
- **自选干员**：从本季预设以外的干员里选，五阶、六阶在盟约版本各最多 2 名，在规程版本各最多 6 名，也可以一个都不选；所属盟约被 Ban 的不能选入，名单按赛季分开保存。
- **当前编队**：桌面点击或拖拽入队，触屏双击入队、拖拽排序；实时统计各盟约人数、激活状态与进阶等级，展开可看完整效果；12.02 版本可在「已激活效果详情」中切换策略对应的特殊盟约效果。
- **装备**：独立装备池，每位干员两个槽；点选、拖拽、临时装备池三种装配方式，组合装与变形同构体会有提示。
- **编队管理**：可按名称搜索编队，直接保存可连续创建编队，载入编辑后保存修改会更新原编队；卡片菜单支持重命名、移动和删除，加载其他赛季的编队会自动切换版本。
- **分享**：自研二进制分享码，含版本、干员与装备，兼容 `ARKTEAM` / `ARKCOL` 旧码。
- **规程对局模拟**：按回合研究买卖、升本、刷新、晋升和最终站位；按地图部署格拖放，放置后调整朝向，点击干员角标出售。战前自动抽取一组 Ban，可重抽、指定或跳过，设置必保条件，选择战场并确认自选干员。商店干员可拖到地图或整备区，已部署干员可拖动交换站位。D 刷新、F 升级、L 冻结或解冻，Ctrl+Z 和 Ctrl+Y 可跨回合撤销、重做。支持重新开局，以及在「存档管理」查看、重命名和删除本地策略轴。策略轴按回合默认展开，可手动收起，底部按商店阶数统计 D 次数、按干员阶数统计新看牌张数；听牌复盘可带入本局 Ban，也可以按必保干员、盟约抽取独立的假设 Ban。选择商店阶数、目标干员和 D 次数（手动输入最多 100 次），逐人填写队友占池，即可查看至少出一张和所有目标各出至少一张的概率，以及见到目标即购买时的累计购入张数、期望和计算公式。商店按剩余副本数抽取干员，排除特殊干员、合成装备及终极维式重锤；装备支持自动进阶、穿戴、销毁和替换。通讯机、玩偶、存折等道具按装备品质结算，具体见[模拟规则](docs/rules/guicheng-simulation.md)。自动结算远见收入与永久折扣、奇迹免费刷新与 100 层本阶保底，以及投资人的获得时多次触发。获得、休整期与战斗叠层按时机结算；战斗触发次数默认取叠层上限，可在「结算」侧栏修改，盟约层数也可校正。凯瑟琳奖励暂按对应形态的锤子候选池等概率抽取。
- **对局续玩与分享**：在「策略轴」点「保存策略轴」，下次进入相同版本后从「存档管理」继续对局。恢复后从该点重新记录撤销历史。旧档和已结束的对局仅可复盘。选择「统计到」后可生成带站位图的单张 PNG 长图、整份 PDF 或复制只读链接，包含操作备注。链接无需登录，手机可逐回合阅读。长图超过画布容量时自动合并为一个 PDF。若聊天工具截断长链接，请改发长图或 PDF。
- **离线**：PWA 预缓存应用外壳，头像按需缓存；新版本只提示，由你决定何时刷新。

## 技术栈

| 类别 | 选型 |
| --- | --- |
| 框架 | Vue 3（`<script setup>`） |
| 构建 | Vite 8 + TypeScript（配置层）/ JavaScript（业务层） |
| 拖拽 | vue-draggable-plus |
| 压缩 | pako（deflate） |
| 离线 | vite-plugin-pwa + Workbox |
| 测试 | Vitest + jsdom + @vue/test-utils |
| 部署 | GitHub Actions → GitHub Pages |

## 快速开始

需要 Node.js 20+（CI 使用 24）与 npm。

```bash
git clone git@github.com:yeyeye613/Arknights-alliance-tool.git
cd Arknights-alliance-tool/frontend
npm ci
npm run dev
```

开发服务器跑在 `http://localhost:5173/Arknights-alliance-tool/`，注意带基路径。

改完跑 `npm run verify`（类型检查 + lint + 测试 + 死代码检查），其余脚本见 `frontend/package.json`。

## 目录结构

```text
frontend
├─ public/resource/image   # 干员头像、盟约与装备图标
├─ scripts/gen-codebook.mjs # 码表生成（只追加）
└─ src
   ├─ app                  # 组合根 App.vue、入口 main.ts、全局样式、弹窗与提示
   ├─ features             # game-version / roster / formation / covenants / equipment / library / sharing / research
   ├─ entities             # 实体类型与数据访问器
   ├─ shared               # BaseModal、浮层控制器、图片地址
   ├─ infrastructure       # 存储键与读写、仓储、PWA
   ├─ data                 # 版本注册表与各赛季数据集
   └─ tests                # 冒烟、分享码兼容、存档兼容、分层护栏
docs                       # 架构、贡献、变更记录、规则素材
```

## 文档

| 文档 | 内容 |
| --- | --- |
| [docs/architecture.md](docs/architecture.md) | 分层规则、数据结构与不变量、分享码协议、扩展点与待办 |
| [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md) | 开发环境与验证命令 |
| [AGENTS.md](AGENTS.md) | AI 助手的开发约束与文档索引 |
| [docs/CHANGELOG.md](docs/CHANGELOG.md) | 变更记录 |
| [THIRD-PARTY.md](THIRD-PARTY.md) | 数据与图像的来源、权利人、许可状态 |

## 数据说明

干员、盟约、特质与装备数据整理自 PRTS：

| 赛季 | 开放时间 | 干员 | 核心盟约 | 装备 |
| --- | --- | --- | --- | --- |
| 卫戍协议：盟约 | 2025-11-14 ~ 12-12 | 96 | 6 | 43 |
| 卫戍协议：盟约 下半 | 2026-03-14 ~ 04-25 | 115 | 8 | 56 |
| 卫戍协议·规程 11.08 初版 | 2026-11-08 ~ 12-01 | 143 | 10 | 70 |
| 卫戍协议·规程 12.02 更新后 | 2026-12-02 起 | 144 | 10 | 70 |

三赛季、四个版本的数据按版本隔离：规程 11.08 初版和 12.02 更新后并存，同名干员的盟约与特质可能不同。数据来自各赛季的 PRTS 盟约记录页（[卫戍协议：盟约](https://prts.wiki/w/卫戍协议：盟约)、[卫戍协议·规程 / PRTS盟约记录](https://prts.wiki/w/卫戍协议·规程/PRTS盟约记录)）；12.02 变动见 [热更新数据整理](docs/rules/guicheng-2026-12-02.md)，字段含义见 [docs/architecture.md](docs/architecture.md#数据)。

PRTS 站点对其编辑者的整理工作采用 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.zh-hans) 授权，但其版权声明把游戏文本原文与图像另归鹰角，不适用该许可。数据与图像的权利人、授权范围与使用条件见 [THIRD-PARTY.md](THIRD-PARTY.md)。

## 致谢

- 数据来源：[PRTS 明日方舟中文 Wiki](https://prts.wiki)
- 规则考据参考 [sganggs/Stronghold-Protocol](https://github.com/sganggs/Stronghold-Protocol)（GPL-3.0-or-later，仅代码）

## 开源协议

代码以 [MIT](LICENSE) 发布。数据与图像不随代码授权，其权利人保留全部权利，详见 [THIRD-PARTY.md](THIRD-PARTY.md)。
