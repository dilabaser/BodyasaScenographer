/* sensory.js — spatial, sensory and choreographic conditions (extends app.js; loaded after it).
   - ONE shared vocabulary (config/choreography_vocabulary.json v2): Movement Invitations (+ Body Interaction, same ids),
     Movement Qualities, element categories with subtypes, footprints, feasibility and contextual suggestions
   - 8 PERMANENT stimulus sources at fixed positions (4 lights NW NE SW SE · 4 sounds N E S W); each has an independent
     ON/OFF state. Configuring a source never activates it; inactive sources have NO influence anywhere.
   - abstract 2D plan footprints per element subtype + adjustable choreographic influence area
   - choreography segment selection (used by the Choreographic Explorer; behaviour.js)
   Honesty: colour/sound associations are project-defined artistic parameters; segment labels are model-inferred proxies
   (movement, quality) or interpretive (emotion, sound), see data/derived/choreography/manifest.json. */
'use strict';
const CH = {vocab: null, index: null, segs: [], next: {}, pose: {}, frames: {}, audio: {}, fragTab: 'spatial', openFrag: null, assoc: null};
const TYPEC = {wall: '#d9774a', screen: '#e0956a', curved: '#e8b04a', curtain: '#a48cf0', membrane: '#b9a2ff', chair: '#7fd1c7', bench: '#62c0b4', stool: '#9be3d9',
  table: '#4fb3a6', stair: '#f2c53d', ramp: '#d9c25a', stepped: '#e6d27a', platform: '#c9b27a', floor: '#a8a08a', sculptural: '#9ad06a', column: '#c3e07a', suspended: '#6fa8ff', other: '#bbbbbb'};
const DIMS = {wall: [3, 0.2], screen: [2.5, 0.12], curved: [3.5, 0.2], curtain: [3, 0.3], membrane: [2.5, 0.15], chair: [0.5, 0.5], bench: [1.6, 0.45], stool: [0.45, 0.45],
  table: [1.6, 0.8], stair: [1.2, 2.4], ramp: [1.2, 3.2], stepped: [2.4, 2.4], platform: [2.5, 2], floor: [2.5, 2], sculptural: [1.6, 1.2], column: [0.6, 0.6], suspended: [2.5, 2], other: [1.5, 1]};
const SRCPOS = {N: [W / 2, 0.35], S: [W / 2, H - 0.35], W: [0.35, H / 2], E: [W - 0.35, H / 2], NW: [0.35, 0.35], NE: [W - 0.35, 0.35], SW: [0.35, H - 0.35], SE: [W - 0.35, H - 0.35]};
const AFF_OF = {obstacle: 'obstructs', permeable: 'pass_through', furniture: 'invites_pausing', vertical: 'invites_pausing', platform: 'invites_pausing', sculptural: 'invites_circling', overhead: 'pass_beneath'};
let _subs = null;
function SUBS() {
  if (_subs || !CH.vocab) return _subs || {};
  _subs = {}; for (const [ck, c] of Object.entries(CH.vocab.element_types)) for (const [sk, s] of Object.entries(c.subtypes)) _subs[sk] = {...s, id: sk, cat: ck, catLabel: c.label, cls: c.class};
  return _subs;
}
const SUB = id => SUBS()[id] || SUBS().sculptural || {footprint: 'sculptural', label: 'Sculptural', suggest: [], feasible: [], cls: 'sculptural', influence: 1.6};   // no Other / Custom type
const colOf = type => TYPEC[SUB(type).footprint] || '#ccc';
const termLabel = k => CH.vocab?.movements[k]?.label || CH.vocab?.qualities[k]?.label || k;
const feasibleSet = sub => new Set([...(CH.vocab?.general_feasible || []), ...(SUB(sub).feasible || []), ...(SUB(sub).suggest || [])]);

async function initSensory() {
  try { CH.vocab = await api('/api/vocab'); } catch (e) { status('Vocabulary missing: ' + e.message); return; }
  _subs = null;
  if (!S.sensory) S.sensory = {lights: CH.vocab.sources.lights.map(l => ({id: l.id, label: l.label, pos: l.pos, colour: l.default, active: false})),
    sounds: CH.vocab.sources.sounds.map(s => ({id: s.id, label: s.label, pos: s.pos, category: s.default, active: false})),
    note: 'positions are fixed; colours, categories and ON/OFF are designer choices; configuring never activates'};
  [...S.sensory.lights, ...S.sensory.sounds].forEach(s => { if (s.active === undefined) s.active = false; });
  await loadChoreoIndex();
  try { CH.map = await api('/api/choreo/map'); } catch (e) { CH.map = null; status('Dataset map unavailable: ' + e.message); }
  // influence matrix of GENERATE (config/architecture_influences.json); no file → no influence field (never invented values)
  try { CH.arch = await api('/api/arch/influences?v=' + Date.now()); } catch (e) { CH.arch = null; status('Architecture influence matrix unavailable: ' + e.message); }
}
async function loadChoreoIndex() {
  try { CH.index = await api('/api/choreo/index'); } catch (e) { CH.index = {available: false, reason: e.message}; }
  CH.segs = CH.index.available ? CH.index.segments : [];
  if (!CH.assoc && CH.index.available) CH.assoc = new Set(Object.keys(CH.index.videos));
  CH.next = {}; const byV = {}; CH.segs.forEach(s => (byV[s.video_id] = byV[s.video_id] || []).push(s));
  Object.values(byV).forEach(a => a.sort((p, q) => p.start_frame - q.start_frame).forEach((s, i) => { if (a[i + 1]) CH.next[s.segment_id] = a[i + 1].segment_id; }));
  return CH.index;
}
const choreoSummary = () => CH.index?.available ? `${Object.keys(CH.index.videos).length} sources · ${CH.segs.length} segments` : (CH.index?.reason || 'loading…');

// ------------------------------------------------------------------ source activation (config in 02/03; temporary override in 05)
// a source is active only if its kind's master switch (05 Lighting / Sound) is ON — settings stay, but are inert when OFF
const isActive = s => (S.master?.[s.colour ? 'light' : 'sound'] ?? true) && !!s.active;   // the ONE sensory configuration of 02 EXTRACT
const activeSources = () => S.sensory ? [...S.sensory.lights, ...S.sensory.sounds].filter(isActive) : [];

// ------------------------------------------------------------------ element type (EXTRACT): CLIP suggestion, else geometric rule
function ringTurning(g) {
  const r = (g.outers || []).slice().sort((a, b) => b.length - a.length)[0]; if (!r || r.length < 5) return {smooth: 0, sharp: 0};
  let smooth = 0, sharp = 0;
  for (let i = 0; i < r.length; i++) { const a = r[(i + r.length - 1) % r.length], b = r[i], c = r[(i + 1) % r.length];
    const t = Math.abs(angDiff(Math.atan2(c[1] - b[1], c[0] - b[0]), Math.atan2(b[1] - a[1], b[0] - a[0]))) * 180 / Math.PI;
    if (t > 8 && t < 45) smooth++; else if (t >= 60) sharp++; }
  return {smooth: smooth / r.length, sharp: sharp / r.length};
}
function geometricType(f) {
  const m = f.measured_features || {}, g = f.geometry || {}, tr = ringTurning(g), sz = f.image_size;
  const bottom = sz && m.bbox ? (m.bbox[1] + m.bbox[3]) / sz[1] : 1;
  if (sz && bottom < 0.62) return ['suspended', `mask ends at ${(bottom * 100).toFixed(0)} % of image height`];
  if (m.porosity > 0.12) return ['flexible_membrane', `open mask (porosity ${m.porosity})`];
  if (m.aspect_w_h < 0.55) return ['column', `tall narrow silhouette (w/h ${m.aspect_w_h})`];
  if (m.aspect_w_h > 2.2) return m.vertical_structure > 0.55 ? ['wall', `wide, vertical edges (${m.vertical_structure})`] : ['platform', `wide, horizontal edges (${m.vertical_structure})`];
  if (tr.smooth > 0.45 && m.solidity < 0.93) return ['curved_surface', `${(tr.smooth * 100).toFixed(0)} % smooth contour`];
  if (m.solidity < 0.75) return ['sculptural', `irregular contour (solidity ${m.solidity})`];
  return ['sculptural', 'no specific geometric rule matched → Structural / Sculptural (default rule; Other / Custom was removed)'];
}
function inferType(f) {
  const top = f.type_suggestion?.ranking?.[0];
  if (top && top.p >= 0.3 && SUBS()[top.subtype]) return [top.subtype, `CLIP zero-shot: ${SUB(top.subtype).label} p ${top.p} (model-inferred)`];
  const [t, why] = geometricType(f); return [t, 'geometric rule: ' + why + (top ? ` (CLIP top ${top.subtype} p ${top.p} < 0.3)` : '')];
}
function migrateMoves(list) {
  const mv = new Set(), q = new Set(), A = CH.vocab.aliases;
  for (const k0 of list || []) { const k = A[k0] || k0; if (k.startsWith('q:')) q.add(k.slice(2)); else if (CH.vocab.movements[k]) mv.add(k); else if (CH.vocab.qualities[k]) q.add(k); }
  return {mv: [...mv], q: [...q]};
}
function initFragmentSensory(f) {
  if (!CH.vocab) return;
  if (f.element_type && CH.vocab.legacy_types[f.element_type]) { f.element_type = CH.vocab.legacy_types[f.element_type]; f.element_type_set_by = (f.element_type_set_by || '') + ' (migrated to v2)'; }
  if (!f.element_type || !SUBS()[f.element_type]) { const [t, why] = inferType(f); f.element_type = t; f.element_type_rule = why; f.element_type_set_by = 'suggestion (unchanged)'; }
  if (f.movements && (f.vocab_version || 1) < 2) { const m = migrateMoves(f.movements); f.movements = m.mv; f.qualities = [...new Set([...(f.qualities || []), ...m.q])]; }
  f.vocab_version = 2;
  if (!f.movements) { f.movements = [...SUB(f.element_type).suggest]; f.movements_set_by = 'suggestion (unchanged)'; }
  f.qualities = f.qualities || [];
  const sub = SUB(f.element_type); f.category = sub.cat;
  f.affordance = AFF_OF[sub.cls] || 'obstructs'; f.affordance_set_by = 'derived from element type';
}
function setFragType(f, sub) {
  f.element_type = sub; f.category = SUB(sub).cat; f.element_type_set_by = 'designer';
  if ((f.movements_set_by || '').startsWith('suggestion')) f.movements = [...SUB(sub).suggest];   // never overrides designer choices
  const fs = feasibleSet(sub); f.movements = f.movements.filter(k => fs.has(k));      // infeasible (e.g. Pass Under off a ceiling) never stays selected
  f.affordance = AFF_OF[SUB(sub).cls] || 'obstructs';
  const e = S.elements.find(e => e.frag === f.fragment_id); if (e) { e.type = e.typeFrom = sub; elementDefaults(e, f, true); }
}
function suggestionsFor(f) {                       // contextual: subtype + mask geometry; never applied automatically
  const sub = SUB(f.element_type), m = f.measured_features || {}, on = new Set(f.movements), fs = feasibleSet(f.element_type), out = [...sub.suggest];
  if (m.porosity > 0.12 && fs.has('pass_through')) out.push('pass_through');
  if ((sub.cls === 'overhead' || sub.clear_h) && fs.has('move_under')) out.push(fs.has('pass_under') ? 'pass_under' : 'move_under');
  if (ringTurning(f.geometry || {}).smooth > 0.4 && fs.has('circle_around')) out.push('circle_around');
  return [...new Set(out)].filter(k => !on.has(k) && fs.has(k));
}

// ------------------------------------------------------------------ fragment cards (EXTRACT right panel)
function fragCardHTML(f) {
  const open = CH.openFrag === f.fragment_id, sub = SUB(f.element_type), col = colOf(f.element_type), mv = f.movements || [], q = f.qualities || [];
  const head = `<div class="fh" data-open><img src="${f.url}"><div class="fm"><b>${f.fragment_id}</b> <span style="color:${col}">${sub.label}</span> <span class="small">${sub.catLabel}</span><br>
    <span class="small">${[...mv, ...q].slice(0, 4).map(termLabel).join(' · ') || '—'}${mv.length + q.length > 4 ? ` +${mv.length + q.length - 4}` : ''}</span></div><button class="x" data-del title="remove fragment">×</button></div>`;
  if (!open) return head;
  const fs = feasibleSet(f.element_type), on = new Set(mv), qon = new Set(q), sug = suggestionsFor(f), M = CH.vocab.movements, body = new Set(CH.vocab.body_interaction);
  const chip = (k, lab, isOn, attr) => `<span class="chip ${isOn ? 'on' : ''} ${attr === 'mv' && !fs.has(k) ? 'off' : ''}" data-${attr}="${k}" ${attr === 'mv' && !fs.has(k) ? 'title="not feasible for this element type"' : ''}>${lab}</span>`;
  const grp = g => Object.entries(M).filter(([k, t]) => t.group === g && !body.has(k) && (!t.only_for || t.only_for.includes(f.element_type)));
  const cats = CH.vocab.element_types;
  return head + `<div class="fb">
    <div class="row"><select data-cat>${Object.entries(cats).map(([k, c]) => `<option value="${k}" ${k === sub.cat ? 'selected' : ''}>${c.label}</option>`).join('')}</select>
      <select data-sub>${Object.entries(cats[sub.cat].subtypes).map(([k, s]) => `<option value="${k}" ${k === f.element_type ? 'selected' : ''}>${s.label}</option>`).join('')}</select></div>
    <div class="small dim">${esc(f.element_type_rule || '')}${f.element_type_set_by === 'designer' ? ' · set by designer' : ''}</div>
    ${sug.length ? `<div class="sg"><span class="small">Suggested</span> ${sug.map(k => `<span class="chip sugg" data-sg="${k}">+ ${termLabel(k)}</span>`).join('')} <button class="mini" data-sgall>+ all</button></div>` : ''}
    <details ${mv.some(k => !body.has(k)) ? 'open' : ''}><summary>Movement Invitations <i>${mv.filter(k => !body.has(k)).length}</i></summary>
      ${['spatial', 'level', 'articulation'].map(g => `<div class="gl">${CH.vocab.movement_groups[g]}</div><div class="chips">${grp(g).map(([k, t]) => chip(k, t.label, on.has(k), 'mv')).join('')}</div>`).join('')}</details>
    <details ${mv.some(k => body.has(k)) ? 'open' : ''}><summary>Body Interaction <i>${mv.filter(k => body.has(k)).length}</i></summary><div class="chips">${[...body].map(k => chip(k, M[k].label, on.has(k), 'mv')).join('')}</div></details>
    <details ${q.length ? 'open' : ''}><summary>Movement Quality <i>${q.length}</i></summary><div class="chips">${Object.entries(CH.vocab.qualities).map(([k, t]) => chip(k, t.label, qon.has(k), 'q')).join('')}</div></details>
    </div>`;
}
function bindFragCard(d, f, after) {
  d.querySelector('[data-open]').onclick = ev => { if (ev.target.closest('[data-del]')) return; CH.openFrag = CH.openFrag === f.fragment_id ? null : f.fragment_id; after(); };
  if (CH.openFrag !== f.fragment_id) return;
  const chg = () => { f.movements_set_by = 'designer'; stale(); after(); };
  d.querySelector('[data-cat]').onchange = ev => { setFragType(f, Object.keys(CH.vocab.element_types[ev.target.value].subtypes)[0]); stale(); after(); };
  d.querySelector('[data-sub]').onchange = ev => { setFragType(f, ev.target.value); stale(); after(); };
  d.querySelectorAll('[data-sg]').forEach(c => c.onclick = () => { f.movements = [...new Set([...f.movements, c.dataset.sg])]; chg(); });
  d.querySelector('[data-sgall]')?.addEventListener('click', () => { f.movements = [...new Set([...f.movements, ...suggestionsFor(f)])]; chg(); });
  d.querySelectorAll('[data-mv]').forEach(c => c.onclick = () => { if (c.classList.contains('off')) return; const k = c.dataset.mv, s = new Set(f.movements); s.has(k) ? s.delete(k) : s.add(k); f.movements = [...s]; chg(); });
  d.querySelectorAll('[data-q]').forEach(c => c.onclick = () => { const k = c.dataset.q, s = new Set(f.qualities); s.has(k) ? s.delete(k) : s.add(k); f.qualities = [...s]; f.qualities_set_by = 'designer'; stale(); after(); });
}

// ------------------------------------------------------------------ light + sound sources: ON/OFF rows + compact interactive stage plan
function srcPlanHTML(ro) { return ro ? '<canvas class="srcPlan ro" title="sensory configuration of 02 Extract (read-only)"></canvas>' : '<canvas class="srcPlan" title="click a source to switch it ON / OFF"></canvas>'; }
function drawSrcPlan(c, opt = {}) {
  const [x, w, h] = fit(c); if (w < 20 || h < 20) return;        // hidden (not the visible stage): nothing to draw
  const s = Math.min((w - 16) / W, (h - 16) / H), v = {s, ox: (w - W * s) / 2, oy: (h - H * s) / 2};
  x.fillStyle = '#101215'; x.fillRect(v.ox, v.oy, W * s, H * s); x.strokeStyle = '#2a2d33'; x.strokeRect(v.ox, v.oy, W * s, H * s);
  S.elements.forEach(e => { if (!e.type) return; x.globalAlpha = 0.5; drawElement2D(x, v, e, {faint: true, bare: true, label: false}); x.globalAlpha = 1; const [cx, cy] = P(v, e.x, e.y); x.fillStyle = '#c9c5bc'; x.font = '8px Consolas'; x.fillText(e.id, cx - 5, cy + 3); });
  drawSources(x, v, {mini: true, effective: opt.effective}); c._v = v;
}
function bindSrcPlan(c, after, opt = {}) {
  drawSrcPlan(c, opt);
  c.onclick = ev => { const r = c.getBoundingClientRect(), v = c._v, p = [(ev.clientX - r.left - v.ox) / v.s, (ev.clientY - r.top - v.oy) / v.s];
    const all = [...S.sensory.lights, ...S.sensory.sounds], hit = all.map(s => [s, dist(p, SRCPOS[s.pos])]).sort((a, b) => a[1] - b[1])[0];
    if (hit && hit[1] < 1.6) (opt.toggle || toggleSource)(hit[0]); after(); };
}
function toggleSource(s) { s.active = !s.active; stale(`${s.id} ${s.active ? 'ON' : 'OFF'} (02 Extract)`); }
function lightPanelHTML() {
  const LC = CH.vocab.light_colours;
  return srcPlanHTML() + S.sensory.lights.map(l => `<div class="srcRow ${l.active ? 'on' : ''}"><button class="tog ${l.active ? 'on' : ''}" data-tog="${l.id}">${l.active ? 'ON' : 'OFF'}</button><b>${l.id}</b><span class="small">${l.pos}</span>
    ${Object.entries(LC).map(([k, c]) => `<button class="swatch ${l.colour === k ? 'on' : ''}" data-light="${l.id}" data-col="${k}" style="background:${c.hex}" title="${c.label}: ${c.emotions.join(', ')} — ${c.qualities.slice(0, 3).join(', ')}"></button>`).join('')}
    <span class="small">${LC[l.colour].emotions.join('/')}</span></div>`).join('') + '<div class="small dim">position → direction · colour → expressive quality (artistic association)</div>';
}
function soundPanelHTML() {
  const SC = CH.vocab.sound_categories, st = S.models?.sounds || {};
  return srcPlanHTML() + S.sensory.sounds.map(s => `<div class="srcRow ${s.active ? 'on' : ''}"><button class="tog ${s.active ? 'on' : ''}" data-tog="${s.id}">${s.active ? 'ON' : 'OFF'}</button><b>${s.id}</b><span class="small">${s.pos}</span>
    <select data-sound="${s.id}">${Object.entries(SC).map(([k, c]) => `<option value="${k}" ${s.category === k ? 'selected' : ''}>${c.label}</option>`).join('')}</select>
    <button class="mini" data-play="${s.category}" ${st[s.category]?.present ? '' : 'disabled title="no recording"'}>▶</button></div>`).join('') + '<div class="small dim">position + category → direction and orientation only</div>';
}
function bindSourcePanels(root, after) {
  root.querySelectorAll('[data-tog]').forEach(b => b.onclick = () => { toggleSource([...S.sensory.lights, ...S.sensory.sounds].find(s => s.id === b.dataset.tog)); after(); });
  root.querySelectorAll('[data-light]').forEach(b => b.onclick = () => { S.sensory.lights.find(l => l.id === b.dataset.light).colour = b.dataset.col; stale(`${b.dataset.light} colour ${b.dataset.col} (02 Extract)`); after(); });
  root.querySelectorAll('[data-sound]').forEach(sl => sl.onchange = () => { S.sensory.sounds.find(s => s.id === sl.dataset.sound).category = sl.value; stale(`${sl.dataset.sound} ${sl.value} (02 Extract)`); after(); });
  root.querySelectorAll('[data-play]').forEach(b => b.onclick = () => previewSound(b.dataset.play));
  root.querySelectorAll('.srcPlan').forEach(c => bindSrcPlan(c, after));
}
let previewAudio = null;
function previewSound(cat) {
  if (previewAudio) { previewAudio.pause(); if (previewAudio._cat === cat) { previewAudio = null; return; } }
  previewAudio = new Audio('/api/sound?cat=' + cat); previewAudio._cat = cat; previewAudio.volume = 0.8; previewAudio.play().catch(e => status('Playback failed: ' + e.message));
  const a = previewAudio; setTimeout(() => a.pause(), 8000);
}

// ------------------------------------------------------------------ 2D footprints per subtype (interpretive, editable) + influence areas
function elementDefaults(e, f, force) {
  const sub = SUB(e.type || f.element_type), fp = sub.footprint, [w0, l0] = sub.dims || DIMS[fp] || [1.5, 1], dk = sub.dims ? sub.id : fp;
  e.type = e.type || f.element_type;
  if (force || e.length == null || e.dimsFor !== dk) {
    const ratio = clamp(fragGeom(f).aspect_h_over_w || (f.measured_features.bbox[3] / f.measured_features.bbox[2]) || 1, 0.15, 4);
    e.width = w0; e.length = l0; e.height = +clamp(w0 * ratio, 0.3, 4.5).toFixed(2); e.dimsFor = dk; e.influence = sub.influence || 1.6;
  }
  e.depth = +clamp(e.length, 0.05, 1.5).toFixed(2);                       // internal: thickness of the 2.5D slab (not shown)
  e.perm = fp === 'curtain' ? 0.75 : fp === 'membrane' ? 0.45 : fp === 'screen' ? 0.2 : e.perm ?? 0.3;   // internal
  if (force) { e.topH = null; e.clearH = null; }                            // a new subtype brings its own levels / clearance
  e.curve = e.curve ?? 0.3; e.topH = e.topH ?? sub.top_h ?? sub.seat_h ?? 0.5; e.clearH = e.clearH ?? sub.clear_h ?? 2.2;
  e.aff = AFF_OF[sub.cls] || 'obstructs'; e.climb = sub.cls === 'vertical' || sub.cls === 'platform';
}
function footprintLocal(e) {                       // rings in (a, n): a along the element axis [0, width], n across (centred)
  const w = e.width, L = Math.max(e.length ?? 0.2, 0.05), rect = (a0, a1, n0, n1) => [[a0, n0], [a1, n0], [a1, n1], [a0, n1]];
  const silRing = () => { const g = fragGeom(frag(e.frag)); const r = g.outers.slice().sort((a, b) => b.length - a.length)[0]; return r.map(([u, v]) => [u * w, (v - 0.5) * L]); };
  const circle = R => [[...Array(24)].map((_, i) => [w / 2 + R * Math.cos(i * Math.PI / 12), R * Math.sin(i * Math.PI / 12)])];
  switch (SUB(e.type).footprint) {
    case 'curved': { const sag = e.curve * w, n = 24, c = [...Array(n + 1)].map((_, i) => { const a = i / n * w; return [a, sag * (1 - (2 * a / w - 1) ** 2)]; });
      return [[...c.map(([a, b]) => [a, b - L / 2]), ...c.reverse().map(([a, b]) => [a, b + L / 2])]]; }
    case 'stool': case 'column': return circle(Math.min(w, L) / 2);
    case 'sculptural': return [silRing()];
    case 'other': return [convexHull(silRing())];
    default: return [rect(0, w, -L / 2, L / 2)];
  }
}
function convexHull(pts) {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cr(lo.at(-2), lo.at(-1), q) <= 0) lo.pop(); lo.push(q); }
  for (const q of p.reverse()) { while (up.length >= 2 && cr(up.at(-2), up.at(-1), q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
function frameOf(e) { const A = [Math.cos(e.rot), Math.sin(e.rot)], N = [-A[1], A[0]]; return {A, N, O: [e.x - A[0] * e.width / 2, e.y - A[1] * e.width / 2]}; }
function footprintWorld(e) { const {A, N, O} = frameOf(e); return footprintLocal(e).map(r => r.map(([a, n]) => [O[0] + A[0] * a + N[0] * n, O[1] + A[1] * a + N[1] * n])); }
const toLocal = (e, p) => { const {A, N} = frameOf(e), d = [p[0] - e.x, p[1] - e.y]; return [d[0] * A[0] + d[1] * A[1], d[0] * N[0] + d[1] * N[1]]; };   // (along, across) from centre
const toWorld = (e, a, n) => { const {A, N} = frameOf(e); return [e.x + A[0] * a + N[0] * n, e.y + A[1] * a + N[1] * n]; };
function inRings(rings, p) { let ins = false; for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > p[1]) !== (yj > p[1]) && p[0] < (xj - xi) * (p[1] - yi) / (yj - yi) + xi) ins = !ins; } return ins; }
function distRings(rings, p) {
  let d = Infinity; for (const r of rings) for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], ab = [b[0] - a[0], b[1] - a[1]], l2 = ab[0] ** 2 + ab[1] ** 2 || 1e-9;
    const t = clamp(((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1]) / l2, 0, 1); d = Math.min(d, Math.hypot(p[0] - a[0] - t * ab[0], p[1] - a[1] - t * ab[1])); }
  return inRings(rings, p) ? 0 : d;
}
function levelAt(e, n) {                           // body base level on vertical circulation / platforms (n = across coordinate)
  const fp = SUB(e.type).footprint, L = e.length, u = clamp((n + L / 2) / L, 0, 1);
  if (fp === 'stair') { const steps = Math.max(2, Math.round(e.topH / 0.17)); return Math.min(steps, Math.floor(u * steps) + 1) * e.topH / steps; }
  if (fp === 'stepped') return (Math.min(2, Math.floor(u * 3)) + 1) * e.topH / 3;
  if (fp === 'ramp') return u * e.topH;
  return e.topH;
}
// physical meaning of a footprint cell (used by rasterWorld)
function footprintCell(e, c) {
  const fp = SUB(e.type).footprint, n = toLocal(e, c)[1];
  switch (fp) {
    case 'curtain': case 'membrane': return {t: T.MEMBRANE};
    case 'stair': case 'ramp': case 'stepped': return {t: T.LOW, z: levelAt(e, n)};
    case 'platform': case 'floor': return {t: T.LOW, z: e.topH};
    case 'table': return {t: T.BENEATH, clear: e.clearH, z: e.topH};
    case 'suspended': return {t: T.BENEATH, clear: e.clearH, z: e.clearH};
    case 'chair': case 'bench': case 'stool': return {t: T.SOLID, z: e.topH};
    default: return {t: T.SOLID, z: e.height};
  }
}
function hatch(x, v, rings, ang, gap, col, lw) {
  x.save(); x.beginPath(); rings.forEach(r => { r.forEach((q, i) => i ? x.lineTo(...P(v, ...q)) : x.moveTo(...P(v, ...q))); x.closePath(); }); x.clip('evenodd');
  const xs = rings.flat().map(q => q[0]), ys = rings.flat().map(q => q[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2, R = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / 2 + 0.5;
  const d = [Math.cos(ang), Math.sin(ang)], n = [-d[1], d[0]]; x.strokeStyle = col; x.lineWidth = lw || 1;
  for (let k = -R; k <= R; k += gap) { x.beginPath(); x.moveTo(...P(v, cx + n[0] * k - d[0] * R, cy + n[1] * k - d[1] * R)); x.lineTo(...P(v, cx + n[0] * k + d[0] * R, cy + n[1] * k + d[1] * R)); x.stroke(); }
  x.restore();
}
function drawElement2D(x, v, e, opt = {}) {
  const rings = footprintWorld(e), fp = SUB(e.type).footprint, col = TYPEC[fp] || '#ccc', sel = opt.sel && C.sel === e, faint = opt.faint;
  const path = () => { x.beginPath(); rings.forEach(r => { r.forEach((q, i) => i ? x.lineTo(...P(v, ...q)) : x.moveTo(...P(v, ...q))); x.closePath(); }); };
  const L = (a, n, a2, n2) => { x.beginPath(); x.moveTo(...P(v, ...toWorld(e, a, n))); x.lineTo(...P(v, ...toWorld(e, a2, n2))); x.stroke(); };
  const hw = e.width / 2, hl = e.length / 2;
  x.save(); x.globalAlpha *= faint ? 0.6 : 1;
  if (!opt.bare) { path(); x.lineJoin = 'round'; x.strokeStyle = col + (sel ? '30' : '1a'); x.lineWidth = 2 * e.influence * v.s; x.stroke(); }   // influence area
  x.setLineDash([]); x.lineWidth = sel ? 2.2 : 1.3; x.strokeStyle = sel ? '#fff' : col;
  switch (fp) {
    case 'wall': path(); x.fillStyle = col; x.fill(); hatch(x, v, rings, e.rot + Math.PI / 4, 0.14, '#0008'); path(); x.stroke(); break;
    case 'screen': path(); x.fillStyle = col + '66'; x.fill(); x.setLineDash([4, 3]); path(); x.stroke(); x.setLineDash([]); break;
    case 'curved': path(); x.fillStyle = col + 'aa'; x.fill(); hatch(x, v, rings, e.rot + Math.PI / 4, 0.18, '#0006'); path(); x.stroke(); break;
    case 'curtain': { path(); x.fillStyle = col + '22'; x.fill(); x.setLineDash([2, 3]); path(); x.stroke(); x.setLineDash([]); x.lineWidth = 1.6; x.beginPath();   // folds
      for (let i = 0; i <= 40; i++) { const a = -hw + i / 40 * e.width, p = P(v, ...toWorld(e, a, Math.sin(i * 1.3) * hl * 0.7)); i ? x.lineTo(...p) : x.moveTo(...p); } x.stroke(); break; }
    case 'membrane': path(); x.fillStyle = col + '33'; x.fill(); x.setLineDash([2, 3]); x.stroke(); x.setLineDash([]); x.fillStyle = col;
      for (let a = -hw + 0.2; a < hw; a += 0.35) { const [px, py] = P(v, ...toWorld(e, a, 0)); x.beginPath(); x.arc(px, py, 1.6, 0, 7); x.fill(); } break;
    case 'chair': path(); x.fillStyle = col + '88'; x.fill(); path(); x.stroke(); x.lineWidth = 4; L(-hw, -hl, hw, -hl); x.lineWidth = 1; break;   // seat + back
    case 'bench': path(); x.fillStyle = col + '88'; x.fill(); path(); x.stroke(); for (const a of [-hw + 0.1, hw - 0.1]) L(a, -hl, a, hl); break;
    case 'stool': path(); x.fillStyle = col + '99'; x.fill(); path(); x.stroke(); { const [cx, cy] = P(v, e.x, e.y); x.beginPath(); x.arc(cx, cy, 2, 0, 7); x.fillStyle = '#000'; x.fill(); } break;
    case 'table': path(); x.fillStyle = col + '44'; x.fill(); path(); x.stroke(); x.setLineDash([3, 3]); L(-hw, -hl, hw, hl); L(-hw, hl, hw, -hl); x.setLineDash([]); break;   // open beneath
    case 'stair': case 'stepped': { path(); x.fillStyle = col + '55'; x.fill(); path(); x.stroke(); const k = fp === 'stair' ? Math.max(2, Math.round(e.topH / 0.17)) : 3;
      x.strokeStyle = col; for (let i = 1; i < k; i++) { const n = -hl + i / k * e.length; L(-hw, n, hw, n); }
      x.strokeStyle = '#fff'; x.lineWidth = 1.4; L(0, -hl + 0.15, 0, hl - 0.2); const tip = P(v, ...toWorld(e, 0, hl - 0.15)), b1 = P(v, ...toWorld(e, -0.15, hl - 0.45)), b2 = P(v, ...toWorld(e, 0.15, hl - 0.45));
      x.beginPath(); x.moveTo(...b1); x.lineTo(...tip); x.lineTo(...b2); x.stroke(); break; }
    case 'ramp': { const g = x.createLinearGradient(...P(v, ...toWorld(e, 0, -hl)), ...P(v, ...toWorld(e, 0, hl))); g.addColorStop(0, col + '18'); g.addColorStop(1, col + 'aa');
      path(); x.fillStyle = g; x.fill(); path(); x.stroke(); x.strokeStyle = '#fff'; L(0, -hl + 0.2, 0, hl - 0.2);
      const tip = P(v, ...toWorld(e, 0, hl - 0.2)), b1 = P(v, ...toWorld(e, -0.15, hl - 0.5)), b2 = P(v, ...toWorld(e, 0.15, hl - 0.5)); x.beginPath(); x.moveTo(...b1); x.lineTo(...tip); x.lineTo(...b2); x.stroke(); break; }
    case 'platform': case 'floor': path(); x.fillStyle = col + (fp === 'floor' ? '33' : '55'); x.fill(); hatch(x, v, rings, e.rot + Math.PI / 4, 0.35, col + '88'); if (fp === 'platform') hatch(x, v, rings, e.rot - Math.PI / 4, 0.35, col + '88'); path(); x.lineWidth = 2; x.stroke(); break;
    case 'suspended': path(); x.fillStyle = col + '22'; x.fill(); x.setLineDash([6, 4]); x.stroke(); L(-hw, -hl, hw, hl); L(-hw, hl, hw, -hl); x.setLineDash([]); break;
    case 'column': path(); x.fillStyle = col; x.fill(); x.stroke(); break;
    case 'sculptural': { path(); x.fillStyle = col + '66'; x.fill(); x.stroke(); const r0 = rings[0], c = r0.reduce((s, q) => [s[0] + q[0] / r0.length, s[1] + q[1] / r0.length], [0, 0]);
      x.beginPath(); r0.forEach((q, i) => { const p = P(v, c[0] + (q[0] - c[0]) * 0.6, c[1] + (q[1] - c[1]) * 0.6); i ? x.lineTo(...p) : x.moveTo(...p); }); x.closePath(); x.strokeStyle = col + '99'; x.lineWidth = 0.8; x.stroke(); break; }
    default: path(); x.fillStyle = col + '77'; x.fill(); hatch(x, v, rings, Math.PI / 4, 0.12, '#0007'); path(); x.stroke();
  }
  x.restore();
  if (faint || opt.bare) { if (opt.label !== false) planTag(x, v, e); return; }
  { const [cx, cy] = P(v, e.x, e.y); x.font = '11px Consolas'; x.fillStyle = sel ? '#fff' : '#e8e6e0';
    x.fillText(`${e.id} ${SUB(e.type).label}`, cx + 8, cy - 8 - hl * v.s);
    const mv = frag(e.frag)?.movements || []; if (mv.length) { x.fillStyle = '#9a978f'; x.font = '10px Consolas'; x.fillText(mv.slice(0, 3).map(termLabel).join(', ') + (mv.length > 3 ? ` +${mv.length - 3}` : ''), cx + 8, cy + 4 - hl * v.s); } }
}
// compact element tag at the upper-left corner of the footprint (plan views): id + subtype, type-coloured tick
function planTag(x, v, e) {
  const R = footprintWorld(e).flat(), mx = Math.min(...R.map(q => q[0])), my = Math.min(...R.map(q => q[1])), [px, py] = P(v, mx, my);
  const t = `${e.id} ${SUB(e.type).label}`; x.save(); x.font = '10px Consolas'; const tw = x.measureText(t).width + 12, X0 = clamp(px - 2, 2, x.canvas.clientWidth - tw - 2), Y0 = Math.max(2, py - 17);
  x.globalAlpha = 0.86; x.fillStyle = '#14161a'; x.fillRect(X0, Y0, tw, 14); x.globalAlpha = 1; x.fillStyle = colOf(e.type); x.fillRect(X0, Y0, 3, 14);
  x.fillStyle = '#d8d5ce'; x.fillText(t, X0 + 7, Y0 + 10.5); x.restore();
}
function drawSources(x, v, opt = {}) {
  if (!S.sensory || !CH.vocab || !(v.s > 0)) return;              // hidden canvas → zero scale
  const C0 = [W / 2, H / 2], act = s => opt.effective ? isActive(s) : !!s.active, mini = opt.mini, a0 = opt.faint ? 0.6 : 1;
  for (const l of S.sensory.lights) {
    const p = SRCPOS[l.pos], [px, py] = P(v, ...p), hex = CH.vocab.light_colours[l.colour].hex, on = act(l), r = mini ? 5 : 7;
    if (on) { const R = 9 * v.s, g = x.createRadialGradient(px, py, 0, px, py, R); g.addColorStop(0, hex + Math.round(0x55 * a0).toString(16).padStart(2, '0')); g.addColorStop(1, hex + '00');
      const dir = Math.atan2(C0[1] - p[1], C0[0] - p[0]); x.fillStyle = g; x.beginPath(); x.moveTo(px, py); x.arc(px, py, R, dir - 0.55, dir + 0.55); x.closePath(); x.fill();
      x.fillStyle = hex; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 1.5; x.stroke(); }
    else { x.fillStyle = '#1b1d20'; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); x.strokeStyle = hex + '99'; x.setLineDash([2, 2]); x.lineWidth = 1.2; x.stroke(); x.setLineDash([]); }
    x.fillStyle = on ? '#fff' : '#77756f'; x.font = (mini ? '9px' : 'bold 10px') + ' Consolas'; if (on || !mini) x.fillText(l.id + (on ? '' : ' off'), px + (p[0] < W / 2 ? r + 3 : -r - (on ? 16 : 36)), py + (p[1] < H / 2 ? r + 9 : -r - 3));
  }
  for (const s of S.sensory.sounds) {
    const p = SRCPOS[s.pos], [px, py] = P(v, ...p), dir = Math.atan2(C0[1] - p[1], C0[0] - p[0]), on = act(s), r = mini ? 4 : 6;
    if (on) { const st = {high_pitched: [0.45, 0.8, [], 9], rhythmic: [0.8, 1.2, [6, 4], 7], bass: [1.3, 3, [], 5], meditative: [1.1, 1, [1, 5], 6]}[s.category];
      x.strokeStyle = '#e8e6e0'; x.setLineDash(st[2]); x.lineWidth = st[1] * (mini ? 0.6 : 1);
      for (let i = 1; i <= st[3]; i++) { x.globalAlpha = (1 - i / (st[3] + 1)) * 0.75 * a0; x.beginPath(); x.arc(px, py, i * st[0] * v.s, dir - 1.1, dir + 1.1); x.stroke(); }
      x.globalAlpha = 1; x.setLineDash([]); x.fillStyle = '#e8e6e0'; x.fillRect(px - r, py - r, 2 * r, 2 * r); }
    else { x.fillStyle = '#1b1d20'; x.fillRect(px - r, py - r, 2 * r, 2 * r); x.strokeStyle = '#77756f'; x.setLineDash([2, 2]); x.strokeRect(px - r, py - r, 2 * r, 2 * r); x.setLineDash([]); }
    x.fillStyle = on ? '#e8e6e0' : '#77756f'; x.font = (mini ? '9px' : '10px') + ' Consolas';
    if (on || !mini) x.fillText(`${s.id}${mini ? '' : ' ' + CH.vocab.sound_categories[s.category].label}${on ? '' : ' off'}`, px + (s.pos === 'E' ? -(mini ? 14 : 110) : r + 3), py + (s.pos === 'N' ? r + 10 : s.pos === 'E' || s.pos === 'W' ? -r - 16 : -r - 3));   // W/E labels lifted clear of START/GOAL
  }
}

// ------------------------------------------------------------------ stimuli (ACTIVE sources only) + choreography selection engine
const SRC_FALLOFF = 7;                          // m: sound weight = 1 / (1 + (d / 7)^2) — proximity in the stage coordinate system
// light influence = the drawn light cone (radius LZ.R, ±LZ.half rad towards the stage centre); zero outside it
const LZ = {R: 9, half: 0.55};
function lightZone(p, l) {
  const o = SRCPOS[l.pos], d = dist(p, o); if (d > LZ.R) return 0;
  const ax = Math.atan2(H / 2 - o[1], W / 2 - o[0]), da = Math.abs(angDiff(Math.atan2(p[1] - o[1], p[0] - o[0]), ax));
  const ang = da <= LZ.half - 0.08 ? 1 : clamp((LZ.half + 0.06 - da) / 0.14, 0, 1);
  return ang * clamp(1 - d / LZ.R, 0, 1) ** 0.6;
}
const SOUND_R = 7.5;                            // m: radius in which a sound turns the performer (strength 1 at the source → 0 at 7.5 m)
const soundZone = (p, s) => clamp(1 - dist(p, SRCPOS[s.pos]) / SOUND_R, 0, 1) ** 0.8;
// SOUND = DIRECTION + ORIENTATION ONLY (project rule, 2026-12-06). A sound never changes speed, rhythm, intensity, amplitude,
// the choreography sub-dataset, the selected segments, their order or duration, or the colour modulation. It only
//   · bends the travel heading (bend: share of the heading pulled towards / around / away from the source), and
//   · turns the body facing towards the source (face: 0–1) — during travel AND during interactions.
//   sway = [heading sway rad, period s] (rhythmic) · jolt = sudden reorientations per second (high-pitched)
const SOUND_ORIENT = {
  rhythmic: {label: 'patterned sway of the heading', mode: 'orbit', bend: 0.35, face: 0.35, sway: [0.6, 1.6]},
  meditative: {label: 'calm turn towards the source', mode: 'approach', bend: 0.3, face: 0.8},
  high_pitched: {label: 'sudden reorientation', mode: 'avoid', bend: 0.25, face: 0.5, jolt: 0.55},
  bass: {label: 'oblique turn, body to the source', mode: 'oblique', bend: 0.35, face: 0.6}};
const SOUND_GAIT = SOUND_ORIENT;                       // legacy name used by the legends
const LIGHT_GAIT = {
  red: {label: 'forceful run', speed: 1.6, turn: 0.7, noise: 0.5},
  yellow: {label: 'playful loops', speed: 1.2, turn: 0.4, noise: 0.6, osc: [1.0, 3.2]},
  blue: {label: 'slow withdrawal', speed: 0.5, turn: 1.6, noise: 0.3},
  green: {label: 'balanced, steady', speed: 1.0, turn: 2.2, noise: 0.05},
  purple: {label: 'indirect, hesitant', speed: 0.85, turn: 0.6, noise: 1.0, meander: 1.1, pause: 0.05},
  grey: {label: 'near stillness', speed: 0.45, turn: 1.4, noise: 0.3, pause: 0.12}};
// overlapping zones: EVERY active light illuminating p contributes in proportion to its cone strength (strength-weighted blend,
// also used for the colour modulation of the choreography); g.light = the strongest one (labels / events only). Sounds: strongest zone.
function gaitZones(p) {
  const g = {sound: null, sw: 0, light: null, lw: 0, lights: []};
  for (const s of S.sensory.sounds) { if (!isActive(s)) continue; const w = soundZone(p, s); if (w > g.sw) { g.sw = w; g.sound = s; } }
  for (const l of S.sensory.lights) { if (!isActive(l)) continue; const w = lightZone(p, l); if (w > 0) g.lights.push([l, w]); if (w > g.lw) { g.lw = w; g.light = l; } }
  return g;
}
const lightsAt = p => { const o = {}; for (const l of S.sensory.lights) { if (!isActive(l)) continue; const w = lightZone(p, l); if (w > 0) o[l.colour] = (o[l.colour] || 0) + w; } return o; };
function stimulusAt(p) {
  const lights = {}, sounds = {}, srcs = [];
  for (const l of S.sensory.lights) { if (!isActive(l)) continue; const w = lightZone(p, l); if (w <= 0) continue; lights[l.colour] = (lights[l.colour] || 0) + w; srcs.push({id: l.id, kind: 'light', key: l.colour, pos: SRCPOS[l.pos], w}); }
  for (const s of S.sensory.sounds) { if (!isActive(s)) continue; const w = 1 / (1 + (dist(p, SRCPOS[s.pos]) / SRC_FALLOFF) ** 2); sounds[s.category] = (sounds[s.category] || 0) + w; srcs.push({id: s.id, kind: 'sound', key: s.category, pos: SRCPOS[s.pos], w}); }
  return {lights, sounds, srcs, dominant: srcs.slice().sort((a, b) => b.w - a.w)[0] || null};
}
function spatialAt(p, Wd) {
  const terms = {}, quals = {}, near = [];
  S.elements.forEach((e, ei) => { const d = Wd.dist[ei][cellK(p)], r = e.influence || 1.5; if (d > r) return;
    const w = 1 - d / r, f = frag(e.frag); near.push({id: e.id, frag: e.frag, d: +d.toFixed(2), w: +w.toFixed(2)});
    (f?.movements || []).forEach(k => terms[k] = (terms[k] || 0) + w); (f?.qualities || []).forEach(k => quals[k] = (quals[k] || 0) + w); });
  return {terms, quals, near};
}
const wavg = (wts, sc) => { if (!sc) return null; let n = 0, d = 0; for (const [k, w] of Object.entries(wts)) if (sc[k] != null) { n += w * sc[k]; d += w; } return d ? n / d : null; };
function scoreSegment(s, ctx) {                   // invitation + quality + light colour; sound is deliberately NOT a term (orientation only)
  const sp = wavg(ctx.sp.terms, s.movement_scores), qu = wavg(ctx.sp.quals, s.quality_scores), li = wavg(ctx.st.lights, s.light_scores);
  const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
  const wS = sp == null ? 0 : 1.3 * Math.min(1.5, sum(ctx.sp.terms)), wQ = qu == null ? 0 : 0.8 * Math.min(1, sum(ctx.sp.quals)), wL = li == null ? 0 : Math.min(1, sum(ctx.st.lights));
  const den = wS + wQ + wL;
  return {total: den ? ((sp ?? 0) * wS + (qu ?? 0) * wQ + (li ?? 0) * wL) / den : 0.5, sp, qu, li, so: null};
}
// movement families: the fragment type decides which part of the choreography dataset is compatible at all
const FAMILIES = {
  level: {label: 'level change', fp: ['stair', 'ramp', 'stepped'], terms: ['climb_stairs', 'descend_stairs', 'walk_ramp', 'step_onto', 'pause', 'balance', 'stand', 'jump']},
  platform: {label: 'platform', fp: ['platform', 'floor'], terms: ['step_onto', 'balance', 'jump', 'pause', 'floorwork', 'stand', 'controlled_fall', 'kneel']},
  threshold: {label: 'threshold', fp: ['curtain', 'membrane', 'screen'], terms: ['pass_through', 'touch', 'move_behind', 'wrap_around', 'reveal_conceal', 'reach', 'undulate', 'swing']},
  furniture: {label: 'furniture', fp: ['chair', 'bench', 'stool', 'table'], terms: ['sit', 'lean', 'circle_around', 'move_under', 'crouch', 'kneel', 'touch', 'bend', 'pause']},
  boundary: {label: 'boundary', fp: ['wall', 'curved', 'column'], terms: ['follow_edge', 'lean', 'push_against', 'touch', 'move_behind', 'pause', 'extend', 'contract']},
  sculptural: {label: 'sculptural', fp: ['sculptural', 'other'], terms: ['circle_around', 'spiral', 'reach', 'twist', 'rotate', 'extend', 'touch', 'pause']},
  overhead: {label: 'overhead', fp: ['suspended'], terms: ['move_under', 'reach', 'crouch', 'pass_through', 'extend', 'pause']}};
const familyOf = type => Object.entries(FAMILIES).find(([, f]) => f.fp.includes(SUB(type).footprint))?.[0] || 'sculptural';
// invitations that are plain locomotion: performed as walking / turning, never as a dance segment
const LOCO_IA = new Set(['approach', 'move_away', 'move_between', 'follow_edge', 'change_direction']);
function familyPool(ia, type) {                 // LEGACY label-based pool — used only as the declared fallback of fragmentPool
  const all = CH.segs.filter(s => !CH.assoc || CH.assoc.has(s.video_id)), fam = FAMILIES[familyOf(type)], mv = s => s.labels?.movement || [];
  const exact = all.filter(s => mv(s).includes(ia));
  if (exact.length >= 3) return {pool: exact, family: familyOf(type), match: 'interaction label'};
  const near = all.filter(s => mv(s).some(m => fam.terms.includes(m)) && (s.movement_scores?.[ia] ?? 0) >= 0.5);
  return {pool: [...exact, ...near.filter(s => !exact.includes(s))], family: familyOf(type), match: 'family label + interaction score ≥ 0.5'};
}
// IDE category folder of the fragment → its Choregrophy sub-dataset (<folder>_chare) → the pose segments its frames belong to
// (data/derived/choreography/dataset_map.json). The weight of a segment = number of designer-selected frames in it.
const SEGBY = () => CH._segby || (CH._segby = new Map(CH.segs.map(s => [s.segment_id, s])));
function fragmentPool(ia, type) {
  const cat = SUB(type).cat, m = CH.map?.categories?.[cat], fam = familyOf(type);
  if (m && m.status === 'matched') {
    const pool = Object.keys(m.segments).map(id => SEGBY().get(id)).filter(s => s && (!CH.assoc || CH.assoc.has(s.video_id)));
    if (pool.length) return {pool, weights: m.segments, family: fam, category: cat, subdataset: m.cho_folder, match: `sub-dataset ${m.cho_folder} (${pool.length} segments)`, fallback: null};
  }
  const fb = familyPool(ia, type);             // transparent fallback: recorded on the event and shown in the decision log
  return {...fb, weights: null, category: cat, subdataset: null, fallback: `no mapped Choregrophy sub-dataset for ${cat}${m ? ' (' + m.status + ')' : ''} → movement-family labels of the full index`};
}
// light colour → the Choregrophy colour folder: membership bonus in the selection + mean ranks blended into the execution
function colourPool(col) {
  const c = CH.map?.colours?.[col]; if (!c) return null;
  if (!c._mean) { const segs = Object.keys(c.segments).map(id => SEGBY().get(id)).filter(Boolean), mean = {};
    if (segs.length) for (const k of Object.keys(segs[0].rank || {})) mean[k] = segs.reduce((a, s) => a + (s.rank?.[k] ?? 0.5), 0) / segs.length;
    c._mean = mean; c._n = segs.length; }
  return c;
}
function colourMix(lights) {                    // strength-weighted blend of the colour folders lighting the fragment
  const ent = Object.entries(lights || {}).filter(([k, w]) => w > 0.02 && colourPool(k)); if (!ent.length) return null;
  const W0 = ent.reduce((a, [, w]) => a + w, 0), mean = {}, share = Object.fromEntries(ent.map(([k, w]) => [k, w / W0]));
  for (const [k, w] of ent) for (const [f, v] of Object.entries(colourPool(k)._mean)) mean[f] = (mean[f] || 0) + v * w / W0;
  return {share, mean, strength: clamp(W0, 0, 1), folders: ent.map(([k]) => CH.map.colours[k].cho_folder)};
}
// fragment-specific movement tendency: each subtype (and its body-interaction properties) asks for a different BODY signature,
// measured on the dataset percentile ranks (positive = high rank wanted, negative = low rank wanted). Project-defined, interpretive.
const SUB_SIG = {
  stair: {label: 'stepping, ascending / descending', w: {level_rise: 1, level_drop: 0.8, repetition: 0.6, jerk: 0.3, stillness: 0.2}},
  stepped: {label: 'stepping onto levels, pausing', w: {level_rise: 0.8, level_drop: 0.5, stillness: 0.5, jump: 0.4}},
  ramp: {label: 'continuous incline, smooth transitions', w: {travel: 1, directness: 0.8, jerk: -0.8, accel_peak: -0.5, level_rise: 0.4}},
  curtain: {label: 'passing through, revealing, wrapping', w: {expansion: 0.6, arm_span: 0.6, travel: 0.5, twist: 0.3}},
  membrane: {label: 'wrapping, undulating, touching', w: {expansion: 0.8, twist: 0.5, rotation: 0.4, arm_span: 0.4}},
  screen: {label: 'passing behind, redirection', w: {travel: 0.6, dir_changes: 0.5, directness: -0.3}},
  chair: {label: 'sitting, leaning, body-scale dwelling', w: {stillness: 0.8, low_level: 0.7, trunk_bend: 0.5, travel: -0.4}},
  bench: {label: 'sitting, leaning, moving around', w: {stillness: 0.6, low_level: 0.6, trunk_bend: 0.4, rotation: 0.3}},
  stool: {label: 'perching, circling, pausing', w: {stillness: 0.6, rotation: 0.5, low_level: 0.3}},
  table: {label: 'moving under, low dwelling', w: {low_level: 1, horizontal_body: 0.7, stillness: 0.3}},
  platform: {label: 'stepping onto, balancing, jumping, floorwork', w: {jump: 0.8, level_rise: 0.5, low_level: 0.5, horizontal_body: 0.4, symmetry: 0.3}},
  floor: {label: 'floorwork, controlled falls', w: {low_level: 1, horizontal_body: 0.9, level_drop: 0.5}},
  wall: {label: 'redirection, following the edge, passing by', w: {dir_changes: 0.7, travel: 0.6, directness: 0.4, trunk_bend: 0.2}},
  curved: {label: 'turning along a curve', w: {rotation: 0.8, travel: 0.6, dir_changes: 0.3}},
  column: {label: 'circling, leaning, reaching', w: {rotation: 0.6, reach_up: 0.4, stillness: 0.4}},
  sculptural: {label: 'circling, rotating, reaching, exploring', w: {rotation: 0.8, twist: 0.7, reach_up: 0.6, expansion: 0.5}},
  other: {label: 'exploratory body interaction', w: {rotation: 0.5, expansion: 0.5, dir_changes: 0.4}},
  suspended: {label: 'looking up, reaching, cautious moving under', w: {reach_up: 1, hesitation: 0.6, speed: -0.5, low_level: 0.3}}};
function fragmentSignature(e) {                  // subtype signature + the element's measured body-interaction properties
  const fp = SUB(e.type).footprint, base = SUB_SIG[fp] || SUB_SIG.other, w = {...base.w}, props = [];
  if (e.clearH != null && ['suspended', 'table'].includes(fp)) { const k = clamp((1.9 - e.clearH) / 1.0, 0, 1); if (k > 0) { w.low_level = (w.low_level || 0) + 0.8 * k; w.horizontal_body = (w.horizontal_body || 0) + 0.5 * k; props.push(`clearance ${e.clearH} m → lower body`); } }
  if (e.topH != null && ['stair', 'stepped', 'ramp', 'platform'].includes(fp)) { const k = clamp(e.topH / 1.2, 0, 1); w.level_rise = (w.level_rise || 0) + 0.5 * k; props.push(`top level ${e.topH} m → level change`); }
  if (e.perm != null && ['curtain', 'membrane', 'screen'].includes(fp)) { w.travel = (w.travel || 0) + 0.5 * e.perm; props.push(`permeability ${e.perm} → passing through`); }
  if ((e.height || 0) > 2.2 && !['suspended'].includes(fp)) { w.reach_up = (w.reach_up || 0) + 0.3; props.push(`height ${e.height} m → reaching`); }
  return {fp, label: base.label, w, props};
}
const sigFit = (s, w) => { let n = 0, d = 0; for (const [k, v] of Object.entries(w)) { const r = s.rank?.[k]; if (r == null) continue; n += v * (r - 0.5); d += Math.abs(v); } return d ? clamp(0.5 + n / d, 0, 1) : 0.5; };
// performer profile → body tendency (Choreographic Explorer parameters)
const profileSig = pr => ({travel: pr.curiosity - 0.5, dir_changes: pr.curiosity - 0.5, repetition: pr.repetition - 0.3, level_rise: pr.level_variation - 0.5, level_drop: pr.level_variation - 0.5, stillness: 0.4 - pr.curiosity * 0.4});
function chooseSegment(ctx, R, prev, pool0) {
  const pool = pool0 || CH.segs.filter(s => !CH.assoc || CH.assoc.has(s.video_id)); if (!pool.length) return null;
  const fx = ctx.frag;                           // fragment context: signature, invitations (EXTRACT), profile, segments already used elsewhere
  const cm = ctx.colour, wmax = ctx.weights ? Math.max(...Object.values(ctx.weights)) : 1;
  const scored = pool.map(s => { const sc = scoreSegment(s, ctx); let tot = sc.total;
    // colour: segments that also appear in the active colour folder(s) are preferred inside the fragment's own sub-dataset
    sc.col = cm ? Object.entries(cm.share).reduce((a, [k, w]) => a + w * (CH.map.colours[k].segments[s.segment_id] ? 1 : 0), 0) * cm.strength : 0;
    sc.cur = ctx.weights ? (ctx.weights[s.segment_id] || 0) / wmax : 0;          // how many designer-selected frames chose it
    if (fx) { const mv = s.labels?.movement || [], inv = fx.inv.length ? mv.filter(m => fx.inv.includes(m)).length / Math.min(3, fx.inv.length) : 0;
      sc.body = sigFit(s, fx.sig.w); sc.inv = clamp(inv, 0, 1); sc.prof = fx.prof ? sigFit(s, fx.prof) : 0.5;
      const usedEl = fx.used.seg.get(s.segment_id), vid = fx.used.vid.get(s.video_id);
      sc.excl = (usedEl && usedEl !== fx.el ? -0.3 : 0) - 0.05 * (vid ? [...vid].filter(q => q !== fx.el).length : 0);
      sc.excl -= 0.05 * (fx.used.cnt?.get(fx.el + '|' + s.segment_id) || 0) * (1 - (fx.rep ?? 0.5));   // personality repetition: low → more variety at one fragment
      tot = 0.34 * sc.total + 0.26 * sc.body + 0.16 * sc.inv + 0.14 * sc.prof + 0.05 * sc.cur + 0.12 * sc.col + sc.excl; }
    if (prev && CH.next[prev.segment_id] === s.segment_id) tot += 0.04;           // continuity: the next piece of the same video
    if (prev && prev.segment_id === s.segment_id) tot -= 0.2;
    return {s, sc, tot}; }).sort((a, b) => b.tot - a.tot);
  const tau = ctx.tau ?? 0.02, best = scored[0].tot, subset = scored.filter(q => q.tot >= best - 3 * tau).slice(0, Math.max(3, Math.round(6 * tau / 0.02)));
  const ws = subset.map(q => Math.exp((q.tot - best) / tau)), sum = ws.reduce((a, b) => a + b, 0); let u = R() * sum, pick = subset[0];
  for (let i = 0; i < subset.length; i++) { u -= ws[i]; if (u <= 0) { pick = subset[i]; break; } }
  return {...pick, subset: subset.length, candidates: scored.length};
}
function chooseDirection(st, R, directness = 0.5) {        // LIGHT sources only (sound direction: SOUND_ORIENT in the travel loop)
  const srcs = st.srcs.filter(s => s.kind === 'light'); if (!srcs.length) return null;                      // no active source → no directional stimulus
  const sum = srcs.reduce((a, s) => a + s.w, 0); let u = R() * sum, src = srcs[0];
  for (const s of srcs) { u -= s.w; if (u <= 0) { src = s; break; } }                      // proximity-weighted choice of the stimulus
  const resp = {...(src.kind === 'light' ? CH.vocab.light_colours[src.key].response : CH.vocab.sound_categories[src.key].response)};
  resp.approach = (resp.approach || 0) * (0.6 + 0.8 * directness); resp.oblique = (resp.oblique || 0) * (1.4 - 0.8 * directness);
  const tot = Object.values(resp).reduce((a, b) => a + b, 0); let v = R() * tot, mode = 'orient';
  for (const [k, w] of Object.entries(resp)) { v -= w; if (v <= 0) { mode = k; break; } }
  return {src, mode, side: R() < 0.5 ? 1 : -1};
}
function dirVector(dir, p) {
  if (!dir) return [0, 0];
  const d = [dir.src.pos[0] - p[0], dir.src.pos[1] - p[1]], l = Math.hypot(...d) || 1, u = [d[0] / l, d[1] / l];
  if (dir.mode === 'approach') return u; if (dir.mode === 'avoid') return [-u[0], -u[1]];
  if (dir.mode === 'orbit') return [-u[1] * dir.side, u[0] * dir.side];
  if (dir.mode === 'oblique') return rot2(u, 0.9 * dir.side);
  return [u[0] * 0.35, u[1] * 0.35];                                                    // orient: turn towards, little travel
}
// sensory modulation shared by both personalities: light colour → expressive quality, sound category → rhythm / intensity
function sensoryModulation(st) {
  const LC = CH.vocab.light_colours, SC = CH.vocab.sound_categories; let sp = 0, still = 0, chg = 0, low = 0, tempo = 0, inten = 0, pause = 0, wl = 0, ws = 0;
  for (const [k, w] of Object.entries(st.lights)) { const p = LC[k].profile; sp += w * ((p.speed || 0) + 0.5 * (p.accel_peak || 0)); still += w * ((p.stillness || 0) + (p.hesitation || 0)); chg += w * ((p.dir_changes || 0) - 0.5 * (p.directness || 0)); low += w * (p.low_level || 0); wl += w; }
  // sound categories are NOT read here: sound changes orientation only (no tempo, intensity, pause or level)
  const L = wl ? 1 / wl : 0, A = ws ? 1 / ws : 0;
  return {speedMul: (1 + 0.22 * sp * L) * (ws ? tempo * A : 1), pauseAdd: 0.12 * Math.max(0, still * L) + 0.15 * pause * A, noiseAdd: 0.15 * Math.max(0, chg * L),
    lowBias: 0.5 * low * (L + A) / ((wl ? 1 : 0) + (ws ? 1 : 0) || 1), intensity: ws ? inten * A : 0.5, any: !!(wl || ws)};
}
// compatibility of a movement invitation with the active stimuli (shared measured-feature profiles)
function stimulusFit(ia, st) {
  const pm = CH.vocab.movements[ia]?.profile; if (!pm) return 0; let s = 0, n = 0;
  const add = (prof, w) => { for (const [f, v] of Object.entries(prof)) { const k = f.replace('~', ''); if (pm[k] != null) { s += w * v * pm[k]; n += w; } } };
  for (const [k, w] of Object.entries(st.lights)) add(CH.vocab.light_colours[k].profile, w);
  return n ? clamp(s / n, -1, 1) : 0;
}

// ------------------------------------------------------------------ dataset-derived articulation (05 PROJECT, Choreographic Explorer)
async function segPose(id) {
  if (CH.pose[id] === undefined) { CH.pose[id] = null; try { CH.pose[id] = await api('/api/choreo/pose?seg=' + id); redraw(); } catch (e) { CH.pose[id] = {error: e.message}; } }
  return CH.pose[id];
}
function drawSegmentPose(c, sample, color) {
  const d = CH.pose[sample.seg]; if (d === undefined) segPose(sample.seg);
  if (!d || d.error || !d.frames.length) return false;
  const [x, w, h] = fit(c), fr = d.frames, t0 = fr[0].t, dur = fr.at(-1).t - t0 || 1, tt = t0 + (sample.segT % dur);
  let i = 0; while (i < fr.length - 1 && fr[i + 1].t <= tt) i++; const f = fr[i], L = f.lm, ar = d.video.width / d.video.height;
  // local articulation: landmarks centred on the hip midpoint, scaled by torso length (global stage position is NOT taken from video)
  const hip = [(L[23][0] + L[24][0]) / 2 * ar, (L[23][1] + L[24][1]) / 2], sh = [(L[11][0] + L[12][0]) / 2 * ar, (L[11][1] + L[12][1]) / 2];
  const torso = Math.hypot(sh[0] - hip[0], sh[1] - hip[1]) || 0.1, sc = Math.min(w, h) * 0.2 / torso, gx = w / 2, gy = h * 0.58;
  const pt = k => [gx + (L[k][0] * ar - hip[0]) * sc, gy + (L[k][1] - hip[1]) * sc];
  const url = `/api/choreo/frame?video=${d.video_id}&f=${f.f}`, im = CH.frames[url] || (CH.frames[url] = img(url));
  if (im.naturalWidth) { const tw = 74, th = tw / ar; x.globalAlpha = 0.7; x.drawImage(im, w - tw - 4, h - th - 16, tw, th); x.globalAlpha = 1; }
  x.strokeStyle = '#333'; x.beginPath(); x.moveTo(0, gy + 2.2 * torso * sc); x.lineTo(w, gy + 2.2 * torso * sc); x.stroke();
  x.lineCap = 'round';
  for (const [a, b] of POSE_EDGES) { const v = Math.min(L[a][2], L[b][2]); x.strokeStyle = v > 0.5 ? color : color + '44'; x.lineWidth = 4; x.beginPath(); x.moveTo(...pt(a)); x.lineTo(...pt(b)); x.stroke(); }
  const [hx, hy] = pt(0); x.fillStyle = color; x.beginPath(); x.arc(hx, hy, 0.18 * torso * sc, 0, 7); x.fill();
  x.fillStyle = '#c8f06f'; x.font = 'bold 10px Consolas'; x.fillText(`DATASET · ${sample.sub ? sample.sub : (FAMILIES[sample.fam]?.label || '') + ' family (fallback)'}${sample.col ? ' · ' + sample.col : ''} · MediaPipe 2D`, 6, 13);
  x.fillStyle = '#9a978f'; x.font = '10px Consolas'; x.fillText(`${d.segment_id} · frame ${f.f} · conf ${f.conf}`, 6, 26);
  x.fillStyle = '#e8e6e0'; x.font = 'bold 11px Consolas'; x.fillText(`${sample.ia ? termLabel(sample.ia) : sample.act}${sample.inf && sample.inf.startsWith('E') ? ' · ' + sample.inf : ''}${sample.z ? ` · level ${sample.z.toFixed(2)} m` : ''}`, 6, 40);
  x.fillStyle = '#9a978f'; x.font = '10px Consolas'; x.fillText((d.labels.movement.slice(0, 3).map(termLabel).join(', ') || '—') + ' | ' + ((d.labels.quality || []).slice(0, 2).map(termLabel).join(', ') || '—'), 6, h - 4);
  drawOrientation(x, w - 26, 26, sample);
  return true;
}
function drawOrientation(x, cx, cy, s) {             // top-view glyph: stage heading (arrow) + body facing (shoulder line)
  x.strokeStyle = '#444'; x.lineWidth = 1; x.beginPath(); x.arc(cx, cy, 16, 0, 7); x.stroke();
  x.strokeStyle = '#9a978f'; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(s.h) * 14, cy + Math.sin(s.h) * 14); x.stroke();
  const f = s.face ?? s.h; x.strokeStyle = '#fff'; x.lineWidth = 3; x.beginPath(); x.moveTo(cx - Math.sin(f) * 9, cy + Math.cos(f) * 9); x.lineTo(cx + Math.sin(f) * 9, cy - Math.cos(f) * 9); x.stroke();
  x.fillStyle = '#fff'; x.beginPath(); x.arc(cx + Math.cos(f) * 5, cy + Math.sin(f) * 5, 2, 0, 7); x.fill();
}

// ------------------------------------------------------------------ source ambience in 05 PROJECT (active sources only, gain by proximity)
function ambience(p, pos) {
  if (!p || !S.sensory || !S.master?.sound) { Object.values(CH.audio).forEach(a => a.pause()); return; }
  if (previewAudio) { previewAudio.pause(); previewAudio = null; }                 // never two copies of a recording
  for (const s of S.sensory.sounds) {
    const k = s.id + ':' + s.category;
    if (!isActive(s) || !S.models?.sounds?.[s.category]?.present) { Object.keys(CH.audio).filter(q => q.startsWith(s.id + ':')).forEach(q => CH.audio[q].pause()); continue; }
    let a = CH.audio[k];
    if (!a) { Object.keys(CH.audio).filter(q => q.startsWith(s.id + ':')).forEach(q => { CH.audio[q].pause(); delete CH.audio[q]; }); a = CH.audio[k] = new Audio('/api/sound?cat=' + s.category); a.loop = true; a.preload = 'auto'; }
    if (pos != null) { const d = a.duration; try { a.currentTime = isFinite(d) && d > 0 ? pos % d : pos; } catch (e) {} }   // seek / restart move the audio with the animation
    a.volume = clamp(0.9 / (1 + (dist(p, SRCPOS[s.pos]) / 4) ** 2), 0, 1); if (a.paused) a.play().catch(() => {});
  }
}
