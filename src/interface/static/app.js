/* THE BODY AS A SCENOGRAPHER — seven-stage research instrument (no external libraries).
   Functional roles: Archive Curator (01) · Spatial Analyzer (02–03) · Motion Interpreter (04–05) · Geometry Executor (06–07).
   Geometry pipeline: SAM 2.1 mask -> contour rings (outers + holes) -> 2.5D silhouette slab (designer depth/scale)
   -> rasterised footprint (blocked / pass beneath / membrane / climbable) -> agents -> rule-based slab transformations. */
'use strict';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const W = 20, H = 14, START = [1.2, 7], GOAL = [18.8, 7];
const AFF = {
  pass_through:     {label: 'pass through',     color: '#7fd1c7', fam: 'boundary_permeability'},
  conceals:         {label: 'conceals',         color: '#a48cf0', fam: 'boundary_permeability'},
  obstructs:        {label: 'obstructs',        color: '#d9774a', fam: 'obstacle_negotiation'},
  invites_circling: {label: 'invites circling', color: '#e8d35a', fam: 'obstacle_negotiation'},
  pass_beneath:     {label: 'pass beneath',     color: '#6fa8ff', fam: 'threshold_invitation'},
  invites_pausing:  {label: 'invites pausing',  color: '#9ad06a', fam: 'threshold_invitation'}};
const FAM = {boundary_permeability: 'Boundary & Permeability', obstacle_negotiation: 'Obstacle & Negotiation', threshold_invitation: 'Threshold & Invitation'};
const FAMC = {boundary_permeability: '#7fd1c7', obstacle_negotiation: '#d9774a', threshold_invitation: '#6fa8ff'};
const BODY = {arm_span_m: 1.75, stature_m: 1.75, note: 'ASSUMED body parameters of the simulated performers (not measured)'};
const PERSONA = {};          // the two experimental personalities, loaded from config/personalities/*.json (behaviour.js)
const S = {session: 'S' + new Date().toISOString().slice(0, 10).replace(/-/g, '') + '-' + Math.random().toString(36).slice(2, 6),
  archive: null, models: null, analysis: null, motion: null, poseData: {}, pinned: [], elemPins: {}, fragments: [], elements: [], family: null, runs: null, runsBase: null,
  master: {light: true, sound: true}, vis: {goal: true, choreo: true}, generated: null, world: null, sensory: null, sem: null, cat: null};
// any change of fragments, element types, movements or source configuration invalidates earlier runs (they must not keep influencing)
// SENSORY CONFIGURATION — one shared source of truth, edited ONLY in 02 EXTRACT: S.sensory.lights / S.sensory.sounds (activation,
// colour, category, position) and S.master (Lighting / Sound ON-OFF). Every later stage reads it; none keeps its own copy.
function stale(why) { if (S.runsBase || S.generated) status(`${why || 'Conditions changed'} — earlier performance and architecture cleared: run 04 PERFORM again.`); S.runs = S.runsBase = S.generated = null; }
function setMaster(k, on) { S.master[k] = !!on; stale(`${k === 'light' ? 'Lighting' : 'Sound'} ${on ? 'ON' : 'OFF'} (02 Extract)`); if (typeof syncAudio === 'function') syncAudio(false); if (stage === 'extract') renderFrags(); }
function sensorySummary() {                     // read-only description of the configuration made in 02 EXTRACT
  if (!S.sensory || !CH.vocab) return ''; const LC = CH.vocab.light_colours, SC = CH.vocab.sound_categories;
  const ls = S.sensory.lights.filter(isActive).map(l => `${l.id} ${LC[l.colour]?.label || l.colour}`), ss = S.sensory.sounds.filter(isActive).map(s => `${s.id} ${SC[s.category]?.label || s.category}`);
  return `Lighting ${S.master.light ? 'ON' : 'OFF'}${S.master.light ? ` · ${ls.join(', ') || 'no active light'}` : ''} | Sound ${S.master.sound ? 'ON' : 'OFF'}${S.master.sound ? ` · ${ss.join(', ') || 'no active sound'}` : ''}`;
}

// ------------------------------------------------------------------ utilities
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const status = t => { $('#status').textContent = t; };
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
async function api(path, body) {
  const r = await fetch(path, body ? {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)} : {});
  const j = await r.json(); if (j.error) throw new Error(j.error); return j;
}
const IMG = {};
function img(url) { if (!IMG[url]) { const i = new Image(); i.onload = () => redraw(); i.src = url; IMG[url] = i; } return IMG[url]; }
function fit(c) {
  const d = devicePixelRatio || 1, w = c.clientWidth, h = c.clientHeight;
  if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); }
  const x = c.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h); x._dpr = d; return [x, w, h];
}
function orient(u, v, w) { return Math.sign((v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0])); }
const frag = id => S.fragments.find(f => f.fragment_id === id);
const itemOf = id => S.archive && [...S.archive.AOS, ...S.archive.COS, ...S.archive.ASC, ...(S.archive.IDE || [])].find(a => a.item_id === id);
const rot2 = (v, a) => [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a)];

// ------------------------------------------------------------------ navigation
let stage = 'select';
const enter = {select: renderGrid, extract: renderExtract, compose: enterCompose, perform: enterPerform, project: enterProject, generate: () => enterGenerate(), compare: () => enterCompare()};   // 06/07 live in studio.js
const draws = {extract: () => drawX(), compose: () => drawCompose(), perform: () => drawPerform(), project: () => drawProject(), generate: () => drawGenerate(), compare: () => drawCompare()};
function go(s) { if (stage === 'project' && s !== 'project' && J.playing) playSet(false); stage = s; $$('#stages button').forEach(b => b.classList.toggle('on', b.dataset.stage === s)); $$('.stage').forEach(x => x.classList.toggle('on', x.id === s)); enter[s](); }
let rq = 0; function redraw() { if (rq) return; rq = requestAnimationFrame(() => { rq = 0; draws[stage] && draws[stage](); }); }
$$('#stages button').forEach(b => b.onclick = () => go(b.dataset.stage));
window.addEventListener('resize', redraw);

// ------------------------------------------------------------------ 01 SELECT (Archive Curator)
async function init() {
  $('#sessionId').textContent = S.session; status('Loading…');
  S.archive = await api('/api/archive'); S.models = await api('/api/models'); S.analysis = await api('/api/analysis');
  await initSensory(); await loadPersonalities();
  const a = S.archive;
  $('#samLabel').textContent = S.models.sam_family || 'SAM';
  renderCats(); status(''); renderGrid();
}
const curDs = () => 'IDE';                             // Immersive Design Elements is the only image dataset of the interface
const hasIndex = () => S.analysis?.clip_index_ide;
const aosImages = () => (S.archive.IDE || []).filter(x => x.mime.startsWith('image'));
function renderCats() {                              // semantic categories = the element categories of the shared vocabulary
  if (!CH.vocab) return;
  $('#catChips').innerHTML = Object.entries(CH.vocab.element_types).map(([k, c]) => `<span class="chip ${S.cat === k ? 'on' : ''}" data-cat="${k}">${c.label}</span>`).join('');
  $$('#catChips [data-cat]').forEach(c => c.onclick = () => categorySearch(S.cat === c.dataset.cat ? null : c.dataset.cat));
  $('#semInfo').textContent = hasIndex() ? '' : 'visual index missing for this dataset — text filter only';
}
function renderGrid() {
  if (!S.archive) return;
  const q = $('#search').value.toLowerCase(), only = $('#pinnedOnly').checked, g = $('#grid'); g.innerHTML = '';
  const list = S.sem ? aosImages().filter(it => S.sem[it.item_id] != null).sort((a, b) => S.sem[b.item_id] - S.sem[a.item_id]) : aosImages();
  for (const it of list) {
    const on = S.pinned.includes(it.item_id), np = (S.elemPins[it.item_id] || []).length;
    if (only && !on) continue;
    if (q && !S.sem && !(it.title + ' ' + it.creator + ' ' + it.item_id).toLowerCase().includes(q)) continue;
    const d = document.createElement('div'); d.className = 'card' + (on ? ' pinned' : ''); d.title = `${it.item_id} · ${it.title}`;
    d.innerHTML = `<img loading="lazy" src="/thumb?item=${it.item_id}">${on ? `<span class="pin">●${np ? ' ' + np : ''}</span>` : ''}<button class="pinEl" title="pin individual elements">◎</button>`;
    d.onclick = () => { const i = S.pinned.indexOf(it.item_id); i < 0 ? S.pinned.push(it.item_id) : S.pinned.splice(i, 1); renderGrid(); };
    d.querySelector('.pinEl').onclick = ev => { ev.stopPropagation(); openPinner(it); };
    g.appendChild(d);
  }
  $('#pinCount').textContent = `Pinned Images · ${String(S.pinned.length).padStart(2, '0')}`;
}
// element pins: normalised (u, v) image positions; each pin is passed to 02 EXTRACT as a positive SAM point prompt
function openPinner(it) {
  let ov = $('#pinner'); if (!ov) { ov = document.createElement('div'); ov.id = 'pinner'; document.body.appendChild(ov); }
  ov.hidden = false;
  ov.innerHTML = `<div class="pinBox"><div class="row"><b>${it.item_id}</b> <span class="small">${esc(it.title)}</span><span style="flex:1"></span><span class="small">click = add pin on an element · right-click = remove nearest pin</span><button id="pinDone" class="primary">Done</button></div><canvas id="pinCanvas" oncontextmenu="return false"></canvas></div>`;
  const im = img('/media?item=' + it.item_id), c = $('#pinCanvas'), pins = S.elemPins[it.item_id] = S.elemPins[it.item_id] || [];
  const draw = () => { const [x, w, h] = fit(c); if (!im.naturalWidth) { x.fillStyle = '#9a978f'; x.fillText('loading…', 10, 20); return setTimeout(draw, 100); }
    const s = Math.min(w / im.naturalWidth, h / im.naturalHeight), ox = (w - im.naturalWidth * s) / 2, oy = (h - im.naturalHeight * s) / 2; c._v = {s, ox, oy};
    x.drawImage(im, ox, oy, im.naturalWidth * s, im.naturalHeight * s);
    pins.forEach(([u, v], i) => { const a = ox + u * im.naturalWidth * s, b = oy + v * im.naturalHeight * s; x.fillStyle = '#e8b04a'; x.beginPath(); x.moveTo(a, b - 10); x.lineTo(a + 7, b); x.lineTo(a, b + 10); x.lineTo(a - 7, b); x.fill(); x.fillStyle = '#000'; x.font = 'bold 10px Consolas'; x.fillText(i + 1, a - 3, b + 4); }); };
  c.onmousedown = e => { const r = c.getBoundingClientRect(), v = c._v; if (!v) return; const u = (e.clientX - r.left - v.ox) / v.s / im.naturalWidth, w = (e.clientY - r.top - v.oy) / v.s / im.naturalHeight;
    if (e.button === 2) { if (pins.length) { let bi = 0; pins.forEach((p, i) => { if (Math.hypot(p[0] - u, p[1] - w) < Math.hypot(pins[bi][0] - u, pins[bi][1] - w)) bi = i; }); removePin(it.item_id, bi, true); } }
    else if (u >= 0 && u <= 1 && w >= 0 && w <= 1) { pins.push([+u.toFixed(4), +w.toFixed(4)]); if (!S.pinned.includes(it.item_id)) S.pinned.push(it.item_id); }
    draw(); };
  $('#pinDone').onclick = () => { ov.hidden = true; if (!pins.length) delete S.elemPins[it.item_id]; renderGrid(); };
  draw();
}
let semT = 0;
async function semanticSearch() {                     // free text → CLIP text-image similarity over the cached index of the dataset
  const q = $('#search').value.trim(); S.cat = null; renderCats(); if (!q) { S.sem = null; $('#semInfo').textContent = ''; return renderGrid(); }
  try { const r = await api(`/api/search?q=${encodeURIComponent(q)}&k=48&ds=${curDs()}`); S.sem = Object.fromEntries(r.map(x => [x.item_id, x.score]));
    $('#semInfo').textContent = `“${q}” · ${r.length} most similar (CLIP, model-inferred)`; }
  catch (e) { S.sem = null; $('#semInfo').textContent = 'visual search unavailable: ' + e.message; }
  renderGrid();
}
async function categorySearch(cat) {                  // category → the designer's IDE category folder (dataset map); CLIP only if no folder exists
  S.cat = cat; $('#search').value = ''; renderCats(); if (!cat) { S.sem = null; $('#semInfo').textContent = ''; return renderGrid(); }
  const inFolder = aosImages().filter(it => (it.categories || []).includes(cat));
  if (inFolder.length) { S.sem = Object.fromEntries(inFolder.map((it, i) => [it.item_id, 1 - i * 1e-4]));
    $('#semInfo').textContent = `${CH.vocab.element_types[cat].label} · ${inFolder.length} images (designer folder “${CH.map?.categories?.[cat]?.ide_folder || cat}”)`; return renderGrid(); }
  try { const r = await api(`/api/search?cat=${cat}&ds=${curDs()}`); S.sem = Object.fromEntries(r.map(x => [x.item_id, x.score]));
    $('#semInfo').textContent = `${CH.vocab.element_types[cat].label} · ${r.length} images (CLIP zero-shot, model-inferred)`; }
  catch (e) { S.sem = null; $('#semInfo').textContent = 'category search unavailable: ' + e.message; }
  renderGrid();
}
$('#search').oninput = () => { if (hasIndex()) { clearTimeout(semT); semT = setTimeout(semanticSearch, 400); } else { S.sem = null; renderGrid(); } };
$('#pinnedOnly').onchange = renderGrid;

// ------------------------------------------------------------------ 02 EXTRACT (Spatial Analyzer: SAM 2.1 preview -> refine -> confirm)
const X = {item: null, img: null, view: null, drag: null, boxes: [], busy: null, pts: [], lbl: [], box: null, rect: null, preview: null, ov: null, pin: null};
function selectX(id) { X.item = id; X.boxes = []; X.img = img('/media?item=' + id); clearPrompts(); if (id && id !== X.prepared) { X.prepared = id; api('/api/sam/prepare', {item_id: id}).catch(() => {}); } }   // SAM encodes while the designer looks
function clearPrompts() { X.pts = []; X.lbl = []; X.box = null; X.rect = null; X.preview = null; X.ov = null; X.pin = null; $('#maskInfo').innerHTML = ''; }
const xmode = () => document.querySelector('[name=xmode]:checked').value;
const pinsOf = id => S.elemPins[id] || [];
const pinUsed = (id, i) => S.fragments.some(f => f.source_item_id === id && f.pin === i);
async function usePin(i) {                       // the SELECT pin becomes the first positive point prompt
  if (!X.img.naturalWidth) await new Promise(r => { const t = () => X.img.naturalWidth ? r() : setTimeout(t, 50); t(); });
  const [u, v] = pinsOf(X.item)[i]; clearPrompts(); X.pin = i; X.pts = [[u * X.img.naturalWidth, v * X.img.naturalHeight]]; X.lbl = [1];
  renderPinList(); return runSegment();
}
function renderPinList() {
  const pins = pinsOf(X.item);
  $('#xpins').innerHTML = pins.length ? pins.map((_, i) => `<span class="pinTag ${X.pin === i ? 'on' : ''} ${pinUsed(X.item, i) ? 'done' : ''}"><button data-pin="${i}">◆${i + 1}${pinUsed(X.item, i) ? ' ✓' : ''}</button><button class="x" data-rmpin="${i}" title="remove pin">×</button></span>`).join('')
    : '<span class="small">No element pins — click points on the image.</span>';
  $$('#xpins [data-pin]').forEach(b => b.onclick = () => usePin(+b.dataset.pin));
  $$('#xpins [data-rmpin]').forEach(b => b.onclick = () => removePin(X.item, +b.dataset.rmpin));
}
// ---- removal with undo (pins, pinned images, fragments). Dataset images are never deleted; removal only edits the session.
let UNDO = null;
function showUndo(msg, restore) {
  UNDO = restore; $('#undoMsg').textContent = msg; $('#undoBar').hidden = false;
  clearTimeout(showUndo.t); showUndo.t = setTimeout(() => { $('#undoBar').hidden = true; UNDO = null; }, 9000);
}
$('#undoBtn').onclick = () => { if (UNDO) UNDO(); UNDO = null; $('#undoBar').hidden = true; afterRemoval(); };
function afterRemoval() { syncElements(); OCC.clear(); stale(); if (stage === 'extract') renderExtract(); else if (stage === 'select') renderGrid(); else redraw(); }
function removeFragment(f, quiet) {
  const i = S.fragments.indexOf(f); if (i < 0) return; const els = JSON.parse(JSON.stringify(S.elements));
  S.fragments.splice(i, 1); if (CH.openFrag === f.fragment_id) CH.openFrag = null;
  if (!quiet) { showUndo(`Removed ${f.fragment_id}`, () => { S.fragments.splice(i, 0, f); S.elements = els; }); afterRemoval(); }
}
function removePin(item, idx, fromPinner) {
  const pins = S.elemPins[item] || [], pin = pins[idx]; if (!pin) return;
  const gone = S.fragments.filter(f => f.source_item_id === item && f.pin === idx), shifted = S.fragments.filter(f => f.source_item_id === item && f.pin > idx);
  pins.splice(idx, 1); gone.forEach(f => removeFragment(f, true)); shifted.forEach(f => f.pin--); if (X.pin === idx) X.pin = null;
  showUndo(`Removed pin ◆${idx + 1}${gone.length ? ` and ${gone.map(f => f.fragment_id).join(', ')}` : ''}`, () => {
    (S.elemPins[item] = S.elemPins[item] || []).splice(idx, 0, pin); shifted.forEach(f => f.pin++); gone.forEach(f => S.fragments.push(f)); });
  if (!fromPinner) afterRemoval(); else { syncElements(); stale(); }
}
function removeImage(item) {
  const i = S.pinned.indexOf(item); if (i < 0) return; const pins = S.elemPins[item], gone = S.fragments.filter(f => f.source_item_id === item);
  S.pinned.splice(i, 1); delete S.elemPins[item]; gone.forEach(f => removeFragment(f, true)); if (X.item === item) X.item = null;
  showUndo(`Unpinned ${item}${gone.length ? ` and removed ${gone.length} fragment(s)` : ''}`, () => { S.pinned.splice(i, 0, item); if (pins) S.elemPins[item] = pins; gone.forEach(f => S.fragments.push(f)); });
  afterRemoval();
}
function renderExtract() {
  const s = $('#pinnedList'); s.innerHTML = '';
  if (X.item && !S.pinned.includes(X.item)) X.item = null;
  if (!X.item && S.pinned.length) selectX(S.pinned[0]);
  for (const id of S.pinned) { const sp = document.createElement('span'); sp.className = 'thumbX';
    sp.innerHTML = `<img src="/thumb?item=${id}" title="${id}${pinsOf(id).length ? ` · ${pinsOf(id).length} pins` : ''}" class="${id === X.item ? 'on' : ''}"><button class="x" title="unpin image">×</button>`;
    sp.querySelector('img').onclick = () => { selectX(id); renderExtract(); const k = pinsOf(id).findIndex((_, j) => !pinUsed(id, j)); if (k >= 0 && xmode() === 'sam' && S.models.sam.present) usePin(k); };
    sp.querySelector('.x').onclick = () => removeImage(id); s.appendChild(sp); }
  $('#xhint').style.display = X.item ? 'none' : '';
  const m = S.models;
  $('#modelInfo').innerHTML = `${m.sam_family || 'SAM'} · ${esc((m.sam.configured || '').split('/').pop())} · ${m.device || 'cpu'} ${m.sam.present ? '' : '· <b>weights missing → manual</b>'}${m.sam3 && !m.sam3.available ? `<br><span class="dim">SAM 3.1 not active: ${esc(m.sam3.reason)}</span>` : ''}`;
  if (X.item) renderPinList(); else $('#xpins').innerHTML = '';
  renderFrags(); drawX();
}
function view2img(px, py) { const v = X.view; return [(px - v.ox) / v.s, (py - v.oy) / v.s]; }
function drawX() {
  const [x, w, h] = fit($('#xcanvas'));
  if (!X.img || !X.img.naturalWidth) return;
  const iw = X.img.naturalWidth, ih = X.img.naturalHeight, s = Math.min((w - 20) / iw, (h - 20) / ih), ox = (w - iw * s) / 2, oy = (h - ih * s) / 2;
  X.view = {s, ox, oy}; x.drawImage(X.img, ox, oy, iw * s, ih * s);
  const ring = (g, r, col, width, dash) => { const [bx, by, bw, bh] = g.bbox_px; x.strokeStyle = col; x.lineWidth = width; x.setLineDash(dash || []); x.beginPath(); r.forEach(([u, v], i) => { const p = [ox + (bx + u * bw) * s, oy + (by + v * bh) * s]; i ? x.lineTo(...p) : x.moveTo(...p); }); x.closePath(); x.stroke(); x.setLineDash([]); };
  for (const f of S.fragments.filter(f => f.source_item_id === X.item && f.geometry)) { const fc = CH.vocab ? colOf(f.element_type) : AFF[f.affordance].color; for (const r of [...f.geometry.outers, ...f.geometry.holes]) ring(f.geometry, r, fc, 1.5, [5, 4]);
    const [bx, by] = f.geometry.bbox_px; x.fillStyle = fc; x.font = '11px Consolas'; x.fillText(f.fragment_id + ' (confirmed)', ox + bx * s + 3, oy + by * s + 12); }
  if (X.ov && X.ov.naturalWidth) x.drawImage(X.ov, ox, oy, iw * s, ih * s);
  if (X.preview) { const g = X.preview.geometry; g.outers.forEach(r => ring(g, r, '#ffd27a', 2.2)); g.holes.forEach(r => ring(g, r, '#4fe3ff', 2.2)); }
  for (const b of X.boxes) { x.strokeStyle = '#ffffff99'; x.setLineDash([4, 3]); x.lineWidth = 1; x.strokeRect(ox + b.box[0] * s, oy + b.box[1] * s, (b.box[2] - b.box[0]) * s, (b.box[3] - b.box[1]) * s); x.setLineDash([]); x.fillStyle = '#fff'; x.font = '10px Consolas'; x.fillText(`YOLO ${b.label} ${b.confidence}`, ox + b.box[0] * s + 2, oy + b.box[3] * s - 4); }
  const bx = X.box || X.rect && [X.rect[0], X.rect[1], X.rect[0] + X.rect[2], X.rect[1] + X.rect[3]];
  if (bx) { x.strokeStyle = '#e8b04a'; x.lineWidth = 1.5; x.strokeRect(ox + bx[0] * s, oy + bx[1] * s, (bx[2] - bx[0]) * s, (bx[3] - bx[1]) * s); }
  pinsOf(X.item).forEach(([u, v], i) => { const a = ox + u * iw * s, b = oy + v * ih * s; x.strokeStyle = pinUsed(X.item, i) ? '#9a978f' : '#e8b04a'; x.lineWidth = 2; x.beginPath(); x.moveTo(a, b - 12); x.lineTo(a + 8, b); x.lineTo(a, b + 12); x.lineTo(a - 8, b); x.closePath(); x.stroke(); x.fillStyle = x.strokeStyle; x.font = 'bold 10px Consolas'; x.fillText('◆' + (i + 1), a + 10, b - 8); });
  X.pts.forEach(([px, py], i) => { const a = ox + px * s, b = oy + py * s; x.fillStyle = X.lbl[i] ? '#3ddc84' : '#ff4d5e'; x.beginPath(); x.arc(a, b, 7, 0, 7); x.fill(); x.fillStyle = '#000'; x.font = 'bold 12px Consolas'; x.fillText(X.lbl[i] ? '+' : '−', a - 4, b + 4); });
  if (X.drag) { x.strokeStyle = '#e8b04a'; x.setLineDash([3, 3]); x.strokeRect(X.drag.x0, X.drag.y0, X.drag.x1 - X.drag.x0, X.drag.y1 - X.drag.y0); x.setLineDash([]); }
  if (X.busy) { x.fillStyle = '#000a'; x.fillRect(0, 0, w, 34); x.fillStyle = '#e8b04a'; x.font = '13px Consolas'; x.fillText(X.busy, 14, 22); }
}
$('#xcanvas').onmousedown = e => { if (!X.view || X.busy) return; const r = e.target.getBoundingClientRect(); X.drag = {x0: e.clientX - r.left, y0: e.clientY - r.top, x1: e.clientX - r.left, y1: e.clientY - r.top, btn: e.button, alt: e.altKey, ctrl: e.ctrlKey}; };
$('#xcanvas').onmousemove = e => { if (!X.drag) return; const r = e.target.getBoundingClientRect(); X.drag.x1 = e.clientX - r.left; X.drag.y1 = e.clientY - r.top; drawX(); };
$('#xcanvas').onmouseup = e => {
  const d = X.drag; X.drag = null; if (!d) return;
  const [a, b] = view2img(d.x0, d.y0), [c, f] = view2img(d.x1, d.y1);
  const moved = Math.hypot(d.x1 - d.x0, d.y1 - d.y0) > 6;
  if (xmode() === 'manual') { if (moved) { X.rect = [Math.min(a, c), Math.min(b, f), Math.abs(c - a), Math.abs(f - b)]; runSegment(); } else drawX(); return; }
  if (moved) X.box = [Math.min(a, c), Math.min(b, f), Math.max(a, c), Math.max(b, f)];
  else if (d.ctrl) { const hit = X.boxes.find(q => a >= q.box[0] && a <= q.box[2] && b >= q.box[1] && b <= q.box[3]); if (!hit) return drawX(); X.box = hit.box; }
  else { X.pts.push([a, b]); X.lbl.push(d.btn === 2 || d.alt ? 0 : 1); }
  runSegment();
};
async function runSegment() {
  const body = {session: S.session, item_id: X.item};
  if (xmode() === 'manual') Object.assign(body, {mode: 'manual', rect: X.rect});
  else { if (!X.pts.length && !X.box) return drawX(); Object.assign(body, {mode: 'sam', points: X.pts.length ? X.pts : null, labels: X.pts.length ? X.lbl : null, box: X.box}); }
  const sn = S.models.sam_family || 'SAM';
  X.busy = body.mode === 'sam' ? (X.preview ? sn + ' refining…' : sn + ' encoding image (first prompt is slow on CPU, then fast)…') : 'Manual rectangle…'; drawX();
  try {
    const r = await api('/api/segment', body); X.preview = r; const ov = new Image(); ov.onload = () => drawX(); ov.src = r.overlay; X.ov = ov;
    const g = r.geometry;
    $('#maskInfo').innerHTML = `<b>Preview</b> (${r.method}${r.model.seconds != null ? ', ' + r.model.seconds + ' s' : ''}): ${g.outers.length} contour(s), <span style="color:#4fe3ff">${g.holes.length} hole(s)</span>, ${g.vertices} vertices, ${r.area_px.toLocaleString()} px.<br>Refine with + / − points or a box, then <b>Confirm</b>.`;
  } catch (err) { status('Segmentation failed: ' + err.message); }
  X.busy = null; drawX();
}
$('#clearBtn').onclick = () => { clearPrompts(); drawX(); };
$('#confirmBtn').onclick = () => confirmFragment();
async function confirmFragment() {
  if (!X.preview) return status('Nothing to confirm — segment first.');
  X.busy = 'Saving cutout, mask, contours and provenance…'; drawX();
  try {
    const f = await api('/api/extract', {session: S.session, item_id: X.item, pin: X.pin});
    f.affordance = f.suggested_affordance; f.affordance_set_by = 'rule suggestion (unchanged)'; if (CH.vocab) initFragmentSensory(f); S.fragments.push(f);
    CH.openFrag = f.fragment_id; stale();
    status(`${f.fragment_id} confirmed (${f.method}) · type ${SUB(f.element_type).label}: ${f.element_type_rule}`);
    clearPrompts();
  } catch (err) { status('Confirm failed: ' + err.message); }
  X.busy = null; renderExtract(); return S.fragments.at(-1);
}
$('#yoloBtn').onclick = async () => {
  if (!X.item) return; X.busy = 'YOLO26n detecting…'; drawX();
  try { const r = await api('/api/detect', {item_id: X.item}); X.boxes = r.boxes; status(r.available ? `YOLO26n: ${r.boxes.length} boxes. ${r.caveat}` : 'YOLO unavailable: ' + r.reason); }
  catch (err) { status(err.message); }
  X.busy = null; drawX();
};
function renderFrags() {                         // right panel: Fragments · Light · Sound
  const L = $('#fragList'), tab = CH.fragTab, on = k => [...S.sensory[k]].filter(s => s.active).length;
  L.innerHTML = `<div class="tabs">${[['spatial', `Fragments · ${S.fragments.length}`], ['light', `Light · ${on('lights')}/4`], ['sound', `Sound · ${on('sounds')}/4`]].map(([k, l]) => `<button data-tab="${k}" class="${tab === k ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  $$('#fragList [data-tab]').forEach(b => b.onclick = () => { CH.fragTab = b.dataset.tab; renderFrags(); });
  if (tab === 'light' || tab === 'sound') { const k = tab === 'light' ? 'light' : 'sound', d = document.createElement('div');
    d.innerHTML = `<div class="row master"><button class="tog ${S.master[k] ? 'on' : ''}" data-master="${k}" title="${k === 'light' ? 'Lighting ON: active light colours modulate the choreography inside their cones. OFF: no colour influence (settings kept, inert).' : 'Sound ON: active sound sources turn the performers (direction / orientation only) and are audible during playback. OFF: no orientation influence, no audio (settings kept, inert).'}">${k === 'light' ? 'Lighting' : 'Sound'} ${S.master[k] ? 'ON' : 'OFF'}</button></div>`
      + `<div class="${S.master[k] ? '' : 'inert'}">${tab === 'light' ? lightPanelHTML() : soundPanelHTML()}</div><div class="small dim">The only place where light and sound are configured. 03–07 use this configuration; changing it clears earlier performances and architecture.</div>`;
    L.appendChild(d); bindSourcePanels(d, renderFrags); d.querySelector('[data-master]').onclick = () => setMaster(k, !S.master[k]); return; }
  if (!S.fragments.length) L.insertAdjacentHTML('beforeend', '<div class="small">No fragments yet.</div>');
  S.fragments.forEach(f => {
    initFragmentSensory(f);
    const d = document.createElement('div'); d.className = 'fc' + (CH.openFrag === f.fragment_id ? ' open' : '');
    d.innerHTML = fragCardHTML(f);
    d.querySelector('[data-del]').onclick = ev => { ev.stopPropagation(); removeFragment(f); };
    bindFragCard(d, f, () => { renderFrags(); drawX(); });
    L.appendChild(d);
  });
}

// ------------------------------------------------------------------ 2.5D silhouette geometry
const RECT = {outers: [[[0, 0], [1, 0], [1, 1], [0, 1]]], holes: [], legacy: true};
const fragGeom = f => f && f.geometry && f.geometry.outers && f.geometry.outers.length ? f.geometry : RECT;
// local coordinates (a, b) in metres: a along the element axis; b = height (elevation) or along the normal (plan)
function localRings(e) { const g = fragGeom(frag(e.frag)); return [...g.outers, ...g.holes].map(r => r.map(([u, v]) => e.place === 'plan' ? [u * e.width, v * e.height] : [u * e.width, (1 - v) * e.height])); }
function frame2(e) {
  const c = Math.cos(e.rot), s = Math.sin(e.rot), A = [c, s], N = [-s, c];
  const O = e.place === 'plan' ? [e.x - A[0] * e.width / 2 - N[0] * e.height / 2, e.y - A[1] * e.width / 2 - N[1] * e.height / 2] : [e.x - A[0] * e.width / 2, e.y - A[1] * e.width / 2];
  return {O, A, N};
}
function rasterRings(rings, r) {                    // even-odd raster of local rings; occ[jb*cw+i], jb counted from b = 0 upwards
  let ma = 0.01, mb = 0.01; rings.forEach(R => R.forEach(([a, b]) => { ma = Math.max(ma, a); mb = Math.max(mb, b); }));
  const cw = Math.min(800, Math.ceil(ma / r)), ch = Math.min(800, Math.ceil(mb / r)), cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
  const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.beginPath();
  for (const R of rings) { R.forEach(([a, b], i) => i ? x.lineTo(a / r, ch - b / r) : x.moveTo(a / r, ch - b / r)); x.closePath(); }
  x.fill('evenodd'); const d = x.getImageData(0, 0, cw, ch).data, occ = new Uint8Array(cw * ch);
  for (let y = 0; y < ch; y++) for (let i = 0; i < cw; i++) occ[(ch - 1 - y) * cw + i] = d[(y * cw + i) * 4 + 3] > 127 ? 1 : 0;
  return {cw, ch, r, occ};
}
const T = {FREE: 0, SOLID: 1, BENEATH: 2, MEMBRANE: 3, LOW: 4}, PRI = [0, 5, 1, 4, 2], TNAME = ['free', 'blocked', 'beneath', 'membrane', 'climbable'];
const OCC = new Map();
function occupancy(e) {
  const key = [e.frag, e.width, e.height, e.place, e.climb].join('|'); if (OCC.has(key)) return OCC.get(key);
  const R = rasterRings(localRings(e), 0.05); R.cols = [];
  if (e.place !== 'plan') for (let i = 0; i < R.cw; i++) {      // column profile of the silhouette = what a body meets at this position
    let top = -1, bmin = 1e9, nu = 0, fu = 0, nl = 0, fl = 0;
    for (let j = 0; j < R.ch; j++) { const b = (j + 0.5) * R.r, f = R.occ[j * R.cw + i]; if (f) { top = Math.max(top, b + R.r / 2); bmin = Math.min(bmin, b - R.r / 2); }
      if (b < 0.6) { nl++; fl += f; } else if (b < 1.8) { nu++; fu += f; } }
    let t = T.FREE, clear = 99;
    if (top < 0) t = T.FREE;
    else if (e.climb && top <= 3.2 && bmin < 0.15) t = T.LOW;
    else if (nu && fu / nu > 0.15) t = T.SOLID;
    else if (nl && fl / nl > 0.3) t = T.LOW;
    else if (bmin >= 1.2) { t = T.BENEATH; clear = bmin; }
    else t = T.SOLID;
    R.cols.push({t, clear: +clear.toFixed(2), top: +Math.max(0, top).toFixed(2)});
  }
  OCC.set(key, R); return R;
}
const G = 0.2, GX = Math.round(W / G), GY = Math.round(H / G);
const cellK = p => clamp(Math.floor(p[1] / G), 0, GY - 1) * GX + clamp(Math.floor(p[0] / G), 0, GX - 1);
function rasterWorld() {                            // plan footprint of every fragment, derived from its silhouette
  const N = GX * GY, type = new Uint8Array(N), owner = new Int16Array(N).fill(-1), clear = new Float32Array(N).fill(99), z = new Float32Array(N);
  S.elements.forEach((e, ei) => {
    if (e.type && e.place !== 'plan' && CH.vocab) {   // 2D interpretive footprint of the element subtype (03 COMPOSE)
      const rings = footprintWorld(e), xs = rings.flat().map(q => q[0]), ys = rings.flat().map(q => q[1]);
      for (let j = clamp(Math.floor(Math.min(...ys) / G), 0, GY - 1); j <= clamp(Math.ceil(Math.max(...ys) / G), 0, GY - 1); j++)
        for (let i = clamp(Math.floor(Math.min(...xs) / G), 0, GX - 1); i <= clamp(Math.ceil(Math.max(...xs) / G), 0, GX - 1); i++) {
          const c = [(i + 0.5) * G, (j + 0.5) * G]; if (!inRings(rings, c)) continue;
          const cell = footprintCell(e, c), t = cell.t, k = j * GX + i;
          if (PRI[t] > PRI[type[k]]) { type[k] = t; owner[k] = ei; clear[k] = cell.clear ?? 99; z[k] = cell.z || 0; }
        }
      return;
    }
    const o = occupancy(e), {O, A, N: Nn} = frame2(e), hd = Math.max(e.depth / 2, 0.16);
    const cs = e.place === 'plan' ? [[0, 0], [e.width, 0], [e.width, e.height], [0, e.height]] : [[0, -hd], [e.width, -hd], [e.width, hd], [0, hd]];
    const P = cs.map(([a, n]) => [O[0] + A[0] * a + Nn[0] * n, O[1] + A[1] * a + Nn[1] * n]);
    const i0 = clamp(Math.floor(Math.min(...P.map(p => p[0])) / G), 0, GX - 1), i1 = clamp(Math.ceil(Math.max(...P.map(p => p[0])) / G), 0, GX - 1);
    const j0 = clamp(Math.floor(Math.min(...P.map(p => p[1])) / G), 0, GY - 1), j1 = clamp(Math.ceil(Math.max(...P.map(p => p[1])) / G), 0, GY - 1);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const dx = (i + 0.5) * G - O[0], dy = (j + 0.5) * G - O[1], a = dx * A[0] + dy * A[1], n = dx * Nn[0] + dy * Nn[1];
      let t, cl = 99, zz = 0;
      if (e.place === 'plan') { if (a < 0 || a > e.width || n < 0 || n > e.height) continue; if (!o.occ[Math.min(o.ch - 1, n / o.r | 0) * o.cw + Math.min(o.cw - 1, a / o.r | 0)]) continue; t = e.depth <= 0.5 ? T.LOW : T.SOLID; zz = e.depth; }
      else { if (a < 0 || a > e.width || Math.abs(n) > hd) continue; const col = o.cols[Math.min(o.cw - 1, a / o.r | 0)]; t = col.t; cl = col.clear; zz = col.top; if (!t) continue; }
      if (t === T.SOLID && e.aff === 'pass_through') t = T.MEMBRANE;
      const k = j * GX + i; if (PRI[t] > PRI[type[k]]) { type[k] = t; owner[k] = ei; clear[k] = cl; z[k] = zz; }
    }
  });
  return S.world = {type, owner, clear, z};
}
function fields(Wd) {
  const N = GX * GY, NB = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
  Wd.dist = S.elements.map((e, ei) => {              // chamfer distance (m) to each fragment's footprint
    const d = new Float32Array(N).fill(1e4); for (let k = 0; k < N; k++) if (Wd.owner[k] === ei && Wd.type[k]) d[k] = 0;
    for (const pass of [1, -1]) for (let jj = 0; jj < GY; jj++) for (let ii = 0; ii < GX; ii++) {
      const j = pass > 0 ? jj : GY - 1 - jj, i = pass > 0 ? ii : GX - 1 - ii, k = j * GX + i;
      for (const [di, dj, l] of pass > 0 ? [[-1, 0, 1], [-1, -1, 1.414], [0, -1, 1], [1, -1, 1.414]] : [[1, 0, 1], [1, 1, 1.414], [0, 1, 1], [-1, 1, 1.414]]) {
        const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= GX || b >= GY) continue; const v = d[b * GX + a] + l * G; if (v < d[k]) d[k] = v; }
    }
    return d;
  });
  const cost = new Float32Array(N);
  for (let k = 0; k < N; k++) { const t = Wd.type[k], e = S.elements[Wd.owner[k]]; cost[k] = t === T.SOLID ? Infinity : t === T.MEMBRANE ? 1 + 2 * (1 - e.perm) : t === T.LOW ? 1.8 : t === T.BENEATH && Wd.clear[k] < 1 ? 3.5 : t === T.BENEATH && Wd.clear[k] < 1.9 ? 1.4 : 1; }
  const D = new Float32Array(N).fill(Infinity), heap = [];
  const push = it => { heap.push(it); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  const g0 = cellK(GOAL); D[g0] = 0; push([0, g0]);
  while (heap.length) { const [d, k] = pop(); if (d > D[k]) continue; const i = k % GX, j = (k / GX) | 0;
    for (const [di, dj, l] of NB) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= GX || b >= GY) continue; const kk = b * GX + a; if (cost[kk] === Infinity) continue; const nd = Math.fround(d + l * G * (cost[kk] + (isFinite(cost[k]) ? cost[k] : 1)) / 2); if (nd < D[kk]) { D[kk] = nd; push([nd, kk]); } } }
  Wd.goal = D; Wd.cost = cost; return Wd;
}
const fieldAt = (Wd, p) => { const v = Wd.goal[cellK(p)]; return isFinite(v) ? v : 1e3; };

// ------------------------------------------------------------------ 03 COMPOSE
function elementFromFrag(f, i, n) {
  const g = fragGeom(f), ratio = g.aspect_h_over_w || f.measured_features.bbox[3] / f.measured_features.bbox[2], aff = f.affordance;
  const H0 = {pass_beneath: 3.2, obstructs: 2.6, conceals: 2.4, pass_through: 3.0, invites_pausing: 1.6, invites_circling: 3.0}[aff];
  let height = H0, width = H0 / ratio; if (width > 8) { width = 8; height = 8 * ratio; }
  const across = ['obstructs', 'conceals', 'pass_through', 'pass_beneath'].includes(aff);
  return {id: '', frag: f.fragment_id, item: f.source_item_id, aff, place: 'elevation', climb: false, layer: i,
    x: n > 1 ? 4.5 + i * 11 / (n - 1) : 10, y: 7 + (i % 2 ? -1 : 1) * (i % 3) * 1.8, rot: across ? Math.PI / 2 : 0,
    width: +width.toFixed(2), height: +height.toFixed(2),
    depth: {pass_through: 0.05, conceals: 0.15, obstructs: 0.4, pass_beneath: 0.5, invites_pausing: 1.2, invites_circling: 0.8}[aff],
    perm: +clamp(f.measured_features.porosity * 2 + (1 - f.measured_features.fill_ratio) * 0.7, 0.05, 0.95).toFixed(2),
    derivation: `proportion from the SAM mask (h/w ${(+ratio).toFixed(3)}); physical height ${H0} m is a designer ASSUMPTION; depth is a designer parameter`};
}
function syncElements(force) {
  if (force) S.elements = [];
  S.elements = S.elements.filter(e => frag(e.frag));
  S.fragments.forEach((f, i) => { let e = S.elements.find(e => e.frag === f.fragment_id); if (!e) S.elements.push(e = elementFromFrag(f, i, S.fragments.length)); e.aff = f.affordance;
    if (CH.vocab) { initFragmentSensory(f); const ch = e.typeFrom !== f.element_type; if (ch) { e.type = f.element_type; e.typeFrom = f.element_type; } elementDefaults(e, f, ch); } });
  S.elements.forEach((e, i) => e.id = 'E' + (i + 1));
}
function family() {
  const w = {boundary_permeability: 0, obstacle_negotiation: 0, threshold_invitation: 0};
  S.elements.forEach(e => w[AFF[e.aff].fam] += e.width * e.height);
  const tot = Object.values(w).reduce((a, b) => a + b, 0) || 1;
  return S.family = {weights: Object.fromEntries(Object.entries(w).map(([k, v]) => [k, +(v / tot).toFixed(3)])),
    dominant: S.elements.length ? Object.keys(w).sort((a, b) => w[b] - w[a])[0] : null, basis: 'share of silhouette frame area per mechanism family of its affordance'};
}
function planView(w, h) { const s = Math.min((w - 30) / W, (h - 30) / H); return {s, ox: (w - W * s) / 2, oy: (h - H * s) / 2}; }
const P = (v, x, y) => [v.ox + x * v.s, v.oy + y * v.s];
const TCOL = t => [null, null, '#6fa8ff66', '#7fd1c766', '#c9b27acc'][t];
function drawPlan(x, v, opt = {}) {
  x.fillStyle = '#101215'; x.fillRect(v.ox, v.oy, W * v.s, H * v.s); x.strokeStyle = '#1b1e22'; x.lineWidth = 1;
  for (let i = 0; i <= W; i++) { x.beginPath(); x.moveTo(...P(v, i, 0)); x.lineTo(...P(v, i, H)); x.stroke(); }
  for (let j = 0; j <= H; j++) { x.beginPath(); x.moveTo(...P(v, 0, j)); x.lineTo(...P(v, W, j)); x.stroke(); }
  x.font = '11px Consolas';
  drawSources(x, v, {faint: opt.folded === 'faint', effective: true});
  for (const [p, l] of [[START, 'START'], [GOAL, 'GOAL']]) { const [a, b] = P(v, ...p); x.fillStyle = '#9a978f'; x.beginPath(); x.arc(a, b, 5, 0, 7); x.fill(); x.fillText(l, a - 14, b - 9); }
  if (CH.vocab && S.elements.every(e => e.type)) {                  // abstract 2D spatial areas (no perspective cutouts in plan)
    const Wd = S.world || rasterWorld();
    for (let k = 0; k < Wd.type.length; k++) if (Wd.type[k] === T.LOW || Wd.type[k] === T.BENEATH) { const [a, b] = P(v, (k % GX) * G, ((k / GX) | 0) * G); x.fillStyle = TCOL(Wd.type[k]).slice(0, 7) + '22'; x.fillRect(a, b, G * v.s + 0.5, G * v.s + 0.5); }
    [...S.elements].sort((a, b) => a.layer - b.layer).forEach(e => drawElement2D(x, v, e, {sel: opt.sel, faint: opt.folded === 'faint'}));
    return;
  }
  if (opt.folded) for (const e of S.elements) {                     // legacy view (vocabulary unavailable): folded cutouts
    const f = frag(e.frag), im = f && img(f.url); if (!im || !im.naturalWidth) continue;
    const {O, A, N} = frame2(e), hd = Math.max(e.depth / 2, 0.16), iw = im.naturalWidth, ih = im.naturalHeight, d = x._dpr;
    let tl, tr, bl;
    if (e.place === 'plan') { tl = O; tr = [O[0] + A[0] * e.width, O[1] + A[1] * e.width]; bl = [O[0] + N[0] * e.height, O[1] + N[1] * e.height]; }
    else { const off = hd + e.height; tl = [O[0] - N[0] * off, O[1] - N[1] * off]; tr = [tl[0] + A[0] * e.width, tl[1] + A[1] * e.width]; bl = [O[0] - N[0] * hd, O[1] - N[1] * hd]; }
    const [T0, T1, T2] = [tl, tr, bl].map(p => P(v, ...p));
    x.save(); x.globalAlpha = opt.folded === 'faint' ? 0.28 : (C.sel === e ? 1 : 0.85);
    x.setTransform(d * (T1[0] - T0[0]) / iw, d * (T1[1] - T0[1]) / iw, d * (T2[0] - T0[0]) / ih, d * (T2[1] - T0[1]) / ih, d * T0[0], d * T0[1]); x.drawImage(im, 0, 0); x.restore();
  }
  const Wd = S.world || rasterWorld();
  for (let k = 0; k < Wd.type.length; k++) { const t = Wd.type[k]; if (!t) continue; const e = S.elements[Wd.owner[k]]; if (!e) continue;
    x.fillStyle = t === T.SOLID ? AFF[e.aff].color : TCOL(t); const [a, b] = P(v, (k % GX) * G, ((k / GX) | 0) * G); x.fillRect(a, b, G * v.s + 0.5, G * v.s + 0.5); }
  for (const e of S.elements) {
    const {O, A} = frame2(e), [a, b] = P(v, ...O), [c, d] = P(v, O[0] + A[0] * e.width, O[1] + A[1] * e.width);
    x.strokeStyle = C.sel === e && opt.sel ? '#fff' : '#ffffff55'; x.lineWidth = 1; x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke();
    const [cx, cy] = P(v, e.x, e.y); x.fillStyle = '#eee'; x.fillText(`${e.id} ${AFF[e.aff].label}${e.climb ? ' · climbable' : ''}`, cx + 6, cy + 14);
  }
}
const C = {sel: null, drag: null, v: null};
function enterCompose() { syncElements(); rasterWorld(); if (!S.elements.length) status('Extract and confirm fragments in 02 first.'); drawCompose(); }
function drawCompose() {
  rasterWorld(); const [x, w, h] = fit($('#ccanvas')); C.v = planView(w, h); drawPlan(x, C.v, {folded: true, sel: true});
  family();
  if (CH.vocab && !C.drag) { const sb = $('#srcState'), act = [...S.sensory.lights, ...S.sensory.sounds].filter(s => s.active);
    sb.innerHTML = `<h3>Sensory conditions · from 02 Extract</h3>${srcPlanHTML(true)}<div class="small">${esc(sensorySummary())}</div>`;
    drawSrcPlan(sb.querySelector('.srcPlan'), {effective: true}); }
  if (!C.drag) renderElemEdit();
}
function renderElemEdit() {
  const e = C.sel, d = $('#elemEdit');
  if (!e || !S.elements.includes(e)) { d.innerHTML = '<div class="small">Click an element on the plan.</div>'; return; }
  const f = frag(e.frag), sub = SUB(e.type), fp = sub.footprint, num = (id, lab, val, st) => `<label>${lab} <input id="${id}" type="number" step="${st}" value="${val}"></label>`;
  d.innerHTML = `<div class="ehead"><img src="${f.url}"><div><b>${e.id}</b> · ${e.frag}<br><span style="color:${colOf(e.type)}">${sub.label}</span> <button class="x" id="eRemove" title="remove fragment">×</button></div></div>
    <select id="eSub">${Object.entries(CH.vocab.element_types).map(([ck, c]) => `<optgroup label="${c.label}">${Object.entries(c.subtypes).map(([k, s]) => `<option value="${k}" ${k === e.type ? 'selected' : ''}>${s.label}</option>`).join('')}</optgroup>`).join('')}</select>
    <div class="grid2">${num('eW', 'width m', e.width, 0.1)}${num('eL', 'length m', e.length, 0.1)}${num('eR', 'rotation°', Math.round(e.rot * 180 / Math.PI), 5)}${num('eS', 'scale ×', 1, 0.05)}
      ${fp === 'curved' ? num('eCurve', 'curvature', e.curve, 0.05) : ''}${['stair', 'ramp', 'stepped', 'platform', 'chair', 'bench', 'stool', 'table'].includes(fp) ? num('eTop', fp === 'stair' || fp === 'ramp' || fp === 'stepped' ? 'top level m' : fp === 'platform' ? 'level m' : 'seat / top m', e.topH, 0.05) : ''}${fp === 'suspended' || fp === 'table' ? num('eCl', 'clearance m', e.clearH, 0.05) : ''}</div>
    <label class="small">influence area <input id="eInf" type="range" min="0.3" max="6" step="0.1" value="${e.influence}"> <b id="eInfV">${e.influence} m</b></label>`;
  const ch = () => { e.edited = true; OCC.clear(); stale(); drawCompose(); };
  $('#eSub').onchange = ev => { setFragType(f, ev.target.value); stale(); OCC.clear(); drawCompose(); };
  $('#eInf').oninput = ev => { e.influence = +ev.target.value; $('#eInfV').textContent = e.influence + ' m'; e.edited = true; stale(); drawCompose(); };
  $('#eW').onchange = ev => { e.width = Math.max(0.1, +ev.target.value); ch(); };
  $('#eL').onchange = ev => { e.length = Math.max(0.05, +ev.target.value); e.depth = +clamp(e.length, 0.05, 1.5).toFixed(2); ch(); };
  $('#eR').onchange = ev => { e.rot = +ev.target.value * Math.PI / 180; ch(); };
  $('#eS').onchange = ev => { const k = clamp(+ev.target.value || 1, 0.2, 5); e.width = +(e.width * k).toFixed(2); e.length = +(e.length * k).toFixed(2); e.height = +(e.height * k).toFixed(2); e.depth = +clamp(e.length, 0.05, 1.5).toFixed(2); ch(); };
  for (const [id, k] of [['eCurve', 'curve'], ['eTop', 'topH'], ['eCl', 'clearH']]) if ($('#' + id)) $('#' + id).onchange = ev => { e[k] = +ev.target.value; ch(); };
  $('#eRemove').onclick = () => { C.sel = null; removeFragment(f); drawCompose(); };
}
function planPt(ev) { const r = $('#ccanvas').getBoundingClientRect(); return [(ev.clientX - r.left - C.v.ox) / C.v.s, (ev.clientY - r.top - C.v.oy) / C.v.s]; }
function hitElement(p) {
  if (CH.vocab && S.elements.every(e => e.type)) return [...S.elements].sort((a, b) => b.layer - a.layer).find(e => distRings(footprintWorld(e), p) < 0.35) || null;
  return [...S.elements].sort((a, b) => b.layer - a.layer).find(e => { const {O, A, N} = frame2(e), dx = p[0] - O[0], dy = p[1] - O[1], a = dx * A[0] + dy * A[1], n = dx * N[0] + dy * N[1], hd = Math.max(e.depth / 2, 0.16);
    return a >= -0.3 && a <= e.width + 0.3 && (e.place === 'plan' ? n >= -0.3 && n <= e.height + 0.3 : n >= -(e.height + hd) - 0.2 && n <= hd + 0.3); }) || null;
}
$('#ccanvas').onmousedown = ev => { const p = planPt(ev); C.sel = hitElement(p); C.drag = C.sel ? [p[0] - C.sel.x, p[1] - C.sel.y] : null; drawCompose(); };
$('#ccanvas').onmousemove = ev => { if (!C.drag) return; const p = planPt(ev); C.sel.x = +clamp(p[0] - C.drag[0], 0.3, W - 0.3).toFixed(2); C.sel.y = +clamp(p[1] - C.drag[1], 0.3, H - 0.3).toFixed(2); C.moved = true; drawCompose(); };
window.addEventListener('mouseup', () => { if (C.drag) { C.drag = null; if (C.moved) stale(); C.moved = false; if (stage === 'compose') drawCompose(); } });
$('#ccanvas').onwheel = ev => { if (!C.sel) return; ev.preventDefault(); const s = Math.sign(ev.deltaY);
  if (ev.shiftKey) { const k = s > 0 ? 1 / 1.05 : 1.05; for (const q of ['width', 'height', 'length']) C.sel[q] = +(C.sel[q] * k).toFixed(2); C.sel.depth = +clamp(C.sel.length, 0.05, 1.5).toFixed(2); OCC.clear(); }
  else C.sel.rot = +(C.sel.rot + s * Math.PI / 12).toFixed(4);
  stale(); drawCompose(); };
$('#relayout').onclick = () => { syncElements(true); C.sel = null; OCC.clear(); drawCompose(); };

// ------------------------------------------------------------------ 3D: silhouette slabs (painter's algorithm, textured caps)
const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm3 = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
const w3 = (x, y, z) => [x, H - y, z];
const LIGHT = norm3([0.35, 0.5, 0.8]);
function clipStrip(ring, a1, a2) {
  const clip = (pts, keep, at) => { const out = []; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length], kp = keep(p), kq = keep(q); if (kp) out.push(p); if (kp !== kq) out.push(at(p, q)); } return out; };
  const at = a => (p, q) => [a, p[1] + (a - p[0]) / (q[0] - p[0]) * (q[1] - p[1])];
  return clip(clip(ring, p => p[0] >= a1, at(a1)), p => p[0] <= a2, at(a2));
}
// a slab = local rings + frame; texture coordinates stay in the original local frame, so cut / bent / scaled pieces keep their image
function slabOf(e, o = {}) {
  const ee = {...e, ...o}, fr = o.frame || frame2(ee);
  let rings = localRings(ee); if (o.clip) rings = rings.map(r => clipStrip(r, o.clip[0], o.clip[1])).filter(r => r.length >= 3);
  return {rings, O: fr.O, A: fr.A, N: fr.N, place: ee.place, depth: ee.depth, z0: o.z0 || 0, bScale: o.bScale || 1, W: ee.width, Hh: ee.height,
    frag: e.frag, color: AFF[e.aff].color, alpha: o.alpha ?? 1, piece: o.piece || e.id};
}
function rectSlab(cx, cy, rot, w, h, d, color, piece, z0 = 0) {
  const A = [Math.cos(rot), Math.sin(rot)], N = [-A[1], A[0]];
  return {rings: [[[0, 0], [w, 0], [w, h], [0, h]]], O: [cx - A[0] * w / 2, cy - A[1] * w / 2], A, N, place: 'elevation', depth: d, z0, bScale: 1, W: w, Hh: h, frag: null, color, alpha: 0.9, piece};
}
function slabPt(sl, a, b, t) {
  if (sl.place === 'plan') return w3(sl.O[0] + sl.A[0] * a + sl.N[0] * b, sl.O[1] + sl.A[1] * a + sl.N[1] * b, sl.z0 + t * sl.depth);
  const n = (t - 0.5) * sl.depth; return w3(sl.O[0] + sl.A[0] * a + sl.N[0] * n, sl.O[1] + sl.A[1] * a + sl.N[1] * n, sl.z0 + b * sl.bScale);
}
function texCorners(sl, t) {          // local positions of image corners: top-left, top-right, bottom-left
  return sl.place === 'plan' ? [slabPt(sl, 0, 0, t), slabPt(sl, sl.W, 0, t), slabPt(sl, 0, sl.Hh, t)] : [slabPt(sl, 0, sl.Hh, t), slabPt(sl, sl.W, sl.Hh, t), slabPt(sl, 0, 0, t)];
}
const originalSlabs = () => [...S.elements].sort((a, b) => a.layer - b.layer).map(e => slabOf(e, {alpha: e.aff === 'pass_through' ? 0.9 : 1}));
const CAM = {}, VIEWS = {};
const CAMDEF = () => ({yaw: -1.15, pitch: 0.62, dist: 25, mode: 'persp'});
const SUN = norm3([-0.42, 0.3, 0.86]);                              // shadow direction (world, Z up)
const redrawViews = key => (VIEWS[key] || []).forEach(v => v.isConnected && v.offsetParent && v._draw());
function setView(key, mode) {                                        // perspective · axonometric (orthographic) · plan · section (cutaway) · reset
  const c = CAM[key] || (CAM[key] = CAMDEF());
  if (mode === 'reset') Object.assign(c, CAMDEF());
  else { c.mode = mode; if (mode === 'axo') { c.pitch = 0.6155; c.yaw = Math.round((c.yaw - Math.PI / 4) / (Math.PI / 2)) * (Math.PI / 2) + Math.PI / 4; } if (mode === 'section' && c.pitch > 0.7) c.pitch = 0.45; }
  redrawViews(key);
}
function pick3D(c, px, py) {
  const fs = c._faces || [];
  for (let i = fs.length - 1; i >= 0; i--) { const R = fs[i].P2[0]; let ins = false;
    for (let a = 0, b = R.length - 1; a < R.length; b = a++) if ((R[a][1] > py) !== (R[b][1] > py) && px < (R[b][0] - R[a][0]) * (py - R[a][1]) / (R[b][1] - R[a][1]) + R[a][0]) ins = !ins;
    if (ins) return fs[i].sl.piece || null; }
  return null;
}
function render3D(c, slabs, opt = {}) {
  const key = opt.key || c.id, cam = CAM[key] || (CAM[key] = CAMDEF()), light = opt.theme === 'light';
  c._draw = () => render3D(c, slabs, opt); c._opt = opt; (VIEWS[key] = VIEWS[key] || new Set()).add(c); c._key = key;
  if (!c._bound) {
    c._bound = true; let last = null, down = null;
    c.addEventListener('mousedown', e => { last = [e.clientX, e.clientY]; down = [e.clientX, e.clientY]; });
    window.addEventListener('mouseup', e => {
      if (down && e.target === c && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 4 && c._opt?.onPick) { const rc = c.getBoundingClientRect(); c._opt.onPick(pick3D(c, e.clientX - rc.left, e.clientY - rc.top)); }
      last = null; down = null; });
    window.addEventListener('mousemove', e => { if (!last) return; const cm = CAM[c._key]; cm.yaw -= (e.clientX - last[0]) * 0.01; if (cm.mode !== 'plan') cm.pitch = clamp(cm.pitch + (e.clientY - last[1]) * 0.01, 0.05, 1.5); last = [e.clientX, e.clientY]; redrawViews(c._key); });
    c.addEventListener('wheel', e => { e.preventDefault(); const cm = CAM[c._key]; cm.dist = clamp(cm.dist * (1 + Math.sign(e.deltaY) * 0.1), 5, 70); redrawViews(c._key); });
  }
  const [x, w, h] = fit(c); if (w < 2 || h < 2 || !c.width || !c.height) return;                   // hidden canvas: nothing to draw
  const dpr = x._dpr, Tg = [W / 2, H / 2, 1], ortho = cam.mode === 'axo' || cam.mode === 'plan', pitch = cam.mode === 'plan' ? 1.5607 : cam.pitch;
  const eye = [Tg[0] + cam.dist * Math.cos(pitch) * Math.cos(cam.yaw), Tg[1] + cam.dist * Math.cos(pitch) * Math.sin(cam.yaw), Tg[2] + cam.dist * Math.sin(pitch)];
  const f = norm3(sub3(Tg, eye)), r = norm3(cross3(f, [0, 0, 1])), u = cross3(r, f), foc = Math.min(w, h) * 1.25, so = foc / cam.dist;
  const proj = p => { const d = sub3(p, eye), z = dot3(d, f); return ortho ? [w / 2 + dot3(d, r) * so, h / 2 - dot3(d, u) * so, z] : [w / 2 + dot3(d, r) * foc / z, h / 2 - dot3(d, u) * foc / z, z]; };
  const line = (a, b) => { const A = proj(a), B = proj(b); if (A[2] < 0.1 || B[2] < 0.1) return; x.beginPath(); x.moveTo(A[0], A[1]); x.lineTo(B[0], B[1]); x.stroke(); };
  const poly = pts => { const P2 = pts.map(proj); if (P2.some(p => p[2] < 0.1)) return; x.beginPath(); P2.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath(); x.fill(); };
  const cut = cam.mode === 'section' ? (ctr => dot3(sub3(ctr, Tg), f) < -0.2) : () => false;
  // background, ground plane, grid
  if (light) { const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#f1f0ec'); gr.addColorStop(1, '#d9d7d1'); x.fillStyle = gr; x.fillRect(0, 0, w, h);
    x.fillStyle = '#e9e7e2'; poly([w3(0, 0, 0), w3(W, 0, 0), w3(W, H, 0), w3(0, H, 0)]); x.strokeStyle = '#d3d0c9'; x.lineWidth = 0.6;
    for (let i = 1; i < W; i++) line(w3(i, 0, 0), w3(i, H, 0)); for (let j = 1; j < H; j++) line(w3(0, j, 0), w3(W, j, 0));
    x.strokeStyle = '#a8a49b'; x.lineWidth = 1; [[0, 0], [W, 0], [W, H], [0, H], [0, 0]].reduce((a, b) => (line(w3(...a, 0), w3(...b, 0)), b)); }
  else { x.fillStyle = '#08090a'; x.fillRect(0, 0, w, h); x.strokeStyle = '#191c20'; x.lineWidth = 1;
    for (let i = 0; i <= W; i += 2) line(w3(i, 0, 0), w3(i, H, 0)); for (let j = 0; j <= H; j += 2) line(w3(0, j, 0), w3(W, j, 0));
    x.strokeStyle = '#3a3d42'; [[0, 0], [W, 0], [W, H], [0, H], [0, 0]].reduce((a, b) => (line(w3(...a, 0), w3(...b, 0)), b)); }
  const drawPaths = ps => { for (const p of ps || []) { if (p.ribbon) { drawRibbon(p); continue; }
    x.strokeStyle = p.color; x.lineWidth = p.width || 1.6; x.globalAlpha = p.alpha ?? 0.9; x.lineJoin = x.lineCap = 'round'; x.beginPath(); let st = false;
    for (const q of p.pts) { const a = proj(w3(q[0], q[1], (q[2] || 0) + 0.03)); if (a[2] < 0.1) { st = false; continue; } st ? x.lineTo(a[0], a[1]) : x.moveTo(a[0], a[1]); st = true; }
    x.stroke(); x.globalAlpha = 1; } };
  // movement trace: layered translucent trail (haze widens where the body slowed), core line, dwell blooms, direction chevrons; older = fainter
  const drawRibbon = p => { const n = p.pts.length; if (n < 2) return; const P2 = p.pts.map(q => proj(w3(q[0], q[1], (q[2] || 0) + 0.03))), st = Math.max(1, Math.round(n / 900)), a0 = p.alpha ?? 1, sc = p.scale || 1;
    x.save(); x.lineCap = x.lineJoin = 'round'; x.strokeStyle = p.color;
    for (const [wm, al] of [[1, 0.035], [0.4, 0.09]]) for (let i = st; i < n; i += st) { const A = P2[i - st], B = P2[i]; if (A[2] < 0.1 || B[2] < 0.1) continue;
      const sp = p.v ? clamp(p.v[i] / 1.3, 0, 1) : 0.5; x.globalAlpha = al * a0 * (0.4 + 0.6 * i / n); x.lineWidth = (4 + 8 * (1 - sp)) * wm * sc; x.beginPath(); x.moveTo(A[0], A[1]); x.lineTo(B[0], B[1]); x.stroke(); }
    x.globalAlpha = 0.9 * a0; x.lineWidth = 1.1 * sc; x.beginPath(); let on = false; for (let i = 0; i < n; i += st) { const A = P2[i]; if (A[2] < 0.1) { on = false; continue; } on ? x.lineTo(A[0], A[1]) : x.moveTo(A[0], A[1]); on = true; } x.stroke();
    if (p.v) for (let j = 0; j < n;) { if (p.v[j] >= 0.05) { j++; continue; } let k = j; while (k < n && p.v[k] < 0.05) k++; const dur = (k - j) * (p.dt || 0.25), c = P2[(j + k) >> 1];
      if (dur >= 1 && c[2] > 0.1) { const rr = (4 + 3.2 * Math.sqrt(dur)) * sc, g = x.createRadialGradient(c[0], c[1], 0, c[0], c[1], rr); g.addColorStop(0, p.color); g.addColorStop(1, p.color + '00'); x.globalAlpha = 0.35 * a0; x.fillStyle = g; x.beginPath(); x.arc(c[0], c[1], rr, 0, 7); x.fill(); } j = k; }
    let acc = 0; x.lineWidth = 1.2 * sc; for (let i = 1; i < n; i++) { acc += Math.hypot(p.pts[i][0] - p.pts[i - 1][0], p.pts[i][1] - p.pts[i - 1][1]); if (acc < 1.6) continue; acc = 0;
      const A = P2[Math.max(0, i - 2)], B = P2[i]; if (A[2] < 0.1 || B[2] < 0.1) continue; const hh = Math.atan2(B[1] - A[1], B[0] - A[0]); x.globalAlpha = 0.75 * a0 * (0.4 + 0.6 * i / n);
      x.beginPath(); x.moveTo(B[0] + Math.cos(hh + 2.6) * 4 * sc, B[1] + Math.sin(hh + 2.6) * 4 * sc); x.lineTo(B[0], B[1]); x.lineTo(B[0] + Math.cos(hh - 2.6) * 4 * sc, B[1] + Math.sin(hh - 2.6) * 4 * sc); x.stroke(); }
    x.restore(); };
  // 2D fragment references (mat 'ref'): flat translucent footprints under the architecture, dashed outline again on top
  const refs = slabs.filter(sl => sl.mat === 'ref'), refPath = (sl, fc) => { const P2 = fc.map(i => proj(sl.V[i])); if (P2.some(q => q[2] < 0.1)) return false; x.beginPath(); P2.forEach((q, i) => i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1])); x.closePath(); return true; };
  for (const sl of refs) for (const fc of sl.F) { if (!refPath(sl, fc)) continue; const hl = opt.highlight instanceof Set && opt.highlight.has(sl.piece); x.globalAlpha = hl ? 0.75 : sl.alpha; x.fillStyle = hl ? '#e8a33a' : sl.color; x.fill('evenodd'); x.globalAlpha = Math.min(1, sl.alpha * 3); x.strokeStyle = sl.color; x.lineWidth = 1.2; x.stroke(); x.globalAlpha = 1; }
  const geo = slabs.filter(sl => sl.mat !== 'ref');                 // (the redraw closure keeps the full list)
  if (!opt.pathsOnTop) drawPaths(opt.paths);
  const HLS = opt.highlight instanceof Set ? opt.highlight : opt.highlight ? new Set([opt.highlight]) : null, dim = HLS && HLS.size > 0;
  const faces = [], shadow = [];
  for (const sl of geo) {
    if (sl.mesh) {                                  // procedural mesh: world-space vertices, n-gon faces
      for (let fi = 0; fi < sl.F.length; fi++) { const fc = sl.F[fi], q = fc.map(i => sl.V[i]); let nx = 0, ny = 0, nz = 0;
        for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length]; nx += (a[1] - b[1]) * (a[2] + b[2]); ny += (a[2] - b[2]) * (a[0] + b[0]); nz += (a[0] - b[0]) * (a[1] + b[1]); }
        const n = norm3([nx, ny, nz]), ctr = q.reduce((s, p) => [s[0] + p[0] / q.length, s[1] + p[1] / q.length, s[2] + p[2] / q.length], [0, 0, 0]);
        if (cut(ctr)) continue;
        const ao = sl.mat === 'ground' ? 1 : 0.8 + 0.2 * clamp(ctr[2] / 1.6, 0, 1);
        faces.push({sl, cap: false, mesh: true, P2: [q.map(proj)], depth: Math.hypot(...sub3(eye, ctr)), shade: (0.42 + 0.58 * Math.abs(dot3(n, LIGHT))) * ao, fc: sl.FC?.[fi], fa: sl.FA?.[fi], fe: sl.FE?.[fi]});
        if (light && sl.mat !== 'ground' && sl.mat !== 'membrane' && (sl.alpha ?? 1) >= 0.5) shadow.push(q); }
      continue;
    }
    if (!sl.rings.length) continue;
    const nW = sl.place === 'plan' ? [0, 0, 1] : norm3(w3(sl.N[0], sl.N[1], 0).map((v, i) => i === 1 ? -sl.N[1] : v));
    for (const t of [0, 1]) {                                   // caps: the silhouette itself (holes kept by even-odd fill)
      const n = nW.map(v => v * (t ? 1 : -1)), R3 = sl.rings.map(R => R.map(([a, b]) => slabPt(sl, a, b, t))), c0 = R3[0][0];
      if (dot3(n, sub3(eye, c0)) <= 0 && !ortho) continue;
      const ctr = R3[0].reduce((s, p) => [s[0] + p[0] / R3[0].length, s[1] + p[1] / R3[0].length, s[2] + p[2] / R3[0].length], [0, 0, 0]);
      if (cut(ctr)) continue;
      faces.push({sl, cap: true, t, P2: R3.map(R => R.map(proj)), depth: Math.hypot(...sub3(eye, ctr)) + 0.01, shade: 0.55 + 0.45 * Math.abs(dot3(n, LIGHT))});
      if (light && t === 0 && (sl.alpha ?? 1) >= 0.5) shadow.push(R3[0]);
    }
    for (const R of sl.rings) for (let i = 0; i < R.length; i++) {      // extrusion sides follow the contour exactly
      const [a, b] = R[i], [cc, d] = R[(i + 1) % R.length], q = [slabPt(sl, a, b, 0), slabPt(sl, cc, d, 0), slabPt(sl, cc, d, 1), slabPt(sl, a, b, 1)];
      const n = norm3(cross3(sub3(q[1], q[0]), sub3(q[3], q[0]))), ctr = q.reduce((s, p) => [s[0] + p[0] / 4, s[1] + p[1] / 4, s[2] + p[2] / 4], [0, 0, 0]);
      if (cut(ctr)) continue;
      faces.push({sl, cap: false, P2: [q.map(proj)], depth: Math.hypot(...sub3(eye, ctr)), shade: light ? 0.45 + 0.4 * Math.abs(dot3(n, LIGHT)) : 0.12 + 0.3 * Math.abs(dot3(n, LIGHT))});
    }
  }
  if (shadow.length && opt.shadows !== false) {                   // soft ground shadows: faces projected along the sun onto z = 0, blurred once
    const sc = c._sc || (c._sc = document.createElement('canvas')); sc.width = c.width; sc.height = c.height; const sx = sc.getContext('2d'); sx.setTransform(dpr, 0, 0, dpr, 0, 0); sx.fillStyle = '#000';
    for (const q of shadow) { const P2 = q.map(p => proj([p[0] - SUN[0] * p[2] / SUN[2], p[1] - SUN[1] * p[2] / SUN[2], 0])); if (P2.some(p => p[2] < 0.1)) continue; sx.beginPath(); P2.forEach((p, i) => i ? sx.lineTo(p[0], p[1]) : sx.moveTo(p[0], p[1])); sx.closePath(); sx.fill(); }
    x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 0.13; x.filter = `blur(${Math.round(3 * dpr)}px)`; x.drawImage(sc, 0, 0); x.restore();
  }
  // atmospheric glow of light-influenced zones (B13): soft radial pools under the geometry, a faint veil over it
  const glows = geo.filter(sl => sl.glows).flatMap(sl => sl.glows.map(g => ({...g, sl}))), drawGlows = k => { if (!glows.length) return; x.save(); for (const g of glows) { const A = proj(w3(...g.p)); if (A[2] < 0.1) continue;
    const rr = ortho ? g.r * so : g.r * foc / A[2], gr = x.createRadialGradient(A[0], A[1], 0, A[0], A[1], rr), dm = dim && !HLS.has(g.sl.piece) ? 0.35 : 1; gr.addColorStop(0, g.color); gr.addColorStop(1, g.color + '00');
    x.globalAlpha = g.a * k * dm; x.fillStyle = gr; x.beginPath(); x.arc(A[0], A[1], rr, 0, 2 * Math.PI); x.fill(); } x.restore(); };
  drawGlows(1);
  faces.sort((a, b) => b.depth - a.depth);
  const drawn = [];
  for (const fa of faces) {
    if (fa.P2.some(R => R.some(p => p[2] < 0.1))) continue;
    const {sl} = fa, path = () => { x.beginPath(); for (const R of fa.P2) { R.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath(); } };
    const hl = HLS && HLS.has(sl.piece);
    x.globalAlpha = (fa.fa ?? sl.alpha ?? 1) * (dim && !hl && sl.layer !== 'frag' ? 0.35 : 1);
    const fr = fa.cap && sl.frag && frag(sl.frag), im = fr && img(fr.url);
    if (im && im.naturalWidth) {
      path(); x.fillStyle = light ? '#cfcbc3' : '#1d1f22'; x.fill('evenodd');
      const [tl, tr, bl] = texCorners(sl, fa.t).map(proj), iw = im.naturalWidth, ih = im.naturalHeight;
      x.save(); path(); x.clip('evenodd');
      x.setTransform(dpr * (tr[0] - tl[0]) / iw, dpr * (tr[1] - tl[1]) / iw, dpr * (bl[0] - tl[0]) / ih, dpr * (bl[1] - tl[1]) / ih, dpr * tl[0], dpr * tl[1]);
      x.drawImage(im, 0, 0); x.restore();
      path(); x.fillStyle = `rgba(0,0,0,${(0.9 - fa.shade) * 0.6})`; x.fill('evenodd');
      x.strokeStyle = hl ? '#d98a1c' : light ? 'rgba(80,76,68,.5)' : sl.color; x.lineWidth = hl ? 2.5 : 1; x.stroke();
    } else {
      const base = fa.fc || (light && !sl.mesh ? '#dcd7cd' : sl.color);
      if (sl.mat === 'lightwash' && !hl) { path(); x.fillStyle = base; x.fill('evenodd'); x.globalAlpha = 1; drawn.push(fa); continue; }   // light wash: pure translucent colour, no shading or edges
      if (!fa.fe) { path(); x.fillStyle = base; x.fill('evenodd'); x.fillStyle = `rgba(${light ? '40,36,30' : '0,0,0'},${((1 - fa.shade) * (light ? 0.7 : 1)).toFixed(3)})`; x.fill('evenodd'); }
      if (fa.fe) {                                   // solid mass: seamless fill + only the architectural (feature) edges
        const P0 = fa.P2[0], sh = (1 - fa.shade) * (light ? 0.7 : 1), rgb = [1, 3, 5].map(i => parseInt(base.slice(i, i + 2), 16) || 200).map((v, j) => Math.round(v * (1 - sh) + (light ? [40, 36, 30] : [0, 0, 0])[j] * sh));
        path(); x.fillStyle = `rgb(${rgb.join(',')})`; x.fill('evenodd'); x.strokeStyle = x.fillStyle; x.lineWidth = 0.7; x.stroke();
        if (hl) { x.fillStyle = 'rgba(232,163,58,.55)'; x.fill('evenodd'); }
        x.strokeStyle = hl ? '#c47a10' : light ? 'rgba(38,35,30,.8)' : 'rgba(0,0,0,.65)'; x.lineWidth = hl ? 1.4 : 0.9; x.beginPath();
        for (let i = 0; i < P0.length; i++) if (fa.fe[i]) { const A = P0[i], B = P0[(i + 1) % P0.length]; x.moveTo(A[0], A[1]); x.lineTo(B[0], B[1]); } x.stroke();
      }
      else if (hl) { x.fillStyle = 'rgba(232,163,58,.55)'; x.fill('evenodd'); x.strokeStyle = '#c47a10'; x.lineWidth = 1.4; x.stroke(); }
      else if (fa.mesh) { x.strokeStyle = sl.mat === 'membrane' ? 'rgba(70,95,115,.35)' : light ? 'rgba(70,66,58,.2)' : 'rgba(0,0,0,0.18)'; x.lineWidth = 0.5; x.stroke(); }
      else if (light) { x.strokeStyle = 'rgba(70,66,58,.35)'; x.lineWidth = 0.6; x.stroke(); }
    }
    x.globalAlpha = 1; drawn.push(fa);
  }
  c._faces = drawn.filter(fa => fa.sl.piece && fa.sl.layer !== 'frag');
  for (const sl of refs) for (const fc of sl.F) { if (!refPath(sl, fc)) continue; x.globalAlpha = Math.min(0.7, sl.alpha * 2); x.strokeStyle = sl.color; x.setLineDash([4, 3]); x.lineWidth = 1; x.stroke(); x.setLineDash([]); x.globalAlpha = 1; }
  drawGlows(0.35);
  if (opt.pathsOnTop) drawPaths(opt.paths);
  drawPaths(opt.overlay);
  if (opt.labels) { const boxes = []; x.save(); x.font = '10px Consolas';                         // pinned 2D labels of the reference fragments
    for (const L of opt.labels) { const A = proj(w3(...L.p)); if (A[2] < 0.1) continue; const im = L.img && img(L.img), iw = im && im.naturalWidth ? 22 : 0, tw = x.measureText(L.text).width + 12 + iw;
      let bx = clamp(A[0] - 4, 2, w - tw - 2), by = clamp(A[1] - 26 - (iw ? 8 : 0), 2, h - 20); const bh = iw ? 24 : 15;
      for (let g = 0; g < 6 && boxes.some(b => bx < b[0] + b[2] && bx + tw > b[0] && by < b[1] + b[3] && by + bh > b[1]); g++) by -= bh + 3; boxes.push([bx, by, tw, bh]);
      const hl = opt.highlight instanceof Set && opt.highlight.has(L.id); x.globalAlpha = 0.8; x.strokeStyle = L.color; x.lineWidth = 1; x.beginPath(); x.moveTo(A[0], A[1]); x.lineTo(bx + 4, by + bh); x.stroke();
      x.globalAlpha = 0.93; x.fillStyle = hl ? '#fff4e0' : light ? '#fbfaf7' : '#14161a'; x.fillRect(bx, by, tw, bh); x.globalAlpha = 1; x.fillStyle = L.color; x.fillRect(bx, by, 3, bh);
      if (iw) x.drawImage(im, bx + 5, by + 2, 20, 20 * im.naturalHeight / im.naturalWidth > 20 ? 20 : 20 * im.naturalHeight / im.naturalWidth);
      x.fillStyle = light ? '#3b3832' : '#d8d5ce'; x.fillText(L.text, bx + 7 + iw, by + bh / 2 + 3.5); }
    x.restore(); }
  if (opt.label) { x.fillStyle = light ? '#6b675e' : '#8b8a85'; x.font = '11px Consolas'; x.fillText(opt.label, 8, h - 8); }
  if (light) { x.fillStyle = '#8a867c'; x.font = '10px Consolas'; x.textAlign = 'right'; x.fillText({persp: 'perspective', axo: 'axonometric', plan: 'plan', section: 'section · cutaway'}[cam.mode] + ' · 1 m grid', w - 8, h - 8); x.textAlign = 'left'; }
}

// ------------------------------------------------------------------ 04 PERFORM (two experimental personalities, shared engine: behaviour.js)
const RUNKEYS = () => Object.keys(S.runs || {}).filter(k => S.runs[k] && S.runs[k].samples);
const runColor = k => PERSONA[k]?.color || '#c8f06f', runName = k => PERSONA[k]?.name || k;
function enterPerform() {
  syncElements();
  $('#personas').innerHTML = Object.entries(PERSONA).map(([k, p]) => { const q = p.parameters, bar = (l, v) => `<div class="pbar"><span>${l}</span><i style="width:${Math.round(v * 100)}%;background:${p.color}"></i></div>`;
    return `<details class="persona" style="border-color:${p.color}"><summary><b style="color:${p.color}">${p.name}</b></summary><div class="small">${esc(p.summary)}</div>
      ${bar('goal orientation', q.goal_orientation)}${bar('curiosity', q.curiosity)}${bar('novelty sensitivity', q.novelty_sensitivity)}${bar('interest decay', q.interest_decay)}${bar('repetition', q.repetition)}
      ${bar('sensory responsiveness', q.sensory_responsiveness)}${bar('secondary affordances', q.secondary_affordance)}${bar('revisit probability', q.revisit_probability)}${bar('interruption', q.interruption_tendency)}
      <div class="small dim">interaction ${q.interaction_duration_s.join('–')} s · ${q.interactions_per_visit.join('–')} per visit · ${p.locomotion.speed_mps} m/s · ${esc(p.file)} · ${esc(p.status)}</div></details>`; }).join('');
  renderChoreoBox(); bindTimeline(); drawPerform();
}
function renderChoreoBox() {                           // choreography dataset box: HIDDEN in the interface (#choreoBox[hidden]); the dataset stays active
  const b = $('#choreoBox'); if (b.hidden) return;
  const vids = CH.index?.available ? CH.index.videos : {};
  b.innerHTML = `<details><summary class="small"><b>Choreography dataset</b> · ${choreoSummary()} · ${CH.assoc ? CH.assoc.size : 0} associated</summary>
    <div class="small dim">Informs only the Choreographic Explorer (articulation + movement vocabulary); the simulation decides where and when.</div>
    <div class="vlist">${Object.entries(vids).map(([id, v]) => `<label title="${esc(v.filename)}"><input type="checkbox" data-v="${id}" ${CH.assoc?.has(id) ? 'checked' : ''}> ${id} <span class="dim">${v.source_kind === 'frame_sequence' ? 'frames' : 'video'} · ${v.segments} seg${v.fps_assumed ? ' · fps assumed' : ''}</span> ${esc(v.filename.slice(0, 34))}</label>`).join('')}</div>
    <button id="rescanBtn" class="mini">Rescan folder &amp; index new videos / frame sequences</button><div id="rescanLog" class="small"></div></details>`;
  $$('#choreoBox [data-v]').forEach(c => c.onchange = () => { c.checked ? CH.assoc.add(c.dataset.v) : CH.assoc.delete(c.dataset.v); stale(); renderChoreoBox(); });
  $('#rescanBtn').onclick = async () => { const r = await api('/api/choreo/rescan', {}); $('#rescanLog').textContent = r.started ? 'indexing…' : r.reason; pollRescan(); };
}
async function pollRescan() {
  const s = await api('/api/choreo/status'); $('#rescanLog') && ($('#rescanLog').textContent = (s.log || []).slice(-3).join(' · ') + (s.error ? ' · ERROR ' + s.error : ''));
  if (s.running) return setTimeout(pollRescan, 1500);
  const before = new Set(Object.keys(CH.index?.videos || {})); await loadChoreoIndex(); Object.keys(CH.index.videos || {}).forEach(v => { if (!before.has(v)) CH.assoc.add(v); });
  stale(); renderChoreoBox(); status('Choreography index updated: ' + choreoSummary());
}
$('#runBtn').onclick = () => runPerformers();
function runAll(seed, Wd) { const r = {}; for (const k of Object.keys(PERSONA)) r[k] = simulate(k, seed, Wd); return r; }
function runPerformers() {
  syncElements(); if (!S.elements.length) return status('Compose at least one fragment first (02 → 03).');
  const seed = +$('#seed').value || 7, Wd = fields(rasterWorld());
  S.runs = runAll(seed, Wd);                     // with the sensory configuration of 02 EXTRACT (sources + Lighting / Sound master)
  S.runs.conditions = {elements: JSON.parse(JSON.stringify(S.elements)), start: START, goal: GOAL, seed, choreographic_variation: seed,
    sources: JSON.parse(JSON.stringify(S.sensory)), master: {...S.master}, choreography_videos: CH.assoc ? [...CH.assoc] : [], dataset_map: CH.map?.created || null,
    footprint: 'subtype footprints rasterised at 0.2 m: blocked / beneath (clearance) / membrane / level (z)', goal_field: 'Dijkstra on the footprint raster'};
  S.runsBase = S.runs; S.generated = null; status(`Performed · Choreographic Variation ${seed} · identical composition, sources, start and goal for both personalities.`); drawPerform();
}
function drawPerform() {
  const [x, w, h] = fit($('#pcanvas')), v = planView(w, h); drawPlan(x, v, {folded: 'faint'});
  if (!S.runs) { $('#runStats').innerHTML = ''; $('#decLog').textContent = ''; drawTimeline(); return; }
  for (const k of RUNKEYS()) influenceMarks(x, v, S.runs[k], S.runs[k].samples.length - 1);
  for (const k of RUNKEYS()) {
    const r = S.runs[k]; x.strokeStyle = runColor(k); x.lineWidth = 2; x.globalAlpha = 0.85;
    x.beginPath(); r.samples.forEach((s, i) => i ? x.lineTo(...P(v, s.x, s.y)) : x.moveTo(...P(v, s.x, s.y))); x.stroke(); x.globalAlpha = 1;
    for (const e of r.events.filter(e => e.kind === 'interaction')) { const s = r.samples[Math.min(r.samples.length - 1, Math.round(e.t / r.dt))], [a, b] = P(v, s.x, s.y);
      x.fillStyle = colOf(e.type); x.strokeStyle = runColor(k); x.lineWidth = 2; x.beginPath(); x.arc(a, b, 5, 0, 7); x.fill(); x.stroke(); }
  }
  const ks = RUNKEYS(), rows = [['interactions', 'interactions'], ['distinct movements', 'distinct_movements'], ['elements engaged', 'elements_engaged'], ['revisits', 'revisits'],
    ['secondary affordances', 'secondary'], ['repetitions', 'repeats'], ['interruptions', 'interruptions'], ['level changes', 'level_changes'], ['mean interaction s', 'mean_interaction_s'],
    ['path m', 'path_length_m'], ['duration s', 'duration_s'], ['detour ratio', 'detour_ratio']];
  $('#runStats').innerHTML = `<div class="small dim">${esc(sensorySummary())}</div><table><tr><th></th>${ks.map(k => `<th style="color:${runColor(k)}">${runName(k).split(' ')[0]}</th>`).join('')}</tr>
    ${rows.map(([l, f]) => `<tr><td>${l}</td>${ks.map(k => `<td>${S.runs[k].summary[f] ?? '—'}</td>`).join('')}</tr>`).join('')}</table>`;
  $('#decLog').textContent = ks.flatMap(k => S.runs[k].events).sort((a, b) => a.t - b.t).map(e => `${String(e.t).padStart(6)} ${runName(e.who).split(' ')[0].padEnd(13)} ${e.kind.padEnd(11)} ${e.el || ''} ${e.ia ? termLabel(e.ia) + ' (' + e.role + ')' : ''}${e.stim ? ' ← ' + e.stim.id : ''}${e.reason ? ' · ' + e.reason : ''}${e.kind === 'choreo' ? ` ${e.video} fr ${e.frames.join('–')} score ${e.score} · ${e.subdataset || 'FALLBACK: ' + e.fallback}${e.colour ? ' · colour ' + Object.keys(e.colour.share).join('+') : ''}` : ''}`).join('\n');
  influenceLegend(x, w, h); drawTimeline();
}
// where ACTIVE light / sound zones changed the gait (plan views): light-coloured halo inside a light cone, sound marks along the path
//   rhythmic = regular cross ticks · meditative = soft white halo · bass = step beads · high-pitched = reorientation chevrons
function influenceMarks(x, v, r, n) {
  const sm = r.samples, catOf = id => S.sensory.sounds.find(q => q.id === id)?.category, LC = CH.vocab.light_colours; x.save(); x.lineCap = 'round';
  for (let i = 1; i <= n; i++) { const a = sm[i - 1], b = sm[i], A = P(v, a.x, a.y), B = P(v, b.x, b.y);
    if (b.lz) { const l = S.sensory.lights.find(q => q.id === b.lz); x.strokeStyle = LC[l.colour].hex; x.globalAlpha = 0.3; x.lineWidth = 11; x.beginPath(); x.moveTo(...A); x.lineTo(...B); x.stroke(); }
    const c = b.snd && catOf(b.snd); if (!c) continue; x.globalAlpha = 1;
    if (c === 'meditative') { x.strokeStyle = 'rgba(232,230,224,.13)'; x.lineWidth = 7; x.beginPath(); x.moveTo(...A); x.lineTo(...B); x.stroke(); }
    else if (c === 'rhythmic' && i % 4 === 0) { const d = [B[0] - A[0], B[1] - A[1]], l = Math.hypot(...d) || 1, q = [-d[1] / l * 4.5, d[0] / l * 4.5]; x.strokeStyle = 'rgba(232,230,224,.7)'; x.lineWidth = 1; x.beginPath(); x.moveTo(B[0] - q[0], B[1] - q[1]); x.lineTo(B[0] + q[0], B[1] + q[1]); x.stroke(); }
    else if (c === 'bass' && b.act === 'step' && b.v < 0.25 && !(a.act === 'step' && a.v < 0.25)) { x.fillStyle = 'rgba(232,230,224,.8)'; x.beginPath(); x.arc(B[0], B[1], 2.2, 0, 7); x.fill(); } }
  for (const e of r.events) { if (e.t > (sm[n]?.t ?? 0)) break; const q = sm[idxAt(r, e.t)], [px, py] = P(v, q.x, q.y);
    if (e.kind === 'reorient') { const hh = q.h + e.deg * Math.PI / 180; x.globalAlpha = 0.9; x.strokeStyle = '#e8e6e0'; x.lineWidth = 1.3; x.beginPath(); x.moveTo(px + Math.cos(hh - 2.5) * 6, py + Math.sin(hh - 2.5) * 6); x.lineTo(px + Math.cos(hh) * 6, py + Math.sin(hh) * 6); x.lineTo(px + Math.cos(hh + 2.5) * 6, py + Math.sin(hh + 2.5) * 6); x.stroke(); }
    if (e.kind === 'light_enter') { x.globalAlpha = 1; x.strokeStyle = LC[e.colour].hex; x.lineWidth = 1.5; x.beginPath(); x.arc(px, py, 7, 0, 7); x.stroke(); } }
  x.restore();
}
function influenceLegend(x, w, h) {                         // only the marks that occur in the current runs
  if (!S.runs) return; const ks = RUNKEYS(), all = ks.flatMap(k => S.runs[k].samples), ev = ks.flatMap(k => S.runs[k].events), cats = new Set(all.filter(q => q.snd).map(q => S.sensory.sounds.find(s => s.id === q.snd)?.category));
  const it = []; if (all.some(q => q.lz)) it.push(['◯', 'light zone ' + [...new Set(all.filter(q => q.lz).map(q => q.lz))].map(id => { const l = S.sensory.lights.find(s => s.id === id); return `${id} ${LIGHT_GAIT[l.colour].label}`; }).join(', ')]);
  for (const c of cats) it.push([{rhythmic: '┼', meditative: '≈', bass: '•', high_pitched: '⌃'}[c], `${CH.vocab.sound_categories[c].label}: ${SOUND_GAIT[c].label}`]);
  if (!it.length) return; x.save(); x.font = '10px Consolas'; const t = it.map(q => q.join(' ')).join('   '), tw = x.measureText(t).width + 14; x.globalAlpha = 0.85; x.fillStyle = '#0c0d0f'; x.fillRect(8, h - 24, tw, 17); x.globalAlpha = 1; x.fillStyle = '#c9c5bc'; x.fillText(t, 15, h - 12); x.restore();
}

// ------------------------------------------------------------------ 05 PROJECT (visual projection of movement — not projector hardware)
const J = {t: 0, playing: false, last: 0, fired: new Set(), raf: 0};    // ONE playback state for animation AND audio
const visKeys = () => RUNKEYS().filter(k => S.vis[k] !== false);
const tmax = () => S.runs && RUNKEYS().length ? Math.max(...RUNKEYS().map(k => S.runs[k].samples.at(-1).t)) : 0;
const idxAt = (r, t) => clamp(Math.round(t / r.dt), 0, r.samples.length - 1);
function enterProject() {
  if (!S.runs) status('Run 04 PERFORM first.');
  $('#agentVis').innerHTML = Object.entries(PERSONA).map(([k, p]) => `<label><input type="checkbox" data-vis="${k}" ${S.vis[k] !== false ? 'checked' : ''}> <b style="color:${p.color}">${p.name}</b></label>`).join('<br>');
  $$('[data-vis]').forEach(c => c.onchange = () => { S.vis[c.dataset.vis] = c.checked; drawProject(); });
  $('#poseGh').textContent = PERSONA.goal?.name || ''; $('#poseCh').textContent = PERSONA.choreo?.name || '';
  renderProjSources(); drawProject();
}
// Sensory conditions (05): READ-ONLY view of the configuration made in 02 EXTRACT (effective sources drawn on the plan). No
// activation, colour, category or master switch can be changed here; playback plays the active sound sources when Sound is ON.
function renderProjSources() {
  if (!S.sensory || !CH.vocab) return; const LC = CH.vocab.light_colours, SC = CH.vocab.sound_categories;
  const row = s => `<div class="srcRow ${isActive(s) ? 'on' : ''}"><span class="tog ro ${isActive(s) ? 'on' : ''}">${isActive(s) ? 'ON' : 'OFF'}</span><b>${s.id}</b>
    ${s.colour ? `<span class="swatch sm" style="background:${LC[s.colour].hex}"></span>${LC[s.colour].label}` : `♪ ${SC[s.category].label} <span class="dim">${esc(S.models?.sounds?.[s.category]?.file || 'no file')}</span>`}</div>`;
  $('#projSources').innerHTML = srcPlanHTML(true) + `<div class="small">${esc(sensorySummary())}</div>` + (S.master.light ? S.sensory.lights.map(row).join('') : '') + (S.master.sound ? S.sensory.sounds.map(row).join('') : '') +
    '<div class="small dim">Configured in 02 Extract (read-only here).</div>';
  drawSrcPlan($('#projSources .srcPlan'), {effective: true});
}
// playback: Play / Pause / Resume / Restart / seek / end all go through these functions, so audio follows the animation
function playSet(on) {
  if (on && !S.runs) return; if (on && J.t >= tmax()) { J.t = 0; J.fired = new Set(); }
  J.playing = on; $('#playBtn').textContent = on ? '❚❚ Pause' : (J.t > 0 && J.t < tmax() ? '▶ Resume' : '▶ Play');
  cancelAnimationFrame(J.raf); if (on) { J.last = null; J.raf = requestAnimationFrame(tick); }
  syncAudio(true);
}
function playSeek(t) { J.t = clamp(t, 0, tmax()); J.fired = new Set(); syncAudio(true); drawProject(); if (!J.playing) playSet(false); }
$('#tSlider').oninput = e => playSeek(e.target.value / 1000 * tmax());
$('#playBtn').onclick = () => playSet(!J.playing);
$('#restartBtn').onclick = () => { playSeek(0); playSet(true); };
function tick(now) {
  if (!J.playing || stage !== 'project') { playSet(false); return; }
  if (J.last == null) J.last = now;                                            // first frame after play / resume = reference time
  J.t = Math.min(tmax(), J.t + Math.max(0, now - J.last) / 1000 * PLAY_RATE); J.last = now;
  syncAudio(false); $('#tSlider').value = 1000 * J.t / (tmax() || 1); drawProject();
  if (J.t >= tmax()) { playSet(false); return; }                              // end: animation and audio stop together
  J.raf = requestAnimationFrame(tick);
}
const PLAY_RATE = 2;                                   // simulation seconds per second of playback
// audio = ACTIVE sound sources only, only while playing and only when Sound is ON; gain by distance to the first visible agent;
// the loop position follows the playback clock (seek / restart move the audio too); one audio element per source
function syncAudio(seek) {
  const k = visKeys()[0], r = k && S.runs?.[k], on = J.playing && S.master.sound && stage === 'project' && !!r;
  ambience(on ? (q => [q.x, q.y])(r.samples[idxAt(r, J.t)]) : null, seek ? J.t / PLAY_RATE : null);
}
const soundInvitations = () => syncAudio(false);
function drawProject() {
  const [x, w, h] = fit($('#jcanvas')), v = planView(w, h); drawPlan(x, v, {folded: 'faint'});
  $('#tLabel').textContent = `t ${J.t.toFixed(1)} / ${tmax().toFixed(1)} s · ${PLAY_RATE}× playback${S.runs && S.runs !== S.runsBase ? ' · override' : ''}`;
  if (!S.runs) return;
  visKeys().forEach((k, ki) => {
    const r = S.runs[k], n = idxAt(r, J.t); influenceMarks(x, v, r, n);
    for (let i = 1; i <= n; i++) { const a = r.samples[i - 1], b = r.samples[i]; x.globalAlpha = 0.12 + 0.88 * Math.pow(i / Math.max(n, 1), 3); x.strokeStyle = runColor(k); x.lineWidth = b.v === 0 ? 7 : 1 + 2.2 * clamp(b.v / 1.3, 0.2, 1); x.beginPath(); x.moveTo(...P(v, a.x, a.y)); x.lineTo(...P(v, b.x, b.y)); x.stroke(); }
    x.globalAlpha = 1;
    for (const e of r.events.filter(e => e.kind === 'interaction' && e.t <= J.t)) { const s = r.samples[idxAt(r, e.t)], [a, b] = P(v, s.x, s.y); x.strokeStyle = colOf(e.type); x.lineWidth = 1.5; x.beginPath(); x.arc(a, b, 6, 0, 7); x.stroke(); }
    const s = r.samples[n], [a, b] = P(v, s.x, s.y), rad = 6 + 4 * clamp(s.z || 0, 0, 1.2);
    x.fillStyle = runColor(k); x.beginPath(); x.arc(a, b, rad, 0, 7); x.fill();
    x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); x.moveTo(a, b); x.lineTo(a + Math.cos(s.face ?? s.h) * 16, b + Math.sin(s.face ?? s.h) * 16); x.stroke();
    if (s.stim) { const src = [...S.sensory.lights, ...S.sensory.sounds].find(q => q.id === s.stim), [sx, sy] = P(v, ...SRCPOS[src.pos]); x.strokeStyle = runColor(k) + '55'; x.setLineDash([3, 4]); x.lineWidth = 1; x.beginPath(); x.moveTo(a, b); x.lineTo(sx, sy); x.stroke(); x.setLineDash([]); }
    x.fillStyle = '#fff'; x.font = '11px Consolas'; x.fillText(`${runName(k).split(' ')[0]}: ${s.ia ? termLabel(s.ia) : s.act}${s.inf && s.inf.startsWith('E') ? ' · ' + s.inf : ''}${s.z ? ` · level ${(+s.z).toFixed(2)}` : ''}`, a + 12, b - 10 + ki * 14);
  });
  influenceLegend(x, w, h);
  const pc = {goal: '#poseN', choreo: '#poseE'};
  for (const k of Object.keys(pc)) { const c = $(pc[k]); if (!S.runs[k] || S.vis[k] === false) { fit(c); continue; } drawPose(c, S.runs[k], idxAt(S.runs[k], J.t), runColor(k)); }
}
const POSE_EDGES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28], [0, 11], [0, 12], [15, 19], [16, 20], [27, 31], [28, 32]];
function drawPose(c, r, i, color) {
  const s = r.samples[i]; if (!s) return;
  if (s.seg && drawSegmentPose(c, s, color)) return;                              // dataset-derived local articulation (both personalities)
  drawSimPose(c, r, i, color);                                                     // simulated articulation (assumed body)
}

// ------------------------------------------------------------------ 06 GENERATE (studio.js / generate_b.js)
$('#genBtn').onclick = () => runGenerate();
async function runGenerate(quiet) {
  if (!S.runs) return status('Run 04 PERFORM first.');
  const ov = S.runs.conditions?.source_override || null, t0 = performance.now();
  S.generated = generateAllB();                                   // one mode: new architecture from movement and spatial language
  S.generated.source_override = ov; S.generated.choreographic_variation = S.runs.conditions?.seed;
  S.generated.hash = Object.fromEntries(RUNKEYS().map(k => [k, geomHash(S.generated[k])]));
  if (!quiet) status(`${RUNKEYS().map(k => `${runName(k)} ${S.generated[k].length} components`).join(' · ')} — ${Math.round(performance.now() - t0)} ms, same rules and parameters for both.`);
  if (stage === 'generate') drawGenerate(); else if (stage === 'compare') drawCompare();
}
const genSlabs = k => S.generated[k].flatMap(p => p.slabs);
const pathOf = (k, a = 0.5) => ({pts: S.runs[k].samples.map(s => [s.x, s.y, s.z]), color: runColor(k), alpha: a, width: 1.2});
const genMode = () => 'B';                            // the fragment-preserving mode was removed from the studio (2026-12-04)
// OBJ + MTL: caps rasterised at 5 cm (holes kept, UV-mapped to the cutout), sides follow the contour exactly
function toOBJ(variants, label) {
  let o = `# THE BODY AS A SCENOGRAPHER — ${label}\n# session ${S.session}; metres; Z up. Caps: 5 cm raster of the SAM silhouette (holes kept), UV-mapped to the cutout PNG; sides: exact contour.\nmtllib ${label}.mtl\n`;
  let mtl = `# materials: cutout textures from SAM fragments\n`, vi = 1, vti = 1; const mats = new Set();
  const matOf = sl => { if (sl.mesh) { const m = 'arch_' + sl.mat; if (!mats.has(m)) { mats.add(m); const c = [1, 3, 5].map(i => (parseInt(sl.color.slice(i, i + 2), 16) / 255).toFixed(3)); mtl += `newmtl ${m}
Kd ${c.join(' ')}
d ${(sl.alpha ?? 1).toFixed(2)}

`; } return m; }
    if (!sl.frag) { const m = 'trace_' + sl.color.slice(1); if (!mats.has(m)) { mats.add(m); const c = [1, 3, 5].map(i => (parseInt(sl.color.slice(i, i + 2), 16) / 255).toFixed(3)); mtl += `newmtl ${m}\nKd ${c.join(' ')}\n\n`; } return m; }
    const f = frag(sl.frag), m = sl.frag.replace(/\W/g, '_') + '_' + f.session.replace(/\W/g, '_');
    if (!mats.has(m)) { mats.add(m); mtl += `newmtl ${m}\nKd 1 1 1\nmap_Kd ${f.session === S.session ? '' : '../' + f.session + '/'}${f.cutout || 'fragments/' + f.fragment_id + '.png'}\n\n`; } return m; };
  for (const v of variants) if (v.mass) {          // the unified solid: ONE closed object, shared vertices, one group per region / operation (triangles, outward normals)
    const M = v.mass; mats.add('arch_mass'); mtl += `newmtl arch_mass
Kd 0.949 0.941 0.922
d 1.00

`;
    o += `# unified solid mass: closed ${M.valid.closed}, non-manifold edges ${M.valid.non_manifold_edges}, inverted faces ${M.valid.inverted_faces}, self-intersections ${M.valid.self_intersections}, degenerate faces ${M.valid.degenerate_faces}
o ${v.tag}_unified_mass
usemtl arch_mass
`;
    M.V.forEach(q => { const w = w3(...q); o += `v ${w[0].toFixed(4)} ${w[1].toFixed(4)} ${w[2].toFixed(4)}
`; });
    M.groups.forEach((gname, gi) => { const fs = M.T.filter((_, ti) => M.G[ti] === gi); if (!fs.length) return; o += `g ${gname}
`; fs.forEach(t => { o += `f ${t[0] + vi} ${t[2] + vi} ${t[1] + vi}
`; }); });   // w3 mirrors y → winding reversed to keep normals outward
    vi += M.V.length; }
  for (const v of variants) for (const p of v.pieces) p.slabs.forEach((sl, si) => { if (v.mass && (p.rule === 'B17' || p.rule === 'B18')) return;
    o += `o ${v.tag}_${p.id}_${si}_rule_${p.rule.replace(/\W/g, '')}_${String(p.type || p.from).replace(/\W+/g, '_')}${p.frag ? '_' + p.frag : ''}${p.item ? '_' + p.item : ''}\nusemtl ${matOf(sl)}\n`;
    if (sl.mesh) { sl.V.forEach(q => o += `v ${q[0].toFixed(3)} ${q[1].toFixed(3)} ${q[2].toFixed(3)}\n`); sl.F.forEach(f => o += 'f ' + f.map(i => i + vi).join(' ') + '\n'); vi += sl.V.length; return; }
    const R = rasterRings(sl.rings, 0.05);
    const V = (a, b, t) => { const q = slabPt(sl, a, b, t); o += `v ${q[0].toFixed(3)} ${q[1].toFixed(3)} ${q[2].toFixed(3)}\n`; return vi++; };
    const VT = (a, b) => { o += `vt ${(a / sl.W).toFixed(4)} ${(sl.place === 'plan' ? 1 - b / sl.Hh : b / sl.Hh).toFixed(4)}\n`; return vti++; };
    for (let j = 0; j < R.ch; j++) { let i = 0; while (i < R.cw) { if (!R.occ[j * R.cw + i]) { i++; continue; } let k = i; while (k < R.cw && R.occ[j * R.cw + k]) k++;
      const a0 = i * R.r, a1 = k * R.r, b0 = j * R.r, b1 = (j + 1) * R.r;
      for (const t of [0, 1]) { const q = [[a0, b0], [a1, b0], [a1, b1], [a0, b1]], ids = q.map(([a, b]) => [V(a, b, t), VT(a, b)]); const ord = t ? ids : [...ids].reverse(); o += 'f ' + ord.map(([v1, t1]) => `${v1}/${t1}`).join(' ') + '\n'; }
      i = k; } }
    for (const ring of sl.rings) for (let i = 0; i < ring.length; i++) { const [a, b] = ring[i], [c, d] = ring[(i + 1) % ring.length]; const ids = [V(a, b, 0), V(c, d, 0), V(c, d, 1), V(a, b, 1)]; o += `f ${ids.join(' ')}\n`; }
  });
  return {obj: o, mtl};
}
$('#objBtn').onclick = () => saveSession(true);

// ------------------------------------------------------------------ 07 COMPARE → studio.js

// ------------------------------------------------------------------ save
async function saveSession(withObj) {
  const state = {session: S.session, saved: new Date().toISOString(), pinned: S.pinned, element_pins: S.elemPins, fragments: S.fragments, elements: S.elements, family: S.family,
    sensory_sources: S.sensory && {...S.sensory, positions: Object.fromEntries([...S.sensory.lights, ...S.sensory.sounds].map(s => [s.id, SRCPOS[s.pos]]))},
    choreography: {vocabulary: 'config/choreography_vocabulary.json', index: CH.index?.available ? {created: CH.index.created, segments: CH.segs.length, review_file: CH.index.review_file} : 'unavailable',
      selections: Object.fromEntries(RUNKEYS().map(k => [k, S.runs[k].events.filter(e => e.kind === 'choreo')])),
      honesty: 'segments are real, temporally continuous pieces of the designer videos (model-inferred pose); movement labels are measured-feature proxies; emotional/sound labels are interpretive, project-defined'},
    sensory_master: {...S.master}, personas: PERSONA, body: BODY, runs: S.runsBase, choreographic_variation: S.runsBase?.conditions?.seed, rules: RULES_B,
    generated: S.generated && Object.fromEntries(Object.entries(S.generated).map(([k, v]) => [k, RUNKEYS().includes(k) ? v.map(p => ({...p, slabs: p.slabs.length, faces: p.slabs.reduce((a, m) => a + (m.F ? m.F.length : 0), 0)})) : v])),
    models: S.models, honesty: {agents: 'two EXPERIMENTAL rule-based personalities (config/personalities/*.json) on shared infrastructure; seeded; not trained models; only the Choreographic Explorer selects choreography dataset segments',
      poses: 'PROJECT: Choreographic Explorer = MediaPipe 2D landmarks of the selected dataset segment (local articulation only); Goal-Oriented Explorer = SIMULATED procedural poses; stage trajectories are simulated for both',
      geometry: 'procedural movement-to-architecture translation shared by both personalities (generate_b.js): rules B1–B16 analyse the movement and build the influence field; B17 / B18 build ONE closed solid mass per personality (exported as one OBJ object with region groups, validated closed / manifold / non-self-intersecting); mode A also keeps 2.5D SAM silhouettes; deterministic (geometry hash per personality); sizes are designer assumptions; no 3D reconstruction from photographs',
      affordances: 'designer-editable hypotheses; rule-based suggestions from mask geometry'}};
  let obj = {};
  if (withObj && S.generated) {
    const tagOf = {goal: 'goal_oriented_explorer', choreo: 'choreographic_explorer'};
    for (const k of RUNKEYS()) { const r = toOBJ([{tag: k, pieces: S.generated[k], mass: MASSMESH[k]}], 'generated_' + tagOf[k]); obj[`generated_${tagOf[k]}.obj`] = r.obj; obj[`generated_${tagOf[k]}.mtl`] = r.mtl; }
    const r = toOBJ([{tag: 'original', pieces: S.elements.map(e => ({id: e.id, rule: 'composition', from: e.id, frag: e.frag, item: e.item, slabs: [slabOf(e)]}))}], 'original_composition');
    obj['original_composition.obj'] = r.obj; obj['original_composition.mtl'] = r.mtl;
  }
  try { const r = await api('/api/save', {session: S.session, state, obj}); status(`Saved ${r.saved.join(', ')} → ${r.dir}`); return r; } catch (e) { status('Save failed: ' + e.message); }
}
$('#saveBtn').onclick = () => saveSession(!!S.generated);
$('#blenderBtn').onclick = () => buildBlender();
async function buildBlender() {
  if (!S.generated) return status('Generate in 06 first.');
  $('#blenderOut').textContent = 'Saving OBJ/MTL, launching Blender if needed and calling the MCP server…'; await saveSession(true);
  try {
    const r = await api('/api/blender', {session: S.session}); $('#blenderImg').src = r.render_url; $('#blenderImg').hidden = false;
    $('#blenderOut').innerHTML = `MCP tools called: ${r.mcp.tools_called.join(', ')} (${r.mcp.server}) · Blender ${r.blender}<br>${Object.entries(r.variants).map(([k, v]) => `${k}: ${v.objects} objects, ${v.faces} faces, rules ${v.rules.join('/')}`).join('<br>')}<br>saved ${r.blend}`;
    return r;
  } catch (e) { $('#blenderOut').textContent = 'Blender/MCP failed: ' + e.message; }
}
$('#agentBtn').onclick = () => askAgent($('#agentIn').value);
$('#agentIn').onkeydown = e => { if (e.key === 'Enter') askAgent($('#agentIn').value); };
$('#agentClose').onclick = () => { $('#agentPanel').hidden = true; };
async function askAgent(msg) {
  if (!msg.trim()) return; $('#agentPanel').hidden = false; $('#agentOut').textContent = 'Qwen3 (Ollama) is choosing tools…';
  try {
    const r = await api('/api/agent', {message: msg, session: S.session});
    $('#agentOut').textContent = `${r.answer}\n\n— ${r.tool_calls.length} tool call(s), ${r.seconds} s, model ${r.model}\n` + r.tool_calls.map(c => `• ${c.tool}(${JSON.stringify(c.arguments)}) ${c.ok ? 'ok' : 'ERROR'} ${c.seconds}s\n  ${c.result_excerpt.slice(0, 300)}`).join('\n');
    const ids = (r.tool_calls.find(c => c.tool === 'search_archive')?.result_excerpt.match(/AOS-SRC-\d{5}/g)) || [];
    if (ids.length) { S.sem = Object.fromEntries(ids.map((id, i) => [id, 1 - i * 0.01])); renderGrid(); }
    return r;
  } catch (e) { $('#agentOut').textContent = 'Agent failed: ' + e.message; }
}

// ------------------------------------------------------------------ end-to-end test with the real datasets (/?autotest=1)
// IDE images found by CLIP category search -> SAM -> subtypes + movement invitations -> sources ON/OFF -> compose
// -> both personalities -> PROJECT override -> generate -> compare -> save. Every check is logged; failures throw.
async function autotest() {
  const log = [], ok = (k, v) => log.push(`${k}: ${v}`), must = (c, m) => { if (!c) throw new Error('check failed: ' + m + ' | ' + log.join(' | ')); ok('check', m); };
  S.session = 'EXAMPLE_TWO_PERSONALITIES'; $('#sessionId').textContent = S.session;
  go('select');
  const CATS = [['furniture', 'chair'], ['curtain_membrane', 'curtain'], ['vertical_circulation', 'stair']], picks = [];
  for (const [cat, sub] of CATS) {
    await categorySearch(cat); const top = Object.entries(S.sem || {}).sort((a, b) => b[1] - a[1]);
    must(top.length > 0, `category search ${cat} returns images (${top.length})`);
    picks.push({cands: top.map(([i]) => i).filter(i => !picks.some(p => p.cands?.includes(i) && p.item === i)).slice(0, 6), sub});
  }
  for (const p of picks) { p.item = p.cands.find(i => !picks.some(q => q !== p && q.item === i)); S.elemPins[p.item] = [[0.5, 0.55]]; if (!S.pinned.includes(p.item)) S.pinned.push(p.item); }
  categorySearch(null); renderGrid(); ok('select', `${S.pinned.join(', ')} · counter "${$('#pinCount').textContent}"`);
  must(!/pending/i.test($('#grid').textContent), 'no "Pending" labels in the grid');

  go('extract');
  for (const p of picks) {
    for (const id of p.cands) {                          // the next image of the folder if SAM finds no confident mask at the test pin
      if (picks.some(q => q !== p && q.item === id)) continue;
      if (id !== p.item) { S.pinned = S.pinned.filter(i => i !== p.item); delete S.elemPins[p.item]; p.item = id; S.elemPins[id] = [[0.5, 0.55]]; S.pinned.push(id); }
      selectX(p.item); renderExtract(); await usePin(0); ok('segment ' + p.item, ($('#status').textContent || 'ok') + ' ' + $('#maskInfo').textContent.slice(0, 70)); if (X.preview) break; }
    const f = await confirmFragment();
    must(f && /sam/i.test(f.method), `${p.item} segmented by ${f?.method} (${$('#status').textContent})`);
    ok(f.fragment_id, `CLIP suggestion ${JSON.stringify((f.type_suggestion?.ranking || f.type_suggestion || []).slice?.(0, 2) || f.type_suggestion)} · inferred ${f.element_type}`);
    const before = [...f.movements]; setFragType(f, p.sub); ok(f.fragment_id + ' set to ' + p.sub, `movements ${before.join(',')} → ${f.movements.join(',')}`); }
  const f0 = S.fragments[0]; f0.movements = ['sit', 'lean', 'pause']; f0.movements_set_by = 'designer'; f0.qualities = ['slow'];
  setFragType(f0, 'bench'); must(f0.movements.join() === 'sit,lean,pause', 'changing the subtype keeps designer-chosen movements');
  must(S.fragments.every(f => !f.movements.length || f.movements.every(m => feasibleSet(f.element_type).has(m))), 'all invitations feasible for their subtype');
  // remove + undo
  const nF = S.fragments.length; removeFragment(S.fragments.at(-1)); must(S.fragments.length === nF - 1, 'remove fragment'); $('#undoBtn').click(); must(S.fragments.length === nF, 'undo restores fragment');
  // sources: configure without activating, then switch two on
  must([...S.sensory.lights, ...S.sensory.sounds].every(s => !s.active), 'all sources start OFF');
  S.sensory.lights[0].colour = 'red'; must(!S.sensory.lights[0].active, 'configuring a light does not activate it');
  toggleSource(S.sensory.lights[0]); toggleSource(S.sensory.sounds[1]);
  CH.fragTab = 'light'; renderFrags(); ok('light panel ON/OFF buttons', $$('#fragList .tog').length); must($('#fragList [data-master="light"]'), 'Lighting master switch is in 02 Extract');
  CH.fragTab = 'sound'; renderFrags(); must($('#fragList [data-master="sound"]') && $$('#fragList select[data-sound]').length === S.sensory.sounds.length, 'Sound master switch and sound sources are in 02 Extract'); CH.fragTab = 'spatial'; renderFrags();

  go('compose'); S.elements.forEach((e, i) => { e.x = 5 + i * 4.5; e.y = 5 + (i % 2) * 4; }); OCC.clear(); drawCompose();
  must(!$('#c3d'), 'no 3D view in COMPOSE');
  ok('compose', S.elements.map(e => `${e.id} ${e.type} ${e.width}×${e.length ?? '—'} m infl ${e.influence}`).join(' · '));

  go('perform'); runPerformers(); const ks = RUNKEYS();
  must(ks.length === 2 && ks.includes('goal') && ks.includes('choreo'), 'exactly two personalities: ' + ks.join(','));
  for (const k of ks) { const r = S.runs[k], ia = r.events.filter(e => e.kind === 'interaction');
    ok(k, JSON.stringify(r.summary)); ok(k + ' interactions', ia.slice(0, 8).map(e => `${e.el}:${e.ia}(${e.role})${e.stim ? '←' + e.stim.id : ''}`).join(' '));
    must(ia.length > 0, k + ' performs concrete interactions');
    ok(k + ' targets', r.events.filter(e => e.kind === 'target' || e.kind === 'visit_end').map(e => `${e.t}:${e.kind === 'target' ? e.el + ' ' + e.reason : 'end ' + e.el}`).join(' ; '));
    const ids = new Set([S.sensory.lights[0].id, S.sensory.sounds[1].id]);
    must(r.samples.every(s => (!s.src || ids.has(s.src)) && (!s.stim || ids.has(s.stim))) && r.events.every(e => !e.stim || ids.has(e.stim.id)), k + ': only ACTIVE sources influence the agent'); }
  must(JSON.stringify(S.runs.goal.summary) !== JSON.stringify(S.runs.choreo.summary), 'the two personalities behave differently');
  must(S.runs.choreo.events.some(e => e.kind === 'choreo') && S.runs.goal.events.some(e => e.kind === 'choreo'), 'both personalities select dataset segments (fragment sub-datasets)');
  const sig = k => S.runs[k].events.map(e => e.kind + e.el + (e.ia || '')).join();
  const s7 = sig('choreo'); $('#seed').value = 8; runPerformers(); must(sig('choreo') !== s7, 'Choreographic Variation 8 differs from 7'); $('#seed').value = 7; runPerformers();
  must($('#tline').width > 0, 'timeline drawn');

  go('project'); J.t = tmax() * 0.4; drawProject(); await new Promise(r => setTimeout(r, 1500)); drawProject();
  ok('dataset segment poses loaded', Object.values(CH.pose).filter(p => p && p.frames).length);
  // sensory configuration only in 02 EXTRACT: PROJECT and COMPOSE are read-only views of it
  must(!$('#lightOn') && !$('#soundOn') && !$$('#projSources button, #projSources select, #projSources [data-ptog]').length && /02 Extract/.test($('#projSources').textContent), 'PROJECT shows the sensory conditions read-only (no light / sound controls)');
  go('compose'); must(!$$('#srcState button, #srcState select').length && !$('#srcState .srcPlan').onclick && /02 Extract/.test($('#srcState').textContent), 'COMPOSE shows the sensory conditions read-only'); go('project');
  { const L0id = S.sensory.lights[0].id; toggleSource(S.sensory.lights[0]); must(!S.runs && !S.generated, 'a sensory change in 02 clears the earlier performance (no outdated results)');
    runPerformers(); must(S.runs.goal.events.every(e => !e.stim || e.stim.id !== L0id) && S.runs.conditions.sources.lights[0].active === false, 'a source switched off in 02 no longer influences (re-performed with the 02 configuration)');
    toggleSource(S.sensory.lights[0]); runPerformers(); go('project'); }
  // sound sources: only the configured sound folder, audible when active
  const snd = S.models.sounds; must(['rhythmic', 'meditative', 'high_pitched', 'bass'].every(c => snd[c]?.present), 'four sound recordings present: ' + Object.values(snd).map(q => q.file).join(', '));
  for (const c of Object.keys(snd)) { const rq = await fetch('/api/sound?cat=' + c); must(rq.ok && /audio|mpeg/.test(rq.headers.get('content-type') || '') && +rq.headers.get('content-length') === snd[c].bytes, `/api/sound ${c} serves ${snd[c].file} (${snd[c].bytes} bytes)`); }
  // sound behaviour (orientation only), audio and playback: validation scenarios S5, S6 and S9 below
  // light zones: entering a light cone changes the gait
  const Wg = fields(rasterWorld()), l1 = S.sensory.lights[0].active, lv = {}; for (const col of ['red', 'grey']) { S.sensory.lights[0].colour = col; S.sensory.lights[0].active = true; const r = simulate('choreo', 7, Wg), zi = r.samples.filter(q => q.lz && !q.ia);
    lv[col] = {in_zone: zi.length, mean_v: +(zi.reduce((a, q) => a + q.v, 0) / (zi.length || 1)).toFixed(2), enters: r.events.filter(e => e.kind === 'light_enter').length}; }
  S.sensory.lights[0].colour = 'red'; S.sensory.lights[0].active = l1; ok('light gait (choreo, in L1 cone)', JSON.stringify(lv));
  must(lv.red.enters > 0 && lv.red.mean_v > lv.grey.mean_v, 'light zone observable: red quickens, grey slows the performer inside the cone');
  // context-aware choreography
  const ch = S.runs.choreo, ce = ch.events.filter(e => e.kind === 'choreo'), segOf = id => CH.segs.find(q => q.segment_id === id);
  must(ce.length > 0 && ce.every(e => e.interaction && e.fragment && e.family), 'dataset segments only during fragment interactions');
  must(ce.every(e => e.fallback ? FAMILIES[e.family] : CH.map.categories[e.category]?.segments[e.el]), 'every retrieved segment belongs to the Choregrophy sub-dataset of its fragment (or is a declared fallback)');
  must(ch.samples.every(q => !q.seg || q.ia), 'no dance segment while travelling');
  const loc = {}; ch.samples.filter(q => !q.ia).forEach(q => loc[q.act] = (loc[q.act] || 0) + 1); ok('choreo travel acts', JSON.stringify(loc));
  const LOCOS = new Set(['walk', 'run', 'pause', 'step', 'orient', 'walk_level', 'crawl', 'duck', 'pass_through', 'blocked']); must(Object.keys(loc).length && Object.keys(loc).every(a => LOCOS.has(a)), 'travel between fragments is plain locomotion (walk / run / pause / step / reorient)');
  ok('dataset share of choreo samples', (100 * ch.samples.filter(q => q.seg).length / ch.samples.length).toFixed(0) + ' % (interaction samples ' + (100 * ch.samples.filter(q => q.ia).length / ch.samples.length).toFixed(0) + ' %)');
  ok('families used', [...new Set(ce.map(e => `${e.fragment}:${e.family}:${e.interaction}`))].join(' '));
  ok('videos used', `${new Set(ce.map(e => e.video)).size} of ${Object.keys(CH.index.videos).length}`);

  // ---- 06 GENERATE: movement-to-architecture translation
  go('generate'); await runGenerate(); const hs = {...S.generated.hash}, eqH = a => JSON.stringify(a) === JSON.stringify(hs);
  for (const k of ks) { ok('generate ' + k, `${S.generated[k].length} components · ${JSON.stringify(S.generated.stats[k])}`); ok('types ' + k, [...new Set(S.generated[k].map(p => p.rule + ' ' + p.type.split(' ·')[0]))].join(', ')); }
  must($('#motionSrc').tagName === 'DIV' && /Simulated Agents/.test($('#motionSrc').textContent), 'motion source shown as a label (no dropdown)');
  await runGenerate(true); must(eqH(S.generated.hash), 'identical performance + parameters → identical geometry (hash ' + JSON.stringify(hs) + ')');
  must(ks.every(k => S.generated[k].every(p => p.slabs.every(m => !m.mesh || m.V.every(v => v.every(Number.isFinite))))), 'no invalid vertices');
  must(hs.goal !== hs.choreo, 'the two performances produce different architectures');
  must(ks.every(k => S.generated[k].every(p => p.events.every(i => S.runs[k].events[i]) && p.elements.every(id => S.elements.some(e => e.id === id)))), 'every component references recorded events and composed fragments');
  must(ks.every(k => S.generated.stats[k].built_len <= S.runs[k].summary.path_length_m + 1), 'built circulation never exceeds the travelled distance (returns become layers)');
  must(S.generated.stats.choreo.dataset_articulation > 0 && S.generated.stats.goal.dataset_articulation > 0, 'articulation from the dataset for both personalities');
  { const hh = []; for (const v of [0, 1]) { setParam('enc', v); await runGenerate(true); hh.push({...S.generated.hash}); } setParam('enc', PDEF.enc);
    must(hh.some(h => h.choreo !== hs.choreo || h.goal !== hs.goal), 'the Compactness control changes the primary mass'); }
  setParam('cont', 0); await runGenerate(true); ok('Continuity 0 → choreo hash', S.generated.hash.choreo); setParam('cont', PDEF.cont); await runGenerate(true); must(eqH(S.generated.hash), 'restored parameters restore the geometry');
  // stimuli act only through movement: switching a light off re-simulates, and the architecture follows
  toggleSource(S.sensory.lights[0]); must(!S.generated, 'a sensory change in 02 clears the earlier architecture (never presented as current)'); runPerformers(); await runGenerate(true);
  ok('light L1 OFF → hashes', JSON.stringify(S.generated.hash)); must(!eqH(S.generated.hash), 'switching a light off (02) changes the movement and therefore the architecture');
  toggleSource(S.sensory.lights[0]); runPerformers(); await runGenerate(true); must(eqH(S.generated.hash), 'restoring the 02 configuration restores the same architecture');
  // Choreographic Variation and fragment invitations
  go('perform'); $('#seed').value = 8; runPerformers(); await runGenerate(true); const h8 = {...S.generated.hash}; must(h8.choreo !== hs.choreo, 'Choreographic Variation 8 → different architecture');
  $('#seed').value = 7; runPerformers(); await runGenerate(true); must(eqH(S.generated.hash), 'Choreographic Variation 7 re-simulated → identical architecture');
  const fC = S.fragments.find(f => f.element_type === 'curtain'), mv0 = [...fC.movements], by0 = fC.movements_set_by; fC.movements = ['touch', 'pause']; fC.movements_set_by = 'designer';
  runPerformers(); await runGenerate(true); must(!eqH(S.generated.hash), 'changing the curtain invitations changes the architecture'); fC.movements = mv0; fC.movements_set_by = by0; runPerformers(); await runGenerate(true);
  must(!document.querySelector('[name=genMode]') && genMode() === 'B', 'fragment-preserving mode removed from the studio');
  // ================= solid-based architectural massing (2026-12-07: bay-grid building mass, B17 / B18)
  const MV = k => S.generated.stats[k].mass?.validation, mst = k => S.generated.stats[k].mass, avgA = a => a.reduce((x, y) => x + y, 0) / (a.length || 1);
  const solidOK = () => ks.every(k => MASSMESH[k] && MV(k).closed && MV(k).non_manifold_edges === 0 && MV(k).inconsistent_normals === 0 && MV(k).outward_normals && MV(k).degenerate_faces === 0 && MV(k).inverted_faces === 0 && MV(k).self_intersections === 0);
  for (const k of ks) ok('solid mass ' + k, JSON.stringify(mst(k)));
  must(ks.every(k => /bay-grid/.test(mst(k)?.method || '')), 'the trajectory-buffered mass is replaced by the bay-grid solid massing');
  must(ks.every(k => S.generated[k].length && S.generated[k].every(p => (p.rule === 'B17' || p.rule === 'B18') && /^bay /.test(p.measurements.region))), 'the final architecture consists only of regions (bays) of ONE solid mass — no path walls, ribs, membranes or lines as geometry');
  must(ks.every(k => MASSMESH[k] && MV(k).closed && MV(k).non_manifold_edges === 0 && MV(k).inconsistent_normals === 0 && MV(k).outward_normals), 'closed, edge-manifold, consistently and outward oriented solid (watertight) for both personalities');
  must(ks.every(k => MV(k).degenerate_faces === 0 && MV(k).unreferenced_vertices === 0 && MV(k).inverted_faces === 0 && MV(k).self_intersections === 0 && MV(k).thinnest_solid_m >= 0.4 - 1e-6), 'no degenerate faces, loose vertices, inverted faces, self-intersections or solids thinner than 0.4 m (' + ks.map(k => k + ' deformation ×' + MV(k).deformation_scale).join(', ') + ')');
  must(ks.every(k => mst(k).volume_m3 > 150 && mst(k).footprint_m2 > 25 && mst(k).max_h >= 3), 'genuinely volumetric building mass (' + ks.map(k => `${k} ${mst(k).volume_m3} m³, ${mst(k).footprint_m2} m², max ${mst(k).max_h} m, bays ${mst(k).bays} of ${mst(k).bay_m.join(' × ')} m`).join(' · ') + ')');
  must(ks.every(k => { const M = MASSMESH[k], seen = new Set([M.T[0][0]]), adj = new Map(); M.T.forEach(t => t.forEach(a => t.forEach(b => { if (a !== b) (adj.get(a) || adj.set(a, []).get(a)).push(b); }))); const q = [M.T[0][0]];
    while (q.length) { const a = q.pop(); for (const b of adj.get(a) || []) if (!seen.has(b)) { seen.add(b); q.push(b); } } return seen.size === M.V.length; }), 'ONE connected solid per personality (no disconnected components)');
  must(ks.every(k => Math.min(...MASSMESH[k].V.map(v => v[2])) > -1e-6 && MASSMESH[k].V.some(v => v[2] === 0)), 'grounded: the mass stands on z = 0, nothing below the ground');
  must(ks.every(k => { const P = S.generated[k].filter(p => p.measurements.primary === 'primary mass'); return P.length >= 3 && avgA(P.map(p => p.measurements.plan_area_m2)) >= 6; }), 'a building of structural bays (≥ 3 primary bays, mean ≥ 6 m²) — not a buffered movement path (' + ks.map(k => k + ' ' + mst(k).primary_bays + ' primary bays').join(', ') + ')');
  must(ks.every(k => mst(k).roof_levels >= 2 && mst(k).roof_levels <= 18 && mst(k).height_var > 0.2), 'legible roof profile: a few distinct roof levels with height variation (' + ks.map(k => `${k} ${mst(k).roof_levels} levels, σ ${mst(k).height_var} m`).join(' · ') + ')');
  must(ks.every(k => mst(k).void_ratio > 0 && Object.values(mst(k).voids).reduce((a, b) => a + b, 0) > 0), 'solid–void relationship: subtractive voids inside the mass (' + ks.map(k => `${k} ${JSON.stringify(mst(k).voids)} void ratio ${mst(k).void_ratio}`).join(' · ') + ')');
  must(ks.every(k => S.generated[k].some(p => /entrance/.test(p.measurements.operations))), 'entrances where the performer entered / left');
  must(ks.every(k => S.generated[k].filter(p => p.rule === 'B18').every(p => p.events.length || /entrance|openings/.test(p.measurements.operations))), 'every void has a recorded justification (event, entrance or porosity)');
  must(ks.some(k => mst(k).deformed_bays > 0), 'bays are transformed by rotation / shear / taper / fold (' + ks.map(k => k + ' ' + mst(k).deformed_bays + ' deformed bays').join(', ') + ')');
  must(ks.every(k => S.generated[k].length <= 40), 'bounded region count (' + ks.map(k => k + ' ' + S.generated[k].length).join(', ') + ')');
  must(ks.every(k => /\S/.test(S.generated.stats[k].character || '')), 'movement character still recorded (' + ks.map(k => k + ': ' + S.generated.stats[k].character).join(' | ') + ')');
  must(ks.every(k => S.generated[k].every(p => p.slabs.every(m => m.FE && m.FE.length === m.F.length))), 'feature edges recorded for every face (architectural edges in the viewport)');
  ok('mass regions', ks.map(k => k + ': ' + S.generated[k].map(p => `${p.id} ${p.type} [${p.measurements.cells}]`).join(', ')).join(' | '));
  { const obj = toOBJ([{tag: 'choreo', pieces: S.generated.choreo, mass: MASSMESH.choreo}], 't').obj, objs = (obj.match(/^o /gm) || []).length, fl = obj.split('\n').filter(l => l.startsWith('f ')).map(l => l.slice(2).split(' ').map(Number)), E = new Map();
    fl.forEach(f => f.forEach((a, i) => { const b = f[(i + 1) % f.length], kk = Math.min(a, b) + ',' + Math.max(a, b), e = E.get(kk) || [0, 0]; e[0]++; e[1] += a < b ? 1 : -1; E.set(kk, e); }));
    must(objs === 1 && [...E.values()].every(([n, d]) => n === 2 && d === 0) && (obj.match(/^g /gm) || []).length === S.generated.choreo.length, `OBJ export: ONE closed object with ${(obj.match(/^g /gm) || []).length} bay groups, every edge shared by exactly two faces`); }
  const SL = ['expand', 'svar', 'gesture', 'height', 'levels', 'density', 'spacing'];
  for (const id of SL) setParam(id, PV[id].max);
  await runGenerate(true); must(solidOK(), 'all expressive sliders at maximum: the solid stays closed and valid (' + ks.map(k => k + ' ×' + MV(k).deformation_scale).join(', ') + ')');
  for (const id of SL) setParam(id, PDEF[id]); await runGenerate(true); must(eqH(S.generated.hash), 'defaults restored → identical');
  setParam('grain', 1); await runGenerate(true); must(S.generated.hash.choreo !== hs.choreo && solidOK(), 'Roof level step → height steps of the mass change'); setParam('grain', PDEF.grain); await runGenerate(true); must(eqH(S.generated.hash), 'grain restored → identical');
  setParam('bay', PV.bay.max); await runGenerate(true); must((S.generated.hash.choreo !== hs.choreo || S.generated.hash.goal !== hs.goal) && solidOK(), 'Structural bay → different bay subdivision, still valid (' + ks.map(k => `${k} ${mst(k).bays} ${JSON.stringify(MV(k))}`).join(' · ') + ')'); setParam('bay', PDEF.bay); await runGenerate(true); must(eqH(S.generated.hash), 'bay restored → identical');
  // fragment-specific choreography: each fragment retrieves its own material, matching its subtype signature
  { const ce2 = S.runs.choreo.events.filter(e => e.kind === 'choreo'), byF = {}; ce2.forEach(e => (byF[e.fragment] = byF[e.fragment] || []).push(e));
    must(ce2.every(e => e.parts.body != null && e.parts.invitations != null && e.parts.profile != null && e.tendency && e.subtype), 'every retrieval records subtype tendency, body, invitation and profile fit');
    const segsOf = f => new Set(byF[f].map(e => e.el)), Fs = Object.keys(byF); let shared = 0, tot = 0;
    Fs.forEach(f => segsOf(f).forEach(sg => { tot++; if (Fs.some(g => g !== f && segsOf(g).has(sg))) shared++; }));
    must(tot > 0 && shared / tot <= 0.2, `fragments do not share the same dance material (${shared} of ${tot} segments shared)`);
    const fitM = (f, el) => { const sg = fragmentSignature(S.elements.find(e => e.id === el)); const v = byF[f].map(e => sigFit(CH.segs.find(q => q.segment_id === e.el), sg.w)); return v.reduce((a, b) => a + b, 0) / v.length; };
    const tab = Fs.map(f => `${f}(${byF[f][0].subtype}): own ${fitM(f, f).toFixed(2)} vs others ${Fs.filter(g => g !== f).map(g => fitM(f, g).toFixed(2)).join('/')}`); ok('signature fit', tab.join(' · '));
    const poolFit = f => { const e = S.elements.find(x => x.id === f), sg = fragmentSignature(e), pool = fragmentPool('pause', e.type).pool; return pool.reduce((a, q) => a + sigFit(q, sg.w), 0) / pool.length; };
    ok('signature fit vs sub-dataset mean', Fs.map(f => `${f}: selected ${fitM(f, f).toFixed(2)} vs pool ${poolFit(f).toFixed(2)}`).join(' · '));
    must(Fs.every(f => fitM(f, f) >= poolFit(f) - 0.01), 'inside its sub-dataset, each fragment selects segments that fit its subtype signature at least as well as the sub-dataset average');
    ok('tendencies', Fs.map(f => `${f}: ${byF[f][0].tendency}`).join(' · ')); }
  // ================= architectural form generation — combined influences (2026-12-06, B15 / B16)
  { must(CH.arch && CH.arch.parameters && ruleB('B16') && ruleB('B13').retired && ruleB('B14').retired, 'influence matrix loaded (config/architecture_influences.json); B13 / B14 retired as separate objects');
    must(ks.every(k => !S.generated[k].some(q => q.rule === 'B13' || q.rule === 'B14' || q.rule === 'B11')), 'no separate light / sound objects: colour and sound act on the shared geometry');
    const P0 = Object.keys(CH.arch.parameters); ok('shared parameter set', P0.length + ' parameters: ' + P0.join(', '));
    for (const k of ks) { const t = S.generated.stats[k];
      ok('influence ' + k, `samples ${JSON.stringify(t.channel_samples)} · along the built path: fragment ${t.fragment_len} m, movement ${t.movement_len} m, quality ${t.quality_len} m, colour ${t.light_len} m ${JSON.stringify(t.colour_by)}, sound ${t.sound_len} m · strongest mean |param| ${Object.entries(t.influence).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([p, v]) => p + ' ' + v).join(', ')}`);
      must(t.channel_samples.fragment > 0 && t.channel_samples.movement > 0 && t.channel_samples.quality > 0 && t.movement_len > 0, `${k}: fragment, movement and quality channels act on the geometry`); }
    must(JSON.stringify(Object.keys(S.generated.stats.goal.influence).sort()) === JSON.stringify(Object.keys(S.generated.stats.choreo.influence).sort()), 'the same influence rules and parameter set for both personalities');
    const withInf = k => S.generated[k];
    must(ks.every(k => withInf(k).every(p => p.measurements.influence && typeof p.measurements.influence === 'object')), 'every envelope, pocket and fragment component records its channel contributions (provenance)');
    // fragment influences become solid operations on the same mass
    const opsOf = k => S.generated[k].filter(p => p.measurements.operations && p.measurements.operations !== 'none');
    ok('mass operations', ks.map(k => k + ': ' + opsOf(k).map(p => `${p.id} ${p.measurements.region}: ${p.measurements.operations}`).join(' / ')).join(' | '));
    must(ks.every(k => opsOf(k).some(p => p.elements.length)), 'engaged fragments transform the mass through operations (both personalities)');
    must(ks.every(k => S.generated[k].every(p => p.slabs.every(m => m.mat === 'structure'))), 'neutral material (colour highlight is optional display only)');
    // controlled probes of the field (same function as the generator; synthetic samples are used ONLY for these tests)
    const mkRun = arr => ({dt: 0.1, samples: arr.map((q, i) => ({t: +(i * 0.1).toFixed(2), h: 0, v: 0, ia: null, inf: null, lz: null, snd: null, sdeg: 0, ...q})), events: []});
    const fieldOf = rr => influenceField('choreo', rr, rr.samples.map(() => ({expand: 0.5})));
    const far = [W - 0.6, 0.6], line = (n, q, x0 = far[0], y0 = far[1], dx = 0) => Array.from({length: n}, (_, i) => ({x: x0 - dx * i, y: y0, ...q}));
    // sound: continuous in magnitude, signed in direction, absent when OFF
    const snd0 = S.sensory.sounds[0], sa0 = snd0.active; snd0.active = true;
    const sAt = deg => fieldOf(mkRun(line(30, {snd: snd0.id, sdeg: deg}))).at(...far).f;
    const tw = [10, 15, 45, 90].map(d => sAt(d).twist), tn = sAt(-45).twist; ok('sound twist at 10° / 15° / 45° / 90° / −45°', tw.map(v => v.toFixed(3)).join(' / ') + ' / ' + tn.toFixed(3));
    must(tw[0] < tw[1] && tw[1] < tw[2] && tw[2] < tw[3] && tw[1] > 0 && tn < 0 && Math.abs(Math.abs(tn) - tw[2]) < 1e-6, 'sound deformation grows continuously with the orientation change (15° subtle → 90° strong) and follows its direction');
    S.master.sound = false; must(Math.abs(sAt(90).twist) < 1e-9, 'Sound OFF → no sound deformation'); S.master.sound = true;
    snd0.active = sa0;
    // colour: localised, by colour, opposing colours by strength, none when the cone did not act or lighting is OFF
    const L0 = S.sensory.lights[0], la0 = L0.active, lc0 = L0.colour; L0.active = true; let lp = null;
    for (let x = 0.5; x < W && !lp; x += 0.5) for (let y = 0.5; y < H && !lp; y += 0.5) if (lightZone([x, y], L0) > 0.6) lp = [x, y];
    const cAt = (col, lz = true) => { L0.colour = col; const F = fieldOf(mkRun(line(30, {lz: lz ? L0.id : null}, lp[0], lp[1]))), o = F.at(...lp); return {f: Object.fromEntries(P0.map((q, j) => [q, o.C.colour[j]])), I: o.I.colour, far: F.at(lp[0] + 3, lp[1]).I.colour}; };   // the colour channel's own contribution
    if (lp) { const rd = cAt('red'), bl = cAt('blue'), ye = cAt('yellow'), gr = cAt('grey'), nz = cAt('red', false);
      ok('colour at the lit position', `red height ${rd.f.height.toFixed(2)} twist ${rd.f.twist.toFixed(2)} angularity ${rd.f.angularity.toFixed(2)} · blue height ${bl.f.height.toFixed(2)} compression ${bl.f.compression.toFixed(2)} · yellow width ${ye.f.width.toFixed(2)} porosity ${ye.f.porosity.toFixed(2)} · grey ${Math.max(...Object.values(gr.f).map(Math.abs)).toFixed(3)} · 3 m away I ${rd.far.toFixed(3)}`);
      must(rd.f.height > 0.1 && rd.f.twist > 0.1 && bl.f.height < -0.1 && bl.f.compression > 0.1 && ye.f.width > 0.1 && ye.f.porosity > 0.1, 'red → taller / twisted, blue → lower / compressed, yellow → wider / porous');
      must(Object.values(gr.f).every(v => Math.abs(v) < 1e-9) && Object.values(nz.f).every(v => Math.abs(v) < 1e-9), 'grey (white) neutral; a cone that did not act on the performer (no sample.lz) has no effect');
      must(rd.far < 0.02, 'colour influence is localised where the colour acted');
      S.master.light = false; must(Object.values(cAt('red').f).every(v => Math.abs(v) < 1e-9), 'Lighting OFF → no colour deformation'); S.master.light = true; }
    else ok('colour probe', 'no position lit by ' + L0.id + ' — skipped');
    L0.active = la0; L0.colour = lc0;
    // time and space: staying is stronger, not longer; travel spreads; revisits accumulate within bounds
    const st = fieldOf(mkRun(line(40, {ia: 'jump', inf: null}))), tr = fieldOf(mkRun(line(40, {ia: 'jump', inf: null}, far[0], far[1], 0.1)));
    const st2 = fieldOf(mkRun(line(120, {ia: 'jump', inf: null})));
    const Ist = st.at(...far).I.movement, Itr = tr.at(...far).I.movement, Ist3 = st.at(far[0] - 3, far[1]).I.movement, Itr3 = tr.at(far[0] - 3, far[1]).I.movement, I2 = st2.at(...far).I.movement;
    ok('stationary vs travelling (4 s of jump)', `at the spot ${Ist.toFixed(2)} vs ${Itr.toFixed(2)} · 3 m along ${Ist3.toFixed(2)} vs ${Itr3.toFixed(2)} · 12 s stationary ${I2.toFixed(2)}`);
    must(Ist > Itr && Itr3 > Ist3 + 0.1 && Ist3 < 0.02, 'a stationary performer → stronger, local influence; travel → influence spread over the region');
    must(I2 > Ist && I2 <= 1, 'longer / repeated presence accumulates, bounded (saturation)');
    // no double counting: red light + an angular movement saturate instead of adding
    L0.active = true; L0.colour = 'red';
    if (lp) { const Fd = fieldOf(mkRun(line(30, {lz: L0.id, ia: 'change_direction'}, lp[0], lp[1]))).at(...lp), a = Fd.C.colour[P0.indexOf('angularity')], m = Fd.C.movement[P0.indexOf('angularity')], g = CH.arch.combination.gain;
      ok('red + change of direction (angularity)', `colour ${a.toFixed(2)} + movement ${m.toFixed(2)} → ${Fd.f.angularity.toFixed(3)} (plain sum would give ${Math.tanh(g * (a + m)).toFixed(3)})`);
      must(a > 0 && m > 0 && Fd.f.angularity < Math.tanh(g * (a + m)) - 1e-3 && Fd.f.angularity > Math.tanh(g * Math.max(a, m)) - 1e-6, 'same-sign influences saturate (no double counting of angularity)'); }
    L0.active = la0; L0.colour = lc0;
    // sliders: colour / sound deformation and highlight
    const cs0 = ks.map(k => mst(k).colour_bays + mst(k).sound_bays); ok('colour / sound bays', ks.map(k => `${k} colour ${mst(k).colour_bays} · sound ${mst(k).sound_bays}`).join(' | '));
    setParam('colourk', 0); setParam('sonic', 0); await runGenerate(true); const hz = {...S.generated.hash};
    must(ks.every((k, i) => !cs0[i] || hz[k] !== hs[k]), 'colour and sound produce actual geometric differences in the bays they acted on');
    must(ks.every(k => mst(k).colour_bays === 0 && mst(k).sound_bays === 0), 'Colour / Sound deformation 0 → no colour- or sound-transformed bays');
    must(ks.every(k => S.generated.stats[k].light_len === 0 && S.generated.stats[k].sound_len === 0), 'Colour / Sound deformation 0 → no colour or sound deformation');
    ok('deformation 0 → hashes', JSON.stringify(hz) + ' (light ' + ks.map(k => hs && S.generated.stats[k].light_len).join('/') + ')');
    setParam('colourk', PDEF.colourk); setParam('sonic', PDEF.sonic); setParam('tint', 0); await runGenerate(true); must(eqH(S.generated.hash), 'Colour highlight is display only (geometry identical)');
    setParam('tint', PDEF.tint); await runGenerate(true); must(eqH(S.generated.hash), 'defaults restored → identical');
    // master switches act on the generated architecture
    setMaster('light', false); must(!S.generated, 'Lighting OFF (02) clears the earlier architecture'); runPerformers(); await runGenerate(true); must(ks.every(k => S.generated.stats[k].light_len === 0 && mst(k).colour_bays === 0), 'Lighting OFF (02) → no colour-shaped movement or bays');
    setMaster('light', true); setMaster('sound', false); runPerformers(); await runGenerate(true); must(ks.every(k => S.generated.stats[k].sound_len === 0 && mst(k).sound_bays === 0), 'Sound OFF (02) → no sound-shaped movement or bays');
    setMaster('sound', true); runPerformers(); await runGenerate(true); must(eqH(S.generated.hash), 'switches restored → identical architecture');
    // every fragment language: the bench fragment re-typed through the other subtypes (re-performed each time), then restored
    const fB = S.fragments.find(f => f.element_type === 'bench'), eB = S.elements.find(e => e.frag === fB.fragment_id), save = JSON.parse(JSON.stringify(eB)), t0 = fB.element_type, built = [];
    go('perform');
    for (const ty of ['wall', 'screen', 'curved_surface', 'ramp', 'stepped_platform', 'platform', 'column', 'sculptural', 'suspended_ceiling', 'flexible_membrane']) {
      fB.element_type = ty; runPerformers(); await runGenerate(true);
      const c = ks.map(k => S.generated[k].find(p => p.elements.includes(eB.id))).filter(Boolean);
      built.push(`${ty}: ${c.map(p => p.type).join(' / ') || 'not engaged'}${ks.map(k => ' ' + k + ' ' + mst(k).volume_m3 + 'm³').join('')}`);
      must(solidOK(), `${ty}: solid stays closed and valid` + (solidOK() ? '' : ' ' + JSON.stringify(ks.map(k => ({...MV(k), non_manifold_at: MV(k).non_manifold_at}))))); }
    ok('fragment languages', built.join(' | '));
    must(built.filter(b => !/not engaged/.test(b)).length >= 6, 'fragment operations act on the mass across the categories / subtypes');
    fB.element_type = t0; syncElements(); Object.assign(eB, save); runPerformers(); await runGenerate(true); must(eqH(S.generated.hash), 'bench restored → identical architecture'); go('generate'); }
  must(ks.every(k => S.generated[k].filter(p => p.measurements.colour !== 'none').every(p => p.slabs.every(m => m.FC && m.FC.length === m.F.length))), 'colour-transformed bays carry the optional colour highlight on the neutral solid');
  // 2D references, ribbon trajectories
  const sv = studioView('choreo', 1, STU.layers); must(sv.slabs.filter(m => m.layer === 'frag').every(m => m.mat === 'ref' && m.V.every(v => v[2] < 0.02)) && sv.slabs.some(m => m.mat === 'ref'), 'fragments shown as flat 2D references, not 3D objects');
  must(sv.paths.every(q => q.ribbon && q.v.length === q.pts.length) && sv.labels.length === S.elements.length, 'ribbon trajectories and fragment labels');
  // studio views: progress, layers, picking, views
  STU.prog = 0.5; drawGenerate(); const part = studioView('choreo', 0.5, STU.layers).slabs.length, full = studioView('choreo', 1, STU.layers).slabs.length; must(part < full, `progress 0.5 shows part of the formation (${part} / ${full})`); STU.prog = 1;
  const lay0 = {...STU.layers}; STU.layers.membrane = false; must(studioView('choreo', 1, STU.layers).slabs.every(m => m.layer !== 'membrane'), 'membrane layer hides membranes'); Object.assign(STU.layers, lay0);
  const pk = S.generated.choreo.find(p => p.rule === 'B6') || S.generated.choreo.find(p => p.events.length); pickComponent('choreo', pk.id); must(STU.hl.has(pk.id) && $('#evInfo').textContent.length > 10, `picking ${pk.id} shows its movement and fragment`);
  ['axo', 'plan', 'section', 'reset'].forEach(m => setView('gen', m)); must(CAM.gen.mode === 'persp', 'view modes and reset');
  drawGenerate();
  // ================= validation scenarios S1–S12 (2026-12-06 · dataset-driven choreography and UI refinements)
  { S.master = {light: true, sound: true}; go('perform'); runPerformers(); await runGenerate(true);
    const W0 = fields(rasterWorld()), cho = r => r.events.filter(e => e.kind === 'choreo'), chOf = (r, f) => cho(r).filter(e => e.fragment === f);
    const sig = r => cho(r).map(e => `${e.fragment}:${e.interaction}:${e.el}`).join(' '), iaSig = r => r.events.filter(e => e.kind === 'interaction').map(e => `${e.el}:${e.ia}:${e.role}:${e.dur}`).join(' ');
    const mapC = CH.map.categories, catOfEl = id => SUB(S.elements.find(e => e.id === id).type).cat;
    ok('dataset map', `${Object.keys(mapC).length} categories · ${JSON.stringify(CH.map.totals)} · unmatched ${JSON.stringify(CH.map.unmatched)}`);
    // S1 — same personality, different fragment categories → different sub-datasets, different movement profiles
    const r1 = S.runs.choreo, F1 = [...new Set(cho(r1).map(e => e.fragment))];
    const prof = (r, f) => { const ev = chOf(r, f), m = {}; for (const k of ['speed', 'low_level', 'level_rise', 'rotation', 'expansion', 'stillness']) m[k] = +(ev.reduce((a, e) => a + (SEGBY().get(e.el).rank[k] ?? 0.5), 0) / ev.length).toFixed(2); return m; };
    ok('S1 sub-datasets', F1.map(f => `${f} (${catOfEl(f)}) → ${[...new Set(chOf(r1, f).map(e => e.subdataset))].join('/')}: ${chOf(r1, f).map(e => e.el).join(',')}`).join(' | '));
    ok('S1 movement profile per fragment', JSON.stringify(Object.fromEntries(F1.map(f => [f, prof(r1, f)]))));
    must(F1.length >= 2 && F1.every(f => chOf(r1, f).every(e => e.subdataset === mapC[catOfEl(f)].cho_folder && !e.fallback)), 'S1: every fragment draws only from its own category\'s Choregrophy sub-dataset');
    must(F1.every(f => chOf(r1, f).every(e => mapC[catOfEl(f)].segments[e.el])), 'S1: every selected segment belongs to that sub-dataset');
    must(F1.every((f, i) => F1.every((g, j) => i >= j || JSON.stringify(prof(r1, f)) !== JSON.stringify(prof(r1, g)))), 'S1: different fragment categories → different movement profiles');
    // S2 — different personalities, same fragment → same (relevant) sub-dataset, distinguishable selection and execution
    const rg = S.runs.goal, Fc = F1.filter(f => chOf(rg, f).length);
    must(Fc.length > 0, 'S2: both personalities perform dataset choreography at shared fragments (' + Fc.join(', ') + ')');
    for (const f of Fc) { const a = chOf(rg, f), b = chOf(r1, f);
      must(a.every(e => e.subdataset === b[0].subdataset), `S2 ${f}: both personalities use ${b[0].subdataset}`);
      ok('S2 ' + f, `goal ${a.map(e => e.el).join(',')} (amplitude ${a[0].personality.amplitude}, τ ${a[0].personality.temperature}) | choreo ${b.map(e => e.el).join(',')} (amplitude ${b[0].personality.amplitude}, τ ${b[0].personality.temperature})`); }
    const exec = (r, f) => { const q = r.samples.filter(s => s.seg && s.inf === f); return q.length ? +(q.reduce((a, s) => a + (s.v || 0), 0) / q.length).toFixed(3) + ' m/s · amp ' + q[0].amp : '—'; };
    ok('S2 execution', Fc.map(f => `${f}: goal ${exec(rg, f)} | choreo ${exec(r1, f)}`).join(' · '));
    must(Fc.some(f => chOf(rg, f).map(e => e.el).join() !== chOf(r1, f).map(e => e.el).join()) && rg.samples.some(s => s.seg) && rg.samples.filter(s => s.seg).every(s => s.amp !== r1.samples.find(q => q.seg)?.amp), 'S2: distinguishable selections and amplitudes');
    // S3 — two light colours on the same lit fragment → observable choreographic difference (colour modulates, never replaces)
    const L = S.sensory.lights[0], la = L.active, lc = L.colour, moved = []; L.active = true;
    let eL = S.elements.find(e => lightZone([e.x, e.y], L) > 0.35);
    if (!eL) { eL = S.elements[0]; const o = SRCPOS[L.pos], ax = Math.atan2(H / 2 - o[1], W / 2 - o[0]); moved.push([eL, eL.x, eL.y]); eL.x = +(o[0] + Math.cos(ax) * 3.5).toFixed(2); eL.y = +(o[1] + Math.sin(ax) * 3.5).toFixed(2); OCC.clear(); }
    const W3 = fields(rasterWorld()), col = {};
    for (const c of ['red', 'blue']) { L.colour = c; const r = simulate('choreo', 7, W3), ev = chOf(r, eL.id), q = r.samples.filter(s => s.seg && s.inf === eL.id);
      col[c] = {segs: ev.map(e => e.el).join(','), colour: ev[0]?.colour, sub: ev[0]?.subdataset, exec_speed_rank: q.length ? +(q.reduce((a, s) => a + s.rk.speed, 0) / q.length).toFixed(3) : null, mean_v: q.length ? +(q.reduce((a, s) => a + s.v, 0) / q.length).toFixed(3) : null}; }
    ok('S3 colour (' + eL.id + ' in ' + L.id + ')', JSON.stringify(col));
    must(col.red.colour && col.blue.colour && col.red.sub === col.blue.sub && (col.red.segs !== col.blue.segs || col.red.exec_speed_rank !== col.blue.exec_speed_rank), 'S3: red vs blue → different choreography inside the same sub-dataset');
    // S4 — Lighting OFF → light controls hidden, no colour influence; settings retained
    L.colour = 'red'; go('extract'); CH.fragTab = 'light'; renderFrags(); setMaster('light', false); renderProjSources();
    const r4 = simulate('choreo', 7, W3);
    must($('#fragList [data-master="light"]').textContent === 'Lighting OFF' && $('#fragList .inert') && !$('#projSources').innerHTML.includes(`<b>${L.id}</b>`), 'S4: Lighting OFF is set in 02 Extract (light rows inert there, not listed in 05)');
    must(r4.samples.every(q => !q.lz) && cho(r4).every(e => !e.colour) && r4.events.every(e => e.kind !== 'light_enter'), 'S4: Lighting OFF → no colour / light influence');
    must(L.active && L.colour === 'red', 'S4: light settings retained (inert)');
    setMaster('light', true); renderProjSources(); must($('#projSources').innerHTML.includes(`<b>${L.id}</b>`) && !$('#fragList .inert'), 'S4: Lighting ON restores the light configuration'); CH.fragTab = 'spatial'; renderFrags();
    L.colour = lc; L.active = la; moved.forEach(([e, x, y]) => { e.x = x; e.y = y; }); OCC.clear();
    // S5 — sound ON changes orientation only: identical choreography, interaction sequence and durations
    const s2 = S.sensory.sounds[1], a2 = s2.active, c2 = s2.category, s5 = {};
    for (const k of ['goal', 'choreo']) { s2.active = false; const rOff = simulate(k, 7, W0); s2.active = true;
      for (const c of ['rhythmic', 'meditative', 'high_pitched', 'bass']) { s2.category = c; const rOn = simulate(k, 7, W0), z = rOn.samples.filter(q => q.snd === s2.id);
        s5[k + ' ' + c] = {in_zone: z.length, mean_facing_deg: +(z.reduce((a, q) => a + Math.abs(q.sdeg), 0) / (z.length || 1)).toFixed(1), reorient: rOn.events.filter(e => e.kind === 'reorient').length,
          same_choreo: sig(rOn) === sig(rOff), same_interactions: iaSig(rOn) === iaSig(rOff), path_m: rOn.summary.path_length_m + ' vs ' + rOff.summary.path_length_m}; } }
    s2.category = c2; s2.active = a2; ok('S5 sound', JSON.stringify(s5));
    must(Object.values(s5).every(v => v.in_zone > 0 && v.mean_facing_deg > 2), 'S5: sound turns the performers (facing offset in every category)');
    must(Object.values(s5).every(v => v.same_choreo && v.same_interactions), 'S5: sound leaves sub-dataset, segments, order and durations unchanged');
    // S6 — Sound OFF → controls hidden, no audio, no directional influence
    setMaster('sound', false); renderProjSources(); const r6 = simulate('choreo', 7, W0);
    must(!$('#projSources').innerHTML.includes(`<b>${s2.id}</b>`) && /Sound OFF/.test($('#projSources').textContent), 'S6: Sound OFF (02) → no sound sources listed in 05');
    must(r6.samples.every(q => !q.snd && !q.sdeg) && r6.events.every(e => e.kind !== 'reorient'), 'S6: Sound OFF → no orientation influence');
    go('perform'); runPerformers(); go('project'); playSeek(tmax() * 0.3); playSet(true); await new Promise(r => setTimeout(r, 300));
    must(Object.values(CH.audio).every(a => a.paused), 'S6: Sound OFF → no audio during playback'); playSet(false);
    setMaster('sound', true); go('perform'); runPerformers();
    // S7 — Suspended Ceiling → Pass Under available and performed
    const f7 = S.fragments[0], t7 = f7.element_type, m7 = [...f7.movements], b7 = f7.movements_set_by; CH.openFrag = f7.fragment_id;
    must(!fragCardHTML(f7).includes('data-mv="pass_under"') && !feasibleSet(t7).has('pass_under'), `S7: Pass Under not offered for ${t7}`);
    setFragType(f7, 'suspended_ceiling'); must(fragCardHTML(f7).includes('data-mv="pass_under"') && feasibleSet('suspended_ceiling').has('pass_under'), 'S7: Suspended Ceiling offers Pass Under in Movement Invitations');
    f7.movements = ['pass_under']; f7.movements_set_by = 'designer'; syncElements(); const r7 = simulate('choreo', 7, fields(rasterWorld())), e7 = S.elements.find(e => e.frag === f7.fragment_id);
    const pu = r7.events.filter(e => e.kind === 'interaction' && e.ia === 'pass_under'), pc = cho(r7).filter(e => e.interaction === 'pass_under');
    ok('S7 pass under', `${pu.length} interactions · acts ${[...new Set(r7.samples.filter(q => q.ia === 'pass_under').map(q => q.act))].join(',')} · clearance ${e7.clearH} m · segments ${pc.map(e => e.el + ' ' + e.subdataset).join(', ')} · ${e7.id} ${e7.type} prim ${JSON.stringify(f7.movements)} · ${r7.events.filter(e => ['target', 'interaction', 'visit_end'].includes(e.kind)).map(e => e.t + ':' + e.kind + ' ' + e.el + ' ' + (e.ia || e.reason || '')).join(' ; ')}`);
    must(pu.length > 0 && r7.samples.some(q => q.ia === 'pass_under' && q.act === 'walk_under') && pc.every(e => e.subdataset === mapC.suspended_element.cho_folder), 'S7: Pass Under performed beneath the ceiling with suspended_element_chare material');
    setFragType(f7, 'chair'); must(!f7.movements.includes('pass_under'), 'S7: Pass Under removed when the subtype changes');
    setFragType(f7, t7); f7.movements = m7; f7.movements_set_by = b7; syncElements(); CH.openFrag = null;
    // S8 — choreography dataset box hidden, dataset still active
    must($('#choreoBox').hidden && !$('#choreoBox').innerHTML.trim() && CH.assoc.size === Object.keys(CH.index.videos).length, 'S8: choreography dataset box hidden, all indexed videos associated');
    // S9 — Play / Pause / Resume / Restart / seek / end: animation and audio together, one audio element per source
    let vt = 1e6; const frames = async n => { for (let i = 0; i < n && J.playing; i++) { vt += 100; tick(vt); } await new Promise(r => setTimeout(r, 120)); };   // headless Chrome runs no animation frames: drive the app's own tick() with 100 ms frame timestamps
    go('perform'); runPerformers(); go('project'); playSeek(tmax() * 0.3); playSet(true); await frames(12);
    const au = () => Object.entries(CH.audio), per = () => { const n = {}; au().forEach(([k]) => { const id = k.split(':')[0]; n[id] = (n[id] || 0) + 1; }); return n; };
    ok('S9 playing', `t ${J.t.toFixed(2)} · ${au().map(([q, a]) => `${q} ${a.paused ? 'paused' : 'playing'} @${a.currentTime.toFixed(2)}s`).join(' · ')}`);
    must(J.playing && au().length > 0 && au().some(([, a]) => !a.paused) && Object.values(per()).every(n => n === 1), 'S9: play → animation + audio, one element per source');
    const tP = J.t; playSet(false); must(!J.playing && au().every(([, a]) => a.paused) && $('#playBtn').textContent.includes('Resume'), 'S9: pause stops animation and audio together');
    await new Promise(r => setTimeout(r, 200)); must(J.t === tP, 'S9: paused time does not advance');
    playSet(true); await frames(12); ok('S9 resume', `playing ${J.playing} t ${J.t.toFixed(2)} vs ${tP.toFixed(2)} · ${au().map(([q, a]) => q + (a.paused ? ' paused' : ' playing')).join(', ')}`); must(J.playing && J.t > tP && au().some(([, a]) => !a.paused), 'S9: resume continues from the paused time');
    playSeek(20); const want = 20 / PLAY_RATE; must(au().every(([, a]) => !isFinite(a.duration) || Math.abs(a.currentTime - want % a.duration) < 0.35), `S9: seek moves the audio with the animation (${want} s)`);
    $('#restartBtn').click(); must(J.playing && J.t < 0.5, 'S9: restart from the beginning');
    playSeek(tmax() - 0.05); playSet(true); await frames(12); must(!J.playing && au().every(([, a]) => a.paused), 'S9: end stops animation and audio');
    playSet(true); await new Promise(r => setTimeout(r, 150)); setMaster('sound', false); must(au().every(([, a]) => a.paused), 'S9: disabling Sound (02) stops the audio immediately'); setMaster('sound', true); playSet(false); go('perform'); runPerformers();
    // S10 — the shells differ meaningfully (personality, fragment category, light colour) and carry the dataset
    go('generate'); await runGenerate(true); const h10 = {...S.generated.hash};
    must(h10.goal !== h10.choreo && ks.every(k => S.generated.stats[k].dataset_articulation > 0), 'S10: both personalities → dataset-articulated, different shells (' + ks.map(k => k + ' ' + S.generated.stats[k].dataset_articulation).join(', ') + ')');
    const fC = S.fragments.find(f => f.element_type === 'curtain'), tC = fC.element_type; setFragType(fC, 'wall'); runPerformers(); await runGenerate(true); const hW = {...S.generated.hash};
    ok('S10 curtain → wall', `${chOf(S.runs.choreo, S.elements.find(e => e.frag === fC.fragment_id).id).map(e => e.subdataset).join(',')} · hashes ${JSON.stringify(hW)}`);
    must(hW.choreo !== h10.choreo, 'S10: fragment category change → different shell'); setFragType(fC, tC); runPerformers(); await runGenerate(true);
    { const L1 = S.sensory.lights[0], c0 = L1.colour, a0 = L1.active, e0 = S.elements[0], x0 = e0.x, y0 = e0.y, o = SRCPOS[L1.pos], ax = Math.atan2(H / 2 - o[1], W / 2 - o[0]); L1.active = true;
      e0.x = +(o[0] + Math.cos(ax) * 3.5).toFixed(2); e0.y = +(o[1] + Math.sin(ax) * 3.5).toFixed(2); OCC.clear(); const hc = {};
      for (const c of ['red', 'blue']) { L1.colour = c; runPerformers(); await runGenerate(true); hc[c] = S.generated.hash.choreo; }
      ok('S10 colour shells', JSON.stringify(hc)); must(hc.red !== hc.blue, 'S10: light colour change → different shell');
      L1.colour = c0; L1.active = a0; e0.x = x0; e0.y = y0; OCC.clear(); }
    // S12 — identical inputs → identical results (simulation and geometry)
    go('perform'); runPerformers(); const j1 = JSON.stringify(RUNKEYS().map(k => S.runs[k].samples)), e1 = JSON.stringify(RUNKEYS().map(k => S.runs[k].events)); await runGenerate(true); const g1 = {...S.generated.hash};
    runPerformers(); await runGenerate(true);
    must(j1 === JSON.stringify(RUNKEYS().map(k => S.runs[k].samples)) && e1 === JSON.stringify(RUNKEYS().map(k => S.runs[k].events)) && JSON.stringify(g1) === JSON.stringify(S.generated.hash), 'S12: identical inputs → identical samples, events and geometry');
    must(eqH(S.generated.hash), 'S12: after all scenarios the original configuration reproduces the original architecture');
    // S11 — SAM: model loaded once, embeddings cached (timings logged; benchmark: scratchpad sam_bench.py)
    const st = await api('/api/sam/stats'); ok('S11 SAM', JSON.stringify(st)); must(st.loaded && st.cached_items.length >= 3 && st.encodes <= st.cached_items.length + 1, 'S11: SAM loaded once, embeddings cached per image'); }
  await saveSession(true); go('compare'); ok('trace rows', $$('#trace tbody tr').length); must(!$('#k4'), 'two profiles in COMPARE');
  must($$('#metrics .mrow').length === CMP_METRICS.length && $$('#metrics .fambar').length === 2 && $$('#metrics .famrow').length === 4, 'visual comparisons + form-character bars + light / sound rows'); must($$('#chain .ch').length > 0, 'fragment → event → component chain');
  selectChain('choreo', pk.id); must(cmpHL().has(pk.id) && pk.elements.every(e => cmpHL().has(e)), 'selecting a component highlights it and its fragment');
  const cq = new URLSearchParams(location.search).get('cam'); if (cq) { const [d, yw, pt] = cq.split(',').map(Number); Object.assign(CAM.gen = CAM.gen || CAMDEF(), {dist: d, yaw: yw, pitch: pt}); }   // test hook: close-up camera
  const end = new URLSearchParams(location.search).get('end'); if (end) { go(end); if (end === 'generate') { STU.hl = new Set(); STU.sel = null; STU.cmpSel = null; const vq = new URLSearchParams(location.search).get('view'); if (vq) setView('gen', vq); if (cq) Object.assign(CAM.gen, {dist: +cq.split(',')[0]}); drawGenerate(); } if (end === 'extract') { CH.openFrag = S.fragments[1]?.fragment_id; CH.fragTab = new URLSearchParams(location.search).get('tab') || 'spatial'; renderFrags(); } if (end === 'compose') { C.sel = S.elements[1] || S.elements[0]; drawCompose(); } if (end === 'project') { J.t = tmax() * 0.35; drawProject(); } }
  document.title = 'AUTOTEST OK'; const pre = document.createElement('pre'); pre.id = 'autotest'; pre.textContent = log.join('\n'); pre.hidden = !!end; document.body.appendChild(pre);
}
init().then(() => { const t = new URLSearchParams(location.search).get('autotest'); if (t) autotest().catch(e => { document.title = 'AUTOTEST FAILED ' + e.message; const pre = document.createElement('pre'); pre.id = 'autotest'; pre.textContent = 'FAILED ' + e.message + '\n' + e.stack; document.body.appendChild(pre); }); })
  .catch(e => status('Failed to load: ' + e.message));
