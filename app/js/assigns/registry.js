// Metadata registry: targets (controllable parameters) and sources.
// Targets should come from the tables the editor already extracts
// (app/js/extract.js), not be typed by hand.
//
// Target shape:
//   { id, group, label, type: 'range' | 'enum' | 'bool', min, max, labels? }

import { DEFAULT_SOURCES } from './schema.js';

export function createRegistry({ targets = [], sources = DEFAULT_SOURCES } = {}) {
  const tMap = new Map(targets.map((t) => [String(t.id), t]));
  const sMap = new Map(sources.map((s) => [String(s.id), s]));

  return {
    sources,
    targets,
    targetById: (id) => (id == null ? null : tMap.get(String(id)) ?? null),
    sourceById: (id) => (id == null ? null : sMap.get(String(id)) ?? null),
    sourceKind: (id) => sMap.get(String(id))?.kind ?? null,
    groups() {
      const g = new Map();
      for (const t of targets) {
        if (!g.has(t.group)) g.set(t.group, []);
        g.get(t.group).push(t);
      }
      return [...g].map(([group, items]) => ({ group, targets: items }));
    },
    rangeFor(id) {
      const t = tMap.get(String(id));
      if (!t) return null;
      if (t.type === 'bool') return { type: 'bool', min: 0, max: 1, labels: ['Off', 'On'] };
      if (t.type === 'enum') return { type: 'enum', min: 0, max: t.labels.length - 1, labels: t.labels };
      return { type: 'range', min: t.min, max: t.max };
    },
  };
}
