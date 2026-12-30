{
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion:reduce)');
const icon = id => `<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-${id}"/></svg>`;

/* Edit these lists to change the site's content. */
const jokes = [ // [what they say, my reply, why it works]
  ['Enala mudila', 'Unaku dhan mudi iruke', '"Mudila" means "I can\'t". "Mudi" also means hair, so: but you do have hair.'],
  ['Bore adikudhu', 'Thirupi adi', '"Adikudhu" here means "I\'m bored", but "adi" is also "hit". So hit it back.'],
  ['Thookam varudhu', 'Vandha ukkara sollu', '"I\'m sleepy" is literally "sleep is coming". So when it arrives, ask it to sit down.'],
  ['Kovam varudhu', 'Bus laya, train laya?', '"I\'m getting angry" is literally "anger is coming". By bus or by train?']
];
const tiles = [ // position on the island: column offset, row
  {id:'learn', name:'Learn', x:.5, y:0, text:'Something new every day.', hint:'Look near the part about learning something new every day.'},
  {id:'build', name:'Build', x:1.5, y:0, text:'Ideas are cheap. Working software isn\'t.', hint:'It\'s with the project that has 17 agents.'},
  {id:'lead', name:'Lead', x:2, y:1, text:'Good teams make good events.', hint:'Find what I do at the IEEE Computer Society.'},
  {id:'play', name:'Play', x:1.5, y:2, text:'Best with four people and a lot of sheep.', hint:'Where I mention Catan.'},
  {id:'travel', name:'Travel', x:.5, y:2, text:'First on the wish list.', hint:'At the top of the wish list.'},
  {id:'laugh', name:'Laugh', x:0, y:1, text:'Even if I\'m the only one laughing.', hint:'Next to the kadi jokes.'}
];
const answers = [
  ['A car collection', 'It\'s on the list, but it isn\'t the main thing. Try again.'],
  ['To be happy', ''],
  ['To win at Catan', 'Very close, honestly. Try again.'],
  ['To dance better', 'That one\'s beyond hope. Try again.']
];
const costs = [['22% of sale',104.5,0,'in'],['Delivery fee',11.6,0,'in'],['Discounts',-2.4],['Rider',-58],['Packaging',-7],['Night store',-70.2],['Result',-21.5,0,'net']];

$('#fall').innerHTML = costs.map(([n,v,,c = '']) => `<div class="bar ${c}"><span>${n}</span><i style="width:${Math.abs(v) / 104.5 * 100}%"></i><b>${v < 0 ? '−' : '+'}₹${Math.abs(v)}</b></div>`).join('');

/* Jokes */
let j = 0;
const joke = () => { $('#setup').textContent = jokes[j][0]; $('#answer').innerHTML = ''; $('#reveal').disabled = false; $('#reveal').hidden = false; };
$('#reveal').onclick = () => { $('#answer').innerHTML = `<p class="say">${jokes[j][1]}</p><p class="why">${jokes[j][2]}</p>`; $('#next').focus({preventScroll:true}); $('#reveal').hidden = true; };
$('#next').onclick = () => { j = (j + 1) % jokes.length; joke(); };
joke();

/* Game */
const KEY = 'ojas-island-v1';
let state = {found:[], won:false, hide:false};
try { Object.assign(state, JSON.parse(localStorage.getItem(KEY))); } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} };
const has = id => state.found.includes(id), all = () => tiles.every(t => has(t.id));
const go = el => el.scrollIntoView({behavior: calm.matches ? 'auto' : 'smooth', block:'center'});
let timer;
const toast = (title, text) => {
  const b = document.createElement('strong'); b.textContent = title;
  $('#toast').replaceChildren(b, text); $('#toast').classList.add('up');
  clearTimeout(timer); timer = setTimeout(() => $('#toast').classList.remove('up'), 4500);
};
const place = (t, i, full) => `<div class="hex ${t.core ? 'core ' : ''}${(t.core ? state.won : has(t.id)) ? 'got' : ''}" style="left:${t.x / 3 * 100}%;top:${t.y * 30}%;animation-delay:${i * .07}s">${full ? icon(t.id) + `<span>${t.name}</span>` : ''}</div>`;
const island = [...tiles, {id:'heart', name:'Happy', x:1, y:1, core:true}];

const draw = () => {
  $$('.tile').forEach(b => { b.classList.toggle('got', has(b.dataset.tile)); b.disabled = has(b.dataset.tile); });
  $('#hexes').innerHTML = island.map((t, i) => place(t, i, true)).join('');
  $('#mini').innerHTML = island.map((t, i) => place(t, i)).join('');
  $('#count').textContent = state.won ? 'Island finished' : `${state.found.length} of 6 tiles`;
  $('#hint').textContent = state.won ? 'See it' : all() ? 'Finish it' : 'Hint';
  $('#tracker').hidden = state.hide; $('#show').hidden = !state.hide;
  $('#hexes').classList.toggle('done', state.won);
  const p = $('#panel');
  if (state.won) {
    p.innerHTML = `<h2>You finished the island</h2><p>Learning, building, leading, playing, travelling and laughing all sit around the same thing: being happy. That's the plan, anyway.</p><p>Thanks for reading all the way down. Hardly anyone does.</p><div class="acts"><a class="btn" href="#contact">Get in touch</a><button class="btn" id="again">Play again</button></div>`;
    $('#again').onclick = () => { state = {found:[], won:false, hide:false}; save(); draw(); scrollTo({top:0, behavior: calm.matches ? 'auto' : 'smooth'}); };
  } else if (all()) {
    p.innerHTML = `<h2>One tile left</h2><p>The centre goes to whoever read the page. What do I want most?</p><div class="picks">${answers.map((a, i) => `<button class="btn" data-a="${i}">${a[0]}</button>`).join('')}</div><p id="reply"></p>`;
    p.querySelectorAll('[data-a]').forEach(b => b.onclick = () => {
      const r = answers[b.dataset.a][1];
      if (r) { $('#reply').textContent = r; return; }
      state.won = true; save(); $('#toast').classList.remove('up'); draw(); p.focus({preventScroll:true}); go($('#island .wrap'));
    });
  } else {
    const n = 6 - state.found.length;
    p.innerHTML = `<h2>Finish the island</h2><p>${n === 6 ? 'Six tiles are hidden on this page. Collect them to fill the outer ring' : `${n} more ${n === 1 ? 'tile' : 'tiles'} to go. Fill the outer ring`}, then answer one question to win the centre.</p><div class="acts"><button class="btn" id="find">Show me where to look</button></div>`;
    $('#find').onclick = hint;
  }
};
const hint = () => {
  if (all()) return go($('#island .wrap'));
  const t = tiles.find(t => !has(t.id)), order = $$('.tile').find(b => !has(b.dataset.tile)), next = tiles.find(x => x.id === order.dataset.tile) || t;
  toast('Hint', next.hint); go(order);
  order.classList.remove('look'); void order.offsetWidth; order.classList.add('look'); setTimeout(() => order.classList.remove('look'), 2600);
};
$$('.tile').forEach(b => {
  const t = tiles.find(t => t.id === b.dataset.tile);
  b.innerHTML = icon(t.id); b.setAttribute('aria-label', `Collect the ${t.name} tile`);
  b.onclick = () => { if (has(t.id)) return; state.found.push(t.id); save(); draw(); all() ? toast('That\'s all six', 'Go to the island to place the last tile.') : toast(`${t.name} tile collected`, t.text); };
});
$('#hint').onclick = hint;
$('#hide').onclick = () => { state.hide = true; save(); draw(); };
$('#show').onclick = () => { state.hide = false; save(); draw(); };
$('#copymail').onclick = async e => {
  const b = e.currentTarget;
  try { await navigator.clipboard.writeText('ojaskrisshnan@gmail.com'); b.textContent = 'Copied'; setTimeout(() => b.textContent = 'Copy email', 1800); }
  catch { toast('My email', 'ojaskrisshnan@gmail.com'); }
};
draw();
}
