import { html } from 'lit';
import { button } from '../components/forms.js';

export function renderProfile(c) {
  return html`<section class="panel"><h2>我的烘焙工作室</h2><p>业务数据保存在当前浏览器，计算在本机完成。</p><div class="stat-grid"><div><strong>${c.data.ingredients.length}</strong><span>原料</span></div><div><strong>${c.data.recipes.length}</strong><span>配方</span></div><div><strong>${c.data.productions.length}</strong><span>生产单</span></div></div></section>
    <section class="panel"><h2>备份与恢复</h2><p class="muted">清理浏览器数据或换设备前，请先导出备份。恢复会覆盖本浏览器中的全部 Flourio 数据。</p><div class="actions">${button('导出完整 JSON 备份', () => c.exportBackup(), false, c.busy)}<label class="button secondary file-button">选择备份文件<input type="file" accept=".json,application/json" ?disabled=${c.busy} @change=${(event) => { c.chooseBackup(event.target.files?.[0]); event.target.value = ''; }} /></label></div></section>
    <section class="panel"><h2>本地数据保留</h2><p class="muted">可以请求浏览器长期保留此站点数据。不同浏览器的批准方式有所不同，备份文件仍是换设备时的迁移方式。</p>${c.storageEstimate ? html`<p class="muted">本站点已使用约 ${((c.storageEstimate.usage || 0) / 1024 / 1024).toFixed(2)} MB，浏览器当前可提供约 ${((c.storageEstimate.quota || 0) / 1024 / 1024).toFixed(0)} MB。</p>` : null}${button('请求长期保留本地数据', () => c.retainStorage(), true, c.busy)}</section>
    <section class="panel"><h2>计算口径</h2><p>币种：人民币 CNY</p><p class="muted">当前成本为原料耗用成本。金额显示2位小数，用量显示最多4位小数；计算与备份保留更高精度。</p><p class="muted">采购估算按整份包装计算。相同工艺只作分组，实际操作仍保留各产品用料明细。</p></section>
    <p class="version-info">Flourio · 版本 0.1.0</p>`;
}

export function renderRestore(c) {
  const backup = c.editor.backup;
  const names = { categories: '分类', ingredients: '原料', suppliers: '供应商', offers: '报价', recipes: '配方', productions: '生产单' };
  return html`<p class="warning">确认后将用备份文件覆盖当前浏览器内的全部 Flourio 数据。建议先导出当前数据。</p><p>备份时间：${new Date(backup.exportedAt).toLocaleString()}</p><ul>${Object.entries(names).map(([name, label]) => html`<li>${label}：${backup.data[name].length} 条</li>`)}</ul>${button('先导出当前数据', () => c.exportBackup())}`;
}
