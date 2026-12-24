import { h, toast } from './dom.js';
import { icon } from './icons.js';
import { THEMES, themeUnlocked, themeRule } from '../core/progress.js';

export default function settingsScreen(app) {
  const st = app.state;
  const toggle = (label, help, get, set) => {
    const b = h('button', { class: 'switch', role: 'switch', 'aria-checked': String(get()), onclick: () => {
      set(!get());
      b.setAttribute('aria-checked', String(get()));
      b.querySelector('.sw-word').textContent = get() ? 'On' : 'Off';
      app.applySettings(); app.save(); app.sfx('good');
    } }, h('span', {}, h('b', {}, label), h('small', {}, help)), h('span', { class: 'sw-word' }, get() ? 'On' : 'Off'), h('span', { class: 'sw' }));
    return b;
  };
  const themes = h('div', { class: 'swatches', role: 'radiogroup', 'aria-label': 'Theme' });
  const draw = () => themes.replaceChildren(...THEMES.map((t) => {
    const open = themeUnlocked(app.state, t);
    const on = document.documentElement.dataset.theme === t.id;
    return h('button', { class: 'swatch', role: 'radio', 'aria-checked': String(on), 'aria-disabled': open ? undefined : 'true', 'data-swatch': t.id,
      onclick: () => {
        if (!open) return toast(`${t.name}: ${themeRule(t).toLowerCase()} to unlock.`);
        app.state.settings.theme = t.id;
        app.applySettings(); app.save(); draw();
        themes.querySelector('[aria-checked=true]').focus();
      } },
    h('span', { class: 'chip' }, open ? (on ? icon('check') : '') : icon('lock')), h('b', {}, t.name), h('small', {}, open ? (on ? 'In use' : 'Unlocked') : themeRule(t)));
  }));
  draw();

  const file = h('input', { type: 'file', accept: 'application/json,.json', class: 'sr', tabindex: '-1', 'aria-hidden': 'true', onchange: async () => {
    const f = file.files[0];
    if (!f) return;
    try {
      const text = await f.text();
      app.store.parse(text);
      if (!confirm('Replace everything saved on this device with this file?')) return;
      app.store.import(text);
      app.applySettings();
      toast('Save data imported.');
      app.go('#/stats');
    } catch (e) {
      toast(e.message);
    } finally {
      file.value = '';
    }
  } });
  const exportSave = () => {
    const url = URL.createObjectURL(new Blob([app.store.export()], { type: 'application/json' }));
    h('a', { href: url, download: `break-room-${app.today()}.json` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    toast('Save file downloaded.');
  };
  const el = h('main', { class: 'page' }, app.header({ title: 'Settings' }),
    h('section', {}, h('h2', {}, 'Play'),
      toggle('Sound', 'Off unless you turn it on', () => st.settings.sound, (v) => { st.settings.sound = v; }),
      toggle('Calm motion', 'Cuts movement, shake and particles. Follows your device setting too', () => st.settings.motion === 'reduce', (v) => { st.settings.motion = v ? 'reduce' : 'auto'; })),
    h('section', {}, h('h2', {}, 'Theme'), themes),
    app.installPrompt ? h('section', {}, h('h2', {}, 'Install'), h('button', { class: 'key big', onclick: () => { app.installPrompt.prompt(); app.installPrompt = null; } }, 'Add to home screen')) : null,
    h('section', {}, h('h2', {}, 'Save data'),
      h('p', {}, 'Everything stays on this device. Export a copy to move it to another one.'),
      h('div', { class: 'row' }, h('button', { class: 'key', onclick: exportSave }, 'Export'), h('button', { class: 'key', onclick: () => file.click() }, 'Import'),
        h('button', { class: 'key danger', onclick: () => {
          if (!confirm('Erase all scores, badges and streaks on this device? This cannot be undone.')) return;
          app.store.reset(); app.applySettings(); toast('Save data erased.'); app.go('#/');
        } }, 'Erase')), file),
    h('section', {}, h('h2', {}, 'Keyboard'),
      h('dl', { class: 'keys-help' }, [['Esc', 'Boss key, on and off'], ['1 to 6', 'Pick a game on the home screen'], ['R', 'Random game'], ['P', 'Pause'], ['Enter', 'Submit, or continue'], ['Arrows', 'Move, choose or swipe'], ['Space', 'Drop a pallet']].map(([k, v]) => [h('dt', {}, k), h('dd', {}, v)]))),
    h('p', { class: 'fine' }, 'Rarity in Deep Cut is estimated. Facts were written by hand and have not been independently audited. Anything that can change carries a date.'));
  return { el, title: 'Settings' };
}
