{
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion:reduce)');
const icon = id => `<svg viewBox="0 0 64 64" aria-hidden="true"><use href="#i-${id}"/></svg>`;

/* Edit these lists to change the site's content. */
const clues = [
  {id:'lens', name:'Magnifying glass', text:'Curiosity is how every case starts. It works for bugs too.', hint:'On the cover, next to the instructions.'},
  {id:'note', name:'Notebook', text:'One new thing learned every day. It adds up like compound interest.', hint:'Just below the cover, where I explain my one rule.'},
  {id:'ticket', name:'Bus ticket', text:'A good project is like a bus: it should get real people somewhere.', hint:'Check under the bus.'},
  {id:'badge', name:'Name badge', text:'Leading a team is like hosting a dinner. Everyone needs a seat and a job.', hint:'It belongs to a president.'},
  {id:'esc', name:'Escape key', text:'The skills are the keyboard. Nobody gets away while I hold this one.', hint:'One key on the keyboard is not a skill.'},
  {id:'phones', name:'Headphones', text:'Mysteries in one ear, music in the other, no rhythm in either foot.', hint:'Near a very bad dancer.'},
  {id:'camera', name:'Camera', text:'Editing is detective work: find the frame that tells the truth.', hint:'Look inside the viewfinder.'},
  {id:'passport', name:'Passport', text:'Mostly blank pages for now, like a notebook on the first day of term.', hint:'You need it to travel the world.'},
  {id:'watch', name:'Wristwatch', text:'The start of a collection, and a reminder to spend time on people.', hint:'It is hanging in a red sky.'}
];
const jokes = [
  'I used to hate facial hair, but then it grew on me.',
  "I told my computer I needed a break. It said no problem, it'll go to sleep.",
  'Why do programmers mix up Halloween and Christmas? Because Oct 31 equals Dec 25.',
  'I only know 25 letters of the alphabet. I don\'t know y.',
  'Why did the developer go broke? They used up all their cache.',
  'What do you call a fake noodle? An impasta.',
  'I would tell you a joke about pizza, but it\'s a bit cheesy.',
  'Why was the JavaScript developer sad? They didn\'t Node how to Express themselves.',
  'I\'m reading a book about anti-gravity. I can\'t put it down.'
];
const skills = [
  ['C++','Python','Java','SQL','React','Node.js'],
  ['Express.js','FastAPI','HTML and CSS','MongoDB','MySQL'],
  ['Machine learning','Computer vision','YOLOv8','Agentic AI'],
  ['Prompt engineering','Git and GitHub'],
  ['GitHub Copilot','Antigravity','Google AI Studio']
];
const motives = [
  ['World domination', 'Tempting, but the paperwork would be awful. Try again.'],
  ['Winning a dance contest', 'You have seen the dancing. Try again.'],
  ['To be happy in life', ''],
  ['Free parking for the watches', 'Good theory, but a watch parks itself. Try again.']
];

/* Keyboard */
$('#keys').innerHTML = skills.map((r, i) => `<div class="row">${i ? '' : '<button class="clue" data-clue="esc"></button>'}${r.map(s => `<span class="key">${s}</span>`).join('')}</div>`).join('');

/* Synapse concept graph */
const nodes = [['Arrays',90,90,1],['Pointers',250,60,1],['Linked lists',225,190,1],['Trees',400,130,1],['Recursion',90,290,1],['Graphs',440,280,0],['Sorting',260,335,1]];
const links = [[0,1],[1,2],[0,2],[2,3],[2,4],[3,5],[2,5],[4,6],[6,5],[4,2]];
$('#graph').innerHTML = links.map(([a,b]) => `<path d="M${nodes[a][1]} ${nodes[a][2]}L${nodes[b][1]} ${nodes[b][2]}" stroke="${nodes[b][3] ? '#8d7aa3' : '#d92332'}" stroke-width="4"/>`).join('')
  + nodes.map(([n,x,y,ok]) => `${ok ? '' : `<circle cx="${x}" cy="${y}" r="42" fill="none" stroke="#d92332" stroke-width="5" stroke-dasharray="150 14"/>`}<circle cx="${x}" cy="${y}" r="${ok ? 22 : 25}" fill="${ok ? '#fac421' : '#fff'}"/><text x="${x}" y="${y + (ok ? 45 : 66)}" text-anchor="middle">${n}</text>`).join('')
  + '<text x="440" y="374" text-anchor="middle" style="fill:#fac421">Ask this one next</text>';

/* Saved progress */
const KEY = 'ojas-case-v1';
let state = {found:[], start:0, end:0, hide:false};
try { Object.assign(state, JSON.parse(localStorage.getItem(KEY))); } catch {}
state.found = state.found.filter(id => clues.some(c => c.id === id));
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} };

let timer;
const toast = (title, text) => {
  const t = $('#toast'); t.replaceChildren();
  const b = document.createElement('strong'); b.textContent = title;
  t.append(b, text); t.classList.add('up');
  clearTimeout(timer); timer = setTimeout(() => t.classList.remove('up'), 5200);
};
const go = (el, block = 'center') => el.scrollIntoView({behavior: calm.matches ? 'auto' : 'smooth', block});
const all = () => state.found.length === clues.length;

const threads = () => {
  const box = $('#cork').getBoundingClientRect(), lis = $$('#notes li'), out = {front:'', back:''};
  const got = lis.filter(l => !l.classList.contains('miss')).map(l => { const r = l.getBoundingClientRect(); return [r.left + r.width / 2 - box.left, r.top - box.top + 2]; });
  got.slice(1).forEach(([x,y], i) => {
    const [a,b] = got[i], flat = Math.abs(y - b) < 60;
    out[flat ? 'front' : 'back'] += `<path d="M${a} ${b}Q${(a + x) / 2} ${(b + y) / 2 + (flat ? 12 : 0)} ${x} ${y}"/>`;
  });
  $('.front').innerHTML = out.front; $('.back').innerHTML = out.back;
};

const draw = () => {
  $$('.clue').forEach(b => {
    const got = state.found.includes(b.dataset.clue);
    b.classList.toggle('got', got); b.disabled = got;
  });
  $('#count').textContent = state.end ? 'Case closed' : `${state.found.length} of ${clues.length} clues`;
  $('#hint').textContent = state.end ? 'See the verdict' : all() ? 'Close the case' : 'Give me a hint';
  $('#slots').innerHTML = clues.map(c => `<li class="${state.found.includes(c.id) ? 'got' : ''}">${icon(c.id)}</li>`).join('');
  $('#notes').innerHTML = clues.map(c => { const g = state.found.includes(c.id);
    return `<li class="${g ? '' : 'miss'}">${icon(c.id)}<div><strong>${g ? c.name : 'Still missing'}</strong>${g ? c.text : c.hint}</div></li>`; }).join('');
  $('#tracker').hidden = state.hide; $('#showgame').hidden = !state.hide;
  threads(); verdict();
};

const verdict = () => {
  const v = $('#verdict');
  if (state.end) {
    const s = Math.max(1, Math.round((state.end - state.start) / 1000)), m = Math.floor(s / 60);
    const time = m ? `${m} min ${s % 60} sec` : `${s} sec`;
    $('#board-title').textContent = 'It all connects';
    $('#board-text').textContent = 'Every clue led to the same place.';
    v.innerHTML = `<div class="won"><h3>Case closed</h3>
      <p>You found all nine clues in ${time} and got the motive right. The work, the jokes, the travel and the terrible dancing all come down to one thing: I want to be happy, and to make a few other people happy along the way.</p>
      <p>Your reward is the joke I save for people who read to the end:</p>
      <p class="reward">I'd tell you a joke about UDP, but you might not get it.</p>
      <div class="acts"><a class="btn" href="#contact">Say hello to Ojas</a><button class="btn" id="share">Copy my result</button><button class="text" id="again">Play again</button></div></div>`;
    $('#share').onclick = e => copy(`I closed the case of Ojas in ${time}: nine clues, one motive, several dad jokes.`, e.currentTarget, 'Copied');
    $('#again').onclick = () => { state = {found:[], start:0, end:0, hide:false}; save(); draw(); go($('#top'), 'start'); };
  } else if (all()) {
    $('#board-title').textContent = 'You found everything';
    $('#board-text').textContent = 'All nine clues are connected. There is one question left, and the answer is on this page.';
    if (v.querySelector('.ask')) return;
    v.innerHTML = `<div class="ask"><h3>What is Ojas's real motive?</h3><div>${motives.map((x, i) => `<button class="btn" data-m="${i}">${x[0]}</button>`).join('')}</div><p role="status" id="reply">If you're not sure, read the wish list again.</p></div>`;
    v.onclick = e => {
      const i = e.target.dataset?.m; if (i === undefined) return;
      if (motives[i][1]) { $('#reply').textContent = motives[i][1]; return; }
      state.end = Date.now(); save(); $('#toast').classList.remove('up'); draw(); v.focus({preventScroll:true}); go(v); party();
    };
  } else {
    $('#board-title').textContent = 'The evidence board';
    $('#board-text').textContent = 'Every clue you find gets pinned here. Find all nine to unlock the last question.';
    v.innerHTML = '';
  }
};

const party = () => {
  if (calm.matches) return;
  const col = ['#fac421','#d92332','#b9e0f4','#fff','#211033'];
  const box = document.createElement('div'); box.className = 'confetti'; document.body.append(box); setTimeout(() => box.remove(), 5000);
  for (let i = 0; i < 70; i++) {
    const b = document.createElement('i'); b.className = 'bit';
    b.style.cssText = `left:${Math.random() * 100}vw;background:${col[i % 5]};--x:${Math.random() * 160 - 80}px;animation-delay:${Math.random()}s`;
    box.append(b);
  }
};

const copy = async (text, btn, done) => {
  const was = btn.textContent;
  try { await navigator.clipboard.writeText(text); btn.textContent = done; }
  catch { toast('Copy this', text); return; }
  setTimeout(() => btn.textContent = was, 1800);
};

/* Wire up */
$$('.clue').forEach(b => {
  const c = clues.find(c => c.id === b.dataset.clue);
  b.innerHTML = icon(c.id); b.setAttribute('aria-label', `Pick up the ${c.name.toLowerCase()}`);
  b.onclick = () => {
    if (state.found.includes(c.id)) return;
    if (!state.start) state.start = Date.now();
    state.found.push(c.id); save(); draw();
    toast(all() ? `${c.name}. That's all nine!` : `Clue found: ${c.name.toLowerCase()}`, all() ? 'Head to the evidence board to close the case.' : c.text);
  };
});
$('#hint').onclick = () => {
  if (all()) return go($('#verdict'));
  const c = clues.find(c => !state.found.includes(c.id)), b = $(`.clue[data-clue=${c.id}]`);
  toast('Hint', c.hint); go(b);
  b.classList.remove('look'); void b.offsetWidth; b.classList.add('look');
  setTimeout(() => b.classList.remove('look'), 3000);
};
$('#hidegame').onclick = () => { state.hide = true; save(); draw(); };
$('#showgame').onclick = () => { state.hide = false; save(); draw(); };
$('#herring').onclick = () => toast('That\'s a red herring', 'It looked fishy from the start. No points, sorry.');
let j = 0;
$('#tell').onclick = () => { j = (j + 1) % jokes.length; $('#joke').textContent = jokes[j]; };
$('#move').onclick = e => { const on = $('#dancer').classList.toggle('on'); e.currentTarget.textContent = on ? 'Please make it stop' : 'Make him dance'; };
$('#copymail').onclick = e => copy('ojaskrisshnan@gmail.com', e.currentTarget, 'Copied');
draw();
const corkWatch = new ResizeObserver(threads); corkWatch.observe($('#cork'));
document.fonts?.ready.then(threads);
}
