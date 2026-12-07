import { html } from 'lit';
import { active, units } from '../domain/catalog.js';
import { calculateRecipe } from '../domain/recipes.js';
import { field, select, textarea, button, amount, measure, attempt, recordChoices, empty } from '../components/forms.js';

export function renderRecipeGroups(calculation) {
  return html`${calculation.groups.map((group) => html`<section class="panel group-detail"><div class="split"><h3>${group.name}</h3>${amount(group.cost)}</div>
    ${group.process ? html`<p class="muted">工艺：${group.process}</p>` : null}${group.instructions ? html`<p class="notes">${group.instructions}</p>` : null}
    ${group.items.map((item) => html`<div class="ingredient-line"><div><strong>${item.ingredientName}</strong><small>${item.brand || ''} · ${item.supplierName}</small></div><div class="align-right"><span>${measure(item.quantity, item.baseUnit)}</span><small>${amount(item.cost)}</small></div></div>${item.fractionalCount ? html`<p class="form-hint">${item.ingredientName}出现不足一个的用量，请确认可以分割使用，或在原配方改为称重计量。</p>` : null}`)}
  </section>`)}`;
}

export function renderRecipes(c) {
  const selected = c.data.recipes.find((recipe) => recipe.id === c.selectedRecipeId);
  if (selected) {
    const calculation = attempt(() => calculateRecipe(selected, selected.yieldCount, c.data));
    return html`<div class="actions">${button('返回配方列表', () => c.set('selectedRecipeId', ''))}${!selected.archivedAt ? button('编辑配方', () => c.open('recipes', selected)) : null}${button('复制配方', () => c.copyRecipe(selected))}${button(selected.archivedAt ? '恢复' : '归档', () => c.archive('recipes', selected))}</div>
      <section class="panel"><h2>${selected.name}</h2><p>标准产量：${selected.yieldCount} ${selected.yieldLabel}</p>${selected.notes ? html`<p class="notes">${selected.notes}</p>` : null}
        ${calculation.value ? html`<div class="cost-total"><span>配方原料成本</span><strong>${amount(calculation.value.totalCost)}</strong><small>每${selected.yieldLabel} ${amount(calculation.value.unitCost)}</small></div>${button('按此配方发起生产', () => c.startProduction(selected), false)}` : html`<p class="error" role="alert">${calculation.error}</p>`}
      </section>${calculation.value ? renderRecipeGroups(calculation.value) : null}`;
  }
  const recipes = c.data.recipes.filter((recipe) => (c.showArchived || active(recipe)) && recipe.name.toLocaleLowerCase().includes(c.query.trim().toLocaleLowerCase()));
  return html`<div class="toolbar"><input aria-label="搜索配方" placeholder="搜索产品配方" .value=${c.query} @input=${(event) => c.set('query', event.target.value)} />${button('新建配方', () => c.open('recipes'), false, c.busy)}</div>
    <label class="check"><input type="checkbox" .checked=${c.showArchived} @change=${(event) => c.set('showArchived', event.target.checked)} />显示已归档配方</label>
    ${!recipes.length ? empty('这里是你的配方本', '先录入常用原料与报价，再建立第一份产品配方。') : null}
    <div class="record-list">${recipes.map((recipe) => {
      const calculation = attempt(() => calculateRecipe(recipe, recipe.yieldCount, c.data));
      return html`<article class="panel"><div class="split"><h2>${recipe.name}</h2>${recipe.archivedAt ? html`<span class="tag">已归档</span>` : null}</div><p class="muted">${recipe.yieldCount} ${recipe.yieldLabel} · ${recipe.groups.length} 个用料分组</p><p>${calculation.value ? html`每${recipe.yieldLabel}原料成本 ${amount(calculation.value.unitCost)}` : html`<span class="muted">${calculation.error}</span>`}</p><div class="actions">${button('查看配方', () => c.set('selectedRecipeId', recipe.id))}${!recipe.archivedAt ? button('发起生产', () => c.startProduction(recipe), false, !calculation.value) : null}</div></article>`;
    })}</div>`;
}

function ingredientEditor(c, group, item, groupIndex, itemIndex) {
  const prefix = `groups.${groupIndex}.items.${itemIndex}.`;
  const ingredient = c.data.ingredients.find((record) => record.id === item.ingredientId);
  const available = new Set(c.offersFor(item.ingredientId).map((offer) => offer.id));
  const offers = c.data.offers.filter((offer) => offer.ingredientId === item.ingredientId && (available.has(offer.id) || offer.id === item.offerId));
  const offerChoices = offers.map((offer) => ({ id: offer.id, label: `${c.data.suppliers.find((record) => record.id === offer.supplierId)?.name || '供应商缺失'} · ${offer.label || `${offer.packageCount}×${offer.quantityPerPackage}${offer.unit}`} / ¥${offer.totalPrice}${available.has(offer.id) ? '' : '（不可用）'}`, disabled: !available.has(offer.id) }));
  return html`<section class="ingredient-editor">
    <div class="split"><strong>用料 ${itemIndex + 1}</strong><div class="actions">${button('↑', () => c.reorderItem(groupIndex, itemIndex, -1), true, itemIndex === 0)}${button('↓', () => c.reorderItem(groupIndex, itemIndex, 1), true, itemIndex === group.items.length - 1)}${button('移除', () => c.removeItem(groupIndex, itemIndex))}</div></div>
    <label class="field"><span>原料</span><select required @change=${(event) => c.changeIngredient(groupIndex, itemIndex, event.target.value)}><option value="" .selected=${!item.ingredientId}>请选择原料</option>${recordChoices(c.data.ingredients, item.ingredientId, (record) => `${record.name}${record.brand ? ` · ${record.brand}` : ''}`).map((choice) => html`<option value=${choice.id} .selected=${choice.id === item.ingredientId} ?disabled=${choice.disabled}>${choice.label}</option>`)}</select></label>
    ${button('录入新原料与报价', () => c.inline('ingredients', { group: groupIndex, item: itemIndex }))}
    ${select(c, prefix + 'offerId', '供应商与采购报价', item.offerId, offerChoices)}
    ${ingredient ? button('新增此原料的渠道报价', () => c.inline('offers', { group: groupIndex, item: itemIndex }, { ingredientId: ingredient.id, unit: ingredient.baseUnit })) : null}
    ${item.ingredientId && !available.size ? html`<p class="form-hint">此原料没有可用报价，请在原料库补充采购价格，或选择其他原料。</p>` : null}
    <div class="form-grid">${field(c, prefix + 'quantity', '标准用量', item.quantity, { decimal: true })}${select(c, prefix + 'unit', '用量单位', item.unit, Object.keys(units).filter((unit) => units[unit].base === (ingredient?.baseUnit || 'g')).map((unit) => ({ id: unit, label: unit })))}</div>
    ${c.editor.draft.groups.length > 1 ? html`<label class="field"><span>用料所在分组</span><select @change=${(event) => c.moveItem(groupIndex, itemIndex, event.target.value)}>${c.editor.draft.groups.map((record) => html`<option value=${record.id} .selected=${record.id === group.id}>${record.name}</option>`)}</select></label>` : null}
  </section>`;
}

export function renderRecipeEditor(c) {
  const draft = c.editor.draft;
  const calculation = attempt(() => calculateRecipe(draft, draft.yieldCount, c.data));
  return html`${field(c, 'name', '产品配方名称', draft.name, { max: 80 })}<div class="form-grid">${field(c, 'yieldCount', '这份配方产出多少', draft.yieldCount, { decimal: true })}${field(c, 'yieldLabel', '成品单位', draft.yieldLabel, { max: 20, hint: '例如：个、条、盒' })}</div>
    ${draft.groups.map((group, groupIndex) => html`<section class="form-section"><div class="split"><h3>分组 ${groupIndex + 1}</h3><div class="actions">${button('上移', () => c.moveGroup(groupIndex, -1), true, groupIndex === 0)}${button('下移', () => c.moveGroup(groupIndex, 1), true, groupIndex === draft.groups.length - 1)}${button('删除组', () => c.removeGroup(groupIndex))}</div></div>
      ${field(c, `groups.${groupIndex}.name`, '分组名称', group.name, { max: 80, hint: '例如：面皮、馅料、装饰' })}${field(c, `groups.${groupIndex}.process`, '工艺名称', group.process, { optional: true, max: 80, hint: '同名工艺会在生产单内归类，用料仍分别保留' })}${textarea(c, `groups.${groupIndex}.instructions`, '工艺说明', group.instructions)}
      ${group.items.map((item, itemIndex) => ingredientEditor(c, group, item, groupIndex, itemIndex))}${button('添加原料行', () => c.addItem(groupIndex))}
    </section>`)}
    ${button('添加用料分组', () => c.addGroup(), true, draft.groups.length >= 50)}${textarea(c, 'notes', '配方备注', draft.notes)}
    <section class="preview"><h3>成本预览</h3>${calculation.value ? html`<p>整份 ${amount(calculation.value.totalCost)} · 每${draft.yieldLabel} ${amount(calculation.value.unitCost)}</p>` : html`<p class="muted">${calculation.error}；填写完整后显示成本。</p>`}</section>`;
}
