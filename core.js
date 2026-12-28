/* The rules. No drawing in here, so a test can play the game without a screen. */
let S = null, say = () => {}, pop = () => {}, ask = () => {}; // the screen swaps these for real ones
const rnd = (a = 1, b = 0) => b + Math.random() * (a - b), pick = a => a[Math.floor(Math.random() * a.length)], clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const KINDS = ['food', 'water', 'coal', 'scrap', 'gears', 'meds'];
const LOCO = { name: 'The Emberline', rows: 1, cols: 1 };
ROOMS.engine = { name: 'Furnace room', skill: 'fix', text: 'A good stoker saves coal and makes the train faster.' };
const NEEDS = { lounge: 7, clinic: 7, turret: 8, radio: 9 }; // how many people before a room is offered
const wag = c => c.w === 'loco' ? LOCO : WAGONS[c.w];
const perk = k => S.cars.some(c => c.w !== 'loco' && WAGONS[c.w].perk === k), part = k => !!S.parts[k];
const each = f => S.cars.forEach((c, i) => c.r.forEach((r, j) => r && f(r, i, j)));
const count = k => { let n = 0; each(r => { if (r.k === k) n++; }); return n; };
const sumLv = k => { let n = 0; each(r => { if (r.k === k) n += r.lv; }); return n; };
const cap = k => k === 'gears' || k === 'meds' ? 99 : (k === 'scrap' ? 240 : 100) + 60 * sumLv('store') + (perk('cap') ? 60 : 0) + 15 * (S.cars.length - 2);
const beds = () => 4 + 4 * count('bunk') + 2 * (sumLv('bunk') - count('bunk'));
const by = id => S.people.find(p => p.id === id), adult = p => p.age >= 18, home = p => !p.out, able = p => adult(p) && p.hp > 0 && !p.out;
const inRoom = (i, j) => S.people.filter(p => p.at && p.at[0] === i && p.at[1] === j);
const seats = r => r.lv + 1, isWork = r => r && ROOMS[r.k].skill;
const day = () => Math.floor(S.t / 60) + 1, city = () => CITIES[S.at];
const lit = () => S.beacons.length;
const mood = () => S.people.length ? S.people.reduce((a, p) => a + p.mood, 0) / S.people.length : 50;

function person(o = {}) {
  const used = new Set(S ? S.people.map(p => p.n) : []), free = NAMES.filter(n => !used.has(n)), top = part0('whistle') ? 3 : 0, best = pick(Object.keys(SKILLS));
  const sk = {}; for (const k in SKILLS) sk[k] = 1 + Math.floor(rnd(3)) + (k === best ? 2 : 0) + (top && k === best ? top : 0);
  return Object.assign({ id: S ? ++S.ids : 0, n: free.length ? pick(free) : pick(NAMES) + ' ' + (S.ids % 90 + 2), age: Math.floor(rnd(46, 19)), sk, xp: 0, trait: pick(Object.keys(TRAITS)), hp: 100, mood: 65, at: null, mate: 0, folk: [], skin: Math.floor(rnd(6)), hair: Math.floor(rnd(6)), cut: Math.floor(rnd(5)), coat: Math.floor(rnd(8)), out: 0 }, o);
}
const part0 = k => S && S.parts[k];
function start() {
  S = { v: 2, ids: 0, t: 0, at: 'ny', to: 'ch', gone: 0, miles: 0, route: [], items: [], itemIn: 4, grabs: 0, total: 0, food: 60, water: 60, coal: 70, scrap: 70, gears: 1, meds: 2, cars: [{ w: 'loco', r: [room('engine')] }, { w: 'freight', r: [room('green'), room('melt'), room('coal'), room('bunk')] }], people: [], pets: [], parts: {}, beacons: [], seen: ['ny'], found: [], goal: 0, ev: 50, raidIn: 260, stormIn: 200, storm: 0, bond: {}, due: [], wait: 0, knock: 150, born: 0, grown: 0, beaten: 0, lost: [], queue: [], tale: [], stops: 1, saved: Date.now() };
  S.miles = milesOf('ny', 'ch'); const ps = [{ sk: { grow: 5, fix: 1, brave: 2, care: 3 } }, { sk: { grow: 1, fix: 5, brave: 2, care: 2 } }, { sk: { grow: 2, fix: 2, brave: 5, care: 1 } }, { sk: { grow: 2, fix: 3, brave: 2, care: 4 } }, { sk: { grow: 3, fix: 2, brave: 3, care: 2 } }];
  ps.forEach(o => S.people.push(person({ ...o, age: Math.floor(rnd(34, 21)) })));
  note('The Emberline rolled out of New York with five people aboard.');
}
const room = k => ({ k, lv: 1, prog: 0, fire: 0, heat: 0 });
const note = t => { S.tale.unshift([day(), t]); S.tale.length = Math.min(S.tale.length, 80); };
const add = (k, n) => { S[k] = clamp(S[k] + n, 0, cap(k)); };

/* Work */
const zest = p => (.55 + p.mood / 140) * (p.trait === 'early' ? 1.12 : 1) * (p.hp < 35 ? .6 : 1);
const BOOST = { green: 'food', melt: 'water', work: 'scrap' };
function power(r, i, j) {
  const R = ROOMS[r.k]; if (!R.skill) return 0; let w = 0;
  for (const p of inRoom(i, j)) if (able(p)) w += (.4 + .1 * p.sk[R.skill]) * zest(p) * (p.trait === 'cook' && r.k === 'green' ? 1.2 : 1);
  return w * (1 + .3 * (r.lv - 1)) * (part('wind') ? 1.12 : 1) * (BOOST[r.k] && perk(BOOST[r.k]) ? (r.k === 'work' ? 1.3 : 1.25) : 1);
}
const eats = () => S.people.reduce((a, p) => a + (adult(p) ? 1 : .55), 0);
const winter = () => 1 + Math.min(.6, day() * .006) - .07 * lit(); // the cold deepens until the towers are lit
const needFood = () => winter() * eats() * .027, needWater = () => winter() * eats() * .027 * (part('recycle') ? .75 : 1);
const enginePower = () => power(S.cars[0].r[0], 0, 0);
const temp = () => { const a = CITIES[S.at][1], b = S.to ? CITIES[S.to][1] : a, la = S.to ? a + (b - a) * S.gone / S.miles : a; return Math.round(-8 - Math.abs(la) * .62 - (S.storm > 0 ? 24 : 0) + lit() * 4); };
const needCoal = () => (.11 + .017 * S.cars.length) * clamp(.8 + (-temp() - 15) / 90, .7, 1.7) * (part('boiler') ? .75 : 1) * (perk('heat') ? .8 : 1) * (1 - Math.min(.25, enginePower() * .14));
const speed = () => 17 * (1 + Math.min(.6, enginePower() * .25)) * (part('plow') ? 1.15 : 1) * (perk('fast') ? 1.15 : 1) * (S.coal <= 0 ? .3 : 1) * (S.storm > 0 ? .75 : 1);
const makes = k => { let n = 0; each((r, i, j) => { if (ROOMS[r.k].out === k && !r.fire) n += power(r, i, j) * ROOMS[r.k].n / ROOMS[r.k].time; }); return n; };
const roomCost = k => Math.round(ROOMS[k].cost * (1 + .3 * count(k))), upCost = r => ({ scrap: 45 * r.lv, gears: r.lv });
const wagCost = w => w === 'freight' ? { scrap: Math.min(230, 55 + 25 * (S.cars.length - 2)), gears: 0 } : { scrap: WAGONS[w].cost, gears: 2 };
const beaconCost = () => ({ scrap: 50 + 25 * lit(), coal: 40 + 8 * lit(), gears: 2 + lit() });
const afford = c => Object.keys(c).every(k => S[k] >= c[k]), pay = c => { for (const k in c) S[k] -= c[k]; };
const offered = k => k !== 'engine' && (k === 'school' ? S.born > 0 || S.people.some(p => !adult(p)) || count(k) : S.people.length >= (NEEDS[k] || 0) || count(k));

function build(i, j, k) { const c = { scrap: roomCost(k) }; if (!afford(c) || S.cars[i].r[j]) return false; pay(c); S.cars[i].r[j] = room(k); return true; }
function upgrade(i, j) { const r = S.cars[i].r[j], c = upCost(r); if (r.lv >= 3 || !afford(c)) return false; pay(c); r.lv++; return true; }
function scrapRoom(i, j) { const r = S.cars[i].r[j]; if (r.k === 'engine') return false; add('scrap', Math.round(ROOMS[r.k].cost * .5)); inRoom(i, j).forEach(p => p.at = null); S.cars[i].r[j] = null; return true; }
function couple(w) { const c = wagCost(w); if (S.cars.length >= 16 || !afford(c) || (w !== 'freight' && (!S.found.includes(w) || S.cars.some(x => x.w === w)))) return false; pay(c); const W = WAGONS[w]; S.cars.push({ w, r: Array(W.rows * W.cols).fill(null) }); note(`Hooked on a new cart: ${W.name.toLowerCase()}.`); return true; }
function makePart(k) { const c = { scrap: PARTS[k].scrap, gears: PARTS[k].gears }; if (part(k) || !count('work') || !afford(c)) return false; pay(c); S.parts[k] = 1; note(`Built the ${PARTS[k].name.toLowerCase()}.`); return true; }
const tower = () => BEACONS.includes(S.at) && !S.beacons.includes(S.at) && S.gone < S.miles * .6; // close enough to light
function light(paid) { const c = beaconCost(); if (!tower() || (!paid && !afford(c))) return false; if (!paid) pay(c); S.beacons.push(S.at); S.people.forEach(p => p.mood = clamp(p.mood + 25, 0, 100)); note(`Lit the Dawn Tower in ${city()[0]}.`); return true; }
function assign(p, i, j) {
  const r = S.cars[i].r[j]; if (!r || p.out || !adult(p) || !isWork(r)) return false; if (p.at && p.at[0] === i && p.at[1] === j) return true;
  const w = inRoom(i, j); if (w.length >= seats(r)) { const o = w.sort((a, b) => a.sk[ROOMS[r.k].skill] - b.sk[ROOMS[r.k].skill])[0]; o.at = p.at; } p.at = [i, j]; return true;
}
const hurryRisk = r => clamp(.16 + r.heat - .03 * (r.lv - 1), .1, .85);
function hurry(i, j) { const r = S.cars[i].r[j]; if (!ROOMS[r.k].out || r.fire || !inRoom(i, j).some(able)) return null; const bad = Math.random() < hurryRisk(r); r.heat += .14; if (bad) { r.fire = 1; r.prog = 0; inRoom(i, j).forEach(p => hurt(p, 9)); return false; } r.prog = 1; return true; }

/* People */
function hurt(p, n) { if (p.trait === 'tough') n *= .5; p.hp = Math.max(adult(p) ? 0 : 5, p.hp - n); if (p.hp <= 0 && !p.down) { p.down = 75; p.at = null; say(`${p.n} has collapsed. Medicine will save them.`, 'bad', p.id); } }
function heal(p) { if (S.meds < 1 || (p.hp >= 100 && !p.down)) return false; S.meds--; p.hp = Math.min(100, p.down ? 55 : p.hp + 50); p.down = 0; return true; }
function lose(p) {
  if (S.people.filter(q => adult(q) && q !== p).length < 2) { S.people.forEach(q => { q.hp = Math.max(q.hp, 60); q.down = 0; q.out = 0; }); for (const k of ['food', 'water', 'coal']) S[k] = Math.max(S[k], 50); note('A sled patrol found us just in time.'); ask({ t: 'You wake up warm. A sled patrol found the train just in time, filled the tanks and left a note: "Keep going. We are watching for your lights."', o: [['Thank you', null, { mood: 12 }, 'You owe them one.']] }); return; }
  S.people = S.people.filter(q => q !== p); S.lost.push(p.n); S.people.forEach(q => { if (q.mate === p.id) { q.mate = 0; q.mood -= 35; } q.mood = clamp(q.mood - 12, 0, 100); }); note(`We said goodbye to ${p.n}.`); say(`${p.n} did not make it. Everyone gathers to say goodbye.`, 'bad');
}
const kin = (a, b) => a.folk.includes(b.id) || b.folk.includes(a.id) || a.folk.some(x => b.folk.includes(x));
function join(o) { const p = person(o); S.people.push(p); note(`${p.n} joined the train.`); return p; }
function child(o = {}) { const a = {}; for (const k in SKILLS) a[k] = 1; const p = person({ age: 0, sk: a, trait: null, mood: 85, ...o }); S.people.push(p); return p; }
function bairn(a, b) { const p = child({ folk: [a.id, b.id], skin: pick([a.skin, b.skin]), hair: pick([a.hair, b.hair]), gene: Object.keys(SKILLS).sort((x, y) => a.sk[y] + b.sk[y] - a.sk[x] - b.sk[x])[0] }); S.born++; note(`${p.n} was born to ${a.n} and ${b.n}.`); return p; }
const best = (k, who) => who.reduce((m, p) => able2(p) && p.sk[k] > (m ? m.sk[k] : -1) ? p : m, null), able2 = p => adult(p) && p.hp > 0;
const odds = (k, who) => { const p = best(k, who); return clamp(.38 + .075 * (p ? p.sk[k] : 0), .2, .95); };

/* What a choice does. Returns little labels such as "+12 food". */
function give(r, who, bag) {
  const out = []; if (!r) return out; who = who && who.length ? who : S.people.filter(able);
  for (const k in r) { let v = r[k];
    if (KINDS.includes(k)) { if (bag && v > 0) bag[k] = (bag[k] || 0) + v; else add(k, v); out.push(`${v > 0 ? '+' : ''}${v} ${k}`); }
    else if (k === 'mood') { S.people.forEach(p => p.mood = clamp(p.mood + v, 0, 100)); out.push(v > 0 ? 'Everyone is happier' : 'Everyone is sadder'); }
    else if (k === 'hurt') { const p = pick(who); if (p) { hurt(p, v); out.push(`${p.n} is hurt`); } }
    else if (k === 'join' && S.people.length >= beds()) { add('scrap', 15); out.push('No free bed, so they trade you +15 scrap and wave goodbye'); }
    else if (k === 'join') { const p = join(); out.push(`${p.n} joins you`); }
    else if (k === 'kid') { const p = child({ age: 6 }); note(`${p.n}, 6, was found by radio.`); out.push(`${p.n}, age 6, joins you`); }
    else if (k === 'pet') { const left = Object.keys(PETS).filter(x => !S.pets.includes(x)); if (left.length) { const x = pick(left); S.pets.push(x); note(`${PETS[x][0].toUpperCase() + PETS[x].slice(1)} came aboard.`); out.push(`It is ${PETS[x]}!`); S.people.forEach(p => p.mood = clamp(p.mood + 8, 0, 100)); } else { add('scrap', 10); out.push('It brings you +10 scrap'); } }
    else if (k === 'slow') { S.gone = Math.max(0, S.gone - v * 12); out.push('You lose some time'); }
    
  } return out;
}
function choose(ev, n, who, bag) { // returns {text, chips}
  const [, sk, good, gt, bad, bt] = ev.o[n]; const ok = !sk || !bad || Math.random() < odds(sk, who || S.people.filter(able)); return { ok, text: ok ? gt : bt, chips: give(ok ? good : bad, who, bag) };
}
const canPick = o => !o[2] || Object.keys(o[2]).every(k => !KINDS.includes(k) || o[2][k] >= 0 || S[k] >= -o[2][k]);

function learn(p, k, n) { if (p.sk[k] >= 10) return; p.xp += n * (p.trait === 'curious' ? 1.4 : 1); if (p.xp >= 60 + 45 * p.sk[k]) { p.xp = 0; p.sk[k]++; pop('skill', p); } }

/* The train never stops. It follows the route you picked, or finds its own way. */
function pathTo(from, to) { const seen = { [from]: null }, q = [from]; while (q.length) { const c = q.shift(); if (c === to) break; for (const n of near(c)) if (!(n in seen)) { seen[n] = c; q.push(n); } } const p = []; for (let c = to; c && c !== from; c = seen[c]) p.unshift(c); return p; }
function course(c) { if (!CITIES[c] || c === S.to) { S.route = []; return c === S.to; } S.route = pathTo(S.to, c); S.steered = 1; return true; }
function depart() { let n = S.route.shift(); if (!n || !near(S.at).includes(n)) { S.route = []; const o = near(S.at), fresh = o.filter(c => !S.seen.includes(c)), t = BEACONS.filter(b => !S.beacons.includes(b)).map(b => pathTo(S.at, b)).filter(p => p.length).sort((a, b) => a.length - b.length)[0]; n = fresh.length ? pick(fresh) : t ? t[0] : pick(o); } S.to = n; S.gone = 0; S.miles = milesOf(S.at, n); }
function reach() {
  S.total += S.miles; S.at = S.to; S.stops++; const C = city(), first = !S.seen.includes(S.at), g = { gears: (first ? 2 : 1) + (perk('gear') ? 1 : 0) }; if (first) { S.seen.push(S.at); g.meds = 1; S.people.forEach(p => p.mood = clamp(p.mood + 6, 0, 100)); note(`Rolled through ${C[0]} for the first time.`); }
  const chips = give(g).join(' and '); say(`${C[0]}! Someone in ${pick(C[5])} throws you ${chips}.`, 'good'); depart(); if (BEACONS.includes(S.at) && !S.beacons.includes(S.at)) S.queue.unshift({ tower: S.at });
  const w = Object.keys(WAGONS).find(x => WAGONS[x].at === S.at); if (w && !S.found.includes(w)) { S.found.push(w); note(`Spotted something huge under the snow in ${C[0]}: ${WAGONS[w].name.toLowerCase()}.`); S.queue.push({ wreck: w }); } pop('reach', first);
}
/* Things beside the track. Tap one to hook it aboard. */
const LOOT = { scrap: [9, 5], food: [9, 4], water: [9, 4], coal: [10, 4], gears: [1, 1.1], meds: [1, .7], person: [1, .8] };
const FLOW = 14; // how far the ground slides for each mile
function roll(dt) {
  const v = speed() * FLOW * (S.raid ? .5 : 1) * dt; for (const o of [...S.items]) { o.x -= v; if (part('claw') && !o.auto && o.x < 60) { o.auto = 1; if (Math.random() < .7) { grab(o); continue; } } if (o.x < -trainLen() - 500) S.items.splice(S.items.indexOf(o), 1); }
  if (!S.raid && (S.itemIn -= dt) <= 0) { S.itemIn = rnd(11, 6); const L = Object.keys(LOOT).filter(k => k !== 'person' || S.people.length < beds()), w = k => LOOT[k][1] * (KINDS.includes(k) && k !== 'gears' && k !== 'meds' && S[k] < 25 ? 2.5 : 1); let r = Math.random() * L.reduce((a, k) => a + w(k), 0), k = L[0]; for (k of L) if ((r -= w(k)) <= 0) break; S.iid = (S.iid || 0) + 1; S.items.push({ id: S.iid, k, x: 900, z: Math.random(), look: k === 'person' ? person({ id: 1000 + S.iid }) : 0 }); }
}
function grab(o) { const i = S.items.indexOf(o); if (i < 0) return null; S.items.splice(i, 1); S.grabs++; let n = LOOT[o.k][0]; if (o.k === 'person') { if (S.people.length < beds()) { const p = join(); say(`${p.n} grabs the hook and climbs aboard!`, 'good'); } else { say('No free bed. Build a bunk room.'); return null; } } else { n = n > 1 ? Math.round(rnd(n + 4, n - 2)) : n; add(o.k, n); } pop('grab', { o, n }); return n; }

/* Raiders: tap to hit them. Each one that reaches the train steals something. */
function raid() { const n = Math.min(12, 3 + Math.floor(day() / 7)), len = trainLen(); S.raid = { n, foes: Array.from({ length: n }, (_, i) => ({ id: i, x: -len - 260 - i * 150 - rnd(60), goal: -len * rnd(.75, .1) , hp: 2 + Math.floor(day() / 22), v: (part('lamp') ? 62 : 82) + rnd(26), grab: 0, hit: 0, z: Math.random() })), got: 0 }; say('Raiders! Tap them to throw snowballs!', 'bad'); pop('raid'); }
function smack(f, n = 1) { if (!S.raid || f.hp <= 0) return; f.hp -= n; f.hit = .25; f.x -= 26; if (f.hp <= 0) f.gone = 1.2; }
const RW = 132, RH = 88, GAP = 6, WGAP = 18; // sizes of rooms on the train
const EXTRA = { rocket: [96, 60], plane: [80, 100], whale: [88, 0], sub: [54, 80], tram: [26, 0], boat: [14, 10], bus: [14, 0] }; // noses and tails that stick out: right, left
const carW = c => c.w === 'loco' ? 0 : wag(c).cols * (RW + GAP) + 30 + WGAP + (EXTRA[c.w] || [0, 0]).reduce((x, y) => x + y);
const trainLen = () => S.cars.reduce((a, c) => a + carW(c), 0);

const GOALS = [
  { t: 'Put someone to work in the greenhouse, snow melter and coal drill', how: 'Hold a person and drag them into a room. Or tap the room to pick workers.', done: () => ['green', 'melt', 'coal'].every(k => { let w = 0; each((r, i, j) => { if (r.k === k) w += inRoom(i, j).length; }); return w; }), r: { scrap: 15 } },
  { t: 'Hook 3 things from beside the track', how: 'Tap crates, sacks and people as they roll past the train.', done: () => S.grabs >= 3, r: { scrap: 25, gears: 1 } }, { t: 'Add a second cart to the train', how: 'Tap Build, then buy a streamliner cart.', done: () => S.cars.length > 2, r: { scrap: 40 } }, { t: 'Build a workshop in an empty room', how: 'Tap a dark, empty room on the train.', done: () => count('work'), r: { scrap: 25 } },
  { t: 'Open the map and pick where to go', how: 'Tap Map, then any city. The train finds the way.', done: () => S.steered, r: { gears: 1, food: 15 } }, { t: 'Have 7 people aboard', how: 'Hook people who wave beside the track. You need free beds, so build bunk rooms.', done: () => S.people.length >= 7, r: { scrap: 40 } }, { t: 'Build a train part', how: 'Tap Build. You need a workshop, scrap and gears.', done: () => Object.keys(S.parts).length, r: { gears: 2 } },
  { t: 'Light your first Dawn Tower. Look for a gold star on the map', how: 'Pick a city with a gold star. You can light the tower as you roll past.', done: () => lit(), r: { gears: 2, meds: 2 } }, { t: 'Welcome a baby. Couples need happy days and a free bed', how: 'Let two grown-ups work in the same room. Love takes a little while.', done: () => S.born, r: { food: 40, water: 40 } }, { t: 'Hook a famous wreck onto the train', how: 'Roll through new cities. Some hide something huge. Then tap Build.', done: () => S.cars.some(c => c.w !== 'loco' && c.w !== 'freight'), r: { gears: 3 } },
  { t: 'Raise a child until they are 18', how: 'Children grow a year about every half minute. A schoolroom helps them learn.', done: () => S.grown, r: { scrap: 80, gears: 2 } }, { t: 'Light 4 Dawn Towers', how: 'Each tower makes the whole world a little warmer.', done: () => lit() >= 4, r: { gears: 4 } }, { t: 'Have 20 people aboard', how: 'More beds, more food, more water.', done: () => S.people.length >= 20, r: { scrap: 120 } }, { t: 'Light all 7 Dawn Towers and bring back the sun', how: 'Gold stars on the map show the towers that are left.', done: () => lit() >= 7, r: { meds: 5 } }, { t: 'Roll through every city in the world', how: 'Follow the rails. Every city counts.', done: () => S.seen.length >= Object.keys(CITIES).length, r: { gears: 9 } }
];
function claim() { const G = GOALS[S.goal]; if (!G || !G.done()) return null; S.goal++; return give(G.r); }

function tick(dt) {
  S.t += dt; const P = S.people, moving = !!S.to;
  each((r, i, j) => { const R = ROOMS[r.k], pw = power(r, i, j); r.heat = Math.max(0, r.heat - dt * .006);
    if (r.fire) { r.fire -= dt * (.035 + pw * .06); inRoom(i, j).forEach(p => hurt(p, dt * .5)); if (r.fire <= 0) { r.fire = 0; say(`The fire in the ${R.name.toLowerCase()} is out.`, 'good'); } return; }
    if (R.out && pw && S[R.out] < cap(R.out)) { r.prog += pw * dt / R.time; if (r.prog >= 1) { r.prog = 0; const n = Math.round(R.n * (1 + .15 * (r.lv - 1))); add(R.out, n); pop('make', { i, j, k: R.out, n }); } }
    if (R.skill) for (const p of inRoom(i, j)) if (able(p)) learn(p, R.skill, dt * .32); });
  add('food', -needFood() * dt); add('water', -needWater() * dt); add('coal', -needCoal() * dt);
  roll(dt);
  const clinic = (() => { let n = 0; each((r, i, j) => { if (r.k === 'clinic') n += power(r, i, j); }); return n; })(), fun = (() => { let n = 0; each((r, i, j) => { if (r.k === 'lounge') n += 4 + power(r, i, j) * 6; }); return n; })();
  const crowd = Math.max(0, P.length - beds()), bad = (S.food <= 0 ? .45 : 0) + (S.water <= 0 ? .55 : 0) + (S.coal <= 0 ? .4 : 0), storm = S.storm > 0 ? .5 * (part('shutter') ? .5 : 1) * (part('furs') ? .6 : 1) * (perk('storm') ? .5 : 1) * (S.coal > 0 ? .5 : 2) : 0;
  const calm = clamp(56 + Math.min(26, fun) + (perk('mood') ? 9 : 0) + S.pets.length * 3 + lit() * 3 + P.filter(p => p.trait === 'singer' || p.trait === 'funny').length * 1.5 - crowd * 6 - (bad ? 40 : 0), 0, 100);
  for (const p of [...P]) {
    if (p.down) { p.down -= dt; if (p.down <= 0) { p.down = 0; lose(p); } continue; }
    if (bad || storm) hurt(p, (bad + storm) * dt * (adult(p) ? 1 : .5)); if (!bad) p.hp = Math.min(100, p.hp + dt * (.12 + clinic * .3) * (perk('heal') ? 2 : 1));
    p.mood += (clamp(calm + (p.mate ? 8 : 0) + (!adult(p) && part('toys') ? 15 : 0), 0, 100) - p.mood) * dt * .012;
    const was = Math.floor(p.age); p.age += dt / (adult(p) ? 240 : 32); const now = Math.floor(p.age);
    if (was < 18 && now !== was) { const G = GROWING.find(g => g.a === now); if (G) S.queue.push({ grow: p.id, a: now });
      if (now % 3 === 0) { let t = 0; each((r, i, j) => { if (r.k === 'school') t += .6 + power(r, i, j); }); const n = 1 + Math.floor((t + (perk('learn') ? .4 : 0) + (part('toys') ? .3 : 0)) * (perk('learn') ? 1.4 : 1) + rnd(.6)); for (let q = 0; q < n; q++) { const k = Math.random() < .4 && p.gene ? p.gene : pick(Object.keys(SKILLS)); p.sk[k] = Math.min(10, p.sk[k] + 1); } }
      if (now === 18) { p.trait = p.trait || pick(Object.keys(TRAITS)); S.grown++; note(`${p.n} is all grown up.`); S.queue.push({ adult: p.id }); } } }
  // love: people who work side by side grow close
  if ((S.wait -= dt) <= 0) { S.wait = 12; const free = P.filter(p => able(p) && p.age >= 20 && !p.mate); for (let i = 0; i < free.length; i++) for (let j = i + 1; j < free.length; j++) { const a = free[i], b = free[j]; if (kin(a, b) || a.mate || b.mate || Math.abs(a.age - b.age) > 18) continue; const same = a.at && b.at ? a.at + '' === b.at + '' : !a.at && !b.at; if (!same) continue; const k = a.id + '-' + b.id; S.bond[k] = (S.bond[k] || 0) + rnd(.13, .05); if (S.bond[k] >= 1) { a.mate = b.id; b.mate = a.id; a.mood = b.mood = 95; a.ask = S.t + 25; delete S.bond[k]; note(`${a.n} and ${b.n} fell in love.`); say(`${a.n} and ${b.n} have fallen in love.`, 'good', a.id); } }
    const one = P.find(a => a.mate && a.id < a.mate && able(a) && S.t > (a.ask || 0) && P.length + S.due.length < beds() && a.age < 55 && by(a.mate) && able(by(a.mate)) && mood() > 50 && S.food > 15 && S.water > 15); if (one) { one.ask = S.t + 210; S.queue.push({ family: one.id }); } }
  for (const d of [...S.due]) if (S.t > d.t) { S.due.splice(S.due.indexOf(d), 1); const a = by(d.a), b = by(d.b); if (a && b) S.queue.push({ baby: bairn(a, b).id }); }
  if (count('radio') || perk('radio')) { let w = perk('radio') ? .8 : 0; each((r, i, j) => { if (r.k === 'radio') w += .4 + power(r, i, j); }); if ((S.knock -= dt * w) <= 0) { S.knock = 190; if (P.length < beds()) S.queue.push({ knock: 1 }); } }
  if (S.storm > 0 && (S.storm -= dt) <= 0) { S.storm = 0; say('The blizzard is over.', 'good'); }
  if (moving) {
    if (!S.raid) S.gone += speed() * dt; else S.gone += speed() * dt * .5;
    if (!S.raid && (S.ev -= dt) <= 0 && S.miles - S.gone > 150) { S.ev = rnd(100, 65); S.queue.push({ road: 1 }); }
    if ((S.stormIn -= dt) <= 0) { S.stormIn = rnd(330, 200); S.storm = rnd(45, 28); say('A blizzard is here. It burns through coal.', 'bad'); }
    if (!S.raid && (S.raidIn -= dt) <= 0 && S.miles - S.gone > 400) { S.raidIn = rnd(380, 260); raid(); }
    if (S.gone >= S.miles) reach(); }
  if (S.raid) { const R = S.raid; let gun = 0; each((r, i, j) => { if (r.k === 'turret') gun += power(r, i, j); }); R.gun = (R.gun || 0) + gun * dt * .8; if (R.gun >= 1) { const f = R.foes.filter(f => f.hp > 0 && f.x > -trainLen() - 420).sort((a, b) => b.x - a.x)[0]; if (f) { R.gun = 0; smack(f); pop('shot', f); } }
    for (const f of [...R.foes]) { f.hit = Math.max(0, f.hit - dt); if (f.hp <= 0) { f.x -= 220 * dt; if ((f.gone -= dt) <= 0) R.foes.splice(R.foes.indexOf(f), 1); continue; } if (f.x < f.goal) f.x += f.v * dt; else if ((f.grab += dt) > 5) { const k = pick(['food', 'water', 'coal', 'scrap']), n = Math.min(S[k], Math.round((10 + day() * .5) * (part('armor') ? .5 : 1))); add(k, -n); R.got++; say(`A raider stole ${Math.round(n)} ${k}.`, 'bad'); f.hp = 0; f.gone = 2; f.stole = 1; } }
    if (!R.foes.length) { const w = R.n - R.got, sc = w * 5; add('scrap', sc); if (w >= R.n) add('gears', 1); S.beaten += w; S.raid = null; S.people.forEach(p => p.mood = clamp(p.mood + (R.got ? 0 : 8), 0, 100)); say(R.got ? `The raiders are gone. You kept ${sc} scrap.` : `Perfect defense! +${sc} scrap and a gear.`, 'good'); } }
}
/* Things that need an answer wait in a line. The screen takes one at a time. */
function nextAsk() {
  while (S.queue.length) { const q = S.queue.shift();
    if (q.road) { const L = ROAD.filter((e, i) => !(e.skip && part(e.skip)) && !(S.lastRoad || []).includes(i) && !(e.o[0][2].join && S.people.length >= beds())); const e = pick(L); S.lastRoad = [...(S.lastRoad || []), ROAD.indexOf(e)].slice(-6); return { ...e, who: null }; }
    if (q.tower) { const c = beaconCost(); if (tower()) return { t: `The Dawn Tower of ${city()[0]} is right beside the rails, dark and frozen. Light it as you roll past?`, big: `Dawn Tower ${lit() + 1} of 7`, o: [['Light it', null, { scrap: -c.scrap, coal: -c.coal, gears: -c.gears }, 'A beam of gold shoots into the clouds. The world feels a little warmer.', null, null, { light: 1 }], ['Not yet', null, {}, '']] }; continue; }
    if (q.wreck) { const c = wagCost(q.wreck), W = WAGONS[q.wreck]; if (S.cars.length < 16) return { big: W.name + '!', t: `Something huge is sticking out of the snow in ${city()[0]}. ${W.text} It has four rooms. Hook it on now, or later from Build.`, o: [['Hook it on', null, { scrap: -c.scrap, gears: -c.gears }, 'It groans, cracks free of the ice and starts to roll.', null, null, { wagon: q.wreck }], ['Maybe later', null, {}, '']] }; continue; }
    if (q.knock) return { t: 'A voice on the radio asks if there is room for one more.', o: [['There is always room', null, { join: 1 }, 'You slow down, and a mitten grabs the rail.'], ['Not today', null, { mood: -4 }, 'You promise to come back this way.']] };
    if (q.grow) { const p = by(q.grow), G = GROWING.find(g => g.a === q.a); if (p) return { kid: p.id, face: p.id, t: G.t.replaceAll('{n}', p.n), o: G.o.map(o => [o[0], null, o[4] || {}, o[3].replaceAll('{n}', p.n), null, null, { sk: o[1], trait: o[2] }]) }; }
    if (q.adult) { const p = by(q.adult); if (p) return { face: p.id, big: `${p.n} is 18!`, t: `${p.n} is all grown up: ${TRAITS[p.trait].toLowerCase()}, and best at ${SKILLS[Object.keys(SKILLS).sort((a, b) => p.sk[b] - p.sk[a])[0]].toLowerCase()}. They can work now, and one day start a family of their own.`, o: [['Throw a party', null, { mood: 14, food: -8 }, 'There is cake. Sort of.'], ['A quiet hug', null, { mood: 6 }, '"Thanks for everything."']] }; }
    if (q.baby) { const p = by(q.baby); if (p) return { face: p.id, big: `${p.n} is born!`, t: `A new voice on the train. ${p.folk.map(by).filter(Boolean).map(x => x.n).join(' and ')} have not stopped smiling.`, o: [['Welcome aboard', null, { mood: 12 }, 'Everyone wants to hold the baby.']] }; }
    if (q.family) { const a = by(q.family), b = a && by(a.mate); if (a && b) return { face: a.id, t: `${a.n} and ${b.n} would like to have a baby. There is a free bed for one more.`, o: [['Yes, of course', null, { mood: 4 }, 'Somebody starts knitting very small socks.', null, null, { due: [a.id, b.id] }], ['Not just yet', null, {}, 'They understand. They will ask again.']] }; }
  } return null;
}
function answer(ev, n) { const o = ev.o[n], r = choose(ev, n), x = o[6]; if (x && x.light) light(true); if (x && x.wagon) { S.cars.push({ w: x.wagon, r: Array(4).fill(null) }); note(`Hooked on ${WAGONS[x.wagon].name.toLowerCase()}.`); pop('wagon'); } if (x && x.due) S.due.push({ a: x.due[0], b: x.due[1], t: S.t + 60 }); if (x && x.sk) { const p = by(ev.kid); if (p) { p.sk[x.sk] = Math.min(10, p.sk[x.sk] + 2); p.trait = x.trait; r.chips.unshift(`${p.n}: +2 ${SKILLS[x.sk].toLowerCase()}`, `${TRAITS[x.trait]}`); } } return r; }

/* While you are away nothing bad happens. The crew follows the order you left, for up to 8 hours. */
const ORDERS = { gather: ['Gather supplies', 'Fills up food, water and coal.'], scrap: ['Hunt for scrap', 'Brings scrap, and a gear every hour or so.'], rest: ['Rest and learn', 'Everyone heals and cheers up. Children and workers learn.'] };
function away(sec) {
  if (sec < 120) return null; const h = Math.min(sec, 28800), o = S.order || 'gather', out = [], got = {};
  { S.raid = null; S.storm = 0; S.items = []; const say0 = say, pop0 = pop, been = []; say = pop = () => {}; let d = Math.min(6000, speed() * h * .5); while (d > 0) { const left = S.miles - S.gone; if (d < left) { S.gone += d; break; } d -= left; reach(); been.push(city()[0]); if (S.queue.some(q => q.tower)) break; } say = say0; pop = pop0; if (been.length) out.push('Rolled through ' + been.join(', ')); }
  const more = { gather: { food: .02, water: .02, coal: .02, scrap: .002 }, scrap: { scrap: .025, food: .004, water: .004, coal: .004 }, rest: { food: .006, water: .006, coal: .006 } }[o];
  for (const k in more) { const n = Math.floor(Math.min(cap(k) - S[k], more[k] * h * Math.sqrt(S.people.length / 5))); if (n > 0) { S[k] += n; got[k] = n; } } if (o === 'scrap') { const n = Math.min(6, Math.floor(h / 4000)); if (n) { add('gears', n); got.gears = n; } }
  for (const k in got) out.push(`+${got[k]} ${k}`);
  S.people.forEach(p => { if (p.down) { p.down = 0; p.hp = 40; } p.hp = Math.min(100, p.hp + h / (o === 'rest' ? 20 : 60)); if (o === 'rest') { p.mood = Math.min(100, p.mood + h / 120); if (h >= 1800) { const k = pick(Object.keys(SKILLS)); if (p.sk[k] < 10 && (p.age >= 3)) p.sk[k]++; } } }); if (o === 'rest') out.push(h >= 1800 ? 'Everyone learned something' : 'Everyone is rested');
  each(r => { r.fire = 0; r.heat = 0; }); return { sec, out };
}
const check = s => s && s.v === 2 && Array.isArray(s.people) && s.people.length && Array.isArray(s.cars) && s.cars[0] && s.cars[0].w === 'loco' && s.cars[0].r.length === 1 && CITIES[s.at] && CITIES[s.to] && s.at !== s.to && Array.isArray(s.route) && Array.isArray(s.items) && s.cars.every(c => (c.w === 'loco' || (WAGONS[c.w] && c.r.length === 4)) && c.r.every(r => !r || ROOMS[r.k])) && KINDS.every(k => Number.isFinite(s[k]));

/* Older saves had a tall train that stopped in cities. Lay every room out on one floor, four to a cart. */
function upgradeSave(s) {
  if (!s || s.v !== 1 || !Array.isArray(s.cars) || !Array.isArray(s.people)) return s; const rooms = [], who = new Map(); s.cars.forEach((c, i) => c.r.forEach((r, j) => { if (r && r.k !== 'engine') { rooms.push(r); s.people.filter(p => p.at && p.at[0] === i && p.at[1] === j).forEach(p => who.set(p, r)); } else if (r) s.people.filter(p => p.at && p.at[0] === i && p.at[1] === j).forEach(p => who.set(p, 'engine')); }));
  const eng = s.cars[0].r.find(r => r && r.k === 'engine') || room('engine'), kinds = ['freight', ...s.cars.slice(1).map(c => c.w)], cars = [{ w: 'loco', r: [eng] }]; while (kinds.length * 4 < rooms.length) kinds.push('freight'); kinds.forEach((w, i) => cars.push({ w, r: Array.from({ length: 4 }, (_, j) => rooms[i * 4 + j] || null) }));
  s.cars = cars; s.people.forEach(p => { p.out = 0; const r = who.get(p); p.at = null; if (r) cars.forEach((c, i) => c.r.forEach((q, j) => { if (q && (q === r || (r === 'engine' && q.k === 'engine'))) p.at = [i, j]; })); });
  s.v = 2; s.route = []; s.items = []; s.itemIn = 5; s.grabs = s.hunts ? 3 : 0; s.steered = s.stops > 1 ? 1 : 0; s.hunt = null; s.raid = null; s.queue = []; s.goal = Math.min(s.goal, 1); if (!s.to || !CITIES[s.to]) { s.to = near(s.at)[0]; s.gone = 0; s.miles = milesOf(s.at, s.to); } return s;
}
