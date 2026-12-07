import { D, positive, text, normalize, offerCost, requireRecord, active } from './catalog.js';

export function validateRecipe(input, data, allowArchivedRefs = false) {
  const recipe = {
    id: text(input.id, '配方标识', 128),
    name: text(input.name, '配方名称', 80),
    yieldCount: positive(input.yieldCount, '标准产量', true).toString(),
    yieldLabel: text(input.yieldLabel || '个', '产量单位', 20),
    notes: text(input.notes ?? '', '配方备注', 2000, false),
    groups: [],
  };
  if (!Array.isArray(input.groups) || !input.groups.length || input.groups.length > 50) throw new Error('请添加1～50个用料分组');
  const ids = new Set();
  for (const group of input.groups) {
    const groupId = text(group.id, '分组标识', 128);
    if (ids.has(groupId)) throw new Error('分组标识重复');
    ids.add(groupId);
    const result = {
      id: groupId,
      name: text(group.name, '分组名称', 80),
      process: text(group.process ?? '', '工艺名称', 80, false),
      instructions: text(group.instructions ?? '', '工艺说明', 2000, false),
      items: [],
    };
    if (!Array.isArray(group.items) || !group.items.length || group.items.length > 200) throw new Error(`${result.name}需要1～200行原料`);
    for (const item of group.items) {
      const itemId = text(item.id, '用料标识', 128);
      if (ids.has(itemId)) throw new Error('用料标识重复');
      ids.add(itemId);
      const ingredient = requireRecord(data.ingredients, item.ingredientId, '配方原料', allowArchivedRefs);
      const offer = requireRecord(data.offers, item.offerId, `${ingredient.name}的报价`, allowArchivedRefs);
      if (offer.ingredientId !== ingredient.id) throw new Error('报价与配方原料不匹配');
      requireRecord(data.suppliers, offer.supplierId, '报价供应商', allowArchivedRefs);
      normalize(item.quantity, item.unit, ingredient.baseUnit);
      result.items.push({ id: itemId, ingredientId: ingredient.id, offerId: offer.id, quantity: positive(item.quantity, '配方用量').toString(), unit: item.unit });
    }
    recipe.groups.push(result);
  }
  return recipe;
}

export function calculateRecipe(recipe, targetCount, data) {
  const allowArchivedRefs = false;
  if (!active(recipe)) throw new Error('配方已归档');
  if (!Array.isArray(recipe.groups) || !recipe.groups.length || recipe.groups.some((group) => !Array.isArray(group.items) || !group.items.length)) throw new Error('配方需要至少一个分组，且每组至少一行原料');
  const target = positive(targetCount, '目标产量', true);
  const scale = target.div(positive(recipe.yieldCount, '标准产量', true));
  let total = new D(0);
  const groups = recipe.groups.map((group) => {
    let subtotal = new D(0);
    const items = group.items.map((item) => {
      const ingredient = requireRecord(data.ingredients, item.ingredientId, '配方原料', allowArchivedRefs);
      const offer = requireRecord(data.offers, item.offerId, `${ingredient.name}的报价`, allowArchivedRefs);
      if (offer.ingredientId !== ingredient.id) throw new Error('报价与原料不匹配');
      const supplier = requireRecord(data.suppliers, offer.supplierId, '供应商');
      const pricing = offerCost(offer, ingredient);
      const requiredQuantity = normalize(item.quantity, item.unit, ingredient.baseUnit).mul(scale);
      const cost = requiredQuantity.mul(offer.totalPrice).div(pricing.totalQuantity);
      subtotal = subtotal.plus(cost);
      return { id: item.id, ingredientId: ingredient.id, offerId: offer.id, ingredientName: ingredient.name, brand: ingredient.brand, supplierName: supplier.name, quantity: requiredQuantity.toString(), baseUnit: ingredient.baseUnit, cost: cost.toString(), unitCost: pricing.unitCost, packageQuantity: pricing.totalQuantity, packagePrice: offer.totalPrice, fractionalCount: ingredient.baseUnit === '个' && !requiredQuantity.isInteger() };
    });
    total = total.plus(subtotal);
    return { id: group.id, name: group.name, process: group.process, instructions: group.instructions, items, cost: subtotal.toString() };
  });
  return { recipeId: recipe.id, recipeName: recipe.name, revision: recipe.revision || 1, targetCount: target.toString(), yieldLabel: recipe.yieldLabel, scale: scale.toString(), groups, totalCost: total.toString(), unitCost: total.div(target).toString() };
}

export function calculateProduction(lines, data) {
  if (!Array.isArray(lines) || !lines.length || lines.length > 100) throw new Error('请选择1～100个配方条目');
  const products = lines.map((line) => calculateRecipe(requireRecord(data.recipes, line.recipeId, '配方'), line.targetCount, data));
  const ingredients = new Map();
  const processes = new Map();
  let total = new D(0);
  for (const [productIndex, product] of products.entries()) {
    total = total.plus(product.totalCost);
    for (const group of product.groups) {
      if (group.process) {
        if (!processes.has(group.process)) processes.set(group.process, []);
        processes.get(group.process).push({ productIndex, recipeName: product.recipeName, groupName: group.name, targetCount: product.targetCount, instructions: group.instructions });
      }
      for (const item of group.items) {
        const key = JSON.stringify([item.ingredientId, item.offerId, item.baseUnit]);
        if (!ingredients.has(key)) ingredients.set(key, { ...item, quantity: '0', cost: '0', sources: [] });
        const row = ingredients.get(key);
        row.quantity = new D(row.quantity).plus(item.quantity).toString();
        row.cost = new D(row.cost).plus(item.cost).toString();
        row.fractionalCount = row.baseUnit === '个' && !new D(row.quantity).isInteger();
        row.sources.push({ recipeName: product.recipeName, groupName: group.name, quantity: item.quantity });
      }
    }
  }
  const summary = [...ingredients.values()].map((row) => {
    const purchasePackages = new D(row.quantity).div(row.packageQuantity).ceil();
    return { ...row, purchasePackages: purchasePackages.toString(), purchaseCost: purchasePackages.mul(row.packagePrice).toString() };
  });
  return { products, ingredients: summary, processes: [...processes].map(([name, tasks]) => ({ name, tasks })), totalCost: total.toString(), calculationVersion: 1 };
}
