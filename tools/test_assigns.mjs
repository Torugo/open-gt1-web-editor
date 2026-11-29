// Run: node tools/test_assigns.mjs   (logic only; no browser needed)
import assert from 'node:assert/strict';
import { createRegistry } from '../app/js/assigns/registry.js';
import { createTslAdapter, createParamAdapter } from '../app/js/assigns/adapter.js';
import { AssignModel } from '../app/js/assigns/model.js';
import { buildSlotView } from '../app/js/assigns/viewmodel.js';

const registry = createRegistry({ targets: [
  { id: 'dly_level', group: 'Delay', label: 'Delay: level', type: 'range', min: 0, max: 100 },
  { id: 'od_sw', group: 'Overdrive', label: 'Overdrive: on/off', type: 'bool' },
] });

// ---- patch mode (FAKE keys, only to test the logic) ----
const adapter = createTslAdapter({
  slotPath: (i) => ['paramSet', `assign${i + 1}`],
  fields: { enabled: 'sw', source: 'src', target: 'tgt', min: 'lo', max: 'hi', mode: 'md' },
  codecs: { enabled: { decode: (v) => v === '01', encode: (v) => (v ? '01' : '00') } },
});
const mk = () => ({ meta: { name: 'x' }, paramSet: Object.fromEntries(
  Array.from({ length: 6 }, (_, i) => [`assign${i + 1}`,
    { sw: '00', src: null, tgt: null, lo: 0, hi: 0, md: 'normal', unknown: 'keep' }])) });

const patch = mk();
const model = new AssignModel(adapter, registry);
model.load(patch);
assert.deepEqual(model.toPatch(), patch);                       // faithful round-trip

model.setField(1, 'enabled', true);
model.setField(1, 'source', 'EXP1');
model.setField(1, 'target', 'dly_level');
model.setField(1, 'min', 20);
model.setField(1, 'max', 140);                                   // clamped to 100
const out = model.toPatch();
assert.equal(out.paramSet.assign2.sw, '01');
assert.equal(out.paramSet.assign2.hi, 100);
assert.equal(out.paramSet.assign2.unknown, 'keep');
assert.deepEqual(out.paramSet.assign1, patch.paramSet.assign1);  // untouched slot identical
assert.deepEqual(model.dirty, [1]);

model.setField(1, 'target', 'od_sw');                            // range resets
assert.deepEqual([model.slots[1].min, model.slots[1].max], [0, 1]);

model.setField(1, 'target', 'dly_level');
model.setField(3, 'enabled', true);
model.setField(3, 'target', 'dly_level');
assert.match(model.warnings(1)[0], /Assign 4/);                  // duplicate target

const keys = (src) => buildSlotView({ ...model.slots[1], source: src }, 1, registry).fields.map((f) => f.key);
assert.ok(keys('CTL1').includes('mode') && !keys('CTL1').includes('actLo'));
assert.ok(keys('EXP1').includes('actLo') && !keys('EXP1').includes('mode'));
assert.ok(keys('WAVE_PDL').includes('waveRate') && !keys('WAVE_PDL').includes('intTime'));
assert.equal(model.firstFreeSlot(), 0);
assert.equal(buildSlotView(model.slots[0], 0, registry).summary, 'Free');

// ---- live mode (fake port standing in for the editor's parameter access) ----
const mem = new Map();
const sent = [];
const port = { get: (a) => mem.get(a), set: (a, v) => { mem.set(a, v); sent.push([a, v]); } };
const live = new AssignModel(
  createParamAdapter({ port, addressOf: (i, k) => (['enabled', 'source', 'target', 'min', 'max'].includes(k) ? `${i}:${k}` : null) }),
  registry, { live: true });
mem.set('2:target', 'od_sw');
live.load();
assert.equal(live.slots[2].target, 'od_sw');                     // read through the port
live.setField(0, 'target', 'dly_level');
assert.deepEqual(sent.map((s) => s[0]), ['0:target', '0:min', '0:max']);  // written at once
sent.length = 0;
live.applyExternal(1, 'enabled', true);                          // change made on the unit
assert.equal(live.slots[1].enabled, true);
assert.equal(sent.length, 0);                                    // never echoed back
assert.throws(() => live.toPatch(), /load\(\)/);

console.log('All tests passed.');
