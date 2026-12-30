/* The 3D island: one hexagon tile per section, each with its own moving scene. */
export async function build({canvas, stage, coin, tip, stops, calm, state, has, collect}) {
const T = await import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js');
const {PI, sin, cos, min, max, abs, floor} = Math, TAU = PI * 2;
const renderer = new T.WebGLRenderer({canvas, antialias:true, powerPreference:'high-performance'});
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
const scene = new T.Scene(), cam = new T.PerspectiveCamera(32, 1, .5, 220);
scene.fog = new T.Fog('#f1e4e0', 14, 40);
const sky = new T.HemisphereLight('#ffffff', '#d9b4aa', 1.55); scene.add(sky);
const sun = new T.DirectionalLight('#fff3e2', 2.6); sun.castShadow = true; sun.shadow.mapSize.setScalar(innerWidth > 820 ? 2048 : 1024); sun.shadow.radius = 5; sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;
scene.add(sun, sun.target);

/* small modelling kit */
const mats = {};
const mat = (c, glow = 0) => mats[c + glow] ??= new T.MeshStandardMaterial({color:c, roughness:.78, emissive:glow ? c : '#000', emissiveIntensity:glow});
const put = (parent, geo, c, x = 0, y = 0, z = 0, glow = 0) => {
  const m = new T.Mesh(geo, c.isMaterial ? c : mat(c, glow)); m.position.set(x, y, z); m.castShadow = !glow; m.receiveShadow = true; parent.add(m); return m; };
const cache = {};
const G = (k, f) => cache[k] ??= f();
const box = (p, w, h, d, c, x, y, z, g) => put(p, G(`b${w},${h},${d}`, () => new T.BoxGeometry(w, h, d)), c, x, y, z, g);
const cyl = (p, a, b, h, c, x, y, z, n = 20, g) => put(p, G(`c${a},${b},${h},${n}`, () => new T.CylinderGeometry(a, b, h, n)), c, x, y, z, g);
const ball = (p, r, c, x, y, z, g) => put(p, G(`s${r}`, () => new T.SphereGeometry(r, 20, 14)), c, x, y, z, g);
const group = (p, x = 0, y = 0, z = 0, ry = 0) => { const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = ry; p.add(g); return g; };
const hexShape = r => { const s = new T.Shape(); for (let i = 0; i < 6; i++) s[i ? 'lineTo' : 'moveTo'](r * cos(PI / 6 + i * PI / 3), r * sin(PI / 6 + i * PI / 3)); return s; };
const hexGeo = (r, h, b) => { const g = new T.ExtrudeGeometry(hexShape(r - b), {depth:h - b * 2, bevelSize:b, bevelThickness:b, bevelSegments:3}); g.rotateX(-PI / 2); g.translate(0, b - h, 0); return g; };
const tree = (p, x, z, s = 1, c = '#5f8a57') => { const g = group(p, x, 0, z); g.scale.setScalar(s); cyl(g, .04, .06, .3, '#7a4a35', 0, .15, 0, 8); put(g, G('ico', () => new T.IcosahedronGeometry(.26, 1)), c, 0, .5, 0); return g; };
const shift = {}; // seeded random, so the island is the same every visit
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const heartShape = (() => { const s = new T.Shape(); s.moveTo(0, -.9); s.bezierCurveTo(-1.5, .1, -1, 1.15, -.42, 1.05); s.bezierCurveTo(-.15, 1, 0, .8, 0, .62); s.bezierCurveTo(0, .8, .15, 1, .42, 1.05); s.bezierCurveTo(1, 1.15, 1.5, .1, 0, -.9); return s; })();
const heartGeo = new T.ExtrudeGeometry(heartShape, {depth:.3, bevelSize:.1, bevelThickness:.12, bevelSegments:4}); heartGeo.translate(0, 0, -.15);
/* A blocky person. The one in sunglasses is me. */
const person = (p, x, y, z, shirt = '#ffffff', me = false) => {
  const g = group(p, x, y, z), hips = group(g, 0, .42, 0), limb = (px, py, w, h, c, par) => { const j = group(par, px, py, 0); box(j, w, h, w, c, 0, -h / 2, 0); return j; };
  const o = {g, hips, l1:limb(-.09, 0, .15, .42, '#2a2326', hips), l2:limb(.09, 0, .15, .42, '#2a2326', hips), body:group(hips)};
  box(o.body, .36, .4, .2, shirt, 0, .2, 0); o.a1 = limb(-.25, .38, .13, .4, shirt, o.body); o.a2 = limb(.25, .38, .13, .4, shirt, o.body);
  box(o.a1, .12, .1, .12, '#c98d62', 0, -.43, 0); box(o.a2, .12, .1, .12, '#c98d62', 0, -.43, 0);
  o.head = group(o.body, 0, .4, 0); box(o.head, .28, .27, .27, '#c98d62', 0, .15, 0); box(o.head, .31, .11, .3, '#1a1416', 0, .3, -.01); box(o.head, .31, .22, .08, '#1a1416', 0, .2, -.13);
  if (me) { box(o.head, .11, .08, .03, '#120d0e', -.07, .17, .145); box(o.head, .11, .08, .03, '#120d0e', .07, .17, .145); box(o.head, .28, .02, .03, '#120d0e', 0, .19, .142); box(o.head, .1, .02, .02, '#7c3f33', 0, .07, .137); }
  return o; };

/* tiles */
const R = 2, world = group(scene), tiles = {};
const layout = { // axial q, r, top colour, side colour
  heart:[0,0,'#e9b7ae','#a63f3e'], synapse:[1,-1,'#5a2224','#3a1416'], bus:[1,0,'#e9d6c6','#b98f7c'], ship:[0,1,'#5f93b3','#d9c3a5'],
  agents:[-1,1,'#efe5e1','#a99693'], katha:[-1,0,'#8a9c54','#6b4632'], office:[0,-1,'#dccbc3','#8a7772'],
  stage:[2,-1,'#7c2f30','#3a1416'], campus:[1,1,'#8fae78','#8a5a3f'], dance:[-1,-1,'#a63f3e','#6d2425'], travel:[-2,1,'#d9c08f','#a2794e'] };
const tileGeo = hexGeo(R * .985, 1.1, .07);
for (const [id, [q, r, top, side]] of Object.entries(layout)) {
  const g = group(world, Math.sqrt(3) * R * (q + r / 2), 0, 1.5 * R * r), m = new T.Mesh(tileGeo, [mat(top), mat(side)]);
  m.receiveShadow = m.castShadow = true; g.add(m);
  tiles[id] = {id, g, q, r, home:g.position.clone(), set:group(g), rate:1, poke:0, drop:rnd(), t:rnd() * 9, tick:() => {}, seat:null};
  m.userData.id = id;
}
const make = (id, f) => { const t = tiles[id]; Object.assign(t, f(t.set)); };

make('synapse', s => { // concept graph over an open book
  const a = box(s, 1.1, .1, 1.4, '#ffffff', -.54, .16, 0), b = box(s, 1.1, .1, 1.4, '#ffffff', .54, .16, 0); a.rotation.z = -.12; b.rotation.z = .12; box(s, 2.3, .06, 1.52, '#a63f3e', 0, .03, 0);
  for (const k of [-1, 1]) for (let i = 0; i < 5; i++) box(s, .7, .012, .05, '#c9b8b4', k * .55, .222, -.45 + i * .2).rotation.z = k * .12;
  const net = group(s, 0, 1.75, 0), pts = [], edges = [], pulses = [];
  for (let i = 0; i < 17; i++) { const y = 1 - (i + .5) / 17 * 2, a = i * 2.4, k = Math.sqrt(1 - y * y) * (.8 + rnd() * .5); pts.push(new T.Vector3(cos(a) * k * 1.15, y * .92, sin(a) * k * 1.15)); }
  const up = new T.Vector3(0, 1, 0);
  pts.forEach((p, i) => pts.map((q, k) => [p.distanceTo(q), k]).filter(x => x[1] > i).sort((x, y) => x[0] - y[0]).slice(0, 2).forEach(([d, k]) => {
    const e = cyl(net, .013, .013, 1, '#c98f88', 0, 0, 0, 5, .3); e.position.copy(p).lerp(pts[k], .5); e.scale.y = d; e.quaternion.setFromUnitVectors(up, pts[k].clone().sub(p).normalize()); edges.push([p, pts[k]]); }));
  const nodes = pts.map((p, i) => ball(net, i % 5 ? .085 : .14, i === 5 ? '#ff6a5c' : i % 3 ? '#ffffff' : '#f2b632', p.x, p.y, p.z, .75));
  for (let i = 0; i < 9; i++) pulses.push(ball(net, .04, '#ffe9b0', 0, 0, 0, 1.6));
  return {seat:[s, 0, 3.15, 0], tick:t => { net.rotation.y = t * .22; nodes[5].scale.setScalar(1.25 + sin(t * 4) * .4); pulses.forEach((p, i) => { const [a, b] = edges[(i * 3 + floor(t * .7 + i * .37)) % edges.length]; p.position.lerpVectors(a, b, (t * .7 + i * .37) % 1); }); }};
});

make('bus', s => {
  const road = put(s, new T.RingGeometry(.92, 1.5, 60), '#3b3335', 0, .012, 0); road.rotation.x = -PI / 2; road.castShadow = false;
  for (let i = 0; i < 18; i++) { const d = box(s, .16, .01, .035, '#f7efe9', cos(i / 18 * TAU) * 1.21, .02, sin(i / 18 * TAU) * 1.21); d.rotation.y = -i / 18 * TAU + PI / 2; }
  tree(s, -.3, -.3, 1.2); tree(s, .35, -.15, .95, '#769c62'); tree(s, -.05, .4, .8);
  const spin = group(s), b = group(spin, 1.21, .1, 0);
  box(b, .44, .5, 1.05, '#c8403d', 0, .34, 0); box(b, .46, .17, .92, '#cfe6f2', 0, .42, 0); box(b, .4, .2, .03, '#cfe6f2', 0, .42, .52); box(b, .46, .05, 1.06, '#f2b632', 0, .2, 0); box(b, .4, .04, .9, '#ffffff', 0, .61, 0);
  const w = []; for (const x of [-.2, .2]) for (const z of [-.32, .32]) { const c = cyl(b, .11, .11, .08, '#1d1718', x, .06, z, 14); c.rotation.z = PI / 2; w.push(c); }
  const stop = group(s, 0, 0, 1.0); stop.position.set(-1.2, 0, 1.05); stop.rotation.y = -.7;
  const ps = ['#f2b632', '#5f93b3', '#ffffff', '#c8403d'].map((c, i) => { const g = group(stop, -.35 + i * .25, 0, 0); cyl(g, .07, .09, .28, c, 0, .16, 0, 10); ball(g, .075, '#b87d57', 0, .37, 0);
    const e = new T.LineSegments(G('eb', () => new T.EdgesGeometry(new T.BoxGeometry(.21, .5, .21))), new T.LineBasicMaterial({color:'#c8403d'})); e.position.y = .25; g.add(e); g.box = e; return g; });
  return {seat:[b, 0, 1.05, 0], tick:(t, dt, p) => { spin.rotation.y = -t * .55; b.position.y = .1 + abs(sin(t * 9)) * .015; b.rotation.z = sin(t * 5) * .012; b.rotation.y = PI; w.forEach(c => c.rotation.x = -t * 6); ps.forEach((g, i) => { g.position.y = max(0, sin(t * 3 + i * 1.3)) * (.06 + p * .3); g.box.visible = sin(t * 2 + i * 2) > -.6; }); }};
});

make('ship', s => {
  const rings = [0, 1, 2].map(() => { const r = put(s, G('rip', () => new T.TorusGeometry(1, .018, 5, 50)), '#cfe6f2', 0, .015, 0); r.rotation.x = PI / 2; r.castShadow = false; return r; });
  const land = group(s, -1.1, 0, -.95); cyl(land, .5, .62, .18, '#d9c3a5', 0, .05, 0, 9); cyl(land, .13, .19, .95, '#ffffff', 0, .6, 0); cyl(land, .165, .176, .2, '#c8403d', 0, .5, 0); cyl(land, .145, .155, .18, '#c8403d', 0, .85, 0); cyl(land, .1, .1, .16, '#f2b632', 0, 1.14, 0, 12, .9); cyl(land, 0, .17, .16, '#3a1416', 0, 1.3, 0);
  const beam = new T.Mesh(new T.ConeGeometry(.3, 1.9, 18, 1, true).translate(0, -.95, 0).rotateZ(PI / 2), new T.MeshBasicMaterial({color:'#ffe9b0', transparent:true, opacity:.35, depthWrite:false, side:2})); beam.position.y = 1.14; land.add(beam);
  const turn = group(s), b = group(turn, .95, 0, 0);
  const hull = new T.Shape(); hull.moveTo(-.26, -.7); hull.lineTo(.26, -.7); hull.lineTo(.26, .4); hull.quadraticCurveTo(.2, .75, 0, .92); hull.quadraticCurveTo(-.2, .75, -.26, .4);
  const hg = new T.ExtrudeGeometry(hull, {depth:.26, bevelEnabled:false}); hg.rotateX(PI / 2); put(b, hg, '#3a1416', 0, .3, 0); box(b, .5, .03, 1.1, '#efe5e1', 0, .31, -.13);
  const cs = ['#c8403d', '#f2b632', '#ffffff', '#5f8a57', '#e2827a', '#23568f']; for (let i = 0; i < 12; i++) box(b, .22, .17, .3, cs[(i * 5 + floor(i / 6)) % 6], i % 2 ? .12 : -.12, .42 + floor(i / 6) * .18, .3 - floor(i % 6 / 2) * .32);
  box(b, .42, .56, .18, '#ffffff', 0, .6, -.6); box(b, .43, .1, .19, '#23568f', 0, .76, -.6); cyl(b, .06, .07, .2, '#c8403d', 0, .97, -.62, 10);
  return {seat:[b, 0, 1.25, 0], tick:(t, dt, p) => { turn.rotation.y = -t * .3; b.rotation.set(sin(t * 1.6) * (.04 + p * .12), PI, sin(t * 1.2) * (.05 + p * .15)); b.position.y = sin(t * 1.4) * .04 - .06; beam.rotation.y = t * .9; rings.forEach((r, i) => { const k = (t * .2 + i / 3) % 1; r.scale.setScalar(.2 + k * 1.35); r.visible = k < .97; r.position.y = .015 - k * .01; }); }};
});

make('agents', s => { // 17 robots around a control tower
  const cols = ['#a63f3e', '#3a1416', '#5f93b3', '#f2b632'], bots = [], packs = [];
  const at = i => { const o = i < 6, n = o ? 6 : 11, k = o ? i : i - 6, a = k / n * TAU + (o ? 0 : .28), r = o ? .78 : 1.38; return [cos(a) * r, sin(a) * r, a]; };
  for (let i = 0; i < 17; i++) { const [x, z, a] = at(i), g = group(s, x, 0, z, -a - PI / 2); box(g, .24, .22, .18, cols[i % 4], 0, .2, 0); box(g, .2, .15, .17, '#ffffff', 0, .41, 0); box(g, .04, .05, .01, '#1d1718', -.045, .42, .09); box(g, .04, .05, .01, '#1d1718', .045, .42, .09); cyl(g, .008, .008, .1, '#1d1718', 0, .53, 0, 5); ball(g, .025, '#f2b632', 0, .59, 0, .8); box(g, .2, .09, .16, '#1d1718', 0, .05, 0); bots.push(g); }
  cyl(s, .3, .36, .5, '#1d1718', 0, .25, 0, 6); const top = group(s, 0, .75, 0); for (let i = 0; i < 3; i++) { const p = group(top, 0, 0, 0, i / 3 * TAU); box(p, .46, .34, .03, '#a63f3e', 0, 0, .2); for (let k = 0; k < 3; k++) box(p, .3 - k * .07, .035, .01, '#ffffff', -.03, .08 - k * .08, .22, .5); }
  for (let i = 0; i < 6; i++) packs.push(box(s, .1, .1, .1, '#f2b632', 0, 0, 0, .5));
  return {seat:[top, 0, .75, 0], tick:(t, dt, p) => { top.rotation.y = t * .5; bots.forEach((b, i) => b.position.y = abs(sin(t * 2.4 + i * .8)) * (.05 + p * .4)); packs.forEach((k, i) => { const v = t * .8 + i * .43, n = floor(v), f = v - n, a = at((n * 5 + i * 3) % 17), b = at(((n + 1) * 5 + i * 3) % 17); k.position.set(a[0] + (b[0] - a[0]) * f, .7 + sin(f * PI) * .7, a[1] + (b[1] - a[1]) * f); k.rotation.set(v * 3, v * 2, 0); }); }};
});

make('katha', s => { // Kutti the temple elephant, by a Chola temple on the Kaveri
  const stone = ['#c48a5a', '#b67a4d'], temple = group(s, .5, 0, -.62, -.12); box(temple, 1.25, .16, 1.25, '#8a5a3f', 0, .08, 0); box(temple, 1.02, .5, 1.02, stone[0], 0, .41, 0);
  box(temple, .26, .36, .04, '#3a1416', 0, .36, .51); box(temple, .18, .28, .04, '#ffd98a', 0, .32, .52, 1); for (const x of [-.36, .36]) box(temple, .1, .42, .06, '#e0ad7a', x, .4, .52);
  let y = .66; for (let i = 0; i < 8; i++) { const w = .98 - i * .092; box(temple, w, .17, w, stone[i % 2], 0, y + .085, 0); box(temple, w + .05, .035, w + .05, '#e0ad7a', 0, y + .17, 0); for (const k of [-1, 0, 1]) box(temple, w * .16, .09, .03, '#8a5a3f', k * w * .31, y + .08, w / 2 + .005); y += .185; }
  const dome = ball(temple, .2, '#e0ad7a', 0, y + .08, 0); dome.scale.y = .85; cyl(temple, 0, .05, .24, '#f2b632', 0, y + .34, 0, 10, .5);
  const river = put(s, new T.TorusGeometry(1.42, .17, 2, 60), '#4f86a6', 0, .012, 0); river.rotation.x = PI / 2; river.scale.z = .05; river.castShadow = false;
  const lamps = [...Array(9)].map(() => { const d = group(s); cyl(d, .07, .035, .045, '#9c4f33', 0, .05, 0, 10); const f = ball(d, .03, '#ffc14d', 0, .11, 0, 2); f.scale.y = 1.7; f.castShadow = false; d.f = f; return d; });
  for (const [x, z] of [[-1.0,-.75],[-.82,-.95],[-.62,-.72],[-.95,-.45],[-.45,-1.0],[1.12,.3],[.95,.52],[1.08,.02]]) for (let i = 0; i < 4; i++) { const q = cyl(s, 0, .028, .24, i % 2 ? '#b9b04a' : '#6f8a3c', x + cos(i * 1.6) * .06, .12, z + sin(i * 1.6) * .06, 5); q.rotation.z = cos(i * 1.6) * -.25; }
  const lt = new T.PointLight('#ffb84d', 4, 4.5); lt.position.set(-.1, .7, 1.35); s.add(lt);
  const skin = '#8f94a6', pink = '#dd9d98', red = '#c22a40', gold = '#f2b632', k = group(s, -.42, .02, .42, .12); k.scale.setScalar(1.12);
  ball(k, .37, skin, 0, .42, -.05).scale.set(1, 1.12, .95);
  for (const x of [-1, 1]) { cyl(k, .1, .125, .46, skin, x * .17, .23, .24, 14); for (const n of [-.055, 0, .055]) ball(k, .026, '#f0e4d6', x * .17 + n, .035, .355); const f = ball(k, .15, skin, x * .4, .15, .2); f.scale.set(1, 1, .8); for (const n of [-.06, 0, .06]) ball(k, .024, '#f0e4d6', x * .4 + n, .23, .3); }
  const collar = put(k, new T.TorusGeometry(.265, .035, 8, 28), red, 0, .74, .02); collar.rotation.x = PI / 2 - .12; const bells = []; for (let i = 0; i < 7; i++) { const a = (i - 3) * .36; bells.push(cyl(k, .014, .035, .06, gold, sin(a) * .275, .675, .02 + cos(a) * .28, 8, .3)); }
  const head = group(k, 0, 1.0, .06); ball(head, .33, skin, 0, 0, 0).scale.set(1.02, .95, .92); for (const x of [-1, 1]) { ball(head, .2, skin, x * .125, .19, -.01);
    const eye = group(head, x * .165, .04, .262); ball(eye, .068, '#ffffff', 0, 0, 0).scale.z = .6; ball(eye, .05, '#7a4312', 0, 0, .025).scale.z = .6; ball(eye, .034, '#1a1416', 0, 0, .044).scale.z = .6; ball(eye, .012, '#ffffff', .014, .016, .066, .8); ball(head, .055, pink, x * .22, -.1, .235).scale.z = .35; }
  const ears = [-1, 1].map(x => { const e = group(head, x * .28, .06, -.04); const o = ball(e, .27, skin, x * .19, -.02, 0); o.scale.set(.85, 1.08, .2); const n = ball(e, .21, pink, x * .19, -.03, .035); n.scale.set(.82, 1.05, .16); return e; });
  const tri = w => { const q = new T.Shape(); q.moveTo(-w, .2); q.quadraticCurveTo(0, .3, w, .2); q.lineTo(0, -w * 1.15); q.closePath(); return new T.ExtrudeGeometry(q, {depth:.02, bevelEnabled:false}); };
  const cloth = group(head, 0, .17, .235); cloth.rotation.x = -.38; put(cloth, tri(.2), gold, 0, 0, 0); put(cloth, tri(.165), '#0b7a78', 0, .008, .008); put(cloth, tri(.14), red, 0, .015, .016); ball(cloth, .02, red, 0, -.2, .03);
  for (const [x, yy, c] of [[0,-.075,'#c8403d'],[-.035,-.1,'#ffffff'],[.035,-.1,'#ffffff'],[0,-.125,gold]]) ball(head, .013, c, x, yy + .06, .318);
  const trunk = [...Array(13)].map((_, i) => ball(head, .105 - i * .0045, i > 10 ? pink : skin, 0, 0, 0));
  const reel = group(s, .5, 1.62, -.62), frames = ['#a63f3e', '#0b7a78', '#f2b632', '#e2827a', '#5f93b3', '#8fae78'].map((c, i) => { const f = group(reel); box(f, .46, .34, .03, '#1d1718', 0, 0, 0); box(f, .36, .22, .034, c, 0, 0, 0, .35); for (let n = 0; n < 5; n++) for (const v of [-1, 1]) box(f, .04, .025, .036, '#efe5e1', -.17 + n * .085, v * .14, 0); return f; });
  return {seat:[head, 0, .74, 0], tick:(t, dt, p) => {
    lamps.forEach((d, i) => { const a = i / 9 * TAU + t * .14; d.position.set(cos(a) * 1.42, .01 + sin(t * 2 + i) * .008, sin(a) * 1.42); d.f.scale.set(1, 1.6 + sin(t * 11 + i * 3) * .3, 1); });
    head.rotation.set(sin(t * .9) * .04, sin(t * .55) * .22, sin(t * .7) * .05); ears.forEach((e, i) => e.rotation.y = (i ? -1 : 1) * (.25 + sin(t * 2.2) * .22 + p * sin(t * 9) * .4));
    let x = 0, yy = -.07, z = .3, a = -1.05; const up = max(p, max(0, sin(t * .5)) * .55); trunk.forEach((b, i) => { b.position.set(x, yy, z); const q = i / 12; a += .06 + q * (.16 + up * .3); x += .056 * q * (.9 + sin(t * 1.3) * .35); yy += sin(a) * .062; z += cos(a) * .055 + .004; });
    bells.forEach((b, i) => b.rotation.z = sin(t * 5 + i) * (.12 + p * .5)); k.rotation.z = sin(t * 1.1) * .018;
    frames.forEach((f, i) => { const a = i / 6 * TAU + t * .22; f.position.set(sin(a) * .98, sin(t + i) * .05, cos(a) * .98); f.rotation.y = a; const on = floor(t / 2.2) % 6 === i; f.scale.setScalar(f.scale.x + ((on ? 1.28 : .92) - f.scale.x) * min(1, dt * 6)); }); }};
});

make('office', s => {
  const lights = [];
  const tower = (x, z, w, h, c) => { box(s, w, h, w, c, x, h / 2, z); box(s, w + .06, .06, w + .06, '#efe5e1', x, h, z); const n = Math.round(w / .19), rows = floor(h / .26);
    for (let y = 0; y < rows; y++) for (let i = 0; i < n; i++) for (const side of [0, 1]) { const o = -w / 2 + (i + .5) * w / n, m = box(s, side ? .012 : .1, .13, side ? .1 : .012, '#ffe3a3', side ? x + w / 2 : x + o, .2 + y * .26, side ? z + o : z + w / 2, .75); lights.push(m); } };
  tower(-.45, -.45, .85, 2.3, '#a63f3e'); tower(.65, -.6, .7, 1.55, '#3a1416'); tower(.35, .55, .62, .95, '#8a7772');
  tree(s, -1.1, .6); tree(s, -.7, 1.05, .8, '#769c62'); tree(s, 1.25, .35, .85);
  const ui = [], pal = ['#ffffff', '#f2b632', '#e2827a', '#5f93b3']; // interface pieces assembling themselves
  const frame = group(s, -.55, 1.05, 1.0, .12); box(frame, 1.15, .8, .04, '#ffffff', 0, 0, 0); box(frame, 1.15, .1, .05, '#1d1718', 0, .36, 0);
  [[-.38,.02,.26,.5,3],[.18,.18,.7,.16,1],[.02,-.08,.36,.24,2],[.4,-.08,.28,.24,3],[.18,-.28,.7,.08,1]].forEach(([x, y, w, h, c]) => { const b = box(frame, w, h, .05, pal[c], x, y, .04); b.at = [x, y]; ui.push(b); });
  return {seat:[s, -.45, 2.95, -.45], tick:(t, dt, p) => { lights.forEach((l, i) => l.visible = sin(i * 12.9 + floor(t * .7 + i * .21) * 7.1) > -.45); ui.forEach((b, i) => { const k = (t * .22 - i * .06) % 1, e = k < .3 ? 1 - (1 - k / .3) ** 3 : k > .85 ? 1 - (k - .85) / .15 : 1, f = max(0, e); b.position.set(b.at[0], b.at[1] + (1 - f) * .3, .04 + (1 - f) * 1.1); b.scale.setScalar(max(.01, f)); }); frame.position.y = 1.05 + sin(t) * .04 + p * .2; }};
});

make('stage', s => {
  const pl = cyl(s, 1.05, 1.12, .28, '#1d1718', 0, .14, -.55, 40); cyl(s, .98, .98, .02, '#a63f3e', 0, .29, -.55, 40);
  box(s, 2, 1.15, .07, '#1d1718', 0, 1.02, -1.35); const bars = []; for (let i = 0; i < 13; i++) bars.push(box(s, .09, .8, .03, i % 3 ? '#e2827a' : '#f2b632', -.84 + i * .14, 1.0, -1.3, .8));
  const me = person(s, .05, .3, -.55, '#ffffff', true); me.g.scale.setScalar(1.15); cyl(s, .013, .013, .85, '#d9cfcf', .05, .72, -.2, 6); ball(s, .05, '#1d1718', .05, 1.15, -.21);
  const beams = [-1, 1].map(k => { const b = new T.Mesh(new T.ConeGeometry(.42, 2.4, 24, 1, true).translate(0, -1.2, 0), new T.MeshBasicMaterial({color:'#ffe3a3', transparent:true, opacity:.2, depthWrite:false, side:2})); b.position.set(k * 1.05, 2.4, -.75); s.add(b); b.k = k; ball(s, .09, '#1d1718', k * 1.05, 2.42, -.75); cyl(s, .022, .03, 2.4, '#1d1718', k * 1.05, 1.2, -.8, 8); return b; });
  const cs = ['#ffffff', '#f2b632', '#5f93b3', '#e2827a', '#efe5e1'], crowd = [];
  for (let r = 0; r < 3; r++) for (let i = 0; i < 8 - r; i++) { const g = group(s, (i - (7 - r) / 2) * .29, 0, .52 + r * .32); if (abs(g.position.x) > 1.45 - r * .27) { g.position.x *= .9; } cyl(g, .07, .09, .24, cs[floor(rnd() * 5)], 0, .14, 0, 9); ball(g, .075, ['#b87d57', '#8a5a3f', '#d9a679'][i % 3], 0, .33, 0); const a = box(g, .035, .2, .035, '#b87d57', .1, .32, 0); a.visible = rnd() > .5; crowd.push(g); }
  return {seat:[s, .05, 2.05, -.4], tick:(t, dt, p) => { me.a1.rotation.x = -1.35 + sin(t * 2) * .2; me.a2.rotation.set(-.6 + sin(t * 2.7) * .7, 0, .5 + sin(t * 1.9) * .3); me.head.rotation.y = sin(t * .9) * .5; me.hips.rotation.y = sin(t * .7) * .25; me.body.rotation.x = .06 + sin(t * 2.7) * .04; bars.forEach((b, i) => b.scale.y = .2 + abs(sin(t * 2.3 + i * .9) * cos(t * 1.1 + i * 1.7)) * .95); beams.forEach(b => b.rotation.set(-.12, 0, b.k * (-.42 + sin(t * .8 + b.k) * .16))); crowd.forEach((g, i) => g.position.y = max(0, sin(t * 5 + i * 1.9)) * (.04 + p * .45)); }};
});

make('campus', s => { // red brick college with a clock tower
  const b = group(s, 0, 0, -.35), red = '#a94a42', wht = '#f7efe9'; box(b, 2.5, .8, .75, red, 0, .4, 0); box(b, 2.6, .07, .85, wht, 0, .83, 0); box(b, .72, 1.75, .8, red, 0, .87, .06); box(b, .82, .08, .9, wht, 0, 1.76, .06); box(b, .5, .3, .5, red, 0, 1.94, .06); cyl(b, 0, .42, .5, '#3a1416', 0, 2.34, .06, 4).rotation.y = PI / 4;
  for (let i = 0; i < 8; i++) { const x = (i < 4 ? -1.13 + i * .23 : .44 + (i - 4) * .23); box(b, .12, .38, .02, '#3a1416', x, .25, .38); cyl(b, .06, .06, .02, '#3a1416', x, .44, .38, 14).rotation.x = PI / 2; box(b, .11, .16, .02, '#cfe6f2', x, .67, .38); }
  box(b, .26, .5, .02, '#3a1416', 0, .25, .47); cyl(b, .13, .13, .02, '#3a1416', 0, .5, .47, 18).rotation.x = PI / 2;
  const f = group(b, 0, 1.36, .47); cyl(f, .24, .24, .03, wht, 0, 0, 0, 28).rotation.x = PI / 2; const h1 = group(f, 0, 0, .025), h2 = group(f, 0, 0, .03); box(h1, .03, .13, .01, '#1d1718', 0, .055, 0); box(h2, .02, .2, .01, '#a63f3e', 0, .09, 0);
  box(s, .3, .015, 1.35, '#e9d6c6', 0, .008, .75); [[-1.35,.1,1.1],[1.35,.15,1.2],[-.75,.75,.9],[.8,.8,1],[-.5,1.3,.6],[1.2,.95,.55]].forEach(([x, z, k], i) => tree(s, x * .95, z, k, i % 2 ? '#5f8a57' : '#769c62'));
  const walk = ['#ffffff', '#f2b632', '#23568f', '#c8403d'].map((c, i) => { const p = person(s, 0, 0, 0, c); p.g.scale.setScalar(.42); return p; });
  return {seat:[b, 0, 3.05, .06], tick:(t, dt, p) => { h2.rotation.z = -t * 1.2; h1.rotation.z = -t * .1; walk.forEach((w, i) => { const k = (t * .13 * (1 + i * .12) + i / 4) % 1, go = i % 2 ? k : 1 - k; w.g.position.set((i % 2 ? .07 : -.07), abs(sin(t * 6)) * .02 + p * .2, .3 + go * 1.05); w.g.rotation.y = i % 2 ? 0 : PI; w.l1.rotation.x = sin(t * 6 + i) * .6; w.l2.rotation.x = -sin(t * 6 + i) * .6; w.a1.rotation.x = -sin(t * 6 + i) * .5; w.a2.rotation.x = sin(t * 6 + i) * .5; }); }};
});

make('dance', s => {
  const pads = [], pc = ['#f2b632', '#ffffff', '#e2827a', '#5f93b3', '#3a1416'].map(c => mat(c, .35)); for (let x = 0; x < 4; x++) for (let z = 0; z < 4; z++) { const p = box(s, .46, .06, .46, pc[0], -.72 + x * .48, .03, -.85 + z * .48); p.i = x * 5 + z * 3; pads.push(p); }
  const me = person(s, 0, .07, -.12, '#ffffff', true); me.g.scale.setScalar(1.55);
  const face = (d, x, y, z, ax) => { const c = cyl(d, .035, .035, .012, '#1d1718', x, y, z, 10); if (ax === 'x') c.rotation.z = PI / 2; if (ax === 'z') c.rotation.x = PI / 2; };
  const dice = [[-1.05, 1.05, '#ffffff'], [-.6, 1.3, '#f2b632']].map(([x, z, c]) => { const d = group(s, x, .17, z); box(d, .33, .33, .33, c, 0, 0, 0); face(d, 0, .167, 0); for (const k of [-.08, .08]) { face(d, k, k, .167, 'z'); face(d, .167, k, k, 'x'); face(d, k, -.167, k); face(d, k, -.167, -k); } return d; });
  const spk = group(s, 1.3, 0, -.55, -.5); box(spk, .42, .95, .36, '#1d1718', 0, .47, 0); const c1 = cyl(spk, .14, .14, .04, '#e2827a', 0, .28, .18, 20), c2 = cyl(spk, .09, .09, .04, '#f2b632', 0, .66, .18, 20); c1.rotation.x = c2.rotation.x = PI / 2;
  const cm = group(s, 1.05, 0, .85, -2.4); for (let i = 0; i < 3; i++) { const l = cyl(cm, .015, .015, .72, '#1d1718', cos(i * 2.1) * .12, .33, sin(i * 2.1) * .12, 6); l.rotation.set(sin(i * 2.1) * -.35, 0, cos(i * 2.1) * .35); } box(cm, .3, .2, .18, '#3a1416', 0, .76, 0); cyl(cm, .075, .085, .16, '#efe5e1', 0, .76, .16, 18).rotation.x = PI / 2; const rec = ball(cm, .022, '#ff6a5c', -.1, .89, 0, 1.4);
  const notes = [0, 1, 2].map(i => { const n = group(s); ball(n, .06, '#ffffff', 0, 0, 0).scale.x = 1.3; box(n, .02, .26, .02, '#ffffff', .065, .13, 0); box(n, .1, .05, .02, '#ffffff', .1, .24, 0); return n; });
  return {seat:[s, 0, 2.3, -.12], tick:(t, dt, p) => { const b = t * 3.4; pads.forEach(q => q.material = pc[floor(t * 1.8 + q.i * 1.37) % 5]);
    me.hips.position.y = .42 + abs(sin(b)) * (.05 + p * .5); me.hips.rotation.set(0, sin(b * .5) * .7 + p * sin(b) * 2, sin(b) * .16); me.body.rotation.z = -sin(b + .6) * .24; me.head.rotation.set(sin(b * 2) * .14, 0, sin(b + 1) * .3); me.a1.rotation.z = -1.5 - sin(b * 1.3) * 1.2; me.a2.rotation.z = 1.2 + sin(b * .9 + 1) * 1.4; me.a1.rotation.x = sin(b) * .6; me.l1.rotation.z = -.12 - max(0, sin(b)) * .7; me.l2.rotation.z = .12 + max(0, -sin(b)) * .7;
    dice.forEach((d, i) => { const k = (t * .3 + i * .16) % 1, a = k < .35 ? k / .35 : 1, n = floor(t * .3 + i * .16); d.position.y = .2 + sin(a * PI) * (1 + p); d.rotation.set((n + a) * PI, i * .5 + (n + a) * PI / 2, 0); }); c1.scale.set(1 + sin(b * 2) * .12, 1, 1 + sin(b * 2) * .12); rec.visible = t % 1 > .4;
    notes.forEach((n, i) => { const k = (t * .3 + i / 3) % 1; n.position.set(1.25 + sin(k * 6 + i) * .2, 1.1 + k * 1.3, -.4); n.scale.setScalar(sin(k * PI)); }); }};
});

make('travel', s => {
  const peak = (x, z, r, h) => { cyl(s, 0, r, h, '#8a5a3f', x, h / 2, z, 7); cyl(s, 0, r * .36, h * .36, '#ffffff', x, h * .825, z, 7); }; peak(-.45, -.7, .85, 1.75); peak(.5, -.85, .62, 1.15);
  const sea = put(s, new T.CircleGeometry(.62, 30), '#5f93b3', .75, .012, .75); sea.rotation.x = -PI / 2; sea.castShadow = false;
  const palm = group(s, .1, 0, .95); for (let i = 0; i < 4; i++) cyl(palm, .035, .045, .19, '#a2794e', i * .035, .09 + i * .17, 0, 7).rotation.z = -.16; for (let i = 0; i < 6; i++) { const l = group(palm, .13, .72, 0, i * PI / 3); const f = box(l, .42, .02, .11, '#5f8a57', .19, -.05, 0); f.rotation.z = -.35; }
  const um = group(s, .62, 0, .3); cyl(um, .012, .012, .45, '#ffffff', 0, .22, 0, 6); cyl(um, 0, .24, .13, '#c8403d', 0, .48, 0, 8);
  const cx = group(s), car = group(cx); box(car, .24, .1, .46, '#c8403d', 0, .1, 0); box(car, .2, .09, .22, '#cfe6f2', 0, .19, -.02); for (const x of [-.11, .11]) for (const z of [-.14, .14]) cyl(car, .05, .05, .04, '#1d1718', x, .05, z, 12).rotation.z = PI / 2;
  const orb = group(s, 0, 2.05, 0), pl = group(orb, 1.45, 0, 0); const f = cyl(pl, .1, .07, .7, '#ffffff', 0, 0, 0, 12); f.rotation.x = PI / 2; ball(pl, .1, '#ffffff', 0, 0, .35); box(pl, 1, .025, .2, '#a63f3e', 0, 0, .05); box(pl, .36, .02, .12, '#a63f3e', 0, .02, -.32); box(pl, .02, .2, .14, '#a63f3e', 0, .11, -.32);
  const bal = group(s, -1.05, 1.7, .55); ball(bal, .32, '#f2b632', 0, .35, 0).scale.y = 1.15; for (let i = 0; i < 4; i++) { const r = put(bal, G('br', () => new T.TorusGeometry(.322, .022, 5, 40)), '#c8403d', 0, .35, 0); r.rotation.y = i * PI / 4; r.scale.y = 1.15; } box(bal, .15, .12, .15, '#8a5a3f', 0, -.2, 0);
  const clouds = [[-1, 1.35, -.2], [.9, 1.75, -.6]].map(([x, y, z]) => { const c = group(s, x, y, z); ball(c, .14, '#ffffff', 0, 0, 0); ball(c, .19, '#ffffff', .19, .04, 0); ball(c, .12, '#ffffff', .4, 0, 0); return c; });
  return {seat:[pl, 0, .55, 0], tick:(t, dt, p) => { orb.rotation.y = -t * .5; pl.rotation.set(0, PI, -.3 - p * 2); orb.position.y = 2.05 + sin(t * .9) * .12; bal.position.y = 1.65 + sin(t * .7) * .15 + p * .4; clouds.forEach((c, i) => c.position.x = (i ? .7 : -1.1) + sin(t * .2 + i) * .35); const a = -t * .5 + 1; car.position.set(-.55 + cos(a) * .62, 0, .72 + sin(a) * .4); car.rotation.y = Math.atan2(-sin(a) * -.62, cos(a) * -.4); }};
});

const heart = group(tiles.heart.set, 0, 1.75, 0), hm = new T.Mesh(heartGeo, mat('#c8403d')); hm.castShadow = true; heart.add(hm);
const socket = put(tiles.heart.set, new T.ExtrudeGeometry(heartShape, {depth:.02, bevelEnabled:false}).rotateX(-PI / 2).scale(.8, 1, .8), '#8d3130', 0, .005, 0); socket.castShadow = false;
const buds = []; for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 1.05 + rnd() * .5, g = group(tiles.heart.set, cos(a) * r, 0, sin(a) * r); cyl(g, .012, .012, .22, '#5f8a57', 0, .11, 0, 5); ball(g, .065, ['#ffffff', '#f2b632', '#c8403d'][i % 3], 0, .25, 0); buds.push(g); }
let bloom = state().won ? 1 : 0;
tiles.heart.tick = (t, dt, p) => { bloom += ((state().won ? 1 : 0) - bloom) * min(1, dt * 1.6); heart.visible = bloom > .01; heart.scale.setScalar(max(.001, bloom * (.9 + sin(t * 3.2) ** 8 * .09))); heart.position.y = .5 + bloom * 1.2 + sin(t) * .06; heart.rotation.y = t * .6 + (1 - bloom) * 9; socket.visible = bloom < .7; buds.forEach((b, i) => b.scale.setScalar(max(.001, min(1, bloom * 3 - i * .07)))); };

/* ---------- the world behind the island ---------- */
const tmp = new T.Vector3();
const sway = {value:0}, seaMat = new T.MeshStandardMaterial({color:'#7fb3c7', roughness:.55, flatShading:true});
seaMat.onBeforeCompile = s => { s.uniforms.uT = sway; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vec2 w = (modelMatrix * vec4(position, 1.)).xz; transformed.z += sin(w.x * .55 + uT * .9) * .045 + sin(w.y * .8 - uT * .7) * .035 + sin((w.x + w.y) * 1.3 + uT * 1.3) * .02;'); };
const sea = new T.Mesh(new T.PlaneGeometry(150, 150, 110, 110), seaMat); sea.rotation.x = -PI / 2; sea.receiveShadow = true; scene.add(sea);
const dome = new T.Mesh(new T.SphereGeometry(100, 24, 16), new T.ShaderMaterial({side:T.BackSide, depthWrite:false, fog:false, uniforms:{lo:{value:new T.Color()}, hi:{value:new T.Color()}, sunC:{value:new T.Color()}, dir:{value:new T.Vector3()}},
  vertexShader:'varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader:'varying vec3 v; uniform vec3 lo, hi, sunC, dir; void main(){ vec3 n = normalize(v); float h = smoothstep(0., .34, n.y); float d = distance(n, dir); vec3 c = mix(lo, hi, h); c = mix(c, sunC, smoothstep(.047, .044, d) * .95 + smoothstep(.26, .03, d) * .28); gl_FragColor = vec4(c, 1.);\n#include <colorspace_fragment>\n}'}));
dome.renderOrder = -1; scene.add(dome);
const starGeo = new T.BufferGeometry(), sp = []; for (let i = 0; i < 420; i++) { const a = rnd() * TAU, y = rnd() * .75; sp.push(cos(a) * 90 * Math.sqrt(1 - y * y), y * 90, sin(a) * 90 * Math.sqrt(1 - y * y)); }
starGeo.setAttribute('position', new T.Float32BufferAttribute(sp, 3)); const starMat = new T.PointsMaterial({color:'#fff3da', size:2.2, sizeAttenuation:false, transparent:true, fog:false, depthWrite:false}); const starField = new T.Points(starGeo, starMat); scene.add(starField);
const comet = new T.Mesh(new T.ConeGeometry(.14, 7, 6).rotateZ(PI / 2), new T.MeshBasicMaterial({color:'#fff3da', transparent:true, fog:false})); 

const far = group(scene), movers = [], quiet = o => o.traverse(m => { m.castShadow = m.receiveShadow = false; });
far.add(comet);
const spotAt = (deg, r) => [sin(deg / 57.3) * r, -cos(deg / 57.3) * r];
const isle = (deg, r, s, kind) => { const [x, z] = spotAt(deg, r), g = group(far, x, 0, z, deg); g.scale.setScalar(s); cyl(g, 2.3, 2.7, .5, '#d9c08f', 0, 0, 0, 9); cyl(g, 1.9, 2.2, .3, '#7d9f68', 0, .35, 0, 9);
  if (kind === 0) { cyl(g, 0, 1.5, 3, '#8a6a5c', -.3, 1.8, 0, 7); cyl(g, 0, .55, 1.1, '#ffffff', -.3, 2.76, 0, 7); cyl(g, 0, .9, 1.7, '#8a6a5c', .95, 1.2, .3, 6); }
  if (kind === 1) for (let i = 0; i < 6; i++) tree(g, cos(i * 1.9) * 1.2, sin(i * 1.9) * 1.1, 2.2 + i % 3 * .6, i % 2 ? '#5f8a57' : '#769c62').position.y = .4;
  if (kind === 2) { cyl(g, .22, .34, 2.6, '#ffffff', 0, 1.7, 0, 12); cyl(g, .28, .31, .5, '#c8403d', 0, 1.5, 0, 12); cyl(g, .24, .27, .4, '#c8403d', 0, 2.4, 0, 12); cyl(g, .2, .2, .3, '#f2b632', 0, 3.1, 0, 10, .8); cyl(g, 0, .34, .35, '#3a1416', 0, 3.4, 0, 10); tree(g, 1.1, .4, 2).position.y = .4; }
  if (kind === 3) { [[2.4,.95],[1.95,.75],[1.5,.55],[1.05,.4],[.65,.3]].reduce((y, [w, h], i) => { box(g, w, h, w * .62, ['#d98a5c', '#f2b632', '#e2827a', '#f2b632', '#c8403d'][i], 0, y + h / 2, 0); return y + h; }, .5); for (const k of [-.2, 0, .2]) cyl(g, 0, .07, .3, '#f2b632', k, 3.6, 0, 6); box(g, .45, .7, .05, '#3a1416', 0, .85, .75); } // temple gopuram
  quiet(g); return g; };
isle(-62, 27, 1.5, 1); isle(-38, 38, 2.4, 0); isle(-16, 30, 1.25, 3); isle(9, 42, 2.6, 0); isle(24, 27, 1.15, 2); isle(47, 36, 1.9, 1); isle(68, 29, 1.6, 0); isle(-85, 34, 1.7, 3); isle(92, 34, 1.5, 2);
const cloud = (deg, r, y, s, v) => { const g = group(far); g.scale.setScalar(s); for (const [x, h, q] of [[0,0,.8],[.95,.25,1.05],[2,.05,.85],[1.4,-.15,.8],[-.7,-.15,.5],[2.75,-.15,.5]]) ball(g, .8, cloudMat, x, h, 0).scale.setScalar(q); quiet(g); movers.push(t => { const [x, z] = spotAt(((deg + t * v + 110) % 220 + 220) % 220 - 110, r); g.position.set(x, y + sin(t * .3 + deg) * .15, z); g.rotation.y = -(deg + t * v) / 57.3; }); };
const cloudMat = new T.MeshStandardMaterial({color:'#ffffff', roughness:1, emissive:'#ffffff', emissiveIntensity:.18});
[[-70,26,6,1,.7],[-45,34,9,1.5,.5],[-24,24,5.2,.8,.9],[-5,38,8.5,1.7,.4],[14,27,6.4,.9,.8],[34,35,9.5,1.5,.5],[55,25,5.6,1,.8],[80,33,8,1.4,.6],[-95,36,8.5,1.6,.45],[100,28,6,1,.7]].forEach(c => cloud(...c));
for (let f = 0; f < 3; f++) { const flock = group(far), birds = []; for (let i = 0; i < 7; i++) { const b = group(flock, (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .55, sin(i) * .12, Math.ceil(i / 2) * .5), w = [-1, 1].map(k => { const h = group(b); box(h, .38, .025, .13, birdMat(), k * .19, 0, 0); return h; }); birds.push(w); } quiet(flock);
  movers.push(t => { const d = ((t * (5 + f) + f * 80) % 200) - 100, [x, z] = spotAt(d, 15 + f * 5); flock.position.set(x, 3.6 + f * 1.3 + sin(t * .6 + f) * .4, z); flock.rotation.y = -d / 57.3 - PI / 2; birds.forEach((w, i) => { const a = sin(t * 7 + i) * .55; w[0].rotation.z = -a; w[1].rotation.z = a; }); }); }
function birdMat() { return mats.bird ??= new T.MeshStandardMaterial({color:'#2a2326', roughness:1}); }
for (let i = 0; i < 4; i++) { const g = group(far), s = .9 + i % 2 * .35, tri = new T.Shape(); tri.moveTo(0, 0); tri.lineTo(0, 1.7); tri.lineTo(.95, 0); g.scale.setScalar(s); box(g, 1.3, .24, .42, '#8a4b35', 0, .12, 0); cyl(g, .025, .025, 1.95, '#3a1416', -.08, 1.1, 0, 6); put(g, new T.ExtrudeGeometry(tri, {depth:.02, bevelEnabled:false}), ['#ffffff', '#f2b632', '#e2827a', '#ffffff'][i], 0, .35, 0); quiet(g);
  movers.push(t => { const v = i % 2 ? 1 : -1, d = (((i * 47 + t * v * 1.5) + 90) % 180 + 180) % 180 - 90, [x, z] = spotAt(d, 17 + i * 2.6); g.position.set(x, sin(t * 1.3 + i) * .07, z); g.rotation.set(sin(t + i) * .05, -d / 57.3 + (v > 0 ? 0 : PI), sin(t * 1.1 + i) * .07); }); }
for (let i = 0; i < 3; i++) { const g = group(far), c = ['#c8403d', '#5f93b3', '#f2b632'][i]; ball(g, .9, c, 0, 1.3, 0).scale.y = 1.15; for (let k = 0; k < 4; k++) { const q = put(g, G('bb', () => new T.TorusGeometry(.905, .05, 5, 32)), '#ffffff', 0, 1.3, 0); q.rotation.y = k * PI / 4; q.scale.y = 1.15; } box(g, .36, .28, .36, '#8a5a3f', 0, -.15, 0); quiet(g); const d0 = [-52, 30, -12][i], rr = [21, 24, 33][i]; movers.push(t => { const [x, z] = spotAt(d0 + sin(t * .08 + i) * 7, rr); g.position.set(x, 4.4 + i * 1.3 + sin(t * .5 + i * 2) * .4, z); }); }
{ const w = group(far), b = ball(w, 1, '#3f5c73', 0, 0, 0); b.scale.set(1.7, .8, .8); const bl = ball(w, .95, '#e7eef2', .1, -.16, 0); bl.scale.set(1.55, .7, .74); const tail = group(w, -1.6, .1, 0); for (const k of [-1, 1]) { const f = box(tail, .55, .07, .55, '#3f5c73', -.3, .1, k * .3); f.rotation.y = k * .6; } quiet(w);
  const jets = [0, 1, 2, 3, 4, 5].map(() => { const d = ball(w, .09, '#e7f4fa', 0, 0, 0, .4); d.castShadow = false; return d; });
  movers.push(t => { const n = floor(t / 9), k = (t / 9 % 1) * 2.4, [x, z] = spotAt([-30, 26, -8, 44, -50][n % 5], 17.5); w.visible = k < 1; w.position.set(x - 2.4 + k * 4.8, -1.5 + sin(k * PI) * 2.7, z); w.rotation.z = cos(k * PI) * .8; tail.rotation.z = sin(t * 5) * .3; jets.forEach((d, i) => { const q = (t * 1.6 + i / 6) % 1; d.position.set(.7 + (i % 2 ? 1 : -1) * q * .4, .8 + sin(q * PI) * 1.1, 0); d.visible = k > .25 && k < .8; }); }); }
const foam = Object.values(tiles).map(t => { const s = hexShape(R * 1.09); s.holes.push(new T.Path(hexShape(R * .97).getPoints())); const m = new T.Mesh(new T.ShapeGeometry(s).rotateX(-PI / 2), new T.MeshBasicMaterial({color:'#ffffff', transparent:true, opacity:.4, depthWrite:false})); m.position.copy(t.home); scene.add(m); return m; });
/* drifting petals by day, fireflies by night */
const N = 90, motes = new T.InstancedMesh(new T.OctahedronGeometry(.045), new T.MeshStandardMaterial({color:'#ffffff', emissive:'#ffffff', emissiveIntensity:.5}), N), mSeed = [...Array(N)].map(() => [rnd() * 14 - 7, rnd() * 7, rnd() * 14 - 7, rnd() * 9]), dummy = new T.Object3D(); motes.frustumCulled = false; scene.add(motes);
const air = { // sea, high sky, sun, petals
  island:['#7fb3c7', '#8fc3dc', '#fff3da', '#ffffff'], synapse:['#40191e', '#100406', '#ff8a6b', '#f2b632'], bus:['#cf948a', '#f29f86', '#fff0cf', '#ffffff'], ship:['#6aa2bf', '#6db0d6', '#fff6dc', '#ffffff'], agents:['#bf9c9a', '#b79ec6', '#fff0dc', '#a63f3e'], katha:['#4a3a5e', '#241a40', '#ffb469', '#ffd98a'],
  office:['#bb8a80', '#e8977d', '#fff0cf', '#ffffff'], stage:['#40191e', '#100406', '#ff8a6b', '#e2827a'], campus:['#86b8b4', '#7fbcd8', '#fff6dc', '#f0b9b1'], dance:['#b4504a', '#7c2430', '#ffd08a', '#f2b632'], travel:['#4f9cc2', '#5aa9da', '#fff6dc', '#ffffff'], finale:['#7fb3c7', '#f0a08a', '#fff0cf', '#f0b9b1'] };
for (const k in air) air[k] = air[k].map(c => new T.Color(c));
const backdrop = (A, B, f, az, light, wideShot, dt) => {
  const P = air[A.id], Q = air[B.id], dark = max(0, min(1, (1 - light) * 1.7)); sway.value = clock;
  seaMat.color.copy(P[0]).lerp(Q[0], f); sea.position.set(focus.x, -.86, focus.z); const u = dome.material.uniforms; u.lo.value.copy(bg); u.hi.value.copy(P[1]).lerp(Q[1], f); u.sunC.value.copy(P[2]).lerp(Q[2], f);
  const sa = az + PI + .1; u.dir.value.set(sin(sa) * .99, .1, cos(sa) * .99).normalize(); dome.position.copy(cam.position); starField.position.copy(cam.position); starMat.opacity = dark; starField.visible = dark > .02;
  far.position.set(focus.x, -.82, focus.z); far.rotation.y = az; movers.forEach(m => m(clock + 40));
  cloudMat.color.setScalar(1).lerp(bg, dark * .75); cloudMat.emissiveIntensity = .18 * (1 - dark);
  const c = clock / 5 % 1 * 6; comet.visible = dark > .4 && c < 1; comet.position.set(-14 + c * 26, 17 - c * 6, -52); comet.rotation.z = -.23; comet.material.opacity = sin(min(1, c) * PI);
  for (const o of far.children) if (o !== comet && o.getWorldPosition(tmp).distanceTo(cam.position) < 9) o.scale.setScalar(.001); else if (o !== comet) o.scale.setScalar(o.userData.s ??= o.scale.x);
  foam.forEach((m, i) => { m.position.y = -.74 + sin(clock * 1.4 + i) * .02; m.scale.setScalar(1 + (sin(clock * 1.4 + i) + 1) * .018); m.material.opacity = .42 - dark * .25; });
  motes.material.color.copy(P[3]).lerp(Q[3], f); motes.material.emissive.copy(motes.material.color); motes.material.emissiveIntensity = .35 + dark * 1.6; const S = 1 + wideShot * 1.4;
  mSeed.forEach(([x, y, z, o], i) => { const yy = dark > .4 ? y + sin(clock * .7 + o) * .5 : ((y - clock * .35 + o) % 7 + 7) % 7; dummy.position.set(focus.x + (x + sin(clock * .4 + o) * .8) * S, yy * S - .5, focus.z + (z + cos(clock * .3 + o) * .8) * S); dummy.rotation.set(clock + o, clock * .8 + o, 0); dummy.scale.set(1, dark > .4 ? 1 : .35, 1).multiplyScalar(dark > .4 ? .5 + abs(sin(clock * 1.5 + o)) * .7 : 1.15); dummy.updateMatrix(); motes.setMatrixAt(i, dummy.matrix); }); motes.instanceMatrix.needsUpdate = true;
};

/* coins */
const coinGeo = hexGeo(.24, .09, .025); coinGeo.rotateX(PI / 2).rotateZ(PI / 6).center();
const gold = new T.MeshStandardMaterial({color:'#f2b632', roughness:.35, metalness:0, emissive:'#f0a010', emissiveIntensity:.55});
for (const t of Object.values(tiles)) if (t.seat) { const [p, ...at] = t.seat; t.coin = new T.Mesh(coinGeo, gold); t.coin.castShadow = true; t.coin.position.set(...at); t.coin.y0 = at[1]; p.add(t.coin); t.coin.visible = !has(t.id); }
const bits = []; const bitGeo = new T.OctahedronGeometry(.06);
const burst = (at, n, geo = bitGeo, m = gold, size = 1) => { for (let i = 0; i < (calm ? 0 : n); i++) { const b = new T.Mesh(geo, m); b.position.copy(at); b.scale.setScalar(size); b.v = new T.Vector3((rnd() - .5) * 5, 2 + rnd() * 4, (rnd() - .5) * 5); b.life = 1.4 + rnd() * .8; scene.add(b); bits.push(b); } };

/* camera stops: [tile, angle, height angle, distance, background, light] */
const view = { island:[null, .5, .46, 24.5, '#f1e4e0', 1], synapse:['synapse', .35, .2, 9.4, '#2a1013', .5], bus:['bus', .5, .33, 8.6, '#f0d3cb', 1], ship:['ship', -.5, .27, 8.6, '#c9dde8', 1], agents:['agents', .3, .36, 8.4, '#eadbd6', 1],
  katha:['katha', .22, .2, 8.6, '#a85f5c', .7], office:['office', .55, .2, 9.2, '#e3cfc8', 1], stage:['stage', .15, .23, 8.6, '#2a1013', .55], campus:['campus', -.3, .21, 9.4, '#dce6e3', 1], dance:['dance', .2, .2, 8.6, '#d98a80', 1], travel:['travel', .45, .22, 9.6, '#bcd8e8', 1], finale:[null, .35, .44, 25, '#f3ddd5', 1] };
const plan = stops.map(s => ({el:s, id:s.dataset.stop, v:view[s.dataset.stop], c:new T.Color(view[s.dataset.stop][4])}));
let W = 1, H = 1, wide = true, slow = 0, seenFrames = 0, quality = 1;
const size = () => { W = stage.clientWidth; H = stage.clientHeight; wide = innerWidth > 820; renderer.setPixelRatio(max(.75, min(devicePixelRatio, wide ? 1.75 : 1.5) * quality)); renderer.setSize(W, H, false); };
const sizeWatch = new ResizeObserver(size); sizeWatch.observe(stage); size();

/* where are we on the page? returns 3.4 for "40% of the way from stop 3 to stop 4" */
const where = () => { const mid = wide ? innerHeight / 2 : innerHeight * .72, gap = innerHeight * .3; let f = 0;
  for (let i = 1; i < plan.length; i++) { const k = (mid - plan[i].el.getBoundingClientRect().top + gap) / (gap * 2); if (k <= 0) break; const c = min(1, k); f = i - 1 + c * c * (3 - 2 * c); }
  return f; };
const focus = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3(), look = new T.Vector3(), bg = new T.Color();
let at = where(), yaw = 0, pitch = 0, vyaw = 0, mx = 0, my = 0, sx = 0, sy = 0, last = 0, clock = 0, first = true, active = null;
const ray = new T.Raycaster(), ptr = new T.Vector2();
let down = null;
canvas.addEventListener('pointerdown', e => { down = {x:e.clientX, y:e.clientY, px:e.clientX, py:e.clientY, moved:0}; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', e => { const r = canvas.getBoundingClientRect(); if (e.pointerType === 'mouse') { mx = (e.clientX - r.left) / r.width * 2 - 1; my = (e.clientY - r.top) / r.height * 2 - 1; }
  if (!down) return; const dx = e.clientX - down.px; down.moved += abs(dx) + abs(e.clientY - down.py); yaw -= dx * .008; vyaw = -dx * .008; pitch = max(-.25, min(.5, pitch + (e.clientY - down.py) * .004)); down.px = e.clientX; down.py = e.clientY; if (down.moved > 30) tip.classList.add('off'); wake(); });
const up = e => { if (down && down.moved < 8 && e.type === 'pointerup') { const r = canvas.getBoundingClientRect(); ptr.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(ptr, cam); for (const h of ray.intersectObject(world, true)) { let o = h.object; while (o && !Object.values(tiles).some(t => t.g === o)) o = o.parent; if (o) { poke(Object.values(tiles).find(t => t.g === o).id); break; } } } down = null; };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
const poke = id => { const t = tiles[id]; if (!t) return; t.poke = 1; tip.classList.add('off'); wake(); };
coin.onclick = () => { if (active) collect(active); };

const frame = (dt) => {
  clock += dt; const goal = where(); at += (goal - at) * (calm ? 1 : 1 - Math.exp(-dt * 5)); if (abs(goal - at) < .0005) at = goal;
  const i = max(0, min(plan.length - 2, floor(at))), f = at - i, A = plan[i], B = plan[i + 1], near = plan[Math.round(at)];
  const mix = (p, q) => p + (q - p) * f, spot = (v, o) => v[0] ? o.copy(tiles[v[0]].home).setY(.95) : o.set(0, .2, 0);
  focus.lerpVectors(spot(A.v, a), spot(B.v, b), f);
  bg.copy(A.c).lerp(B.c, f); scene.fog.color.copy(bg);
  const both = A.v[0] && B.v[0], base = mix(A.v[3], B.v[3]) + (both ? sin(f * PI) * 5 : 0), region = (wide ? W * mix(A.id === 'finale' ? .64 : .54, B.id === 'finale' ? .64 : .54) : W) / H, dist = base * max(wide ? 1 : 1.14, 1.12 / region), light = mix(A.v[5], B.v[5]);
  sky.intensity = 1.55 * light; sun.intensity = 2.3 * light; const wideShot = max(A.v[0] ? 0 : 1 - f, B.v[0] ? 0 : f);
  scene.fog.near = dist + 7; scene.fog.far = dist + 50;
  if (!down) { yaw += vyaw; vyaw *= .93; if (!wideShot || goal !== at) { yaw *= 1 - min(1, dt * .9); pitch *= 1 - min(1, dt * .9); } }
  sx += (mx - sx) * min(1, dt * 4); sy += (my - sy) * min(1, dt * 4);
  const az = mix(A.v[1], B.v[1]) + yaw + (calm ? 0 : -sx * .16 + wideShot * clock * .07 % TAU), el = max(.12, min(1.3, mix(A.v[2], B.v[2]) + pitch + (calm ? 0 : sy * .07)));
  cam.position.set(focus.x + sin(az) * cos(el) * dist, focus.y + sin(el) * dist, focus.z + cos(az) * cos(el) * dist);
  cam.aspect = W / H; cam.lookAt(look.copy(focus)); const off = wide ? mix(A.id === 'finale' ? .185 : .23, B.id === 'finale' ? .185 : .23) : 0; cam.setViewOffset(W, H, -off * W, wide ? -.1 * H * (1 - wideShot) - .05 * H * wideShot : -.07 * H, W, H); cam.updateProjectionMatrix();
  sun.target.position.copy(focus); sun.position.copy(focus).add(a.set(-6, 12, 7)); const sc = 5 + wideShot * 7, c = sun.shadow.camera; if (abs(c.right - sc) > .01) { c.left = c.bottom = -sc; c.right = c.top = sc; c.near = 1; c.far = 40; c.updateProjectionMatrix(); }
  for (const t of Object.values(tiles)) {
    const mine = max(0, 1 - abs(at - plan.findIndex(p => p.v[0] === t.id))), k = mine * mine * (3 - 2 * mine);
    t.poke *= Math.exp(-dt * 2.2); const enter = calm ? 1 : max(0, min(1, (at * 2.2 + (goal > .02 || startT > .1 ? startT * 1.1 : 0)) - t.drop * .8)), e = 1 - (1 - enter) ** 3;
    t.g.position.y = k * .15 - (1 - wideShot) * (1 - k) * .4 - (1 - e) * 5 + sin(t.poke * 12) * t.poke * .16; const s0 = min(1, max(0, (max(wideShot, k) - .3) / .6)), pop = s0 >= 1 ? 1 : 1 + 2.7 * (s0 - 1) ** 3 + 1.7 * (s0 - 1) ** 2; t.set.visible = pop > .01; t.set.scale.setScalar(max(.001, pop * (.25 + .75 * e)));
    if (k > .01 || wideShot > .01) { const d = calm ? 0 : dt * (1 + t.poke * 3); t.t += d; t.tick(t.t, d, t.poke); }
    if (t.coin) { t.coin.rotation.y = clock * 2.2; t.coin.position.y = t.coin.y0 + sin(clock * 2.4) * .05; }
  }
  for (let n = bits.length - 1; n >= 0; n--) { const p = bits[n]; p.life -= dt; p.v.y -= 7 * dt; p.position.addScaledVector(p.v, dt); p.rotation.x += dt * 6; p.rotation.y += dt * 5; if (p.life < .4) p.scale.multiplyScalar(.9); if (p.life <= 0) { scene.remove(p); bits.splice(n, 1); } }
  backdrop(A, B, f, mix(A.v[1], B.v[1]), light, wideShot, dt); renderer.render(scene, cam);
  const t = near.v[0] && abs(at - Math.round(at)) < .12 && !state().hide && !has(near.id) ? tiles[near.id] : null; active = t ? near.id : null;
  if (t) { t.coin.getWorldPosition(tmp).project(cam); coin.style.transform = `translate(${((tmp.x + 1) / 2 * W).toFixed(1)}px,${((1 - tmp.y) / 2 * H).toFixed(1)}px)`; }
  coin.classList.toggle('on', !!t); if (at > (wide ? 3 : .4)) tip.classList.add('off');
};
let on = false, startT = 0, raf = 0;
/* slow device: draw fewer pixels rather than fewer frames */
const pace = dt => { if (dt <= 0 || dt > .2) return; slow += dt; if (++seenFrames < 45) return; if (slow / seenFrames > 1 / 38 && quality > .5) { quality -= .2; size(); } slow = seenFrames = 0; };
const loop = now => { raf = 0; const dt = max(0, min(.25, (now - last) / 1000)); last = now; startT += dt; frame(dt); pace(dt); if (on && !calm && !document.hidden) raf = requestAnimationFrame(loop); };
const wake = () => { if (!raf && on) raf = requestAnimationFrame(loop); };
const seen = new IntersectionObserver(e => { on = e[0].isIntersecting; if (on) { last = performance.now(); wake(); } }, {rootMargin:'0px'}); seen.observe(stage);
document.addEventListener('visibilitychange', () => { last = performance.now(); wake(); });
addEventListener('scroll', wake, {passive:true}); addEventListener('resize', wake);
frame(.016);
return { poke,
  pop:id => { const t = tiles[id]; t.coin.getWorldPosition(tmp); burst(tmp, 26); t.coin.visible = false; poke(id); },
  win:() => { Object.values(tiles).forEach((t, i) => setTimeout(() => { t.poke = 1; }, i * 90)); burst(new T.Vector3(0, 2.5, 0), 60, heartGeo, mat('#c8403d'), .16); wake(); },
  reset:() => { for (const t of Object.values(tiles)) if (t.coin) t.coin.visible = true; wake(); } };
}
