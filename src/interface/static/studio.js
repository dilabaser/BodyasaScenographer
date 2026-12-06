/* 06 GENERATE as a Spatial Transformation Studio + 07 COMPARE.
   Controls are the parameters of the translation rules (generate_b.js PARAMS / RULES_B); nothing here is decorative.
   Highlights use only recorded traceability: component.events (indices into the run's events) and component.elements. */
'use strict';

const LAYERS = [['frag', 'Original Fragments', 'the composed fragments of 03 as labelled 2D plan references'], ['path', 'Movement Trajectory', 'simulated trajectory of the personality'],
  ['body', 'Body Movement / Pose', 'body height and arm reach at each interaction (dataset or simulated, see component info)'], ['skeleton', 'Architectural Skeleton', 'circulation centre line and rib profiles'],
  ['structure', 'Structural Elements', '(earlier surface components; the final architecture is the solid mass under Generated Architecture)'], ['membrane', 'Membrane / Surfaces', 'veils and translucent skins'],
  ['sensory', 'Colour Highlight', 'optional tint of the mass regions shaped by the colour that acted on the performer (colour and sound deform the same solid, B16)'],
  ['arch', 'Generated Architecture', 'the unified solid mass (B17 additive / B18 subtractive operations), one closed watertight volume per personality']];
const STAGES = [[0, 'Original Composition'], [0.2, 'Choreography'], [0.4, 'Spatial Skeleton'], [0.6, 'Architectural Envelope'], [0.8, 'Final Architecture']];
const STU = {layers: {frag: true, path: true, body: false, skeleton: false, structure: true, membrane: true, sensory: true, arch: true}, prog: 1, hl: new Set(), sel: null, live: true,
  cmpPaths: true, cmpFrag: true, cmpSel: null, chainK: 'choreo'};
const BAR = {goal: '#3d95e6', choreo: '#e2557a'};          // one step darker than the trajectory colours (validated for bars on the dark panel)
const VIEWBTN = [['persp', 'Perspective'], ['axo', 'Axonometric'], ['plan', 'Plan'], ['section', 'Section'], ['reset', 'Reset View']];
const viewBar = key => VIEWBTN.map(([m, l]) => `<button class="mini vb ${(CAM[key]?.mode || 'persp') === m ? 'on' : ''}" data-view="${m}" data-vkey="${key}">${l}</button>`).join('');
function bindViewBar(root) { root.querySelectorAll('[data-view]').forEach(b => b.onclick = () => { setView(b.dataset.vkey, b.dataset.view); root.querySelectorAll('[data-view]').forEach(x => x.classList.toggle('on', x.dataset.view === (CAM[b.dataset.vkey].mode))); }); }

// ------------------------------------------------------------------ GENERATE
function enterGenerate() {
  S.motion = null;                                           // only motion source: Simulated Agents — Assumed Body
  $('#motionInfo').textContent = `Assumed body ${BODY.stature_m} m · arm span ${BODY.arm_span_m} m`;
  renderParams(); renderAdvanced();
  $('#layerChips').innerHTML = LAYERS.map(([k, l, tip]) => `<span class="chip ${STU.layers[k] ? 'on' : ''}" data-layer="${k}" title="${tip}">${l}</span>`).join('');
  $$('#layerChips [data-layer]').forEach(c => c.onclick = () => { STU.layers[c.dataset.layer] = !STU.layers[c.dataset.layer]; c.classList.toggle('on'); drawGenerate(); });
  $('#genViews').innerHTML = viewBar('gen'); bindViewBar($('#genViews'));
  $('#genProg').value = Math.round(STU.prog * 1000); $('#genProg').oninput = e => { STU.prog = e.target.value / 1000; drawGenerate(); };
  $('#progStages').innerHTML = STAGES.map(([p, l]) => `<span data-p="${p}">${l}</span>`).join('<i>→</i>');
  $$('#progStages [data-p]').forEach(sp => sp.onclick = () => { STU.prog = Math.min(1, +sp.dataset.p + 0.2); $('#genProg').value = STU.prog * 1000; drawGenerate(); });
  $('#livePrev').checked = STU.live; $('#livePrev').onchange = e => { STU.live = e.target.checked; };
  $('#resetParams').onclick = () => { PARAMS.forEach(p => { p.v = PDEF[p.id]; }); renderParams(); renderAdvanced(); if (S.generated) runGenerate(true); status('Parameters reset to defaults.'); };
  $('#blenderGen').onclick = async () => { const r = await buildBlender(); status(r ? `Blender: ${Object.keys(r.variants).join(', ')} built via MCP — render in 07 COMPARE › Advanced Analysis.` : 'Blender build failed — see 07 COMPARE.'); };
  bindEvStrip(); drawGenerate();
}
function renderParams() {
  const groups = [...new Set(PARAMS.map(p => p.g))];
  $('#paramGroups').innerHTML = groups.map((g, gi) => `<details class="pg" ${gi < 2 ? 'open' : ''}><summary>${g}</summary>${PARAMS.filter(p => p.g === g).map(p =>
    `<label class="prm" title="${esc(p.tip)}"><span>${p.label}</span><input type="range" data-p="${p.id}" min="${p.min}" max="${p.max}" step="${p.step}" value="${p.v}"><b data-pv="${p.id}">${(+p.v).toFixed(2)}</b></label>`).join('')}</details>`).join('');
  $$('#paramGroups [data-p]').forEach(i => i.oninput = () => setParam(i.dataset.p, +i.value));
}
let liveT = 0;
function setParam(id, v) {
  PV[id].v = v; $$(`[data-pv="${id}"]`).forEach(b => b.textContent = v.toFixed(2)); $$(`[data-pa="${id}"]`).forEach(i => { if (+i.value !== v) i.value = v; }); $$(`[data-p="${id}"]`).forEach(i => { if (+i.value !== v) i.value = v; });
  if (STU.live && S.generated) { clearTimeout(liveT); liveT = setTimeout(() => runGenerate(true), 140); }
}
function renderAdvanced() {
  $('#langPanel').innerHTML = renderLanguagePanel();
  $('#ruleList').innerHTML = '<h3>Movement → architecture rules (shared by both personalities)</h3>' + RULES_B.map(r => `<div class="rule ${r.retired ? 'dim' : ''}"><b>${r.id} ${r.name}</b><br><span class="small">movement: ${r.input}<br>${r.mapping}</span>
    ${PARAMS.filter(p => p.rule === r.id).map(p => `<div class="small">${p.label} <input type="number" data-pa="${p.id}" min="${p.min}" max="${p.max}" step="${p.step}" value="${p.v}" style="width:4.5em"></div>`).join('')}</div>`).join('');
  $$('#ruleList [data-pa]').forEach(i => i.onchange = () => setParam(i.dataset.pa, clamp(+i.value, PV[i.dataset.pa].min, PV[i.dataset.pa].max)));
}
function stageOf(prog) { let st = 0; STAGES.forEach(([p], i) => { if (prog >= p) st = i; }); return {st, f: clamp((prog - STAGES[st][0]) / 0.2, 0, 1)}; }
function studioView(k, prog, lay, hl) {
  const g = S.generated, r = S.runs?.[k], {st, f} = stageOf(prog), T = tmax(), tc = f * T, slabs = [], paths = [], overlay = [];
  const upto = (stage, t) => st > stage || (st === stage && t <= tc + 1e-6);
  if (lay.frag) slabs.push(...fragmentRefs(st === 0 ? 1.4 : st === 4 ? 1 - 0.3 * f : 1));                    // 2D plan references, never 3D objects
  if (r && st >= 1 && lay.path) paths.push(trailOf(k, st > 1 ? Infinity : tc, 0.9));
  if (g && g[k]) {
    const L = GENLINES[k] || [];
    if (lay.skeleton || st === 2 || st === 3) overlay.push(...L.filter(l => l.kind === 'skeleton' && upto(2, l.t)).map(l => ({...l, alpha: st >= 4 ? 0.8 : 0.9})));
    if (lay.sensory && lay.arch && st >= 4) overlay.push(...L.filter(l => l.kind === 'sensory'));
    if (lay.body && st >= 1) overlay.push(...L.filter(l => l.kind === 'body' && upto(1, l.t)).map(l => ({...l, alpha: hl && l.ev != null && STU.sel?.k === k && STU.sel.i === l.ev ? 1 : 0.75, width: STU.sel?.k === k && STU.sel.i === l.ev ? 3.5 : l.width})));
    if (lay.arch) for (const p of g[k]) for (const m of p.slabs) {
      const layer = m.layer || 'arch'; if (layer !== 'arch' && !lay[layer]) continue;
      if (!upto(layer === 'arch' ? 4 : 3, m.t ?? p.t0 ?? 0)) continue; slabs.push(m); }
  }
  return {slabs, paths, overlay, st, labels: lay.frag ? fragmentLabels(st === 0, st >= 1 && r ? k : null) : null};
}
const trailOf = (k, upto = Infinity, alpha = 0.9) => { const r = S.runs[k], q = r.samples.filter(s => s.t <= upto); return {pts: q.map(s => [s.x, s.y, s.z]), v: q.map(s => s.v), dt: r.dt, ribbon: true, color: runColor(k), alpha}; };
function drawGenerate() {
  const ks = ['goal', 'choreo'];
  ks.forEach((k, i) => { const c = $(['#gN', '#gE'][i]);
    if (!S.runs?.[k]) return render3D(c, fragmentRefs(1.4), {key: 'gen', theme: 'light', labels: fragmentLabels(true), label: 'original composition — run 04 PERFORM first'});
    const v = studioView(k, STU.prog, STU.layers, STU.hl), n = S.generated?.[k]?.length || 0;
    render3D(c, v.slabs, {key: 'gen', theme: 'light', paths: v.paths, overlay: v.overlay, pathsOnTop: true, highlight: STU.hl, labels: v.labels, onPick: id => pickComponent(k, id),
      label: `${STAGES[v.st][1]}${S.generated?.[k] ? ` · ${n} components${STU.prog >= 1 && S.generated.stats?.[k]?.character ? ' · ' + S.generated.stats[k].character : ''}` : ' · press Generate'}`}); });
  $$('#progStages [data-p]').forEach(sp => sp.classList.toggle('on', +sp.dataset.p === STAGES[stageOf(STU.prog).st][0]));
  drawEvStrip();
}
const pieceOf = (k, id) => S.generated?.[k]?.find(p => p.id === id);
const evLabel = (k, i) => { const e = S.runs[k].events[i]; return e.kind === 'choreo' ? `dataset segment ${e.el} (${e.video})` : `${termLabel(e.ia)} · ${e.el}${e.role && e.role !== 'primary' ? ' (' + e.role + ')' : ''}`; };
// B16 provenance: which channel (fragment · movement · quality · colour · sound) contributed which parameter at this component
const inflText = m => { const I = m?.influence, Pm = m?.parameters; if (!I) return ''; if (typeof I === 'string') return I;
  return Object.entries(I).map(([c, v]) => `${c}: ${v}`).join(' | ') + (Pm && typeof Pm === 'object' ? ' → ' + Object.entries(Pm).slice(0, 6).map(([q, v]) => `${q} ${v > 0 ? '+' : ''}${v}`).join(', ') : ''); };
function componentInfo(k, p) {
  const ev = p.events.slice(0, 6).map(i => `<span class="evc">${evLabel(k, i)} <i>${S.runs[k].events[i].t.toFixed(0)} s</i></span>`).join('') + (p.events.length > 6 ? ` +${p.events.length - 6}` : '');
  const fr = p.elements.map(id => { const e = S.elements.find(q => q.id === id), f = e && frag(e.frag); return f ? `<img src="${f.url}" class="thumbS"> ${id} ${SUB(e.type).label}` : id; }).join(' ');
  const meas = Object.entries(p.measurements).filter(([, v]) => typeof v !== 'object').slice(0, 5).map(([a, v]) => `${a.replace(/_/g, ' ')} ${v}`).join(' · ');
  return `<b style="color:${runColor(k)}">${p.id}</b> <b>${p.type}</b> <span class="dim">(${p.rule} ${p.rule_name})</span><br>${fr ? 'fragment: ' + fr + '<br>' : ''}${ev ? 'movement: ' + ev + '<br>' : ''}<span class="dim">${meas}${p.body ? ' · ' + p.body : ''}</span>${inflText(p.measurements) ? `<br><span class="dim">influence: ${esc(inflText(p.measurements))}</span>` : ''}`;
}
function pickComponent(k, id) {
  if (!id || !pieceOf(k, id)) { STU.hl = new Set(); STU.sel = null; $('#evInfo').innerHTML = ''; return drawGenerate(); }
  const p = pieceOf(k, id); STU.hl = new Set([id]); STU.sel = {k, piece: id, evs: new Set(p.events)}; $('#evInfo').innerHTML = componentInfo(k, p); drawGenerate();
}
// event strip: both performances on one time axis; click an event → its components
const EVS = {hits: []};
function drawEvStrip() {
  const c = $('#evStrip'); if (!c) return; const [x, w, h] = fit(c); x.fillStyle = '#101113'; x.fillRect(0, 0, w, h); EVS.hits = [];
  const T = tmax(); if (!S.runs || !T) { x.fillStyle = '#8b8a85'; x.font = '11px Consolas'; x.fillText('Run 04 PERFORM to see the movement events.', 10, h / 2); return; }
  const X = t => 110 + (w - 120) * t / T, lane = (h - 18) / 2, {st, f} = stageOf(STU.prog);
  RUNKEYS().forEach((k, li) => { const y0 = 4 + li * lane, r = S.runs[k];
    x.fillStyle = '#c9c5bc'; x.font = '10.5px Consolas'; x.fillText(runName(k).split(' ')[0], 6, y0 + lane / 2 + 3); x.fillStyle = runColor(k); x.fillRect(96, y0 + 4, 3, lane - 8);
    r.events.forEach((e, i) => { if (e.kind === 'choreo') { x.fillStyle = '#5a5850'; x.fillRect(X(e.t), y0 + lane - 6, 1.5, 4); return; }
      if (e.kind !== 'interaction') return; const x0 = X(e.t), x1 = Math.max(x0 + 3, X(e.t + (e.dur || 0))), sel = STU.sel?.k === k && (STU.sel.i === i || STU.sel.evs?.has(i));
      x.fillStyle = colOf(e.type); x.globalAlpha = sel ? 1 : 0.7; x.fillRect(x0, y0 + 4, x1 - x0, lane - 12); x.globalAlpha = 1;
      if (sel) { x.strokeStyle = '#fff'; x.lineWidth = 1.5; x.strokeRect(x0, y0 + 3, x1 - x0, lane - 10); }
      EVS.hits.push({x0: x0 - 2, x1: x1 + 2, y0, y1: y0 + lane, k, i}); }); });
  if (st >= 1 && STU.prog < 1) { const tx = X(st === 1 || st >= 2 ? f * T : 0); x.strokeStyle = '#e8b04a'; x.lineWidth = 1; x.beginPath(); x.moveTo(tx, 0); x.lineTo(tx, h - 14); x.stroke(); }
  x.fillStyle = '#8b8a85'; x.font = '10px Consolas'; x.fillText('0 s', 110, h - 3); x.textAlign = 'right'; x.fillText(`${T.toFixed(0)} s · click an event`, w - 6, h - 3); x.textAlign = 'left';
}
function bindEvStrip() {
  const c = $('#evStrip'); if (!c || c._b) return; c._b = true;
  c.addEventListener('click', ev => { const rc = c.getBoundingClientRect(), px = ev.clientX - rc.left, py = ev.clientY - rc.top, h = EVS.hits.find(o => px >= o.x0 && px <= o.x1 && py >= o.y0 && py <= o.y1);
    if (!h) { STU.sel = null; STU.hl = new Set(); $('#evInfo').innerHTML = ''; return drawGenerate(); }
    const ps = (S.generated?.[h.k] || []).filter(p => p.events.includes(h.i)), e = S.runs[h.k].events[h.i];
    STU.sel = {k: h.k, i: h.i}; STU.hl = new Set(ps.map(p => p.id));
    $('#evInfo').innerHTML = `<b style="color:${runColor(h.k)}">${runName(h.k)}</b> · ${e.t.toFixed(1)} s · <b>${evLabel(h.k, h.i)}</b>${e.dur ? ` · ${e.dur.toFixed(1)} s` : ''}${e.stim ? ` · stimulus ${e.stim.id}` : ''}<br>` +
      (ps.length ? '→ ' + ps.map(p => `<span class="evc" data-pick="${h.k}|${p.id}">${p.id} ${p.type}</span>`).join(' ') : `<span class="dim">${S.generated ? 'no component records this event (e.g. a short movement with no hold, crossing or level change)' : 'generate to see its components'}</span>`);
    $$('#evInfo [data-pick]').forEach(b => b.onclick = () => { const [k, id] = b.dataset.pick.split('|'); pickComponent(k, id); });
    drawGenerate(); });
}

// ------------------------------------------------------------------ COMPARE
function enterCompare() {
  $('#cmpViews').innerHTML = viewBar('cmp'); bindViewBar($('#cmpViews'));
  $('#cmpPaths').checked = STU.cmpPaths; $('#cmpPaths').onchange = e => { STU.cmpPaths = e.target.checked; drawCompare(); };
  $('#cmpFrag').checked = STU.cmpFrag; $('#cmpFrag').onchange = e => { STU.cmpFrag = e.target.checked; drawCompare(); };
  drawCompare();
}
function cmpHL() {
  const s = new Set(); if (!STU.cmpSel) return s; const {k, id} = STU.cmpSel, p = pieceOf(k, id); if (!p) return s;
  s.add(id); p.elements.forEach(e => s.add(e)); return s;
}
function drawCompare() {
  const hl = cmpHL(), sel = STU.cmpSel, ks = ['goal', 'choreo'];
  render3D($('#k0'), fragmentRefs(1.5), {key: 'cmp', theme: 'light', highlight: hl, labels: fragmentLabels(true), label: '2D references'});
  const marks = sel && S.runs?.[sel.k] ? (pieceOf(sel.k, sel.id)?.events || []).map(i => { const r = S.runs[sel.k], e = r.events[i], q = r.samples[idxAt(r, e.t + (e.dur || 0) / 2)]; return {pts: [[q.x, q.y, q.z || 0], [q.x, q.y, (q.z || 0) + 2.2]], color: '#e8a33a', width: 3, alpha: 1}; }) : [];
  render3D($('#k1'), fragmentRefs(1), {key: 'cmp', theme: 'light', paths: S.runs ? RUNKEYS().map(k => trailOf(k, Infinity, 1)) : [], pathsOnTop: true, overlay: marks, highlight: hl, labels: fragmentLabels(false, S.runs ? ['choreo', 'goal'] : null, 2), label: 'choreography'});
  ks.forEach((k, i) => { const c = $(['#k2', '#k3'][i]);
    if (!S.generated?.[k]) return render3D(c, fragmentRefs(1.2), {key: 'cmp', theme: 'light', labels: fragmentLabels(false), label: 'generate in 06 first'});
    const v = studioView(k, 1, {...STU.layers, frag: STU.cmpFrag, path: STU.cmpPaths, arch: true, structure: true, membrane: true, skeleton: false, body: false}, null);
    render3D(c, v.slabs, {key: 'cmp', theme: 'light', paths: v.paths.map(p => ({...p, alpha: 0.7})), pathsOnTop: true, highlight: hl, labels: v.labels, onPick: id => selectChain(k, id),
      label: `${S.generated[k].length} components · ${S.generated.stats?.[k]?.built_len ?? '—'} m · ${S.generated.stats?.[k]?.character || ''}`}); });
  if (!S.generated?.stats) { $('#metrics').innerHTML = '<div class="small">Generate in 06 first.</div>'; $('#chain').innerHTML = ''; $('#advCmp').innerHTML = ''; $('#trace').innerHTML = ''; return; }
  renderMetricsChart(); renderChain(); renderAdvancedCompare();
}
const CMP_METRICS = [
  ['Movement distance', k => S.runs[k].summary.path_length_m, 'm', 'Length of the simulated trajectory.'],
  ['Spatial coverage', k => S.generated.stats[k].coverage, '%', 'Share of the 20 × 14 m stage within about 0.75 m of the moving body.'],
  ['Interaction duration', k => S.generated.stats[k].interaction_s, 's', 'Total time spent interacting with fragments.'],
  ['Movement diversity', k => S.generated.stats[k].diversity, '', 'Number of distinct movement types performed.'],
  ['Movement episodes', k => Object.keys(S.generated.stats[k].families || {}).length, '', 'Number of distinct movement characters along the trajectory (analysis: linear, curved, circular, thickened, ribbed, torsion, stepped, veiled, overhead). They feed the mass but are no longer separate geometry.'],
  ['Mass volume', k => S.generated.stats[k].mass?.volume_m3 ?? 0, 'm³', 'Volume of the closed solid mass (B17 / B18), from its validated mesh.'],
  ['Footprint', k => S.generated.stats[k].mass?.footprint_m2 ?? 0, 'm²', 'Ground footprint of the mass (cells solid at ground level).'],
  ['Maximum height', k => S.generated.stats[k].mass?.max_h ?? 0, 'm', 'Highest point of the mass after the deformations.'],
  ['Height variation', k => S.generated.stats[k].mass?.height_var ?? 0, 'm', 'Standard deviation of the roof heights of the mass cells.'],
  ['Void ratio', k => Math.round(100 * (S.generated.stats[k].mass?.void_ratio ?? 0)), '%', 'Share of the mass envelope taken by voids: passages, entrances, atria, loggias, recesses, courtyards, facade openings (B18).'],
  ['Mass operations', k => S.generated.stats[k].mass?.operations ?? 0, '', 'Solid operations performed on the mass by fragments, events and the field (terraces, slopes, podium, core, wall mass, lowered roof, cantilevers, passages, entrances, atria, loggias, openings).'],
  ['Circulation complexity', k => S.generated.stats[k].complexity, '', 'Angular breaks + alternative routes + branches of the movement analysis.'],
  ['Colour-shaped length', k => S.generated.stats[k].light_len ?? 0, 'm', 'Length of the movement path where the colour channel of the influence field (B16) acted: only where an active light cone acted on the performer.'],
  ['Sound-shaped length', k => S.generated.stats[k].sound_len ?? 0, 'm', 'Length of the movement path where the sound channel (B16) acted: only where a sound zone turned the body facing.']];
function renderMetricsChart() {
  const ks = ['goal', 'choreo'].filter(k => S.generated[k]);
  $('#metrics').innerHTML = `<div class="legend2">${ks.map(k => `<span><i style="background:${BAR[k]}"></i>${runName(k)}</span>`).join('')}</div>` + familyBars(ks) + CMP_METRICS.map(([l, f, u, tip]) => {
    const vals = ks.map(k => +f(k) || 0), mx = Math.max(...vals, 1e-9);
    return `<div class="mrow" title="${esc(tip)}"><span class="ml">${l}</span><div class="mbars">${ks.map((k, i) => `<div class="mb" title="${runName(k)}: ${vals[i]} ${u} — ${esc(tip)}"><i style="width:${Math.max(1.5, 100 * vals[i] / mx)}%;background:${BAR[k]}"></i><b>${vals[i]}${u ? ' ' + u : ''}</b></div>`).join('')}</div></div>`; }).join('');
}
// form character: share of the circulation length per form family (one bar per explorer, segments labelled — identity is never colour alone)
const FAMNAME = {directed: 'linear', turning: 'curved', orbit: 'circular', dwell: 'thickened', rhythmic: 'ribbed', torsion: 'torsion', vertical: 'stepped', veil: 'veiled', overhead: 'overhead'};
const READING = {goal: 'directed · selective', choreo: 'exploratory · diverse'};
function familyBars(ks) {
  return `<div class="fchar"><div class="ml">Form character — share of circulation length per form family</div>${ks.map(k => { const f = S.generated.stats[k].families || {}, tot = Object.values(f).reduce((a, b) => a + b, 0) || 1, ent = Object.entries(f).sort((a, b) => b[1] - a[1]);
    return `<div class="famrow"><span class="famk"><i style="background:${BAR[k]}"></i>${READING[k] || runName(k)}</span><div class="fambar">${ent.map(([q, m], j) => `<span class="fs${j % 2}" style="flex:${m}" title="${runName(k)} · ${FAMNAME[q] || q}: ${m} m (${Math.round(100 * m / tot)} %)">${100 * m / tot >= 12 ? FAMNAME[q] || q : ''}</span>`).join('')}</div></div>`; }).join('')}${ks.map(k => { const t = S.generated.stats[k], LCv = CH.vocab?.light_colours || {}, li = Object.entries(t.light_by || {}).map(([id, m]) => { const c = S.sensory?.lights.find(q => q.id === id)?.colour; return `<span class="inf"><i style="background:${LCv[c]?.hex || '#999'}"></i>${id} ${c || ''} ${m} m</span>`; }),
      so = Object.entries(t.sound_by || {}).map(([id, m]) => `<span class="inf"><i class="rel"></i>${id} ${S.sensory?.sounds.find(q => q.id === id)?.category || ''} ${m} m</span>`);
    return `<div class="famrow"><span class="famk dim">${READING[k] ? runName(k).split(' ')[0] : ''} shaped by</span><span>${[...li, ...so].join('') || '<span class="dim">no light / sound zone on the built path</span>'}${t.both_len ? ` <span class="dim">· both ${t.both_len} m</span>` : ''}</span></div>`; }).join('')}<div class="small dim" style="margin-top:3px">colour → height / width / twist / porosity / compression / continuity / layering of the same geometry · sound → inclination, sectional rotation, twist and local height, from the measured facing change</div></div>`;
}
function renderChain() {
  const k = STU.chainK, ps = (S.generated[k] || []).filter(p => p.events.length || p.elements.length).sort((a, b) => a.t0 - b.t0);
  $('#chainTabs').innerHTML = ['goal', 'choreo'].map(q => `<button class="mini ${q === k ? 'on' : ''}" data-ck="${q}" style="border-color:${runColor(q)}">${runName(q)}</button>`).join('');
  $$('#chainTabs [data-ck]').forEach(b => b.onclick = () => { STU.chainK = b.dataset.ck; renderChain(); });
  $('#chain').innerHTML = ps.map(p => { const fr = p.elements.map(id => { const e = S.elements.find(q => q.id === id), f = e && frag(e.frag); return f ? `<img src="${f.url}" class="thumbS" title="${e.frag} · ${f.source_item_id || ''}">${id}` : id; }).join(' ') || '<span class="dim">trajectory</span>';
    const ev = p.events.filter(i => S.runs[k].events[i].kind === 'interaction').slice(0, 3).map(i => `${termLabel(S.runs[k].events[i].ia)} ${S.runs[k].events[i].t.toFixed(0)}s`).join(', ') + (p.events.length > 3 ? ` +${p.events.length - 3}` : '');
    const m = p.measurements, src = fr;
    return `<div class="ch ${STU.cmpSel?.id === p.id ? 'on' : ''}" data-cid="${p.id}"><span class="cf">${src}</span><i>→</i><span class="ce">${ev || '<span class="dim">continuous movement</span>'}</span><i>→</i><span class="cc"><b>${p.id}</b> ${p.type}</span></div>`; }).join('') || '<div class="small">No traceable components.</div>';
  $$('#chain [data-cid]').forEach(d => d.onclick = () => selectChain(k, d.dataset.cid));
}
function selectChain(k, id) {
  STU.cmpSel = id && pieceOf(k, id) && !(STU.cmpSel?.id === id) ? {k, id} : null;
  if (STU.cmpSel && STU.chainK !== k) STU.chainK = k;
  drawCompare(); if (STU.cmpSel) { const el = $(`#chain [data-cid="${id}"]`); el?.scrollIntoView({block: 'nearest'}); $('#chainInfo').innerHTML = componentInfo(k, pieceOf(k, id)); } else $('#chainInfo').innerHTML = '';
}
function renderAdvancedCompare() {
  const ks = ['goal', 'choreo'].filter(k => S.generated[k]), st = k => S.generated.stats[k];
  const rows = [['components', 'pieces'], ['mesh faces', 'faces'], ['built circulation m', 'built_len'], ['trajectory m', 'path_len'], ['ribs', 'ribs'], ['form character', 'character'], ['movement episodes (open)', k => `${st(k).bays} (${st(k).open_bays})`],
    ['pockets', 'pockets'], ['thresholds', 'thresholds'], ['angular breaks', 'junctions'], ['alternative routes / branches', k => `${st(k).routes} / ${st(k).branches}`], ['layered (revisited) nodes', 'layers'],
    ['plinths', 'platforms'], ['wrapping walls', 'fins'], ['surface traces', 'imprinted'], ['max canopy m', 'max_h'], ['turns kept as corners', 'corners_kept'], ['articulation from dataset', k => Math.round(100 * st(k).dataset_articulation) + ' %']];
  const val = (k, f) => typeof f === 'function' ? f(k) : st(k)[f];
  $('#advCmp').innerHTML = `<table><tr><th></th>${ks.map(k => `<th>${runName(k)}</th>`).join('')}</tr>${rows.map(([l, f]) => `<tr><td>${l}</td>${ks.map(k => `<td>${val(k, f)}</td>`).join('')}</tr>`).join('')}
    ${CMP_METRICS.map(([l, f, u]) => `<tr><td>${l}${u ? ' (' + u + ')' : ''}</td>${ks.map(k => `<td>${f(k)}</td>`).join('')}</tr>`).join('')}
    ${['duration_s', 'detour_ratio', 'interactions', 'pauses', 'passages', 'level_changes', 'revisits'].map(f => `<tr><td>${f.replace(/_/g, ' ')} (movement)</td>${ks.map(k => `<td>${S.runs[k].summary[f]}</td>`).join('')}</tr>`).join('')}</table>
    <div class="small">Trajectories are SIMULATED; body = ASSUMED (1.75 m) with DATASET articulation for the Choreographic Explorer${S.generated.source_override ? '; PROJECT source override ' + esc(JSON.stringify(S.generated.source_override)) : ''}. Parameters: ${esc(Object.entries(S.generated.params || {}).map(([a, b]) => a + ' ' + b).join(', '))}.</div>${renderLanguagePanel()}`;
  const tr = [];
  for (const k of ks) for (const p of S.generated[k]) tr.push(`<tr data-id="${p.id}" data-k="${k}" class="${STU.cmpSel?.id === p.id ? 'hl' : ''}"><td style="color:${runColor(k)}">${p.id}</td><td><b>${p.rule}</b> ${esc(p.type || p.rule_name)}</td>
    <td class="small">${(p.events || []).slice(0, 8).map(i => esc(evLabel(k, i)) + ' @' + S.runs[k].events[i].t.toFixed(1)).join('<br>') || '—'}</td>
    <td class="small">${Object.entries(p.measurements).filter(([, v]) => v !== null && v !== undefined && typeof v !== 'object').map(([a, v]) => `${a} ${v}`).join(' · ')}${inflText(p.measurements) ? '<br><i>influence</i> ' + esc(inflText(p.measurements)) : ''}</td>
    <td class="small">${Object.entries(p.language || {}).map(([a, v]) => `${a} ${typeof v === 'object' ? v.value : (+v).toFixed ? (+v).toFixed(2) : v}`).join(' · ') || '—'}</td>
    <td class="small">${p.frag ? `${p.frag} / ${p.item}` : '—'}</td><td class="small">${esc(p.body || p.source)}</td></tr>`);
  $('#trace').innerHTML = `<table><thead><tr><th>component</th><th>rule · type</th><th>movement events</th><th>measurements</th><th>fragment language</th><th>fragment / archive item</th><th>body data</th></tr></thead><tbody>${tr.join('')}</tbody></table>`;
  $$('#trace tbody tr').forEach(row => row.onclick = () => selectChain(row.dataset.k, row.dataset.id));
}
