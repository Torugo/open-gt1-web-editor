// Fixed metadata for the assign editor.
// Items marked CONFIRM must be checked against the GT-1 Parameter Guide / extracted tables.

export const SLOT_COUNT = 6; // GT-1: ASSIGN 1-6

// CONFIRM: source list, ids and labels. Ids are symbolic; the adapter codec
// converts them to the raw value stored on the unit.
export const DEFAULT_SOURCES = [
  { id: 'CTL1', label: 'CTL1 (button)', kind: 'button' },
  { id: 'EXP_SW', label: 'EXP SW', kind: 'button' },
  { id: 'EXP1', label: 'EXP1 (pedal)', kind: 'pedal' },
  { id: 'CTL2', label: 'CTL2 (external)', kind: 'button' },
  { id: 'CTL3', label: 'CTL3 (external)', kind: 'button' },
  { id: 'EXP2', label: 'EXP2 (external)', kind: 'pedal' },
  { id: 'INT_PDL', label: 'Internal pedal', kind: 'int' },
  { id: 'WAVE_PDL', label: 'Wave pedal', kind: 'wave' },
];

// Declarative field definitions; the UI is generated from this list.
// visibleFor: source kinds the field applies to (omitted = all).
export const FIELDS = [
  { key: 'source', label: 'Source', control: 'source' },
  { key: 'target', label: 'Target', control: 'target' },
  { key: 'min', label: 'Min', control: 'value' },
  { key: 'max', label: 'Max', control: 'value' },
  { key: 'mode', label: 'Button mode', control: 'select', visibleFor: ['button'],
    options: [{ value: 'normal', label: 'Normal' }, { value: 'toggle', label: 'Toggle' }] },
  // CONFIRM ranges and semantics of the active range
  { key: 'actLo', label: 'Active range start', control: 'number', min: 0, max: 127, visibleFor: ['pedal'] },
  { key: 'actHi', label: 'Active range end', control: 'number', min: 0, max: 127, visibleFor: ['pedal'] },
  // CONFIRM options and ranges of the virtual pedals
  { key: 'intTrigger', label: 'Trigger', control: 'number', min: 0, max: 127, visibleFor: ['int'] },
  { key: 'intTime', label: 'Time', control: 'number', min: 0, max: 100, visibleFor: ['int'] },
  { key: 'intCurve', label: 'Curve', control: 'select', visibleFor: ['int'],
    options: [{ value: 'linear', label: 'Linear' }, { value: 'slow', label: 'Slow rise' }, { value: 'fast', label: 'Fast rise' }] },
  { key: 'waveRate', label: 'Rate', control: 'number', min: 0, max: 100, visibleFor: ['wave'] },
  { key: 'waveForm', label: 'Waveform', control: 'select', visibleFor: ['wave'],
    options: [{ value: 'saw', label: 'SAW' }, { value: 'tri', label: 'TRI' }, { value: 'sin', label: 'SIN' }] },
];

export function createEmptySlot() {
  return {
    enabled: false, source: null, target: null, min: null, max: null,
    mode: 'normal', actLo: 0, actHi: 127,
    intTrigger: 0, intTime: 0, intCurve: 'linear', waveRate: 0, waveForm: 'saw',
  };
}

export const isFreeSlot = (s) => !s.enabled && s.target == null;
