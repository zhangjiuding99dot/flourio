import 'fake-indexeddb/auto';
import { Repository } from '../src/data/repository.js';
import { createDatabase } from '../src/data/database.js';

export async function fixture(t) {
  const repo = new Repository(createDatabase('flourio-test-' + crypto.randomUUID()));
  t.after(() => repo.database.delete());
  const supplier = await repo.saveCatalog('suppliers', { id: 'supplier-a', revision: 0, name: '渠道A', contact: '', notes: '周一配送' });
  const supplierB = await repo.saveCatalog('suppliers', { id: 'supplier-b', revision: 0, name: '渠道B', contact: '', notes: '' });
  const flour = await repo.saveIngredient({ id: 'flour', revision: 0, name: '面粉', brand: '品牌A', baseUnit: 'g', categoryId: '' }, { id: 'flour-a', supplierId: supplier.id, packageCount: '1', quantityPerPackage: '1', unit: 'kg', totalPrice: '20' });
  const butter = await repo.saveIngredient({ id: 'butter', revision: 0, name: '黄油', brand: '', baseUnit: 'g', categoryId: '' }, { id: 'butter-a', supplierId: supplier.id, packageCount: '1', quantityPerPackage: '5', unit: 'kg', totalPrice: '200' });
  const recipe = await repo.saveRecipe({ id: 'recipe-a', revision: 0, name: '测试面包', yieldCount: '10', yieldLabel: '个', notes: '', groups: [{ id: 'dough', name: '面皮', process: '揉面', instructions: '先混合干料', items: [{ id: 'line-1', ingredientId: flour.ingredient.id, offerId: flour.offer.id, quantity: '500', unit: 'g' }, { id: 'line-2', ingredientId: butter.ingredient.id, offerId: butter.offer.id, quantity: '100', unit: 'g' }] }] });
  return { repo, supplier, supplierB, flour, butter, recipe };
}
