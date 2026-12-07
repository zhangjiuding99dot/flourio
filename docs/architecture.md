# Flourio 技术选型与实现架构

日期：2026-12-07。状态：首版各模块已实现，关键业务规则已确认；自动化结果与浏览器验收边界见 testcase.md。

## 1. 选型结论

采用 **Lit 3 + 原生 Web Components + ES Modules + import maps + IndexedDB/Dexie + decimal.js**。原生 JavaScript 和 CSS 直接发布到 GitHub Pages，不使用应用打包、转译、JSX、装饰器或 `.vue`/`.ts` 编译链。

Lit 官方支持单文件 ESM 直接引入；组件使用浏览器自定义元素、Shadow DOM、标准生命周期及模板字符串。它补充响应式更新与模板渲染，仍然是需要下载的库，并非浏览器内置功能。参考：[Lit 概览](https://lit.dev/docs/)、[官方单文件模块](https://lit.dev/docs/getting-started/#use-bundles)、[运行要求](https://lit.dev/docs/tools/requirements/)。

| 方案 | 原生浏览器关系 | 本项目判断 |
| --- | --- | --- |
| 原生 Custom Elements | 完全手写标准元素、事件与 DOM 更新 | 依赖最少，但复杂配方表单需手动维护大量更新逻辑 |
| Lit 3 | 标准自定义元素，增加声明式模板和响应式状态 | **推荐**；无需应用编译，适合长期维护表单和计算结果 |
| Vue 3 CDN | 可直接运行，保留 Vue 自身组件与响应式模型 | 可行，作为备选；用户更偏向浏览器原生模型 |

不引入路由或全局状态库。初期只需 hash 路由、组件属性、标准事件与 repository 数据接口；复杂度确有需要再引入依赖。

## 2. 固定版本与加载方式

依赖统一写在 `index.html` 的 import map；不使用 `latest`、主版本浮动地址或运行时安装依赖。CDN 映射只是加载入口，只有被实际 import 的模块才会请求。

| 依赖 | 固定版本 | 地址 | 当前使用情况 |
| --- | --- | --- | --- |
| Lit 官方 core ESM | 3.3.1 | `https://cdn.jsdelivr.net/gh/lit/dist@3.3.1/core/lit-core.min.js` | 页面与业务组件使用 |
| Dexie | 4.4.7 | `https://cdn.jsdelivr.net/npm/dexie@4.4.7/dist/dexie.mjs` | IndexedDB数据库与事务使用 |
| decimal.js | 10.6.0 | `https://cdn.jsdelivr.net/npm/decimal.js@10.6.0/decimal.mjs` | 数量、成本、汇总与采购估算使用 |

Lit 使用官方提供的第三方预构建库，Flourio 自己的源代码无需打包。升级依赖时核对实际 CDN 地址、模块导出与已有功能，再同步文档和 import map。首次页面访问需要网络；完整离线/PWA 缓存策略另列后续需求。

## 3. 代码边界

```text
index.html               静态入口与依赖映射
src/main.js              启动、依赖加载失败提示
src/app.js               自定义元素应用壳层、页面导航和编辑面板编排
src/routes.js            hash 路由元数据与匹配
src/styles/base.css      基础样式和主题变量
scripts/check.mjs        无需安装依赖的静态检查
docs/                    项目和需求文档
```

当前模块包括：`src/pages/`、`src/components/`、`src/domain/`（纯计算）、`src/data/`（数据库版本与 repository）、`src/services/`（生产单和导入导出编排）。编辑流程由 src/services/workspace.js 编排，表单与样式放在 src/components/，计算与备份格式校验位于 src/domain/。

视图 → 业务编排 → 纯计算 / 本地 repository。纯计算不能读取 DOM 或 IndexedDB；视图不能直接操作表。跨组件使用属性和语义事件；需要跨 Shadow DOM 传播时显式设置 `bubbles` 和 `composed`。

## 4. 本地数据模型

数据库名为 `flourio-baking-cost`，避免与同一 GitHub Pages 域名下的其他应用混淆；开始保存业务数据后，不随仓库更名自动更换数据库名。

| 实体 | 关键字段与关系 |
| --- | --- |
| Category | id、name、parentId；最多两级，原料分类与供应商渠道解耦，层级语义已确认 |
| Ingredient | id、name、brand、categoryId、baseUnit（g/ml/个）、revision、archivedAt；配方行明确选择报价 |
| Supplier | id、name、contact、notes、archivedAt |
| Offer | id、ingredientId、supplierId、label、packageCount、quantityPerPackage、unit、totalPrice、currency、effectiveAt、notes、archivedAt |
| Recipe | id、name、revision、yieldCount、yieldLabel、groups、notes、archivedAt |
| RecipeGroup | id、name、process（可空工艺名称）、instructions、items；嵌入 Recipe |
| RecipeItem | id、ingredientId、offerId、quantity、unit；引用明确报价，避免默认渠道变化隐式替换 |
| Production | id、name、date、status、lines、sourceData（配方/原料/报价/供应商快照）、result、revision、createdAt |
| Settings | 预留 preferences 记录；当前币种固定CNY，显示金额2位/用量4位 |

金额、规格和用量均以十进制字符串存储。数量和价格必须有限且大于 0；首版不隐式把无报价当成免费。时间使用 ISO 字符串，ID 使用 `crypto.randomUUID()`。配方修订递增；已生成生产单保留不可变内容与报价快照。

写入配方及关联数据、确认生产单、覆盖导入等操作使用 IndexedDB 事务；成功提交后才反馈保存成功。提供数据库 schema 版本迁移，升级失败不删库重建。参考：[Dexie 文档](https://dexie.org/docs/Tutorial/Hello-World)。

## 5. 计算口径

- 同维度换算：`1 kg = 1000 g`、`1 L = 1000 ml`；按个计数独立处理。没有原料专属转换系数时禁止 g/ml/个互换。
- 包装有效数量 = 包数 × 每包净含量（归一到原料基础单位）。如 12 包 × 250 g = 3000 g。
- 基础单位成本 = 实付整份报价 ÷ 包装有效数量。运费/优惠首版由用户自行计入实付报价，不根据供应商备注自动推断。
- 缩放系数 = 目标产量 ÷ 标准产量；单行需求量 = 标准用量 × 系数；行成本 = 归一后需求量 × 单位成本。
- 合计原始精度后再显示金额（默认 2 位，四舍五入）；用量显示精度另设，导出保留计算值及展示值。内部采用 Decimal（40位有效数字），不能先把单价显示值截断再求总价。
- 耗用成本与整包采购估算分别展示；包数使用同一报价下需求量 ÷ 有效数量向上取整，不引入库存抵扣。
- 整件原料不静默取整；如“鸡蛋 0.5 个”，提示用户改用重量计量或明确接受小数。成品目标产量要求正整数，默认按比例缩放，整批生产后续再定。

参考：[decimal.js API](https://mikemcl.github.io/decimal.js/)。损耗、毛利、人工、能耗、包装材料与库存抵扣不自动加入首版原料成本。

## 6. 安全、持久化与兼容

无应用业务 API、无登录、无云同步、无外部分析 SDK。备注/名称通过模板文本插值渲染，禁止 `unsafeHTML`。JSON 导入只接受已知 schema，限制体积、校验关联、单位和数值，再以事务覆盖；不执行文件中任何脚本或模板。CSV 导出需避免以 `= + - @` 起始的用户文本被表格软件当作公式。

IndexedDB 数据按站点来源隔离，同一来源路径不隔离；清除站点数据或隐私浏览可能丢失数据。应用域名/来源改变时通过 JSON 迁移；跨设备只支持手动备份恢复。备份文件包含供应商和配方内容，由用户自行保管。“我的”页提供持久存储请求及可用时的配额显示，失败时说明结果，不承诺永久保存。

目标为当前稳定版 Chrome、Edge、Firefox、Safari 及移动端现代浏览器；具体最低版本与设备验收待确认。当前未增加 polyfill。启动检测 import maps；使用 HTTP/HTTPS。主题 CSS 变量由根节点传入 Shadow DOM，组件规则在内部定义；语义表单、键盘焦点、空状态与打印样式作为实现验收项。

## 7. 发布

源码即静态站点。先采用 GitHub Pages 分支根目录发布和 `.nojekyll`，hash 路由和相对地址兼容仓库子路径；不需要单独产出打包目录。参考：[GitHub Pages 静态托管](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages)、[发布来源](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)。远端已配置为 `git@github.com:zhangjiuding99dot/flourio.git`，SSH 访问验证成功且远端为空；首次提交、远端分支和 Pages 发布尚未执行。


## 8. 当前实现细节与验证边界

- 原料与首份报价同一事务保存；修改采用 revision 检查，拒绝旧编辑页面覆盖已更新数据。
- 原料/供应商/报价/配方归档只标记，不删除历史引用；已归档引用阻止新生产，已生成单据继续读取固定快照。
- 工艺按用料分组的名称归类，只输出任务分组，不判断物理混合兼容性。
- JSON最多10MB、每表最多10000条，恢复先校验标识/关联/数值/版本；生成单据汇总由其快照重算，整库覆盖使用事务，失败回滚。
- hero为唯一页头，移动端用底栏与底部编辑面板；编辑面板使用原生dialog，键盘可视区域变化时调整高度和底边距。
- Node开发依赖仅用于测试，不参与静态站点运行。计算/数据库15项、编辑流程5项通过；真实浏览器存储、移动布局、文件下载和打印仍待用户验收。
