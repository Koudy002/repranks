import { EXERCISES, RepCounter } from './counter.js';
import { RANKS, rankFor, badge } from './ranks.js';
import { load, save, clean, addRep, streak, dayKey, DAILY_GOAL, DAILY_BONUS } from './store.js';

const MP = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
const BONES = [[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28]];

const $ = id => document.getElementById(id);
const video = $('video'), canvas = $('canvas'), ctx = canvas.getContext('2d');

let data = load();
let type = 'squat';
let counter = null, landmarker = null, stream = null, wakeLock = null, audio = null;
let running = false, session = { reps: 0, xp: 0 }, facing = 'user', run = 0;

let plan = { reps: 10, sets: 3, rest: 60 };
let setNo = 1, paused = false, restEnd = 0, restTick = null, lastSecond = 0;

const PLAN_FIELDS = { reps: 'setReps', sets: 'setCount', rest: 'restTime' };
for (const [key, id] of Object.entries(PLAN_FIELDS)) {
  try {
    const saved = localStorage.getItem(`repranks-${key}`);
    if ([...$(id).options].some(o => o.value === saved)) $(id).value = saved;
  } catch { /* úložiště nedostupné */ }
  plan[key] = Number($(id).value);
  $(id).addEventListener('change', () => {
    plan[key] = Number($(id).value);
    try { localStorage.setItem(`repranks-${key}`, $(id).value); } catch { /* nevadí */ }
  });
}

function showSet() {
  $('count').textContent = counter.count;
  $('setInfo').textContent = `Série ${setNo}/${plan.sets} · cíl ${plan.reps}`;
}

function clearRest() {
  clearInterval(restTick);
  restTick = null;
  $('rest').hidden = true;
}

function endSet() {
  if (!running || paused) return;
  paused = true;
  $('depth').style.height = '0';
  if (setNo >= plan.sets) {
    $('summary').textContent = `${session.reps} opakování · +${session.xp} XP`;
    $('done').hidden = false;
    say('Cvičení hotovo', true);
    return;
  }
  restEnd = Date.now() + plan.rest * 1000;
  lastSecond = 0;
  $('nextSet').textContent = `Další: série ${setNo + 1}/${plan.sets}`;
  $('rest').hidden = false;
  say('Pauza', true);
  tickRest();
  restTick = setInterval(tickRest, 200);
}

// Čas se počítá z hodin, takže sedí i po přepnutí do jiné aplikace.
function tickRest() {
  const left = Math.max(0, Math.ceil((restEnd - Date.now()) / 1000));
  $('timer').textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  if (left !== lastSecond && left > 0 && left <= 3) beep(660, 150);
  lastSecond = left;
  if (left === 0) nextSet();
}

function nextSet() {
  clearRest();
  setNo++;
  counter.reset();
  paused = false;
  showSet();
  beep(1320, 500);
  say(`Jedeme, série ${setNo}`);
}

function renderHome() {
  const { rank, next, progress } = rankFor(data.xp);
  $('badge').innerHTML = badge(rank);
  $('rankName').textContent = rank.label;
  $('bar').style.width = `${progress * 100}%`;
  $('xpText').textContent = next ? `${data.xp} XP · do ${next.label} zbývá ${Math.ceil(next.at - data.xp)}` : `${data.xp} XP · nejvyšší rank!`;
  $('streak').textContent = streak(data);
  const today = data.days[dayKey()] || { xp: 0, reps: 0 };
  $('todayReps').textContent = today.reps;
  $('quest').style.width = `${Math.min(100, today.xp / DAILY_GOAL * 100)}%`;
  $('questText').textContent = today.bonus ? `Splněno! +${DAILY_BONUS} XP` : `${today.xp} / ${DAILY_GOAL} XP · odměna +${DAILY_BONUS} XP`;
  $('exercises').innerHTML = Object.entries(EXERCISES).map(([k, e]) =>
    `<button class="ex${k === type ? ' active' : ''}" data-ex="${k}" aria-pressed="${k === type}">
       <b>${e.name}</b><span>+${e.xp} XP</span><small>celkem ${data.totals[k] || 0}</small></button>`).join('');
  $('tip').textContent = EXERCISES[type].tip;
  $('ladder').innerHTML = RANKS.map(r =>
    `<li class="${data.xp >= r.at ? 'done' : ''}${r === rank ? ' now' : ''}">${badge(r)}<span>${r.label}</span><small>${r.at} XP</small></li>`).join('');
}

function beep(freq, ms) {
  if (!audio || !$('sound').checked) return;
  const o = audio.createOscillator(), g = audio.createGain();
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.25, audio.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + ms / 1000);
  o.connect(g).connect(audio.destination);
  o.start(); o.stop(audio.currentTime + ms / 1000);
}

function say(text, queue = false) {
  if (!$('voice').checked || !window.speechSynthesis) return;
  if (!queue) speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(String(text));
  u.lang = 'cs-CZ';
  speechSynthesis.speak(u);
}

function onRep() {
  const before = rankFor(data.xp);
  const { gained, bonus } = addRep(data, type);
  save(data);
  session.reps++;
  session.xp += gained;
  const after = rankFor(data.xp);
  $('count').textContent = counter.count;
  $('gain').textContent = `+${session.xp} XP`;
  beep(880, 120);
  if (after.index > before.index) {
    $('upBadge').innerHTML = badge(after.rank);
    $('upName').textContent = after.rank.label;
    $('rankUp').hidden = false;
    setTimeout(() => { $('rankUp').hidden = true; }, 3500);
    beep(1320, 500);
    say(`Nový rank ${after.rank.label}`);
  } else if (bonus) say('Denní úkol splněn');
  else say(counter.count);
  if (counter.count >= plan.reps) endSet();
}

async function getLandmarker() {
  if (landmarker) return landmarker;
  const { PoseLandmarker, FilesetResolver } = await import(`${MP}/vision_bundle.mjs`);
  const files = await FilesetResolver.forVisionTasks(`${MP}/wasm`);
  const options = delegate => ({ baseOptions: { modelAssetPath: MODEL, delegate }, runningMode: 'VIDEO', numPoses: 1 });
  try { landmarker = await PoseLandmarker.createFromOptions(files, options('GPU')); }
  catch { landmarker = await PoseLandmarker.createFromOptions(files, options('CPU')); }
  return landmarker;
}

function stopCamera() {
  stream?.getTracks().forEach(t => t.stop());
  stream = null;
  video.srcObject = null;
}

async function openCamera() {
  stopCamera();
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('Kamera funguje jen přes HTTPS nebo localhost.');
  stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 960 }, height: { ideal: 720 } }, audio: false });
  video.srcObject = stream;
  await video.play();
  $('stage').classList.toggle('mirror', facing === 'user');
}

function errorText(e) {
  if (e.name === 'NotAllowedError') return 'Přístup ke kameře byl zamítnut. Povol ho v nastavení prohlížeče.';
  if (e.name === 'NotFoundError') return 'Nenašel jsem žádnou kameru.';
  if (e.name === 'NotReadableError') return 'Kameru právě používá jiná aplikace.';
  return `Nepodařilo se spustit: ${e.message}. Při prvním spuštění je potřeba internet.`;
}

async function start() {
  const id = ++run;
  counter = new RepCounter(type);
  session = { reps: 0, xp: 0 };
  clearRest();
  $('done').hidden = true;
  setNo = 1;
  paused = false;
  showSet();
  $('gain').textContent = '+0 XP';
  $('exName').textContent = EXERCISES[type].name;
  $('home').hidden = true;
  $('workout').hidden = false;
  $('hint').textContent = 'Spouštím kameru…';
  try {
    audio ||= new AudioContext();
    audio.resume();
    await openCamera();
    if (id !== run) return stopCamera();
    $('hint').textContent = 'Načítám rozpoznávání těla…';
    await getLandmarker();
    if (id !== run) return;
    running = true;
    wakeLock = await navigator.wakeLock?.request('screen').catch(() => null);
    loop(id);
  } catch (e) {
    console.error(e);
    if (id === run) $('hint').textContent = errorText(e);
  }
}

let lastTime = -1;
function loop(id) {
  if (!running || id !== run) return;
  if (video.readyState >= 2 && video.currentTime !== lastTime) {
    lastTime = video.currentTime;
    const w = video.videoWidth, h = video.videoHeight;
    if (canvas.width !== w) { canvas.width = w; canvas.height = h; }
    const now = performance.now();
    const res = landmarker.detectForVideo(video, now);
    ctx.clearRect(0, 0, w, h);
    const raw = res.landmarks?.[0];
    if (paused) {
      counter.lost();
    } else if (raw) {
      const lm = raw.map(p => ({ x: p.x * w, y: p.y * h, visibility: p.visibility }));
      draw(lm);
      const world = res.worldLandmarks?.[0];
      const out = counter.update(lm, world, now);
      $('hint').textContent = out.hint;
      $('depth').style.height = `${out.progress * 100}%`;
      if (out.counted) onRep();
    } else {
      counter.lost();
      $('hint').textContent = 'Nikoho nevidím, postav se do záběru';
      $('depth').style.height = '0';
    }
  }
  requestAnimationFrame(() => loop(id));
}

function draw(lm) {
  ctx.lineWidth = 5; ctx.strokeStyle = '#7cf7c4'; ctx.fillStyle = '#fff';
  const ok = i => (lm[i].visibility ?? 1) > 0.55;
  for (const [a, b] of BONES) {
    if (!ok(a) || !ok(b)) continue;
    ctx.beginPath(); ctx.moveTo(lm[a].x, lm[a].y); ctx.lineTo(lm[b].x, lm[b].y); ctx.stroke();
  }
  for (const i of new Set(BONES.flat())) {
    if (!ok(i)) continue;
    ctx.beginPath(); ctx.arc(lm[i].x, lm[i].y, 6, 0, 7); ctx.fill();
  }
}

function stop() {
  run++;
  running = false;
  clearRest();
  $('done').hidden = true;
  stopCamera();
  wakeLock?.release().catch(() => {});
  window.speechSynthesis?.cancel();
  $('workout').hidden = true;
  $('rankUp').hidden = true;
  $('home').hidden = false;
  renderHome();
}

$('exercises').addEventListener('click', e => {
  const b = e.target.closest('[data-ex]');
  if (b) { type = b.dataset.ex; renderHome(); }
});
$('start').addEventListener('click', start);
$('stop').addEventListener('click', stop);
$('restStop').addEventListener('click', stop);
$('close').addEventListener('click', stop);
$('endSet').addEventListener('click', endSet);
$('skip').addEventListener('click', nextSet);
$('addTime').addEventListener('click', () => { restEnd += 15000; tickRest(); });
$('flip').addEventListener('click', async () => {
  facing = facing === 'user' ? 'environment' : 'user';
  counter?.lost();
  try { await openCamera(); } catch (e) { $('hint').textContent = errorText(e); }
});
document.addEventListener('visibilitychange', async () => {
  if (!document.hidden && running) wakeLock = await navigator.wakeLock?.request('screen').catch(() => null);
});

$('export').addEventListener('click', () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
  a.download = `repranks-zaloha-${dayKey()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});
$('import').addEventListener('change', async e => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const next = clean(JSON.parse(await file.text()));
    if (confirm('Přepsat současný postup zálohou?')) { data = next; save(data); renderHome(); }
  } catch { alert('Tohle není platná záloha.'); }
  e.target.value = '';
});

let installEvent = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvent = e; $('install').hidden = false; });
$('install').addEventListener('click', async () => {
  await installEvent?.prompt();
  installEvent = null;
  $('install').hidden = true;
});

if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js');
renderHome();
