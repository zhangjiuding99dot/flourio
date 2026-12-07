import { css } from 'lit';

export const workspaceStyles = css`
  button, input, select, textarea { font: inherit; }
  input, select, textarea { min-width: 0; width: 100%; min-height: 46px; padding: 11px 12px; border: 1px solid var(--line); border-radius: 8px; background: var(--paper); color: var(--ink); font-size: 16px; }
  input:focus-visible, select:focus-visible, textarea:focus-visible, button:focus-visible, summary:focus-visible, .table-scroll:focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; }
  textarea { resize: vertical; line-height: 1.7; }
  button { cursor: pointer; }
  button:disabled, input:disabled, select:disabled { cursor: default; opacity: .55; }
  .button { display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 44px; padding: 10px 15px; border: 1px solid var(--ink); border-radius: 8px; background: var(--ink); color: var(--paper); font-size: 13px; line-height: 1.5; text-decoration: none; text-align: center; }
  .button.secondary { background: transparent; color: var(--ink); border-color: var(--line); }
  .button:hover:not(:disabled) { border-color: var(--accent); }
  .panel { background: var(--paper); border: 1px solid var(--line); border-radius: 12px; padding: 20px; margin: 16px 0; overflow-wrap: anywhere; }
  .panel h2 { font-size: 19px; margin: 0 0 12px; }
  .panel h3 { font-size: 16px; margin-top: 0; }
  .panel p { line-height: 1.8; font-size: 14px; }
  .record-list { display: grid; gap: 14px; margin-top: 18px; }
  .record-list > .panel { margin: 0; }
  .split { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px; }
  .split > h2, .split > h3 { margin: 0; }
  .actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 12px; }
  .split .actions { margin: 0; }
  .toolbar { display: flex; gap: 10px; align-items: stretch; margin-bottom: 16px; }
  .toolbar > input { flex: 1; width: 0; }
  .toolbar .button { flex-shrink: 0; }
  .filters, .form-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
  .filters { margin-bottom: 8px; }
  .muted, .form-hint { color: var(--muted); }
  .form-hint { font-size: 12px; line-height: 1.8; }
  .check { display: flex; align-items: center; gap: 10px; min-height: 44px; font-size: 13px; line-height: 1.6; }
  .check input { width: 20px; min-height: 20px; height: 20px; accent-color: var(--accent); }
  .management summary { cursor: pointer; padding: 8px 0; font-size: 14px; }
  .management summary span { font-size: 12px; margin-left: 8px; }
  .category-row { border-top: 1px solid var(--line); padding-top: 10px; margin-top: 10px; font-size: 13px; }
  .quotes { border-top: 1px solid var(--line); margin-top: 16px; padding-top: 8px; }
  .quote-row { padding: 16px 0; border-bottom: 1px solid var(--line); }
  .quote-row p { margin: 8px 0; }
  .notes { white-space: pre-wrap; overflow-wrap: anywhere; }
  .price, .number { font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
  .tag { display: inline-block; font-size: 11px; background: #eeeade; color: var(--ink); padding: 5px 9px; border-radius: 20px; }
  .feedback { border-radius: 8px; margin: 16px 0; padding: 12px 14px; background: #e8eddf; line-height: 1.7; font-size: 13px; }
  .error { color: #933a28; background: #f8e9e2; border-radius: 8px; padding: 12px; line-height: 1.7; font-size: 13px; }
  .warning { color: #955338; font-size: 12px; line-height: 1.7; }
  .stat-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; margin: 20px 0; }
  .stat-grid > div { display: flex; flex-direction: column; gap: 8px; align-items: center; background: #f3f0e8; padding: 16px 8px; border-radius: 8px; }
  .stat-grid strong { font-size: 24px; }
  .stat-grid span { font-size: 12px; color: var(--muted); }
  .cost-total { display: flex; flex-direction: column; gap: 8px; margin: 20px 0; }
  .cost-total > strong { font-size: 30px; color: var(--accent); }
  .cost-total > span { font-size: 13px; }
  .cost-total small { color: var(--muted); font-size: 12px; line-height: 1.7; }
  .ingredient-line { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 16px; border-top: 1px solid var(--line); padding: 13px 0; font-size: 14px; }
  .ingredient-line small, td small { display: block; color: var(--muted); font-size: 11px; line-height: 1.8; margin-top: 4px; }
  .align-right { text-align: right; }
  .table-scroll { overflow-x: auto; max-width: 100%; }
  table { border-collapse: collapse; min-width: 560px; width: 100%; font-size: 13px; }
  th, td { padding: 12px 10px; border-bottom: 1px solid var(--line); text-align: left; vertical-align: top; line-height: 1.7; }
  th { font-weight: 500; color: var(--muted); }
  .process-group { border-top: 1px solid var(--line); margin-top: 16px; padding-top: 4px; }
  .process-group h4 { margin-bottom: 8px; }
  .editor-dialog { position: fixed; inset: auto 0 var(--viewport-bottom, 0px); margin: 0; padding: 0; width: 100%; max-width: none; max-height: 92dvh; max-height: calc(var(--visual-height, 100dvh) - 16px); border: 0; border-radius: 18px 18px 0 0; background: var(--paper); color: var(--ink); box-shadow: 0 -12px 60px rgb(0 0 0 / 15%); }
  .editor-dialog::backdrop { background: rgb(30 34 26 / 45%); }
  .editor-dialog[open] { display: flex; flex-direction: column; }
  .editor-dialog form { display: flex; flex-direction: column; min-height: 0; width: 100%; max-height: inherit; }
  .editor-heading { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 12px 20px; border-bottom: 1px solid var(--line); flex-shrink: 0; }
  .editor-heading h2 { font-size: 18px; margin: 0; }
  .icon-button { min-width: 44px; min-height: 44px; border: 0; border-radius: 8px; background: transparent; color: var(--ink); font-size: 28px; }
  .editor-body { flex: 1; overflow-y: auto; padding: 20px; min-height: 0; overscroll-behavior: contain; }
  fieldset { margin: 0; padding: 0; border: 0; min-width: 0; }
  .field { display: block; margin: 0 0 16px; }
  .field > span { display: block; font-size: 13px; margin-bottom: 8px; }
  .field small { color: var(--muted); font-size: 11px; line-height: 1.7; margin-left: 8px; }
  .field > small { display: block; margin: 6px 0 0; }
  .form-section { border-top: 1px solid var(--line); margin: 24px 0 16px; padding-top: 20px; }
  .form-section h3 { font-size: 16px; }
  .ingredient-editor { background: #f3f0e8; padding: 16px; border-radius: 10px; margin: 16px 0; }
  .ingredient-editor .split { margin-bottom: 14px; }
  .ingredient-editor > .button { margin-bottom: 14px; }
  .preview { background: #f3f0e8; padding: 16px; margin-top: 22px; border-radius: 10px; }
  .preview > h3 { margin-top: 0; font-size: 15px; }
  .preview .panel { padding: 14px; }
  .editor-actions { display: flex; flex-wrap: wrap; gap: 8px; padding: 12px 20px calc(12px + env(safe-area-inset-bottom, 0px)); border-top: 1px solid var(--line); background: var(--paper); flex-shrink: 0; }
  .editor-actions > .button { flex: 1; }
  .file-button { cursor: pointer; position: relative; }
  .file-button input { position: absolute; width: 1px; height: 1px; min-height: 0; padding: 0; opacity: 0; }
  .file-button:focus-within { outline: 3px solid var(--accent); outline-offset: 2px; }
  .hero.compact { padding: 0 0 20px; }
  .hero.compact h1 { font-size: 30px; margin: 12px 0; }
  @media (min-width: 900px) and (min-height: 600px) {
    .editor-dialog { inset: 0; margin: auto; width: min(760px, calc(100% - 40px)); max-height: 90dvh; border-radius: 16px; }
    .editor-actions { padding-bottom: 16px; }
  }
  @media print {
    .screen-only, .toolbar, .filters, .feedback, .error, .editor-dialog, .hero { display: none !important; }
    .panel { background: transparent; border: 0; border-radius: 0; padding: 0; }
    .table-scroll { overflow: visible; }
    table { min-width: 0; font-size: 10px; }
    thead { display: table-header-group; }
    tr, .ingredient-line { break-inside: avoid; }
    .cost-total > strong { font-size: 22px; }
  }
`;
