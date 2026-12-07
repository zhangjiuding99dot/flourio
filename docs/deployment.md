# Git 与 GitHub Pages 发布准备

当前为独立本地仓库，已连接远端 `git@github.com:zhangjiuding99dot/flourio.git`，SSH 访问验证成功，初始核验时远端为空。用户已要求提交、推送并发布首版预览；本次源码分支为 `jiuding/codex/feat-project-setup`，发布分支为 `gh-pages`。未建立 GitHub Projects 看板。用户所说“单独一个 github project”暂按独立代码仓库理解；若还需要 GitHub Projects 看板，后续另行明确。

## 首次提交与后续发布

1. 已完成地址与 SSH 权限核验，当前远端没有分支或提交。后续操作前仍检查是否有新内容；若出现 main，基于更新后的 main 建需求分支并保留已有文件，不强推、不替换现有历史。
2. 没有历史时处理首次提交/main 初始化，先展示本次改动、验证、CI及已知问题，取得明确 commit 确认。首次发布沿用初始化需求分支；`main` 的建立及后续合入独立遵守最终确认规则。
3. 用户授权推送后关联独立远端并推送；需求分支向 main 提 PR。合入 main 前另行展示 review、验证、CI 和问题并取得最终确认。
4. 未定义 dev 前不自动新建或推送 dev。若项目后续设置 dev 并要求提测，按授权范围合入，不以 dev 代替需求分支向 main 提 PR。
5. 推送/更新PR后检查一次 CI，不默认等待完成。当前没有业务 CI 配置；Pages 构建是独立的发布检查，部署结果以 GitHub 为准。

## Pages 方案

本次采用 **Deploy from a branch → gh-pages → /(root)**；发布分支仅包含 `index.html`、`.nojekyll` 与 `src/`，从已确认的源码提交同步生成，无编译或打包步骤。源码仓库保持私有，GitHub Pages 提供可访问的静态预览；发布资格以账户对私有仓库 Pages 的实际支持为准。参考：[GitHub Pages 发布来源](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)。

所有本地资源使用 `./` 相对地址；页面路由为 `#/recipes` 等 hash，不需要服务端重写，默认兼容 `https://<owner>.github.io/<repository>/`。仓库名和最终 URL 以实际远端为准，不硬编码 `flourio` 路径。

站点源码和文档可能公开；用户原料、价格、配方及 JSON 备份不提交仓库。库代码由 CDN 加载，版本锁定于 import map；CDN故障显示加载失败提示。当前没有 service worker 或离线资源缓存。

## 发布后由用户验证

- 首页和 hash 路由刷新可用；仓库子路径下资源不 404。
- CDN 依赖可以加载；加载失败可见提示。
- 业务实现后验证本地保存、刷新恢复、备份和导入。
- 业务保存、计算不产生内容上传请求。
- 移动端、键盘操作和生产表打印符合用例。

域名或站点来源变更前应导出 JSON，变更后手动恢复；回滚页面代码不能直接回滚浏览器数据库版本。


## 本次发布定位

- 版本：0.1.0。
- 源码：[首版需求分支](https://github.com/zhangjiuding99dot/flourio/tree/jiuding/codex/feat-project-setup)。
- 静态版本：[gh-pages](https://github.com/zhangjiuding99dot/flourio/tree/gh-pages)。
- 目标页面：[Flourio](https://zhangjiuding99dot.github.io/flourio/)。
- 构建记录：[GitHub Actions](https://github.com/zhangjiuding99dot/flourio/actions)。
- 浏览器、手机、下载与打印由用户验收；HTTP资源检查不等于交互通过。
