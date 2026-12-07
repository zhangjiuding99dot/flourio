import { html } from 'lit';
import { active, baseUnits, units, categoryLabel, offerCost } from '../domain/catalog.js';
import { field, select, textarea, button, amount, unitPrice, recordChoices, empty } from '../components/forms.js';

const matches = (query, ...values) => values.join(' ').toLocaleLowerCase().includes(query.trim().toLocaleLowerCase());

function renderOffer(c, offer) {
  const ingredient = c.data.ingredients.find((item) => item.id === offer.ingredientId);
  const supplier = c.data.suppliers.find((item) => item.id === offer.supplierId);
  const pricing = offerCost(offer, ingredient);
  return html`<section class="quote-row">
    <div class="split"><strong>${supplier?.name || '供应商缺失'}${!active(supplier) ? '（已归档）' : ''}</strong>${amount(offer.totalPrice)}</div>
    <p>${offer.label || '采购规格'} · ${offer.packageCount} × ${offer.quantityPerPackage}${offer.unit}</p>
    <p class="price">¥${unitPrice(pricing.unitCost)} / ${ingredient.baseUnit} · ${offer.effectiveAt || '未填报价日期'}</p>
    ${offer.notes ? html`<p class="notes">${offer.notes}</p>` : null}
    <div class="actions">${offer.archivedAt ? html`<span class="tag">已归档</span>` : button('编辑报价', () => c.open('offers', offer))}${button(offer.archivedAt ? '恢复报价' : '归档报价', () => c.archive('offers', offer))}</div>
  </section>`;
}

function categoryManagement(c) {
  return html`<details class="panel management"><summary>分类管理 <span class="muted">${c.data.categories.filter(active).length} 个分类</span></summary>
    <div class="actions">${button('新增分类', () => c.open('categories'))}</div>
    <div class="category-list">${c.data.categories.filter((item) => c.showArchived || active(item)).map((item) => html`<div class="split category-row"><span>${categoryLabel(c.data, item.id)} ${item.archivedAt ? '（已归档）' : ''}</span><div class="actions">${!item.archivedAt ? button('编辑', () => c.open('categories', item)) : null}${button(item.archivedAt ? '恢复' : '归档', () => c.archive('categories', item))}</div></div>`)}</div>
  </details>`;
}

export function renderCatalog(c, pageId) {
  const isSuppliers = pageId === 'suppliers';
  const records = isSuppliers ? c.data.suppliers : c.data.ingredients;
  const visible = records.filter((record) => {
    if (!c.showArchived && !active(record)) return false;
    if (!matches(c.query, record.name, record.brand || '', record.contact || '', record.notes || '')) return false;
    if (!isSuppliers && c.categoryId && record.categoryId !== c.categoryId && !c.data.categories.some((category) => category.id === record.categoryId && category.parentId === c.categoryId)) return false;
    if (!isSuppliers && c.supplierId && !c.data.offers.some((offer) => offer.ingredientId === record.id && offer.supplierId === c.supplierId && active(offer))) return false;
    return true;
  });
  return html`
    <div class="toolbar"><input aria-label=${isSuppliers ? '搜索供应商' : '搜索原料或品牌'} placeholder=${isSuppliers ? '搜索供应商、联系方式、备注' : '搜索原料或品牌'} .value=${c.query} @input=${(event) => c.set('query', event.target.value)} />${button(isSuppliers ? '新增供应商' : '新增原料', () => c.open(isSuppliers ? 'suppliers' : 'ingredients'), false, c.busy)}</div>
    ${!isSuppliers ? html`<div class="filters"><select aria-label="按分类筛选" @change=${(event) => c.set('categoryId', event.target.value)}><option value="">全部分类</option>${c.data.categories.filter(active).map((item) => html`<option value=${item.id} .selected=${c.categoryId === item.id}>${categoryLabel(c.data, item.id)}</option>`)}</select><select aria-label="按供应商筛选" @change=${(event) => c.set('supplierId', event.target.value)}><option value="">全部供应商</option>${c.data.suppliers.filter(active).map((item) => html`<option value=${item.id} .selected=${c.supplierId === item.id}>${item.name}</option>`)}</select></div>` : null}
    <label class="check"><input type="checkbox" .checked=${c.showArchived} @change=${(event) => c.set('showArchived', event.target.checked)} />显示已归档记录</label>
    ${!isSuppliers ? categoryManagement(c) : null}
    ${!visible.length ? empty(records.length ? '没有符合条件的记录' : `先记下第一${isSuppliers ? '家供应商' : '款原料'}`, records.length ? '试试其他关键词或筛选条件。' : '从常用的采购渠道与原料开始，逐步建立自己的成本资料。') : null}
    <div class="record-list">${visible.map((record) => html`<article class="panel">
      <div class="split"><h2>${record.name}</h2>${record.archivedAt ? html`<span class="tag">已归档</span>` : null}</div>
      ${isSuppliers ? html`<p class="muted">${record.contact || '未填写联系方式'}</p>${record.notes ? html`<p class="notes">${record.notes}</p>` : null}` : html`<p class="muted">${record.brand || '未填写品牌'} · ${categoryLabel(c.data, record.categoryId)} · 按 ${record.baseUnit} 计量</p>`}
      <div class="actions">${!record.archivedAt ? button('编辑', () => c.open(isSuppliers ? 'suppliers' : 'ingredients', record)) : null}${button(record.archivedAt ? '恢复' : '归档', () => c.archive(isSuppliers ? 'suppliers' : 'ingredients', record))}${!isSuppliers ? button(c.expandedIngredientId === record.id ? '收起报价' : `渠道报价（${c.offersFor(record.id).length}）`, () => c.set('expandedIngredientId', c.expandedIngredientId === record.id ? '' : record.id)) : null}</div>
      ${!isSuppliers && c.expandedIngredientId === record.id ? html`<div class="quotes">${c.data.offers.filter((offer) => offer.ingredientId === record.id && (c.showArchived || active(offer))).map((offer) => renderOffer(c, offer))}${!c.data.offers.some((offer) => offer.ingredientId === record.id) ? html`<p class="muted">还没有报价，添加采购规格和价格后才能计算配方成本。</p>` : null}${!record.archivedAt ? button('添加渠道报价', () => c.open('offers', null, { ingredientId: record.id, unit: record.baseUnit })) : null}</div>` : null}
    </article>`)}</div>
  `;
}

function quoteFields(c, draft, prefix, ingredientBase) {
  const path = (name) => prefix + name;
  const choices = recordChoices(c.data.suppliers, draft.supplierId);
  return html`
    ${select(c, path('supplierId'), '供应商渠道', draft.supplierId, choices)}
    ${button('新增供应商', () => c.inline('suppliers'))}
    ${field(c, path('label'), '规格名称', draft.label, { optional: true, max: 80, hint: '例如：整箱、门店零售、批发规格' })}
    <div class="form-grid">${field(c, path('packageCount'), '一份包含几包', draft.packageCount, { decimal: true })}${field(c, path('quantityPerPackage'), '每包净含量', draft.quantityPerPackage, { decimal: true })}</div>
    <div class="form-grid">${select(c, path('unit'), '规格单位', draft.unit, Object.keys(units).filter((unit) => units[unit].base === ingredientBase).map((unit) => ({ id: unit, label: unit })))}${field(c, path('totalPrice'), '整份实付价格（元）', draft.totalPrice, { decimal: true, hint: '将优惠或运费直接计入实付价' })}</div>
    ${field(c, path('effectiveAt'), '报价日期', draft.effectiveAt, { type: 'date', optional: true })}
    ${textarea(c, path('notes'), '报价备注', draft.notes)}
  `;
}

export function renderCatalogEditor(c) {
  const { type, draft } = c.editor;
  if (type === 'categories') return html`${field(c, 'name', '分类名称', draft.name, { max: 80 })}${select(c, 'parentId', '上级分类', draft.parentId, recordChoices(c.data.categories.filter((item) => !item.parentId && item.id !== draft.id), draft.parentId), true)}`;
  if (type === 'suppliers') return html`${field(c, 'name', '供应商名称', draft.name, { max: 80 })}${field(c, 'contact', '联系方式', draft.contact, { optional: true })}${textarea(c, 'notes', '采购与渠道备注', draft.notes)}`;
  if (type === 'offers') {
    const ingredient = c.data.ingredients.find((item) => item.id === draft.ingredientId);
    return html`<p class="form-hint">${ingredient?.name} · 每份报价按完整包装计算。</p>${quoteFields(c, draft, '', ingredient?.baseUnit)}`;
  }
  const inlineRecipe = c.stack.some((entry) => entry.editor.type === 'recipes');
  return html`
    ${field(c, 'name', '原料名称', draft.name, { max: 80 })}${field(c, 'brand', '品牌', draft.brand, { optional: true, max: 80 })}
    ${select(c, 'categoryId', '原料分类', draft.categoryId, recordChoices(c.data.categories, draft.categoryId, (record) => categoryLabel(c.data, record.id)), true)}${button('新增分类', () => c.inline('categories'))}
    ${select(c, 'baseUnit', '基础计量单位', draft.baseUnit, baseUnits.map((unit) => ({ id: unit, label: unit })))}
    ${!draft.revision ? html`<section class="form-section"><h3>首个渠道报价</h3>${!inlineRecipe ? html`<label class="check"><input type="checkbox" .checked=${draft.withOffer} @change=${(event) => c.edit('withOffer', event.target.checked)} />同时录入采购规格和价格</label>` : html`<p class="form-hint">原料和首份报价一起保存，完成后返回当前配方。</p>`}${draft.withOffer ? quoteFields(c, draft.initialOffer, 'initialOffer.', draft.baseUnit) : html`<p class="muted">暂不录入价格的原料，需要补齐报价后才能用于配方。</p>`}</section>` : null}
  `;
}
