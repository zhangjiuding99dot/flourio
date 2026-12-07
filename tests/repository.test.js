import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture } from './fixtures.js';
import { money } from '../src/domain/catalog.js';
import { validateBackup } from '../src/domain/backup.js';

test('首次原料与报价事务失败时均不落库', async (t) => {
  const { repo, supplier } = await fixture(t);
  await assert.rejects(repo.saveIngredient({ id: 'bad', name: '新原料', baseUnit: 'g', brand: '', categoryId: '' }, { id: 'bad-offer', supplierId: supplier.id, packageCount: '1', quantityPerPackage: '100', unit: 'ml', totalPrice: '10' }), /不能换算/);
  const data = await repo.read();
  assert.equal(data.ingredients.some((item) => item.id === 'bad'), false);
  assert.equal(data.offers.some((item) => item.id === 'bad-offer'), false);
});

test('版本检查阻止两个页面相互覆盖修改', async (t) => {
  const { repo, supplier } = await fixture(t);
  await repo.saveCatalog('suppliers', { ...supplier, name: '新名称' });
  await assert.rejects(repo.saveCatalog('suppliers', { ...supplier, name: '旧页面修改' }), /其他页面更新/);
  assert.equal((await repo.read()).suppliers.find((item) => item.id === supplier.id).name, '新名称');
});

test('生成后修改报价与配方不会改变生产单；生产单内容不能重写', async (t) => {
  const { repo, recipe, butter } = await fixture(t);
  const input = { id: 'production-a', revision: 0, name: '今日生产', date: '2026-12-07', lines: [{ recipeId: recipe.id, targetCount: '25' }] };
  const production = await repo.saveProduction(input, true);
  await repo.saveCatalog('offers', { ...butter.offer, totalPrice: '400' });
  await repo.saveRecipe({ ...recipe, name: '已更名' });
  const saved = (await repo.read()).productions[0];
  assert.equal(money(saved.result.totalCost), '35.00');
  assert.equal(saved.result.products[0].recipeName, '测试面包');
  assert.equal(saved.sourceData.offers.find((item) => item.id === butter.offer.id).totalPrice, '200');
  await assert.rejects(repo.saveProduction({ ...production, name: '修改历史' }, true), /不能修改/);
  await repo.completeProduction(saved.id, saved.revision);
  assert.equal((await repo.read()).productions[0].status, 'completed');
});

test('备份恢复包含归档记录和历史快照，并重算备份中的汇总字段', async (t) => {
  const { repo, recipe, flour } = await fixture(t);
  await repo.saveProduction({ id: 'p', name: '计划', date: '2026-12-07', lines: [{ recipeId: recipe.id, targetCount: '25' }] }, true);
  await repo.setArchived('ingredients', flour.ingredient.id, flour.ingredient.revision, true);
  const backup = await repo.backup();
  backup.data.productions[0].result.totalCost = '999999';
  const validated = validateBackup(backup);
  assert.equal(money(validated.productions[0].result.totalCost), '35.00');
  assert.ok(validated.ingredients.find((item) => item.id === 'flour').archivedAt);
  await assert.rejects(repo.restore(backup), /确认/);
  await repo.restore(backup, true);
  assert.equal(money((await repo.read()).productions[0].result.totalCost), '35.00');
});

test('恢复写入中途失败时原有全部数据保留', async (t) => {
  const { repo } = await fixture(t);
  const before = await repo.read();
  const backup = await repo.backup();
  backup.data.suppliers[0].name = '不应落库的名称';
  const failWrite = () => { throw new Error('模拟存储失败'); };
  repo.database.offers.hook('creating', failWrite);
  await assert.rejects(repo.restore(backup, true), /模拟存储失败/);
  repo.database.offers.hook('creating').unsubscribe(failWrite);
  assert.deepEqual(await repo.read(), before);
});

test('已有报价的原料不能更换计量维度，非法生产日期不保存', async (t) => {
  const { repo, flour, recipe } = await fixture(t);
  await assert.rejects(repo.saveIngredient({ ...flour.ingredient, baseUnit: 'ml' }), /计量维度/);
  await assert.rejects(repo.saveProduction({ id: 'bad-date', name: '错误日期', date: '2026-02-31', lines: [{ recipeId: recipe.id, targetCount: '1' }] }, true), /日期无效/);
  assert.equal((await repo.read()).productions.length, 0);
});
