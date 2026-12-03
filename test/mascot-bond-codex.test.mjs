import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { collectNativePluginEntries } from '../scripts/build-common.mjs';
import { collectLinuxPortableEntries } from '../scripts/build-linux.mjs';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(import.meta.dirname, '..');
const bond = require('../src/runtime/mascot-bond-core.js');
const rig = require('../dual-mascot-rig.js');
const cdp = require('../cdp.js');

function createMemStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  const writes = [];
  return {
    writes,
    getItem(k) { return map.has(k) ? map.get(k) : null; },
    setItem(k, v) { const s = String(v); map.set(k, s); writes.push([k, s]); },
    removeItem(k) { map.delete(k); },
  };
}

function createStageHarness(opts = {}) {
  let curW = opts.width || 900;
  let nowVal = opts.initialNow ?? 10000;
  const rafQueue = [];
  const docListeners = new Map();
  const winListeners = new Map();
  const dispatchedEvents = [];
  const storage = opts.storage !== undefined ? opts.storage : createMemStorage();

  const prevRO = globalThis.ResizeObserver;
  globalThis.ResizeObserver = class { observe() {} disconnect() {} };

  const mockWin = {
    devicePixelRatio: 1,
    localStorage: storage,
    CustomEvent: globalThis.CustomEvent,
    requestAnimationFrame(fn) { rafQueue.push(fn); return rafQueue.length; },
    cancelAnimationFrame() {},
    addEventListener(type, fn) {
      if (!winListeners.has(type)) winListeners.set(type, new Set());
      winListeners.get(type).add(fn);
    },
    removeEventListener(type, fn) { winListeners.get(type)?.delete(fn); },
    dispatchEvent(ev) {
      dispatchedEvents.push(ev);
      const set = winListeners.get(ev?.type);
      if (set) for (const fn of [...set]) fn(ev);
      return true;
    },
  };

  const makeNode = (tag) => {
    const listeners = new Map(), attrs = new Map(), children = [];
    const node = {
      nodeType: 1, tagName: tag.toUpperCase(), ownerDocument: null,
      width: 96, height: 84, className: '', dataset: {}, style: {}, children, isConnected: true,
      get firstChild() { return children[0] || null; },
      setAttribute(k, v) { attrs.set(k, String(v)); },
      getAttribute(k) { return attrs.get(k) ?? null; },
      hasAttribute(k) { return attrs.has(k); },
      removeAttribute(k) { attrs.delete(k); },
      appendChild(c) { c.parentNode = node; children.push(c); return c; },
      removeChild(c) { const i = children.indexOf(c); if (i >= 0) children.splice(i, 1); c.parentNode = null; return c; },
      remove() { if (node.parentNode?.removeChild) node.parentNode.removeChild(node); },
      getBoundingClientRect: () => ({ left: 0, top: 0, right: curW, bottom: 84, width: curW, height: 84 }),
      addEventListener(t, f) { if (!listeners.has(t)) listeners.set(t, new Set()); listeners.get(t).add(f); },
      removeEventListener(t, f) { listeners.get(t)?.delete(f); },
      dispatchEvent(ev) { const set = listeners.get(ev.type); if (set) for (const fn of [...set]) fn(ev); },
      setPointerCapture() {},
      releasePointerCapture() {},
      getContext: (k) => (k === '2d' ? {
        save() {}, restore() {}, setTransform() {}, clearRect() {}, beginPath() {}, rect() {}, clip() {},
        translate() {}, scale() {}, rotate() {}, fillRect() {}, drawImage() {},
        createLinearGradient() { return { addColorStop() {} }; },
      } : null),
    };
    return node;
  };

  const docEl = makeNode('html');
  const headEl = makeNode('head');
  const doc = {
    hidden: false, documentElement: docEl, head: headEl, defaultView: mockWin,
    createElement(tag) { const n = makeNode(tag); n.ownerDocument = doc; return n; },
    getElementById(id) { return headEl.children.find((c) => c.id === id) || null; },
    addEventListener(t, f) { if (!docListeners.has(t)) docListeners.set(t, new Set()); docListeners.get(t).add(f); },
    removeEventListener(t, f) { docListeners.get(t)?.delete(f); },
    dispatchEvent(ev) { const set = docListeners.get(ev.type); if (set) for (const fn of [...set]) fn(ev); },
  };
  mockWin.document = doc;

  const hostEl = doc.createElement('div');
  Object.defineProperty(hostEl, 'clientWidth', { get: () => curW });

  const stage = rig.mountDualMascotStage(hostEl, {
    mascot: opts.mascot ?? 'quad-minis',
    camp: opts.camp ?? 'gemini',
    reducedMotion: opts.reducedMotion ?? true,
    storage,
  });

  const flushRaf = (steps = 120) => {
    for (let i = 0; i < steps && rafQueue.length > 0; i++) {
      nowVal += 16.7;
      const q = rafQueue.splice(0);
      for (const fn of q) fn(nowVal);
    }
  };

  return {
    stage, hostEl, doc, mockWin, storage, dispatchedEvents, rafQueue, flushRaf,
    emitDoc(type) { doc.dispatchEvent({ type }); },
    emitWin(type) { mockWin.dispatchEvent({ type }); },
    findActorNode(id) { return hostEl.children.find((c) => c.getAttribute?.('data-mascot-id') === id) || null; },
    findMiniNode(id) {
      const group = hostEl.children.find((c) => c.className === 'ag-v2-mini-pile');
      return group?.children?.find((c) => c.dataset?.miniCrab === id) || null;
    },
    cleanup() { stage.dispose(); globalThis.ResizeObserver = prevRO; },
  };
}

test('mascot-bond-core contract: global, levels, 18 codex entries, normalizeSpecies & resolveBondLevel', () => {
  assert.equal(globalThis.__agPrismMascotBond, bond);
  assert.equal(bond.STORAGE_KEY, 'ag-prism:mascot-bond-v1');
  assert.equal(bond.EVENT_NAME, 'ag-prism:mascot-bond-updated');
  assert.deepEqual(bond.PET_SPECIES, ['clawd', 'cat', 'dragon', 'whale']);

  assert.equal(bond.normalizeSpecies('crab'), 'clawd');
  assert.equal(bond.normalizeSpecies('cat'), 'cat');
  assert.equal(bond.normalizeSpecies('cowboy'), null);

  assert.deepEqual(
    bond.BOND_LEVELS.map((l) => [l.lv, l.minXp, l.titleKey]),
    [
      [1, 0, 'mascotBondLv1'],
      [2, 30, 'mascotBondLv2'],
      [3, 90, 'mascotBondLv3'],
      [4, 200, 'mascotBondLv4'],
      [5, 360, 'mascotBondLv5'],
    ]
  );

  assert.deepEqual(bond.resolveBondLevel(-5), { lv: 1, titleKey: 'mascotBondLv1', minXp: 0, nextMinXp: 30, xp: 0, progress: 0 });
  assert.equal(bond.resolveBondLevel(15).progress, 0.5);
  assert.equal(bond.resolveBondLevel(30).lv, 2);
  assert.equal(bond.resolveBondLevel(90).lv, 3);
  assert.equal(bond.resolveBondLevel(200).lv, 4);
  assert.deepEqual(bond.resolveBondLevel(360), { lv: 5, titleKey: 'mascotBondLv5', minXp: 360, nextMinXp: null, xp: 360, progress: 1 });

  assert.equal(bond.CODEX_CATALOG.length, 18);
  const expected = {
    poke: ['direct', 4, 2500], pet: ['direct', 6, 4000], feed_donut: ['direct', 12, 8000], feed_coffee: ['direct', 12, 8000],
    sleep_wake: ['direct', 5, 5000], tower_stack: ['direct', 10, 12000], toss_angry: ['direct', 3, 10000], chroma_cat: ['direct', 15, 30000],
    typing_punct: ['workflow', 3, 8000], send_salute: ['workflow', 4, 5000], slash_theater: ['workflow', 8, 10000],
    camp_handoff: ['workflow', 4, 6000], code_copied: ['workflow', 5, 8000], ripple_gaze: ['workflow', 3, 12000],
    task_complete: ['ecosystem', 8, 15000], files_changed: ['ecosystem', 5, 12000], drag_social: ['ecosystem', 6, 15000], mini_crabs: ['ecosystem', 10, 30000],
  };
  for (const e of bond.CODEX_CATALOG) {
    assert.deepEqual([e.cat, e.xp, e.cdMs], expected[e.id], `Mismatch on ${e.id}`);
    assert.equal(e.titleKey, `mc_${e.id}_t`);
    assert.equal(e.hintKey, `mc_${e.id}_h`);
  }
  const chroma = bond.CODEX_CATALOG.find((e) => e.id === 'chroma_cat');
  assert.equal(chroma.secret, true);
  assert.deepEqual(chroma.species, ['cat']);
});

test('createBondStore enforces per-pet independence, cooldowns, secret gating, lifecycle flush & corrupt storage safety', () => {
  const storage = createMemStorage();
  const docListeners = new Map();
  const winListeners = new Map();
  const events = [];
  const doc = {
    hidden: false,
    addEventListener(t, f) { if (!docListeners.has(t)) docListeners.set(t, new Set()); docListeners.get(t).add(f); },
    removeEventListener(t, f) { docListeners.get(t)?.delete(f); },
  };
  const win = {
    localStorage: storage,
    document: doc,
    CustomEvent: globalThis.CustomEvent,
    addEventListener(t, f) { if (!winListeners.has(t)) winListeners.set(t, new Set()); winListeners.get(t).add(f); },
    removeEventListener(t, f) { winListeners.get(t)?.delete(f); },
    dispatchEvent(ev) { events.push(ev); },
  };

  let clock = 1000;
  const store = bond.createBondStore(win, { nowFn: () => clock });
  const r1 = store.record('poke', 'crab', clock);
  assert.equal(r1.xpGained, 4);
  assert.deepEqual(r1.grantedBySpecies, { clawd: 4 });

  // Independent per-pet first-discovery XP
  const r2 = store.record('poke', ['cat'], clock + 5);
  assert.equal(r2.xpGained, 4);
  assert.equal(store.getSnapshot().pets.clawd.xp, 4);
  assert.equal(store.getSnapshot().pets.cat.xp, 4);
  assert.equal(store.getSnapshot().pets.dragon.xp, 0);

  // Cooldown suppresses repeat XP, increments n
  const r3 = store.record('poke', ['clawd'], clock + 1000);
  assert.equal(r3.xpGained, 0);
  assert.equal(store.getSnapshot().codex.poke.n, 3);

  // Past cooldown awards XP again
  const r4 = store.record('poke', ['clawd'], clock + 2500);
  assert.equal(r4.xpGained, 4);
  assert.equal(store.getSnapshot().pets.clawd.xp, 8);

  // Empty species increments n without failing
  const rEmpty = store.record('mini_crabs', [], clock + 2600);
  assert.equal(rEmpty.discoveredNew, true);
  assert.equal(store.getSnapshot().codex.mini_crabs.n, 1);
  assert.deepEqual(store.getSnapshot().codex.mini_crabs.p, []);

  // Secret chroma_cat restricted to cat
  const rChroma = store.record('chroma_cat', ['clawd', 'cat'], clock + 2700);
  assert.deepEqual(rChroma.grantedBySpecies, { cat: 15 });
  assert.equal(store.getSnapshot().pets.cat.xp, 19);
  assert.equal(store.getSnapshot().pets.clawd.xp, 8);

  // Debounced until flush / visibilitychange(hidden) / pagehide / dispose
  assert.equal(storage.writes.length, 0);
  doc.hidden = true;
  for (const fn of docListeners.get('visibilitychange')) fn();
  assert.equal(storage.writes.length, 1);

  store.record('feed_donut', ['cat'], clock + 3000); // cat -> 31 (Lv.2!)
  assert.equal(bond.resolveBondLevel(store.getSnapshot().pets.cat.xp).lv, 2);
  for (const fn of winListeners.get('pagehide')) fn();
  assert.equal(storage.writes.length, 2);
  assert.equal(bond.readSnapshot(win).pets.cat.xp, 31);

  store.dispose();
  assert.equal(docListeners.get('visibilitychange').size, 0);
  assert.equal(winListeners.get('pagehide').size, 0);
  assert.ok(events.some((e) => e?.type === bond.EVENT_NAME));

  // Corrupt / unavailable storage never throws
  for (const badWin of [
    null,
    { localStorage: { getItem() { throw new Error('denied'); } } },
    { localStorage: createMemStorage({ [bond.STORAGE_KEY]: '{not-json' }) },
    { localStorage: createMemStorage({ [bond.STORAGE_KEY]: JSON.stringify({ v: 99, pets: { cat: { xp: 999 } } }) }) },
  ]) {
    const snap = bond.readSnapshot(badWin);
    assert.equal(snap.v, 1);
    assert.equal(snap.pets.cat.xp, 0);
  }
});

test('mountDualMascotStage hooks all 18 interactions, pulses symbols, dispatches events & flushes on hide/dispose', async () => {
  const h = createStageHarness({ mascot: 'quad-minis', camp: 'gemini', reducedMotion: true });
  try {
    const { stage, mockWin, dispatchedEvents } = h;
    const catNode = h.findActorNode('cat');
    const clawdNode = h.findActorNode('clawd');
    const cowboyNode = h.findMiniNode('cowboy');
    assert.ok(catNode && clawdNode && cowboyNode);

    stage.poke('clawd'); // 1. poke
    catNode.dispatchEvent({ type: 'pointerdown', button: 0, clientX: 50, clientY: 50, preventDefault() {}, stopPropagation() {} });
    await new Promise((r) => setTimeout(r, 420)); // 2. pet
    catNode.dispatchEvent({ type: 'pointerup', button: 0, clientX: 50, clientY: 50 });

    stage.feed('cat', 'donut'); // 3. feed_donut
    stage.feed('dragon', 'coffee'); // 4. feed_coffee

    stage.triggerDemo('doze');
    clawdNode.dispatchEvent({ type: 'pointerdown', button: 0, clientX: 10, clientY: 10, preventDefault() {}, stopPropagation() {} });
    clawdNode.dispatchEvent({ type: 'pointerup', button: 0, clientX: 10, clientY: 10 }); // 5. sleep_wake

    stage.stackOnto('cat', 'clawd'); // 6. tower_stack
    stage.onUserType('Ready?'); // 7. typing_punct
    stage.notify('send'); // 8. send_salute
    stage.notify('slash-cmd', { cmd: 'boost' }); // 9. slash_theater
    stage.setState({ camp: 'claude' }); // 10. camp_handoff
    stage.notify('model-shift');
    stage.notify('effort-tier', { tier: 'xhigh' });
    stage.notify('orchestrator', { on: true });
    stage.notify('code-copied'); // 11. code_copied
    stage.notify('ripple', { x: 120 }); // 12. ripple_gaze

    stage.notify('streamDone', { error: true });
    assert.equal(stage.getBondState().codex.task_complete, undefined);
    stage.notify('complete'); // 13. task_complete
    stage.notify('files-changed'); // 14. files_changed

    // 15. chroma_cat (cat stacked on clawd, tuned & forged set -> 4 taps)
    for (let i = 0; i < 4; i++) {
      catNode.dispatchEvent({ type: 'pointerdown', button: 0, clientX: 50, clientY: 50, preventDefault() {}, stopPropagation() {} });
      catNode.dispatchEvent({ type: 'pointerup', button: 0, clientX: 50, clientY: 50 });
    }

    stage.triggerDemo('bump'); // 16. drag_social
    cowboyNode.dispatchEvent({ type: 'pointerdown', button: 0, clientX: 20, clientY: 20, preventDefault() {}, stopPropagation() {} });
    cowboyNode.dispatchEvent({ type: 'pointerup', button: 0, clientX: 20, clientY: 20 }); // 17. mini_crabs

    const state = stage.getBondState();
    assert.equal(Object.keys(state.codex).length, 17);
    assert.ok(dispatchedEvents.some((e) => e?.type === bond.EVENT_NAME));

    h.doc.hidden = true;
    h.emitDoc('visibilitychange');
    assert.equal(Object.keys(bond.readSnapshot(mockWin).codex).length, 17);
  } finally {
    h.cleanup();
  }

  // 18. toss_angry (3 pointer throws + dispose flush)
  const hThrow = createStageHarness({ mascot: 'crab', camp: 'claude', reducedMotion: false });
  try {
    const clawdNode = hThrow.findActorNode('clawd');
    for (let t = 0; t < 3; t++) {
      clawdNode.dispatchEvent({ type: 'pointerdown', button: 0, clientX: 20, clientY: 20, preventDefault() {}, stopPropagation() {} });
      clawdNode.dispatchEvent({ type: 'pointermove', button: 0, clientX: 60, clientY: -40, stopPropagation() {} });
      clawdNode.dispatchEvent({ type: 'pointerup', button: 0, clientX: 60, clientY: -40 });
      hThrow.flushRaf(150);
    }
    assert.ok(hThrow.stage.getBondState().codex.toss_angry?.n >= 1);
    hThrow.stage.dispose();
    assert.ok(bond.readSnapshot(hThrow.mockWin).codex.toss_angry?.n >= 1);
  } finally {
    hThrow.cleanup();
  }
});

test('pure minis mode increments codex.n without main species and stays 0fps idle', () => {
  const h = createStageHarness({ mascot: 'r:+m', reducedMotion: true });
  try {
    const cowboyNode = h.findMiniNode('cowboy');
    cowboyNode.dispatchEvent({ type: 'pointerdown', button: 0, clientX: 20, clientY: 20, preventDefault() {}, stopPropagation() {} });
    cowboyNode.dispatchEvent({ type: 'pointerup', button: 0, clientX: 20, clientY: 20 });
    const st = h.stage.getBondState();
    assert.equal(st.codex.mini_crabs.n, 1);
    assert.deepEqual(st.codex.mini_crabs.p, []);
    assert.equal(h.stage.getLayoutSnapshot().perf.timerIntervalMs, 0);
  } finally {
    h.cleanup();
  }
});

test('Ch9 settings & Ch10 mascot compilation, budgets, and teardown expressions include bond & codex modules', () => {
  const chSettings = cdp.findChannel('settings');
  const chMascot = cdp.findChannel('mascot');
  assert.ok(chSettings && chMascot);
  assert.ok(chSettings.files.includes('src/runtime/mascot-bond-core.js'));
  assert.ok(chSettings.files.includes('src/runtime/mascot-bond-i18n.js'));
  assert.ok(chSettings.files.includes('src/runtime/mascot-codex-ui.js'));
  assert.deepEqual([...chMascot.files], ['src/runtime/mascot-hop-transition.js', 'src/runtime/mascot-bond-core.js', 'dual-mascot-rig.js']);

  const ch9Expr = cdp.buildSettingsChannelExpression({ ...cdp.DEFAULT_CONFIG }, { noDiskCache: true });
  const ch10Expr = cdp.buildMascotChannelExpression({ ...cdp.DEFAULT_CONFIG, mascot: 'crab' }, { noDiskCache: true });
  assert.doesNotThrow(() => new vm.Script(ch9Expr));
  assert.doesNotThrow(() => new vm.Script(ch10Expr));
  assert.ok(ch9Expr.includes('__agPrismMascotBond'));
  assert.ok(ch10Expr.includes('__agPrismMascotBond'));
  assert.ok(Buffer.byteLength(ch9Expr, 'utf8') <= chSettings.budgetBytes);
  assert.ok(Buffer.byteLength(ch10Expr, 'utf8') <= chMascot.budgetBytes);

  assert.ok(cdp.SETTINGS_REMOVE_EXPRESSION.includes('__agPrismMascotCodexUi'));
  assert.ok(cdp.SETTINGS_REMOVE_EXPRESSION.includes('__agPrismMascotBondI18n'));
  assert.ok(cdp.MASCOT_REMOVE_EXPRESSION.includes('__agPrismMascotBond'));
  assert.ok(cdp.REMOVE_EXPRESSION.includes('__agPrismMascotBond'));
  assert.ok(cdp.REMOVE_EXPRESSION.includes('#ag-prism-mascot-codex-css'));

  const nativeEntries = new Set(collectNativePluginEntries().map((e) => e.name));
  const linuxEntries = new Set(collectLinuxPortableEntries().map((e) => e.name));
  for (const mod of ['mascot-bond-core.js', 'mascot-bond-i18n.js', 'mascot-codex-ui.js']) {
    assert.ok(nativeEntries.has(`native-plugin/src/runtime/${mod}`), `Missing ${mod} in native-plugin`);
    assert.ok(linuxEntries.has(`obsidian-prism-linux/native-plugin/src/runtime/${mod}`), `Missing ${mod} in linux archive`);
  }
});
