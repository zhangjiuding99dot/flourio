import { createDatabase, tableNames } from './database.js';
import { active, requireRecord, validateCatalogRecord } from '../domain/catalog.js';
import { validateRecipe, calculateProduction } from '../domain/recipes.js';
import { emptyData, productionInput, validateBackup } from '../domain/backup.js';

function assertRevision(previous, input) {
  if (previous && previous.revision !== input.revision) throw new Error('这条记录已在其他页面更新，请关闭编辑后重新打开');
  if (!previous && input.revision) throw new Error('原记录已不存在，请重新加载数据');
}

function stamp(record, previous) {
  const now = new Date().toISOString();
  return { ...record, revision: (previous?.revision || 0) + 1, createdAt: previous?.createdAt || now, updatedAt: now, archivedAt: previous?.archivedAt || null };
}

export class Repository {
  constructor(database = createDatabase()) {
    this.database = database;
  }

  async readInsideTransaction() {
    const data = emptyData();
    await Promise.all(tableNames.map(async (name) => { data[name] = await this.database.table(name).toArray(); }));
    return data;
  }

  async read() {
    await this.database.open();
    return this.database.transaction('r', tableNames, () => this.readInsideTransaction());
  }

  async mutate(callback) {
    await this.database.open();
    return this.database.transaction('rw', tableNames, async () => callback(await this.readInsideTransaction()));
  }

  async saveCatalog(type, input) {
    return this.mutate(async (data) => {
      if (!['categories', 'ingredients', 'suppliers', 'offers'].includes(type)) throw new Error('无效的数据类型');
      const previous = data[type].find((record) => record.id === input.id);
      assertRevision(previous, input);
      if (previous && !active(previous)) throw new Error('请先恢复这条归档记录');
      const record = stamp(validateCatalogRecord(type, input, data), previous);
      await this.database.table(type).put(record);
      return record;
    });
  }

  async setArchived(type, id, revision, archived) {
    return this.mutate(async (data) => {
      if (!['categories', 'ingredients', 'suppliers', 'offers', 'recipes'].includes(type)) throw new Error('此类型不支持归档');
      const previous = requireRecord(data[type], id, '记录', true);
      assertRevision(previous, { revision });
      if (archived && type === 'categories' && data.categories.some((item) => item.parentId === id && active(item))) throw new Error('请先归档下级分类');
      const record = { ...stamp(previous, previous), archivedAt: archived ? new Date().toISOString() : null };
      if (!archived) {
        if (type === 'recipes') validateRecipe(record, data);
        else validateCatalogRecord(type, record, data);
      }
      await this.database.table(type).put(record);
      return record;
    });
  }

  async saveIngredient(input, firstOffer = null) {
    return this.mutate(async (data) => {
      const previous = data.ingredients.find((record) => record.id === input.id);
      assertRevision(previous, input);
      if (previous && !active(previous)) throw new Error('请先恢复归档原料');
      if (previous && firstOffer) throw new Error('请在已有原料中单独添加新报价');
      const ingredient = stamp(validateCatalogRecord('ingredients', input, data), previous);
      let offer = null;
      if (firstOffer) {
        offer = stamp(validateCatalogRecord('offers', { ...firstOffer, ingredientId: ingredient.id }, { ...data, ingredients: [...data.ingredients, ingredient] }), null);
      }
      // 首次录入原料与报价一起提交，任一校验或写入失败都不留下半条记录。
      await this.database.ingredients.put(ingredient);
      if (offer) await this.database.offers.put(offer);
      return { ingredient, offer };
    });
  }

  async saveRecipe(input) {
    return this.mutate(async (data) => {
      const previous = data.recipes.find((record) => record.id === input.id);
      assertRevision(previous, input);
      if (previous && !active(previous)) throw new Error('请先恢复归档配方');
      const recipe = stamp(validateRecipe(input, data), previous);
      await this.database.recipes.put(recipe);
      return recipe;
    });
  }

  async saveProduction(input, generate = false) {
    return this.mutate(async (data) => {
      const previous = data.productions.find((record) => record.id === input.id);
      assertRevision(previous, input);
      if (previous && previous.status !== 'draft') throw new Error('已生成的生产单不能修改，请复制创建新单');
      const base = productionInput(input, data);
      let sourceData = null;
      let result = null;
      if (generate) {
        const recipeIds = new Set(base.lines.map((line) => line.recipeId));
        const recipes = data.recipes.filter((recipe) => recipeIds.has(recipe.id));
        const items = recipes.flatMap((recipe) => recipe.groups.flatMap((group) => group.items));
        const ingredientIds = new Set(items.map((item) => item.ingredientId));
        const offerIds = new Set(items.map((item) => item.offerId));
        const offers = data.offers.filter((offer) => offerIds.has(offer.id));
        const supplierIds = new Set(offers.map((offer) => offer.supplierId));
        sourceData = structuredClone({ ...emptyData(), categories: data.categories, ingredients: data.ingredients.filter((item) => ingredientIds.has(item.id)), suppliers: data.suppliers.filter((item) => supplierIds.has(item.id)), offers, recipes });
        result = calculateProduction(base.lines, sourceData);
      }
      const production = stamp({ ...base, status: generate ? 'generated' : 'draft', sourceData, result }, previous);
      await this.database.productions.put(production);
      return production;
    });
  }

  async completeProduction(id, revision) {
    return this.mutate(async (data) => {
      const previous = requireRecord(data.productions, id, '生产单');
      assertRevision(previous, { revision });
      if (previous.status !== 'generated') throw new Error('只有已生成的生产单可以标记完成');
      await this.database.productions.put({ ...stamp(previous, previous), status: 'completed' });
    });
  }

  async backup() {
    return { app: 'flourio', schemaVersion: 1, exportedAt: new Date().toISOString(), data: await this.read() };
  }

  async restore(backup, confirmed = false) {
    if (!confirmed) throw new Error('请先确认覆盖恢复');
    const data = validateBackup(backup);
    await this.database.open();
    await this.database.transaction('rw', tableNames, async () => {
      for (const name of tableNames) {
        await this.database.table(name).clear();
        await this.database.table(name).bulkPut(data[name]);
      }
    });
  }
}
