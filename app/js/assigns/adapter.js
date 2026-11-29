// Adapters between the editor's data and the logical assign model.
// Each adapter is the ONLY place that knows real addresses or keys.
//
// Interface:
//   read(patch, i, base)          -> logical slot i
//   write(patch, i, slot)         -> (optional) batch write into a patch object
//   writeField(i, key, value)     -> (optional) live write to the unit
//
// 1) createParamAdapter: live editing over the editor's own parameter access
//    (Web MIDI). This is the primary integration for this app.
// 2) createTslAdapter:   offline patch objects (.tsl import/export).

import { createEmptySlot } from './schema.js';

const identity = { decode: (v) => v, encode: (v) => v };
const FIELD_KEYS = Object.keys(createEmptySlot());

// port:      { get(address) -> raw | undefined, set(address, raw) -> void | Promise }
//            Wrap the editor's existing parameter read/write functions.
// addressOf: (slotIndex, fieldKey) -> address | null (null = field not mapped)
// codecs:    { fieldKey: { decode(raw) -> logical, encode(logical) -> raw } }
export function createParamAdapter({ port, addressOf, codecs = {} }) {
  const codec = (k) => codecs[k] ?? identity;
  return {
    read(_patch, i, base) {
      const slot = { ...base };
      for (const key of FIELD_KEYS) {
        const addr = addressOf(i, key);
        if (addr == null) continue;
        const raw = port.get(addr);
        if (raw !== undefined) slot[key] = codec(key).decode(raw);
      }
      return slot;
    },
    writeField(i, key, value) {
      const addr = addressOf(i, key);
      if (addr == null) return undefined;
      return port.set(addr, codec(key).encode(value));
    },
  };
}

const get = (obj, path) => path.reduce((o, k) => (o == null ? undefined : o[k]), obj);

// config = {
//   slotPath: (i) => ['path','to','the','assign','object'],   // i: 0..5
//   fields:   { enabled: 'rawKey', source: '...', ... },
//   codecs:   { fieldKey: { decode, encode } }                // optional
// }
// Unmapped fields are neither read nor ever written.
export function createTslAdapter({ slotPath, fields, codecs = {} }) {
  const codec = (k) => codecs[k] ?? identity;
  const node = (patch, i) => {
    const n = get(patch, slotPath(i));
    if (!n) throw new Error(`Assign ${i + 1} not found at the configured path.`);
    return n;
  };
  return {
    read(patch, i, base) {
      const n = node(patch, i);
      const slot = { ...base };
      for (const [logical, rawKey] of Object.entries(fields)) {
        if (rawKey in n) slot[logical] = codec(logical).decode(n[rawKey]);
      }
      return slot;
    },
    // Writes mapped fields only; every other key of the node stays untouched.
    write(patch, i, slot) {
      const n = node(patch, i);
      for (const [logical, rawKey] of Object.entries(fields)) {
        if (slot[logical] !== undefined) n[rawKey] = codec(logical).encode(slot[logical]);
      }
    },
  };
}
