# 卫戍协议练功房

明日方舟「卫戍协议」配队工具。把干员池、盟约层数、装备槽、分享码收进一个页面，用来试阵容、比盟约、存编队。

纯前端应用，无需后端，数据保存在浏览器本地。

**[在线体验](https://yeyeye613.github.io/Arknights-alliance-tool/)**

> 非官方工具，与鹰角网络 / 明日方舟官方无关。数据整理自 [PRTS 明日方舟中文 Wiki](https://prts.wiki)。

## 功能

- **三赛季、四份版本数据**：右上角切换「盟约 上 / 下 / 规程 11.08 / 规程 12.02」，干员池、筛选、盟约文案、已存编队都跟着换；编队里残留的其他版本干员用红色虚线标出且不计入层数。
- **干员池**：按名称、阶数、阵营、盟约、特质类型与触发时机筛选；盟约按钮三态切换，一次点击完成「只看这个」或「Ban 掉这个」。
- **自选干员**：从本季预设以外的干员里选，五阶、六阶各最多 2 名，也可以一个都不选；所属盟约被 Ban 的不能选入，名单按赛季分开保存。
- **当前编队**：点击或拖拽入队、拖拽排序；实时统计各盟约人数、激活状态与进阶等级，展开可看完整效果；12.02 版本可在「已激活效果详情」中切换策略对应的特殊盟约效果。
- **装备**：独立装备池，每位干员两个槽；点选、拖拽、临时装备池三种装配方式，组合装与变形同构体会有提示。
- **编队管理**：编队按合集归类保存与加载，加载其他赛季的编队会自动切换版本。
- **分享**：自研二进制分享码，含版本、干员与装备，兼容 `ARKTEAM` / `ARKCOL` 旧码。
- **规程对局模拟**：按回合研究买卖、升本、刷新、晋升和最终站位；按地图部署格拖放，放置后调整朝向。策略轴、队友占池和概率参考位于独立侧栏。额外收入与奇迹层数手动录入；商店从不高于本等级的可用干员中等概率抽取，另有一个不高于本等级的装备栏，购买的装备收入本局装备包；奇迹达到 100 层时刷新最右栏保底本阶干员。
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
