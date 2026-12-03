import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function createCodexMockDom() {
  const docListeners = new Map();
  const winListeners = new Map();
  const storageMap = new Map();
  const metrics = { rafCalls: 0, cancelRafCalls: 0, activeRafIds: new Set(), nextRafId: 1 };

  const makeEl = (tag) => {
    const attrs = new Map();
    const listeners = new Map();
    const children = [];
    const ctx = {
      setTransform() {}, clearRect() {}, save() {}, restore() {},
      translate() {}, scale() {}, rotate() {}, beginPath() {}, rect() {}, clip() {}, drawImage() {},
      moveTo() {}, lineTo() {}, closePath() {}, fill() {}, stroke() {}, ellipse() {},
      createLinearGradient() { return { addColorStop() {} }; },
      createRadialGradient() { return { addColorStop() {} }; },
      fillRect() {},
    };
    const node = {
      nodeType: 1,
      tagName: String(tag).toUpperCase(),
      id: '',
      clientWidth: 760,
      width: 0,
      height: 0,
      hidden: false,
      disabled: false,
      _text: '',
      get textContent() {
        return children.length ? children.map((c) => c.textContent).join('') : this._text;
      },
      set textContent(v) {
        children.length = 0;
        this._text = String(v);
      },
      className: '',
      style: { display: '' },
      children,
      parentNode: null,
      get parentElement() { return this.parentNode; },
      get isConnected() {
        let cur = this;
        while (cur) {
          if (cur === body || cur === head || cur === documentElement) return true;
          cur = cur.parentNode;
        }
        return false;
      },
      get firstChild() { return children[0] || null; },
      classList: {
        contains: (c) => String(node.className || '').split(/\s+/).includes(c),
        add: (c) => {
          const s = new Set(String(node.className || '').split(/\s+/).filter(Boolean));
          s.add(c);
          node.className = [...s].join(' ');
        },
        remove: (c) => {
          node.className = String(node.className || '').split(/\s+/).filter((x) => x && x !== c).join(' ');
        },
      },
      setAttribute(k, v) {
        attrs.set(k, String(v));
        if (k === 'id') this.id = String(v);
        if (k === 'hidden') this.hidden = true;
      },
      getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
      hasAttribute(k) { return attrs.has(k); },
      removeAttribute(k) {
        attrs.delete(k);
        if (k === 'hidden') this.hidden = false;
      },
      appendChild(ch) {
        if (ch.parentNode && ch.parentNode !== this) ch.parentNode.removeChild?.(ch);
        children.push(ch);
        ch.parentNode = this;
        return ch;
      },
      insertBefore(ch, ref) {
        if (ch.parentNode && ch.parentNode !== this) ch.parentNode.removeChild?.(ch);
        const idx = ref ? children.indexOf(ref) : -1;
        if (idx >= 0) children.splice(idx, 0, ch);
        else children.push(ch);
        ch.parentNode = this;
        return ch;
      },
      removeChild(ch) {
        const i = children.indexOf(ch);
        if (i >= 0) { children.splice(i, 1); ch.parentNode = null; }
        return ch;
      },
      remove() { this.parentNode?.removeChild?.(this); },
      addEventListener(t, fn) { if (!listeners.has(t)) listeners.set(t, new Set()); listeners.get(t).add(fn); },
      removeEventListener(t, fn) { listeners.get(t)?.delete(fn); },
      dispatchEvent(ev) {
        const set = listeners.get(ev.type);
        if (set) for (const fn of [...set]) fn(ev);
      },
      click() { this.dispatchEvent({ type: 'click', stopPropagation() {}, preventDefault() {} }); },
      getContext() { return ctx; },
      getBoundingClientRect() { return { left: 0, right: 640, top: 0, bottom: 360, width: 640, height: 360 }; },
      matchesSingle(sel) {
        const s = sel.trim();
        if (!s) return false;
        if (s.startsWith('#')) return this.id === s.slice(1);
        const m = /^(?:([a-z0-9_-]+))?(?:\.([a-z0-9_-]+))?(?:\[([^\]=]+)(?:="([^"]*)")?\])?$/i.exec(s);
        if (!m) return false;
        if (m[1] && this.tagName !== m[1].toUpperCase()) return false;
        if (m[2] && !this.classList.contains(m[2])) return false;
        if (m[3]) {
          if (!this.hasAttribute(m[3])) return false;
          if (m[4] !== undefined && this.getAttribute(m[3]) !== m[4]) return false;
        }
        return true;
      },
      querySelectorAll(sel) {
        const out = [];
        const groups = sel.split(',').map((g) => g.trim().split(/\s+/).filter(Boolean));
        const matchParts = (el, parts) => {
          if (!parts.length || !el.matchesSingle(parts[parts.length - 1])) return false;
          if (parts.length === 1) return true;
          let idx = parts.length - 2;
          let p = el.parentNode;
          while (p && idx >= 0) {
            if (p.matchesSingle?.(parts[idx])) idx -= 1;
            p = p.parentNode;
          }
          return idx < 0;
        };
        const walk = (cur) => {
          for (const ch of cur.children || []) {
            if (groups.some((parts) => matchParts(ch, parts))) out.push(ch);
            walk(ch);
          }
        };
        walk(this);
        return out;
      },
      querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
      closest(sel) {
        let cur = this;
        while (cur && cur.matchesSingle) {
          if (cur.matchesSingle(sel)) return cur;
          cur = cur.parentNode;
        }
        return null;
      },
    };
    return node;
  };

  const documentElement = makeEl('html');
  const head = makeEl('head');
  const body = makeEl('body');
  documentElement.appendChild(head);
  documentElement.appendChild(body);

  const localStorageMock = {
    getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
    setItem: (k, v) => storageMap.set(k, String(v)),
    removeItem: (k) => storageMap.delete(k),
    get length() { return storageMap.size; },
    key: (i) => [...storageMap.keys()][i] || null,
  };

  const win = {
    localStorage: localStorageMock,
    devicePixelRatio: 1,
    requestAnimationFrame() {
      const id = metrics.nextRafId++;
      metrics.rafCalls += 1;
      metrics.activeRafIds.add(id);
      return id;
    },
    cancelAnimationFrame(id) {
      metrics.cancelRafCalls += 1;
      metrics.activeRafIds.delete(id);
    },
    addEventListener(t, fn) {
      if (!winListeners.has(t)) winListeners.set(t, new Set());
      winListeners.get(t).add(fn);
    },
    removeEventListener(t, fn) { winListeners.get(t)?.delete(fn); },
    dispatchEvent(ev) {
      const set = winListeners.get(ev.type);
      if (set) for (const fn of [...set]) fn(ev);
    },
  };

  const doc = {
    hidden: false,
    documentElement,
    head,
    body,
    defaultView: win,
    createElement: (tag) => makeEl(tag),
    createElementNS: (_ns, tag) => makeEl(tag),
    getElementById: (id) => documentElement.querySelector(`#${id}`),
    querySelector: (s) => documentElement.querySelector(s),
    querySelectorAll: (s) => documentElement.querySelectorAll(s),
    addEventListener(t, fn) {
      if (!docListeners.has(t)) docListeners.set(t, new Set());
      docListeners.get(t).add(fn);
    },
    removeEventListener(t, fn) { docListeners.get(t)?.delete(fn); },
    dispatchEvent(ev) {
      const set = docListeners.get(ev.type);
      if (set) for (const fn of [...set]) fn(ev);
    },
  };

  return { doc, win, localStorageMock, winListeners, metrics };
}

test('mascot-bond-i18n supports 9 locales with 0 CJK in non-CJK locales, 0 yue, 0 forbidden terms, and 0 HTML sinks', () => {
  const bondI18n = require('../src/runtime/mascot-bond-i18n.js');
  const CANONICAL_9 = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko', 'es', 'fr', 'de', 'tr'];
  const NON_CJK = ['en', 'ko', 'es', 'fr', 'de', 'tr'];
  const CJK_RE = /[\u3400-\u9FFF\uF900-\uFAFF]/;
  const FORBIDDEN_RE = /八方旅人|octopath/i;

  assert.deepEqual([...bondI18n.LOCALES], CANONICAL_9);
  assert.equal(bondI18n.normalizeLocale('yue'), 'zh-CN');
  assert.equal(bondI18n.normalizeLocale('zh-yue'), 'zh-CN');
  assert.equal(bondI18n.normalizeLocale('tr-TR'), 'tr');
  assert.equal(bondI18n.normalizeLocale('zh-HK'), 'zh-TW');
  assert.equal(bondI18n.normalizeLocale('auto'), 'en');

  const keys = Object.keys(bondI18n.TABLE);
  assert.ok(keys.includes('mascotCodexBtn') && keys.includes('mc_chroma_cat_clue'));
  for (const k of keys) {
    assert.equal(bondI18n.TABLE[k].length, 9, `TABLE.${k} must have 9 locale columns`);
  }

  for (const loc of CANONICAL_9) {
    const dict = bondI18n.getStrings(loc);
    for (const k of keys) {
      assert.ok(typeof dict[k] === 'string' && dict[k].trim().length > 0, `Missing ${k} for ${loc}`);
      assert.equal(FORBIDDEN_RE.test(dict[k]), false, `Forbidden term in ${loc}.${k}`);
      if (NON_CJK.includes(loc)) {
        assert.equal(CJK_RE.test(dict[k]), false, `CJK leak in ${loc}.${k}: ${dict[k]}`);
      }
    }
  }

  for (const rel of ['src/runtime/mascot-bond-i18n.js', 'src/runtime/mascot-codex-ui.js']) {
    const buf = fs.readFileSync(path.join(ROOT, rel));
    const txt = buf.toString('utf8');
    assert.equal(buf.includes(0x0d), false, `${rel} must use LF only`);
    assert.ok(txt.split('\n').length <= 800, `${rel} exceeds 800 lines`);
    assert.ok(buf.length <= 40960, `${rel} exceeds 40,960 B`);
    assert.equal(/\.(?:innerHTML|outerHTML)\s*=|insertAdjacentHTML\s*\(/.test(txt), false, `${rel} must have 0 HTML sinks`);
    assert.equal(FORBIDDEN_RE.test(txt), false, `${rel} must have 0 forbidden terms`);
  }
});

test('Casting Stage Codex UI: Lv.1-5 badges, Stage<->Codex rAF pause/resume, pet filter, secret masking, live updates & dispose', () => {
  const sp = require('../settings-panel.js');
  const i18nLocales = require('../i18n-locales.js');
  const bondI18n = require('../src/runtime/mascot-bond-i18n.js');
  const codexUiMod = require('../src/runtime/mascot-codex-ui.js');

  const { doc, win, localStorageMock, winListeners, metrics } = createCodexMockDom();
  localStorageMock.setItem(
    codexUiMod.STORAGE_KEY,
    JSON.stringify({
      v: 1,
      pets: { clawd: { xp: 35 }, cat: { xp: 0 }, dragon: { xp: 95 }, whale: { xp: 400 } },
      codex: { poke: { n: 3, p: ['clawd'] } },
    })
  );

  const dlg = doc.createElement('div');
  dlg.setAttribute('role', 'dialog');
  const panel = doc.createElement('div');
  panel.className = 'p-6';
  const anchor = doc.createElement('div');
  anchor.className = 'space-y-2';
  const h2 = doc.createElement('h2');
  h2.textContent = 'Appearance';
  anchor.appendChild(h2);
  panel.appendChild(anchor);
  dlg.appendChild(panel);
  doc.body.appendChild(dlg);

  const state = { ...sp.getDefaultSettingsPatch(), mascot: 'off' };
  const prevDoc = globalThis.document;
  const prevBondI18n = globalThis.__agPrismMascotBondI18n;
  const prevCodexUi = globalThis.__agPrismMascotCodexUi;
  const prevBond = globalThis.__agPrismMascotBond;
  delete globalThis.__agPrismMascotBond;
  globalThis.__agPrismMascotBondI18n = bondI18n;
  globalThis.__agPrismMascotCodexUi = codexUiMod;
  globalThis.document = doc;

  try {
    sp.mountOrSyncSettingsSection({
      version: '1.0.8',
      lazyFold: false,
      getLang: () => 'zh-CN',
      uiText: (l) => i18nLocales.getUiStrings(l),
      formatSettingsSummary: () => 'summary',
      resolveSettingRowActiveValue: (k) => state[k],
      saveSetting: (k, v) => { state[k] = v; },
      saveSettingsBatch: (patch) => { Object.assign(state, patch); },
      getThoughtTranslateMode: () => state.thoughtTranslate,
      runGuardedMut: (fn) => fn(),
    });

    const sec = doc.getElementById(sp.SETTINGS_SEC_ID);
    const stageApi = sec.__agMascotStageApi;
    const stageView = sec.querySelector('[data-ag-mascot-stage-view="1"]');
    const openStageBtn = panel.querySelector('button[data-ag-mascot-stage-open="1"]');

    // Closed stage: 0 rAF, listener not yet attached
    assert.equal(metrics.activeRafIds.size, 0);
    assert.equal(winListeners.get(codexUiMod.EVENT_NAME)?.size || 0, 0);

    // Open stage
    openStageBtn.click();
    assert.equal(stageApi.isOpen(), true);
    assert.ok(metrics.activeRafIds.size >= 1, 'Stage open must run rAF');
    assert.equal(winListeners.get(codexUiMod.EVENT_NAME)?.size || 0, 1, 'Open stage must attach bond update listener');

    const codexToggle = stageView.querySelector('[data-ag-stage-codex-toggle="1"]');
    assert.ok(codexToggle, 'Header must render Codex toggle pill');
    assert.ok(codexToggle.textContent.includes('1/18'));

    // 4 main dock Lv badges (and NOT on minis)
    assert.equal(stageView.querySelector('[data-ag-mascot-bond-lv="clawd"]').textContent, 'Lv.2');
    assert.equal(stageView.querySelector('[data-ag-mascot-bond-lv="cat"]').textContent, 'Lv.1');
    assert.equal(stageView.querySelector('[data-ag-mascot-bond-lv="dragon"]').textContent, 'Lv.3');
    assert.equal(stageView.querySelector('[data-ag-mascot-bond-lv="whale"]').textContent, 'Lv.5');
    assert.equal(stageView.querySelector('[data-ag-mascot-bond-lv="minis"]'), null);

    // Switch to Codex mode -> hides stage controls & pauses rAF
    codexToggle.click();
    const stageFrame = stageView.querySelector('[data-ag-stage-frame="1"]');
    const dockGrid = stageView.querySelector('[data-ag-stage-dock="1"]');
    const presetRow = stageView.querySelector('[data-ag-stage-presets="1"]');
    const codexView = stageView.querySelector('[data-ag-mascot-codex-view="1"]');
    assert.equal(stageFrame.hidden, true);
    assert.equal(dockGrid.hidden, true);
    assert.equal(presetRow.hidden, true);
    assert.equal(codexView.hidden, false);
    assert.equal(metrics.activeRafIds.size, 0, 'Switching to Codex must pause stage rAF loop');
    assert.equal(codexToggle.getAttribute('aria-pressed'), 'true');
    assert.equal(codexView.querySelectorAll('[data-ag-codex-entry]').length, 18);

    // Secret chroma_cat masked until discovered
    const chromaCard = codexView.querySelector('[data-ag-codex-entry="chroma_cat"]');
    assert.equal(chromaCard.getAttribute('data-discovered'), '0');
    assert.ok(chromaCard.textContent.includes('???'));
    assert.equal(chromaCard.textContent.includes('双击 Gemini 猫'), false);

    // Pet filter: clawd hides cat-only secret (17 entries), cat shows cat-specific lock state (poke=0)
    const clawdCard = codexView.querySelector('[data-ag-codex-pet="clawd"]');
    const catCard = codexView.querySelector('[data-ag-codex-pet="cat"]');
    clawdCard.click();
    assert.equal(codexView.getAttribute('data-ag-codex-filter-pet'), 'clawd');
    assert.equal(codexView.querySelectorAll('[data-ag-codex-entry]').length, 17);
    assert.equal(codexView.querySelector('[data-ag-codex-entry="poke"]').getAttribute('data-discovered'), '1');

    catCard.click();
    assert.equal(codexView.querySelectorAll('[data-ag-codex-entry]').length, 18);
    assert.equal(codexView.querySelector('[data-ag-codex-entry="poke"]').getAttribute('data-discovered'), '0');
    catCard.click();
    assert.equal(codexView.getAttribute('data-ag-codex-filter-pet'), 'all');

    // Live update event reveals chroma_cat and upgrades cat to Lv.2
    localStorageMock.setItem(
      codexUiMod.STORAGE_KEY,
      JSON.stringify({
        v: 1,
        pets: { clawd: { xp: 35 }, cat: { xp: 30 }, dragon: { xp: 95 }, whale: { xp: 400 } },
        codex: { poke: { n: 3, p: ['clawd'] }, chroma_cat: { n: 1, p: ['cat'] } },
      })
    );
    win.dispatchEvent({ type: codexUiMod.EVENT_NAME });
    const chromaRevealed = codexView.querySelector('[data-ag-codex-entry="chroma_cat"]');
    assert.equal(chromaRevealed.getAttribute('data-discovered'), '1');
    assert.ok(chromaRevealed.textContent.includes('七彩星虹猫'));
    assert.equal(stageView.querySelector('[data-ag-mascot-bond-lv="cat"]').textContent, 'Lv.2');

    // Toggle back to Stage -> restores grid/flex displays & resumes rAF
    codexToggle.click();
    assert.equal(codexView.hidden, true);
    assert.equal(stageFrame.hidden, false);
    assert.equal(dockGrid.style.display, 'grid');
    assert.equal(presetRow.style.display, 'flex');
    assert.ok(metrics.activeRafIds.size >= 1, 'Returning to Stage must resume rAF');

    // Enter Codex again then closeStage() -> resets to Stage mode & removes listener
    codexToggle.click();
    assert.equal(metrics.activeRafIds.size, 0);
    stageApi.close();
    assert.equal(stageApi.isOpen(), false);
    assert.equal(codexView.hidden, true);
    assert.equal(winListeners.get(codexUiMod.EVENT_NAME)?.size || 0, 0, 'closeStage must detach bond listener');

    // Re-open starts in Stage mode cleanly
    openStageBtn.click();
    assert.equal(codexView.hidden, true);
    assert.equal(stageFrame.hidden, false);

    // dispose() removes CSS & listener
    stageApi.dispose();
    assert.equal(doc.getElementById(codexUiMod.STYLE_ID), null);
    assert.equal(winListeners.get(codexUiMod.EVENT_NAME)?.size || 0, 0);
  } finally {
    if (prevDoc === undefined) delete globalThis.document;
    else globalThis.document = prevDoc;
    if (prevBondI18n === undefined) delete globalThis.__agPrismMascotBondI18n;
    else globalThis.__agPrismMascotBondI18n = prevBondI18n;
    if (prevCodexUi === undefined) delete globalThis.__agPrismMascotCodexUi;
    else globalThis.__agPrismMascotCodexUi = prevCodexUi;
    if (prevBond !== undefined) globalThis.__agPrismMascotBond = prevBond;
  }
});
