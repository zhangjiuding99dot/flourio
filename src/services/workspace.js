import { Repository } from '../data/repository.js';
import { active } from '../domain/catalog.js';
import { emptyData, validateBackup, exportCsv } from '../domain/backup.js';

export function today() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

const id = () => crypto.randomUUID();
const newItem = () => ({ id: id(), ingredientId: '', offerId: '', quantity: '', unit: 'g' });
const newGroup = () => ({ id: id(), name: '基础用料', process: '', instructions: '', items: [newItem()] });

export function errorMessage(error) {
  if (error?.name === 'QuotaExceededError') return '本地存储空间不足。请先导出备份，释放空间后重试；当前输入仍保留。';
  if (['SecurityError', 'InvalidStateError', 'OpenFailedError', 'DatabaseClosedError'].includes(error?.name)) return '当前无法访问本地数据，请确认浏览器允许此站点存储，然后重试。';
  return error?.message || '操作失败，请重试。';
}

export function download(content, filename, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename.replace(/[\\/<>:"|?*\u0000-\u001f]/g, '-');
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export class Workspace {
  constructor(update, navigate, repository = new Repository()) {
    this.update = update;
    this.navigate = navigate;
    this.repository = repository;
    this.data = emptyData();
    this.storageEstimate = null;
    this.loading = true;
    this.loaded = false;
    this.busy = false;
    this.error = '';
    this.message = '';
    this.query = '';
    this.categoryId = '';
    this.supplierId = '';
    this.showArchived = false;
    this.expandedIngredientId = '';
    this.selectedRecipeId = '';
    this.selectedProductionId = '';
    this.editor = null;
    this.stack = [];
    this.dirty = false;
  }

  async load() {
    this.loading = true;
    this.error = '';
    this.update();
    try {
      this.data = await this.repository.read();
      this.loaded = true;
      if (globalThis.navigator?.storage?.estimate) {
        try { this.storageEstimate = await navigator.storage.estimate(); }
        catch { this.storageEstimate = null; }
      }
    }
    catch (error) { this.error = errorMessage(error); }
    finally { this.loading = false; this.update(); }
  }

  async perform(operation, message) {
    if (this.busy) return;
    this.busy = true;
    this.error = '';
    if (this.editor) this.editor.error = '';
    this.update();
    try {
      const result = await operation();
      this.message = message;
      await this.load();
      return { result };
    } catch (error) {
      if (this.editor) this.editor.error = errorMessage(error);
      else this.error = errorMessage(error);
      return null;
    } finally { this.busy = false; this.update(); }
  }

  set(key, value) { this[key] = value; this.update(); }

  offersFor(ingredientId) {
    return this.data.offers.filter((offer) => offer.ingredientId === ingredientId && active(offer) && active(this.data.suppliers.find((supplier) => supplier.id === offer.supplierId)));
  }

  open(type, record = null, extra = {}) {
    const base = { id: id(), revision: 0, name: '' };
    let draft = base;
    if (type === 'ingredients') draft = { ...base, brand: '', categoryId: '', baseUnit: 'g', withOffer: true, initialOffer: { id: id(), supplierId: '', packageCount: '1', quantityPerPackage: '', unit: 'g', totalPrice: '', label: '', notes: '', effectiveAt: today() } };
    if (type === 'suppliers') draft = { ...base, contact: '', notes: '' };
    if (type === 'categories') draft = { ...base, parentId: '' };
    if (type === 'offers') draft = { ...base, ingredientId: '', supplierId: '', packageCount: '1', quantityPerPackage: '', unit: 'g', totalPrice: '', label: '', notes: '', effectiveAt: today() };
    if (type === 'recipes') draft = { ...base, yieldCount: '', yieldLabel: '个', notes: '', groups: [newGroup()] };
    if (type === 'productions') draft = { ...base, name: `${today()} 生产计划`, date: today(), lines: [{ recipeId: '', targetCount: '' }] };
    this.editor = { type, draft: structuredClone(record || { ...draft, ...extra }), error: '' };
    this.dirty = false;
    this.update();
  }

  inline(type, target = null, extra = {}) {
    this.stack.push({ editor: this.editor, dirty: this.dirty, target });
    this.open(type, null, extra);
  }

  edit(path, value) {
    const keys = path.split('.');
    const draft = structuredClone(this.editor.draft);
    let parent = draft;
    for (const key of keys.slice(0, -1)) parent = parent[key];
    parent[keys.at(-1)] = value;
    if (path === 'baseUnit' && draft.initialOffer) draft.initialOffer.unit = value;
    this.editor = { ...this.editor, draft, error: '' };
    this.dirty = true;
    this.update();
  }

  hasUnsavedWork() { return this.dirty || this.stack.some((entry) => entry.dirty); }

  canLeave(allEditors = false) {
    if (this.busy) return false;
    const hasChanges = allEditors ? this.hasUnsavedWork() : this.dirty;
    return !hasChanges || window.confirm('还有未保存的内容，确定放弃这些修改吗？');
  }

  cancel() {
    if (!this.canLeave()) return;
    const parent = this.stack.pop();
    this.editor = parent?.editor || null;
    this.dirty = parent?.dirty || false;
    this.update();
  }

  async save(generate = false) {
    const editor = this.editor;
    if (!editor || this.busy) return;
    let message = generate ? '生产单已生成，配方与报价已保存为快照。' : '已保存到当前浏览器。';
    if (editor.type === 'restore') message = `备份已恢复：${editor.backup.data.ingredients.length} 款原料、${editor.backup.data.recipes.length} 份配方、${editor.backup.data.productions.length} 张生产单。`;
    const outcome = await this.perform(async () => {
      if (editor.type === 'ingredients') return this.repository.saveIngredient(editor.draft, !editor.draft.revision && editor.draft.withOffer ? editor.draft.initialOffer : null);
      if (editor.type === 'recipes') return this.repository.saveRecipe(editor.draft);
      if (editor.type === 'productions') return this.repository.saveProduction(editor.draft, generate);
      if (editor.type === 'restore') return this.repository.restore(editor.backup, true);
      return this.repository.saveCatalog(editor.type, editor.draft);
    }, message);
    if (!outcome) return;
    const result = outcome.result;
    const parent = this.stack.pop();
    this.editor = parent?.editor || null;
    this.dirty = parent?.dirty || false;
    if (parent && editor.type === 'suppliers') {
      if (this.editor.type === 'ingredients') this.edit('initialOffer.supplierId', result.id);
      if (this.editor.type === 'offers') this.edit('supplierId', result.id);
    }
    if (parent && editor.type === 'categories' && this.editor.type === 'ingredients') this.edit('categoryId', result.id);
    if (parent && editor.type === 'ingredients' && this.editor.type === 'recipes' && parent.target) {
      const { group, item } = parent.target;
      this.edit(`groups.${group}.items.${item}.ingredientId`, result.ingredient.id);
      this.edit(`groups.${group}.items.${item}.offerId`, result.offer?.id || '');
      this.edit(`groups.${group}.items.${item}.unit`, result.ingredient.baseUnit);
      this.edit(`groups.${group}.items.${item}.quantity`, '');
    }
    if (parent && editor.type === 'offers' && this.editor.type === 'recipes' && parent.target) this.edit(`groups.${parent.target.group}.items.${parent.target.item}.offerId`, result.id);
    if (editor.type === 'recipes') this.selectedRecipeId = result.id;
    if (editor.type === 'productions') this.selectedProductionId = result.id;
    if (editor.type === 'restore') { this.selectedProductionId = ''; this.selectedRecipeId = ''; this.expandedIngredientId = ''; }
    this.update();
  }

  async archive(type, record) {
    if (!window.confirm(record.archivedAt ? `恢复“${record.name || record.label || '这条报价'}”？` : '归档后不会删除历史引用，但不能用于新的配方和生产。确定归档吗？')) return;
    await this.perform(() => this.repository.setArchived(type, record.id, record.revision, !record.archivedAt), record.archivedAt ? '记录已恢复。' : '记录已归档。');
  }

  changeIngredient(group, item, ingredientId) {
    const ingredient = this.data.ingredients.find((record) => record.id === ingredientId);
    this.edit(`groups.${group}.items.${item}.ingredientId`, ingredientId);
    this.edit(`groups.${group}.items.${item}.offerId`, this.offersFor(ingredientId)[0]?.id || '');
    this.edit(`groups.${group}.items.${item}.unit`, ingredient?.baseUnit || 'g');
    this.edit(`groups.${group}.items.${item}.quantity`, '');
  }

  addGroup() { this.edit('groups', [...this.editor.draft.groups, newGroup()]); }
  addItem(group) { this.edit(`groups.${group}.items`, [...this.editor.draft.groups[group].items, newItem()]); }
  removeGroup(group) { if (window.confirm('删除这个用料分组及其原料行？')) this.edit('groups', this.editor.draft.groups.filter((_, index) => index !== group)); }
  removeItem(group, item) { this.edit(`groups.${group}.items`, this.editor.draft.groups[group].items.filter((_, index) => index !== item)); }
  moveGroup(index, direction) {
    const groups = [...this.editor.draft.groups];
    const target = index + direction;
    if (target < 0 || target >= groups.length) return;
    [groups[index], groups[target]] = [groups[target], groups[index]];
    this.edit('groups', groups);
  }
  moveItem(groupIndex, itemIndex, targetId) {
    const groups = structuredClone(this.editor.draft.groups);
    const target = groups.find((group) => group.id === targetId);
    if (!target || target.id === groups[groupIndex].id) return;
    target.items.push(groups[groupIndex].items.splice(itemIndex, 1)[0]);
    this.edit('groups', groups);
  }

  reorderItem(groupIndex, itemIndex, direction) {
    const items = [...this.editor.draft.groups[groupIndex].items];
    const target = itemIndex + direction;
    if (target < 0 || target >= items.length) return;
    [items[itemIndex], items[target]] = [items[target], items[itemIndex]];
    this.edit(`groups.${groupIndex}.items`, items);
  }

  copyRecipe(recipe) {
    this.open('recipes', { ...recipe, id: id(), revision: 0, name: `${recipe.name}（副本）`, archivedAt: null });
    this.dirty = true;
  }

  startProduction(recipe = null, source = null) {
    if (!this.navigate('production')) return;
    let lines = [{ recipeId: '', targetCount: '' }];
    if (recipe) lines = [{ recipeId: recipe.id, targetCount: recipe.yieldCount }];
    if (source) lines = structuredClone(source.lines);
    this.open('productions', null, { lines });
  }

  async complete(production) {
    if (!window.confirm('将此生产单标记为已完成？这不会扣减库存。')) return;
    await this.perform(() => this.repository.completeProduction(production.id, production.revision), '生产单已完成。');
  }

  async exportBackup() {
    await this.perform(async () => download(JSON.stringify(await this.repository.backup(), null, 2), `flourio-backup-${today()}.json`, 'application/json'), '已发起备份下载，请确认文件已保存。');
  }

  async retainStorage() {
    await this.perform(async () => {
      if (!navigator.storage?.persist) throw new Error('当前浏览器未提供此功能，请通过定期备份保留数据');
      const retained = await navigator.storage.persist();
      if (!retained) throw new Error('浏览器暂未批准长期保留，请继续定期导出备份');
    }, '浏览器已批准长期保留本地数据，仍建议定期备份。');
  }

  async chooseBackup(file) {
    if (!file || this.busy) return;
    await this.perform(async () => {
      if (file.size > 10 * 1024 * 1024) throw new Error('请选择不超过10MB的备份文件');
      let backup;
      try { backup = JSON.parse(await file.text()); }
      catch { throw new Error('文件不是有效的 JSON 备份，请重新选择 Flourio 导出的文件'); }
      const validated = validateBackup(backup);
      this.editor = { type: 'restore', draft: {}, backup: { ...backup, data: validated }, error: '' };
      this.dirty = false;
    }, '备份已校验，请检查后确认是否覆盖。');
  }

  exportProduction(production) {
    download(exportCsv(production.result), `${production.name}-原料表.csv`, 'text/csv;charset=utf-8');
  }
}
