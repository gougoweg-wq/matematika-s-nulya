import type { Msg, Templates } from './types';

/** Подставляет params в шаблон. nameIdx выбирает имя из списка names языка. */
export function renderMsg(tpl: Templates, msg: Msg): string {
  const vars: Record<string, string | number> = { ...msg.params };
  const names = Array.isArray(tpl.names) ? tpl.names : [];
  if (typeof vars.nameIdx === 'number' && names.length) vars.name = names[vars.nameIdx % names.length];
  const s = tpl[msg.key];
  if (typeof s !== 'string') return msg.key;
  return s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? `{${k}}`));
}
