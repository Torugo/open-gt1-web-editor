// Central state: 6 slots in a canonical model that mirrors the hardware.
//
// Two modes, chosen by the adapter and the `live` option:
//  - live:  every change is written to the unit at once (adapter.writeField);
//           changes made on the unit itself arrive through applyExternal().
//  - patch: changes are kept and written into a clone of the original patch by
//           toPatch(), touching only the slots the user changed (faithful round-trip).

import { SLOT_COUNT, createEmptySlot, isFreeSlot } from './schema.js';

// Default integrity rule: the same target in two enabled assigns.
export function duplicateTargetRule(slots, i) {
  const s = slots[i];
  if (!s.enabled || s.target == null) return [];
  const other = slots.findIndex((o, j) => j !== i && o.enabled && o.target === s.target);
  return other >= 0 ? [`The same target is also used by Assign ${other + 1}.`] : [];
}

export class AssignModel {
  #adapter; #registry; #rules; #live; #onError;
  #base = null; #slots = []; #dirty = new Set(); #listeners = new Set();

  // rules: functions (slots, i, registry) => string[]. Inject the conflict rule
  // against the Controllers section here once it is mapped.
  constructor(adapter, registry, { rules = [duplicateTargetRule], live = false, onError = console.error } = {}) {
    this.#adapter = adapter; this.#registry = registry;
    this.#rules = rules; this.#live = live; this.#onError = onError;
  }

  // patch: required by the patch adapter, omitted with the live adapter.
  load(patch) {
    this.#base = patch ? structuredClone(patch) : null;
    this.#readAll();
    this.#dirty.clear();
    this.#emit();
  }

  // Re-reads every slot from the adapter (e.g. after a bulk change on the unit).
  refresh() { this.#readAll(); this.#emit(); }

  // A change made on the unit itself: updates state without writing back.
  applyExternal(i, key, value) {
    if (!this.#slots[i] || !(key in this.#slots[i])) return;
    this.#slots[i][key] = value;
    this.#emit();
  }

  get slots() { return this.#slots.map((s) => ({ ...s })); }
  get dirty() { return [...this.#dirty]; }
  firstFreeSlot() { const i = this.#slots.findIndex(isFreeSlot); return i < 0 ? null : i; }
  warnings(i) { return this.#rules.flatMap((r) => r(this.#slots, i, this.#registry)); }

  setField(i, key, value) {
    const s = this.#slots[i];
    if (!s || !(key in s)) throw new Error(`Invalid field: ${key}`);
    s[key] = value;
    if (key === 'target') this.#resetRange(s);
    if (key === 'min' || key === 'max') this.#clampRange(s, key);
    this.#dirty.add(i);
    this.#pushLive(i, key === 'target' ? ['target', 'min', 'max'] : [key]);
    this.#emit();
  }

  clearSlot(i) {
    this.#slots[i] = createEmptySlot();
    this.#dirty.add(i);
    this.#pushLive(i, Object.keys(this.#slots[i]));
    this.#emit();
  }

  toPatch() {
    if (!this.#base) throw new Error('toPatch() needs a patch passed to load().');
    const out = structuredClone(this.#base);
    for (const i of this.#dirty) this.#adapter.write(out, i, this.#slots[i]);
    return out;
  }

  subscribe(fn) { this.#listeners.add(fn); return () => this.#listeners.delete(fn); }
  #emit() { for (const fn of this.#listeners) fn(this); }

  #readAll() {
    this.#slots = Array.from({ length: SLOT_COUNT }, (_, i) =>
      this.#adapter.read(this.#base, i, createEmptySlot()));
  }

  #pushLive(i, keys) {
    if (!this.#live || !this.#adapter.writeField) return;
    for (const key of keys) {
      try {
        Promise.resolve(this.#adapter.writeField(i, key, this.#slots[i][key])).catch(this.#onError);
      } catch (err) { this.#onError(err); }
    }
  }

  // Changing the target makes min/max take the new target's full range.
  #resetRange(s) {
    const r = s.target == null ? null : this.#registry.rangeFor(s.target);
    s.min = r ? r.min : null;
    s.max = r ? r.max : null;
  }

  #clampRange(s, key) {
    const r = s.target == null ? null : this.#registry.rangeFor(s.target);
    if (!r) return;
    s[key] = Math.min(r.max, Math.max(r.min, Number(s[key])));
  }
}
