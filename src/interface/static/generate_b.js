/* GENERATE · Spatial Transformation Studio — the performance-to-architecture translation. ONE system for BOTH personalities.
   Since 2026-12-07 the architecture is a SOLID-BASED BUILDING MASS (section 5, buildMass, rules B17 / B18). The movement path is
   no longer a construction line: the spatial domain of the composition and of the explored area is divided into structural bays;
   the bays the performance occupied form one primary mass; each bay is a volumetric region transformed by the influence field
   (B16: fragment · movement · quality · colour · sound, config/architecture_influences.json) and by the additive / subtractive
   operations of the engaged fragments and performed movements, located where they happened. The result is ONE closed, validated
   solid (OBJ: one object, one group per bay). The trajectory analysis (B1, B8, B9: episodes, breaks, routes) is kept as analysis
   only; the earlier path-following geometry (sections, envelopes, ribs, veils, pockets, B15 components) is retired.
   Colour acts only where an active light cone acted on the performer; sound only through the facing offset it caused (sample.sdeg);
   both are absent when Lighting / Sound is OFF in 02 EXTRACT. No random numbers: identical performance + parameters → identical geometry.
   Body data: Choreographic Explorer = MediaPipe percentile ranks of the selected dataset segments (DATASET, model-inferred);
   Goal-Oriented Explorer = procedural skeleton of the simulated act (SIMULATED, assumed body 1.75 m). Every region records it. */
'use strict';

// ------------------------------------------------------------------ rules (advanced view) and studio parameters
const RULES_B = [
  {id: 'B1', name: 'movement episodes (analysis)', input: 'trajectory; per node: speed, turning, heading winding, dwell, repetition, twist, level', mapping: 'analysis only since 2026-12-07: the spine (turns > 35° kept) is cut into EPISODES of one movement character (stepped, circular, veiled, overhead, thickened, ribbed, torsion, curved, linear); they are reported in COMPARE (Movement episodes, form character) and drawn as the optional Architectural Skeleton layer. They no longer build geometry'},
  {id: 'B8', name: 'angular breaks (analysis)', input: 'sudden redirection: turn > 70° or a reorientation event', mapping: 'analysis only: counted in Circulation complexity (at most four per strand, ≥ 3 m apart)'},
  {id: 'B9', name: 'returns & alternative routes (analysis)', input: 'returns to already-visited circulation', mapping: 'analysis only: returns, branches and alternative routes are counted in Circulation complexity'},
  {id: 'B16', name: 'influence field (fragment · movement · quality · colour · sound)', input: 'all samples of 04: position, time, interacting fragment, performed interaction (sample.ia), executed dataset ranks (sample.rk) or measured kinematics, active light cone (sample.lz + cone strength × sensory responsiveness), sound-caused facing offset (sample.sdeg)', mapping: 'config/architecture_influences.json: every channel is a row over one parameter set (height, width, depth, curvature, twist, inclination, rotation, thickness, porosity, amplitude, continuity, density, spacing, layering, elevation, ceiling, compression, expansion, enclosure, section variation, opening, branching, clearance, angularity). Each sample deposits dt × ramp envelope × strength at its position (Gaussian σ 0.7 m); intensity = 1 − exp(−T/3 s) (staying = stronger not longer, travel = spread, revisits accumulate). Fragment = base; movement, quality, colour and sound combine per parameter by soft union per sign (no double counting, opposite signs subtract); tanh-bounded. The field is averaged per BAY and transforms that region of the ONE mass (B17 / B18). Colour acts only where an active cone acted on the performer, sound only through the facing offset it caused; both are absent when Lighting / Sound is OFF'},
  {id: 'B17', name: 'primary building mass & additive / deforming operations', input: 'fragment composition + explored area (domain), engaged fragments, performed movements, the influence field per bay', mapping: 'DOMAIN = all fragment footprints + the explored area (samples 1–99 %), principal axis; divided into ≈ √(area / 16)·bay m bays (3–4.8 m, 4 × 4 cells). PRIMARY MASS = bays with coverage + 0.6·dwell + 0.6·fragments ≥ 0.42·(1.3 − 0.6·compactness), closed (notches), connected; base height = storeys from the engaged fragment heights and the levels reached (half storeys of 3 m) × building height. Bay height = base × (1 + 0.5·variation·(height + 0.3·ceiling − 0.45·compression + 0.25·expansion + 0.2·elevation)·(1 + 0.6·amplitude + 0.4·section variation)), blended with neighbours by continuity (green, fluid), quantised in 1.5·(1 + angularity) m steps (red, sharp). Additive operations: stair → discrete stepped section along the climb; ramp → continuous inclined mass; platform → podium + terrace; column / sculptural → solid core (+ storey); wall / partition / screen → raised volumetric boundary (screen perforated); curtain / membrane → layered stepped edge + folded roof; suspended element → lowered roof + overhead canopy; furniture → roof terrace; reach / extend / move away → directional extension; expansion / width (yellow, expansive) → projecting volumes; compression (blue) → upper setbacks; angularity (red, sharp) → chamfered corners; sound → extension turned in the direction of the sound-caused facing. Continuous deformation per bay (affine inside a bay, averaged at shared corners): rotation = 0.5·deformation·(twist + 0.5·rotation) rad (purple, red, twist, spiral; signed by the sound turn), shear = 2.2·deformation·|inclination| m at base height (direction = movement heading, or the sound-caused facing where sound acted), taper = 0.12·(compression − 0.6·expansion), fold = 0.9·(curtain layering + 0.35·layering) m; scaled down until no face inverts and nothing self-intersects'},
  {id: 'B18', name: 'solid–void operations (subtractive)', input: 'crossing interactions, start / goal, holds, circling, curtains, furniture, porosity', mapping: 'Boolean subtractions from the same mass, each justified by a recorded event: pass through / move between / reveal-conceal → through-passage (clearance 2.6·(1 + 0.2·clearance) m) extended to both facades; pass under / move under / crawl → covered passage with a lowered roof; start / goal → entrances; long holds → atrium (interior, open to the sky) or loggia (edge, or sit / lean / kneel / crouch / touch / push) with local expansion around the held body; circling a column → courtyard ring with a bridge turned by the sound-caused orientation; circling another fragment → courtyard where it stood; curtain → deep recesses in the layered edge; furniture → habitable recess above seat height; porosity / opening → deep facade openings (sill 0.9, head 2.6 m, rhythm from density / spacing). Solids are kept ≥ 0.4 m thick, connected to the ground within 3 cells, without diagonal-only contacts; the mesh is closed, manifold and consistently oriented (validated)'},
  ...['B2', 'B3', 'B4', 'B5', 'B6', 'B7', 'B10', 'B12', 'B15'].map(id => ({id, name: 'path-following geometry (retired)', input: '—', mapping: 'retired 2026-12-07: sections, ribs, veils, thresholds, pockets, plinths, torsion skins, surface traces and fragment components along the movement path are replaced by the solid building mass (B17 / B18)', retired: true})),
  {id: 'B11', name: 'acoustic rhythm (retired)', input: '—', mapping: 'retired: light and sound shape the architecture only through the movements they caused', retired: true},
  {id: 'B13', name: 'light wash (retired)', input: '—', mapping: 'retired 2026-12-06: colour deforms the shared geometry through the influence field (B16)', retired: true},
  {id: 'B14', name: 'sound fins (retired)', input: '—', mapping: 'retired 2026-12-06: the facing offset caused by sound deforms the shared geometry through the influence field (B16)', retired: true}];
const AN = {smooth: 0.4, routes: 0.5, width: 1, curv: 0.6, rep: 0.7};   // fixed constants of the movement ANALYSIS (B1 / B9) — formerly sliders of the retired path geometry
const PARAMS = [
  {id: 'height', g: 'Primary Mass', label: 'Building height', rule: 'B17', v: 1, min: 0.7, max: 1.4, step: 0.05, tip: 'Multiplies the base number of storeys derived from the engaged fragment heights and the levels the body reached.'},
  {id: 'bay', g: 'Primary Mass', label: 'Structural bay', rule: 'B17', v: 1, min: 0.8, max: 1.3, step: 0.05, tip: 'Size of the structural bays (the controllable regions of the mass): ≈ √(domain area / 16) × value, 3–4.8 m.'},
  {id: 'enc', g: 'Primary Mass', label: 'Compactness', rule: 'B17', v: 0.6, min: 0, max: 1, step: 0.05, tip: 'High = more of the explored bays join the primary mass (a more compact building); low = only the most occupied bays.'},
  {id: 'svar', g: 'Regional Transformation', label: 'Height variation', rule: 'B17', v: 0.8, min: 0, max: 1.2, step: 0.05, tip: 'How strongly the field (red / jump taller, blue / crouch lower, expansion, ceiling) changes the height of each bay.'},
  {id: 'grain', g: 'Regional Transformation', label: 'Roof level step', rule: 'B17', v: 0.5, min: 0, max: 1, step: 0.05, tip: 'Height step of the roof levels (finer ↔ coarser); angularity (red, sharp movement) doubles it locally.'},
  {id: 'cont', g: 'Regional Transformation', label: 'Continuity', rule: 'B17', v: 0.6, min: 0, max: 1, step: 0.05, tip: 'Blends the height of neighbouring bays (green and fluid movement add to it). Also the minimum length of a movement episode in the analysis.'},
  {id: 'gesture', g: 'Regional Transformation', label: 'Deformation strength', rule: 'B17', v: 0.7, min: 0, max: 1.2, step: 0.05, tip: 'Scales rotation (twist / rotation, purple, signed sound turns) and shear / inclination (lean, sound direction) of the bays.'},
  {id: 'levels', g: 'Regional Transformation', label: 'Level variation', rule: 'B17', v: 1, min: 0, max: 1.3, step: 0.05, tip: 'Rise of stepped sections (stairs), inclined masses (ramps) and podia (platforms).'},
  {id: 'expand', g: 'Regional Transformation', label: 'Projections', rule: 'B17', v: 0.8, min: 0, max: 1.2, step: 0.05, tip: 'How readily expansion / width of the field (yellow, expansive movement) becomes projecting volumes beyond the facade.'},
  {id: 'open', g: 'Solid and Void', label: 'Passage width', rule: 'B18', v: 0.8, min: 0, max: 1.2, step: 0.05, tip: 'Above 0.95 passages carved by crossing movements are widened by one cell on each side.'},
  {id: 'pause', g: 'Solid and Void', label: 'Pause influence', rule: 'B18', v: 1, min: 0.5, max: 1.4, step: 0.05, tip: 'Atria grow beyond one cell when the hold lasted longer than 6 × value s.'},
  {id: 'pockets', g: 'Solid and Void', label: 'Inhabitable voids', rule: 'B18', v: 0.7, min: 0, max: 1, step: 0.05, tip: 'Low: only long holds (≥ 1.5·(1.6 − value) s) become atria / loggias. High: shorter holds too.'},
  {id: 'poro', g: 'Solid and Void', label: 'Facade porosity', rule: 'B18', v: 0.45, min: 0, max: 1, step: 0.05, tip: 'Base porosity; with the field (yellow opening, porosity) above 0.4 the facade cells receive deep openings.'},
  {id: 'spacing', g: 'Solid and Void', label: 'Opening rhythm', rule: 'B18', v: 1.3, min: 0.8, max: 2.5, step: 0.1, tip: 'Interval of facade openings (with density): every 2–4 cells.'},
  {id: 'density', g: 'Solid and Void', label: 'Opening density', rule: 'B18', v: 1, min: 0.6, max: 1.6, step: 0.05, tip: 'More density = closer facade openings.'},
  {id: 'colourk', g: 'Architectural Interpretation of Light and Sound', label: 'Colour deformation', rule: 'B16', v: 1, min: 0, max: 1.5, step: 0.05, tip: 'Coefficient (not a light setting): weight of the colour channel of the field, only where an active light cone acted on the performer (red taller / rotated / angular, yellow wider / projecting / open, blue lower / compressed / set back, green continuous, purple rotated / layered, grey neutral). 0 = off. Light sources are configured in 02 EXTRACT.'},
  {id: 'sonic', g: 'Architectural Interpretation of Light and Sound', label: 'Sound deformation', rule: 'B16', v: 1, min: 0, max: 1.5, step: 0.05, tip: 'Coefficient (not a sound setting): weight of the sound channel — inclination, rotation and local height continuous in the facing offset the sound caused (15° subtle → 90° strong), turned in its direction. 0 = off. Sound sources are configured in 02 EXTRACT.'},
  {id: 'tint', g: 'Architectural Interpretation of Light and Sound', label: 'Colour highlight', rule: 'B16', v: 0.85, min: 0, max: 1, step: 0.05, tip: 'Display only: tints the bays the colour channel transformed (no geometry). 0 = off.'}];
const PDEF = Object.fromEntries(PARAMS.map(p => [p.id, p.v]));
const PV = Object.fromEntries(PARAMS.map(p => [p.id, p]));
const pv = id => PV[id].v;
const ruleB = id => RULES_B.find(r => r.id === id);

// ------------------------------------------------------------------ 1. spatial language of the fragments (design interpretation)
const COLOUR = {};
function meanColour(url) {
  if (COLOUR[url]) return COLOUR[url];
  const im = img(url); if (!im.naturalWidth) return '#9a8f80';
  const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); x.drawImage(im, 0, 0, 32, 32);
  const d = x.getImageData(0, 0, 32, 32).data; let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
  const h = v => Math.round(v / Math.max(n, 1)).toString(16).padStart(2, '0');
  return COLOUR[url] = n ? `#${h(r)}${h(g)}${h(b)}` : '#9a8f80';
}
function fragLanguage(e) {
  const f = frag(e.frag), o = occupancy(e), ring = localRings(e)[0] || [];
  let gradual = 0, total = 0;
  for (let i = 0; i < ring.length; i++) { const a = ring[(i - 1 + ring.length) % ring.length], b = ring[i], c = ring[(i + 1) % ring.length];
    const t = Math.abs(angDiff(Math.atan2(c[1] - b[1], c[0] - b[0]), Math.atan2(b[1] - a[1], b[0] - a[0]))); total += t; if (t < 0.6) gradual += t; }
  const runs = []; let run = 0, clears = [];
  o.cols.forEach(c => { if (c.t === T.BENEATH) { run++; clears.push(c.clear); } else { if (run) runs.push(run * o.r); run = 0; } }); if (run) runs.push(run * o.r);
  const raw = o.cols.map(c => c.top), tops = raw.map((_, i) => { const w = raw.slice(Math.max(0, i - 3), i + 4); return w.reduce((a, b) => a + b, 0) / w.length; });   // smoothed: mask-edge noise is not rhythm
  const pos = tops.filter(v => v > 0), rises = []; let level = tops[0] || 0;
  tops.forEach(t => { if (Math.abs(t - level) > 0.12) { rises.push(Math.abs(t - level)); level = t; } });
  const med = a => a.length ? [...a].sort((p, q) => p - q)[a.length >> 1] : 0;
  return {elem: e.id, frag: e.frag, item: e.item, weight: e.width * e.height,
    curvature: total ? gradual / total : 0, opening_w: runs.length ? Math.max(...runs) : 0, clearance: clears.length ? clears.reduce((a, b) => a + b, 0) / clears.length : 0,
    permeability: e.aff === 'pass_through' ? e.perm : clamp(f.measured_features.porosity, 0, 1) * 0.5,
    rhythm: rises.length / Math.max(e.width, 0.1), step_h: rises.length >= 3 ? med(rises) : 0,
    verticality: e.height / e.width, hierarchy: pos.length ? Math.max(...pos) / (pos.reduce((a, b) => a + b, 0) / pos.length) : 1,
    enclosure: f.measured_features.solidity * f.measured_features.fill_ratio, colour: meanColour(f.url), aff: e.aff, climb: e.climb};
}
function extractLanguage() {
  const per = S.elements.map(fragLanguage), W = per.reduce((a, p) => a + p.weight, 0) || 1;
  const wavg = k => per.reduce((a, p) => a + p[k] * p.weight, 0) / W;
  const src = (k, sel = per) => sel.map(p => ({frag: p.frag, item: p.item, elem: p.elem, value: +p[k].toFixed(3)})).sort((a, b) => b.value - a.value);
  const op = per.filter(p => p.opening_w > 0), st = per.filter(p => p.step_h > 0);
  const pick = (pred, fb) => (per.find(pred) || per[0] || {colour: fb}).colour;
  const L = {
    curvature: {value: wavg('curvature'), sources: src('curvature'), basis: 'share of gradual turning along the SAM outer contour (area-weighted)'},
    opening_w: {value: op.length ? Math.max(...op.map(p => p.opening_w)) : 1.2, sources: src('opening_w', op), basis: op.length ? 'widest pass-beneath run of the silhouette footprint' : 'MISSING → default 1.2 m'},
    clearance: {value: op.length ? op.reduce((a, p) => a + p.clearance, 0) / op.length : 2.4, sources: src('clearance', op), basis: op.length ? 'mean clearance under openings (mask × assumed scale)' : 'MISSING → default 2.4 m'},
    permeability: {value: wavg('permeability'), sources: src('permeability'), basis: 'designer permeability of membranes + mask porosity'},
    rhythm: {value: Math.max(0.2, wavg('rhythm')), sources: src('rhythm'), basis: 'height steps per metre of the silhouette top profile'},
    step_h: {value: st.length ? Math.max(...st.map(p => p.step_h)) : 0, sources: src('step_h', st), basis: st.length ? 'median rise of the stepped profile' : 'no stepped fragment → 0'},
    verticality: {value: wavg('verticality'), sources: src('verticality'), basis: 'height / width of silhouettes'},
    hierarchy: {value: wavg('hierarchy'), sources: src('hierarchy'), basis: 'max / mean height of the top profile'},
    enclosure: {value: wavg('enclosure'), sources: src('enclosure'), basis: 'mask solidity × fill'}};
  L.palette = {structure: pick(p => p.aff === 'pass_beneath' || p.aff === 'obstructs', '#b8ab95'), membrane: pick(p => p.aff === 'pass_through', '#c9a774'), ground: pick(p => p.climb || p.aff === 'invites_pausing', '#8f7a63'),
    basis: 'mean colour of the cutout pixels (material character, interpretive)'};
  L.per_fragment = per; L.note = 'Design interpretation of segmented 2D fragments at designer-assumed scale — not physically verified.';
  return L;
}

// ------------------------------------------------------------------ 2. movement measures
function smoothPath(s, win) { return s.map((_, i) => { let x = 0, y = 0, n = 0; for (let j = Math.max(0, i - win); j <= Math.min(s.length - 1, i + win); j++) { x += s[j].x; y += s[j].y; n++; } return [x / n, y / n]; }); }
function dp(pts, tol) {
  if (pts.length < 3) return pts; let md = 0, mi = 0; const [a, b] = [pts[0], pts.at(-1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-9;
  for (let i = 1; i < pts.length - 1; i++) { const d = Math.abs((b[0] - a[0]) * (a[1] - pts[i][1]) - (a[0] - pts[i][0]) * (b[1] - a[1])) / L; if (d > md) { md = d; mi = i; } }
  return md > tol ? [...dp(pts.slice(0, mi + 1), tol).slice(0, -1), ...dp(pts.slice(mi), tol)] : [a, b];
}

// ------------------------------------------------------------------ 2. body descriptor along the performance
// expand 0–1 (arms / hull out), top m (highest body point), low 0–1 (crouch → floor), reach / jump 0–1, twist 0–1, rep 0–1
let SEGMAP = null; const BODYC = new WeakMap();
const TWISTACTS = new Set(['twist', 'rotate', 'spiral', 'swing', 'undulate', 'wrap', 'circle']);
function bodyAt(r, i) {
  const q = r.samples[i], ph = (r.cum[i] / 1.2) * 2 * Math.PI / 1.2, pp = poseParams(q, ph, 0.5), J = skeleton(pp), P = Object.values(J);
  const top = Math.max(...P.map(p => p[1])) + 0.12, ext = Math.max(...P.map(p => p[0])) - Math.min(...P.map(p => p[0]));
  const armOut = (Math.abs(Math.sin(pp.aL.sh)) + Math.abs(Math.sin(pp.aR.sh))) / 2;
  const d = {expand: clamp(0.65 * armOut + 0.35 * ext / 1.3, 0, 1), top, low: clamp((1.5 - top) / 0.8, 0, 1), reach: clamp((top - 1.75) / 0.45, 0, 1),
    jump: q.act === 'jump' ? 1 : 0, twist: TWISTACTS.has(q.act) ? 0.8 : 0, rep: 0, src: 'SIMULATED'};
  const seg = q.seg && SEGMAP && SEGMAP.get(q.seg);
  if (seg && seg.rank) {                         // articulation from the dataset segment the performer (either personality) was performing
    // q.rk = the segment ranks as EXECUTED (colour folder blended in, 04); q.amp = personality amplitude (choreography_mix)
    const k = q.rk || seg.rank, A = 0.6 + 0.4 * (q.amp ?? 1), g = (f, c = 0.5) => clamp(A * ((k[f] ?? 0.5) - c) / (1 - c), 0, 1);
    d.expand = clamp(0.5 + A * (0.5 * (k.expansion ?? 0.5) + 0.5 * (k.arm_span ?? 0.5) - 0.5), 0, 1); d.reach = Math.max(d.reach, g('reach_up')); d.jump = g('jump');
    d.twist = Math.max(g('twist', 0.3), g('rotation', 0.3)); d.rep = g('repetition');
    if (!q.ia || !LOWSET.has(q.ia)) { d.low = Math.max(d.low * 0.5, g('low_level')); d.top = clamp(1.68 - 0.8 * d.low + 0.45 * d.reach + 0.3 * d.jump, 0.6, 2.6); }
    d.src = 'DATASET'; }
  return d;
}
function bodySeries(r) {
  if (!SEGMAP || SEGMAP.size !== (CH.segs || []).length) SEGMAP = new Map((CH.segs || []).map(s => [s.segment_id, s]));
  if (!BODYC.has(r)) BODYC.set(r, r.samples.map((_, i) => bodyAt(r, i)));
  return BODYC.get(r);
}

// ------------------------------------------------------------------ 3. geometry helpers (world plan x, y; z up)
const MAT = {structure: {color: '#f2f0eb', alpha: 1}, frame: {color: '#b9b3a7', alpha: 1}, ground: {color: '#d4d0c7', alpha: 1},
  membrane: {color: '#d9e3ea', alpha: 0.4}, pocket: {color: '#ebe6dc', alpha: 0.96}, lightwash: {color: '#ffffff', alpha: 0.25}, soundtrace: {color: '#8c8579', alpha: 1}};
const LAYER_OF = {structure: 'structure', frame: 'structure', membrane: 'membrane', ground: 'arch', pocket: 'arch', lightwash: 'sensory', soundtrace: 'sensory'};
function Mesh(type, mat, t, alpha) { const M = MAT[mat]; return {mesh: true, id: '', piece: '', type, mat, V: [], F: [], color: M.color, alpha: alpha ?? M.alpha, layer: LAYER_OF[mat], t: +(+t || 0).toFixed(2)}; }
const vtx = (m, x, y, z) => (m.V.push(w3(x, y, z)), m.V.length - 1);
function loft(m, rows, closed = false) {             // rows of equal length → quads between consecutive rows
  const ids = rows.map(r => r.map(p => vtx(m, p[0], p[1], p[2])));
  for (let i = 0; i < ids.length - 1; i++) { const a = ids[i], b = ids[i + 1], n = a.length;
    for (let j = 0; j < (closed ? n : n - 1); j++) { const k = (j + 1) % n; m.F.push([a[j], a[k], b[k], b[j]]); } }
  return ids;
}
function prism(m, poly, z0, z1) {
  const b = poly.map(p => vtx(m, p[0], p[1], z0)), t = poly.map(p => vtx(m, p[0], p[1], z1));
  for (let i = 0; i < poly.length; i++) { const j = (i + 1) % poly.length; m.F.push([b[i], b[j], t[j], t[i]]); }
  m.F.push([...b].reverse()); m.F.push(t);
}
const superRing = (c, r, n, k = 28, rot = 0) => Array.from({length: k}, (_, i) => { const a = rot + 2 * Math.PI * i / k, co = Math.cos(a), si = Math.sin(a); return [c[0] + r * Math.sign(co) * Math.abs(co) ** (2 / n), c[1] + r * Math.sign(si) * Math.abs(si) ** (2 / n)]; });
const spow = (v, e) => Math.sign(v) * Math.abs(v) ** e;
function catmull(P, step = 0.1) {                    // centripetal Catmull–Rom through P = [x, y, sampleIndex]; passes through every corner
  if (P.length < 2) return P.map(p => [...p]);
  const out = [], tj = (a, b) => Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-4);
  for (let s = 0; s < P.length - 1; s++) {
    const p0 = P[Math.max(0, s - 1)], p1 = P[s], p2 = P[s + 1], p3 = P[Math.min(P.length - 1, s + 2)];
    const t0 = 0, t1 = t0 + tj(p0, p1), t2 = t1 + tj(p1, p2), t3 = t2 + tj(p2, p3), n = Math.max(1, Math.ceil(dist(p1, p2) / step));
    for (let k = 0; k < n; k++) { const t = t1 + (t2 - t1) * k / n;
      const L = (a, b, ta, tb) => { const w = (tb - ta) || 1e-6; return [((tb - t) * a[0] + (t - ta) * b[0]) / w, ((tb - t) * a[1] + (t - ta) * b[1]) / w]; };
      const A1 = L(p0, p1, t0, t1), A2 = L(p1, p2, t1, t2), A3 = L(p2, p3, t2, t3), C = L(L(A1, A2, t0, t2), L(A2, A3, t1, t3), t1, t2);
      out.push([C[0], C[1], p1[2] + (p2[2] - p1[2]) * k / n]); } }
  out.push([...P.at(-1)]); return out;
}
const arcLen = ns => ns.reduce((a, N, i) => i ? a + dist(N, ns[i - 1]) : 0, 0);   // real length along nodes (route joints carry another strand's arc position)
const smooth1 = (a, w) => a.map((_, i) => { let s = 0, c = 0; for (let j = Math.max(0, i - w); j <= Math.min(a.length - 1, i + w); j++) { s += a[j]; c++; } return s / c; });

// ------------------------------------------------------------------ 3b. INFLUENCE FIELD (B16) — config/architecture_influences.json
// Five channels, all read from the recorded performance of 04 (never invented): FRAGMENT (body near / interacting with a fragment →
// category + subtype row), MOVEMENT (the performed interaction sample.ia, + fragment-context row), QUALITY (vocabulary quality
// profiles on the executed dataset ranks sample.rk, or on the measured speed / acceleration / heading change during travel),
// COLOUR (only where an ACTIVE light cone acted on the performer: sample.lz; strength = cone strength × sensory responsiveness;
// colours blend by strength; magnitude refined by the colour folder's dataset ranks), SOUND (only the facing offset the sound caused,
// sample.sdeg, continuous in magnitude and signed in direction). Each sample deposits dt × envelope × strength into a 2D grid; a query
// sums a Gaussian neighbourhood and saturates: intensity = 1 − exp(−T / τ) (staying = stronger, travel = spread, revisits accumulate).
function influenceField(key, r, B) {
  const A = CH.arch; if (!A || !A.parameters) return null;
  const s = r.samples, P = Object.keys(A.parameters), PI = Object.fromEntries(P.map((p, i) => [p, i])), NP = P.length, CHS = ['fragment', 'movement', 'quality', 'colour', 'sound'];
  const vec = (row, k = 1) => { const v = new Float32Array(NP); for (const [q, x] of Object.entries(row || {})) if (q in PI && typeof x === 'number') v[PI[q]] = x * k; return v; };
  const addTo = (a, b, k = 1) => { for (let j = 0; j < NP; j++) a[j] += b[j] * k; return a; };
  const pr = PERSONA[key]?.parameters || {}, kR = 0.45 + 0.55 * (pr.sensory_responsiveness ?? 0.5), vmax = PERSONA[key]?.speed || 1.2;
  const T = A.temporal || {}, SPc = A.spatial || {}, sig = SPc.sigma_m || 0.7, cell = SPc.cell_m || 0.35, RAD = sig * (SPc.radius_sigmas || 2.2), tau = T.saturation_s || 3, reach = SPc.fragment_reach_m || 1.2;
  const Wch = {...A.channel_weights}; Wch.colour *= pv('colourk'); Wch.sound *= pv('sonic');
  // rows
  const catRow = {}; S.elements.forEach(e => { const c = SUB(e.type).cat; if (!catRow[e.type]) catRow[e.type] = addTo(vec(A.fragments?.[c]), vec(A.subtypes?.[e.type])); });
  const colRef = {}, colInfo = {};
  for (const [c, row] of Object.entries(A.colours || {})) { if (c.startsWith('_')) continue;
    const feats = A.colour_dataset_refinement?.[c] || [], m = colourPool(c)?._mean; let k = 1;
    if (m && feats.length) { const v = feats.map(f => f.startsWith('-') ? 1 - (m[f.slice(1)] ?? 0.5) : (m[f] ?? 0.5)); k = 0.75 + 0.5 * v.reduce((a, b) => a + b, 0) / v.length; }
    colRef[c] = vec(row, k); colInfo[c] = +k.toFixed(3); }
  const sndRow = vec(A.sound?.row), sgn = new Set(A.sound?.signed || []), sMin = A.sound?.min_deg ?? 4, sFull = A.sound?.full_deg ?? 90;
  const movRow = ia => A.movements?.[ia]?.row, movCtx = (ia, cat) => A.movements?.[ia]?.ctx?.[cat];
  const qualRow = Object.fromEntries(Object.entries(A.qualities || {}).filter(([q]) => !q.startsWith('_')).map(([q, row]) => [q, vec(row)]));
  const QP = CH.vocab?.qualities || {}, abruptQ = new Set(T.abrupt_qualities || ['sharp', 'impulsive']);
  const qScores = rk => { const o = {}; for (const [q, d] of Object.entries(QP)) { let n = 0, w = 0; for (const [f, c] of Object.entries(d.profile || {})) { if (rk[f] == null) continue; n += c * (rk[f] - 0.5) * 2; w += Math.abs(c); } o[q] = w ? clamp(n / w, 0, 1) : 0; } return o; };
  const elById = Object.fromEntries(S.elements.map(e => [e.id, e])), lightOn = S.sensory?.lights.filter(isActive) || [], sndOn = new Set((S.sensory?.sounds || []).filter(isActive).map(q => q.id));
  // per-sample channels: {v: vector, w: strength 0..1}
  const dtS = r.dt || 0.1, NS = s.length, ch = CHS.map(() => new Array(NS)), abrupt = new Uint8Array(NS), colShare = new Array(NS), qTop = new Array(NS);
  const W2 = Math.max(1, Math.round(0.25 / dtS));
  for (let i = 0; i < NS; i++) {
    const q = s[i], p = [q.x, q.y];
    // fragment: interacting (1) or near (proximity) — category + subtype language
    let fw = 0, fv = new Float32Array(NP), fm = 0;
    for (const e of S.elements) { const dd = Math.max(0, dist(p, [e.x, e.y]) - Math.max(e.width || 0.6, e.length || 0.6) / 2), w = q.ia && q.inf === e.id ? 1 : clamp(1 - dd / reach, 0, 1) * 0.6;
      if (w <= 0) continue; addTo(fv, catRow[e.type], w); fw += w; fm = Math.max(fm, w); }
    ch[0][i] = fw ? {v: addTo(new Float32Array(NP), fv, 1 / fw), w: fm} : null;
    // movement: only the performed interaction, read in the context of the fragment it was performed with
    if (q.ia && movRow(q.ia)) { const e = elById[q.inf], cat = e ? SUB(e.type).cat : null; ch[1][i] = {v: addTo(vec(movRow(q.ia)), vec(cat ? movCtx(q.ia, cat) : null)), w: 1}; } else ch[1][i] = null;
    // quality: executed dataset ranks, else measured kinematics of the trajectory (unknown features stay neutral 0.5)
    let rk = q.rk;
    if (!rk) { const a = s[Math.max(0, i - W2)], b = s[Math.min(NS - 1, i + W2)], span = Math.max(dtS, b.t - a.t);
      let st = 0, c = 0; for (let j = Math.max(0, i - 5); j <= Math.min(NS - 1, i + 5); j++) { c++; if ((s[j].v || 0) < 0.05) st++; }
      rk = {speed: clamp((q.v || 0) / (1.6 * vmax), 0, 1), travel: clamp((q.v || 0) / (1.6 * vmax), 0, 1), jerk: clamp(Math.abs((b.v || 0) - (a.v || 0)) / span / 2, 0, 1),
        accel_peak: clamp(Math.abs((b.v || 0) - (a.v || 0)) / span / 2.5, 0, 1), dir_changes: clamp(Math.abs(angDiff(b.h, a.h)) / span / Math.PI, 0, 1),
        stillness: st / c, hesitation: st / c, expansion: B[i].expand, arm_span: B[i].expand, repetition: 0.5}; }
    const qs = qScores(rk), qv = new Float32Array(NP); let qw = 0, qm = 0, qk = null;
    for (const [k, sc] of Object.entries(qs)) { if (sc <= 0.05 || !qualRow[k]) continue; addTo(qv, qualRow[k], sc); qw += sc; if (sc > qm) { qm = sc; qk = k; } }
    ch[2][i] = qw ? {v: addTo(new Float32Array(NP), qv, 1 / qw), w: qm} : null; qTop[i] = qk;
    abrupt[i] = [...abruptQ].some(k => (qs[k] || 0) >= 0.4) ? 1 : 0;
    // colour: only where an active cone acted on the performer (sample.lz); opposing colours blend by strength
    if (q.lz && lightOn.length) { const by = {}; for (const l of lightOn) { const w = lightZone(p, l) * kR; if (w > 0 && colRef[l.colour]) by[l.colour] = (by[l.colour] || 0) + w; }
      const tot = Object.values(by).reduce((a, b) => a + b, 0);
      if (tot > 0) { const cv = new Float32Array(NP); for (const [c, w] of Object.entries(by)) addTo(cv, colRef[c], w / tot); ch[3][i] = {v: cv, w: clamp(tot, 0, 1)}; colShare[i] = by; } else ch[3][i] = null; }
    else ch[3][i] = null;
    // sound: the facing offset the sound CAUSED (signed, continuous); nothing without an active sound zone
    const sd = q.sdeg || 0;
    if (q.snd && sndOn.has(q.snd) && Math.abs(sd) > sMin) { const m = clamp((Math.abs(sd) - sMin) / (sFull - sMin), 0, 1), v = new Float32Array(sndRow);
      sgn.forEach(k => { if (k in PI) v[PI[k]] *= Math.sign(sd); }); ch[4][i] = {v, w: m}; } else ch[4][i] = null;
  }
  // temporal envelopes: ramp in / out over each continuous presence of a channel (abrupt for sharp / impulsive movement)
  const env = CHS.map(() => new Float32Array(NS).fill(1));
  for (let c = 1; c < CHS.length; c++) for (let i = 0; i < NS;) { if (!ch[c][i]) { i++; continue; } let j = i; while (j + 1 < NS && ch[c][j + 1]) j++;
    for (let k = i; k <= j; k++) { const rp = abrupt[k] ? (T.abrupt_ramp_s ?? 0.1) : (T.ramp_s ?? 0.8); env[c][k] = clamp(Math.min(s[k].t - s[i].t + dtS, s[j].t - s[k].t + dtS) / rp, 0, 1); }
    i = j + 1; }
  // deposit into the grid
  const G = new Map(), gk = (x, y) => (Math.floor(x / cell) + 1000) * 4096 + (Math.floor(y / cell) + 1000);
  for (let i = 0; i < NS; i++) for (let c = 0; c < CHS.length; c++) { const o = ch[c][i]; if (!o) continue; const w = dtS * env[c][i] * o.w; if (w <= 0) continue;
    const k = gk(s[i].x, s[i].y); let g = G.get(k); if (!g) G.set(k, g = {x: (Math.floor(s[i].x / cell) + 0.5) * cell, y: (Math.floor(s[i].y / cell) + 0.5) * cell, T: new Float32Array(CHS.length), V: new Float32Array(CHS.length * NP)});
    g.T[c] += w; for (let j = 0; j < NP; j++) g.V[c * NP + j] += w * o.v[j]; }
  const gain = A.combination?.gain ?? 1.25, cache = new Map(), R = Math.ceil(RAD / cell);
  function at(x, y) {
    const ck = Math.round(x * 20) + ',' + Math.round(y * 20); if (cache.has(ck)) return cache.get(ck);
    const Tt = new Float32Array(CHS.length), Vv = new Float32Array(CHS.length * NP), cx = Math.floor(x / cell), cy = Math.floor(y / cell);
    for (let dx = -R; dx <= R; dx++) for (let dy = -R; dy <= R; dy++) { const g = G.get((cx + dx + 1000) * 4096 + (cy + dy + 1000)); if (!g) continue;
      const d2 = (g.x - x) ** 2 + (g.y - y) ** 2; if (d2 > RAD * RAD) continue; const K = Math.exp(-d2 / (2 * sig * sig));
      for (let c = 0; c < CHS.length; c++) { if (!g.T[c]) continue; Tt[c] += K * g.T[c]; for (let j = 0; j < NP; j++) Vv[c * NP + j] += K * g.V[c * NP + j]; } }
    const I = {}, C = {}, fin = new Float32Array(NP);
    CHS.forEach((c, ci) => { I[c] = Tt[ci] > 0 ? 1 - Math.exp(-Tt[ci] / tau) : 0; C[c] = new Float32Array(NP); if (Tt[ci] > 0) for (let j = 0; j < NP; j++) C[c][j] = clamp(Wch[c] * I[c] * Vv[ci * NP + j] / Tt[ci], -1, 1); });
    for (let j = 0; j < NP; j++) { let pos = 1, neg = 1; for (const c of CHS.slice(1)) { const v = C[c][j]; if (v > 0) pos *= 1 - v; else neg *= 1 + v; }   // soft union per sign: no double counting
      fin[j] = Math.tanh(gain * (C.fragment[j] + (1 - pos) - (1 - neg))); }
    const o = {v: fin, I, C, f: Object.fromEntries(P.map((p, j) => [p, fin[j]]))}; cache.set(ck, o); return o;
  }
  // provenance of a location: channel intensities and the strongest parameter contributions of each channel
  const explain = (o, n = 3) => Object.fromEntries(CHS.filter(c => o.I[c] > 0.05).map(c => [c, `I ${o.I[c].toFixed(2)} · ` + P.map((p, j) => [p, o.C[c][j]]).filter(([, v]) => Math.abs(v) > 0.02).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, n).map(([p, v]) => `${p} ${v > 0 ? '+' : ''}${v.toFixed(2)}`).join(', ')]));
  const top = (o, n = 6) => Object.fromEntries(P.map((p, j) => [p, +o.v[j].toFixed(2)]).filter(([, v]) => Math.abs(v) >= 0.05).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, n));
  const counts = CHS.map(c => ch[CHS.indexOf(c)].filter(Boolean).length);
  return {at, explain, top, P, CHS, colShare, qTop, colInfo, g: A.geometry_gains || {}, samples: Object.fromEntries(CHS.map((c, i) => [c, counts[i]])), version: A.version};
}

// ------------------------------------------------------------------ 5. SOLID ARCHITECTURAL MASSING (B17 additive / B18 subtractive) — 2026-12-07
// Replaces the trajectory-buffered mass of 2026-12-06. The movement path is NOT a construction line any more:
//   1. the spatial DOMAIN is the composition (every fragment footprint) + the explored area (samples, dwell-weighted), on its
//      principal axis; 2. it is divided into a structural BAY grid (≈ 3–5 m bays, 4 × 4 cells each); 3. a PRIMARY MASS = the bays
//      the performance occupied (coverage, dwell, fragments), closed into one compact connected footprint, base height from the
//      fragments and the levels the body reached; 4. each bay is a controllable volumetric REGION: the influence field (B16 —
//      fragment · movement · quality · colour · sound) sampled in the bay sets its height, setbacks, chamfers and extensions and
//      its continuous deformation (rotation, shear, taper, fold, ramp); 5. engaged fragments and performed movements add / subtract
//      solids WHERE they happened (cores, courtyards, passages, entrances, atria, loggias, terraces, podia, steps, slopes, canopies).
// Every operation acts on ONE set of per-cell solid height intervals (exact union / subtraction) → ONE closed, manifold, consistently
// oriented mesh, validated (non-manifold edges, inverted faces, self-intersections, degenerate faces, thin solids, support).
// The deformation is affine inside a bay and averaged at shared bay corners (continuous, faces stay planar inside a bay); it is
// scaled down until nothing inverts or self-intersects. config/architecture_influences.json › mass. No random numbers.
const MASS_DEF = {bays_target: 16, bay_min: 3.0, bay_max: 4.8, sub: 4, occupancy: 0.42, storey: 3.0, min_h: 3.0, max_h: 12, height_gain: 0.5, level_step: 0.5,
  slab: 0.6, clearance: 2.6, sill: 0.9, head: 2.6, cant_z: 3.0, min_solid: 0.4, max_span_cells: 3, shear_gain: 2.2, twist_gain: 0.5, taper_gain: 0.12, fold_gain: 0.9, ramp_gain: 0.35};
const PASSAGE_IA = new Set(['pass_through', 'move_between', 'pass_under', 'move_under', 'crawl', 'reveal_conceal']);
const UNDER_IA = new Set(['pass_under', 'move_under', 'crawl']);
const RECESS_IA = new Set(['sit', 'lean', 'kneel', 'crouch', 'touch', 'push_against']);
const ORBIT_IA = new Set(['circle_around', 'wrap_around', 'spiral']);
const REACH_IA = new Set(['reach', 'extend', 'move_away']);
// interval helpers (sorted, disjoint [a, b] lists)
function ivNorm(L, minS) {
  const o = []; L.filter(q => q[1] - q[0] > 1e-6).sort((p, q) => p[0] - q[0]).forEach(q => { const t = o.at(-1); if (t && q[0] <= t[1] + minS) t[1] = Math.max(t[1], q[1]); else o.push([q[0], q[1]]); });
  return o.filter(q => q[1] - q[0] >= minS - 1e-9).map(q => [Math.round(q[0] * 100) / 100, Math.round(q[1] * 100) / 100]);   // 1 cm grid: no float drift or sliver walls between neighbours
}
const ivSub = (L, a, b) => L.flatMap(([p, q]) => q <= a || p >= b ? [[p, q]] : [...(p < a ? [[p, a]] : []), ...(q > b ? [[b, q]] : [])]);
const ivAt = (L, z) => L.some(([a, b]) => z > a && z < b);
function buildMass(X) {
  const MC = {...MASS_DEF, ...Object.fromEntries(Object.entries(CH.arch?.mass || {}).filter(([k, v]) => !k.startsWith('_') && typeof v === 'number'))}, {s, EV, IF, fAt, engaged, catOf, r} = X;
  const avg = a => a.reduce((x, y) => x + y, 0) / (a.length || 1), els = S.elements.filter(e => e.type), sub = Math.max(2, Math.round(MC.sub));
  if (!s || s.length < 2) return null;
  const RINGS = new Map(els.map(e => [e.id, footprintWorld(e)]));
  // ---- 1–2. spatial domain: composed fragments (engaged ×3) + explored area (held samples ×2), principal axis
  const pts = []; els.forEach(e => RINGS.get(e.id).flat().forEach(p => pts.push([p[0], p[1], engaged.has(e.id) ? 3 : 1])));
  s.forEach((q, i) => { if (!(i % 2)) pts.push([q.x, q.y, (q.v || 0) < 0.05 ? 2 : 1]); });
  let sw = 0, mx = 0, my = 0; pts.forEach(([x, y, w]) => { sw += w; mx += w * x; my += w * y; }); mx /= sw; my /= sw;
  let sxx = 0, syy = 0, sxy = 0; pts.forEach(([x, y, w]) => { const dx = x - mx, dy = y - my; sxx += w * dx * dx; syy += w * dy * dy; sxy += w * dx * dy; });
  const ang = 0.5 * Math.atan2(2 * sxy, sxx - syy), ca = Math.cos(ang), sa = Math.sin(ang);
  const toU = (x, y) => [(x - mx) * ca + (y - my) * sa, -(x - mx) * sa + (y - my) * ca], toX = (u, v) => [mx + u * ca - v * sa, my + u * sa + v * ca];
  const pct = (a, q) => { const b = a.slice().sort((x, y) => x - y); return b[clamp(Math.round(q * (b.length - 1)), 0, b.length - 1)]; };
  const SU = s.map(q => toU(q.x, q.y)), EU = els.flatMap(e => RINGS.get(e.id).flat().map(p => toU(...p)));
  const uLo = Math.min(pct(SU.map(p => p[0]), 0.01), ...EU.map(p => p[0])), uHi = Math.max(pct(SU.map(p => p[0]), 0.99), ...EU.map(p => p[0]));
  const vLo = Math.min(pct(SU.map(p => p[1]), 0.01), ...EU.map(p => p[1])), vHi = Math.max(pct(SU.map(p => p[1]), 0.99), ...EU.map(p => p[1]));
  const Lu = Math.max(uHi - uLo, 6), Lv = Math.max(vHi - vLo, 6), cU = (uLo + uHi) / 2, cV = (vLo + vHi) / 2;
  const bay0 = clamp(Math.sqrt(Lu * Lv / MC.bays_target) * pv('bay'), MC.bay_min, MC.bay_max);
  const nbu = Math.max(2, Math.floor(Lu / bay0)), nbv = Math.max(2, Math.floor(Lv / bay0)), bu = Lu / nbu, bv = Lv / nbv, cu = bu / sub, cv = bv / sub;
  const NBU = nbu + 2, NBV = nbv + 2, NB = NBU * NBV, ni = NBU * sub, nj = NBV * sub, NC = ni * nj, u0 = cU - Lu / 2 - bu, v0 = cV - Lv / 2 - bv;   // one margin bay all round (extensions)
  const K = (i, j) => j * ni + i, ctr = k => toX(u0 + (k % ni + 0.5) * cu, v0 + (Math.floor(k / ni) + 0.5) * cv);
  const inStage = k => { const p = ctr(k); return p[0] > 0.2 && p[0] < W - 0.2 && p[1] > 0.2 && p[1] < H - 0.2; };
  const nb4 = k => { const i = k % ni, j = Math.floor(k / ni), o = []; if (i > 0) o.push(k - 1); if (i < ni - 1) o.push(k + 1); if (j > 0) o.push(k - ni); if (j < nj - 1) o.push(k + ni); return o; };
  const nb8 = k => { const i = k % ni, j = Math.floor(k / ni), o = []; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (!di && !dj) continue; const a = i + di, b = j + dj; if (a >= 0 && b >= 0 && a < ni && b < nj) o.push(K(a, b)); } return o; };
  const cellOf = (x, y) => { const [u, v] = toU(x, y), i = Math.floor((u - u0) / cu), j = Math.floor((v - v0) / cv); return i >= 0 && j >= 0 && i < ni && j < nj ? K(i, j) : -1; };
  const bayOf = k => Math.floor(Math.floor(k / ni) / sub) * NBU + Math.floor((k % ni) / sub), bI = b => b % NBU, bJ = b => Math.floor(b / NBU);
  const isCore = b => bI(b) >= 1 && bJ(b) >= 1 && bI(b) <= nbu && bJ(b) <= nbv, bayCtr = b => toX(u0 + (bI(b) + 0.5) * bu, v0 + (bJ(b) + 0.5) * bv);
  const bnb4 = b => { const i = bI(b), j = bJ(b), o = []; if (i > 0) o.push(b - 1); if (i < NBU - 1) o.push(b + 1); if (j > 0) o.push(b - NBU); if (j < NBV - 1) o.push(b + NBU); return o; };
  const bayName = b => `${String.fromCharCode(64 + bJ(b))}${bI(b)}`;
  const bayCells = Array.from({length: NB}, () => []); for (let k = 0; k < NC; k++) bayCells[bayOf(k)].push(k);
  const inE = (e, k, pad = 0) => distRings(RINGS.get(e.id), ctr(k)) <= pad;
  const Fo = Array.from({length: NC}, (_, k) => inStage(k) ? fAt(...ctr(k)) : null);
  const sCell = s.map(q => cellOf(q.x, q.y)), sBay = sCell.map(k => k >= 0 ? bayOf(k) : -1);
  // ---- 4. the influence field per bay (mean over the bay's cells) — the same parameter set for every region
  const BF = Array.from({length: NB}, (_, b) => { const ks = bayCells[b].filter(k => Fo[k]), f = {}, I = {};
    ks.forEach(k => { for (const [p, v] of Object.entries(Fo[k].f)) f[p] = (f[p] || 0) + v / ks.length; for (const [c, v] of Object.entries(Fo[k].I || {})) I[c] = (I[c] || 0) + v / ks.length; }); return {f, I}; });
  const bf = (b, q) => BF[b].f[q] || 0, bp = (b, q) => Math.max(0, bf(b, q)), fv = (k, q) => Fo[k]?.f[q] || 0, fp = (k, q) => Math.max(0, fv(k, q));
  const BS = Array.from({length: NB}, () => []); sBay.forEach((b, i) => { if (b >= 0) BS[b].push(i); });
  // ---- 3. primary mass: bays occupied by the performance (coverage of the cells, dwell, fragments), closed and connected
  const cov = new Uint8Array(NC); sCell.forEach(k => { if (k < 0) return; cov[k] = 1; nb8(k).forEach(q => { cov[q] = 1; }); });
  const nCore = Array.from({length: NB}, (_, b) => b).filter(b => isCore(b) && bayCells[b].filter(inStage).length >= bayCells[b].length / 2).length || 1;
  const score = Array.from({length: NB}, (_, b) => { if (!isCore(b)) return 0; const ks = bayCells[b].filter(inStage); if (ks.length < bayCells[b].length / 2) return 0;   // time density (1 = average share), dwell, fragments, coverage
    const dw = BS[b].filter(i => (s[i].v || 0) < 0.05).length * r.dt, fr = els.reduce((a, e) => a + (ks.some(k => inE(e, k, 0.2)) ? (engaged.has(e.id) ? 1 : 0.5) : 0), 0);
    return 0.8 * Math.min(1, BS[b].length / s.length * nCore) + 0.6 * Math.min(1, dw / 3) + 0.6 * Math.min(1, fr) + 0.3 * avg(ks.map(k => cov[k])); });
  const occB = new Uint8Array(NB), tau = MC.occupancy * (1.6 - 1.2 * pv('enc'));
  for (let b = 0; b < NB; b++) if (score[b] >= tau) occB[b] = 1;
  if (occB.reduce((a, x) => a + x, 0) < 2) score.map((x, b) => [x, b]).sort((p, q) => q[0] - p[0]).slice(0, 2).forEach(([, b]) => { occB[b] = 1; });
  for (let g = 0, ch = 1; g < 8 && ch; g++) { ch = 0; for (let b = 0; b < NB; b++) { if (occB[b] || !isCore(b) || score[b] <= 0) continue; const i = bI(b), j = bJ(b), o = q => occB[q] ? 1 : 0;   // closing: notches between occupied bays
    const lr = o(b - 1) && o(b + 1), ud = j > 0 && j < NBV - 1 && o(b - NBU) && o(b + NBU), n = bnb4(b).filter(q => occB[q]).length; if (i > 0 && i < NBU - 1 && (lr || ud || (n >= 3 && pv('enc') >= 0.5))) { occB[b] = 1; ch = 1; } } }
  const bcomps = () => { const id = new Int32Array(NB).fill(-1), L = []; for (let b = 0; b < NB; b++) if (occB[b] && id[b] < 0) { const q = [b], m = []; id[b] = L.length;
    while (q.length) { const a = q.pop(); m.push(a); for (const c of bnb4(a)) if (occB[c] && id[c] < 0) { id[c] = L.length; q.push(c); } } L.push(m); } return L.sort((a, c) => c.length - a.length); };
  let joins = 0;
  for (let g = 0; g < 12; g++) { const CC = bcomps(); if (CC.length < 2) break; const main = new Set(CC[0]), prev = new Map(), q = [...CC[1]]; CC[1].forEach(b => prev.set(b, -1)); let hit = -1;
    while (q.length && hit < 0) { const a = q.shift(); for (const c of bnb4(a)) { if (prev.has(c) || !isCore(c)) continue; prev.set(c, a); if (main.has(c)) { hit = c; break; } q.push(c); } }
    if (hit < 0) { CC[1].forEach(b => { occB[b] = 0; }); continue; } for (let b = prev.get(hit); b >= 0 && !occB[b]; b = prev.get(b)) occB[b] = 1; joins++; }
  // base height: storeys from the engaged fragments' heights and the levels the body reached (half-storey steps)
  const engEls = els.filter(e => engaged.has(e.id)), hFr = engEls.length ? avg(engEls.map(e => e.height || 2.4)) : 2.4, zMax = Math.max(0, ...s.map(q => q.z || 0));
  const nSt = clamp(Math.round(2 * (1.25 + 0.5 * hFr / 2.4 + 0.25 * zMax) * pv('height')) / 2, 1.5, 3.5), H0 = nSt * MC.storey;
  // bay heights from the field: height, ceiling, compression, expansion, elevation; amplitude / section variation amplify; continuity blends; angularity coarsens
  const HB = new Float32Array(NB);
  for (let b = 0; b < NB; b++) if (occB[b]) { const dh = bf(b, 'height') + 0.3 * bf(b, 'ceiling') - 0.45 * bp(b, 'compression') + 0.25 * bp(b, 'expansion') + 0.2 * bf(b, 'elevation');
    HB[b] = H0 * (1 + MC.height_gain * pv('svar') * dh * (1 + 0.6 * bf(b, 'amplitude') + 0.4 * bf(b, 'section_var'))); }
  { const h2 = HB.slice(); for (let b = 0; b < NB; b++) { if (!occB[b]) continue; const n = bnb4(b).filter(q => occB[q]); if (!n.length) continue; const c = clamp(0.7 * bf(b, 'continuity') + 0.25 * pv('cont'), 0, 0.9);
    h2[b] = HB[b] * (1 - c) + c * avg(n.map(q => HB[q])); } HB.set(h2); }
  const stepOf = b => MC.storey * MC.level_step * (1 + clamp(bf(b, 'angularity'), 0, 1)) * (0.6 + 0.8 * pv('grain'));
  for (let b = 0; b < NB; b++) if (occB[b]) HB[b] = clamp(Math.round(HB[b] / stepOf(b)) * stepOf(b), MC.min_h, MC.max_h);
  const H0b = HB.slice();
  // ---- 5. cells of the primary mass
  const occ = new Uint8Array(NC), iv = Array.from({length: NC}, () => []), lock = new Uint8Array(NC), lab = new Int16Array(NC).fill(-1), ops = [], FOLD = new Float32Array(NB);
  for (let k = 0; k < NC; k++) if (occB[bayOf(k)] && inStage(k)) { occ[k] = 1; iv[k] = [[0, HB[bayOf(k)]]]; }
  const top = k => iv[k].length ? iv[k].at(-1)[1] : 0, setTop = (k, h) => { if (iv[k].length) iv[k].at(-1)[1] = clamp(h, Math.max(MC.min_h * 0.5, iv[k].at(-1)[0] + MC.min_solid), MC.max_h + MC.storey); };
  const evIdx = (pred) => EV.map((e, i) => [e, i]).filter(([e]) => e.kind === 'interaction' && pred(e)).map(([, i]) => i);
  const addOp = (o) => { const op = {cells: [], events: [], elements: [], meas: {}, ...o}; ops.push(op); return op; };
  const claim = (op, k, force) => { if (lab[k] < 0 || force) lab[k] = ops.indexOf(op); if (!op.cells.includes(k)) op.cells.push(k); if (force && op.rule === 'B18') op.vc = (op.vc || 0) + 1; };
  const carve = (k, a, b) => { if (!iv[k].length || lock[k]) return false; if (b < top(k) && top(k) < b + MC.slab) setTop(k, b + MC.slab); iv[k] = ivNorm(ivSub(iv[k], a, b), MC.min_solid); return true; };
  const tE = i => EV[i].t, samplesOf = e => { const a = idxAt(r, e.t), b = idxAt(r, e.t + (e.dur || 0)), o = []; for (let k = a; k <= b; k++) o.push(k); return o; };
  const boundary = k => occ[k] && nb4(k).some(q => !occ[q]);
  const cellStep = Math.min(cu, cv), dirOf = q => { const a = q.face ?? q.h ?? 0; return [Math.cos(a), Math.sin(a)]; };
  // extension of the mass from point p along dir: the first free cells beyond the facade (depth cells, ± halfW across) — cantilevered
  // at cant_z when the supporting cell is tall enough, otherwise a grounded volume one half-storey lower than its support
  const extendFrom = (p, dir, depth, halfW, op) => { let k0 = -1, last = -1;
    for (let t = 0; t < 3 * Math.max(bu, bv) / cellStep * 2; t++) { const k = cellOf(p[0] + dir[0] * t * cellStep * 0.5, p[1] + dir[1] * t * cellStep * 0.5); if (k < 0) return 0; if (occ[k]) { last = k; continue; } if (last >= 0) { k0 = k; break; } }
    if (k0 < 0 || last < 0 || !inStage(k0)) return 0; const n = [-dir[1], dir[0]], p0 = ctr(k0); let made = 0;
    for (let d = 0; d < depth; d++) for (let w = -halfW; w <= halfW; w++) { const k = cellOf(p0[0] + dir[0] * d * cellStep + n[0] * w * cellStep, p0[1] + dir[1] * d * cellStep + n[1] * w * cellStep); if (k < 0 || occ[k] || !inStage(k)) continue;
      const sup = nb4(k).filter(q => occ[q] && iv[q].length); if (!sup.length) continue; const hs = Math.max(...sup.map(top));
      iv[k] = hs >= MC.cant_z + 2.4 ? [[MC.cant_z, hs]] : [[0, Math.max(MC.min_h, hs - MC.storey * 0.5)]]; occ[k] = 2; claim(op, k); made++; }
    return made; };
  // ---- 6. fragment operations (engaged fragments only; located at the fragment, sized by the field)
  for (const e of engEls) { const cat = catOf(e), sb = SUB(e.type), fpk = sb.footprint, evs = evIdx(q => q.el === e.id), cells = [];
    for (let k = 0; k < NC; k++) if (occ[k] && inE(e, k, 0.3)) cells.push(k);
    const fb = [...new Set(cells.map(bayOf))], b0 = fb[0] ?? (cellOf(e.x, e.y) >= 0 ? bayOf(cellOf(e.x, e.y)) : 0), tag = `${sb.label} ${e.id}`;
    if (cat === 'vertical_circulation') {        // stair → discrete stepped section; ramp → continuous inclined mass (deformation)
      const climb = evs.flatMap(i => samplesOf(EV[i])).filter(k => s[k].z != null); let dir = [Math.cos(e.rot || 0), Math.sin(e.rot || 0)];
      if (climb.length > 2) { const lo = climb.reduce((a, k) => (s[k].z || 0) < (s[a].z || 0) ? k : a, climb[0]), hi = climb.reduce((a, k) => (s[k].z || 0) > (s[a].z || 0) ? k : a, climb[0]);
        const d = [s[hi].x - s[lo].x, s[hi].y - s[lo].y], l = Math.hypot(...d); if (l > 0.3) dir = [d[0] / l, d[1] / l]; }
      const du = dir[0] * ca + dir[1] * sa, dv = -dir[0] * sa + dir[1] * ca, axU = Math.abs(du) >= Math.abs(dv), sg = Math.sign(axU ? du : dv) || 1, ec = toU(e.x, e.y);
      const half = Math.max(e.width || 1, e.length || 1) / 2 + (axU ? bu : bv), bandB = new Set(fb.map(b => axU ? bJ(b) : bI(b))), rise = MC.storey * pv('levels') * clamp(1 + 0.5 * bf(b0, 'elevation'), 0.5, 1.5);
      const strip = []; for (let k = 0; k < NC; k++) { if (!occ[k] || lock[k]) continue; const b = bayOf(k), [u, v] = toU(...ctr(k)); if (!bandB.has(axU ? bJ(b) : bI(b))) continue; if (Math.abs((axU ? u - ec[0] : v - ec[1])) > half) continue; strip.push([k, clamp(sg * (axU ? u - ec[0] : v - ec[1]) / (2 * half) + 0.5, 0, 1)]); }
      const across = strip.map(([k]) => toU(...ctr(k))[axU ? 1 : 0]), lo = Math.min(...across, 0) - (axU ? cv : cu) / 2, hi = Math.max(...across, 0) + (axU ? cv : cu) / 2;
      if (fpk !== 'ramp') { const nS = clamp(Math.round(2 * half / (2 * (axU ? cu : cv))), 2, 4), op = addOp({kind: 'stair', rule: 'B17', label: `stepped section (${tag})`, events: evs, elements: [e.id]});
        strip.forEach(([k, t]) => { setTop(k, top(k) + Math.min(nS - 1, Math.floor(t * nS)) * rise / (nS - 1)); claim(op, k); }); op.meas = {steps: nS, rise_m: +rise.toFixed(2), tread_m: +(2 * half / nS).toFixed(2), direction: axU ? 'long axis' : 'short axis'}; }
      else { const op = addOp({kind: 'ramp', rule: 'B17', label: `continuous inclined mass (${tag})`, events: evs, elements: [e.id], axU, sg, c0: axU ? ec[0] : ec[1], Ls: 2 * half, lo, hi, rise});
        strip.forEach(([k]) => claim(op, k)); op.meas = {rise_m: +rise.toFixed(2), slope: `${Math.round(Math.atan(rise * MC.ramp_gain * H0 / MC.storey / (2 * half)) * 180 / Math.PI)}°`, length_m: +(2 * half).toFixed(1)}; }
    } else if (cat === 'platform_floor') {        // ground profile: podium extension + terrace level differentiation
      const op = addOp({kind: 'podium', rule: 'B17', label: `podium and terrace (${tag})`, events: evs, elements: [e.id]}), hP = clamp(0.9 + 0.6 * bp(b0, 'elevation') + 0.3 * (e.topH || 0), 0.6, 1.6); let np = 0, nt = 0;
      for (let k = 0; k < NC; k++) if (!occ[k] && inStage(k) && distRings(RINGS.get(e.id), ctr(k)) <= Math.max(bu, bv) && nb8(k).some(q => occ[q] === 1)) { occ[k] = 2; iv[k] = [[0, hP]]; claim(op, k); np++; }
      cells.forEach(k => { if (top(k) >= 2 * MC.storey) { setTop(k, top(k) - MC.storey); nt++; } claim(op, k); }); op.meas = {podium_cells: np, podium_h_m: +hP.toFixed(2), terrace_cells: nt};
    } else if (cat === 'structural_sculptural') {  // solid core (+1 storey, never carved); circling it → courtyard ring with a bridge turned by the sound
      const op = addOp({kind: 'core', rule: 'B17', label: `structural core (${tag})`, events: evs, elements: [e.id]}), kc = cellOf(e.x, e.y);
      const core = [...new Set([...cells.filter(k => inE(e, k, 0.05)), ...(kc >= 0 && occ[kc] ? [kc, ...nb4(kc).filter(q => occ[q])] : [])])];
      core.forEach(k => { setTop(k, top(k) + MC.storey * (fpk === 'column' ? 1 : 0.5) * (1 + 0.5 * bp(bayOf(k), 'branching'))); lock[k] = 1; claim(op, k, true); }); op.meas = {core_cells: core.length, core_h_m: +Math.max(0, ...core.map(top)).toFixed(2)};
      const orb = evs.filter(i => ORBIT_IA.has(EV[i].ia));
      if (orb.length && core.length) { const sd = avg(orb.flatMap(i => samplesOf(EV[i])).map(k => s[k].sdeg || 0)), cm = [avg(core.map(k => ctr(k)[0])), avg(core.map(k => ctr(k)[1]))];
        const toM = Math.atan2(my - cm[1], mx - cm[0]) + sd * Math.PI / 180, op2 = addOp({kind: 'courtyard', rule: 'B18', label: `courtyard around the core (${termLabel(EV[orb[0]].ia)} · ${e.id})`, events: orb, elements: [e.id]});
        const ci = core.map(k => [k % ni, Math.floor(k / ni)]); let n = 0;
        for (let k = 0; k < NC; k++) { if (!occ[k] || lock[k]) continue; const i = k % ni, j = Math.floor(k / ni), d = Math.min(...ci.map(([a, b2]) => Math.max(Math.abs(i - a), Math.abs(j - b2)))); if (d < 1 || d > 2) continue;
          const p = ctr(k); if (Math.abs(angDiff(Math.atan2(p[1] - cm[1], p[0] - cm[0]), toM)) < 0.6) continue; if (carve(k, 0, MC.max_h + 2 * MC.storey)) { claim(op2, k, true); n++; } }
        op2.meas = {void_cells: n, bridge_turned_by_sound_deg: +sd.toFixed(1)}; }
    } else if (cat === 'surface_boundary') {       // volumetric boundary: thick raised edge / partition (screen = perforated), locked
      const op = addOp({kind: 'wall', rule: 'B17', label: `volumetric boundary (${tag})`, events: evs, elements: [e.id]}), raise = MC.storey * (0.35 + 0.4 * clamp(pv('enc') + 0.5 * bf(b0, 'enclosure'), 0, 1.2)) * (fpk === 'partition' ? 0.6 : 1);
      const wc = []; for (let k = 0; k < NC; k++) if (inStage(k) && inE(e, k, 0.35) && (occ[k] || nb4(k).some(q => occ[q] === 1))) wc.push(k);
      const hb = Math.max(H0, ...wc.filter(k => occ[k]).map(top)); let no = 0;
      wc.forEach((k, j) => { if (!occ[k]) { occ[k] = 1; iv[k] = [[0, hb]]; } setTop(k, Math.max(top(k), hb) + raise); if (fpk === 'screen' && j % 2 && top(k) >= MC.head + MC.slab) { carve(k, MC.sill, MC.head); no++; } lock[k] = 1; claim(op, k); });
      op.meas = {cells: wc.length, raised_m: +raise.toFixed(2), openings: no};
    } else if (cat === 'curtain_membrane') {       // layered, folded solid: stepped outer layer + deep recesses + roof fold (no thin fabric)
      const op = addOp({kind: 'layered', rule: 'B18', label: `layered folded mass (${tag})`, events: evs, elements: [e.id]}), lay = clamp(0.5 + bp(b0, 'layering') + 0.3 * bp(b0, 'amplitude'), 0.3, 1.5); let n = 0, st = 0;
      fb.forEach(b => { FOLD[b] = Math.max(FOLD[b], lay * (fpk === 'flexible_membrane' ? 1.3 : 1)); bayCells[b].forEach(k => { if (!boundary(k) || lock[k]) return; if (top(k) - MC.storey * 0.5 >= MC.min_h) { setTop(k, top(k) - MC.storey * 0.5); st++; }
        const i0 = k % ni, j0 = Math.floor(k / ni); if ((i0 + j0) % 2 === 0 && top(k) >= MC.head + MC.slab && carve(k, 0, MC.head)) { claim(op, k, true); n++; } else claim(op, k); }); });
      op.meas = {deep_recesses: n, stepped_cells: st, fold_m: +(MC.fold_gain * lay).toFixed(2)};
    } else if (cat === 'suspended_element') {      // upper portion: lowered roof at the overhead clearance + an overhead canopy beyond the facade
      const op = addOp({kind: 'lowered', rule: 'B17', label: `lowered roof and canopy (${tag})`, events: evs, elements: [e.id]}), zc = clamp((e.clearH || 2.4) + 0.5 * bf(b0, 'clearance'), 2.2, 3.4) + MC.slab; let nc = 0;
      const lc = []; fb.forEach(b => bayCells[b].forEach(k => { if (occ[k] && !lock[k] && inE(e, k, Math.max(bu, bv) * 0.6)) lc.push(k); }));
      lc.forEach(k => { setTop(k, Math.min(top(k), Math.max(zc, MC.min_h))); claim(op, k); });
      for (let k = 0; k < NC; k++) if (!occ[k] && inStage(k) && nb4(k).some(q => lc.includes(q) && iv[q].length && Math.abs(top(q) - Math.max(zc, MC.min_h)) < 0.05)) { const h1 = Math.max(zc, MC.min_h); iv[k] = [[h1 - MC.slab, h1]]; occ[k] = 2; claim(op, k); nc++; }
      op.meas = {roof_h_m: +Math.max(zc, MC.min_h).toFixed(2), canopy_cells: nc};
    } else if (cat === 'furniture') {              // habitable recess at seat height + roof terrace above the occupied bay
      const op = addOp({kind: 'recess', rule: 'B18', label: `habitable recess and terrace (${tag})`, events: evs, elements: [e.id]}); let n = 0, nt = 0;
      cells.filter(boundary).slice(0, 4).forEach(k => { if (carve(k, sb.seat_h || 0.45, MC.head)) { claim(op, k, true); n++; } });
      cells.filter(k => !lock[k] && top(k) >= 2 * MC.storey).forEach(k => { setTop(k, top(k) - MC.storey * 0.5 * (1 + clamp(bf(b0, 'depth'), 0, 1))); claim(op, k); nt++; });
      if (!n) { const k1 = cells.find(k => !boundary(k) && nb4(k).some(boundary)); if (k1 != null && carve(k1, sb.seat_h || 0.45, MC.head)) { claim(op, k1, true); n++; } }
      op.meas = {recess_cells: n, terrace_cells: nt};
    }
  }
  // ---- 7. performed movements: passages (crossing), entrances (start / goal), atria and loggias (holds), courtyards (circling a non-core), extensions (reach / extend / move away)
  const pass = {}; EV.forEach((e, i) => { if (e.kind === 'interaction' && PASSAGE_IA.has(e.ia)) (pass[e.el] = pass[e.el] || []).push(i); });
  for (const [el, items] of Object.entries(pass)) { const sm = items.flatMap(i => samplesOf(EV[i])), ks = [...new Set(sm.map(k => sCell[k]).filter(k => k >= 0 && occ[k]))]; if (!ks.length) continue;
    const a = s[sm[0]], b = s[sm.at(-1)], d0 = [b.x - a.x, b.y - a.y], l0 = Math.hypot(...d0) || 1, dir = l0 > 0.3 ? [d0[0] / l0, d0[1] / l0] : dirOf(a);
    const ext = (p, sg) => { for (let t = 1; t <= 40; t++) { const k = cellOf(p[0] + sg * dir[0] * t * cellStep * 0.5, p[1] + sg * dir[1] * t * cellStep * 0.5); if (k < 0 || !occ[k]) break; if (!ks.includes(k)) ks.push(k); } };
    ext([a.x, a.y], -1); ext([b.x, b.y], 1);
    if (pv('open') > 0.95) [...ks].forEach(k => nb4(k).forEach(q => { if (occ[q] && !ks.includes(q) && Math.abs((ctr(q)[0] - ctr(k)[0]) * dir[0] + (ctr(q)[1] - ctr(k)[1]) * dir[1]) < 0.1) ks.push(q); }));
    const under = items.some(i => UNDER_IA.has(EV[i].ia)), k0 = ks[0], clr = clamp(MC.clearance * (1 + 0.2 * fv(k0, 'clearance') + 0.1 * fv(k0, 'ceiling')) - (under ? 0.3 : 0), 2.2, 3.4);
    const op = addOp({kind: 'passage', rule: 'B18', label: `${under ? 'covered passage (overhead clearance)' : 'through-passage'} (${[...new Set(items.map(i => termLabel(EV[i].ia)))].join(', ')} · ${el})`, events: items, elements: [el]}); let n = 0;
    ks.forEach(k => { if (under && !lock[k]) setTop(k, Math.min(top(k), Math.max(clr + MC.slab + MC.storey, MC.min_h))); if (top(k) < clr + MC.slab) setTop(k, clr + MC.slab); if (carve(k, 0, clr)) { claim(op, k, true); n++; } });
    op.meas = {cells: n, clearance_m: +clr.toFixed(2), roof_lowered: under ? 'yes' : 'no'}; }
  const entrance = (si, name) => { let k = sCell[si]; const op = addOp({kind: 'entrance', rule: 'B18', label: `entrance (${name})`, events: [], elements: []}), path = [];
    if (k < 0 || !occ[k]) { const order = si === 0 ? s.map((_, i) => i) : s.map((_, i) => s.length - 1 - i), f = order.find(i => sCell[i] >= 0 && occ[sCell[i]]); if (f == null) return; k = sCell[f]; }
    const prev = new Map([[k, -1]]), q = [k]; let hit = -1; while (q.length && hit < 0) { const a = q.shift(); if (boundary(a) && !lock[a]) { hit = a; break; } for (const b of nb4(a)) if (occ[b] && !prev.has(b)) { prev.set(b, a); q.push(b); } }
    for (let x = hit; x >= 0 && path.length < 3; x = prev.get(x)) path.push(x);
    let n = 0; path.forEach(k2 => { if (top(k2) < MC.clearance + MC.slab) setTop(k2, MC.clearance + MC.slab); if (carve(k2, 0, MC.clearance)) { claim(op, k2, true); n++; } }); op.t0 = s[si].t; op.meas = {cells: n, clearance_m: MC.clearance}; };
  entrance(0, 'start'); entrance(s.length - 1, 'goal');
  const minHold = 1.5 * (1.6 - pv('pockets')), holds = {};
  EV.forEach((e, i) => { if (e.kind !== 'interaction' || !e.dur) return; const hs = samplesOf(e).filter(k => (s[k].v || 0) < 0.05); if (hs.length * r.dt < minHold) return; (holds[e.el] = holds[e.el] || []).push({i, hs}); });
  for (const [el, hl] of Object.entries(holds)) { const hs = hl.flatMap(h => h.hs), cx = avg(hs.map(k => s[k].x)), cy = avg(hs.map(k => s[k].y)), k0 = cellOf(cx, cy); if (k0 < 0 || !occ[k0] || lock[k0]) continue;
    const hold = hs.length * r.dt, recess = hl.some(h => RECESS_IA.has(EV[h.i].ia)) || boundary(k0) || nb4(k0).some(boundary), ex = MC.storey * 0.5 * Math.min(2, 1 + Math.floor(hold / 6)) * (1 + 0.5 * fp(k0, 'expansion'));
    const op = addOp({kind: recess ? 'loggia' : 'atrium', rule: 'B18', label: recess ? `loggia (inhabitable recess · ${termLabel(EV[hl[0].i].ia)} · ${el})` : `atrium (pause · ${el})`, events: hl.map(h => h.i), elements: [el]});
    const ks = [k0]; if (!recess) nb4(k0).forEach(q => { if (occ[q] && !boundary(q) && !lock[q] && (hold > 6 * pv('pause') || fv(k0, 'depth') > 0.2)) ks.push(q); });
    nb8(k0).filter(q => occ[q] && !ks.includes(q) && !lock[q]).forEach(q => { setTop(q, top(q) + ex); claim(op, q); });   // local volumetric expansion around the held body (stationary = stronger)
    let n = 0; ks.forEach(k => { const ok = recess ? (setTop(k, Math.max(top(k), MC.clearance + 0.2 + MC.slab)), carve(k, 0, MC.clearance + 0.2)) : carve(k, 0, MC.max_h + 2 * MC.storey); if (ok) { claim(op, k, true); n++; } });
    op.meas = {hold_s: +hold.toFixed(1), void_cells: n, expansion_m: +ex.toFixed(2)}; }
  EV.forEach((e, i) => { if (e.kind !== 'interaction' || !ORBIT_IA.has(e.ia)) return; const el = S.elements.find(x => x.id === e.el); if (!el || catOf(el) === 'structural_sculptural') return;   // circling a non-structural fragment → courtyard where it stood
    const op = addOp({kind: 'courtyard', rule: 'B18', label: `courtyard (${termLabel(e.ia)} · ${el.id})`, events: [i], elements: [el.id]}); let n = 0;
    for (let k = 0; k < NC; k++) if (occ[k] && !lock[k] && inE(el, k, 0.1) && !boundary(k)) { if (carve(k, 0, MC.max_h + 2 * MC.storey)) { claim(op, k, true); n++; } } op.meas = {void_cells: n}; });
  EV.forEach((e, i) => { if (e.kind !== 'interaction' || !REACH_IA.has(e.ia)) return; const q = s[idxAt(r, e.t + (e.dur || 0) / 2)], op = addOp({kind: 'extension', rule: 'B17', label: `directional extension (${termLabel(e.ia)} · ${e.el})`, events: [i], elements: [e.el]});
    op.meas = {cells: extendFrom([q.x, q.y], dirOf(q), 2, 1, op), direction_deg: Math.round(((q.face ?? q.h ?? 0) * 180 / Math.PI + 360) % 360)}; });
  // ---- 8–9. colour / quality / sound acting through the bay field: setbacks (compression, blue), chamfers (angularity, red), projections
  //      (expansion / width, yellow), extensions turned by the sound-caused facing (direction and magnitude from sample.sdeg)
  const sndMin = CH.arch?.sound?.min_deg ?? 4, sndFull = CH.arch?.sound?.full_deg ?? 90;
  const SND = Array.from({length: NB}, (_, b) => { let sx = 0, sy = 0, sm = 0, sn = 0; BS[b].forEach(i => { const q = s[i], d = Math.abs(q.sdeg || 0); if (!q.snd || d <= sndMin) return; const m = clamp((d - sndMin) / (sndFull - sndMin), 0, 1), a = q.face ?? q.h ?? 0; sx += m * Math.cos(a); sy += m * Math.sin(a); sm += m; sn++; });
    const l = Math.hypot(sx, sy); return sn && l > 1e-6 && pv('sonic') > 0 ? {dir: [sx / l, sy / l], mag: (sm / sn) * clamp(BF[b].I.sound || 0, 0, 1), deg: +(avg(BS[b].filter(i => s[i].snd).map(i => s[i].sdeg || 0))).toFixed(1), n: sn} : null; });
  { const op = addOp({kind: 'setback', rule: 'B17', label: 'upper setback (compression)', events: [], elements: []}); let n = 0;
    for (let k = 0; k < NC; k++) { if (occ[k] !== 1 || lock[k] || !boundary(k)) continue; const c = bp(bayOf(k), 'compression'); if (c < 0.3) continue; const t0 = top(k), t1 = Math.max(MC.min_h, t0 - MC.storey * 0.5 * (1 + c)); if (t1 < t0 - 0.2) { setTop(k, t1); claim(op, k); n++; } }
    op.meas = {cells: n}; }
  { const op = addOp({kind: 'chamfer', rule: 'B17', label: 'chamfered corners (angularity)', events: [], elements: []}); let n = 0;
    for (let k = 0; k < NC; k++) { if (occ[k] !== 1 || lock[k]) continue; const a = bp(bayOf(k), 'angularity'); if (a < 0.3) continue; const i = k % ni, j = Math.floor(k / ni), fr = q => q < 0 || !occ[q];
      const ex = (i > 0 ? fr(k - 1) : true) || (i < ni - 1 ? fr(k + 1) : true), ey = (j > 0 ? fr(k - ni) : true) || (j < nj - 1 ? fr(k + ni) : true); if (!(ex && ey)) continue;
      const st = stepOf(bayOf(k)); setTop(k, Math.max(MC.min_h, top(k) - st)); claim(op, k); n++; nb4(k).filter(q => occ[q] === 1 && !lock[q] && boundary(q)).forEach(q => { setTop(q, Math.max(MC.min_h, top(q) - st / 2)); claim(op, q); }); }
    op.meas = {corners: n}; }
  { const op = addOp({kind: 'cantilever', rule: 'B17', label: 'projecting volume (expansion / width)', events: [], elements: []}); let n = 0; const cand = [];
    for (let k = 0; k < NC; k++) { if (occ[k] || !inStage(k)) continue; const sup = nb4(k).filter(q => occ[q] === 1 && iv[q].length && iv[q][0][0] === 0), b = sup.length ? bayOf(sup[0]) : -1; if (b < 0) continue;
      if ((bf(b, 'expansion') + 0.6 * bf(b, 'width')) * pv('expand') > 0.45 && Math.min(...sup.map(top)) >= MC.cant_z + 2.4) cand.push([k, Math.min(...sup.map(top))]); }
    cand.forEach(([k, h]) => { iv[k] = [[MC.cant_z, h]]; occ[k] = 2; claim(op, k); n++; }); op.meas = {cells: n, underside_m: MC.cant_z}; }
  { const op = addOp({kind: 'sound_ext', rule: 'B17', label: 'extension turned by the sound-caused orientation', events: [], elements: []}); let n = 0;
    SND.forEach((d, b) => { if (!d || !occB[b] || d.mag < 0.3) return; n += extendFrom(bayCtr(b), d.dir, d.mag > 0.6 ? 2 : 1, 1, op); }); op.meas = {cells: n}; }
  // openings (porosity of the field): deep facade openings, rhythm from density / spacing, two storeys where tall enough
  { const op = addOp({kind: 'openings', rule: 'B18', label: 'facade openings (porosity)', events: [], elements: []}); let n = 0;
    for (let k = 0; k < NC; k++) { if (!boundary(k) || lock[k] || lab[k] >= 0 || iv[k].length !== 1 || iv[k][0][0] > 0) continue; const po = clamp(pv('poro') + 0.35 * fv(k, 'porosity') + 0.25 * fv(k, 'opening'), 0, 1); if (po <= 0.4) continue;
      const per = clamp(Math.round((pv('spacing') / pv('density')) * (1.6 - 0.4 * fv(k, 'density') + 0.3 * fv(k, 'spacing'))), 2, 4), i0 = k % ni, j0 = Math.floor(k / ni); if ((i0 + j0) % per) continue;
      const H1 = top(k); if (H1 < MC.head + MC.slab) continue; carve(k, MC.sill, MC.head); if (H1 >= MC.storey + MC.head + MC.slab) carve(k, MC.storey + MC.sill, MC.storey + MC.head); lab[k] = ops.indexOf(op); op.cells.push(k); op.vc = (op.vc || 0) + 1; n++; }
    op.meas = {openings: n}; }
  // ---- 12. integrity: thin layers removed, every solid connected to the ground within max_span_cells, no diagonal-only contact per height band
  for (let k = 0; k < NC; k++) iv[k] = ivNorm(iv[k], MC.min_solid);
  let refilled = 0;
  for (let pass2 = 0; pass2 < 3; pass2++) { const id = [], gd = []; iv.forEach((L, k) => L.forEach((q, m) => { id.push([k, m]); gd.push(q[0] === 0 ? 0 : 1e9); }));
    const at = new Map(id.map(([k, m], x) => [k + ':' + m, x])), q = id.map((_, x) => x).filter(x => gd[x] === 0);
    while (q.length) { const x = q.shift(), [k, m] = id[x], A = iv[k][m]; for (const nk of nb4(k)) iv[nk].forEach((B2, m2) => { const y = at.get(nk + ':' + m2); if (Math.min(A[1], B2[1]) - Math.max(A[0], B2[0]) >= 0.3 && gd[y] > gd[x] + 1) { gd[y] = gd[x] + 1; q.push(y); } }); }
    let ch = 0; id.forEach(([k, m], x) => { if (gd[x] <= MC.max_span_cells) return; iv[k][m][0] = 0; ch++; });
    for (let k = 0; k < NC; k++) iv[k] = ivNorm(iv[k], MC.min_solid); refilled += ch; if (!ch) break; }
  let diag = 0;
  const fixDiag = () => { let ch = 0; for (let j = 0; j < nj - 1; j++) for (let i = 0; i < ni - 1; i++) { const Q = [K(i, j), K(i + 1, j), K(i + 1, j + 1), K(i, j + 1)];
    const zs = [...new Set(Q.flatMap(k => iv[k].flatMap(q => q)))].sort((a, b) => a - b);
    for (let z = 0; z < zs.length - 1; z++) { const zm = (zs[z] + zs[z + 1]) / 2, f = Q.map(k => ivAt(iv[k], zm));
      if ((f[0] && f[2] && !f[1] && !f[3]) || (f[1] && f[3] && !f[0] && !f[2])) { const fill = f[0] ? (inStage(Q[1]) ? Q[1] : Q[3]) : (inStage(Q[0]) ? Q[0] : Q[2]); iv[fill] = ivNorm([...iv[fill], [zs[z], zs[z + 1]]], 1e-6); if (!occ[fill]) occ[fill] = 2; ch = 1; diag++; } } }  return ch; };
  // edge-only contact in section (A solid below z, B solid above z, nothing else across that edge) → A grows up to B's next level
  const fixSection = () => { let ch = 0; for (let k = 0; k < NC; k++) for (const n2 of [k % ni < ni - 1 ? k + 1 : -1, k < NC - ni ? k + ni : -1]) { if (n2 < 0 || !iv[k].length || !iv[n2].length) continue;
    const zs = [...new Set([...iv[k], ...iv[n2]].flat())].sort((a, b) => a - b);
    for (let z = 1; z < zs.length - 1; z++) { const lo = (zs[z - 1] + zs[z]) / 2, hi = (zs[z] + zs[z + 1]) / 2, a1 = ivAt(iv[k], lo), a2 = ivAt(iv[k], hi), b1 = ivAt(iv[n2], lo), b2 = ivAt(iv[n2], hi);
      if (a1 && !a2 && b2 && !b1) { iv[k] = ivNorm([...iv[k], [zs[z], zs[z + 1]]], 1e-6); ch = 1; diag++; break; }
      if (b1 && !b2 && a2 && !a1) { iv[n2] = ivNorm([...iv[n2], [zs[z], zs[z + 1]]], 1e-6); ch = 1; diag++; break; } } }  return ch; };
  // one connected solid: parts that touch the main body only through nothing (after carving) are dropped and counted
  let dropped = 0; { const id = new Int32Array(NC).fill(-1), L = []; for (let k = 0; k < NC; k++) if (iv[k].length && id[k] < 0) { const q = [k], m = []; id[k] = L.length;
      while (q.length) { const a = q.pop(); m.push(a); for (const b of nb4(a)) if (iv[b].length && id[b] < 0 && iv[a].some(A => iv[b].some(B2 => Math.min(A[1], B2[1]) - Math.max(A[0], B2[0]) >= 0.3))) { id[b] = L.length; q.push(b); } } L.push(m); }
    L.sort((a, b) => b.length - a.length).slice(1).forEach(m => { dropped += m.length; m.forEach(k => { iv[k] = []; }); }); }
  for (let k = 0; k < NC; k++) iv[k] = ivNorm(iv[k], MC.min_solid);   // thin solids / voids removed BEFORE the contact repair (which must have the last word)
  for (let g = 0; g < 12; g++) { const c1 = fixDiag(), c2 = fixSection(); if (!c1 && !c2) break; }
  // ---- closed mesh: tops, bottoms, and walls where exactly one side is solid; every corner column split at all breakpoints (no T-junctions)
  const bp2 = new Map(), ck = (ci, cj) => cj * (ni + 1) + ci, cellCorners = k => { const i = k % ni, j = Math.floor(k / ni); return [ck(i, j), ck(i + 1, j), ck(i + 1, j + 1), ck(i, j + 1)]; };
  iv.forEach((L, k) => { if (!L.length) return; cellCorners(k).forEach(q => { const z = bp2.get(q) || new Set(); L.forEach(([a, b]) => { z.add(Math.round(a * 100) / 100); z.add(Math.round(b * 100) / 100); }); bp2.set(q, z); }); });
  const bpl = new Map([...bp2].map(([q, z]) => [q, [...z].sort((a, b) => a - b)]));
  const V0 = [], vid = new Map(), cornerXY = q => toX(u0 + (q % (ni + 1)) * cu, v0 + Math.floor(q / (ni + 1)) * cv), vCorner = [];
  const vx = (q, z) => { const key = q * 100000 + Math.round(z * 100); let id = vid.get(key); if (id == null) { const p = cornerXY(q); id = V0.length; V0.push([p[0], p[1], Math.round(z * 100) / 100]); vCorner.push(q); vid.set(key, id); } return id; };
  const T = [], TC = [], PF = [], PC = [];      // triangles + their cell; render polygons + their cell
  iv.forEach((L, k) => { if (!L.length) return; const [c00, c10, c11, c01] = cellCorners(k), nbs = [[c00, c10, k - ni, k >= ni], [c10, c11, k + 1, k % ni < ni - 1], [c11, c01, k + ni, k < NC - ni], [c01, c00, k - 1, k % ni > 0]];
    L.forEach(([a, b]) => {
      const t = [c00, c10, c11, c01].map(q => vx(q, b)), bo = [c00, c01, c11, c10].map(q => vx(q, a));
      T.push([t[0], t[1], t[2]], [t[0], t[2], t[3]], [bo[0], bo[1], bo[2]], [bo[0], bo[2], bo[3]]); TC.push(k, k, k, k); PF.push(t, bo); PC.push(k, k);
      for (const [A, B2, nk, ok] of nbs) { const NL = ok ? iv[nk] : []; for (const [sa, sb] of [[a, b]].flatMap(q => NL.reduce((acc, [p, r2]) => acc.flatMap(x => ivSub([x], p, r2)), [q]))) {
        if (sb - sa < 5e-3) continue; const lad = Q => [sa, ...bpl.get(Q).filter(z => z > sa + 5e-3 && z < sb - 5e-3), sb], LA = lad(A), LB = lad(B2);
        let ia = 0, ib = 0; const va = LA.map(z => vx(A, z)), vb = LB.map(z => vx(B2, z));
        while (ia < LA.length - 1 || ib < LB.length - 1) { const na = ia < LA.length - 1 ? LA[ia + 1] : Infinity, nbz = ib < LB.length - 1 ? LB[ib + 1] : Infinity;
          if (Math.abs(na - nbz) < 1e-6) { T.push([va[ia], vb[ib], vb[ib + 1]], [va[ia], vb[ib + 1], va[ia + 1]]); TC.push(k, k); ia++; ib++; }
          else if (nbz < na) { T.push([va[ia], vb[ib], vb[ib + 1]]); TC.push(k); ib++; } else { T.push([va[ia], vb[ib], va[ia + 1]]); TC.push(k); ia++; } }
        PF.push([...vb, ...va.slice().reverse()]); PC.push(k); } } }); });
  // ---- continuous deformation per bay (rotation, shear, taper from the bay field; fold from layered fragments; ramp slopes)
  const solidB = new Uint8Array(NB); iv.forEach((L, k) => { if (L.length) solidB[bayOf(k)] = 1; });
  const DEF = Array.from({length: NB}, (_, b) => { if (!solidB[b]) return null;
    let hx = 0, hy = 0; BS[b].forEach(i => { hx += Math.cos(s[i].h || 0); hy += Math.sin(s[i].h || 0); }); const hl = Math.hypot(hx, hy), c = bayCtr(b);
    const out = [c[0] - mx, c[1] - my], ol = Math.hypot(...out) || 1, hd = hl > 1e-6 ? [hx / hl, hy / hl] : [out[0] / ol, out[1] / ol];
    const inc = clamp(bf(b, 'inclination'), -1, 1), sd = SND[b], wS = sd ? clamp(2 * sd.mag, 0, 1) : 0;   // the sound-caused facing gives the direction where sound acted; the field gives the magnitude
    let dx = hd[0] * Math.sign(inc) * (1 - wS) + (sd ? sd.dir[0] * wS : 0), dy = hd[1] * Math.sign(inc) * (1 - wS) + (sd ? sd.dir[1] * wS : 0); const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
    const shm = MC.shear_gain * (pv('gesture') / 0.7) * Math.abs(inc);
    return {c, th: MC.twist_gain * (pv('gesture') / 0.7) * clamp(bf(b, 'twist') + 0.5 * bf(b, 'rotation'), -1, 1), sh: [dx * shm, dy * shm], tp: MC.taper_gain * (bp(b, 'compression') - 0.6 * bp(b, 'expansion')),
      fold: MC.fold_gain * (FOLD[b] + 0.35 * bp(b, 'layering')), axU: bu >= bv}; });
  const cornerGrid = lam => { const G = []; for (let J = 0; J <= NBV; J++) for (let I = 0; I <= NBU; I++) { const p = toX(u0 + I * bu, v0 + J * bv);
    const adj = [[I - 1, J - 1], [I, J - 1], [I - 1, J], [I, J]].filter(([a, b2]) => a >= 0 && b2 >= 0 && a < NBU && b2 < NBV).map(([a, b2]) => DEF[b2 * NBU + a]).filter(Boolean); let dx = 0, dy = 0;
    adj.forEach(d => { const rx = p[0] - d.c[0], ry = p[1] - d.c[1], th = lam * d.th, ct = Math.cos(th), st = Math.sin(th); dx += rx * ct - ry * st - rx - lam * d.tp * rx + lam * d.sh[0]; dy += rx * st + ry * ct - ry - lam * d.tp * ry + lam * d.sh[1]; });
    G.push(adj.length ? [dx / adj.length, dy / adj.length] : [0, 0]); } return G; };
  const bil = (G, fi, fj) => { const I0 = clamp(Math.floor(fi), 0, NBU - 1), J0 = clamp(Math.floor(fj), 0, NBV - 1), a = clamp(fi - I0, 0, 1), b = clamp(fj - J0, 0, 1), g = (I, J) => G[J * (NBU + 1) + I];
    return [0, 1].map(t => (1 - a) * (1 - b) * g(I0, J0)[t] + a * (1 - b) * g(I0 + 1, J0)[t] + (1 - a) * b * g(I0, J0 + 1)[t] + a * b * g(I0 + 1, J0 + 1)[t]); };
  const ramps = ops.filter(o => o.kind === 'ramp');
  const rampAt = (u, v) => ramps.reduce((a, o) => { const al = o.axU ? u : v, ac = o.axU ? v : u, t = clamp(o.sg * (al - o.c0) / o.Ls + 0.5, 0, 1), fall = clamp(1 - Math.max(0, o.lo - ac, ac - o.hi) / Math.max(bu, bv), 0, 1);
    return a + MC.ramp_gain * (o.rise / MC.storey) * t * fall; }, 0);
  const foldAt = (ci, cj) => { const bs = []; for (const I of (ci % sub ? [Math.floor(ci / sub)] : [ci / sub - 1, ci / sub])) for (const J of (cj % sub ? [Math.floor(cj / sub)] : [cj / sub - 1, cj / sub])) if (I >= 0 && J >= 0 && I < NBU && J < NBV) bs.push([I, J]);
    return avg(bs.map(([I, J]) => { const d = DEF[J * NBU + I]; if (!d || !d.fold) return 0; const t = d.axU ? (ci - I * sub) / sub : (cj - J * sub) / sub; return d.fold * (1 - Math.abs(2 * t - 1)); })); };
  const VF = V0.map((p, i) => { const q = vCorner[i], ci = q % (ni + 1), cj = Math.floor(q / (ni + 1)), [u, v] = toU(p[0], p[1]); return {ci, cj, rm: rampAt(u, v), fo: foldAt(ci, cj)}; });
  const deform = lam => { const G = cornerGrid(lam); return V0.map(([x, y, z], i) => { if (z <= 1e-9) return [x, y, 0]; const f = VF[i], z1 = z * (1 + lam * f.rm) + lam * f.fo * clamp(z / H0, 0, 1), h = Math.min(2, z1 / H0), d = bil(G, f.ci / sub, f.cj / sub);
    return [x + d[0] * h, y + d[1] * h, z1]; }); };
  const sub3m = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dt3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const nrmOf = (V, t) => crs(sub3m(V[t[1]], V[t[0]]), sub3m(V[t[2]], V[t[0]]));
  function selfX(V) {                                // segment–triangle test of every edge against non-adjacent triangles (spatial hash 1 m)
    const G = new Map(), box = t => { const P = t.map(i => V[i]); return [0, 1, 2].map(a => [Math.min(...P.map(p => p[a])), Math.max(...P.map(p => p[a]))]); };
    T.forEach((t, ti) => { const b = box(t); for (let x = Math.floor(b[0][0]); x <= Math.floor(b[0][1]); x++) for (let y = Math.floor(b[1][0]); y <= Math.floor(b[1][1]); y++) for (let z = Math.floor(b[2][0]); z <= Math.floor(b[2][1]); z++) { const g = x + ',' + y + ',' + z; (G.get(g) || G.set(g, []).get(g)).push(ti); } });
    const E = new Map(); T.forEach(t => [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]].forEach(([a, b]) => E.set(Math.min(a, b) * 1e6 + Math.max(a, b), [a, b])));
    let n = 0; for (const [a, b] of E.values()) { const P = V[a], Q = V[b], d = sub3m(Q, P), seen = new Set();
      for (let x = Math.floor(Math.min(P[0], Q[0])); x <= Math.floor(Math.max(P[0], Q[0])); x++) for (let y = Math.floor(Math.min(P[1], Q[1])); y <= Math.floor(Math.max(P[1], Q[1])); y++) for (let z = Math.floor(Math.min(P[2], Q[2])); z <= Math.floor(Math.max(P[2], Q[2])); z++)
        for (const ti of G.get(x + ',' + y + ',' + z) || []) { if (seen.has(ti)) continue; seen.add(ti); const t = T[ti]; if (t.includes(a) || t.includes(b)) continue;
          const e1 = sub3m(V[t[1]], V[t[0]]), e2 = sub3m(V[t[2]], V[t[0]]), pv2 = crs(d, e2), det = dt3(e1, pv2); if (Math.abs(det) < 1e-12) continue; const iD = 1 / det, tv = sub3m(P, V[t[0]]), u = dt3(tv, pv2) * iD; if (u <= 1e-6 || u >= 1 - 1e-6) continue;
          const qv = crs(tv, e1), v = dt3(d, qv) * iD; if (v <= 1e-6 || u + v >= 1 - 1e-6) continue; const tt = dt3(e2, qv) * iD; if (tt > 1e-6 && tt < 1 - 1e-6) { n++; if (n > 50) return n; } } }
    return n; }
  const N0 = T.map(t => nrmOf(V0, t)); let lam = 1, V1 = V0, inv = 0, sx = 0, tries = 0;
  for (; tries < 8; tries++) { V1 = deform(lam); inv = T.reduce((a, t, i) => a + (dt3(N0[i], nrmOf(V1, t)) <= 0 ? 1 : 0), 0); sx = inv ? -1 : selfX(V1); if (!inv && !sx) break; lam *= 0.65; }
  if (inv || sx) { lam = 0; V1 = V0; inv = 0; sx = selfX(V0); }
  // ---- 13. validation of the final solid
  const EM = new Map(); T.forEach(t => [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]].forEach(([a, b]) => { const key = Math.min(a, b) * 1e6 + Math.max(a, b), e = EM.get(key) || [0, 0]; e[0]++; e[1] += a < b ? 1 : -1; EM.set(key, e); }));
  let open = 0, nonman = 0, misor = 0; const nmAt = []; for (const [key2, [n, d]] of EM) { if (n === 1) { open++; if (nmAt.length < 4) { const a = Math.floor(key2 / 1e6), b = key2 % 1e6; nmAt.push(['open', ...[V0[a], V0[b]].map(p => p.map(v => +v.toFixed(3)))]); } } else if (n > 2) { nonman++; if (nmAt.length < 4) { const a = Math.floor(key2 / 1e6), b = key2 % 1e6; nmAt.push([V0[a], V0[b]].map(p => p.map(v => +v.toFixed(2)))); } } else if (d !== 0) misor++; }
  const degen = T.filter(t => Math.hypot(...nrmOf(V1, t)) < 1e-8).length, used = new Set(T.flat()), volume = T.reduce((a, t) => a + dt3(V1[t[0]], crs(V1[t[1]], V1[t[2]])) / 6, 0);
  const minThk = Math.min(...iv.flatMap(L => L.map(q => q[1] - q[0])), Infinity);
  const valid = {closed: open === 0, open_edges: open, non_manifold_edges: nonman, non_manifold_at: nmAt, inconsistent_normals: misor, degenerate_faces: degen, unreferenced_vertices: V1.length - used.size, inverted_faces: inv, self_intersections: sx,
    outward_normals: volume > 0, min_solid_m: MC.min_solid, thinnest_solid_m: +minThk.toFixed(2), deformation_scale: +lam.toFixed(3), deformation_tries: tries, unsupported_refilled: refilled, diagonal_contacts_filled: diag, joins, dropped_cells: dropped};
  // feature edges of the render polygons (dihedral > 15° or a boundary): the architectural edges drawn in the viewport
  const nP = PF.map(P => { let nx = 0, ny = 0, nz = 0; for (let i = 0; i < P.length; i++) { const a = V1[P[i]], b = V1[P[(i + 1) % P.length]]; nx += (a[1] - b[1]) * (a[2] + b[2]); ny += (a[2] - b[2]) * (a[0] + b[0]); nz += (a[0] - b[0]) * (a[1] + b[1]); } const l = Math.hypot(nx, ny, nz) || 1; return [nx / l, ny / l, nz / l]; });
  const EP = new Map(); PF.forEach((P, fi) => P.forEach((a, i) => { const b = P[(i + 1) % P.length]; if (a === b) return; const key = Math.min(a, b) * 1e6 + Math.max(a, b); (EP.get(key) || EP.set(key, []).get(key)).push(fi); }));
  const FE = PF.map((P, fi) => P.map((a, i) => { const b = P[(i + 1) % P.length], L = EP.get(Math.min(a, b) * 1e6 + Math.max(a, b)) || []; if (L.length !== 2) return 1; const o = L[0] === fi ? L[1] : L[0]; return dt3(nP[fi], nP[o]) < 0.966 ? 1 : 0; }));
  // ---- regions = bays (controllable volumetric regions of the ONE solid): their field, operations and deformation are recorded
  const regOf = new Map(), regs = [];
  for (let k = 0; k < NC; k++) { if (!iv[k].length) continue; const b = bayOf(k); if (!regOf.has(b)) { regOf.set(b, regs.length); regs.push({key: 'bay ' + bayName(b), bay: b, cells: []}); } regs[regOf.get(b)].cells.push(k); }
  const regIdx = new Int32Array(NC).fill(-1); regs.forEach((g, gi) => g.cells.forEach(k => { regIdx[k] = gi; }));
  const colOfBay = b => { if (!(pv('colourk') > 0) || (BF[b].I.colour || 0) <= 0.15) return null; const by = {}; BS[b].forEach(i => { for (const [c, w] of Object.entries(IF?.colShare?.[i] || {})) by[c] = (by[c] || 0) + w; }); return Object.entries(by).sort((a, c) => c[1] - a[1])[0]?.[0] || null; };
  regs.forEach(g => { const b = g.bay, d = DEF[b]; g.name = bayName(b); g.primary = !!occB[b]; g.base_h = +H0b[b].toFixed(2); g.colour = colOfBay(b); g.sound = SND[b] && (BF[b].I.sound || 0) > 0.15 ? SND[b] : null;
    g.ops = ops.filter(o => o.cells.some(k => bayOf(k) === b)); g.field = BF[b];
    g.def = d ? {rotation_deg: +(lam * d.th * 180 / Math.PI).toFixed(1), shear_m: +(lam * Math.hypot(...d.sh)).toFixed(2), shear_dir_deg: Math.round((Math.atan2(d.sh[1], d.sh[0]) * 180 / Math.PI + 360) % 360), taper: +(lam * d.tp).toFixed(3), fold_m: +(lam * d.fold).toFixed(2)} : null; });
  const tops = iv.filter(L => L.length).map(L => L.at(-1)[1]);
  return {regs, regIdx, ops, iv, NC, ctr, sCell, V: V1, T, TC, PF, PC, FE, valid, lab, occ, c: Math.sqrt(cu * cv), cellArea: cu * cv, bayOf, bayName,
    stats: {method: 'bay-grid solid massing (2026-12-07)', bays: `${nbu} × ${nbv}`, bay_m: [+bu.toFixed(2), +bv.toFixed(2)], primary_bays: occB.reduce((a, x) => a + x, 0), occupancy_threshold: +tau.toFixed(2), bay_scores: Object.fromEntries(score.map((x, b) => [b, x]).filter(([b]) => isCore(b)).map(([b, x]) => [bayName(b), +x.toFixed(2)])), regions: regs.length, base_h: +H0.toFixed(2), storeys: nSt,
      cells: tops.length, footprint_m2: +(iv.filter(L => L.length && L[0][0] === 0).length * cu * cv).toFixed(1), volume_m3: +volume.toFixed(1),
      max_h: +Math.max(...V1.map(p => p[2])).toFixed(2), height_var: +Math.sqrt(avg(tops.map(x => (x - avg(tops)) ** 2))).toFixed(2),
      roof_levels: new Set(tops.map(x => x.toFixed(1))).size, triangles: T.length, vertices: V1.length, grid_angle_deg: +(ang * 180 / Math.PI).toFixed(1),
      voids: Object.fromEntries(['passage', 'entrance', 'atrium', 'loggia', 'courtyard', 'recess', 'layered', 'openings'].map(kd => [kd, ops.filter(o => o.kind === kd).reduce((a, o) => a + (o.vc || 0), 0)])),
      void_ratio: +(() => { let sol = 0, env = 0; iv.forEach(L => { if (!L.length) return; env += L.at(-1)[1]; sol += L.reduce((a, q) => a + q[1] - q[0], 0); }); return env ? 1 - sol / env : 0; })().toFixed(3),
      deformed_bays: regs.filter(g => g.def && (Math.abs(g.def.rotation_deg) > 0.5 || g.def.shear_m > 0.05 || Math.abs(g.def.taper) > 0.005 || g.def.fold_m > 0.05)).length,
      colour_bays: regs.filter(g => g.colour).length, sound_bays: regs.filter(g => g.sound).length,
      operations: ops.filter(o => o.cells.length).length, validation: valid}};
}

// ------------------------------------------------------------------ 4. the translation
const HOLD_V = 0.05, CLIMBS = new Set(['climb_stairs', 'descend_stairs', 'walk_ramp', 'step_onto']);
function generateArch(key, L, mode = 'B') {
  const r = S.runs[key], s = r.samples, Pp = PERSONA[key] || Object.values(PERSONA)[0], vmax = Pp.speed || 1.2, B = bodySeries(r), EV = r.events;
  const tag = ({goal: 'G', choreo: 'C'}[key] || 'R') + (mode === 'A' ? 'a' : ''), out = [], lines = [], A = mode === 'A'; let n = 0;
  const hw0 = AN.width * BODY.arm_span_m / 2;
  const elOf = id => S.elements.find(e => e.id === id), catOf = e => e ? SUB(e.type).cat : null;
  const engaged = new Set(EV.filter(e => e.kind === 'interaction').map(e => e.el));
  const srcOf = (i0, i1) => { let d = 0, c = 0; for (let i = Math.max(0, i0); i <= Math.min(s.length - 1, i1); i++) { c++; if (B[i].src === 'DATASET') d++; } return c ? (d / c > 0.5 ? `DATASET articulation (${Math.round(100 * d / c)} % of samples: MediaPipe ranks of the selected segments)` : 'SIMULATED articulation (procedural skeleton, assumed body)') : '—'; };
  const evIn = (ta, tb, kinds = ['interaction', 'choreo']) => EV.map((e, i) => [e, i]).filter(([e]) => kinds.includes(e.kind) && e.t <= tb && e.t + (e.dur || e.duration_s || 0) >= ta).map(([, i]) => i);
  const add = (rule, type, meshes, meta) => {
    const id = `${tag}-${String(++n).padStart(2, '0')}`; meshes.forEach(m => { m.piece = m.id = id; });
    const els = [...new Set(meta.elements || [])].filter(Boolean), e0 = elOf(els[0]);
    out.push({id, rule, rule_name: ruleB(rule).name, type, layer: meta.layer || meshes[0]?.layer, t0: +(meta.t0 ?? 0).toFixed(2), t1: +(meta.t1 ?? meta.t0 ?? 0).toFixed(2),
      events: [...new Set(meta.events || [])].sort((a, b) => a - b), elements: els, from: els.join(',') || 'trajectory', frag: e0?.frag || null, item: e0?.item || null,
      language: meta.language || {}, measurements: meta.measurements || {}, params: Object.fromEntries((meta.params || []).map(k => [k, pv(k)])),
      body: meta.body || null, source: `${runName(key)} — ${r.origin}`, slabs: meshes, note: ruleB(rule).mapping});
    return id; };

  // ---- B1 spine: smoothing that keeps meaningful turns, spline, adaptive spacing
  const win = Math.round(1 + 6 * AN.smooth);
  const sm = s.map((_, i) => { let x = 0, y = 0, c = 0; for (let j = Math.max(0, i - win); j <= Math.min(s.length - 1, i + win); j++) { x += s[j].x; y += s[j].y; c++; } return [x / c, y / c, i]; });
  const P = []; sm.forEach(p => { if (!P.length || dist(P.at(-1), p) > 0.05) P.push(p); }); if (P.at(-1)[2] !== sm.at(-1)[2]) P.push(sm.at(-1));
  const cum = [0]; for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + dist(P[i - 1], P[i]));
  const turnOf = (pts, cu, i, R) => { let a = i, b = i; while (a > 0 && cu[i] - cu[a] < R) a--; while (b < pts.length - 1 && cu[b] - cu[i] < R) b++;
    return (cu[i] - cu[a] >= R * 0.7 && cu[b] - cu[i] >= R * 0.7) ? angDiff(Math.atan2(pts[b][1] - pts[i][1], pts[b][0] - pts[i][0]), Math.atan2(pts[i][1] - pts[a][1], pts[i][0] - pts[a][0])) : 0; };
  const cand = P.map((_, i) => [i, Math.abs(turnOf(P, cum, i, 0.7))]).filter(([, t]) => t > 35 * Math.PI / 180).sort((a, b) => b[1] - a[1]), forced = [];
  for (const [i] of cand) if (!forced.some(j => Math.abs(cum[j] - cum[i]) < 0.6)) forced.push(i);
  const cuts = [0, ...forced.sort((a, b) => a - b), P.length - 1].filter((v, i, a) => !i || v !== a[i - 1]), tol = 0.1 + 0.9 * AN.smooth, corners = [];
  for (let k = 0; k < cuts.length - 1; k++) { const d = dp(P.slice(cuts[k], cuts[k + 1] + 1), tol); corners.push(...(k ? d.slice(1) : d)); }
  const dense = catmull(corners, 0.1), dc = [0]; for (let i = 1; i < dense.length; i++) dc.push(dc[i - 1] + dist(dense[i - 1], dense[i]));
  const nodes = []; let acc = 0;
  for (let k = 0; k < dense.length; k++) { if (k) acc += dc[k] - dc[k - 1]; const q = s[Math.round(dense[k][2])], busy = Math.abs(turnOf(dense, dc, k, 0.4)) > 0.35 || !!q.ia;
    if (!k || k === dense.length - 1 || acc >= (busy ? 0.3 : 0.6)) { nodes.push({0: dense[k][0], 1: dense[k][1], x: dense[k][0], y: dense[k][1], si: dense[k][2], s: dc[k]}); acc = 0; } }   // [0],[1] so dist() works on nodes
  const NN = nodes.length;
  nodes.forEach((N, j) => {
    const a = nodes[Math.max(0, j - 1)], b = nodes[Math.min(NN - 1, j + 1)], L0 = dist(a, b) || 1; N.tx = (b.x - a.x) / L0; N.ty = (b.y - a.y) / L0;
    const i0 = Math.floor(j ? (nodes[j - 1].si + N.si) / 2 : N.si), i1 = Math.ceil(j < NN - 1 ? (N.si + nodes[j + 1].si) / 2 : N.si);
    let v = 0, z = 0, ex = 0, top = 0, low = 0, tw = 0, c = 0, reach = 0, jump = 0, rep = 0, ds = 0;
    for (let i = Math.max(0, i0); i <= Math.min(s.length - 1, i1); i++) { const q = s[i], d = B[i]; v += q.v; z += q.z || 0; ex += d.expand; top += d.top; low += d.low; tw += d.twist; c++;
      reach = Math.max(reach, d.reach); jump = Math.max(jump, d.jump); rep = Math.max(rep, d.rep); if (d.src === 'DATASET') ds++; }
    const evs = evIn(s[Math.max(0, i0)].t, s[Math.min(s.length - 1, i1)].t);
    if (evs.some(i => EV[i].role === 'repeat')) rep = Math.max(rep, 1);
    Object.assign(N, {i0, i1, v: v / c / vmax, z: z / c, expand: ex / c, top: top / c, low: low / c, twist: tw / c, reach, jump, rep, ds: ds / c, t: s[Math.round(N.si)].t, evs,
      cross: evs.some(i => EV[i].kind === 'interaction' && CROSSING.has(EV[i].ia)), stair: evs.some(i => CLIMBS.has(EV[i].ia))});
  });
  nodes.forEach((N, j) => { N.turn = turnOf(nodes.map(q => [q.x, q.y]), nodes.map(q => q.s), j, 0.8); });
  // B12 imprint descriptors: what the moving body did at this node
  const PRESS = new Set(['push_against', 'lean', 'touch', 'reach']);
  nodes.forEach(N => { let dw = 0, st = 0, c = 0; for (let i = Math.max(0, N.i0); i <= Math.min(s.length - 1, N.i1); i++) { c++; if (s[i].v < HOLD_V) dw += r.dt; if (s[i].act === 'step') st++; }
    const pr = N.evs.filter(i => EV[i].kind === 'interaction' && PRESS.has(EV[i].ia)), e0 = pr.length ? elOf(EV[pr[0]].el) : null;
    N.flow = clamp(N.v, 0, 1) * (1 - clamp(Math.abs(N.turn) / 0.8, 0, 1)); N.dwell = dw; N.step = c ? st / c : 0; N.press = pr.length ? 1 : 0; N.pressEv = pr;
    N.pside = e0 ? (Math.sign(-N.ty * (e0.x - N.x) + N.tx * (e0.y - N.y)) || 1) : 1;
    N.jolt = EV.some(e => e.kind === 'reorient' && Math.abs(e.t - N.t) < 1.2) ? 1 : 0; });

  // ---- movement descriptors used to choose form families
  const ORBIT = new Set(['circle_around', 'wrap_around', 'spiral']), vTop = Math.max(0.5, ...s.map(q => q.v || 0));
  let hu = 0; const HU = nodes.map((N, j) => { if (j) hu += angDiff(Math.atan2(N.ty, N.tx), Math.atan2(nodes[j - 1].ty, nodes[j - 1].tx)); return hu; });
  // sound does NOT enter these descriptors (it acts only through the heading / facing it changed): calm = slow, continuous movement
  nodes.forEach((N, j) => { let me = 0, c = 0;
    for (let i = Math.max(0, N.i0); i <= Math.min(s.length - 1, N.i1); i++) { c++; if ((s[i].v || 0) > 0 && s[i].v < 0.45 * vTop && s[i].act !== 'orient') me++; }
    let a = j, b = j; while (a > 0 && N.s - nodes[a].s < 2) a--; while (b < NN - 1 && nodes[b].s - N.s < 2) b++;
    Object.assign(N, {rhy: 0, calm: c ? me / c : 0, cautious: N.step > 0.3, winding: Math.abs(HU[b] - HU[a]),
      orbit: N.evs.some(i => EV[i].kind === 'interaction' && ORBIT.has(EV[i].ia)) || Math.abs(HU[b] - HU[a]) > 1.5 * Math.PI,
      sharp: !!N.jolt || Math.abs(N.turn) > 70 * Math.PI / 180}); });
  // ---- B16 influence field at every node (fragment · movement · quality · colour · sound → one parameter set on the same geometry)
  const IF = influenceField(key, r, B), Gg = IF?.g || {}, NOF = {}, fAt = (x, y) => IF ? IF.at(x, y) : null;
  nodes.forEach(N => { N.F = IF ? IF.at(N.x, N.y).f : NOF; });
  const fv = (N, k) => N.F?.[k] || 0, fp = (N, k) => Math.max(0, fv(N, k)), gg = (k, d) => Gg[k] ?? d;

  // ---- B9 returns: layering onto built circulation vs alternative routes
  const md = hw0 * 2 * (0.45 + 0.9 * (1 - AN.routes)), grid = new Map(), gk = (x, y) => `${Math.floor(x)},${Math.floor(y)}`, R = Math.ceil(md);
  const nearestBuilt = N => { let best = null, bd = 1e9; const cx = Math.floor(N.x), cy = Math.floor(N.y);
    for (let dx = -R; dx <= R; dx++) for (let dy = -R; dy <= R; dy++) for (const b of grid.get(`${cx + dx},${cy + dy}`) || []) { if (N.s - b.s < 2.5 * md + 1) continue; const d = dist(N, b); if (d < bd) { bd = d; best = b; } }
    return [best, bd]; };
  nodes.forEach(N => { const [b, d] = nearestBuilt(N); if (b && d < md) { N.state = 'revisit'; N.onto = b; } else { N.state = 'new'; const k = gk(N.x, N.y); (grid.get(k) || grid.set(k, []).get(k)).push(N); } });
  const strands = []; for (let j = 0; j < NN;) { if (nodes[j].state !== 'new') { j++; continue; } let k = j; while (k + 1 < NN && nodes[k + 1].state === 'new') k++;
    const pre = j > 0 ? nodes[j - 1].onto : null, post = k < NN - 1 ? nodes[k + 1].onto : null, run = nodes.slice(j, k + 1), len = run.at(-1).s - run[0].s;
    if (run.length >= 3 || (pre && post)) strands.push({run, pre, post, len, kind: !strands.length ? 'main' : pre && post ? 'alternative route' : 'branch'});
    j = k + 1; }
  const layered = new Map(); for (let j = 0; j < NN;) { if (nodes[j].state !== 'revisit') { j++; continue; } let k = j; const touched = new Set();
    while (k < NN && nodes[k].state === 'revisit') { touched.add(nodes[k].onto); k++; }
    touched.forEach(b => { b.layers = (b.layers || 0) + 1; b.revEvs = [...(b.revEvs || []), ...nodes.slice(j, k).flatMap(q => q.evs)]; layered.set(b, true); }); j = k; }
  // full envelopes only on the main path, its continuations and at most two alternative routes ≥ 3 m; other routes stay floor bands
  let nAlt = 0; strands.forEach(st => { st.full = st.kind !== 'alternative route' || (st.len >= 3 && nAlt++ < 2); });

  // ---- B1 movement episodes: each stretch of circulation takes ONE form family from its dominant movement property
  const FAMW = {veil: 'veiled', overhead: 'overhead', directed: 'linear', turning: 'curved', orbit: 'circular', dwell: 'thickened', rhythmic: 'rhythmic', torsion: 'torsioned', vertical: 'stepped'};
  const PRIO = {vertical: 9, orbit: 8.5, veil: 8, overhead: 7.5, dwell: 6, orbit: 5, rhythmic: 4, torsion: 3, turning: 2, directed: 1};
  const vertEl = N => S.elements.find(e => catOf(e) === 'vertical_circulation' && engaged.has(e.id) && dist(N, [e.x, e.y]) < Math.max(e.width, e.length || 1) / 2 + 0.8);
  const nearCat = (N, cat) => S.elements.find(e => catOf(e) === cat && engaged.has(e.id) && dist(N, [e.x, e.y]) < Math.max(e.width, e.length || 0.5) / 2 + 0.9);
  const dominantNear = (seg, cat) => { const c = {}; seg.forEach(N => { const e = nearCat(N, cat); if (e) c[e.id] = (c[e.id] || 0) + 1; }); const best = Object.entries(c).sort((a, b) => b[1] - a[1])[0];
    return best && best[1] >= 0.5 * seg.length ? elOf(best[0]) : null; };   // a fragment shapes an episode only if the body stayed near it for half of it
  const famOf = N => (N.stair || N.z > 0.12) && pv('levels') > 0 ? 'vertical' : N.orbit ? 'orbit' : nearCat(N, 'curtain_membrane') ? 'veil' : nearCat(N, 'suspended_element') ? 'overhead' : N.dwell >= 1.5 ? 'dwell'
    : (N.rep > 0.75 - 0.4 * AN.rep || N.rhy > 0.5) ? 'rhythmic' : (N.twist > 0.45 && pv('gesture') > 0.05) ? 'torsion' : Math.abs(N.turn) > 0.45 ? 'turning' : 'directed';
  function episodes(ns) {
    let f = ns.map(famOf);
    f = f.map((_, i) => { const c = {}; for (let j = Math.max(0, i - 2); j <= Math.min(f.length - 1, i + 2); j++) c[f[j]] = (c[f[j]] || 0) + 1; return Object.entries(c).sort((a, b) => b[1] - a[1] || PRIO[b[0]] - PRIO[a[0]])[0][0]; });
    const runs = []; f.forEach((x, i) => { if (runs.length && runs.at(-1).fam === x) runs.at(-1).b = i; else runs.push({fam: x, a: i, b: i}); });
    const len = q => arcLen(ns.slice(q.a, q.b + 1)), Lmin = 1 + 3 * pv('cont');     // formal coherence: shorter episodes merge into their neighbour
    for (let g = 0; g < 400 && runs.length > 1; g++) {
      const sh = runs.map((q, i) => [q, i, len(q)]).filter(([q, , l]) => l < (q.fam === 'vertical' || q.fam === 'dwell' ? 0.6 : Lmin)).sort((a, b) => a[2] - b[2])[0]; if (!sh) break;
      const [q, i] = sh, pr = runs[i - 1], nx = runs[i + 1], into = !pr ? nx : !nx ? pr : (len(pr) >= len(nx) ? pr : nx);
      into.a = Math.min(into.a, q.a); into.b = Math.max(into.b, q.b); runs.splice(i, 1);
      for (let k = runs.length - 1; k > 0; k--) if (runs[k].fam === runs[k - 1].fam) { runs[k - 1].b = runs[k].b; runs.splice(k, 1); }
    }
    return runs;
  }

  // ---- movement analysis only (episodes = movement character, angular breaks, routes). Since 2026-12-07 nothing here builds
  //      geometry: the architecture is the solid massing of section 5 (buildMass); the trajectory only LOCATES its operations.
  const mean = a => a.reduce((x, y) => x + y, 0) / (a.length || 1);
  const stats = {built_len: 0, routes: 0, branches: 0, junctions: 0, layers: layered.size, families: {}};
  for (const st of strands) {
    const ns = st.run; if (st.pre) ns.unshift({...st.pre, joint: true}); if (st.post) ns.push({...st.post, joint: true});
    st.eps = episodes(ns); st.eps.forEach(ep => { for (let i = ep.a; i <= ep.b; i++) ns[i].fam = ep.fam; stats.families[ep.fam] = +((stats.families[ep.fam] || 0) + arcLen(ns.slice(ep.a, ep.b + 1))).toFixed(2); });
    let ua = 0; ns.forEach((N, i) => { if (i) ua += dist(N, ns[i - 1]); N.ua = ua; });
    st.brk = []; ns.filter(N => !N.joint && N.sharp).sort((a, b) => Math.abs(b.turn) - Math.abs(a.turn)).forEach(N => { if (st.brk.length < 4 && !st.brk.some(q => Math.abs(q.ua - N.ua) < 3)) st.brk.push(N); });
    stats.built_len += st.len; if (st.kind === 'alternative route') stats.routes++; if (st.kind === 'branch') stats.branches++; if (st.full) stats.junctions += st.brk.length;
    lines.push({kind: 'skeleton', t: ns[0].t, color: '#6b675e', width: 1.4, pts: ns.map(N => [N.x, N.y, (N.z || 0) + 0.03])});
  }
  const inflMeta = at => { if (!IF) return {influence: 'no influence matrix (config/architecture_influences.json missing)'}; const o = IF.at(at[0], at[1]); return {influence: IF.explain(o), parameters: IF.top(o)}; };

  // ---- B16 bookkeeping: where each channel acted along the movement (colour only where an active cone acted on the performer,
  //      sound only through the facing offset it caused)
  const LCv = CH.vocab?.light_colours || {}, TINT = pv('tint'), built0 = strands.reduce((a, st) => a + st.run.filter(N => !N.joint).length, 0),
    Wn = c => c === 'colour' ? (pv('colourk') > 0 ? 1 : 0) : c === 'sound' ? (pv('sonic') > 0 ? 1 : 0) : 1;
  Object.assign(stats, {light_len: 0, sound_len: 0, both_len: 0, movement_len: 0, quality_len: 0, fragment_len: 0, light_by: {}, sound_by: {}, colour_by: {}, influence: {}, influence_version: IF?.version || null,
    channel_samples: IF?.samples || null, colour_refinement: IF?.colInfo || null});
  if (IF) strands.forEach(st => { const ns = st.run.filter(N => !N.joint); if (ns.length < 2) return;
    ns.forEach((N, i) => { const o = IF.at(N.x, N.y), d = i ? dist(N, ns[i - 1]) : 0, by = {}, lz = {}, sn = {};
      for (let k = Math.max(0, N.i0); k <= Math.min(s.length - 1, N.i1); k++) { for (const [c, w] of Object.entries(IF.colShare[k] || {})) by[c] = (by[c] || 0) + w; if (s[k].lz) lz[s[k].lz] = (lz[s[k].lz] || 0) + 1; if (s[k].snd && s[k].sdeg) sn[s[k].snd] = (sn[s[k].snd] || 0) + 1; }
      const cI = o.I.colour * Wn('colour'), sI = o.I.sound * Wn('sound'), dom = Object.entries(by).sort((a, b) => b[1] - a[1])[0]?.[0];
      if (cI > 0.15) { stats.light_len += d; const L1 = Object.entries(lz).sort((a, b) => b[1] - a[1])[0]?.[0]; if (L1) stats.light_by[L1] = (stats.light_by[L1] || 0) + d; if (dom) stats.colour_by[dom] = (stats.colour_by[dom] || 0) + d; }
      if (sI > 0.15) { stats.sound_len += d; const S1 = Object.entries(sn).sort((a, b) => b[1] - a[1])[0]?.[0]; if (S1) stats.sound_by[S1] = (stats.sound_by[S1] || 0) + d; }
      if (cI > 0.15 && sI > 0.15) stats.both_len += d; if (o.I.movement > 0.15) stats.movement_len += d; if (o.I.quality > 0.15) stats.quality_len += d; if (o.I.fragment > 0.15) stats.fragment_len += d;
      IF.P.forEach(p => { stats.influence[p] = (stats.influence[p] || 0) + Math.abs(N.F[p] || 0) / (built0 || 1); }); }); });
  ['light_len', 'sound_len', 'both_len', 'movement_len', 'quality_len', 'fragment_len'].forEach(k => { stats[k] = +stats[k].toFixed(1); });
  ['light_by', 'sound_by', 'colour_by'].forEach(k => Object.keys(stats[k]).forEach(q => { stats[k][q] = +stats[k][q].toFixed(1); }));
  Object.keys(stats.influence).forEach(p => { stats.influence[p] = +stats.influence[p].toFixed(3); });

  // ---- SOLID ARCHITECTURAL MASS (B17 additive / B18 subtractive): the FINAL architecture — ONE closed solid, its regions are the
  //      structural bays; every region records the field, operations and deformation that shaped it
  const MS = buildMass({s, EV, IF, fAt, engaged, catOf, r});
  if (MS) {
    const {regs, regIdx, V, PF, PC, FE, sCell} = MS, tFirst = new Map(); s.forEach((q, i) => { if (sCell[i] >= 0 && !tFirst.has(sCell[i])) tFirst.set(sCell[i], q.t); });
    const hexMix = (a, b, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
    const KIND = {stair: 'stepped', ramp: 'inclined (ramp)', podium: 'podium / terrace', core: 'structural core', courtyard: 'courtyard', wall: 'thick boundary', layered: 'layered / folded', lowered: 'lowered roof + canopy',
      recess: 'habitable recess', passage: 'passage', entrance: 'entrance', atrium: 'atrium', loggia: 'loggia', extension: 'directional extension', setback: 'setback', chamfer: 'chamfered', cantilever: 'projecting volume', sound_ext: 'sound-turned extension', openings: 'openings'};
    const groupIds = [];
    regs.forEach((g, gi) => {
      const m = Mesh('solid mass', 'structure', 0), map = new Map(); m.layer = 'arch'; m.FE = [];
      PF.forEach((poly, fi) => { if (regIdx[PC[fi]] !== gi) return; m.F.push(poly.map(i => { if (!map.has(i)) { map.set(i, m.V.length); m.V.push(w3(...V[i])); } return map.get(i); })); m.FE.push(FE[fi]); });
      if (g.colour && TINT > 0) m.FC = m.F.map(() => hexMix(MAT.structure.color, LCv[g.colour]?.hex || '#bbbbbb', 0.3 * TINT));   // optional colour highlight on the neutral solid
      const inCells = new Set(g.cells), ops2 = g.ops.filter(o => o.cells.some(k => inCells.has(k))), cx = mean(g.cells.map(k => MS.ctr(k)[0])), cy = mean(g.cells.map(k => MS.ctr(k)[1]));
      const evs = [...new Set([...ops2.flatMap(o => o.events), ...EV.map((e, i) => [e, i]).filter(([e]) => e.kind === 'interaction' && inCells.has(sCell[idxAt(r, e.t + (e.dur || 0) / 2)])).map(([, i]) => i)])].sort((a, b) => a - b);
      const t0 = evs.length ? Math.min(...evs.map(i => EV[i].t)) : Math.min(...g.cells.map(k => tFirst.get(k) ?? Infinity), tmax()); m.t = +(+t0 || 0).toFixed(2);
      const tops = g.cells.map(k => MS.iv[k].length ? MS.iv[k].at(-1)[1] : 0), ch = [...new Set(ops2.map(o => KIND[o.kind]).filter(Boolean))];
      if (g.primary && g.base_h > MS.stats.base_h + 0.1) ch.unshift('raised'); if (g.primary && g.base_h < MS.stats.base_h - 0.1) ch.unshift('lowered');
      if (g.def) { if (Math.abs(g.def.rotation_deg) >= 1) ch.push(`rotated ${g.def.rotation_deg}°`); if (g.def.shear_m >= 0.1) ch.push(`inclined ${g.def.shear_m} m`); if (g.def.fold_m >= 0.1) ch.push('folded roof'); if (g.def.taper > 0.01) ch.push('tapered'); if (g.def.taper < -0.01) ch.push('flared'); }
      const voidOp = ops2.some(o => o.rule === 'B18' && o.cells.some(k => inCells.has(k) && MS.lab[k] === MS.ops.indexOf(o)));
      const type = `bay ${g.name}${g.primary ? '' : ' (extension)'}: ${ch.slice(0, 5).join(' · ') || 'primary mass'}`;
      const id = add(voidOp ? 'B18' : 'B17', type, [m], {layer: 'arch', t0, t1: evs.length ? Math.max(...evs.map(i => EV[i].t + (EV[i].dur || 0))) : t0, events: evs, elements: [...new Set(ops2.flatMap(o => o.elements))],
        language: {curvature: L.curvature.value, enclosure: L.enclosure.value}, body: srcOf(0, s.length - 1),
        measurements: {region: 'bay ' + g.name, primary: g.primary ? 'primary mass' : 'extension beyond the primary mass', cells: g.cells.length, plan_area_m2: +(g.cells.length * MS.cellArea).toFixed(1), base_h_m: g.base_h,
          mean_top_m: +mean(tops).toFixed(2), max_top_m: +Math.max(...tops).toFixed(2), operations: ops2.map(o => `${o.rule} ${o.label}`).join('; ') || 'none',
          deformation: g.def || 'none', colour: g.colour ? `${LCv[g.colour]?.label || g.colour} (colour intensity ${(+g.field.I.colour || 0).toFixed(2)})` : 'none',
          sound: g.sound ? `facing turned ${g.sound.deg}° (${g.sound.n} samples) → deformation towards ${Math.round((Math.atan2(g.sound.dir[1], g.sound.dir[0]) * 180 / Math.PI + 360) % 360)}°` : 'none', ...inflMeta([cx, cy])},
        params: ['height', 'svar', 'bay', 'gesture', 'enc', 'cont', 'grain', ...new Set(ops2.flatMap(o => ({passage: ['open'], entrance: ['open'], atrium: ['pause', 'pockets'], loggia: ['pause', 'pockets'], openings: ['poro', 'spacing', 'density'], cantilever: ['expand'], stair: ['levels'], ramp: ['levels'], podium: ['levels']}[o.kind] || [])))]});
      groupIds.push(id); });
    stats.mass = MS.stats; Object.assign(stats, {max_h_mass: MS.stats.max_h, mass_volume: MS.stats.volume_m3, footprint: MS.stats.footprint_m2, void_ratio: MS.stats.void_ratio, roof_levels: MS.stats.roof_levels, operations: MS.stats.operations});
    MASSMESH[key] = {V: MS.V, T: MS.T, G: MS.TC.map(k => regIdx[k]), groups: groupIds.map((id, gi) => `${id}_bay_${regs[gi].name}`), valid: MS.stats.validation};
  }

  // ---- body overlay (pose layer): body top and arm reach at each interaction
  EV.forEach((e, i) => { if (e.kind !== 'interaction') return; const k = idxAt(r, e.t + (e.dur || 0) / 2), q = s[k], d = B[k], z = q.z || 0, a = q.h + Math.PI / 2, wv = 0.3 + 0.7 * d.expand;
    lines.push({kind: 'body', t: e.t, ev: i, color: runColor(key), width: 2, pts: [[q.x, q.y, z], [q.x, q.y, z + d.top]]});
    lines.push({kind: 'body', t: e.t, ev: i, color: runColor(key), width: 2, pts: [[q.x - Math.cos(a) * wv, q.y - Math.sin(a) * wv, z + Math.min(1.4, d.top * 0.8)], [q.x + Math.cos(a) * wv, q.y + Math.sin(a) * wv, z + Math.min(1.4, d.top * 0.8)]]}); });

  // ---- summary measures for COMPARE (all from the performance and the generated components)
  const sd = a => Math.sqrt(mean(a.map(v => (v - mean(a)) ** 2))), sec = out.map(p => p.measurements.mean_top_m * p.measurements.plan_area_m2).filter(Number.isFinite);
  const cov = new Set(); s.forEach(q => { for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) { const x = Math.floor(q.x / 0.5) + dx, y = Math.floor(q.y / 0.5) + dy; if (x >= 0 && y >= 0 && x < W / 0.5 && y < H / 0.5) cov.add(x + ',' + y); } });
  const tops = out.map(p => p.measurements.max_top_m).filter(Number.isFinite);
  Object.assign(stats, {built_len: +stats.built_len.toFixed(1), path_len: r.summary.path_length_m, coverage: +(100 * cov.size / (W * H / 0.25)).toFixed(1),
    interaction_s: +EV.filter(e => e.kind === 'interaction').reduce((a, e) => a + (e.dur || 0), 0).toFixed(1), diversity: r.summary.distinct_movements,
    complexity: stats.junctions + stats.routes + stats.branches, openness: +(1 - (stats.mass?.void_ratio ?? 0)).toFixed(2),
    section_var: +(sd(sec) / (mean(sec) || 1)).toFixed(2), vertical_var: stats.mass ? stats.mass.height_var : +sd(tops).toFixed(2), max_h: stats.mass ? stats.mass.max_h : +(tops.length ? Math.max(...tops) : 0).toFixed(2),
    faces: out.reduce((a, p) => a + p.slabs.reduce((b, m) => b + (m.F ? m.F.length : 0), 0), 0), pieces: out.length,
    dataset_articulation: +(B.filter(d => d.src === 'DATASET').length / B.length).toFixed(2), corners_kept: forced.length, regions: out.length,
    character: Object.entries(stats.families).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => ({veil: 'veiled', overhead: 'overhead', directed: 'linear', turning: 'curved', orbit: 'circular', dwell: 'thickened', rhythmic: 'rhythmic', torsion: 'torsioned', vertical: 'stepped'}[k] || k)).join(' + ') || '—'});
  return {pieces: out, stats, lines};
}

function generateAllB() {
  const L = extractLanguage(), res = {mode: 'B', language: L, params: {...Object.fromEntries(PARAMS.map(p => [p.id, p.v]))}, rules: JSON.parse(JSON.stringify(RULES_B)), body: BODY,
    motion_source: 'Simulated Agents — Assumed Body', stats: {}}; GENLINES = {}; MASSMESH = {};
  for (const k of RUNKEYS()) { const g = generateArch(k, L, 'B'); res[k] = g.pieces; res.stats[k] = g.stats; GENLINES[k] = g.lines; }
  return res;
}
let GENLINES = {}, MASSMESH = {};          // MASSMESH[k]: the closed solid (world x, y, z; triangles; region group per triangle) for the OBJ export
// original fragments as 2D plan references (no competing 3D objects): translucent footprint in the subtype colour + label anchor
function fragmentRefs(alpha = 1) {
  return [...S.elements].sort((a, b) => a.layer - b.layer).map(e => { const m = {mesh: true, ref: true, id: e.id, piece: e.id, type: 'reference', mat: 'ref', V: [], F: [], color: colOf(e.type), alpha: 0.3 * alpha, layer: 'frag', t: 0};
    footprintWorld(e).forEach(rg => m.F.push(rg.map(q => vtx(m, q[0], q[1], 0.012)))); return m; });
}
// movement tendency each fragment triggered in a performance: its most frequent interactions (+ the dataset family for the Choreographic Explorer)
function tendencyOf(k, el, n = 3) {
  const r = S.runs?.[k]; if (!r) return ''; const c = {}; r.events.forEach(e => { if (e.kind === 'interaction' && e.el === el) c[e.ia] = (c[e.ia] || 0) + (e.dur || 1); });
  const top = Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, n).map(([ia]) => termLabel(ia).toLowerCase()); return top.join(', ');
}
function fragmentLabels(withImg, ks, n = 3) {
  const kk = ks ? [].concat(ks) : [];
  return S.elements.map(e => { const R = footprintWorld(e).flat(), f = frag(e.frag), tl = kk.map(k => [k, tendencyOf(k, e.id, n)]).filter(([, t]) => t).map(([k, t]) => (kk.length > 1 ? (k === 'goal' ? 'G: ' : 'C: ') : '') + t).join(' | ');
    return {p: [Math.min(...R.map(q => q[0])), Math.min(...R.map(q => q[1])), 0], text: `${e.id} ${SUB(e.type).label}${tl ? ' · ' + tl : ''}`, color: colOf(e.type), img: withImg && f ? f.url : null, id: e.id}; });
}                                    // overlay lines (skeleton, body) — display only, not saved

// geometry fingerprint: identical performance + parameters must give an identical value
function geomHash(pieces) {
  let h = 2166136261; const mix = v => { h ^= v; h = Math.imul(h, 16777619) >>> 0; };
  for (const p of pieces) { for (const c of p.id + p.rule) mix(c.charCodeAt(0)); for (const m of p.slabs) { if (m.V) for (const q of m.V) for (const v of q) mix(Math.round(v * 1000) | 0); else mix(Math.round((m.O?.[0] || 0) * 1000)); } }
  return h.toString(16);
}

// ------------------------------------------------------------------ language panel (advanced)
function renderLanguagePanel() {
  if (!S.elements.length) return '<div class="small">Compose fragments first.</div>';
  const L = extractLanguage(), fmt = v => typeof v === 'number' ? v.toFixed(2) : v;
  return `<h3>Spatial language of the fragments (interpreted)</h3><table>${['curvature', 'opening_w', 'clearance', 'permeability', 'rhythm', 'step_h', 'verticality', 'hierarchy', 'enclosure'].map(k => `<tr><td>${k}</td><td><b>${fmt(L[k].value)}</b></td><td class="small">${esc(L[k].sources.slice(0, 2).map(s => s.frag + ' ' + s.value).join(', ') || '—')}</td></tr>`).join('')}</table>
    <div class="small">${L.note}</div>`;
}
