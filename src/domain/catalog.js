import Decimal from 'decimal.js';

export const D = Decimal.clone({ precision: 40, rounding: Decimal.ROUND_HALF_UP, toExpNeg: -50, toExpPos: 50 });
export const units = { g: { base: 'g', factor: '1' }, kg: { base: 'g', factor: '1000' }, ml: { base: 'ml', factor: '1' }, L: { base: 'ml', factor: '1000' }, 个: { base: '个', factor: '1' } };
export const baseUnits = ['g', 'ml', '个'];

export function text(value, label, max = 200, required = true) {
  if (typeof value !== 'string') throw new Error(`${label}格式不正确`);
  const result = value.trim();
  if (required && !result) throw new Error(`请填写${label}`);
  if (result.length > max) throw new Error(`${label}最多${max}个字符`);
  return result;
}

export function positive(value, label, integer = false) {
  const raw = String(value ?? '').trim();
  if (!/^(?:\d{1,12}(?:\.\d{0,12})?|\.\d{1,12})$/.test(raw)) throw new Error(`${label}须为有效数字，最多12位整数和12位小数`);
  const number = new D(raw);
  if (!number.isFinite() || !number.gt(0)) throw new Error(`${label}必须大于0`);
  if (integer && !number.isInteger()) throw new Error(`${label}必须为整数`);
  return number;
}

export function normalize(value, unit, baseUnit) {
  if (!units[unit] || units[unit].base !== baseUnit) throw new Error(`单位 ${unit} 不能换算为 ${baseUnit}`);
  return positive(value, '数量').mul(units[unit].factor);
}

export function offerCost(offer, ingredient) {
  const totalQuantity = normalize(offer.quantityPerPackage, offer.unit, ingredient.baseUnit).mul(positive(offer.packageCount, '包装数量', true));
  const unitCost = positive(offer.totalPrice, '采购价格').div(totalQuantity);
  return { totalQuantity: totalQuantity.toString(), unitCost: unitCost.toString() };
}

export function money(value) {
  return new D(value).toFixed(2);
}

export function quantity(value) {
  return new D(value).toDecimalPlaces(4).toString();
}

export function active(record) {
  return Boolean(record) && !record.archivedAt;
}

export function requireRecord(records, id, label, allowArchived = false) {
  const record = records.find((item) => item.id === id);
  if (!record || (!allowArchived && !active(record))) throw new Error(`${label}不存在或已归档，请重新选择`);
  return record;
}

export function categoryLabel(data, id) {
  const category = data.categories.find((item) => item.id === id);
  if (!category) return '未分类';
  const parent = data.categories.find((item) => item.id === category.parentId);
  return parent ? `${parent.name} / ${category.name}` : category.name;
}

export function validateCatalogRecord(type, input, data, allowArchivedRefs = false) {
  const record = { id: text(input.id, '记录标识', 128) };
  if (type !== 'offers') record.name = text(input.name ?? '', '名称', 80);
  if (type === 'categories') {
    record.parentId = input.parentId || '';
    if (record.parentId) {
      const parent = requireRecord(data.categories, record.parentId, '上级分类', allowArchivedRefs);
      if (parent.parentId || parent.id === record.id || data.categories.some((item) => item.parentId === record.id)) throw new Error('分类最多两级，且不能将自己作为上级');
    }
    if (active(input) && data.categories.some((item) => item.id !== record.id && active(item) && item.name === record.name && (item.parentId || '') === record.parentId)) throw new Error('同级分类名称已存在');
  } else if (type === 'suppliers') {
    record.contact = text(input.contact ?? '', '联系方式', 200, false);
    record.notes = text(input.notes ?? '', '供应商备注', 2000, false);
  } else if (type === 'ingredients') {
    if (!baseUnits.includes(input.baseUnit)) throw new Error('请选择原料的基础计量单位');
    record.baseUnit = input.baseUnit;
    record.brand = text(input.brand ?? '', '品牌', 80, false);
    record.categoryId = input.categoryId || '';
    if (record.categoryId) requireRecord(data.categories, record.categoryId, '原料分类', allowArchivedRefs);
    const previous = data.ingredients.find((item) => item.id === record.id);
    if (previous && previous.baseUnit !== record.baseUnit && data.offers.some((item) => item.ingredientId === record.id)) throw new Error('已有报价的原料不能更改计量维度，请新建原料');
  } else if (type === 'offers') {
    delete record.name;
    if (input.currency && input.currency !== 'CNY') throw new Error('首版仅支持人民币 CNY 报价');
    const ingredient = requireRecord(data.ingredients, input.ingredientId, '原料', allowArchivedRefs);
    requireRecord(data.suppliers, input.supplierId, '供应商', allowArchivedRefs);
    Object.assign(record, {
      ingredientId: ingredient.id,
      supplierId: input.supplierId,
      label: text(input.label ?? '', '规格名称', 80, false),
      packageCount: positive(input.packageCount, '包装数量', true).toString(),
      quantityPerPackage: positive(input.quantityPerPackage, '每包净含量').toString(),
      unit: input.unit,
      totalPrice: positive(input.totalPrice, '整份采购价格').toString(),
      currency: 'CNY',
      effectiveAt: input.effectiveAt || '',
      notes: text(input.notes ?? '', '报价备注', 2000, false),
    });
    if (record.effectiveAt && !/^\d{4}-\d{2}-\d{2}$/.test(record.effectiveAt)) throw new Error('报价日期格式不正确');
    const previous = data.offers.find((item) => item.id === record.id);
    if (previous && previous.ingredientId !== record.ingredientId) throw new Error('已有报价不能更换所属原料');
    offerCost(record, ingredient);
  } else {
    throw new Error('不支持的原料管理记录');
  }
  return record;
}
