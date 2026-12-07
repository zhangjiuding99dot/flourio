import Dexie from 'dexie';

export const tableNames = ['categories', 'ingredients', 'suppliers', 'offers', 'recipes', 'productions', 'settings'];

export function createDatabase(name = 'flourio-baking-cost') {
  const database = new Dexie(name);
  database.version(1).stores({
    categories: 'id, parentId',
    ingredients: 'id, categoryId',
    suppliers: 'id',
    offers: 'id, ingredientId, supplierId',
    recipes: 'id',
    productions: 'id, date, status',
    settings: 'id',
  });
  database.on('versionchange', () => database.close());
  return database;
}
