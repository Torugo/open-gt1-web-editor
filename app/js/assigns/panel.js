// UI layer (plain DOM, no dependencies). Builds the controls from the
// view-model. Usage:
//   const dispose = mountAssignPanel(el, model, registry, { readOnly: true });

import { buildSlotView } from './viewmodel.js';

function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  for (const kid of kids.flat()) if (kid != null) el.append(kid);
  return el;
}

function option(value, label, selected) {
  const o = h('option', { value }, label);
  o.selected = selected;
  return o;
}

export function mountAssignPanel(container, model, registry, { readOnly = false } = {}) {
  let expanded = null;
  container.classList.add('gt1-assigns');

  const fieldRow = (label, control) =>
    h('label', { class: 'gt1-field' }, h('span', { class: 'gt1-field__label' }, label), control);

  function targetControl(f, i) {
    const select = h('select', { disabled: readOnly, 'aria-label': 'Target' });
    const search = h('input', { type: 'search', placeholder: 'Search targets', disabled: readOnly, 'aria-label': 'Search targets' });
    const fill = (q = '') => {
      select.replaceChildren(option('', '— none —', f.value == null));
      for (const { group, targets } of registry.groups()) {
        const items = targets.filter((t) => t.label.toLowerCase().includes(q.toLowerCase()));
        if (!items.length) continue;
        select.append(h('optgroup', { label: group },
          items.map((t) => option(String(t.id), t.label, String(t.id) === String(f.value)))));
      }
    };
    fill();
    search.addEventListener('input', () => fill(search.value));
    select.addEventListener('change', () => {
      const t = registry.targetById(select.value);
      model.setField(i, 'target', t ? t.id : null);
    });
    return h('div', { class: 'gt1-target' }, search, select);
  }

  function valueControl(f, i) {
    const r = f.range;
    if (!r) return h('input', { type: 'number', disabled: true, placeholder: 'Pick a target first' });
    const commit = (v) => model.setField(i, f.key, Number(v));
    if (r.type === 'bool' || r.type === 'enum') {
      const sel = h('select', { disabled: readOnly },
        r.labels.map((l, v) => option(String(v), l, v === f.value)));
      sel.addEventListener('change', () => commit(sel.value));
      return sel;
    }
    const num = h('input', { type: 'number', min: r.min, max: r.max, value: f.value ?? '', disabled: readOnly });
    const rng = h('input', { type: 'range', min: r.min, max: r.max, value: f.value ?? r.min, disabled: readOnly });
    rng.addEventListener('input', () => { num.value = rng.value; });
    num.addEventListener('input', () => { rng.value = num.value; });
    rng.addEventListener('change', () => commit(rng.value));
    num.addEventListener('change', () => commit(num.value));
    return h('div', { class: 'gt1-value' }, rng, num);
  }

  function control(f, i) {
    switch (f.control) {
      case 'source': {
        const sel = h('select', { disabled: readOnly },
          option('', '— none —', f.value == null),
          registry.sources.map((s) => option(String(s.id), s.label, String(s.id) === String(f.value))));
        sel.addEventListener('change', () => model.setField(i, 'source', sel.value || null));
        return sel;
      }
      case 'target': return targetControl(f, i);
      case 'value': return valueControl(f, i);
      case 'select': {
        const sel = h('select', { disabled: readOnly },
          f.options.map((o) => option(o.value, o.label, o.value === f.value)));
        sel.addEventListener('change', () => model.setField(i, f.key, sel.value));
        return sel;
      }
      default: {
        const inp = h('input', { type: 'number', min: f.min, max: f.max, value: f.value ?? 0, disabled: readOnly });
        inp.addEventListener('change', () => model.setField(i, f.key, Number(inp.value)));
        return inp;
      }
    }
  }

  function detail(view, i) {
    const enabled = h('input', { type: 'checkbox', checked: view.enabled, disabled: readOnly });
    enabled.addEventListener('change', () => model.setField(i, 'enabled', enabled.checked));
    return h('div', { class: 'gt1-detail', id: `gt1-detail-${i}` },
      h('label', { class: 'gt1-switch' }, enabled, h('span', {}, 'Assign enabled')),
      view.fields.map((f) => fieldRow(f.label, control(f, i))),
      view.warnings.map((w) => h('p', { class: 'gt1-warning', role: 'status' }, w)),
      readOnly ? null : h('button', { type: 'button', class: 'gt1-clear', onClick: () => model.clearSlot(i) }, 'Clear assign'),
    );
  }

  function row(view, i) {
    const open = expanded === i;
    const head = h('button', {
      type: 'button', class: 'gt1-row__head', 'aria-expanded': String(open), 'aria-controls': `gt1-detail-${i}`,
      onClick: () => { expanded = open ? null : i; render(); },
    },
      h('span', { class: 'gt1-row__title' }, view.title),
      h('span', { class: 'gt1-row__summary' }, view.summary),
      view.warnings.length ? h('span', { class: 'gt1-row__flag', title: view.warnings.join(' ') }, '!') : null,
      view.bar
        ? h('span', { class: 'gt1-bar', 'aria-hidden': 'true' },
            h('span', { class: 'gt1-bar__fill', style: `left:${view.bar.lo}%;width:${Math.max(1, view.bar.hi - view.bar.lo)}%` }))
        : null,
    );
    return h('li', { class: `gt1-row${view.free ? ' is-free' : ''}${view.enabled ? '' : ' is-off'}` },
      head, open ? detail(view, i) : null);
  }

  function render() {
    const slots = model.slots;
    container.replaceChildren(h('ol', { class: 'gt1-list' },
      slots.map((s, i) => row(buildSlotView(s, i, registry, model.warnings(i)), i))));
  }

  const off = model.subscribe(render);
  render();
  return () => { off(); container.replaceChildren(); };
}
