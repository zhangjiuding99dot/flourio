import test from 'node:test';
import assert from 'node:assert/strict';
import { D, positive, normalize, offerCost, money, validateCatalogRecord } from '../src/domain/catalog.js';
import { calculateRecipe, calculateProduction } from '../src/domain/recipes.js';
import { validateBackup, exportCsv } from '../src/domain/backup.js';
import { fixture } from './fixtures.js';

test('十进制运算与同维度换算保持精度，禁止无系数的跨维度转换', () => {
  assert.equal(new D('0.1').plus('0.2').toString(), '0.3');
  assert.equal(normalize('1.25', 'kg', 'g').toString(), '1250');
  assert.equal(normalize('0.5', 'L', 'ml').toString(), '500');
  assert.throws(() => normalize('100', 'ml', 'g'), /不能换算/);
  for (const value of ['0', '-1', 'NaN', 'Infinity', '1e3', '', '0x10']) assert.throws(() => positive(value, '数量'));
  assert.throws(() => positive('1.5', '成品数量', true), /整数/);
});

test('整箱规格按包数和净含量计算，不按展示位数截断单价', () => {
  const pricing = offerCost({ packageCount: '12', quantityPerPackage: '250', unit: 'g', totalPrice: '90' }, { baseUnit: 'g' });
  assert.equal(pricing.totalQuantity, '3000');
  assert.equal(pricing.unitCost, '0.03');
  const tiny = offerCost({ packageCount: '1', quantityPerPackage: '1000', unit: 'g', totalPrice: '0.001' }, { baseUnit: 'g' });
  assert.equal(tiny.unitCost, '0.000001');
});

test('配方按产量缩放，成本和单件成本与需求示例一致', async (t) => {
  const { repo, recipe } = await fixture(t);
  const result = calculateRecipe(recipe, '25', await repo.read());
  assert.equal(result.scale, '2.5');
  assert.equal(result.groups[0].items[0].quantity, '1250');
  assert.equal(result.groups[0].items[1].quantity, '250');
  assert.equal(money(result.totalCost), '35.00');
  assert.equal(money(result.unitCost), '1.40');
  assert.throws(() => calculateRecipe({ ...recipe, groups: [] }, '10', {}), /至少一个分组/);
});

test('多配方按同原料同报价汇总，工艺只归类不混合配方', async (t) => {
  const { repo, recipe } = await fixture(t);
  await repo.saveRecipe({ ...recipe, id: 'recipe-b', revision: 0, name: '另一配方', yieldCount: '5', groups: [{ ...recipe.groups[0], items: [{ ...recipe.groups[0].items[0], quantity: '200' }] }] });
  const result = calculateProduction([{ recipeId: recipe.id, targetCount: '25' }, { recipeId: 'recipe-b', targetCount: '10' }], await repo.read());
  assert.equal(result.ingredients.find((item) => item.ingredientId === 'flour').quantity, '1650');
  assert.equal(money(result.totalCost), '43.00');
  assert.equal(result.products.length, 2);
  assert.equal(result.processes[0].tasks.length, 2);
  assert.equal(result.ingredients.find((item) => item.ingredientId === 'flour').sources.length, 2);
});

test('同一原料的不同渠道报价保持独立，采购估算按整份包装取整', async (t) => {
  const { repo, recipe, supplierB } = await fixture(t);
  await repo.saveCatalog('offers', { id: 'flour-b', ingredientId: 'flour', supplierId: supplierB.id, packageCount: '1', quantityPerPackage: '1', unit: 'kg', totalPrice: '25' });
  await repo.saveRecipe({ ...recipe, id: 'recipe-b', revision: 0, groups: [{ ...recipe.groups[0], items: [{ ...recipe.groups[0].items[0], offerId: 'flour-b' }] }] });
  const result = calculateProduction([{ recipeId: recipe.id, targetCount: '25' }, { recipeId: 'recipe-b', targetCount: '10' }], await repo.read());
  assert.equal(result.ingredients.filter((item) => item.ingredientId === 'flour').length, 2);
  const first = result.ingredients.find((item) => item.offerId === 'flour-a');
  assert.equal(first.purchasePackages, '2');
  assert.equal(first.purchaseCost, '40');
});

test('报价不能与其他原料误配，分类不能形成循环或超过两级', async (t) => {
  const { repo, recipe } = await fixture(t);
  const data = await repo.read();
  const broken = structuredClone(recipe);
  broken.groups[0].items[0].offerId = 'butter-a';
  assert.throws(() => calculateRecipe(broken, '10', data), /不匹配/);
  const categories = [{ id: 'root', name: '根', parentId: '' }, { id: 'child', name: '子', parentId: 'root' }];
  assert.throws(() => validateCatalogRecord('categories', { id: 'third', name: '三级', parentId: 'child' }, { ...data, categories }), /最多两级/);
  assert.throws(() => validateCatalogRecord('categories', { id: 'root', name: '根', parentId: 'child' }, { ...data, categories }), /最多两级/);
});

test('归档引用阻止新的生产计算，既有引用不被删除', async (t) => {
  const { repo, recipe, flour } = await fixture(t);
  await repo.setArchived('ingredients', 'flour', flour.ingredient.revision, true);
  const data = await repo.read();
  assert.equal(data.recipes[0].groups[0].items[0].ingredientId, 'flour');
  assert.throws(() => calculateProduction([{ recipeId: recipe.id, targetCount: '10' }], data), /归档/);
});

test('CSV正确转义公式起始文本、引号与换行', () => {
  const csv = exportCsv({ ingredients: [{ ingredientName: '=SUM(1,2)', brand: '品"牌\nA', supplierName: '@channel', quantity: '1', baseUnit: 'g', cost: '1', purchasePackages: '1', purchaseCost: '1', sources: [] }] });
  assert.ok(csv.startsWith('\uFEFF'));
  assert.ok(csv.includes('"\'=SUM(1,2)"'));
  assert.ok(csv.includes('"品""牌\nA"'));
  assert.ok(csv.includes('"\'@channel"'));
});

test('备份拒绝错误版本、缺失关联与重复ID', async (t) => {
  const { repo } = await fixture(t);
  const backup = await repo.backup();
  assert.throws(() => validateBackup({ ...backup, schemaVersion: 2 }), /版本1/);
  const missing = structuredClone(backup);
  missing.data.suppliers = [];
  assert.throws(() => validateBackup(missing), /供应商/);
  const foreignCurrency = structuredClone(backup);
  foreignCurrency.data.offers[0].currency = 'USD';
  assert.throws(() => validateBackup(foreignCurrency), /仅支持人民币/);
  const duplicate = structuredClone(backup);
  duplicate.data.ingredients.push(duplicate.data.ingredients[0]);
  assert.throws(() => validateBackup(duplicate), /重复/);
});
