import { html } from 'lit';
import { active } from '../domain/catalog.js';
import { calculateProduction } from '../domain/recipes.js';
import { renderRecipeGroups } from './recipes.js';
import { field, button, amount, measure, attempt, empty, recordChoices } from '../components/forms.js';

const statuses = { draft: '草稿', generated: '已生成', completed: '已完成' };

export function renderCalculation(result) {
  return html`<div class="cost-total"><span>本次原料耗用成本</span><strong>${amount(result.totalCost)}</strong><small>采购份数按整份报价向上取整，单独展示采购估算。</small></div>
    <section class="panel"><h3>原料汇总</h3><div class="table-scroll" tabindex="0" aria-label="原料汇总表，可横向滚动"><table><thead><tr><th>原料 / 渠道</th><th>需求量</th><th>耗用成本</th><th>采购份数</th><th>采购估算</th></tr></thead><tbody>${result.ingredients.map((item) => html`<tr><td><strong>${item.ingredientName}</strong><small>${item.brand || ''} · ${item.supplierName}</small><small>${item.sources.map((source) => `${source.recipeName}/${source.groupName}`).join('、')}</small></td><td>${measure(item.quantity, item.baseUnit)}${item.fractionalCount ? html`<small class="warning">需确认可按小数个使用</small>` : null}</td><td>${amount(item.cost)}</td><td>${item.purchasePackages} 份</td><td>${amount(item.purchaseCost)}</td></tr>`)}</tbody></table></div></section>
    ${result.processes.length ? html`<section class="panel"><h3>工艺分组</h3><p class="muted">相同工艺归在一起，操作仍按各配方的分组明细进行。</p>${result.processes.map((process) => html`<div class="process-group"><h4>${process.name}</h4>${process.tasks.map((task) => html`<p><strong>${task.recipeName} / ${task.groupName}</strong><br /><span class="notes">${task.instructions || '未填写工艺说明'}</span></p>`)}</div>`)}</section>` : null}
    <h3>各产品用料明细</h3>${result.products.map((product) => html`<section class="product-detail"><div class="split"><h3>${product.recipeName} · ${product.targetCount} ${product.yieldLabel}</h3>${amount(product.totalCost)}</div><p class="muted">标准配方的 ${product.scale} 倍 · 每${product.yieldLabel} ${amount(product.unitCost)}</p>${renderRecipeGroups(product)}</section>`)}`;
}

export function renderProduction(c) {
  const selected = c.data.productions.find((item) => item.id === c.selectedProductionId);
  if (selected) {
    let calculation = { value: selected.result, error: '' };
    if (selected.status === 'draft') calculation = attempt(() => calculateProduction(selected.lines, c.data));
    return html`<div class="actions screen-only">${button('返回生产列表', () => c.set('selectedProductionId', ''))}${selected.status === 'draft' ? button('编辑草稿', () => c.open('productions', selected), false) : html`${button('复制创建新单', () => c.startProduction(null, selected))}${button('导出原料 CSV', () => c.exportProduction(selected))}${button('打印生产表', () => window.print())}${selected.status === 'generated' ? button('标记已完成', () => c.complete(selected), false) : null}`}</div>
      <div class="print-area"><section class="panel"><div class="split"><h2>${selected.name}</h2><span class="tag">${statuses[selected.status]}</span></div><p>${selected.date}</p><p class="muted">${selected.status === 'draft' ? '草稿预览采用当前报价；生成后将保留当时的配方与价格。' : '此单保留生成时的配方与价格，后续修改不会影响本单。'}</p></section>${calculation.value ? renderCalculation(calculation.value) : html`<p class="error" role="alert">${calculation.error}。请编辑草稿选择有效原料与报价。</p>`}</div>`;
  }
  const records = [...c.data.productions].filter((item) => item.name.includes(c.query.trim())).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return html`<div class="toolbar"><input aria-label="搜索生产单" placeholder="搜索生产单名称" .value=${c.query} @input=${(event) => c.set('query', event.target.value)} />${button('新建生产计划', () => c.open('productions'), false, c.busy)}</div>
    ${!records.length ? empty('从今天要做的产品开始', '选择一份或多份配方，填写数量，即可预览备料和成本。') : html`<div class="record-list">${records.map((item) => html`<article class="panel"><div class="split"><h2>${item.name}</h2><span class="tag">${statuses[item.status]}</span></div><p class="muted">${item.date} · ${item.lines.length} 个配方条目</p>${item.result ? html`<p>原料耗用 ${amount(item.result.totalCost)}</p>` : null}${button('查看生产单', () => c.set('selectedProductionId', item.id))}</article>`)}</div>`}`;
}

export function renderProductionEditor(c) {
  const draft = c.editor.draft;
  const calculation = attempt(() => calculateProduction(draft.lines, c.data));
  return html`${field(c, 'name', '生产单名称', draft.name, { max: 80 })}${field(c, 'date', '计划生产日期', draft.date, { type: 'date' })}
    ${draft.lines.map((line, index) => html`<section class="form-section"><div class="split"><h3>产品 ${index + 1}</h3>${button('移除', () => c.edit('lines', draft.lines.filter((_, row) => row !== index)), true, draft.lines.length === 1)}</div>
      <label class="field"><span>产品配方</span><select required @change=${(event) => {
        const recipe = c.data.recipes.find((item) => item.id === event.target.value);
        c.edit(`lines.${index}.recipeId`, recipe?.id || '');
        c.edit(`lines.${index}.targetCount`, recipe?.yieldCount || '');
      }}><option value="" .selected=${!line.recipeId}>请选择配方</option>${recordChoices(c.data.recipes, line.recipeId).map((choice) => html`<option value=${choice.id} .selected=${choice.id === line.recipeId} ?disabled=${choice.disabled}>${choice.label}</option>`)}</select></label>
      ${field(c, `lines.${index}.targetCount`, '本次生产数量', line.targetCount, { decimal: true, hint: '输入正整数，原料按标准产量等比例换算' })}
    </section>`)}${button('添加另一个配方', () => c.edit('lines', [...draft.lines, { recipeId: '', targetCount: '' }]), true, draft.lines.length >= 100)}
    <section class="preview"><h3>生产预览</h3>${calculation.value ? renderCalculation(calculation.value) : html`<p class="muted">${calculation.error}；填写完整后显示生产表。</p>`}</section>`;
}
