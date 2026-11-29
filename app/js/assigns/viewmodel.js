// Presentation rules without any DOM: which fields show, row summary,
// range bar and warnings. Easy to test on its own.

import { FIELDS, isFreeSlot } from './schema.js';

const fmt = (range, v) => {
  if (v == null) return '–';
  return range && range.labels ? range.labels[v] ?? String(v) : String(v);
};

export function buildSlotView(slot, index, registry, warnings = []) {
  const target = registry.targetById(slot.target);
  const source = registry.sourceById(slot.source);
  const range = slot.target == null ? null : registry.rangeFor(slot.target);
  const kind = registry.sourceKind(slot.source);
  const free = isFreeSlot(slot);

  const summary = free
    ? 'Free'
    : `${source?.label ?? 'No source'} → ${target?.label ?? 'No target'}` +
      (range ? ` (${fmt(range, slot.min)} to ${fmt(range, slot.max)})` : '');

  const bar = range && range.type === 'range' && range.max > range.min && slot.min != null
    ? {
        lo: ((slot.min - range.min) / (range.max - range.min)) * 100,
        hi: ((slot.max - range.min) / (range.max - range.min)) * 100,
      }
    : null;

  const fields = FIELDS
    .filter((f) => !f.visibleFor || (kind && f.visibleFor.includes(kind)))
    .map((f) => {
      const base = { ...f, value: slot[f.key] };
      return f.control === 'value' ? { ...base, range, disabled: !range } : base;
    });

  return {
    index, title: `Assign ${index + 1}`, enabled: slot.enabled,
    free, summary, bar, fields, warnings,
  };
}
