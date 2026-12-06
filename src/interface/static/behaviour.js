/* behaviour.js — TWO experimental personalities on ONE shared agent engine (04 PERFORM · 05 PROJECT).
   Profiles: config/personalities/goal_oriented_explorer.json · choreographic_explorer.json (same parameter set, different
   values). Not validated psychological models: project-defined behavioural parameters.

   Each step the agent either TRAVELS (16-direction local choice on the footprint raster towards its current target, with
   turn cost, noise, stimulus direction and choreographic modulation) or performs an INTERACTION with a fragment.
   Interactions come from the fragment's designer-selected Movement Invitations (primary), plus — for the Choreographic
   Explorer — secondary affordances that are feasible for the element subtype (vocabulary 'feasible' + 'suggest'), level
   transitions, repetition with variation and revisits. Every interaction is a concrete spatial program (sit ON the seat,
   climb ALONG the stair with rising level, pass THROUGH the curtain, crawl UNDER the table, circle AROUND …).
   Active light colours modulate expressive quality (travel gait inside the cone + the colour folder of the choreography
   dataset). Active SOUND sources change DIRECTION and ORIENTATION only (sensory.js SOUND_ORIENT): never speed, rhythm,
   intensity, the sub-dataset, the selected segments, their order or duration. Inactive sources are never read.
   The choreography dataset informs BOTH personalities, only DURING an interaction: the fragment's IDE category folder
   selects its Choregrophy sub-dataset (dataset_map.json); the personality modulates selection and execution.
   Decisions use separate seeded random streams (targets · visits · segments · travel noise · light · sound), so the same
   inputs reproduce the same run and a sound bending the path cannot re-draw the choreography. */
'use strict';
const DT = 0.25, MAX_STEPS = 1600;
const LOWSET = new Set(['sit', 'crouch', 'kneel', 'crawl', 'floorwork', 'controlled_fall', 'move_under']);
const TRANSITIONS = ['crouch', 'stand', 'extend', 'contract', 'rotate', 'twist', 'bend', 'kneel'];
const CROSSING = new Set(['pass_through', 'pass_under', 'move_under', 'climb_stairs', 'descend_stairs', 'walk_ramp', 'move_over', 'move_between']);

async function loadPersonalities() {
  const P = await api('/api/personalities');
  for (const k of Object.keys(PERSONA)) delete PERSONA[k];
  for (const [k, p] of Object.entries(P)) PERSONA[k] = {...p, speed: p.locomotion.speed_mps, turn: p.locomotion.turn_cost};
}

// ------------------------------------------------------------------ path fields (Dijkstra on the footprint raster)
function dijkstraFrom(Wd, seeds) {
  const N = GX * GY, D = new Float32Array(N).fill(Infinity), heap = [], cost = Wd.cost;
  const NB = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
  const push = it => { heap.push(it); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  for (const k of seeds) { D[k] = 0; push([0, k]); }
  while (heap.length) { const [d, k] = pop(); if (d > D[k]) continue; const i = k % GX, j = (k / GX) | 0;
    for (const [di, dj, l] of NB) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= GX || b >= GY) continue; const kk = b * GX + a; if (cost[kk] === Infinity) continue;
      const nd = Math.fround(d + l * G * (cost[kk] + (isFinite(cost[k]) ? cost[k] : 1)) / 2); if (nd < D[kk]) { D[kk] = nd; push([nd, kk]); } } }   // fround: float32 field (a float64 key made 'd > D[k]' skip cells → false 'unreachable' regions)
  return D;
}
function approachField(Wd, ei) {                       // cells within 0.2–0.7 m of the element footprint (where interactions start)
  Wd.af = Wd.af || {}; if (Wd.af[ei]) return Wd.af[ei];
  const seeds = []; for (let k = 0; k < GX * GY; k++) { const d = Wd.dist[ei][k]; if (d > 0.15 && d <= 0.7 && isFinite(Wd.cost[k])) seeds.push(k); }
  return Wd.af[ei] = seeds.length ? dijkstraFrom(Wd, seeds) : null;
}

// ------------------------------------------------------------------ interaction programs (keyframes → per-step samples)
const inStage = p => [clamp(p[0], 0.3, W - 0.3), clamp(p[1], 0.3, H - 0.3)];
function program(kind, e, p0, z0, ctx) {
  const hw = e.width / 2, hl = e.length / 2, [a0, n0] = toLocal(e, p0), side = Math.sign(n0) || 1, end = Math.sign(a0) || 1, sub = SUB(e.type), fp = sub.footprint;
  const ac = clamp(a0, -hw + 0.15, hw - 0.15), c = [e.x, e.y], R0 = Math.max(hw, hl) * (fp === 'stool' || fp === 'column' ? 1 : 0.9) + 0.55;
  const px = ctx.prox ?? 1, P = (a, n) => inStage(toWorld(e, a, n)), edge = (d = 0.38) => P(ac, side * (hl + d * px)), face = q => Math.atan2(c[1] - q[1], c[0] - q[0]);
  const hold = ctx.hold, K = [];
  const go = (p, act, o = {}) => K.push({p: inStage(p), act, z: o.z ?? 0, spd: o.spd ?? 1, face: o.face, hold: 0, clear: o.clear});
  const stay = (act, s, o = {}) => { const last = K.at(-1) || {p: p0, z: z0}; K.push({p: last.p, act, z: o.z ?? last.z, hold: s, face: o.face ?? last.face, clear: o.clear ?? last.clear}); };
  const arc = (r, a1, turns, act, o = {}) => { const n = Math.ceil(24 * Math.abs(turns)); for (let i = 1; i <= n; i++) { const a = a1 + 2 * Math.PI * turns * i / n, rr = typeof r === 'function' ? r(i / n) : r; go([c[0] + Math.cos(a) * rr, c[1] + Math.sin(a) * rr], act, {...o, face: a + Math.PI / 2 * Math.sign(turns)}); } };
  const ang0 = Math.atan2(p0[1] - c[1], p0[0] - c[0]), dirTo = (s = 1) => Math.sign(s) || 1;
  const levelPath = (n1, n2, act, spd) => { const k = Math.max(4, Math.round(Math.abs(n2 - n1) / 0.25)); for (let i = 0; i <= k; i++) { const n = n1 + (n2 - n1) * i / k; go(P(0, n), act, {z: levelAt(e, n), spd, face: Math.atan2(...(n2 > n1 ? [frameOf(e).N[1], frameOf(e).N[0]] : [-frameOf(e).N[1], -frameOf(e).N[0]]))}); } };
  switch (kind) {
    case 'approach': go(edge(0.45), 'approach'); stay('pause', hold * 0.5, {face: face(edge(0.45))}); break;
    case 'move_away': { const d = [p0[0] - c[0], p0[1] - c[1]], l = Math.hypot(...d) || 1; go([p0[0] + d[0] / l * 2.6, p0[1] + d[1] / l * 2.6], 'move_away'); stay('pause', hold * 0.3); break; }
    case 'circle_around': arc(R0, ang0, ctx.dirSign * (ctx.choreo ? 1 : 0.85), 'circle'); break;
    case 'wrap_around': arc(R0 - 0.25, ang0, ctx.dirSign * 0.6, 'wrap', {spd: 0.5}); stay('wrap', hold * 0.4); break;
    case 'spiral': arc(q => R0 + 1.1 * (1 - q), ang0, ctx.dirSign * 1.6, 'spiral', {spd: 0.8}); break;
    case 'pass_through': go(edge(0.5), 'approach'); go(c, 'pass_through', {spd: 0.6, clear: e.clearH}); go(P(ac, -side * (hl + 0.7)), 'pass_through', {spd: 0.8}); break;
    case 'move_under': { const low = (fp === 'table' || fp === 'chair' || fp === 'bench') ? 'crawl' : e.clearH < 1.9 ? 'duck' : 'walk_under';
      go(edge(0.4), 'approach'); go(c, low, {spd: low === 'crawl' ? 0.3 : 0.55, clear: fp === 'chair' || fp === 'bench' ? 0.45 : e.clearH}); go(P(ac, -side * (hl + 0.5)), low, {spd: low === 'crawl' ? 0.3 : 0.55, clear: e.clearH}); break; }
    case 'pass_under': {                             // Suspended Ceiling: walk upright beneath, from one side to the other, looking up once
      go(edge(0.5), 'approach'); go(P(ac * 0.5, 0), 'walk_under', {spd: 0.75, clear: e.clearH}); stay('reach_up', hold * 0.35, {clear: e.clearH});
      go(P(-ac * 0.3, -side * (hl + 0.6)), 'walk_under', {spd: 0.85, clear: e.clearH}); break; }
    case 'move_over': go(edge(0.3), 'approach'); go(c, 'move_over', {z: Math.min(e.topH, 0.6), spd: 0.5}); go(P(ac, -side * (hl + 0.5)), 'move_over', {spd: 0.6}); break;
    case 'move_behind': go(P(end * (hw + 0.55), side * (hl + 0.45)), 'move_behind'); go(P(end * (hw + 0.55), -side * (hl + 0.45)), 'move_behind'); go(P(ac * 0.4, -side * (hl + 0.45)), 'move_behind', {spd: 0.6});
      stay('hidden', hold * 0.6, {face: face(P(ac * 0.4, -side * (hl + 0.45)))}); break;
    case 'reveal_conceal': go(P(end * (hw + 0.55), side * (hl + 0.45)), 'move_behind'); go(P(end * (hw + 0.55), -side * (hl + 0.45)), 'hidden'); stay('hidden', hold * 0.35);
      go(P(-end * (hw + 0.55), -side * (hl + 0.45)), 'move_behind'); go(P(-end * (hw + 0.55), side * (hl + 0.45)), 'reveal'); stay('reveal', hold * 0.3); break;
    case 'follow_edge': { const n = (fp === 'ramp' || fp === 'platform' || fp === 'bench') ? side * (hl + 0.3) : side * (hl + 0.45); go(P(end * (hw - 0.1), n), 'approach'); go(P(-end * (hw - 0.1), n), 'follow_edge', {spd: 0.7}); break; }
    case 'move_between': { const o = S.elements.filter(x => x !== e).map(x => [x, dist([x.x, x.y], c)]).filter(q => q[1] < 7).sort((a, b) => a[1] - b[1])[0];
      if (!o) return null; const m = [(o[0].x + e.x) / 2, (o[0].y + e.y) / 2], d = [m[0] - p0[0], m[1] - p0[1]], l = Math.hypot(...d) || 1;
      go(m, 'move_between', {spd: 0.8}); go([m[0] + d[0] / l * 1.6, m[1] + d[1] / l * 1.6], 'move_between'); break; }
    case 'change_direction': { let q = p0, h = ang0 + Math.PI; for (let i = 0; i < 3; i++) { h += (i % 2 ? -1 : 1) * 1.6; q = [q[0] + Math.cos(h) * 1.2, q[1] + Math.sin(h) * 1.2]; go(q, 'change_direction', {spd: 1.1}); } break; }
    case 'climb_stairs': if (z0 < e.topH * 0.5) { go(P(0, -hl - 0.35), 'approach'); levelPath(-hl + 0.05, hl - 0.2, 'climb', 0.45); } stay('stand_on', hold * 0.35); break;
    case 'descend_stairs': if (z0 < e.topH * 0.5) { go(P(0, -hl - 0.35), 'approach'); levelPath(-hl + 0.05, hl - 0.2, 'climb', 0.45); stay('stand_on', 0.75); }
      levelPath(hl - 0.2, -hl + 0.05, 'descend', 0.5); go(P(0, -hl - 0.4), 'descend', {z: 0}); break;
    case 'walk_ramp': go(P(0, -hl - 0.35), 'approach'); levelPath(-hl + 0.05, hl - 0.15, 'ramp_up', 0.7); levelPath(hl - 0.15, -hl + 0.05, 'ramp_down', 0.8); break;
    case 'step_onto': { const top = levelAt(e, side * (hl - 0.3)); go(edge(0.3), 'approach'); go(P(ac, side * (hl - 0.3)), 'step_onto', {z: top, spd: 0.4}); stay('stand_on', hold * 0.6, {z: top}); go(edge(0.35), 'step_down', {z: 0, spd: 0.4}); break; }
    case 'balance': { const top = (fp === 'bench' || fp === 'platform' || fp === 'stair' || fp === 'stepped' || fp === 'ramp') ? levelAt(e, side * (hl - 0.12)) : 0;
      go(P(end * (hw - 0.2), side * (hl - 0.12)), 'step_onto', {z: top, spd: 0.4}); go(P(-end * (hw - 0.2), side * (hl - 0.12)), 'balance', {z: top, spd: 0.3}); stay('balance', hold * 0.3, {z: top}); go(edge(0.4), 'step_down', {z: 0, spd: 0.4}); break; }
    case 'sit': {
      if (['chair', 'stool', 'bench', 'table'].includes(fp)) { const q = P(fp === 'bench' ? ac : 0, 0); go(edge(0.35), 'approach'); go(q, 'sit_down', {z: 0, spd: 0.4}); const N = frameOf(e).N;
        stay('sit', hold, {z: 0, face: fp === 'chair' ? Math.atan2(N[1], N[0]) : face(p0) + Math.PI, clear: -e.topH}); go(edge(0.4), 'stand_up', {spd: 0.4}); }
      else if (fp === 'stair' || fp === 'stepped') { const n = -hl + 0.35 * e.length, N = frameOf(e).N; go(P(0, -hl - 0.35), 'approach'); levelPath(-hl + 0.05, n, 'climb', 0.45);
        stay('sit', hold, {z: levelAt(e, n - 0.3), face: Math.atan2(-N[1], -N[0]), clear: -0.001}); levelPath(n, -hl + 0.05, 'descend', 0.5); go(P(0, -hl - 0.4), 'descend', {z: 0}); }
      else if (fp === 'platform' || fp === 'floor') { go(edge(0.25), 'approach'); stay('sit_edge', hold, {z: 0, face: face(edge(0.25)) + Math.PI, clear: -e.topH}); }
      else { go(edge(0.4), 'approach'); stay('sit_floor', hold, {face: face(edge(0.4))}); }
      break; }
    case 'lean': go(edge(0.32), 'approach'); stay('lean', hold, {face: face(edge(0.32)) + Math.PI}); break;
    case 'touch': go(edge(0.42), 'approach'); stay('touch', hold, {face: face(edge(0.42))}); break;
    case 'push_against': go(edge(0.36), 'approach'); stay('push', hold, {face: face(edge(0.36))}); break;
    case 'reach': if (sub.cls === 'overhead') { go(c, 'walk_under', {clear: e.clearH}); stay('reach_up', hold, {clear: e.clearH}); } else { go(edge(0.45), 'approach'); stay('reach', hold, {face: face(edge(0.45))}); } break;
    case 'crawl': { const d = rot2([Math.cos(ang0), Math.sin(ang0)], ctx.dirSign * 1.2); go([p0[0] + d[0] * 1.8, p0[1] + d[1] * 1.8], 'crawl', {spd: 0.3}); break; }
    case 'floorwork': { stay('floorwork', hold * 0.5, {face: face(p0)}); const d = rot2([Math.cos(ang0), Math.sin(ang0)], ctx.dirSign * 1.57); go([p0[0] + d[0] * 1.1, p0[1] + d[1] * 1.1], 'floorwork', {spd: 0.2}); break; }
    default: {                                       // in-place articulation near the element (jump, rotate, contract, extend, twist, bend, …)
      if (dist(p0, c) > R0 + 1.2) go(edge(0.6), 'approach');
      const top = (fp === 'platform' || fp === 'stepped') && kind === 'jump' && z0 > 0 ? z0 : z0;
      stay(kind, hold, {z: top, face: face(K.at(-1)?.p || p0)});
    }
  }
  return K;
}

// ------------------------------------------------------------------ the agent
function simulate(key, seed, Wd) {
  const Pp = PERSONA[key], pr = Pp.parameters, lo = Pp.locomotion, choreo = key === 'choreo';
  const base = seed * 7919 + (choreo ? 23 : 11) * 101, hs = str => { let x = base >>> 0; for (const c of str) x = Math.imul(x ^ c.charCodeAt(0), 2654435761) >>> 0; return x; };
  const R = rng(base), Rt = rng(hs('travel')), Rl = rng(hs('light')), Rs = rng(hs('sound')), Ri = rng(hs('interrupt'));
  const lightOnly = st => { const srcs = st.srcs.filter(q => q.kind === 'light'); return {lights: st.lights, sounds: {}, srcs, dominant: srcs.slice().sort((a, b) => b.w - a.w)[0] || null}; };
  const stAtFrag = e => lightOnly(stimulusAt([e.x, e.y]));          // decisions read the light AT the fragment (illuminated region), never sound
  const E = S.elements.map((e, ei) => { const f = frag(e.frag), fs = feasibleSet(e.type), user = (f?.movements || []);
    const prim = user.filter(k => fs.has(k)), sec = [...new Set([...SUB(e.type).suggest, ...SUB(e.type).feasible])].filter(k => fs.has(k) && !prim.includes(k));
    return {e, ei, f, prim, sec, infeasible: user.filter(k => !fs.has(k)), visits: 0, bored: 0, done: {}}; });
  const free = (p, q) => { for (const fr of [0.34, 0.67, 1]) if (Wd.type[cellK([p[0] + (q[0] - p[0]) * fr, p[1] + (q[1] - p[1]) * fr])] === T.SOLID) return false; return true; };
  const goalD = Wd.goal, Tb = 60 + 180 * (1 - pr.goal_orientation), out = [], events = [], cellVisits = new Map(), infl = {};
  const CHA = choreoAgent(key, seed, lo);                             // dataset choreography for BOTH personalities
  let p = [...START], h = 0, t = 0, z = 0, target = null, plan = null, stuck = 0, lastD = Infinity, dirS = null, dirT = -9, prevDom = null, lastIa = null;
  let jolt = {until: -1, t0: -9, dir: 0}, mOff = 0, prevLz = null;                 // gait state: high-pitched reorientation, purple meander, light zone
  const st0 = () => stimulusAt(p);
  const interest = (o, st) => { const nov = o.visits ? pr.revisit_probability * Math.pow(0.7, o.visits - 1) : 1;
    const sal = o.e && st.srcs.filter(s => s.kind === 'light').reduce((a, s) => a + s.w / (1 + (dist([o.e.x, o.e.y], s.pos) / 4) ** 2), 0);
    return (0.55 + 0.12 * Math.min(5, o.prim.length + (choreo ? 0.5 * o.sec.length * pr.secondary_affordance : 0))) * (1 - pr.novelty_sensitivity * (1 - nov)) * (o.visits && !choreo ? 0.25 : 1)
      + 0.35 * pr.sensory_responsiveness * (sal || 0) - o.bored; };
  const candScore = (o, st, Rx = R) => interest(o, st) * (1 + 0.3 * pr.curiosity * (Rx() - 0.5)) - (0.04 + 0.12 * pr.goal_orientation) * dist(p, [o.e.x, o.e.y]);
  function pickTarget(st, reason) {
    const cands = E.filter(o => (o.prim.length || (choreo && o.sec.length)) && approachField(Wd, o.ei)).map(o => ({o, s: candScore(o, st)})).sort((a, b) => b.s - a.s);
    // goal pull grows with time; past the personality's time budget Tb (shorter for higher goal_orientation) it rises steeply so every run ends at the goal
    const g = pr.goal_orientation * (0.2 + t / Tb) + Math.max(0, t - Tb) / 30 + (cands.length && cands[0].s > 0.15 ? 0 : 1.2);
    if (!cands.length || g >= cands[0].s) { target = {goal: true, s: g}; events.push({t: +t.toFixed(2), who: key, kind: 'target', el: 'GOAL', reason: reason || `goal ${g.toFixed(2)} ≥ best fragment ${cands[0]?.s.toFixed(2) ?? '—'}`}); }
    else { target = {o: cands[0].o, s: cands[0].s, D: approachField(Wd, cands[0].o.ei)}; events.push({t: +t.toFixed(2), who: key, kind: 'target', el: target.o.e.id, frag: target.o.e.frag, reason: reason || `interest ${cands[0].s.toFixed(2)}${target.o.visits ? ' (revisit)' : ' (novel)'}`}); }
    stuck = 0; lastD = Infinity;
  }
  function chooseInteractions(o, st, R) {                                          // the visit = 1 (goal) or 2–4 (choreographic) interactions
    const [n0, n1] = pr.interactions_per_visit, n = n0 + Math.floor(R() * (n1 - n0 + 1)), mod = sensoryModulation(st), seq = [];
    const weight = (k, base) => base * (1 + 0.8 * pr.sensory_responsiveness * stimulusFit(k, st)) * (1 + (LOWSET.has(k) ? mod.lowBias : 0)) / (1 + (o.done[k] || 0) * (choreo ? 0.6 : 2));
    const pool = () => [...o.prim.map(k => [k, weight(k, 1), 'primary']), ...(choreo ? o.sec.map(k => [k, weight(k, 0.45 * pr.secondary_affordance), 'secondary']) : [])].filter(q => q[0] !== 'move_between' || S.elements.length > 1);
    for (let i = 0; i < n; i++) {
      if (i && seq.length && R() < pr.repetition) { seq.push({...seq.at(-1), role: 'repeat', vary: true}); continue; }
      if (i && R() < pr.level_variation * 0.4) { const k = TRANSITIONS[Math.floor(R() * TRANSITIONS.length)]; seq.push({k, role: 'transition'}); continue; }
      const P0 = pool().filter(q => !seq.some(s => s.k === q[0] && s.role !== 'repeat')); if (!P0.length) break;
      let pick;
      if (!choreo) pick = P0.reduce((b, q) => (q[1] * (1 + 0.15 * R()) > b[1] ? [q[0], q[1] * (1 + 0.15 * R()), q[2]] : b), [null, -1, null]);
      else { const tot = P0.reduce((a, q) => a + q[1], 0); let u = R() * tot; pick = P0[0]; for (const q of P0) { u -= q[1]; if (u <= 0) { pick = q; break; } } }
      if (i === 0 && o.prim.length && pick[2] !== 'primary') pick = P0.filter(q => q[2] === 'primary').sort((a, b) => b[1] - a[1])[0] || pick;   // designer invitation first
      seq.push({k: pick[0], role: pick[2]});
    }
    return seq;
  }
  function startVisit(o) {
    o.visits++; const st = stAtFrag(o.e), R = rng(hs(`visit|${o.e.id}|${o.visits}`));                   // per-visit seeded stream
    const seq = chooseInteractions(o, st, R); if (!seq.length) { o.bored += 1; return null; }
    const mod = sensoryModulation(st), steps = []; let q = p, zz = z, dirSign = R() < 0.5 ? 1 : -1;
    for (const it of seq) {
      const [d0, d1] = pr.interaction_duration_s, hold = (d0 + R() * (d1 - d0)) / Math.max(0.6, mod.speedMul) * (it.role === 'transition' ? 0.5 : 1);
      if (it.vary) dirSign = -dirSign;                                         // repetition with variation: other side / direction
      const K = program(it.k, o.e, q, zz, {hold, choreo, dirSign, prox: 1.15 - 0.3 * pr.curiosity}); if (!K) continue;
      const evI = {t: null, who: key, kind: 'interaction', ia: it.k, verb: termLabel(it.k), role: it.role, el: o.e.id, frag: o.e.frag, item: o.e.item, aff: o.e.aff, type: o.e.type,
        stim: st.dominant ? {id: st.dominant.id, kind: st.dominant.kind, key: st.dominant.key} : null, fit: +stimulusFit(it.k, st).toFixed(2), visit: o.visits};
      if (CROSSING.has(it.k)) evI.a = +clamp(toLocal(o.e, q)[0] + o.e.width / 2, 0, o.e.width).toFixed(2);
      steps.push({ev: evI});
      for (const kf of K) { steps.push({kf}); q = kf.p; zz = kf.z; }
      o.done[it.k] = (o.done[it.k] || 0) + 1;
    }
    o.bored += pr.interest_decay * (choreo ? 0.6 : 1.6);
    return {o, steps, i: 0, sub: null};
  }
  pickTarget(st0());
  for (let step = 0; step < MAX_STEPS; step++) {
    const st = lightOnly(stimulusAt(p)), mod = sensoryModulation(st);
    E.forEach(o => { o.bored = Math.max(0, o.bored - DT / 40); });
    if (st.dominant?.id !== prevDom) { prevDom = st.dominant?.id; dirT = -9; }
    if (t - dirT > (choreo ? 5 : 3)) { dirS = chooseDirection(st, Rl, choreo ? 0.4 : 0.8); dirT = t; }
    const gz = gaitZones(p), kR = 0.45 + 0.55 * pr.sensory_responsiveness, gA = gz.sw * kR, gB = gz.lw * kR;
    const so = gz.sound && gA > 0.02 ? SOUND_ORIENT[gz.sound.category] : null, toS = so ? Math.atan2(SRCPOS[gz.sound.pos][1] - p[1], SRCPOS[gz.sound.pos][0] - p[0]) : 0;
    const turnTo = (f0, k) => so ? f0 + k * gA * angDiff(toS, f0) : f0;               // sound: body facing turns towards the source
    const lzId = gB > 0.15 ? gz.light.id : null;
    if (lzId !== prevLz) { if (prevLz) events.push({t: +t.toFixed(2), who: key, kind: 'light_exit', el: prevLz}); if (lzId) events.push({t: +t.toFixed(2), who: key, kind: 'light_enter', el: lzId, colour: gz.light.colour, reason: LIGHT_GAIT[gz.light.colour].label}); prevLz = lzId; }
    const ia = plan?.cur?.ia || null, cm = CHA ? CHA.update(t, p, Wd, events, ia, st, plan?.o?.e) : null;
    let act = 'walk', inf = target?.goal ? 'goal' : target?.o?.e.id || 'goal', v = 0, face = null, clear = null, iaNow = null;
    // ---- interaction in progress
    if (plan) {
      if (plan.i >= plan.steps.length) { events.push({t: +t.toFixed(2), who: key, kind: 'visit_end', el: plan.o.e.id}); plan = null; z = 0; pickTarget(st); }
      else {
        const s = plan.steps[plan.i];
        if (s.ev) { s.ev.t = +t.toFixed(2); plan.cur = s.ev; plan.evStart = t; plan.hk = 0; events.push(s.ev); plan.i++; step--; continue; }
        const kf = s.kf, spd = Pp.speed * (kf.spd ?? 1) * mod.speedMul * (cm ? cm.speedMul : 1);
        iaNow = plan.cur?.ia; inf = plan.o.e.id; act = kf.act; clear = kf.clear ?? null;
        if (kf.hold > 0) { plan.sub = plan.sub ?? 0; plan.sub += DT; act = kf.act; face = kf.face ?? h; z = kf.z ?? z; v = 0;
          if (plan.sub >= kf.hold) { plan.sub = null; plan.i++; } }
        else { const d = [kf.p[0] - p[0], kf.p[1] - p[1]], l = Math.hypot(...d), stp = spd * DT;
          if (l <= stp) { p = kf.p; plan.i++; z = kf.z ?? z; } else { p = [p[0] + d[0] / l * stp, p[1] + d[1] / l * stp]; z = z + ((kf.z ?? z) - z) * Math.min(1, stp / l); }
          h = Math.atan2(d[1], d[0]) || h; v = Math.min(spd, l / DT); face = kf.face ?? h; }
        if (so) face = turnTo(face ?? h, 0.5 * so.face);                                  // orientation only: the program's positions are unchanged
        if (plan && plan.cur) plan.cur.dur = +(t + DT - plan.evStart).toFixed(2);
        // interruption (Goal-Oriented mainly): a more interesting fragment or a strong directional stimulus
        if (plan && kf.hold > 0 && ++plan.hk % 8 === 0 && Ri() < pr.interruption_tendency * 0.35) {
          const alt = E.filter(o => o !== plan.o && (o.prim.length) && approachField(Wd, o.ei)).map(o => ({o, s: candScore(o, st, Ri)})).sort((a, b) => b.s - a.s)[0];
          const stimPull = st.dominant && st.dominant.w > 0.55 && pr.sensory_responsiveness > 0.7;
          if ((alt && alt.s > interest(plan.o, st) + 0.25) || stimPull) {
            events.push({t: +t.toFixed(2), who: key, kind: 'interrupt', el: plan.o.e.id, to: alt?.o.e.id || st.dominant.id, reason: alt && alt.s > interest(plan.o, st) + 0.25 ? 'more interesting fragment' : `directional stimulus ${st.dominant.id}`});
            plan = null; z = 0; if (alt) { target = {o: alt.o, s: alt.s, D: approachField(Wd, alt.o.ei)}; stuck = 0; lastD = Infinity; } else pickTarget(st, 'after interruption');
          }
        }
      }
    }
    // ---- travel towards the current target (fragment approach zone or GOAL)
    if (!plan && act === 'walk') {
      const D = target?.goal ? goalD : target?.D; if (!D) { pickTarget(st); continue; }
      const Dat = q => { const v0 = D[cellK(q)]; return isFinite(v0) ? v0 : 1e3; }, D0 = Dat(p);
      if (target.goal && dist(p, GOAL) <= 0.5) break;
      if (!target.goal && D0 <= 0.21) { plan = startVisit(target.o); if (!plan) pickTarget(st); else { step--; continue; } }
      if (D0 < lastD - 0.05) { lastD = D0; stuck = 0; } else if (++stuck > 60) { if (target.o) target.o.bored += 2; pickTarget(st, 'unreachable → re-plan'); }
      // LIGHT gait inside ACTIVE light cones (overlaps: every illuminating light contributes by its cone strength) — speed, turning, mood
      let gS = 1, gT = 1, gN = 1, off = 0, gw = 0, gP = 0, gAct = null; const mix = (v, w) => 1 + ((v ?? 1) - 1) * w;
      for (const [l, w0] of gz.lights) { const g = LIGHT_GAIT[l.colour], w = w0 * kR; if (!g || w < 0.02) continue;
        gS *= mix(g.speed, w); gT *= mix(g.turn, w); gN *= mix(g.noise, w);
        if (g.osc) { off += w * g.osc[0] * Math.sin(2 * Math.PI * t / g.osc[1]); gw = Math.max(gw, w); }
        if (g.meander) { mOff = clamp(mOff + (Rt() - 0.5) * 0.5 * g.meander, -g.meander, g.meander); off += mOff * w; gw = Math.max(gw, w); }
        if (g.pause) gP += g.pause * w; }
      // SOUND: heading bend towards / around / away / oblique to the source, rhythmic sway, high-pitched jolts — direction only
      let sOff = 0;
      if (so) {
        if (so.sway) sOff += gA * so.sway[0] * Math.sin(2 * Math.PI * t / so.sway[1]);
        if (so.jolt && t >= jolt.until && Rs() < so.jolt * gA * DT) { jolt = {until: t + 0.9, t0: t, dir: (Rs() < 0.5 ? -1 : 1) * (1.2 + 0.9 * Rs())};
          events.push({t: +t.toFixed(2), who: key, kind: 'reorient', el: gz.sound.id, deg: Math.round(jolt.dir * 180 / Math.PI), reason: 'high-pitched sound (orientation only)'}); }
      }
      // sound steering weight: bounded (≤ 0.8, below the pull of the target) and fading out within 2.5 m of the target, so a
      // sound bends the path but never prevents the performer from arriving where it was going
      let sW = so ? 0.8 * gA * clamp(D0 / 2.5, 0, 1) : 0;
      if (t < jolt.until) { sOff += jolt.dir; sW = Math.max(sW, 0.8 * clamp(D0 / 2.5, 0, 1)); if (t - jolt.t0 < DT * 1.5) gAct = 'orient'; }
      const vv = Pp.speed * gS * (cm ? cm.speedMul : 1), sb = dirVector(dirS, p), cands = []; let best = null;
      for (let k = 0; k < 16; k++) {
        const hh = k * Math.PI / 8, dir = [Math.cos(hh), Math.sin(hh)], q0 = [p[0] + dir[0] * vv * DT, p[1] + dir[1] * vv * DT];
        if (q0[0] < 0.2 || q0[1] < 0.2 || q0[0] > W - 0.2 || q0[1] > H - 0.2 || !free(p, q0)) continue;
        const k0 = cellK(q0), ty = Wd.type[k0], ow = S.elements[Wd.owner[k0]];
        const mult = ty === T.MEMBRANE ? 0.35 + 0.65 * ow.perm : ty === T.LOW ? 0.6 : ty === T.BENEATH ? (Wd.clear[k0] < 1 ? 0.3 : Wd.clear[k0] < 1.9 ? 0.6 : 0.95) : 1;
        const q = [p[0] + dir[0] * vv * mult * DT, p[1] + dir[1] * vv * mult * DT], cb = {};
        cb.target = (0.6 + 0.8 * lo.path_directness) * (D0 - Dat(q)) / (vv * DT);
        cb.turn = step ? -lo.turn_cost * (cm ? cm.turnMul : 1) * gT * Math.abs(angDiff(hh, h)) / Math.PI : 0;
        cb.novelty = 0.15 * pr.curiosity / (1 + (cellVisits.get((q[0] | 0) + ',' + (q[1] | 0)) || 0) * 0.5);
        cb.noise = (lo.noise + mod.noiseAdd + (cm ? cm.noise : 0)) * gN * (Rt() - 0.5);
        cb.stimulus = lo.stimulus_bias * pr.sensory_responsiveness * (dir[0] * sb[0] + dir[1] * sb[1]);
        cands.push({hh, q, cb, mult});
      }
      const tgtH = cands.length ? cands.reduce((a, c) => c.cb.target > a.cb.target ? c : a).hh : h;
      if (so) { const side = Math.sign(angDiff(tgtH, toS)) || 1, mh = {approach: toS, avoid: toS + Math.PI, orbit: toS + side * Math.PI / 2, oblique: toS + side * 0.9}[so.mode] ?? toS;
        sOff += so.bend * gA * angDiff(mh, tgtH); }
      for (const c of cands) { if (gw > 0) c.cb.gait = 1.6 * gw * Math.cos(angDiff(c.hh, tgtH + off)); if (sW > 0) c.cb.sound = sW * Math.cos(angDiff(c.hh, tgtH + sOff)); c.sc = Object.values(c.cb).reduce((a, b) => a + b, 0); if (!best || c.sc > best.sc) best = c; }
      if (!best) { act = 'blocked'; h += Math.PI / 2; }
      else if ((cm && Rt() < cm.pauseP) || (gP && Rt() < gP)) { act = 'pause'; v = 0; }
      else { p = best.q; h = best.hh; v = vv * best.mult; const k = cellK(p), ty = Wd.type[k]; z = ty === T.LOW ? Wd.z[k] : 0;
        act = ty === T.BENEATH ? (Wd.clear[k] < 1 ? 'crawl' : Wd.clear[k] < 1.9 ? 'duck' : 'walk') : ty === T.LOW ? 'walk_level' : ty === T.MEMBRANE ? 'pass_through' : 'walk';
        clear = ty === T.BENEATH ? Wd.clear[k] : null;
        if (Math.abs(best.cb.stimulus) > Math.abs(best.cb.target) * 0.6 && dirS) inf = dirS.src.id;
        if (act === 'walk') act = gAct || (v > 1.55 ? 'run' : 'walk'); }
      if (so) face = turnTo(h, so.face);
    }
    cellVisits.set((p[0] | 0) + ',' + (p[1] | 0), (cellVisits.get((p[0] | 0) + ',' + (p[1] | 0)) || 0) + 1);
    infl[inf] = (infl[inf] || 0) + 1;
    out.push({t: +t.toFixed(2), x: +p[0].toFixed(3), y: +p[1].toFixed(3), h: +h.toFixed(3), v: +v.toFixed(3), act, inf, z: +(+z).toFixed(2), clear, face: face == null ? null : +face.toFixed(3),
      ia: iaNow, stim: st.dominant?.id || null, ...(cm ? (iaNow ? {seg: cm.seg, segT: cm.segT, mode: cm.mode, fam: cm.fam, sub: cm.sub, col: cm.col, amp: cm.amp, rk: cm.rank} : {seg: null, segT: 0, mode: 'travel', fam: null}) : {}), ...(dirS ? {src: dirS.src.id, smode: dirS.mode} : {}),
      snd: gA > 0.15 ? gz.sound.id : null, sdeg: so ? +(sOffDeg(face, h)).toFixed(1) : 0, lz: lzId});
    t += DT;
  }
  return finishRun({persona: key, origin: `SIMULATED — ${Pp.name} (${Pp.status})`, seed, dt: DT, samples: out, events, influence: infl, reached: dist(p, GOAL) <= 0.6,
    infeasible_ignored: E.filter(o => o.infeasible.length).map(o => ({el: o.e.id, movements: o.infeasible}))});
}

// ------------------------------------------------------------------ dataset choreography (BOTH personalities)
// During an interaction the fragment's IDE category selects its Choregrophy sub-dataset (dataset_map.json); inside it the
// segment is ranked by the invitation, the fragment's body signature, the personality, the curated frame count and the
// light colour lighting the FRAGMENT (colour folder). Sound is never read. The personality (existing profile values) modulates:
//   selection  profileSig(curiosity, repetition, level_variation) + decisiveness (softmax temperature ← goal_orientation)
//   amplitude / intensity ← locomotion.choreography_mix · speed / rhythm ← speed_mps × segment speed rank
//   hesitation ← segment stillness / hesitation × (1 − goal_orientation / 2) · proximity ← curiosity (program ctx.prox)
//   duration / repetition / transitions / exploration ← interaction_duration_s, repetition, level_variation, secondary_affordance
// Each (fragment, interaction, occurrence) draws from its own seeded stream: identical inputs → identical selections.
function choreoAgent(key, seed, lo) {
  if (!CH.segs.length || !S.sensory) return null;
  let cur = null, segT0 = 0, lastKey = '', none = '';
  const used = {seg: new Map(), vid: new Map(), cnt: new Map()}, pr = PERSONA[key].parameters, occ = {};
  const tau = 0.01 + 0.03 * (1 - pr.goal_orientation), amp = lo.choreography_mix;
  const LOCO = mode => ({seg: null, segT: 0, mode, fam: null, speedMul: 1, noise: 0, turnMul: 1, pauseP: 0});
  const sRng = k => { let x = (seed * 7919 + key.length * 977) >>> 0; for (const c of key + '|' + k) x = Math.imul(x ^ c.charCodeAt(0), 2654435761) >>> 0; return rng(x); };
  return {
    update(t, p, Wd, events, ia, st, el) {
      if (!ia || !el || LOCO_IA.has(ia)) { cur = null; lastKey = ''; return LOCO(ia ? 'locomotion' : 'travel'); }
      const k = ia + '|' + el.id;
      if (k === none) return LOCO('no compatible segment');
      if (!cur || t - segT0 >= cur.s.duration_s || k !== lastKey) {
        const fp = fragmentPool(ia, el.type);
        if (!fp.pool.length) { cur = null; none = k; events.push({t: +t.toFixed(2), who: key, kind: 'choreo_none', el: el.id, interaction: ia, family: fp.family, category: fp.category, reason: (fp.fallback || '') + ' · no dataset segment → simulated articulation'}); return LOCO('no compatible segment'); }
        const sp = spatialAt([el.x, el.y], Wd); sp.terms = {[ia]: 2, ...Object.fromEntries(Object.entries(sp.terms).map(([a, b]) => [a, b * 0.5]))};
        const lights = lightsAt([el.x, el.y]), stF = {lights, sounds: {}, srcs: [], dominant: null}, colour = colourMix(lights);
        const f = frag(el.frag), sig = fragmentSignature(el), inv = (f?.movements || []).filter(m => !LOCO_IA.has(m));
        occ[k] = (occ[k] || 0) + 1;
        const c = chooseSegment({sp, st: stF, colour, weights: fp.weights, tau, frag: {el: el.id, sig, inv, prof: profileSig(pr), used, rep: pr.repetition}}, sRng(`${k}|${occ[k]}`), cur?.s, fp.pool);
        if (!c) return LOCO('no compatible segment');
        used.cnt.set(el.id + '|' + c.s.segment_id, (used.cnt.get(el.id + '|' + c.s.segment_id) || 0) + 1); if (!used.seg.has(c.s.segment_id)) used.seg.set(c.s.segment_id, el.id); (used.vid.get(c.s.video_id) || used.vid.set(c.s.video_id, new Set()).get(c.s.video_id)).add(el.id);
        // execution ranks: the segment's own measured ranks, modulated (not replaced) by the colour folder's mean ranks
        const a = colour ? 0.35 * colour.strength : 0, rank = {};
        for (const [q, v] of Object.entries(c.s.rank || {})) rank[q] = (1 - a) * v + a * (colour?.mean[q] ?? v);
        cur = {...c, fam: fp.family, sub: fp.subdataset, col: colour ? Object.keys(colour.share).join('+') : null, rank}; segT0 = t; lastKey = k; none = '';
        const r3 = v => v == null ? null : +v.toFixed(3);
        events.push({t: +t.toFixed(2), who: key, kind: 'choreo', verb: 'selects choreography', el: c.s.segment_id, video: c.s.video_id, frames: [c.s.start_frame, c.s.end_frame],
          duration_s: c.s.duration_s, score: +c.tot.toFixed(3), parts: {spatial: r3(c.sc.sp), quality: r3(c.sc.qu), light: r3(c.sc.li), sound: null, colour_folder: r3(c.sc.col), curated: r3(c.sc.cur),
            body: r3(c.sc.body), invitations: r3(c.sc.inv), profile: r3(c.sc.prof), exclusivity: r3(c.sc.excl)},
          category: fp.category, subdataset: fp.subdataset, fallback: fp.fallback,
          colour: colour ? {share: Object.fromEntries(Object.entries(colour.share).map(([q, w]) => [q, +w.toFixed(2)])), strength: +colour.strength.toFixed(2), folders: colour.folders, blend: +a.toFixed(2)} : null,
          personality: {amplitude: amp, temperature: +tau.toFixed(3)},
          subtype: sig.fp, tendency: sig.label, properties: sig.props, invitations: inv,
          subset: c.subset, candidates: c.candidates, family: fp.family, match: fp.match, fragment: el.id, interaction: ia, near: sp.near, labels: c.s.labels,
          active: {lights: Object.keys(lights)}});
      }
      const r = cur.rank, m = amp;
      return {seg: cur.s.segment_id, segT: +(t - segT0).toFixed(2), mode: 'dataset', fam: cur.fam, sub: cur.sub, col: cur.col, amp: m,
        speedMul: 1 + m * (0.45 + 0.9 * r.speed - 1), noise: m * (0.25 * r.dir_changes + 0.15 * r.jerk),
        turnMul: 1 - 0.5 * m * r.rotation, pauseP: m * (Math.max(0, r.stillness - 0.55) * 0.5 + 0.12 * r.hesitation) * 0.15 * (1 - 0.5 * pr.goal_orientation), rank: r};
    }};
}
const sOffDeg = (face, h) => face == null ? 0 : angDiff(face, h) * 180 / Math.PI;
function finishRun(r) {
  const s = r.samples, cum = [0]; for (let i = 1; i < s.length; i++) cum.push(cum[i - 1] + dist([s[i - 1].x, s[i - 1].y], [s[i].x, s[i].y]));
  r.cum = cum; const len = cum.at(-1) || 0, I = r.events.filter(e => e.kind === 'interaction');
  let lv = 0; for (let i = 1; i < s.length; i++) if (Math.abs(s[i].z - s[i - 1].z) > 0.12 || (LOWSET.has(s[i].act) !== LOWSET.has(s[i - 1].act))) lv++;
  const visits = {}; I.forEach(e => { visits[e.el] = Math.max(visits[e.el] || 0, e.visit); });
  const ch = r.events.filter(e => e.kind === 'choreo');
  r.summary = {duration_s: +(s.at(-1)?.t || 0).toFixed(1), path_length_m: +len.toFixed(1), detour_ratio: +(len / dist(START, GOAL)).toFixed(2), reached_goal: r.reached,
    interactions: I.length, primary: I.filter(e => e.role === 'primary').length, secondary: I.filter(e => e.role === 'secondary').length,
    repeats: I.filter(e => e.role === 'repeat').length, transitions: I.filter(e => e.role === 'transition').length,
    distinct_movements: new Set(I.map(e => e.ia)).size, elements_engaged: Object.keys(visits).length, revisits: Object.values(visits).filter(n => n > 1).length,
    interruptions: r.events.filter(e => e.kind === 'interrupt').length, level_changes: lv,
    mean_interaction_s: I.length ? +(I.reduce((a, e) => a + (e.dur || 0), 0) / I.length).toFixed(1) : 0,
    pauses: I.filter(e => ['pause', 'sit', 'lean', 'touch'].includes(e.ia)).length, passages: I.filter(e => CROSSING.has(e.ia)).length,
    circles: I.filter(e => ['circle_around', 'wrap_around', 'spiral'].includes(e.ia)).length, looks_behind: I.filter(e => ['move_behind', 'reveal_conceal'].includes(e.ia)).length,
    ...(ch.length ? {choreography_segments: ch.length, videos: new Set(ch.map(e => e.video)).size} : {})};
  return r;
}

// ------------------------------------------------------------------ simulated articulation (Goal-Oriented Explorer; fallback for both)
const SEG = {T: 0.52, TH: 0.45, SH: 0.45, UA: 0.3, FA: 0.28};
function poseParams(s, ph, u) {                 // side view, facing +x; angles in rad from straight down (legs/arms), trunk from vertical
  const walk = (amp, lean = 0.08) => ({trunk: lean, head: 0, L: {th: amp * Math.sin(ph), kn: Math.max(0, -Math.cos(ph)) * amp * 1.3}, R: {th: -amp * Math.sin(ph), kn: Math.max(0, Math.cos(ph)) * amp * 1.3},
    aL: {sh: -amp * 0.9 * Math.sin(ph), el: 0.3}, aR: {sh: amp * 0.9 * Math.sin(ph), el: 0.3}, sup: 'feet'});
  const stand = {trunk: 0.02 * Math.sin(ph * 0.3), head: 0, L: {th: 0.05, kn: 0.02}, R: {th: -0.05, kn: 0.02}, aL: {sh: 0.05, el: 0.15}, aR: {sh: -0.05, el: 0.15}, sup: 'feet'};
  const sp = clamp(s.v / 1.3, 0, 1.2), A = 0.55 * sp;
  switch (s.act) {
    case 'pause': case 'hidden': case 'stand_on': case 'stand': return stand;
    case 'sit': return {trunk: -0.05, head: 0.1, L: {th: 1.5, kn: 1.5}, R: {th: 1.45, kn: 1.45}, aL: {sh: 0.5, el: 0.9}, aR: {sh: 0.45, el: 0.9}, sup: 'hip', hipH: 0.45};
    case 'sit_edge': return {trunk: 0.05, head: 0.15, L: {th: 1.5, kn: 1.5 + 0.2 * Math.sin(ph)}, R: {th: 1.5, kn: 1.4}, aL: {sh: -0.3, el: 0.2}, aR: {sh: -0.3, el: 0.2}, sup: 'hip', hipH: 0};
    case 'sit_floor': return {trunk: -0.35, head: 0.2, L: {th: 1.55, kn: 0.1}, R: {th: 1.5, kn: 0.6}, aL: {sh: -0.6, el: 0}, aR: {sh: -0.6, el: 0}, sup: 'all'};
    case 'sit_down': case 'stand_up': return {trunk: 0.35, head: 0, L: {th: 0.8, kn: 1.2}, R: {th: 0.8, kn: 1.2}, aL: {sh: 0.6, el: 0.3}, aR: {sh: 0.6, el: 0.3}, sup: 'feet'};
    case 'lean': return {trunk: -0.22, head: -0.1, L: {th: 0.3, kn: 0.05}, R: {th: 0.25, kn: 0.05}, aL: {sh: 0.3, el: 1.9}, aR: {sh: 0.35, el: 1.9}, sup: 'feet'};
    case 'touch': return {trunk: 0.12, head: 0.1, L: {th: 0.15, kn: 0.05}, R: {th: -0.1, kn: 0.05}, aL: {sh: 1.45 + 0.08 * Math.sin(ph), el: 0.05}, aR: {sh: 0.1, el: 0.2}, sup: 'feet'};
    case 'push': return {trunk: 0.4, head: 0.1, L: {th: 0.35, kn: 0.4}, R: {th: -0.5, kn: 0.05}, aL: {sh: 1.5, el: 0.15}, aR: {sh: 1.55, el: 0.15}, sup: 'feet'};
    case 'reach': return {trunk: -0.05, head: -0.3, L: {th: 0.05, kn: 0}, R: {th: -0.15, kn: 0}, aL: {sh: 2.6, el: 0.05}, aR: {sh: 1.2, el: 0.3}, sup: 'feet', toes: 0.06};
    case 'reach_up': return {trunk: -0.08, head: -0.5, L: {th: 0, kn: 0}, R: {th: 0, kn: 0}, aL: {sh: 3.0, el: 0}, aR: {sh: 2.9, el: 0.05}, sup: 'feet', toes: 0.08};
    case 'climb': case 'ramp_up': case 'step_onto': return {...walk(0.5, 0.22), L: {th: 0.6 + 0.4 * Math.sin(ph), kn: 0.9 + 0.5 * Math.max(0, Math.sin(ph))}, R: {th: -0.15, kn: 0.1}};
    case 'descend': case 'ramp_down': case 'step_down': return {...walk(0.45, -0.06), L: {th: 0.35 + 0.3 * Math.sin(ph), kn: 0.2}, R: {th: -0.1, kn: 0.6 + 0.4 * Math.max(0, Math.sin(ph))}};
    case 'balance': return {trunk: 0.15 + 0.08 * Math.sin(ph * 0.5), head: 0, L: {th: 0, kn: 0.05}, R: {th: -1.1, kn: 0.1}, aL: {sh: 1.6, el: 0}, aR: {sh: -1.5, el: 0}, sup: 'feet'};
    case 'jump': { const j = Math.abs(Math.sin(ph * 0.8)); return {trunk: 0.1, head: 0, L: {th: 0.5 * j, kn: 1.1 * j}, R: {th: 0.6 * j, kn: 1.2 * j}, aL: {sh: 2.6 * j, el: 0.1}, aR: {sh: 2.5 * j, el: 0.1}, sup: 'feet', lift: 0.45 * j}; }
    case 'crouch': return {trunk: 0.55, head: 0.2, L: {th: 1.3, kn: 2.4}, R: {th: 1.2, kn: 2.3}, aL: {sh: 0.8, el: 0.6}, aR: {sh: 0.7, el: 0.6}, sup: 'feet'};
    case 'kneel': return {trunk: 0.05, head: 0.1, L: {th: 1.4, kn: 1.45}, R: {th: 0.05, kn: 1.55}, aL: {sh: 0.2, el: 0.3}, aR: {sh: 0.1, el: 0.3}, sup: 'all'};
    case 'crawl': return {trunk: 1.45, head: -1.0, L: {th: 1.5 + 0.25 * Math.sin(ph), kn: 1.55}, R: {th: 1.5 - 0.25 * Math.sin(ph), kn: 1.55}, aL: {sh: 1.6 - 0.3 * Math.sin(ph), el: 0}, aR: {sh: 1.6 + 0.3 * Math.sin(ph), el: 0}, sup: 'all'};
    case 'duck': return {...walk(0.35, 0.75), head: -0.6, L: {th: 0.5 + 0.3 * Math.sin(ph), kn: 0.9}, R: {th: 0.5 - 0.3 * Math.sin(ph), kn: 0.9}};
    case 'floorwork': return {trunk: 1.5 + 0.1 * Math.sin(ph * 0.4), head: -1.2, L: {th: 1.6, kn: 0.2 + 0.6 * Math.max(0, Math.sin(ph * 0.4))}, R: {th: 1.55, kn: 0.1}, aL: {sh: 2.9, el: 0}, aR: {sh: 2.7, el: 0.2}, sup: 'all'};
    case 'controlled_fall': { const k = clamp(u, 0, 1); return {trunk: 1.4 * k, head: -0.3 * k, L: {th: 1.4 * k, kn: 1.4 * k}, R: {th: 1.0 * k, kn: 1.6 * k}, aL: {sh: 1.2 * k, el: 0.2}, aR: {sh: 1.0 * k, el: 0.2}, sup: 'all'}; }
    case 'contract': return {trunk: 0.6, head: 0.6, L: {th: 0.6, kn: 1.1}, R: {th: 0.5, kn: 1.0}, aL: {sh: 0.4, el: 2.5}, aR: {sh: 0.35, el: 2.5}, sup: 'feet'};
    case 'extend': return {trunk: -0.12, head: -0.25, L: {th: 0.15, kn: 0}, R: {th: -0.35, kn: 0}, aL: {sh: 2.5 + 0.1 * Math.sin(ph), el: 0}, aR: {sh: -2.4, el: 0}, sup: 'feet', toes: 0.07};
    case 'bend': return {trunk: 1.15, head: 0.3, L: {th: 0.05, kn: 0}, R: {th: -0.05, kn: 0}, aL: {sh: 0.05, el: 0}, aR: {sh: 0.1, el: 0}, sup: 'feet'};
    case 'twist': case 'rotate': case 'spiral': return {...(s.act === 'spiral' ? walk(A, 0.05) : stand), aL: {sh: 1.4 * Math.cos(ph * 0.6), el: 0.1}, aR: {sh: -1.4 * Math.cos(ph * 0.6), el: 0.1}, rotView: Math.cos(ph * 0.6)};
    case 'swing': return {...stand, aL: {sh: 1.8 * Math.sin(ph), el: 0.1}, aR: {sh: 1.8 * Math.sin(ph), el: 0.1}, trunk: 0.15 * Math.sin(ph)};
    case 'undulate': return {...stand, trunk: 0.25 * Math.sin(ph * 0.6), head: -0.3 * Math.sin(ph * 0.6), L: {th: 0.2 * Math.sin(ph * 0.6), kn: 0.3}, R: {th: 0.2 * Math.sin(ph * 0.6), kn: 0.3}, aL: {sh: 1 + 0.5 * Math.sin(ph * 0.6 + 1), el: 0.6}, aR: {sh: 0.8, el: 0.6}};
    case 'wrap': case 'circle': return {...walk(A * 0.8, -0.05), aL: {sh: 1.1, el: 1.3}, aR: {sh: s.act === 'wrap' ? 1.2 : -0.4 * Math.sin(ph), el: s.act === 'wrap' ? 1.3 : 0.3}};
    case 'pass_through': return {...walk(A, 0.12), aL: {sh: 1.35, el: 0.25}, aR: {sh: 1.2, el: 0.35}};
    case 'move_over': return {...walk(0.6, 0.15), L: {th: 1.1, kn: 1.4}, R: {th: -0.2, kn: 0.1}};
    case 'move_behind': case 'reveal': return {...walk(A * 0.8, 0.18), head: 0.35};
    case 'walk_under': return {...walk(A, 0.05), head: -0.4};
    case 'run': return {...walk(Math.max(A, 0.85), 0.22), aL: {sh: -0.9 * Math.sin(ph), el: 1.4}, aR: {sh: 0.9 * Math.sin(ph), el: 1.4}};
    case 'step': { const q = walk(0.28, 0.06); return {...q, head: 0.2, L: {th: q.L.th, kn: q.L.kn + 0.25}, R: {th: q.R.th, kn: q.R.kn + 0.25}, aL: {sh: 0.25, el: 0.5}, aR: {sh: 0.25, el: 0.5}}; }
    case 'orient': return {...stand, head: 0.15, aL: {sh: 0.5, el: 0.6}, aR: {sh: 0.3, el: 0.5}, rotView: Math.cos(ph * 0.6)};
    default: return walk(A);
  }
}
function skeleton(q) {
  const S2 = SEG, add = (a, ang, l) => [a[0] + Math.sin(ang) * l, a[1] - Math.cos(ang) * l], J = {hip: [0, 0]};
  J.neck = [Math.sin(q.trunk) * S2.T, Math.cos(q.trunk) * S2.T]; J.head = [J.neck[0] + Math.sin(q.trunk + q.head) * 0.14, J.neck[1] + Math.cos(q.trunk + q.head) * 0.14];
  for (const s of ['L', 'R']) { J['k' + s] = add(J.hip, q[s].th, S2.TH); J['f' + s] = add(J['k' + s], q[s].th - q[s].kn, S2.SH); }
  const rv = q.rotView ?? 1; for (const s of ['L', 'R']) { const a = q['a' + s]; J['e' + s] = add(J.neck, a.sh, S2.UA * (s === 'L' ? 1 : Math.abs(rv) * 0.6 + 0.4)); J['h' + s] = add(J['e' + s], a.sh + a.el, S2.FA); }
  let base;                                        // ground contact: feet / any body part / hip on a seat
  if (q.sup === 'hip') base = -q.hipH; else if (q.sup === 'all') base = Math.min(...Object.values(J).map(p => p[1])); else base = Math.min(J.fL[1], J.fR[1]) - (q.toes || 0);
  const lift = q.lift || 0; for (const k in J) J[k] = [J[k][0], J[k][1] - base + lift];
  return J;
}
function drawSimPose(c, r, i, color) {
  const [x, w, h] = fit(c), s = r.samples[i], u = (() => { let j = i; while (j > 0 && r.samples[j - 1].act === s.act) j--; let k = i; while (k < r.samples.length - 1 && r.samples[k + 1].act === s.act) k++; return (i - j) / Math.max(1, k - j); })();
  const ph = (r.cum[i] / 1.2 + s.t * (s.v < 0.05 ? 1.6 : 0)) * 2 * Math.PI / 1.2, q = poseParams(s, ph, u), J = skeleton(q);
  const sc = h / 2.9, gx = w * 0.45, gy = h - 16 - Math.min(s.z || 0, 1.4) * sc, pt = p => [gx + p[0] * sc, gy - p[1] * sc];
  const el = S.elements.find(e => e.id === s.inf), fp = el ? SUB(el.type).footprint : null;
  // level + element prop (interpretive scale)
  x.fillStyle = '#2a2d33'; if (s.z) x.fillRect(0, gy, w, Math.min(s.z, 1.4) * sc); x.strokeStyle = '#555'; x.lineWidth = 1; x.beginPath(); x.moveTo(0, gy); x.lineTo(w, gy); x.stroke();
  x.strokeStyle = el ? colOf(el.type) : '#555'; x.fillStyle = (el ? colOf(el.type) : '#555') + '55'; x.lineWidth = 2;
  if (fp && /sit/.test(s.act) && ['chair', 'stool', 'bench', 'table'].includes(fp)) { const sh = el.topH * sc; x.fillRect(gx - 0.25 * sc, gy - sh, 0.5 * sc, 5); x.beginPath(); x.moveTo(gx - 0.22 * sc, gy); x.lineTo(gx - 0.22 * sc, gy - sh); x.moveTo(gx + 0.22 * sc, gy); x.lineTo(gx + 0.22 * sc, gy - sh); if (fp === 'chair') { x.moveTo(gx - 0.25 * sc, gy - sh); x.lineTo(gx - 0.3 * sc, gy - sh - 0.45 * sc); } x.stroke(); }
  if (s.clear && s.clear > 0 && s.clear < 3) { const cy = gy - s.clear * sc; x.fillRect(0, cy - 6, w, 6); x.fillStyle = '#9a978f'; x.font = '10px Consolas'; x.fillText(`clearance ${(+s.clear).toFixed(2)} m`, 6, cy - 9); }
  if (fp && /climb|descend|ramp|step_onto|step_down/.test(s.act)) { for (let k = 0; k < 5; k++) { const yy = gy + (k - 2) * 0.17 * sc * (/descend|down/.test(s.act) ? -1 : 1); x.strokeRect(gx + (k - 2) * 0.28 * sc, yy, 0.28 * sc, 2); } }
  if (fp && /lean|touch|push|hidden/.test(s.act)) { const xx = s.act === 'lean' ? gx - 0.35 * sc : gx + 0.75 * sc; if (fp === 'curtain' || fp === 'membrane') { x.setLineDash([3, 3]); } x.beginPath(); x.moveTo(xx, gy); x.lineTo(xx, gy - 2.2 * sc); x.stroke(); x.setLineDash([]); }
  if (s.act === 'pass_through') { x.setLineDash([3, 3]); x.beginPath(); x.moveTo(gx + 0.1 * sc, gy); x.lineTo(gx + 0.1 * sc, gy - 2.3 * sc); x.stroke(); x.setLineDash([]); }
  const limb = (a, b, lw, col) => { x.strokeStyle = col; x.lineWidth = lw; x.beginPath(); x.moveTo(...pt(J[a])); x.lineTo(...pt(J[b])); x.stroke(); }; x.lineCap = 'round';
  limb('hip', 'kR', 5, color + '88'); limb('kR', 'fR', 5, color + '88'); limb('neck', 'eR', 4, color + '88'); limb('eR', 'hR', 4, color + '88');
  limb('hip', 'neck', 6, color); limb('hip', 'kL', 5, color); limb('kL', 'fL', 5, color); limb('neck', 'eL', 4, color); limb('eL', 'hL', 4, color);
  const [hx, hy] = pt(J.head); x.fillStyle = color; x.beginPath(); x.arc(hx, hy, 0.11 * sc, 0, 7); x.fill();
  x.fillStyle = '#ff6f91'; x.font = 'bold 10px Consolas'; x.fillText(r.persona === 'choreo' ? `LOCOMOTION · ${s.mode === 'no compatible segment' ? 'no compatible dataset segment' : 'no dance between fragments'} · simulated` : 'SIMULATED · procedural skeleton · assumed body', 6, 13);
  x.fillStyle = '#e8e6e0'; x.font = 'bold 11px Consolas'; x.fillText(`${s.ia ? termLabel(s.ia) : s.act.replace('_', ' ')}${el ? ' · ' + el.id + ' ' + SUB(el.type).label : ''}`, 6, 27);
  x.fillStyle = '#9a978f'; x.font = '10px Consolas'; x.fillText(`pose ${s.act} · level ${(+s.z || 0).toFixed(2)} m · v ${s.v.toFixed(2)} m/s${s.stim ? ' · stimulus ' + s.stim : ''}`, 6, 40);
  drawOrientation(x, w - 26, 26, s);
}

// ------------------------------------------------------------------ 04 PERFORM: Stimulus → Fragment → Movement timeline
const TL = {hits: []};
function drawTimeline() {
  const c = $('#tline'); if (!c || !c.offsetParent) return; const [x, w, h] = fit(c); TL.hits = [];
  if (!S.runs) { x.fillStyle = '#8b8a85'; x.font = '11px Consolas'; x.fillText('Run the personalities.', 8, 18); return; }
  const ks = RUNKEYS(), T1 = Math.max(...ks.map(k => S.runs[k].samples.at(-1)?.t || 1)), lane = (h - 22) / ks.length, X = t => 6 + (w - 12) * t / T1;
  x.font = '10px Consolas';
  ks.forEach((k, li) => { const r = S.runs[k], y0 = 4 + li * lane, col = runColor(k);
    x.fillStyle = col; x.fillText(runName(k), 6, y0 + 10);
    x.strokeStyle = col + '66'; x.lineWidth = 1; x.beginPath(); x.moveTo(X(0), y0 + lane * 0.62); x.lineTo(X(r.samples.at(-1).t), y0 + lane * 0.62); x.stroke();
    for (const e of r.events) {
      if (e.kind === 'interaction') { const x0 = X(e.t), x1 = Math.max(x0 + 3, X(e.t + (e.dur || 1))), yy = y0 + lane * 0.42, hh = lane * 0.4, elc = colOf(e.type);
        x.fillStyle = elc + (e.role === 'secondary' ? '88' : e.role === 'transition' ? '55' : 'dd'); x.fillRect(x0, yy, x1 - x0, hh);
        if (e.role === 'repeat') { x.strokeStyle = '#fff'; x.setLineDash([2, 2]); x.strokeRect(x0, yy, x1 - x0, hh); x.setLineDash([]); }
        if (x1 - x0 > 26) { x.fillStyle = '#000'; x.fillText(termLabel(e.ia).slice(0, Math.floor((x1 - x0) / 6)), x0 + 2, yy + hh - 3); }
        if (e.stim) { const sx = x0 + 3, sy = yy - 6; if (e.stim.kind === 'light') { x.fillStyle = CH.vocab.light_colours[e.stim.key].hex; x.beginPath(); x.arc(sx, sy, 3, 0, 7); x.fill(); } else { x.fillStyle = '#e8e6e0'; x.fillRect(sx - 3, sy - 3, 6, 6); } }
        TL.hits.push({x0, x1, y0: yy - 9, y1: yy + hh, e}); }
      if (e.kind === 'interrupt') { const xx = X(e.t), yy = y0 + lane * 0.4; x.fillStyle = '#ff4d5e'; x.beginPath(); x.moveTo(xx, yy); x.lineTo(xx - 4, yy - 7); x.lineTo(xx + 4, yy - 7); x.fill(); TL.hits.push({x0: xx - 5, x1: xx + 5, y0: yy - 8, y1: yy, e}); }
      if (e.kind === 'target') { const xx = X(e.t), yy = y0 + lane * 0.62; x.fillStyle = col; x.fillRect(xx - 1, yy - 3, 2, 6); }
    } });
  x.fillStyle = '#8b8a85'; x.fillText(`0 s`, 6, h - 16); x.textAlign = 'right'; x.fillText(`${T1.toFixed(0)} s`, w - 4, h - 16); x.textAlign = 'left';
  x.fillText('● light  ■ sound  ▼ interruption  ▭ movement (colour = type)', 6, h - 4);
}
function bindTimeline() {
  const c = $('#tline'); if (!c || c._b) return; c._b = true;
  c.onclick = ev => { const r = c.getBoundingClientRect(), px = ev.clientX - r.left, py = ev.clientY - r.top, hit = TL.hits.find(q => px >= q.x0 && px <= q.x1 && py >= q.y0 && py <= q.y1);
    if (!hit) return; const e = hit.e;
    $('#tlInfo').innerHTML = e.kind === 'interrupt' ? `<b style="color:${runColor(e.who)}">${runName(e.who)}</b> t ${e.t} s · interrupted at ${e.el} → ${e.to} (${esc(e.reason)})`
      : `<b style="color:${runColor(e.who)}">${runName(e.who)}</b> t ${e.t} s · ${e.stim ? `<b>${e.stim.id}</b> ${e.stim.kind} ${e.stim.key} →` : 'no active stimulus →'} <b>${e.el}</b> ${SUB(e.type).label} (${e.frag}) → <b>${termLabel(e.ia)}</b> · ${e.role} · ${e.dur ?? '—'} s · stimulus fit ${e.fit} · visit ${e.visit}`; };
}
