// Mascot Bond & Interaction Codex UI inside Casting Stage (0 innerHTML, 0 idle rAF)
(function (root, factory) {
  const api = factory(root);
  if (root && typeof root === 'object') root.__agPrismMascotCodexUi = api;
  if (typeof window !== 'undefined' && window && window !== root) window.__agPrismMascotCodexUi = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window, function (G) {
  'use strict';

  const STYLE_ID = 'ag-prism-mascot-codex-css';
  const STORAGE_KEY = 'ag-prism:mascot-bond-v1';
  const EVENT_NAME = 'ag-prism:mascot-bond-updated';

  const PET_META = Object.freeze([
    { kind: 'clawd', slot: 'c', hex: '#d97757', nameKey: 'mascotSpeciesCrab', fb: 'Claude Crab' },
    { kind: 'cat', slot: 'k', hex: '#947fd6', nameKey: 'mascotSpeciesCat', fb: 'Gemini Cat' },
    { kind: 'dragon', slot: 'd', hex: '#d7dfef', nameKey: 'mascotSpeciesDragon', fb: 'GPT Dragon' },
    { kind: 'whale', slot: 'w', hex: '#4e6fff', nameKey: 'mascotSpeciesWhale', fb: 'DeepSeek Whale' },
  ]);

  const FB_LEVELS = Object.freeze([
    { lv: 1, minXp: 0, titleKey: 'mascotBondLv1' },
    { lv: 2, minXp: 30, titleKey: 'mascotBondLv2' },
    { lv: 3, minXp: 90, titleKey: 'mascotBondLv3' },
    { lv: 4, minXp: 200, titleKey: 'mascotBondLv4' },
    { lv: 5, minXp: 360, titleKey: 'mascotBondLv5' },
  ]);

  const FB_CATALOG = Object.freeze([
    { id: 'poke', cat: 'direct', xp: 4 },
    { id: 'pet', cat: 'direct', xp: 6 },
    { id: 'feed_donut', cat: 'direct', xp: 12 },
    { id: 'feed_coffee', cat: 'direct', xp: 12 },
    { id: 'sleep_wake', cat: 'direct', xp: 5 },
    { id: 'tower_stack', cat: 'direct', xp: 10 },
    { id: 'toss_angry', cat: 'direct', xp: 3 },
    { id: 'chroma_cat', cat: 'direct', xp: 15, secret: true, species: ['cat'] },
    { id: 'typing_punct', cat: 'workflow', xp: 3 },
    { id: 'send_salute', cat: 'workflow', xp: 4 },
    { id: 'slash_theater', cat: 'workflow', xp: 8 },
    { id: 'camp_handoff', cat: 'workflow', xp: 4 },
    { id: 'code_copied', cat: 'workflow', xp: 5 },
    { id: 'ripple_gaze', cat: 'workflow', xp: 3 },
    { id: 'task_complete', cat: 'ecosystem', xp: 8 },
    { id: 'files_changed', cat: 'ecosystem', xp: 5 },
    { id: 'drag_social', cat: 'ecosystem', xp: 6 },
    { id: 'mini_crabs', cat: 'ecosystem', xp: 10 },
  ]);

  const CAT_DEFS = Object.freeze([
    { cat: 'direct', titleKey: 'mascotCodexCatDirect', fb: 'Direct Touch' },
    { cat: 'workflow', titleKey: 'mascotCodexCatWorkflow', fb: 'Typing & Commands' },
    { cat: 'ecosystem', titleKey: 'mascotCodexCatEcosystem', fb: 'Tasks & Collabs' },
  ]);

  const CODEX_CSS = [
    '.ag-cs-codex-toggle{display:inline-flex;align-items:center;gap:5px;padding:2px 9px;border-radius:999px;font-size:11px;font-weight:600;border:1px solid var(--ag-cs-border,rgba(148,163,184,.28));background:var(--ag-cs-surface-2,rgba(148,163,184,.1));color:inherit;cursor:pointer;font-variant-numeric:tabular-nums;transition:border-color 140ms ease,background 140ms ease;}',
    '.ag-cs-codex-toggle[data-active="1"]{border-color:rgba(148,127,214,.65);background:rgba(148,127,214,.18);}',
    '.ag-cs-bond-lv-pill{padding:0 6px;border-radius:999px;font-size:9.5px;font-weight:700;line-height:1.45;border:1px solid var(--ag-cs-border,rgba(148,163,184,.24));background:rgba(148,163,184,.08);font-variant-numeric:tabular-nums;opacity:.9;}',
    '.ag-cs-codex-view{display:none;flex-direction:column;gap:10px;}',
    '.ag-cs-codex-toolbar{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;}',
    '.ag-cs-codex-filter-btn{padding:2px 9px;border-radius:999px;font-size:11px;font-weight:600;border:1px solid var(--ag-cs-border,rgba(148,163,184,.24));background:transparent;color:inherit;cursor:pointer;}',
    '.ag-cs-codex-filter-btn[aria-pressed="true"]{border-color:var(--ag-cs-accent,#60a5fa);background:rgba(96,165,250,.16);}',
    '.ag-cs-codex-pets{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;}',
    '@media (max-width:600px){.ag-cs-codex-pets{grid-template-columns:repeat(2,minmax(0,1fr));}}',
    '.ag-cs-codex-pet{display:flex;flex-direction:column;gap:4px;padding:7px 8px;border-radius:9px;border:1px solid var(--ag-cs-border,rgba(148,163,184,.24));background:var(--ag-cs-surface-2,rgba(148,163,184,.06));color:inherit;cursor:pointer;text-align:left;min-width:0;}',
    '.ag-cs-codex-pet[data-selected="1"]{border-color:var(--ag-cs-accent,#60a5fa);background:rgba(96,165,250,.14);}',
    '.ag-cs-codex-bar{height:4px;width:100%;border-radius:999px;background:rgba(148,163,184,.2);overflow:hidden;}',
    '.ag-cs-codex-bar-fill{height:100%;border-radius:999px;transition:width 180ms ease;}',
    '.ag-cs-codex-cat{display:flex;flex-direction:column;gap:6px;}',
    '.ag-cs-codex-cat-hdr{display:flex;align-items:center;justify-content:space-between;font-size:11.5px;font-weight:700;opacity:.88;}',
    '.ag-cs-codex-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;}',
    '@media (max-width:560px){.ag-cs-codex-grid{grid-template-columns:1fr;}}',
    '.ag-cs-codex-entry{display:flex;flex-direction:column;gap:4px;padding:7px 9px;border-radius:9px;border:1px solid var(--ag-cs-border,rgba(148,163,184,.2));background:var(--ag-cs-surface-2,rgba(148,163,184,.05));min-width:0;}',
    '.ag-cs-codex-entry[data-discovered="0"]{opacity:.7;}',
    '.ag-cs-codex-entry[data-discovered="1"]{border-color:rgba(16,185,129,.42);}',
  ].join('\n');

  const resolveBondMod = (win) =>
    G.__agPrismMascotBond ||
    win?.__agPrismMascotBond ||
    G.__agDualMascotRig?.bond ||
    win?.__agDualMascotRig?.bond ||
    null;

  const resolveI18nMod = (win) => G.__agPrismMascotBondI18n || win?.__agPrismMascotBondI18n || null;

  const fbResolveLevel = (xpRaw) => {
    const xp = Math.max(0, Math.floor(Number(xpRaw) || 0));
    let cur = FB_LEVELS[0];
    let next = FB_LEVELS[1] || null;
    for (let i = 0; i < FB_LEVELS.length; i++) {
      if (xp >= FB_LEVELS[i].minXp) {
        cur = FB_LEVELS[i];
        next = FB_LEVELS[i + 1] || null;
      }
    }
    const nextMinXp = next ? next.minXp : null;
    const span = nextMinXp ? nextMinXp - cur.minXp : 1;
    const progress = nextMinXp ? Math.max(0, Math.min(1, (xp - cur.minXp) / span)) : 1;
    return { lv: cur.lv, titleKey: cur.titleKey, minXp: cur.minXp, nextMinXp, xp, progress };
  };

  const fbReadSnapshot = (win) => {
    const pets = { clawd: { xp: 0 }, cat: { xp: 0 }, dragon: { xp: 0 }, whale: { xp: 0 } };
    const codex = {};
    try {
      const ls = win?.localStorage || (typeof localStorage !== 'undefined' ? localStorage : null);
      const raw = ls?.getItem?.(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          if (parsed.pets && typeof parsed.pets === 'object') {
            for (const m of PET_META) {
              const v = Number(parsed.pets[m.kind]?.xp);
              if (Number.isFinite(v) && v > 0) pets[m.kind].xp = Math.floor(v);
            }
          }
          if (parsed.codex && typeof parsed.codex === 'object') {
            for (const e of FB_CATALOG) {
              const rec = parsed.codex[e.id];
              if (rec && typeof rec === 'object') {
                const n = Number(rec.n);
                const p = Array.isArray(rec.p) ? rec.p.filter((x) => PET_META.some((m) => m.kind === x)) : [];
                codex[e.id] = { n: Number.isFinite(n) && n > 0 ? Math.floor(n) : 0, p };
              }
            }
          }
        }
      }
    } catch {}
    return { v: 1, pets, codex };
  };

  const ensureStyle = (doc) => {
    if (!doc || !doc.head) return;
    const existing = typeof doc.getElementById === 'function' ? doc.getElementById(STYLE_ID) : null;
    if (existing) return;
    const st = doc.createElement('style');
    st.id = STYLE_ID;
    st.textContent = CODEX_CSS;
    doc.head.appendChild(st);
  };

  const dispose = (doc) => {
    try {
      const targetDoc = doc || (typeof document !== 'undefined' ? document : null);
      const st = targetDoc && typeof targetDoc.getElementById === 'function' ? targetDoc.getElementById(STYLE_ID) : null;
      st?.remove?.();
    } catch {}
  };

  const sa = (el, k, v = '') => el?.setAttribute?.(k, String(v));
  const ra = (el, k) => el?.removeAttribute?.(k);

  const attachToStage = ({ doc, win, view, hdrRight, api, getLang, uiText }) => {
    if (!doc || !view || !hdrRight) return null;
    ensureStyle(doc);

    const mk = (tag, cls, txt) => {
      const el = doc.createElement(tag);
      if (cls) el.className = cls;
      if (txt !== undefined) el.textContent = String(txt);
      return el;
    };
    const ap = (p, ...cs) => {
      for (const c of cs) if (c) p.appendChild(c);
      return p;
    };

    const q = (sel) => (typeof view.querySelector === 'function' ? view.querySelector(sel) : null);
    const qa = (sel) => (typeof view.querySelectorAll === 'function' ? view.querySelectorAll(sel) : []);

    const stageFrame = q('[data-ag-stage-frame="1"]');
    const dockGrid = q('[data-ag-stage-dock="1"]');
    const presetRow = q('[data-ag-stage-presets="1"]');
    const hintEl = q('[data-ag-stage-hint="1"]');

    const savedDisplays = new Map();
    for (const el of [stageFrame, dockGrid, presetRow]) {
      if (el?.style) savedDisplays.set(el, el.style.display || '');
    }

    const tr = (key, fb) => {
      const l = typeof getLang === 'function' ? getLang() : 'en';
      const mod = resolveI18nMod(win);
      if (mod && typeof mod.t === 'function') {
        const v = mod.t(l, key);
        if (v && v !== key) return v;
      }
      if (typeof uiText === 'function') {
        const u = uiText(l);
        if (u && typeof u[key] === 'string' && u[key]) return u[key];
      }
      return fb || String(key);
    };

    // 1. Header toggle pill inside hdrRight
    const toggleBtn = mk('button', 'ag-cs-codex-toggle');
    toggleBtn.type = 'button';
    sa(toggleBtn, 'data-ag-stage-codex-toggle', '1');
    sa(toggleBtn, 'aria-pressed', 'false');
    sa(toggleBtn, 'data-active', '0');
    hdrRight.insertBefore ? hdrRight.insertBefore(toggleBtn, hdrRight.firstChild || null) : ap(hdrRight, toggleBtn);

    // 2. Per-pet Lv.X badges on the 4 main species dock buttons (never minis)
    const lvBadges = {};
    for (const meta of PET_META) {
      const btn = q(`button[data-ag-stage-slot="${meta.slot}"]`) || [...qa('button[data-ag-stage-slot]')].find((b) => b.getAttribute?.('data-ag-stage-slot') === meta.slot);
      if (!btn) continue;
      const badge = mk('span', 'ag-cs-bond-lv-pill', 'Lv.1');
      sa(badge, 'data-ag-mascot-bond-lv', meta.kind);
      sa(badge, 'data-lv', '1');
      ap(btn, badge);
      lvBadges[meta.kind] = badge;
    }

    // 3. Codex view container inside view (hidden by default)
    const codexView = mk('div', 'ag-cs-codex-view');
    sa(codexView, 'data-ag-mascot-codex-view', '1');
    sa(codexView, 'hidden', '');
    codexView.hidden = true;
    if (codexView.style) codexView.style.display = 'none';

    const toolbar = mk('div', 'ag-cs-codex-toolbar');
    const allFilterBtn = mk('button', 'ag-cs-codex-filter-btn');
    allFilterBtn.type = 'button';
    sa(allFilterBtn, 'data-ag-codex-filter', 'all');
    const sumCountPill = mk('span', 'ag-cs-codex-toggle');
    sa(sumCountPill, 'data-ag-codex-summary-count', '1');
    ap(toolbar, allFilterBtn, sumCountPill);

    const petsRow = mk('div', 'ag-cs-codex-pets');
    const petCardRefs = {};
    for (const meta of PET_META) {
      const card = mk('button', 'ag-cs-codex-pet');
      card.type = 'button';
      sa(card, 'data-ag-codex-pet', meta.kind);
      sa(card, 'aria-pressed', 'false');
      sa(card, 'data-selected', '0');

      const top = mk('div');
      if (top.style) Object.assign(top.style, { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px', width: '100%' });
      const left = mk('div');
      if (left.style) Object.assign(left.style, { display: 'flex', alignItems: 'center', gap: '5px', minWidth: '0' });
      const dot = mk('span');
      sa(dot, 'aria-hidden', 'true');
      if (dot.style) Object.assign(dot.style, { width: '7px', height: '7px', borderRadius: '2px', background: meta.hex, flexShrink: '0' });
      const nm = mk('span');
      if (nm.style) Object.assign(nm.style, { fontSize: '11px', fontWeight: '700', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' });
      ap(left, dot, nm);

      const lvEl = mk('span');
      sa(lvEl, 'data-ag-codex-pet-lv', meta.kind);
      if (lvEl.style) Object.assign(lvEl.style, { fontSize: '10px', fontWeight: '700', whiteSpace: 'nowrap', opacity: '.9' });
      ap(top, left, lvEl);

      const tierEl = mk('div');
      if (tierEl.style) Object.assign(tierEl.style, { display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '10px', opacity: '.78' });
      const tierName = mk('span');
      const xpText = mk('span');
      if (xpText.style) xpText.style.fontVariantNumeric = 'tabular-nums';
      ap(tierEl, tierName, xpText);

      const bar = mk('div', 'ag-cs-codex-bar');
      const barFill = mk('div', 'ag-cs-codex-bar-fill');
      if (barFill.style) {
        barFill.style.background = meta.hex;
        barFill.style.width = '0%';
      }
      ap(bar, barFill);

      ap(card, top, tierEl, bar);
      ap(petsRow, card);
      petCardRefs[meta.kind] = { card, nm, lvEl, tierName, xpText, barFill };
    }

    const catsWrap = mk('div');
    if (catsWrap.style) Object.assign(catsWrap.style, { display: 'flex', flexDirection: 'column', gap: '8px' });
    const catRefs = {};
    for (const cd of CAT_DEFS) {
      const secEl = mk('div', 'ag-cs-codex-cat');
      sa(secEl, 'data-ag-codex-cat', cd.cat);
      const secHdr = mk('div', 'ag-cs-codex-cat-hdr');
      const secTitle = mk('span');
      const secProg = mk('span');
      if (secProg.style) secProg.style.fontVariantNumeric = 'tabular-nums';
      ap(secHdr, secTitle, secProg);
      const grid = mk('div', 'ag-cs-codex-grid');
      ap(secEl, secHdr, grid);
      ap(catsWrap, secEl);
      catRefs[cd.cat] = { secEl, secTitle, secProg, grid };
    }

    ap(codexView, toolbar, petsRow, catsWrap);
    ap(view, codexView);

    let mode = 'stage';
    let selectedPet = null;
    let listening = false;
    let disposed = false;

    const getCatalogAndData = () => {
      const bondMod = resolveBondMod(win);
      const catalog = Array.isArray(bondMod?.CODEX_CATALOG) && bondMod.CODEX_CATALOG.length ? bondMod.CODEX_CATALOG : FB_CATALOG;
      const rawSnap = typeof bondMod?.readSnapshot === 'function' ? bondMod.readSnapshot(win) : fbReadSnapshot(win);
      const resolveLv = typeof bondMod?.resolveBondLevel === 'function' ? bondMod.resolveBondLevel : fbResolveLevel;
      const pets = rawSnap?.pets || {};
      const codex = rawSnap?.codex || {};
      return { catalog, resolveLv, pets, codex };
    };

    const syncCodex = () => {
      if (disposed) return;
      const { catalog, resolveLv, pets, codex } = getCatalogAndData();

      let globalDiscovered = 0;
      for (const e of catalog) {
        const rec = codex[e.id];
        if (rec && ((Array.isArray(rec.p) && rec.p.length > 0) || (Number(rec.n) || 0) > 0)) globalDiscovered += 1;
      }

      // Update toggle pill
      sa(toggleBtn, 'data-mode', mode);
      sa(toggleBtn, 'data-active', mode === 'codex' ? '1' : '0');
      sa(toggleBtn, 'aria-pressed', mode === 'codex' ? 'true' : 'false');
      toggleBtn.textContent =
        mode === 'codex'
          ? `← ${tr('mascotCodexBack', 'Back to Stage')}`
          : `${tr('mascotCodexBtn', 'Bond Codex')} ${globalDiscovered}/${catalog.length}`;

      // Update 4 dock Lv.X pills
      for (const meta of PET_META) {
        const badge = lvBadges[meta.kind];
        if (!badge) continue;
        const info = resolveLv(pets[meta.kind]?.xp || 0);
        const lv = info.lv ?? info.level ?? 1;
        badge.textContent = `Lv.${lv}`;
        sa(badge, 'data-lv', lv);
      }

      sa(view, 'data-ag-stage-mode', mode);
      if (mode !== 'codex') return;

      if (hintEl) hintEl.textContent = tr('mascotCodexHint', 'Interact with mascots on the composer to earn bond XP.');
      sa(codexView, 'data-ag-codex-filter-pet', selectedPet || 'all');
      allFilterBtn.textContent = tr('mascotCodexAllPets', 'All Pets');
      sa(allFilterBtn, 'aria-pressed', selectedPet === null ? 'true' : 'false');

      // Update 4 pet bond cards
      for (const meta of PET_META) {
        const ref = petCardRefs[meta.kind];
        if (!ref) continue;
        const info = resolveLv(pets[meta.kind]?.xp || 0);
        const lv = info.lv ?? info.level ?? 1;
        const titleKey = info.titleKey || info.key || `mascotBondLv${lv}`;
        const nextMin = info.nextMinXp ?? info.nextXp ?? null;
        const xp = info.xp ?? Number(pets[meta.kind]?.xp || 0);
        const sel = selectedPet === meta.kind;
        sa(ref.card, 'aria-pressed', sel ? 'true' : 'false');
        sa(ref.card, 'data-selected', sel ? '1' : '0');
        ref.nm.textContent = tr(meta.nameKey, meta.fb);
        ref.lvEl.textContent = `Lv.${lv}`;
        ref.tierName.textContent = tr(titleKey, `Lv.${lv}`);
        ref.xpText.textContent = nextMin ? `${xp}/${nextMin}` : `${xp} · ${tr('mascotCodexMax', 'MAX')}`;
        if (ref.barFill.style) ref.barFill.style.width = `${Math.round((info.progress || 0) * 100)}%`;
      }

      // Render categorized entry cards
      let visibleTotal = 0;
      let visibleDiscovered = 0;
      for (const cd of CAT_DEFS) {
        const cRef = catRefs[cd.cat];
        if (!cRef) continue;
        cRef.secTitle.textContent = tr(cd.titleKey, cd.fb);
        while (cRef.grid.firstChild) cRef.grid.removeChild(cRef.grid.firstChild);

        const items = catalog.filter(
          (e) => e.cat === cd.cat && (!selectedPet || !Array.isArray(e.species) || e.species.includes(selectedPet))
        );
        let catDone = 0;
        for (const e of items) {
          const rec = codex[e.id] || { n: 0, p: [] };
          const pList = Array.isArray(rec.p) ? rec.p : [];
          const nCount = Number(rec.n) || 0;
          const discovered = selectedPet ? pList.includes(selectedPet) : pList.length > 0 || nCount > 0;
          if (discovered) catDone += 1;
          visibleTotal += 1;
          if (discovered) visibleDiscovered += 1;

          const card = mk('div', 'ag-cs-codex-entry');
          sa(card, 'data-ag-codex-entry', e.id);
          sa(card, 'data-discovered', discovered ? '1' : '0');
          if (e.secret) sa(card, 'data-secret', '1');

          const top = mk('div');
          if (top.style) Object.assign(top.style, { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' });
          const left = mk('div');
          if (left.style) Object.assign(left.style, { display: 'flex', alignItems: 'center', gap: '5px', minWidth: '0' });
          const mark = mk('span', '', discovered ? '✓' : e.secret ? '?' : '•');
          if (mark.style) Object.assign(mark.style, { fontSize: '11px', fontWeight: '700', color: discovered ? '#10b981' : 'inherit', opacity: discovered ? '1' : '.55' });
          const titleKey = e.titleKey || `mc_${e.id}_t`;
          const hintKey = e.hintKey || `mc_${e.id}_h`;
          const isMaskedSecret = Boolean(e.secret && !discovered);
          const titleTxt = isMaskedSecret ? `??? · ${tr('mascotCodexSecret', 'Secret')}` : tr(titleKey, e.id);
          const titleSpan = mk('span', '', titleTxt);
          if (titleSpan.style) Object.assign(titleSpan.style, { fontSize: '11.5px', fontWeight: '700', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' });
          ap(left, mark, titleSpan);

          const xpVal = e.xp ?? e.firstXp ?? 0;
          const pillTxt = discovered ? (nCount > 0 ? `×${nCount}` : '✓') : `+${xpVal} XP`;
          const pill = mk('span', '', pillTxt);
          if (pill.style) Object.assign(pill.style, { fontSize: '10px', fontWeight: '600', padding: '1px 6px', borderRadius: '999px', border: '1px solid var(--ag-cs-border,rgba(148,163,184,.24))', fontVariantNumeric: 'tabular-nums', flexShrink: '0' });
          ap(top, left, pill);

          const descTxt = isMaskedSecret ? tr('mc_chroma_cat_clue', 'A certain purple cat hides a secret…') : tr(hintKey, '');
          const desc = mk('div', '', descTxt);
          if (desc.style) Object.assign(desc.style, { fontSize: '10.5px', lineHeight: '1.35', opacity: '.78' });

          const spRow = mk('div');
          if (spRow.style) Object.assign(spRow.style, { display: 'flex', alignItems: 'center', gap: '4px', marginTop: '1px' });
          const allowed = Array.isArray(e.species) && e.species.length ? e.species : PET_META.map((m) => m.kind);
          for (const sp of allowed) {
            const meta = PET_META.find((m) => m.kind === sp);
            if (!meta) continue;
            const hasSp = pList.includes(sp);
            const spDot = mk('span');
            sa(spDot, 'data-ag-codex-entry-sp', sp);
            sa(spDot, 'data-unlocked', hasSp ? '1' : '0');
            if (spDot.style) {
              Object.assign(spDot.style, {
                width: '6px',
                height: '6px',
                borderRadius: '2px',
                background: meta.hex,
                opacity: hasSp ? '1' : '0.22',
              });
            }
            ap(spRow, spDot);
          }

          ap(card, top, desc, spRow);
          ap(cRef.grid, card);
        }

        cRef.secEl.hidden = items.length === 0;
        if (cRef.secEl.style) cRef.secEl.style.display = items.length ? 'flex' : 'none';
        cRef.secProg.textContent = `${catDone}/${items.length}`;
      }
      sumCountPill.textContent = `${visibleDiscovered} / ${visibleTotal}`;
    };

    const setMode = (nextMode, fromClose = false) => {
      if (disposed) return;
      const target = nextMode === 'codex' ? 'codex' : 'stage';
      if (mode === target && !fromClose) return;
      mode = target;
      const isCodex = mode === 'codex';
      for (const el of [stageFrame, dockGrid, presetRow]) {
        if (!el) continue;
        el.hidden = isCodex;
        if (isCodex) sa(el, 'hidden', '');
        else ra(el, 'hidden');
        if (el.style) el.style.display = isCodex ? 'none' : savedDisplays.get(el) || '';
      }
      codexView.hidden = !isCodex;
      if (!isCodex) sa(codexView, 'hidden', '');
      else ra(codexView, 'hidden');
      if (codexView.style) codexView.style.display = isCodex ? 'flex' : 'none';

      if (!fromClose) {
        api?.setPaused?.(isCodex);
        if (!isCodex) api?.sync?.();
      }
      syncCodex();
    };

    const onBondUpdated = () => {
      syncCodex();
    };

    const onToggleClick = (ev) => {
      ev?.stopPropagation?.();
      setMode(mode === 'codex' ? 'stage' : 'codex');
    };

    const onAllFilterClick = (ev) => {
      ev?.stopPropagation?.();
      selectedPet = null;
      syncCodex();
    };

    const onPetClickFns = new Map();
    for (const meta of PET_META) {
      const ref = petCardRefs[meta.kind];
      if (!ref) continue;
      const fn = (ev) => {
        ev?.stopPropagation?.();
        selectedPet = selectedPet === meta.kind ? null : meta.kind;
        syncCodex();
      };
      onPetClickFns.set(ref.card, fn);
      ref.card.addEventListener('click', fn);
    }

    toggleBtn.addEventListener('click', onToggleClick);
    allFilterBtn.addEventListener('click', onAllFilterClick);

    const onOpen = () => {
      if (disposed) return;
      if (!listening && win?.addEventListener) {
        win.addEventListener(EVENT_NAME, onBondUpdated);
        listening = true;
      }
      setMode('stage', true);
      syncCodex();
    };

    const onClose = () => {
      if (listening && win?.removeEventListener) {
        win.removeEventListener(EVENT_NAME, onBondUpdated);
        listening = false;
      }
      selectedPet = null;
      setMode('stage', true);
    };

    const disposeCtrl = () => {
      if (disposed) return;
      onClose();
      disposed = true;
      toggleBtn.removeEventListener?.('click', onToggleClick);
      allFilterBtn.removeEventListener?.('click', onAllFilterClick);
      for (const [card, fn] of onPetClickFns) card.removeEventListener?.('click', fn);
      toggleBtn.remove?.();
      codexView.remove?.();
      for (const b of Object.values(lvBadges)) b?.remove?.();
      dispose(doc);
    };

    syncCodex();
    return {
      sync: syncCodex,
      onOpen,
      onClose,
      dispose: disposeCtrl,
      getMode: () => mode,
    };
  };

  return {
    STYLE_ID,
    STORAGE_KEY,
    EVENT_NAME,
    PET_META,
    attachToStage,
    dispose,
  };
});
