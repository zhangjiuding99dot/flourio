export const pages = [
  { id: 'overview', title: '工作台', index: '01', description: '从一份好配方，到一张清楚的生产表。' },
  { id: 'ingredients', title: '原料库', index: '02', description: '记录品牌、分类、规格与渠道报价。' },
  { id: 'suppliers', title: '供应商', index: '03', description: '管理采购渠道、联系人与采购备注。' },
  { id: 'recipes', title: '配方本', index: '04', description: '按面皮、馅料等分组，记录标准产量与工艺。' },
  { id: 'production', title: '生产计划', index: '05', description: '选择配方和目标数量，汇总生产用料。' },
  { id: 'settings', title: '我的', index: '06', description: '备份、恢复数据，设置成本计算偏好。' },
];

export const mobileTabs = [
  { id: 'ingredients', label: '原料' },
  { id: 'recipes', label: '配方' },
  { id: 'overview', label: '工作台' },
  { id: 'production', label: '生产' },
  { id: 'settings', label: '我的' },
];

export function resolvePage(hash) {
  const id = hash.replace(/^#\/?/, '');
  return pages.find((page) => page.id === id) ?? pages[0];
}

export function resolveMobileTab(pageId) {
  // 供应商属于原料管理，进入二级页面时底栏仍定位在“原料”。
  const tabId = pageId === 'suppliers' ? 'ingredients' : pageId;
  // 默认入口固定为工作台，不随底栏排列顺序变化。
  return mobileTabs.find((tab) => tab.id === tabId) ?? mobileTabs.find((tab) => tab.id === 'overview');
}
