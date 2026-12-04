/* Simulador de examen: nota minima 18/20 para aprobar. Todo se guarda en el navegador (localStorage). */
const NOTA_MAX = 20, NOTA_MIN = 18;
const K_SES = 'sim_sesion', K_HIST = 'sim_historial', K_WEAK = 'sim_falladas';
const $app = document.getElementById('app');

/* ---------- utilidades ---------- */
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const save = (k, v) => localStorage.setItem(k, JSON.stringify(v));
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const fmtT = s => { const m = Math.floor(s / 60), x = s % 60; return (m >= 60 ? Math.floor(m / 60) + ' h ' + (m % 60) + ' min ' : m + ' min ') + String(x).padStart(2, '0') + ' s'; };
const fmtClock = s => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');

/* ---------- banco ---------- */
function parseBank(txt) {
  const topics = [], qs = []; let cur = null, q = null, m;
  for (const raw of txt.split(/\r?\n/)) {
    const line = raw.trim(); if (!line) continue;
    if (line.startsWith('## ')) { const [name, ctx] = line.slice(3).split(' || '); cur = { name: name.trim(), ctx: (ctx || '').trim(), n: 0 }; topics.push(cur); q = null; continue; }
    if (q && (m = line.match(/^([A-D])\.\s+(.*)$/))) { q.opts.push(m[2]); continue; }
    if (q && (m = line.match(/^ANSWER:\s*([A-D])$/))) { q.ans = m[1].charCodeAt(0) - 65; qs.push(q); cur.n++; q = null; continue; }
    q = { id: qs.length, topic: cur.name, ctx: cur.ctx, text: line, opts: [], ans: -1 };
  }
  return { topics, qs };
}
const BANK = parseBank(BANCO_TXT);
const QBY = id => BANK.qs[id];

/* ---------- estado ---------- */
let S = load(K_SES, null);   // sesion en curso
let timer = null, showGrid = false;

function startTimer() {
  clearInterval(timer);
  timer = setInterval(() => {
    if (!S || S.done || document.hidden) return;
    S.acc++; save(K_SES, S);
    const el = document.getElementById('clock'); if (el) el.textContent = fmtClock(S.acc);
  }, 1000);
}

function newSession(cfg) {
  let pool;
  if (cfg.mode === 'falladas') pool = load(K_WEAK, []);
  else if (cfg.mode === 'tema') pool = BANK.qs.filter(q => cfg.topics.includes(q.topic)).map(q => q.id);
  else pool = BANK.qs.map(q => q.id);
  if (!pool.length) { alert('No hay preguntas para esa selección.'); return; }
  const n = Math.max(1, Math.min(cfg.n || pool.length, pool.length));
  const ids = shuffle(pool).slice(0, n);
  const perm = {}; ids.forEach(id => perm[id] = shuffle([0, 1, 2, 3]));   // orden de opciones mezclado
  S = { cfg, ids, perm, ans: {}, idx: 0, acc: 0, done: false };
  save(K_SES, S); showGrid = false; startTimer(); render();
}

/* ---------- vistas ---------- */
function render() {
  if (!S) return home();
  S.done ? result() : quiz();
  window.scrollTo(0, 0);
}

function home() {
  clearInterval(timer);
  const hist = load(K_HIST, []), weak = load(K_WEAK, []);
  const best = hist.length ? Math.max(...hist.map(h => h.nota)) : null;
  const passed = hist.filter(h => h.aprobado).length;
  $app.innerHTML = `
    <h1>Simulador de examen</h1>
    <p class="muted">${BANK.qs.length} preguntas · ${BANK.topics.length} temas · aprobado con <b>${NOTA_MIN}/${NOTA_MAX}</b> o más</p>

    <div class="card">
      <h2>Examen simulacro</h2>
      <p class="muted">Preguntas al azar de todo el banco, con las opciones mezcladas. Con la casilla activada, al responder te dice al instante si acertaste (y ya no puedes cambiar esa respuesta).</p>
      <div class="row"><label>Preguntas: <input id="nExam" type="number" min="1" max="${BANK.qs.length}" value="70"></label>
        <label><input type="checkbox" id="studyExam" checked> Ver la respuesta al instante</label></div>
      <button class="primary block" id="bExam" style="margin-top:10px">Empezar examen</button>
    </div>

    <div class="card">
      <h2>Práctica por tema</h2>
      <div class="row between"><span class="muted">Elige uno o varios temas</span>
        <span><button id="allT" style="min-height:34px;padding:4px 10px">Todos</button> <button id="noT" style="min-height:34px;padding:4px 10px">Ninguno</button></span></div>
      <div class="topics">${BANK.topics.map((t, i) => `<label><input type="checkbox" class="tc" value="${i}" checked> ${esc(t.name)} <span class="muted">(${t.n})</span></label>`).join('')}</div>
      <div class="row"><label>Preguntas: <input id="nTema" type="number" min="1" max="${BANK.qs.length}" value="20"></label>
        <label><input type="checkbox" id="study" checked> Ver la respuesta al instante</label></div>
      <button class="primary block" id="bTema" style="margin-top:10px">Empezar práctica</button>
    </div>

    <div class="card">
      <h2>Repasar mis falladas</h2>
      <p class="muted">${weak.length ? `Tienes <b>${weak.length}</b> pregunta(s) que fallaste y todavía no acertaste después.` : 'Aún no tienes falladas pendientes.'}</p>
      <button class="block" id="bWeak" ${weak.length ? '' : 'disabled'}>Repasar falladas</button>
    </div>

    <div class="card">
      <h2>Mi progreso</h2>
      <div class="stats">
        <div class="stat"><b>${hist.length}</b><span class="muted">intentos</span></div>
        <div class="stat"><b>${best === null ? '—' : best.toFixed(2)}</b><span class="muted">mejor nota</span></div>
        <div class="stat"><b>${passed}</b><span class="muted">aprobados</span></div>
      </div>
      ${hist.length ? `<details style="margin-top:12px"><summary>Últimos intentos</summary>${hist.slice(-10).reverse().map(h =>
        `<p class="muted" style="margin:6px 0">${esc(h.fecha)} · ${esc(h.modo)} · ${h.aciertos}/${h.total} · <b>${h.nota.toFixed(2)}/20</b> ${h.aprobado ? '✅' : '❌'} · ${fmtT(h.seg)}</p>`).join('')}</details>
        <button class="danger" id="clr" style="margin-top:12px">Borrar historial</button>` : ''}
    </div>`;
  const $ = id => document.getElementById(id);
  $('bExam').onclick = () => newSession({ mode: 'examen', n: +$('nExam').value || 70, study: $('studyExam').checked });
  $('bTema').onclick = () => {
    const topics = [...document.querySelectorAll('.tc:checked')].map(c => BANK.topics[+c.value].name);
    if (!topics.length) return alert('Elige al menos un tema.');
    newSession({ mode: 'tema', topics, n: +$('nTema').value || 20, study: $('study').checked });
  };
  $('bWeak').onclick = () => newSession({ mode: 'falladas', n: 9999, study: true });
  $('allT').onclick = () => document.querySelectorAll('.tc').forEach(c => c.checked = true);
  $('noT').onclick = () => document.querySelectorAll('.tc').forEach(c => c.checked = false);
  if ($('clr')) $('clr').onclick = () => { if (confirm('¿Borrar todo el historial de intentos?')) { save(K_HIST, []); home(); } };
}

function quiz() {
  const id = S.ids[S.idx], q = QBY(id), perm = S.perm[id], picked = S.ans[id];
  const study = S.cfg.study, locked = study && picked !== undefined;
  const total = S.ids.length, answered = Object.keys(S.ans).length;
  const opts = perm.map((orig, pos) => {
    let cls = '';
    if (locked) cls = orig === q.ans ? 'ok' : (orig === picked ? 'bad' : '');
    else if (orig === picked) cls = 'sel';
    return `<button class="opt ${cls}" data-o="${orig}" ${locked ? 'disabled' : ''}><span class="l">${'ABCD'[pos]}.</span><span>${esc(q.opts[orig])}</span></button>`;
  }).join('');
  const fb = locked ? `<p class="fb" style="color:var(--${picked === q.ans ? 'ok' : 'bad'})">${picked === q.ans ? '✅ ¡Correcto!' : '❌ Incorrecto. La correcta es la ' + 'ABCD'[perm.indexOf(q.ans)] + ' (en verde).'}</p>` : '';
  $app.innerHTML = `
    <div class="topbar">
      <div class="row between"><b>Pregunta ${S.idx + 1} de ${total}</b><span>⏱ <b id="clock">${fmtClock(S.acc)}</b></span></div>
      <div class="bar"><i style="width:${answered / total * 100}%"></i></div>
      <div class="muted" style="margin-top:4px">Respondidas: ${answered}/${total}</div>
    </div>
    <div class="card">
      <span class="tag">${esc(q.topic)}</span>
      ${q.ctx ? `<details class="ctx" ${S.idx === 0 || q.text.startsWith('Pregunta 1.') ? 'open' : ''}><summary>Ver el caso de estudio</summary>${esc(q.ctx)}</details>` : ''}
      <div class="qtext">${esc(q.text)}</div>
      ${opts}${fb}
    </div>
    <div class="nav">
      <button id="prev" ${S.idx === 0 ? 'disabled' : ''}>← Anterior</button>
      <button id="next" ${S.idx === total - 1 ? 'disabled' : ''}>Siguiente →</button>
    </div>
    <div class="row" style="margin-top:12px">
      <button id="grid">${showGrid ? 'Ocultar' : 'Ver'} mapa de preguntas</button>
      <button class="primary" id="fin" style="margin-left:auto">Finalizar</button>
    </div>
    ${showGrid ? `<div class="grid">${S.ids.map((x, i) => `<button data-i="${i}" class="${S.ans[x] !== undefined ? 'done' : ''} ${i === S.idx ? 'cur' : ''}">${i + 1}</button>`).join('')}</div>` : ''}
    <p style="margin-top:18px"><button class="danger" id="exit">Salir sin guardar</button></p>`;
  document.querySelectorAll('.opt').forEach(b => b.onclick = () => { S.ans[id] = +b.dataset.o; save(K_SES, S); quiz(); });
  document.getElementById('prev').onclick = () => { S.idx--; save(K_SES, S); quiz(); window.scrollTo(0, 0); };
  document.getElementById('next').onclick = () => { S.idx++; save(K_SES, S); quiz(); window.scrollTo(0, 0); };
  document.getElementById('grid').onclick = () => { showGrid = !showGrid; quiz(); };
  document.querySelectorAll('.grid button').forEach(b => b.onclick = () => { S.idx = +b.dataset.i; save(K_SES, S); quiz(); window.scrollTo(0, 0); });
  document.getElementById('fin').onclick = () => {
    const falta = total - answered;
    if (falta && !confirm(`Te faltan ${falta} pregunta(s) sin responder (cuentan como mal). ¿Finalizar igual?`)) return;
    finish();
  };
  document.getElementById('exit').onclick = () => { if (confirm('¿Salir? Se pierde este intento.')) { S = null; localStorage.removeItem(K_SES); home(); } };
}

function finish() {
  const weak = new Set(load(K_WEAK, []));
  let ok = 0;
  S.ids.forEach(id => {
    if (S.ans[id] === QBY(id).ans) { ok++; weak.delete(id); } else weak.add(id);
  });
  const total = S.ids.length, nota = ok / total * NOTA_MAX, aprobado = ok / total >= NOTA_MIN / NOTA_MAX - 1e-9;
  S.done = true; S.res = { ok, total, nota, aprobado };
  save(K_WEAK, [...weak]); save(K_SES, S);
  const modo = { examen: 'Examen', tema: 'Práctica', falladas: 'Falladas' }[S.cfg.mode];
  const hist = load(K_HIST, []);
  hist.push({ fecha: new Date().toLocaleString('es-EC', { dateStyle: 'short', timeStyle: 'short' }), modo, aciertos: ok, total, nota, aprobado, seg: S.acc });
  save(K_HIST, hist);
  clearInterval(timer); render();
}

function result() {
  const { ok, total, nota, aprobado } = S.res;
  const wrong = S.ids.filter(id => S.ans[id] !== QBY(id).ans);
  const letra = (id, orig) => 'ABCD'[S.perm[id].indexOf(orig)];
  $app.innerHTML = `
    <div class="banner ${aprobado ? 'pass' : 'fail'}">
      <div class="big">${nota.toFixed(2)} / ${NOTA_MAX}</div>
      <div><b>${aprobado ? '¡APROBADO! 🎉' : 'REPROBADO: necesitas ' + NOTA_MIN + '/' + NOTA_MAX + ' o más'}</b></div>
      <div class="muted" style="margin-top:6px">${ok} de ${total} correctas · ${wrong.length} mal · tiempo: <b>${fmtT(S.acc)}</b></div>
      ${!aprobado ? `<div class="muted">Te faltaron ${Math.max(0, Math.ceil(total * NOTA_MIN / NOTA_MAX - 1e-9) - ok)} acierto(s) más.</div>` : ''}
    </div>
    <div class="row">
      <button class="primary" id="again" style="flex:1">${aprobado ? 'Dar de nuevo' : 'Repetir (nuevas preguntas)'}</button>
      <button id="home" style="flex:1">Inicio</button>
    </div>
    <h2 style="margin-top:22px">${wrong.length ? 'Las que fallaste (' + wrong.length + ')' : 'No fallaste ninguna 👏'}</h2>
    ${wrong.map(id => {
      const q = QBY(id), p = S.ans[id];
      return `<div class="rev"><span class="tag">${esc(q.topic)}</span>
        <div class="qtext">${esc(q.text)}</div>
        <div class="ans yours">${p === undefined ? '✘ Sin responder' : '✘ Tu respuesta: <b>' + letra(id, p) + '.</b> ' + esc(q.opts[p])}</div>
        <div class="ans right">✔ Correcta: <b>${letra(id, q.ans)}.</b> ${esc(q.opts[q.ans])}</div></div>`;
    }).join('')}`;
  document.getElementById('again').onclick = () => newSession({ ...S.cfg });
  document.getElementById('home').onclick = () => { S = null; localStorage.removeItem(K_SES); home(); };
}

/* ---------- arranque ---------- */
if (S && !S.done) { startTimer(); }
render();
