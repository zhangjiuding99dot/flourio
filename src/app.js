import { LitElement, html, css, svg } from 'lit';
import { pages, mobileTabs, resolvePage, resolveMobileTab } from './routes.js';
import { Workspace } from './services/workspace.js';
import { workspaceStyles } from './components/workspace-styles.js';
import { renderEditor } from './components/editor.js';
import { renderCatalog } from './pages/catalog.js';
import { renderRecipes } from './pages/recipes.js';
import { renderProduction } from './pages/production.js';
import { renderProfile } from './pages/profile.js';
import { active } from './domain/catalog.js';
import { button, amount, empty } from './components/forms.js';

const tabIcons = {
  overview: svg`<rect x="3" y="4" width="18" height="17" rx="2" /><path d="M3 9h18M7 6.5h.01M10 6.5h.01" /><rect x="6" y="12" width="12" height="6" rx="1.5" /><path d="M9 15h6" />`,
  ingredients: svg`<path d="M7 3h10l-1 4 3 4v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-9l3-4-1-4Z" /><path d="M8 7h8M9 14h6M12 11v6" />`,
  recipes: svg`<path d="M4 4h6a3 3 0 0 1 3 3v14a4 4 0 0 0-4-3H4V4Zm9 3a3 3 0 0 1 3-3h5v14h-4a4 4 0 0 0-4 3" /><path d="M7 8h3M7 11h3M16 8h2M16 11h2" />`,
  production: svg`<rect x="5" y="4" width="14" height="17" rx="2" /><rect x="9" y="2" width="6" height="4" rx="1" /><path d="m9 13 2 2 4-5" />`,
  settings: svg`<circle cx="12" cy="7" r="4" /><path d="M5 21v-2a7 7 0 0 1 14 0v2" />`,
};

class FlourioApp extends LitElement {
  static properties = {
    page: { state: true },
  };

  static styles = [workspaceStyles, css`
    :host {
      display: block;
      color: var(--ink);
      --tabbar-height: 68px;
      --safe-bottom: env(safe-area-inset-bottom, 0px);
    }
    * { box-sizing: border-box; }
    a { color: inherit; }
    a:focus-visible { outline: 3px solid var(--accent); outline-offset: 4px; }
    .shell { min-height: 100dvh; }
    aside {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      padding: calc(18px + env(safe-area-inset-top, 0px)) max(20px, env(safe-area-inset-right, 0px)) 18px max(20px, env(safe-area-inset-left, 0px));
      border-bottom: 1px solid var(--line);
    }
    .brand { font-family: Georgia, serif; font-size: 36px; font-weight: bold; letter-spacing: -2px; text-decoration: none; }
    .subtitle { font-size: 11px; color: var(--muted); margin: 0; letter-spacing: 1px; }
    .desktop-nav, .side-note { display: none; }
    /* 内容预留与底栏一致的高度和安全区，确保最后一项仍能完整滚动到视口内。 */
    main {
      width: 100%;
      min-width: 0;
      max-width: 1232px;
      padding: 24px max(20px, env(safe-area-inset-right, 0px)) calc(28px + var(--tabbar-height) + var(--safe-bottom)) max(20px, env(safe-area-inset-left, 0px));
    }
    .version-info { margin-top: 24px; padding-top: 20px; border-top: 1px solid var(--line); color: var(--muted); font-size: 12px; }
    .hero { padding: 0 0 24px; }
    .eyebrow { color: var(--accent); font-size: 10px; font-weight: 600; letter-spacing: 2px; }
    h1 { font-size: clamp(28px, 7vw, 38px); letter-spacing: -1px; line-height: 1.35; margin: 16px 0; font-weight: 550; overflow-wrap: anywhere; }
    .lead { color: var(--muted); max-width: 510px; line-height: 1.9; font-size: 14px; }
    .notice { border-left: 3px solid var(--accent); background: var(--paper); padding: 16px 18px; font-size: 13px; line-height: 1.8; }
    .cards { display: grid; gap: 14px; margin-top: 24px; }
    .card { display: block; text-decoration: none; background: var(--paper); border: 1px solid var(--line); border-radius: 12px; padding: 22px; }
    .card:hover { border-color: var(--accent); }
    .card small { color: var(--accent); }
    .card h2 { font-size: 19px; margin-top: 20px; }
    .card p { color: var(--muted); font-size: 13px; line-height: 1.8; }
    .card .arrow { display: block; margin-top: 20px; }
    .section-nav { display: flex; gap: 8px; margin-bottom: 20px; }
    .section-nav a { display: inline-flex; align-items: center; min-height: 44px; padding: 10px 16px; border: 1px solid var(--line); border-radius: 8px; font-size: 13px; text-decoration: none; }
    .section-nav a[aria-current='page'] { background: var(--ink); border-color: var(--ink); color: var(--paper); }
    .empty { border: 1px dashed var(--line); padding: 30px 22px; border-radius: 12px; margin-top: 24px; }
    .empty h2 { font-size: 20px; }
    .empty p { color: var(--muted); line-height: 1.8; font-size: 14px; }
    .empty > a { display: inline-flex; align-items: center; min-height: 44px; }
    footer { margin-top: 36px; color: var(--muted); font-size: 11px; line-height: 1.8; letter-spacing: 1px; }
    .mobile-tabbar {
      position: fixed;
      z-index: 20;
      inset: auto 0 0;
      display: grid;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      padding: 0 max(8px, env(safe-area-inset-right, 0px)) var(--safe-bottom) max(8px, env(safe-area-inset-left, 0px));
      background: var(--paper);
      border-top: 1px solid var(--line);
      box-shadow: 0 -4px 20px rgb(52 59 46 / 5%);
    }
    .tab-link { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; min-width: 0; min-height: var(--tabbar-height); padding: 7px 2px; color: #5f6759; font-size: 11px; line-height: 1.4; text-decoration: none; white-space: nowrap; -webkit-tap-highlight-color: transparent; }
    .tab-link:focus-visible { outline-offset: -4px; border-radius: 8px; }
    .tab-link:active { background: #f3e7dc; }
    .tab-icon { display: flex; align-items: center; justify-content: center; width: 44px; height: 30px; border-radius: 16px; }
    .tab-icon svg { width: 23px; height: 23px; }
    .tab-link[aria-current='page'] { color: var(--accent); font-weight: 600; }
    .tab-link[aria-current='page'] .tab-icon { background: #f3e7dc; }
    @media (min-width: 900px) and (min-height: 600px) {
      .shell { display: grid; grid-template-columns: 190px minmax(0, 1fr); }
      aside { flex-direction: column; align-items: stretch; justify-content: flex-start; gap: 0; padding: 36px 24px; border-bottom: 0; border-right: 1px solid var(--line); }
      .brand { font-size: 38px; letter-spacing: -3px; }
      .subtitle { font-size: 12px; margin: 2px 0 48px; letter-spacing: 2px; }
      .desktop-nav { display: grid; gap: 8px; }
      .desktop-nav a { display: flex; align-items: center; gap: 16px; padding: 13px 14px; border-radius: 8px; text-decoration: none; font-size: 14px; }
      .desktop-nav a:hover { background: var(--paper); }
      .desktop-nav a[aria-current='page'] { background: var(--ink); color: var(--paper); }
      .index { font-size: 11px; opacity: .6; font-variant-numeric: tabular-nums; }
      .side-note { display: block; margin-top: auto; padding-top: 48px; color: var(--muted); font-size: 12px; line-height: 1.8; }
      .mobile-tabbar { display: none; }
      main { padding: 32px; }
      .hero { padding: 0 0 40px; }
      .eyebrow { font-size: 11px; letter-spacing: 3px; }
      h1 { font-size: clamp(36px, 4.5vw, 58px); letter-spacing: -2px; line-height: 1.2; margin: 20px 0; }
      .lead { font-size: 15px; }
      .cards { gap: 18px; margin-top: 30px; }
      .card { padding: 25px; }
      .card h2 { margin-top: 28px; }
      .card .arrow { margin-top: 25px; }
      .empty { padding: 46px 28px; margin-top: 30px; }
      footer { margin-top: 50px; }
    }
    @media (min-width: 1100px) and (min-height: 600px) {
      .shell { grid-template-columns: 228px minmax(0, 1fr); }
      .brand { font-size: 44px; }
      main { padding: 38px 60px 64px; }
      .hero { padding: 0 0 48px; }
      .cards { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    }
    @media print {
      aside, header, footer, .mobile-tabbar, .section-nav { display: none; }
      .shell { display: block; }
      main { padding: 0; }
    }
  `];

  constructor() {
    super();
    this.page = resolvePage(window.location.hash);
    this.workspace = new Workspace(() => this.requestUpdate(), (pageId) => this.navigate(pageId));
    this.dialogWasOpen = false;
    this.editorKey = '';
    this.onHashChange = () => {
      const next = resolvePage(window.location.hash);
      if (next.id !== this.page.id && !this.workspace.canLeave(true)) {
        history.replaceState(null, '', `#/${this.page.id}`);
        return;
      }
      this.changePage(next);
    };
    this.onBeforeUnload = (event) => {
      if (!this.workspace.hasUnsavedWork()) return;
      event.preventDefault();
      event.returnValue = '';
    };
    this.onViewportChange = () => {
      const viewport = window.visualViewport;
      this.style.setProperty('--visual-height', `${viewport?.height || window.innerHeight}px`);
      // 移动键盘缩小可视区域时，编辑面板底部跟随可视区域，保存按钮仍可操作。
      const bottom = viewport ? Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop) : 0;
      this.style.setProperty('--viewport-bottom', `${bottom}px`);
    };
  }

  changePage(next) {
    if (next.id !== this.page.id) {
      this.workspace.editor = null;
      this.workspace.stack = [];
      this.workspace.dirty = false;
      this.workspace.query = '';
      this.workspace.message = '';
      this.workspace.categoryId = '';
      this.workspace.supplierId = '';
    }
    this.page = next;
    document.title = `${this.page.title} · Flourio`;
    this.updateComplete.then(() => this.renderRoot.querySelector('h1')?.focus());
  }

  navigate(pageId) {
    if (!this.workspace.canLeave(true)) return false;
    history.pushState(null, '', `#/${pageId}`);
    this.changePage(resolvePage(window.location.hash));
    return true;
  }

  connectedCallback() {
    super.connectedCallback();
    window.addEventListener('hashchange', this.onHashChange);
    window.addEventListener('beforeunload', this.onBeforeUnload);
    window.visualViewport?.addEventListener('resize', this.onViewportChange);
    window.visualViewport?.addEventListener('scroll', this.onViewportChange);
    window.addEventListener('resize', this.onViewportChange);
    this.onViewportChange();
    document.title = `${this.page.title} · Flourio`;
    this.workspace.load();
  }

  disconnectedCallback() {
    window.removeEventListener('hashchange', this.onHashChange);
    window.removeEventListener('beforeunload', this.onBeforeUnload);
    window.visualViewport?.removeEventListener('resize', this.onViewportChange);
    window.visualViewport?.removeEventListener('scroll', this.onViewportChange);
    window.removeEventListener('resize', this.onViewportChange);
    if (this.dialogWasOpen) document.body.style.overflow = this.savedBodyOverflow;
    this.workspace.repository.database.close();
    super.disconnectedCallback();
  }

  updated() {
    const dialog = this.renderRoot.querySelector('dialog');
    if (dialog) {
      if (!this.dialogWasOpen) {
        this.savedBodyOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
      }
      this.dialogWasOpen = true;
      if (!dialog.open) dialog.showModal();
      const key = `${this.workspace.editor.type}:${this.workspace.editor.draft.id || ''}`;
      if (key !== this.editorKey) dialog.querySelector('input, select, textarea')?.focus();
      this.editorKey = key;
    } else if (this.dialogWasOpen) {
      document.body.style.overflow = this.savedBodyOverflow;
      this.dialogWasOpen = false;
      this.editorKey = '';
    }
  }

  renderOverview() {
    const c = this.workspace;
    const recent = [...c.data.productions].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 3);
    return html`
      <section class="stat-grid"><div><strong>${c.data.ingredients.filter(active).length}</strong><span>常用原料</span></div><div><strong>${c.data.recipes.filter(active).length}</strong><span>产品配方</span></div><div><strong>${c.data.productions.filter((item) => item.status !== 'completed').length}</strong><span>待生产计划</span></div></section>
      <div class="actions">${button('新建生产计划', () => c.startProduction(), false)}${button('录入原料', () => c.open('ingredients'))}${button('新建产品配方', () => c.open('recipes'))}</div>
      ${!c.data.ingredients.length ? html`<div class="notice">先录入常用原料及供应商报价，再建立配方，就能按目标产量生成备料表。</div>` : null}
      <section class="cards" aria-label="烘焙工作流程">
        ${[
          ['ingredients', '01 / 准备', '把原料理清楚', '按品牌与分类整理原料，分别记录供应商的采购规格和报价。'],
          ['recipes', '02 / 配方', '让经验有据可循', '记录标准产量、分组用料与工艺，查看每份产品的原料成本。'],
          ['production', '03 / 生产', '按今天的订单备料', '选择产品和数量，查看各产品用料、原料汇总和工艺分组。'],
        ].map(([pageId, label, title, description]) => html`<a class="card" href=${`#/${pageId}`}><small>${label}</small><h2>${title}</h2><p>${description}</p><span class="arrow" aria-hidden="true">↗</span></a>`)}
      </section>
      ${recent.length ? html`<h2>最近的生产计划</h2>${recent.map((item) => html`<article class="panel"><div class="split"><h3>${item.name}</h3>${item.result ? amount(item.result.totalCost) : html`<span class="tag">草稿</span>`}</div><p class="muted">${item.date}</p>${button('查看生产单', () => { this.navigate('production'); c.set('selectedProductionId', item.id); })}</article>`)}` : null}
    `;
  }

  renderPage() {
    const c = this.workspace;
    if (c.loading) return html`<p class="feedback" role="status">正在读取本地数据…</p>`;
    if (!c.loaded) return empty('暂时无法读取本地数据', '请确认浏览器允许保存此站点数据，然后重试。', button('重新读取', () => c.load()));
    if (this.page.id === 'overview') return this.renderOverview();
    if (['ingredients', 'suppliers'].includes(this.page.id)) return renderCatalog(c, this.page.id);
    if (this.page.id === 'recipes') return renderRecipes(c);
    if (this.page.id === 'production') return renderProduction(c);
    return renderProfile(c);
  }

  renderIngredientNavigation() {
    if (!['ingredients', 'suppliers'].includes(this.page.id)) return;
    return html`
      <nav class="section-nav" aria-label="原料管理">
        ${pages.filter((page) => ['ingredients', 'suppliers'].includes(page.id)).map((page) => html`
          <a href=${`#/${page.id}`} aria-current=${page.id === this.page.id ? 'page' : 'false'}>${page.title}</a>
        `)}
      </nav>
    `;
  }

  renderMobileNavigation() {
    const activeTab = resolveMobileTab(this.page.id);
    return html`
      <nav class="mobile-tabbar" aria-label="底部主导航">
        ${mobileTabs.map((tab) => html`
          <a class="tab-link" href=${`#/${tab.id}`} aria-current=${tab.id === activeTab.id ? 'page' : 'false'}>
            <span class="tab-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" focusable="false">${tabIcons[tab.id]}</svg>
            </span>
            <span>${tab.label}</span>
          </a>
        `)}
      </nav>
    `;
  }

  render() {
    return html`
      <div class="shell">
        <aside>
          <a class="brand" href="#/overview" aria-label="Flourio 工作台">flourio</a>
          <p class="subtitle">烘焙成本手账</p>
          <nav class="desktop-nav" aria-label="主导航">
            ${pages.map((page) => html`
              <a href=${`#/${page.id}`} aria-current=${page.id === this.page.id ? 'page' : 'false'}>
                <span class="index">${page.index}</span>${page.title}
              </a>
            `)}
          </nav>
          <p class="side-note">一份配方，一点积累。<br />为每天的烘焙留一份清楚的账。</p>
        </aside>
        <main>
          <header class=${this.page.id === 'overview' ? 'hero' : 'hero compact'}>
            <p class="eyebrow">FLOURIO / BAKING NOTEBOOK</p>
            <h1 tabindex="-1">${this.page.id === 'overview' ? '好味道，也有一本明白账。' : this.page.title}</h1>
            <p class="lead">${this.page.description}</p>
          </header>
          ${this.workspace.message ? html`<div class="feedback" role="status">${this.workspace.message}</div>` : null}
          ${this.workspace.error ? html`<div class="error" role="alert">${this.workspace.error}<div class="actions">${button('重新读取数据', () => this.workspace.load(), true, this.workspace.busy)}</div></div>` : null}
          ${this.renderIngredientNavigation()}
          ${this.renderPage()}
          <footer>原料 · 配方 · 生产 / 每一步，都心中有数</footer>
        </main>
        ${this.renderMobileNavigation()}
        ${renderEditor(this.workspace)}
      </div>
    `;
  }
}

customElements.define('flourio-app', FlourioApp);
