import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture } from './fixtures.js';
import { Workspace } from '../src/services/workspace.js';

test('配方内新增原料与首份报价后返回原编辑位置，其他输入保持', async (t) => {
  const { repo, supplier } = await fixture(t);
  const c = new Workspace(() => {}, () => true, repo);
  await c.load();
  c.open('recipes');
  c.edit('name', '尚未保存的配方');
  c.edit('yieldCount', '12');
  c.inline('ingredients', { group: 0, item: 0 });
  c.edit('name', '糖');
  c.edit('initialOffer.supplierId', supplier.id);
  c.edit('initialOffer.quantityPerPackage', '1000');
  c.edit('initialOffer.totalPrice', '10');
  await c.save();
  assert.equal(c.editor.type, 'recipes');
  assert.equal(c.editor.draft.name, '尚未保存的配方');
  assert.equal(c.editor.draft.yieldCount, '12');
  const row = c.editor.draft.groups[0].items[0];
  assert.ok(c.data.ingredients.some((item) => item.id === row.ingredientId && item.name === '糖'));
  assert.ok(c.data.offers.some((item) => item.id === row.offerId && item.ingredientId === row.ingredientId));
  assert.equal(c.dirty, true);
});

test('保存失败时保留编辑内容，并显示可恢复的存储错误', async (t) => {
  const { repo } = await fixture(t);
  const c = new Workspace(() => {}, () => true, repo);
  await c.load();
  c.open('ingredients');
  c.edit('name', '未保存原料');
  c.edit('withOffer', false);
  repo.saveIngredient = async () => { throw Object.assign(new Error('quota'), { name: 'QuotaExceededError' }); };
  await c.save();
  assert.equal(c.editor.draft.name, '未保存原料');
  assert.match(c.editor.error, /空间不足/);
  assert.equal(c.dirty, true);
  assert.equal(c.busy, false);
});

test('嵌套新增页面也保护父级配方的未保存内容', async (t) => {
  const { repo } = await fixture(t);
  const oldWindow = globalThis.window;
  globalThis.window = { confirm: () => false };
  t.after(() => { globalThis.window = oldWindow; });
  const c = new Workspace(() => {}, () => true, repo);
  c.open('recipes');
  c.edit('name', '父级修改');
  c.inline('ingredients', { group: 0, item: 0 });
  assert.equal(c.dirty, false);
  assert.equal(c.hasUnsavedWork(), true);
  assert.equal(c.canLeave(true), false);
  c.cancel();
  assert.equal(c.editor.type, 'recipes');
  assert.equal(c.editor.draft.name, '父级修改');
});

test('配方内新增同一原料的渠道报价后自动选中，原有用量保留', async (t) => {
  const { repo, recipe, supplierB } = await fixture(t);
  const c = new Workspace(() => {}, () => true, repo);
  await c.load();
  c.open('recipes', recipe);
  c.inline('offers', { group: 0, item: 0 }, { ingredientId: 'flour', unit: 'g' });
  c.edit('supplierId', supplierB.id);
  c.edit('quantityPerPackage', '500');
  c.edit('totalPrice', '12');
  await c.save();
  assert.equal(c.editor.type, 'recipes');
  const row = c.editor.draft.groups[0].items[0];
  assert.equal(row.quantity, '500');
  assert.equal(c.data.offers.find((item) => item.id === row.offerId).supplierId, supplierB.id);
});

test('恢复确认后关闭预览，清理旧选择并报告恢复的记录数量', async (t) => {
  const { repo } = await fixture(t);
  const c = new Workspace(() => {}, () => true, repo);
  await c.load();
  const backup = await repo.backup();
  c.selectedProductionId = '旧选择';
  c.editor = { type: 'restore', draft: {}, backup, error: '' };
  await c.save();
  assert.equal(c.editor, null);
  assert.equal(c.selectedProductionId, '');
  assert.match(c.message, /备份已恢复.*2 款原料.*1 份配方/);
});
