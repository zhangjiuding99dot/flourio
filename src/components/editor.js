import { html } from 'lit';
import { renderCatalogEditor } from '../pages/catalog.js';
import { renderRecipeEditor } from '../pages/recipes.js';
import { renderProductionEditor } from '../pages/production.js';
import { renderRestore } from '../pages/profile.js';

export function renderEditor(c) {
  if (!c.editor) return null;
  const { type, draft, error } = c.editor;
  const labels = { categories: '原料分类', suppliers: '供应商', ingredients: '原料', offers: '渠道报价', recipes: '产品配方', productions: '生产计划', restore: '恢复备份' };
  let prefix = '';
  if (type !== 'restore') prefix = draft.revision ? '编辑' : '新增';
  let content;
  if (['categories', 'suppliers', 'ingredients', 'offers'].includes(type)) content = renderCatalogEditor(c);
  if (type === 'recipes') content = renderRecipeEditor(c);
  if (type === 'productions') content = renderProductionEditor(c);
  if (type === 'restore') content = renderRestore(c);
  return html`<dialog class="editor-dialog" aria-labelledby="editor-heading" @cancel=${(event) => { event.preventDefault(); c.cancel(); }}>
    <form @submit=${(event) => { event.preventDefault(); c.save(event.submitter?.value === 'generate'); }}>
      <div class="editor-heading"><h2 id="editor-heading">${prefix}${labels[type]}</h2><button type="button" class="icon-button" aria-label="关闭编辑" ?disabled=${c.busy} @click=${() => c.cancel()}>×</button></div>
      <div class="editor-body"><fieldset ?disabled=${c.busy}>${content}</fieldset>${error ? html`<p class="error" role="alert">${error}</p>` : null}</div>
      <div class="editor-actions"><button type="button" class="button secondary" ?disabled=${c.busy} @click=${() => c.cancel()}>${c.stack.length ? '返回上一步' : '取消'}</button><button type="submit" class=${type === 'productions' ? 'button secondary' : 'button'} ?disabled=${c.busy}>${c.busy ? '正在保存…' : '保存'}${type === 'productions' ? '草稿' : ''}${type === 'restore' ? '并覆盖恢复' : ''}</button>${type === 'productions' ? html`<button type="submit" class="button" value="generate" ?disabled=${c.busy}>生成生产单</button>` : null}</div>
    </form>
  </dialog>`;
}
