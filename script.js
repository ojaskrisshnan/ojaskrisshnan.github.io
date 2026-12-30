const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

/* Edit these lists to change the site's content. */
const jokes = [ // [what they say, my reply, why it works]
  ['Enala mudila', 'Unaku dhan mudi iruke', '"Mudila" means "I can\'t". "Mudi" also means hair, so: but you do have hair.'],
  ['Bore adikudhu', 'Thirupi adi', '"Adikudhu" here means "I\'m bored", but "adi" is also "hit". So hit it back.'],
  ['Thookam varudhu', 'Vandha ukkara sollu', '"I\'m sleepy" is literally "sleep is coming". So when it arrives, ask it to sit down.'],
  ['Kovam varudhu', 'Bus laya, train laya?', '"I\'m getting angry" is literally "anger is coming". By bus or by train?']
];
const coins = { // scene: [what you find, where to look]
  synapse:['Learn something new every day.', 'Floating over the knowledge graph.'],
  bus:['You caught the bus.', 'It\'s riding on the roof of the bus.'],
  ship:['Safe in port.', 'Look on top of the ship\'s containers.'],
  agents:['Agent 17 was holding it.', 'It\'s above the control tower in the middle of the agents.'],
  night:['The owl didn\'t want it anyway.', 'The owl is guarding it.'],
  office:['Found on the top floor.', 'Go up to the tallest roof.'],
  stage:['The crowd goes wild.', 'Right above the person with the mic.'],
  campus:['Just in time for class.', 'At the top of the clock tower.'],
  dance:['He nearly dropped it.', 'Above the worst dancer on the island.'],
  travel:['First stop, everywhere.', 'It\'s flying with the plane.']
};
const answers = [
  ['A car collection', 'It\'s on the list, but it isn\'t the main thing.'],
  ['To be happy', ''],
  ['To win at Catan', 'Very close, honestly. Try again.'],
  ['To dance better', 'That one\'s beyond hope. Try again.']
];
const costs = [['22% of sale',104.5,'in'],['Delivery fee',11.6,'in'],['Discounts',-2.4],['Rider',-58],['Packaging',-7],['Night store',-70.2],['Result',-21.5,'net']];
const ids = Object.keys(coins);

/* ---------- page ---------- */
$('#fall').innerHTML = costs.map(([n,v,c = ''], i) => `<div class="bar ${c}" style="--n:${i}"><span>${n}</span><i style="width:${Math.abs(v) / 104.5 * 100}%"></i><b>${v < 0 ? '−' : '+'}₹${Math.abs(v)}</b></div>`).join('');
if (!calm) {
  $('#fall').classList.add('wait');
  const barWatch = new IntersectionObserver(e => { if (e[0].isIntersecting) { $('#fall').classList.remove('wait'); barWatch.disconnect(); } }, {threshold:.4});
  barWatch.observe($('#fall'));
  const ph = $('#photo');
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && scrollY < innerHeight) ph.style.setProperty('--px', (e.clientX / innerWidth * 2 - 1).toFixed(3)); }, {passive:true});
  addEventListener('scroll', () => { if (scrollY < innerHeight * 1.2) ph.style.setProperty('--sy', (scrollY / innerHeight).toFixed(3)); }, {passive:true});
}
let world = null, j = 0;
const joke = () => { $('#setup').textContent = jokes[j][0]; $('#answer').innerHTML = ''; $('#reveal').hidden = false; };
$('#reveal').onclick = () => { $('#answer').innerHTML = `<p class="say">${jokes[j][1]}</p><p class="why">${jokes[j][2]}</p>`; $('#next').focus({preventScroll:true}); $('#reveal').hidden = true; world?.poke('dance'); };
$('#next').onclick = () => { j = (j + 1) % jokes.length; joke(); };
joke();

let timer;
const toast = (title, text) => {
  const b = document.createElement('strong'); b.textContent = title;
  $('#toast').replaceChildren(b, text); $('#toast').classList.add('up');
  clearTimeout(timer); timer = setTimeout(() => $('#toast').classList.remove('up'), 4500);
};
$('#copymail').onclick = async e => {
  const b = e.currentTarget;
  try { await navigator.clipboard.writeText('ojaskrisshnan@gmail.com'); b.textContent = 'Copied'; setTimeout(() => b.textContent = 'Copy email', 1800); }
  catch { toast('My email', 'ojaskrisshnan@gmail.com'); }
};

/* ---------- game ---------- */
const KEY = 'ojas-coins-v1';
let state = {found:[], won:false, hide:false};
try { Object.assign(state, JSON.parse(localStorage.getItem(KEY))); } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} };
const has = id => state.found.includes(id), all = () => ids.every(has);
const visit = id => { const s = $(`[data-stop=${id}]`), r = s.getBoundingClientRect(), top = r.top + scrollY + (id === 'finale' ? r.height - innerHeight : Math.min(0, 0)); scrollTo({top, behavior: calm ? 'auto' : 'smooth'}); };
const collect = id => {
  if (has(id)) return;
  state.found.push(id); save(); world?.pop(id); draw();
  all() ? toast('That\'s all ten coins', 'Go to the end to finish the island.') : toast(`Coin ${state.found.length} of 10`, coins[id][0]);
};
const hint = () => {
  if (all()) return visit('finale');
  const id = ids.find(i => !has(i)); visit(id); toast('Hint', coins[id][1]);
};
const draw = () => {
  $('#count').textContent = state.won ? 'Finished' : `${state.found.length} of 10`;
  $('#hint').textContent = state.won ? 'See it' : all() ? 'Finish' : 'Hint';
  $('.hud').hidden = state.hide; $('#show').hidden = !state.hide;
  $$('.still').forEach(b => b.hidden = has(b.dataset.id));
  const p = $('#panel');
  if (state.won) {
    p.innerHTML = `<h2>You finished the island</h2><p>The work, the stage, the jokes and the travel all sit around one thing: being happy. That's the plan, anyway.</p><div class="acts row"><a class="btn" href="#contact">Get in touch</a><button class="btn line" id="again">Play again</button></div>`;
    $('#again').onclick = () => { state = {found:[], won:false, hide:false}; save(); world?.reset(); draw(); visit('island'); };
  } else if (all()) {
    p.innerHTML = `<h2>One thing is missing</h2><p>The middle of the island is empty. If you read the page, you'll know what goes there. What do I want most?</p><div class="picks">${answers.map((a, i) => `<button class="btn" data-a="${i}">${a[0]}</button>`).join('')}</div><p id="reply"></p>`;
    p.querySelectorAll('[data-a]').forEach(b => b.onclick = () => {
      const r = answers[b.dataset.a][1];
      if (r) { $('#reply').textContent = r; return; }
      state.won = true; save(); $('#toast').classList.remove('up'); draw(); world?.win(); p.focus({preventScroll:true});
    });
  } else {
    const n = 10 - state.found.length;
    p.innerHTML = `<h2>That's the whole island</h2><p>Drag to turn it around. The middle is still empty, and it takes ${n === 10 ? 'ten coins' : `${n} more ${n === 1 ? 'coin' : 'coins'}`} and one right answer to fill it.</p><div class="acts row"><button class="btn" id="find">Find a coin</button><a class="btn line" href="#contact">Get in touch</a></div>`;
    $('#find').onclick = hint;
  }
};
$('#hint').onclick = hint;
$('#hide').onclick = () => { state.hide = true; save(); draw(); };
$('#show').onclick = () => { state.hide = false; save(); draw(); };
draw();

/* ---------- 3D island ---------- */
try {
  const {build} = await import('./island.js?v=3');
  world = await build({canvas:$('#view'), stage:$('#stage'), coin:$('#coin'), tip:$('#tip'), stops:$$('[data-stop]'), calm, state:() => state, has, collect});
} catch (err) {
  console.warn('3D island unavailable, showing the plain page.', err);
  document.body.classList.add('nogl');
  ids.forEach(id => { const b = $('#coin').cloneNode(); b.className = 'still'; b.id = ''; b.dataset.id = id; b.textContent = 'Coin'; b.onclick = () => collect(id); b.style.cssText = 'min-height:44px;padding:8px 18px;border:0;border-radius:6px;background:#f2b632'; $(`[data-stop=${id}] .panel`).append(b); });
  draw();
}
