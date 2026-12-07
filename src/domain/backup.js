import { text, positive, validateCatalogRecord } from './catalog.js';
import { validateRecipe, calculateProduction } from './recipes.js';

export const dataTables = ['categories', 'ingredients', 'suppliers', 'offers', 'recipes', 'productions', 'settings'];
export const emptyData = () => Object.fromEntries(dataTables.map((name) => [name, []]));

function timestamp(value, label) {
  if (typeof value !== 'string' || !Number.isFinite(Date.parse(value))) throw new Error(`${label}时间格式不正确`);
  return value;
}

function metadata(record) {
  if (!Number.isSafeInteger(record.revision) || record.revision < 1) throw new Error('记录版本格式不正确');
  return { revision: record.revision, createdAt: timestamp(record.createdAt, '创建'), updatedAt: timestamp(record.updatedAt, '更新'), archivedAt: record.archivedAt ? timestamp(record.archivedAt, '归档') : null };
}

export function productionInput(input, data) {
  const result = { id: text(input.id, '生产单标识', 128), name: text(input.name, '生产单名称', 80), date: text(input.date, '生产日期', 10), lines: [] };
  const parsedDate = new Date(result.date);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(result.date) || !Number.isFinite(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== result.date) throw new Error('生产日期无效');
  if (!Array.isArray(input.lines) || !input.lines.length || input.lines.length > 100) throw new Error('请选择1～100个配方');
  result.lines = input.lines.map((line) => ({ recipeId: text(line.recipeId, '配方标识', 128), targetCount: positive(line.targetCount, '目标产量', true).toString() }));
  if (data) calculateProduction(result.lines, data);
  return result;
}

export function validateData(input, snapshots = true) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('备份缺少数据内容');
  const result = emptyData();
  for (const name of dataTables) {
    if (!Array.isArray(input[name]) || input[name].length > 10000) throw new Error(`${name}数据格式或数量不正确`);
    const ids = new Set();
    for (const item of input[name]) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) throw new Error('记录格式不正确');
      const id = text(item.id, '记录标识', 128);
      if (ids.has(id)) throw new Error(`${name}存在重复标识`);
      ids.add(id);
    }
  }
  // 按引用关系逐层校验，归档记录仍需保留可还原的历史引用。
  for (const name of ['categories', 'ingredients', 'suppliers', 'offers']) {
    result[name] = input[name].map((record) => ({ ...validateCatalogRecord(name, record, input, true), ...metadata(record) }));
  }
  result.recipes = input.recipes.map((record) => ({ ...validateRecipe(record, result, true), ...metadata(record) }));
  result.settings = input.settings.map((record) => {
    if (record.id !== 'preferences') throw new Error('不支持的设置记录');
    return { id: 'preferences', currency: 'CNY', ...metadata(record) };
  });
  if (!snapshots && input.productions.length) throw new Error('生产快照不能嵌套生产单');
  result.productions = input.productions.map((record) => {
    const base = { ...productionInput(record), ...metadata(record) };
    if (!['draft', 'generated', 'completed'].includes(record.status)) throw new Error('生产单状态不正确');
    if (record.status === 'draft') {
      for (const line of base.lines) {
        if (!result.recipes.some((recipe) => recipe.id === line.recipeId)) throw new Error('生产草稿引用的配方不存在');
      }
      return { ...base, status: 'draft', sourceData: null, result: null };
    }
    const sourceData = validateData(record.sourceData, false);
    const calculation = calculateProduction(base.lines, sourceData);
    // 还原时重算快照，不信任备份文件中可被改写的汇总金额。
    return { ...base, status: record.status, sourceData, result: calculation };
  });
  return result;
}

export function validateBackup(backup) {
  if (!backup || backup.app !== 'flourio' || backup.schemaVersion !== 1) throw new Error('不是受支持的 Flourio 备份（版本1）');
  if (new TextEncoder().encode(JSON.stringify(backup)).length > 10 * 1024 * 1024) throw new Error('备份文件超过10MB');
  timestamp(backup.exportedAt, '备份');
  return validateData(backup.data);
}

export function exportCsv(result) {
  const cell = (value) => {
    let content = String(value ?? '');
    if (/^[\s]*[=+\-@]/.test(content)) content = "'" + content;
    return '"' + content.replaceAll('"', '""') + '"';
  };
  const rows = [['原料', '品牌', '供应商', '需求量', '单位', '原料成本（元）', '整份采购数量', '采购估算（元）', '用途']];
  for (const item of result.ingredients) {
    rows.push([item.ingredientName, item.brand, item.supplierName, item.quantity, item.baseUnit, item.cost, item.purchasePackages, item.purchaseCost, item.sources.map((source) => `${source.recipeName}/${source.groupName}: ${source.quantity}${item.baseUnit}`).join('；')]);
  }
  return '\uFEFF' + rows.map((row) => row.map(cell).join(',')).join('\r\n');
}
