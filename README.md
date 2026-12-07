# Flourio · 烘焙成本手账

面向小型烘焙店的原料、供应商报价、配方成本与生产用料计算工具。所有业务数据计划保存在当前浏览器，所有计算在本地完成，静态站点发布到 GitHub Pages。

项目代号：**Flourio**。目录：`flourio`。独立 Git 仓库，已连接远端 `git@github.com:zhangjiuding99dot/flourio.git`；SSH 访问验证成功，仓库最初为空，本次按首版提交与预览发布流程管理。

## 当前功能

- 原料与供应商：两级分类、品牌、渠道备注、多规格报价、搜索筛选、归档和恢复。
- 配方：标准产量、分组用料、可选工艺、成本预览、复制与归档；编辑时可新增原料、报价和供应商并返回原位置。
- 生产：单配方或多配方计划、比例换算、原料汇总、工艺分组、整份采购估算、固定历史价格的生产单、完成记录、CSV 和打印。
- 我的：完整 JSON 备份、校验与覆盖恢复、站点存储用量及持久保存请求、版本信息。
- 移动优先：原料 / 配方 / 工作台 / 生产 / 我的五项 Tabbar，工作台居中，编辑使用底部面板；hero 标题区作为页头。

业务数据保存在当前浏览器的 IndexedDB，计算在本地完成；不上传原料、供应商、配方或备份内容。原料与首份报价、备份恢复等写入采用事务，记录版本检查防止旧页面覆盖新内容。

**验证边界**：已完成计算、数据库与编辑流程自动化验证，手机操作、实际浏览器持久化、下载及打印仍待用户按验收用例确认。当前版本为0.1.0，发布流程见下方说明。

## 技术方向

- Lit 3 / 原生 Web Components：组件、响应式属性与 HTML 模板。
- 浏览器原生 ES Modules / import maps：直接加载 `.js`，项目不需要编译或打包。
- IndexedDB + Dexie：保存结构化业务数据，使用本地版本1数据库。
- decimal.js：处理十进制数量和成本，内部40位有效数字。
- 原生 CSS、hash 路由、浏览器打印、JSON 备份和 CSV 导出。

选型依据与固定版本见 [技术方案](docs/architecture.md)。Lit 使用官方已发布的单文件 ESM，预构建的是第三方库，项目本身没有构建步骤。

## 本地预览

在项目目录运行，无需安装 npm 依赖：

```sh
python3 -m http.server 4173 --bind 127.0.0.1
```

访问 [本地页面](http://127.0.0.1:4173)。也可使用 `npm run dev`。需通过 HTTP/HTTPS 访问，不支持双击 `index.html` 使用 `file://`；首次加载需要联网获取 CDN 库，当前未实现离线缓存。

## 静态检查

```sh
npm run check
```

需要 Node.js 22+，静态检查不安装依赖。运行自动化测试时安装开发依赖：

```sh
npm ci --ignore-scripts
npm test
```

开发依赖只用于 Node 测试，不参与浏览器运行或页面打包。测试使用内存 IndexedDB，覆盖单位/金额、引用边界、事务回滚、历史生产单、备份校验及编辑流程；不能替代手机和浏览器验收。

## 预览发布

首版源码分支为 `jiuding/codex/feat-project-setup`，静态预览使用 `gh-pages` 分支根目录。发布分支仅包含 `index.html`、`.nojekyll` 与 `src/`，不包含开发文档、测试、开发依赖或浏览器业务数据。

目标预览地址：[Flourio](https://zhangjiuding99dot.github.io/flourio/)。部署状态以 GitHub Pages 的实际构建结果为准。

## 文档入口

- [文档索引](docs/README.md)
- [需求草案](docs/baking-cost-v1/prototype.md)
- [实施草案与任务清单](docs/baking-cost-v1/plan.md)
- [验收用例和实际验证](docs/baking-cost-v1/testcase.md)
- [本地观测与隐私边界](docs/baking-cost-v1/events.md)
- [GitHub Pages 发布说明](docs/deployment.md)

## 数据边界

业务数据只保存在使用者的浏览器，不会进入 Git 仓库。清理浏览器数据、换设备或更换站点来源可能导致数据不可用，需通过备份恢复。GitHub Pages 和 CDN 会收到普通网页或公开库资源请求，但应用不上传原料或配方。完整离线、库存、采购订单和多人协作暂不列入首版。
