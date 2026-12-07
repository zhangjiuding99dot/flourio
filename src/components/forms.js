import { html } from 'lit';
import { D, money, quantity } from '../domain/catalog.js';

export function field(c, path, label, value, options = {}) {
  return html`<label class="field"><span>${label}${options.optional ? html`<small>选填</small>` : null}</span>
    <input type=${options.type || 'text'} .value=${String(value ?? '')} ?required=${!options.optional} maxlength=${options.max || 200} inputmode=${options.decimal ? 'decimal' : 'text'} @input=${(event) => c.edit(path, event.target.value)} />
    ${options.hint ? html`<small>${options.hint}</small>` : null}
  </label>`;
}

export function select(c, path, label, value, choices, optional = false) {
  return html`<label class="field"><span>${label}${optional ? html`<small>选填</small>` : null}</span>
    <select ?required=${!optional} @change=${(event) => c.edit(path, event.target.value)}>
      <option value="" .selected=${!value}>${optional ? '不指定' : '请选择'}</option>
      ${choices.map((option) => html`<option value=${option.id} .selected=${option.id === value} ?disabled=${option.disabled}>${option.label}</option>`)}
    </select>
  </label>`;
}

export function textarea(c, path, label, value) {
  return html`<label class="field"><span>${label}<small>选填</small></span><textarea rows="3" maxlength="2000" .value=${value || ''} @input=${(event) => c.edit(path, event.target.value)}></textarea></label>`;
}

export function button(label, action, secondary = true, disabled = false) {
  return html`<button type="button" class=${secondary ? 'button secondary' : 'button'} ?disabled=${disabled} @click=${action}>${label}</button>`;
}

export function attempt(callback) {
  try { return { value: callback(), error: '' }; }
  catch (error) { return { value: null, error: error.message }; }
}

export function amount(value) { return html`<span class="number">¥${money(value)}</span>`; }
export function measure(value, unit) { return `${quantity(value)} ${unit}`; }
export function unitPrice(value) { return new D(value).toSignificantDigits(6).toString(); }

export function recordChoices(records, selected, label = (record) => record.name) {
  return records.filter((record) => !record.archivedAt || record.id === selected).map((record) => ({ id: record.id, label: label(record) + (record.archivedAt ? '（已归档）' : ''), disabled: Boolean(record.archivedAt) }));
}

export function empty(title, message, action = null) {
  return html`<section class="empty"><h2>${title}</h2><p>${message}</p>${action}</section>`;
}
