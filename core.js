/* The rules of the game: towns, tracks, people, money and time. Nothing here draws, so it can also run while the game is closed. */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
const hash = (x, y = 0, s = 0) => { const n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return n - Math.floor(n); };
const TOWNS = TOWN_DATA.split('|').map((s, i) => { const [name, st, pop, x, y, land] = s.split(';'); return { i, name, st, pop: +pop, x: +x, y: +y, land, size: Math.log10(+pop) - 4.5, next: [] }; });
const TRACKS = TRACK_DATA.split(' ').map(s => { const [a, b, mi, sea] = s.split(',').map(Number), t = { a, b, mi, sea: !!sea }; TOWNS[a].next.push({ to: b, t }); TOWNS[b].next.push({ to: a, t }); return t; });
const STATES = {}; for (const t of TOWNS) (STATES[t.st] ||= []).push(t.i);
const milesTo = (a, b) => { const A = TOWNS[a], B = TOWNS[b], d = Math.hypot(A.x - B.x, A.y - B.y); return A.st === 'AK' || B.st === 'AK' || A.st === 'HI' || B.st === 'HI' ? Math.max(d, 900) : d; };

/* ---------- what you can buy ---------- */
const CARS = { // seats, price, how much everyone's fare goes up
  coach: { name: 'Coach', seats: 12, price: 500, up: .04, max: 6, text: 'Plush seats and big windows.' },
  diner: { name: 'Dining car', seats: 8, price: 1800, up: .15, text: 'Pancakes, pie and white tablecloths.' },
  sleeper: { name: 'Sleeping car', seats: 8, price: 7000, up: .15, text: 'Bunks with quilts and curtains.' },
  library: { name: 'Library car', seats: 7, price: 26000, up: .16, text: 'Shelves to the ceiling and a rolling ladder.' },
  arcade: { name: 'Game room', seats: 8, price: 80000, up: .16, text: 'Pinball, claw machine and air hockey.' },
  garden: { name: 'Greenhouse car', seats: 7, price: 240000, up: .17, text: 'Orange trees under a glass roof.' },
  jazz: { name: 'Jazz lounge', seats: 9, price: 700000, up: .17, text: 'A piano, a bass and low lights.' },
  cinema: { name: 'Movie car', seats: 10, price: 2.2e6, up: .18, text: 'Red seats and a silver screen.' },
  dome: { name: 'Sky dome', seats: 9, price: 7e6, up: .18, text: 'Sit up top under the glass.' },
  aqua: { name: 'Aquarium car', seats: 7, price: 2.2e7, up: .2, text: 'Reef fish, a sea turtle and one shy shark.' },
  lodge: { name: 'Fireside lodge', seats: 8, price: 7e7, up: .2, text: 'Log walls, a stone hearth and cocoa.' },
  spa: { name: 'Bathhouse car', seats: 6, price: 2.2e8, up: .22, text: 'Hot tubs and very fluffy towels.' },
  disco: { name: 'Disco car', seats: 10, price: 7e8, up: .22, text: 'A floor that lights up under your feet.' },
  stars: { name: 'Star car', seats: 8, price: 2.2e9, up: .25, text: 'A planetarium, with a real telescope.' }
};
const ENGINES = [['Little Switcher', 1, 0], ['Prairie Mail', 1.25, 5000], ['Big Diesel', 1.55, 110000], ['Silver Streamliner', 1.95, 2e6], ['Blue Lightning', 2.5, 4e7], ['Star Bullet', 3.2, 9e8]].map(([name, speed, price]) => ({ name, speed, price }));
const AWAY = [4, 8, 12, 24, 48], DECOR = ['Plain', 'String lights', 'Rugs and plants', 'Framed pictures', 'Gold and crystal', 'Resident cat'];
const fresh = () => ({ v: 1, cash: 0, earned: 0, rides: 0, stops: 0, miles: 0, cars: [{ t: 'coach', lv: 0 }], engine: 0, posters: 0, crew: 0, seen: {}, last: {}, pax: [], at: 0, to: null, mode: 'stop', start: Date.now(), dur: 9000, path: [], goal: null, off: [], on: [], sound: 1, id: 1 });
let S = fresh();
const seats = () => S.cars.reduce((n, c) => n + CARS[c.t].seats, 0), statesDone = () => Object.keys(STATES).filter(s => STATES[s].every(i => S.seen[i])).length;
let doneCache = [-1, 0]; const doneN = () => { const n = Object.keys(S.seen).length; if (doneCache[0] !== n) doneCache = [n, statesDone()]; return doneCache[1]; };
const fareUp = () => S.cars.reduce((m, c) => m * (1 + CARS[c.t].up + (c.t === 'coach' ? .02 : .05) * c.lv), 1) * (1 + .05 * doneN());
const carPrice = t => Math.round(CARS[t].price * (t === 'coach' ? 6 ** (S.cars.filter(c => c.t === 'coach').length - 1) : 1)), decorPrice = c => Math.round(Math.max(700, CARS[c.t].price * .45) * 2.1 ** c.lv), posterPrice = () => Math.round(1500 * 3.6 ** S.posters), crewPrice = () => [4000, 9e4, 3e6, 1e8][S.crew];
const owned = t => S.cars.filter(c => c.t === t).length, CARLIST = Object.keys(CARS), nextCar = () => CARLIST.find(t => t !== 'coach' && !owned(t));
const speed = () => ENGINES[S.engine].speed, legTime = t => (11 + 1.15 * t.mi ** .75) / speed() * 1000, STOPTIME = 9000;
const fareFor = (a, b) => 4 + .9 * milesTo(a, b) ** .7;

/* ---------- people ---------- */
const crowdAt = i => { const t = TOWNS[i], ago = S.last[i] ? (S.clock - S.last[i]) / 1000 : 1e9; return Math.round((5 + 9 * t.size + rnd(0, 4)) * (1 + .22 * S.posters) * clamp(ago / 900, .15, 1)); };
function whereTo(a) { // most people go to the next few towns, some go far
  const far = Math.random(), r = far < .82 ? rnd(20, 110) : far < .985 ? rnd(110, 320) : rnd(400, 1500); let best = null, bs = -1; for (let i = 0; i < 14; i++) { const j = i < 5 ? walk(a, 1 + Math.floor(rnd(1, 7))) : Math.floor(Math.random() ** 1.5 * TOWNS.length); if (j === a) continue; const s = (1 + TOWNS[j].size) * rnd(.6, 1) / (1 + Math.abs(milesTo(a, j) - r) / 60); if (s > bs) { bs = s; best = j; } } return best ?? TOWNS[a].next[0].to;
}
function walk(a, n) { let p = -1; while (n--) { const l = TOWNS[a].next.filter(e => e.to !== p && !e.t.sea); if (!l.length) break; p = a; a = pick(l).to; } return a; }
function freeSpots() { const used = new Set(S.pax.map(p => p.c + ',' + p.s)), l = []; S.cars.forEach((c, i) => { for (let s = 0; s < CARS[c.t].seats; s++) if (!used.has(i + ',' + s)) l.push([i, s]); }); return l; }

/* ---------- finding the way ---------- */
function ways(a) { // quickest time to every town
  const D = new Float64Array(TOWNS.length).fill(1e18), from = new Int16Array(TOWNS.length).fill(-1), H = [[0, a]]; D[a] = 0; const push = v => { let i = H.push(v) - 1; while (i) { const p = i - 1 >> 1; if (H[p][0] <= v[0]) break; H[i] = H[p]; i = p; } H[i] = v; }, pop = () => { const top = H[0], v = H.pop(); if (H.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= H.length) break; if (c + 1 < H.length && H[c + 1][0] < H[c][0]) c++; if (H[c][0] >= v[0]) break; H[i] = H[c]; i = c; } H[i] = v; } return top; };
  while (H.length) { const [d, n] = pop(); if (d > D[n]) continue; for (const e of TOWNS[n].next) { const q = d + legTime(e.t) + STOPTIME; if (q < D[e.to]) { D[e.to] = q; from[e.to] = n; push([q, e.to]); } } } return { D, from };
}
const pathTo = (w, a, b) => { const p = []; while (b !== a && b >= 0) { p.unshift(b); b = w.from[b]; } return p; };
function nextPlace(from) { // where to go after the stops already planned: people who have waited longest, then new towns, then places not seen for a while
  const w = ways(from), soon = new Set(S.path), f = fareUp(), V = new Float64Array(TOWNS.length); let old = null; for (const p of S.pax) if (!soon.has(p.to) && p.to !== from) { V[p.to] += p.fare * 1.5; if (p.t < S.clock - 15e5 && (!old || p.t < old.t)) old = p; } if (old) return pathTo(w, from, old.to);
  let b = -1, bs = -1; for (let i = 0; i < TOWNS.length; i++) { if (i === from || soon.has(i) || i === S.at) continue; const v = V[i] + f * (S.seen[i] ? 5 * (1 + TOWNS[i].size) * clamp((S.clock - (S.last[i] || 0)) / 108e5, 0, 1) : 20), q = v / (w.D[i] + 25000) * (.8 + hash(i, S.stops) * .4); if (q > bs) { bs = q; b = i; } } return b < 0 ? [pick(TOWNS[from].next).to] : pathTo(w, from, b);
}
function plan() { // keeps at least seven stops on the timetable, so people know where the train is going
  if (S.goal === S.at) S.goal = null; if (S.goal != null && !S.path.includes(S.goal)) S.path = pathTo(ways(S.at), S.at, S.goal); let n = 0; while (S.path.length < 7 && n++ < 9) S.path.push(...nextPlace(S.path.at(-1) ?? S.at));
}

/* ---------- time ---------- */
const newTownGift = i => Math.round((30 + 45 * TOWNS[i].size) * fareUp());
function arrive() { // drop people off, let new ones on
  const a = S.at, f = []; let sum = 0; S.stops++; const off = S.pax.filter(p => p.to === a); S.pax = S.pax.filter(p => p.to !== a); for (const p of off) sum += p.fare; sum = Math.round(sum); S.rides += off.length; let gift = 0, state = null; if (!S.seen[a]) { S.seen[a] = 1; gift = newTownGift(a); if (STATES[TOWNS[a].st].every(i => S.seen[i])) state = TOWNS[a].st; } S.cash += sum + gift; S.earned += sum + gift; S.path[0] === a && S.path.shift(); S.off = off.slice(0, 24).map(p => ({ look: p.look, c: p.c })); S.lastPay = { sum, gift, n: off.length, state };
  if (S.goal === a) S.goal = null; plan(); board(); S.last[a] = S.clock; return S.lastPay;
}
const lookAt = (a, i) => Math.floor(hash(a, i, 3) * 60);
function board() { // most people ride a few stops down the line; about one in seven is going somewhere far
  const a = S.at, spots = freeSpots(), f = fareUp(), n = Math.min(crowdAt(a), spots.length), route = S.path.filter((t, i) => t !== a && i < 7 && S.path.indexOf(t) === i), W = route.map((t, i) => (1 + TOWNS[t].size) / (1.5 + i)), all = W.reduce((x, y) => x + y, 0); let far = S.pax.filter(p => !S.path.includes(p.to)).length; S.on = [];
  for (let i = 0; i < n; i++) { let to = null; if (route.length && (Math.random() < .86 || far > seats() * .22)) { let q = Math.random() * all, k = 0; while (k < W.length - 1 && (q -= W[k]) > 0) k++; to = route[k]; } else { to = whereTo(a); far++; } const [c, s] = spots.splice(Math.floor(Math.random() * spots.length), 1)[0], p = { id: S.id++, to, from: a, t: S.clock, fare: +(fareFor(a, to) * f).toFixed(1), look: lookAt(a, i), c, s }; S.pax.push(p); S.on.push(p.id); }
}
function mingle() { const l = freeSpots().filter(([c]) => S.cars[c].t !== 'coach'); for (const p of S.pax) if (l.length && Math.random() < .16) { const [c, s] = l.splice(Math.floor(Math.random() * l.length), 1)[0]; l.push([p.c, p.s]); p.c = c; p.s = s; } } // people like to look around, too
const legOf = (a, b) => TOWNS[a].next.find(e => e.to === b)?.t;
// moves the game forward to `now`; calls `on` for each event
function advance(now, on) {
  let n = 0; while (now >= S.start + S.dur && n++ < 30000) { S.clock = S.start + S.dur; if (S.mode === 'stop') { S.on = []; S.off = []; mingle(); plan(); S.to = S.path[0]; S.mode = 'run'; S.start = S.clock; S.dur = legTime(legOf(S.at, S.to)); on?.('go'); } else { S.miles += legOf(S.at, S.to).mi; S.from = S.at; S.at = S.to; S.to = null; S.path.shift(); S.mode = 'stop'; S.start = S.clock; S.dur = STOPTIME; const p = arrive(); on?.('stop', p); } } S.clock = now; return n;
}
function awayTime(now) { // the train keeps going for a few hours after you leave, then waits
  const gone = now - (S.saved || now); if (gone < 0) { S.start += gone; for (const i in S.last) S.last[i] += gone; return null; } const cap = AWAY[S.crew] * 36e5; if (gone < 60000) return null; const b = { earned: S.earned, rides: S.rides, stops: S.stops, seen: Object.keys(S.seen).length }, end = now - Math.max(0, gone - cap); advance(end); if (end < now) { const d = now - end; S.start += d; for (const i in S.last) S.last[i] += d; for (const p of S.pax) p.t += d; } S.clock = now; return { gone, capped: gone > cap, cash: S.earned - b.earned, rides: S.rides - b.rides, stops: S.stops - b.stops, seen: Object.keys(S.seen).length - b.seen };
}
const pay = n => S.cash >= n && ((S.cash -= n), true);
function buyCar(t) { const c = CARS[t]; if (t === 'coach' ? owned(t) >= c.max : owned(t) || t !== nextCar()) return false; if (!pay(carPrice(t))) return false; S.cars.push({ t, lv: 0 }); return true; }
function start(i) { S = fresh(); S.at = i; S.clock = S.start = Date.now(); S.seen[i] = 1; plan(); board(); S.last[i] = S.clock; }
function check(o) { // makes sure a saved game is safe to use
  if (!o || typeof o !== 'object' || !Number.isFinite(o.cash) || !Array.isArray(o.cars)) return null; const s = { ...fresh(), ...o }; s.cars = s.cars.filter(c => c && CARS[c.t]).map(c => ({ t: c.t, lv: clamp(c.lv | 0, 0, 5) })); if (!s.cars.length) s.cars = [{ t: 'coach', lv: 0 }]; for (const k of ['earned', 'rides', 'stops', 'miles']) if (!Number.isFinite(s[k])) s[k] = 0; s.engine = clamp(s.engine | 0, 0, 5); s.crew = clamp(s.crew | 0, 0, 4); s.posters = clamp(s.posters | 0, 0, 12); if (!TOWNS[s.at]) s.at = 0; s.pax = (Array.isArray(s.pax) ? s.pax : []).filter(p => p && TOWNS[p.to] && Number.isFinite(p.fare) && s.cars[p.c] && p.s < CARS[s.cars[p.c].t].seats); if (!Number.isFinite(s.start) || !Number.isFinite(s.dur)) { s.start = Date.now(); s.dur = STOPTIME; s.mode = 'stop'; } if (s.mode === 'run' && !legOf(s.at, s.to)) { s.mode = 'stop'; s.to = null; } if (!Array.isArray(s.path)) s.path = []; if (!Number.isFinite(s.clock)) s.clock = Date.now(); for (const k of ['on', 'off']) if (!Array.isArray(s[k])) s[k] = []; for (const k of ['seen', 'last']) if (!s[k] || typeof s[k] !== 'object') s[k] = {}; if (s.goal != null && !TOWNS[s.goal]) s.goal = null; { let a = s.at; const k = s.path.findIndex(b => { const bad = !TOWNS[b] || !legOf(a, b); a = b; return bad; }); if (k >= 0) s.path.length = k; if (s.mode === 'run' && s.path[0] !== s.to) s.path = [s.to]; } return s;
}
