// DI Toolkit shell: state, router, the three top sections (Examen · Guías · Calculadoras), the calculator page
// (data + answer, then folding sections), the exam topics (exam.js), the guided exercise of Control 2.
// To add a calculator: write calc/<id>.js (copy calc/anillo.js: CALCS.push({ id, group, title, norma, casos, form, run, mano, ... }))
// and add its <script> line in index.html. List, page, route and saved inputs come from that. node test.js checks it.
'use strict';
const E = DI, { esc, f, n1, num, tv, tvd, pid, defs, dim, lab, svg } = KIT;
const $ = id => document.getElementById(id);
const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
const BY = Object.fromEntries(CALCS.map(c => [c.id, c]));

// ---- state: every calculator keeps its own inputs under its id, the exam under S.exam; d + seat = guided exercise
const S = { d: 50, seat: '' };
try { Object.assign(S, JSON.parse(store.get('ditk') || '{}')); } catch (e) {}
if ('hole' in S || 'wn' in S) {   // v1 kept everything flat
  Object.assign(S, JSON.parse(JSON.stringify({ ajuste: { hole: S.hole, shaft: S.shaft }, chaveta: { fit: S.keyFit }, soldadura: { n: S.wn, e: S.wgap, a: S.wa } })));
  for (const k of ['hole', 'shaft', 'keyFit', 'wn', 'wgap', 'wa']) delete S[k];
}
// v3 shared one Ø across every calculator; now each keeps its own (S.d stays as the guided exercise's Ø)
for (const c of CALCS) S[c.id] = { d: String(S.d ?? 50), ...c.defaults, ...S[c.id] };
for (const X of EXAMS) S[X.key] = { ...X.defaults, ...S[X.key] };   // each exam keeps its inputs: S.exam (23/11), S.c4 (Control 4)
const get = k => k.split('.').reduce((o, p) => o == null ? o : o[p], S) ?? '';
function set(k, v) {
  const ps = k.split('.'); let o = S;
  while (ps.length > 1) o = o[ps.shift()];
  o[ps[0]] = v; store.set('ditk', JSON.stringify(S));
}
const sync = except => document.querySelectorAll('[data-s]').forEach(el => { if (el !== except && el.value !== String(get(el.dataset.s))) el.value = get(el.dataset.s); });
function bind(root) {
  root.querySelectorAll('[data-s]').forEach(el => {
    el.value = get(el.dataset.s);
    el.addEventListener('input', () => { set(el.dataset.s, el.value.trim()); sync(el); render(); });
  });
  root.querySelectorAll('[data-set]').forEach(b => b.addEventListener('click', () => {
    for (const [k, v] of Object.entries(JSON.parse(b.dataset.set))) set(k, v);
    sync(); render();
  }));
}
const alertBox = ([kind, t]) => `<div class="alert${kind === 'info' ? ' info' : ''}">${esc(t)}</div>`;

// ---- tabs (WAI-ARIA pattern): arrows / Home / End move between tabs; the chosen tab is remembered per kind of page
function tabs(root, key) {
  const ts = [...root.querySelectorAll('[role=tab]')], k = 'ditk-tab-' + key;
  const show = (t, focus) => {
    ts.forEach(x => { const on = x === t; x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1; $(x.getAttribute('aria-controls')).hidden = !on; });
    if (focus) t.focus();
    store.set(k, t.dataset.tab);
  };
  ts.forEach(t => {
    t.addEventListener('click', () => show(t));
    t.addEventListener('keydown', e => {
      const on = ts.filter(x => !x.hidden), i = on.indexOf(t), j = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: on.length - 1 }[e.key];
      if (j === undefined) return;
      e.preventDefault(); show(on[(j + on.length) % on.length], true);
    });
  });
  show(ts.find(t => t.dataset.tab === store.get(k)) || ts[0]);
  return { show, ts };
}

const EJ = [['medidas', 'Tus medidas', 'Ø y asiento → tu eje y tu polea a escala, con cotas'], ['pasos', 'Paso a paso', '21 pasos en SolidWorks'],
  ['ejemplo', 'Ejemplo del profesor', 'Las piezas y el plano hoja a hoja'], ['claude', 'Con Claude', 'Si usas el kit: qué decirle y qué hacer si algo falla']];

// ---- shared blocks for the calculator pages and the exam topics
const stepsHtml = st => `<ol class="hand">${st.map(([t, h]) => `<li><b>${t}</b><span>${h}</span></li>`).join('')}</ol>`;
const factsHtml = rows => rows.map(([k, v, s]) => `<div><dt>${k}</dt><dd><b>${v}</b>${s ? `<span>${s}</span>` : ''}</dd></div>`).join('');
const LEGEND = `<p class="legend"><span><i style="background:var(--you)"></i>lo que modelas y acotas</span><span><i style="background:var(--cl)"></i>tolerancia</span><span><i style="background:var(--grey)"></i>geometría que ya venía dada</span></p>`;
const sketchesHtml = (sk, legend = true) => (legend ? LEGEND : '') + `<div class="sketches">${sk.map(([t, s, svg]) => `<figure class="sk"><figcaption>${t}<span>${s}</span></figcaption>${svg}</figure>`).join('')}</div>`;
const planoHtml = pl => `<div class="tw"><table class="plano"><thead><tr><th scope="col">Cota</th><th scope="col">Se escribe</th></tr></thead><tbody>${pl.map(([sheet, rows]) =>
  `<tr class="sheet"><th colspan="2" scope="colgroup">${sheet}</th></tr>${rows.map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('')}`).join('')}</tbody></table></div>`;
// a folding section; re-renders only fill its body, so what he opened stays open
const sec = (id, title, open) => `<details class="sec" id="${id}"${open ? ' open' : ''}><summary><h2>${title}</h2></summary><div class="sec-b" id="${id}-b"></div></details>`;
const CHECK = '<svg class="ck" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7"/></svg>';

// ---- Calculadoras: the list, by group
$('calc-list').innerHTML = [...new Set(CALCS.map(c => c.group))].map((g, i) => `<section aria-labelledby="ag-${i}"><h2 id="ag-${i}">${esc(g)}</h2><ul class="links">${CALCS.filter(c => c.group === g).map(c =>
  `<li><a href="#/${c.id}"><b>${esc(c.title)} <small>${esc(c.norma)}</small></b><span>${esc(c.blurb)}</span></a></li>`).join('')}</ul></section>`).join('');

// ---- calculator page: your data and the answer side by side, everything else folded underneath
function buildCalc(c) {
  $('v-calc').innerHTML = `<p class="crumb"><a href="#/calculadoras">Calculadoras</a></p>
    <header class="page-h"><h1 id="h-calc">${esc(c.title)} <span class="norma-tag">${esc(c.norma)}</span></h1><p>${esc(c.intro)}</p></header>
    <div class="ask">
      <section class="data" aria-labelledby="h-c1"><h2 id="h-c1">Tus datos</h2><div class="form">${c.form()}</div></section>
      <section class="answer" aria-labelledby="h-c2"><h2 id="h-c2">Respuesta</h2><div class="alerts" id="c-alerts" aria-live="polite"></div><dl class="facts" id="c-tiles"></dl></section>
    </div>
    <div class="secs" id="c-out">${c.mano ? sec('c-mano', 'Cómo se hace a mano') : ''}${sec('c-sk', 'Croquis', true)}${sec('c-plano', c.planoTitle || 'Lo que escribes en el plano')}${sec('c-more', 'Valores y Toolbox')}${sec('c-src', 'Norma y de dónde salen los números')}</div>`;
  bind($('v-calc'));
}
function renderCalc(c) {
  const d = num(S[c.id].d);
  let r;
  try {
    if (!(d > 0)) throw new Error('Escribe un Ø en mm.');
    r = c.run(d, S[c.id], S);
  } catch (e) { $('c-alerts').innerHTML = alertBox(['warn', e.message]); $('c-tiles').innerHTML = ''; $('c-out').hidden = true; return; }
  $('c-out').hidden = false;
  $('c-alerts').innerHTML = (r.alerts || []).map(alertBox).join('');
  $('c-tiles').innerHTML = factsHtml(r.tiles);
  if (c.mano) $('c-mano-b').innerHTML = stepsHtml(c.mano(d, S[c.id], S));
  $('c-sk-b').innerHTML = sketchesHtml(r.sketches, c.legend !== false);
  $('c-plano-b').innerHTML = planoHtml(r.plano);
  $('c-more').hidden = !r.more;
  $('c-more-b').innerHTML = r.more || '';
  const fg = r.figure;
  $('c-src-b').innerHTML = `<div class="norma"><div class="src">${r.source}<p class="ok">Comprobado con los casos conocidos de <span class="mono">test/${esc(c.casos)}</span> (<span class="mono">node test.js</span>).</p></div>${fg ? `<figure class="fig"><div class="pic"><img src="${fg[0]}" width="${fg[1]}" height="${fg[2]}" loading="lazy" alt="${esc(fg[3])}"></div><figcaption><p class="small">${esc(fg[4])}</p></figcaption></figure>` : ''}</div>`;
}

// ---- Examen: each control in EXAMS (exam4.js = Control 4, exam.js = 23/11) as topics on one linked data set, ticked off as he learns them
const TK = (() => { try { return JSON.parse(store.get('ditk-exam-ticks') || '{}'); } catch (e) { return {}; } })();
const TOP = Object.fromEntries(EXAMS.flatMap(X => X.topics.map(t => [t.id, [X, t]])));
const today = () => new Date().toLocaleDateString('sv');
// the next control still to come, else the most recent one
const curExam = () => EXAMS.filter(X => X.date >= today()).sort((a, b) => a.date < b.date ? -1 : 1)[0] || [...EXAMS].sort((a, b) => a.date < b.date ? 1 : -1)[0];
document.querySelectorAll('[data-top="examen"] .when').forEach(el => { el.textContent = curExam().label; });
let exX = null, exT = null;
function examList() {
  const ts = exX.topics, done = ts.filter(t => TK[t.id]).length;
  $('ex-count').textContent = `${done}/${ts.length} temas listos`;
  $('ex-bar').style.transform = `scaleX(${done / ts.length})`;
  $('ex-topics').innerHTML = ts.map(t => `<li><a href="#/examen/${t.id}"${t === exT ? ' aria-current="step"' : ''}${TK[t.id] ? ' class="done"' : ''}>
    <span class="no" aria-hidden="true">${TK[t.id] ? CHECK : t.n}</span><span class="tl">${esc(t.title)}</span><span class="ts">${esc(t.short)}</span>${TK[t.id] ? '<span class="vh">(listo)</span>' : ''}</a></li>`).join('');
}
const field = X => ([k, label, hint, kind, opts]) => `<label class="fld${kind === 'text' || (opts && opts.some(o => o[1].length > 18)) ? ' wide' : ''}">${esc(label)}${hint && hint !== X.defaults[k] ? ` <span class="opt">${esc(hint)}</span>` : ''}${kind === 'select'
  ? `<select class="fv" name="${k}" data-s="${X.key}.${k}">${opts.map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join('')}</select>`
  : `<input class="fv" name="${k}" autocomplete="off" data-s="${X.key}.${k}"${kind === 'num' ? ' type="number" step="any" inputmode="decimal"' : ' spellcheck="false"'}>`}</label>`;
function buildExam(id) {
  const prev = exT, last = TOP[store.get('ditk-exam-last')], cur = curExam();
  [exX, exT] = TOP[id] || (last && last[0] === cur ? last : [cur, cur.topics[0]]);
  // switching topic keeps the view, so the CSS view entrance doesn't run: same fade + rise on the topic itself
  if (prev && prev !== exT && !matchMedia('(prefers-reduced-motion: reduce)').matches)
    $('ex-topic').animate([{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'ease-out' });
  store.set('ditk-exam-last', exT.id);
  $('h-examen').textContent = exX.title;
  const others = EXAMS.filter(X => X !== exX);
  $('ex-intro').innerHTML = `${esc(exX.intro)}${exX.guide ? ` <a href="${exX.guide[0]}">${esc(exX.guide[1])}</a>.` : ''}${exX.practice ? ` <a href="${exX.practice}" target="_blank" rel="noopener">Práctica con 10 ejercicios y simulacro</a>.` : ''}${others.length ? `<br><span class="small">Otros controles: ${others.map(X => `<a href="#/examen/${X.topics[0].id}">${esc(X.title)}</a>`).join(' · ')}</span>` : ''}`;
  const next = exX.topics[exT.n] || null;
  $('ex-topic').innerHTML = `<header class="topic-h"><h2><span class="no" aria-hidden="true">${exT.n}</span>${esc(exT.title)}</h2></header>
    <section class="pide" aria-labelledby="ex-h1"><h3 id="ex-h1">Qué te pedirá</h3><p>${esc(exT.pide)}</p><p class="small">Lo que entregas: ${esc(exT.entregas)}</p>
      ${exT.fields.length ? `<div class="form">${exT.fields.map(field(exX)).join('')}</div>` : ''}<p class="linked" id="ex-linked"></p></section>
    <div class="alerts" id="ex-alerts" aria-live="polite"></div>
    <div class="secs" id="ex-out">${sec('ex-mano', 'Hazlo a mano', true)}${sec('ex-ans', 'Compruébalo', true)}${sec('ex-teo', 'Lo que tienes que saber', true)}${sec('ex-sk', exX.legend === false ? 'Esquemas y figuras' : 'Croquis', exX.legend === false)}${sec('ex-plano', exX.planoTitle || 'Lo que escribes en el plano')}</div>
    <footer class="topic-f"><label class="donebox"><input type="checkbox" id="ex-done"${TK[exT.id] ? ' checked' : ''}> Ya sé hacerlo</label>
      <a class="btn" href="#/examen/${(next || exX.topics[0]).id}">${next ? `Siguiente: ${esc(next.short)} →` : 'Volver al primero'}</a></footer>`;
  bind($('ex-topic'));
  $('ex-done').addEventListener('change', e => { TK[exT.id] = e.target.checked; store.set('ditk-exam-ticks', JSON.stringify(TK)); examList(); });
  examList();
}
function renderExam() {
  const r = exX.solveAll(S[exX.key])[exT.id], show = (id, on) => { $(id).hidden = !on; };
  $('ex-linked').textContent = r.linked || '';
  $('ex-out').hidden = !!r.error;
  $('ex-alerts').innerHTML = r.error ? alertBox(['warn', r.error]) : (r.alerts || []).map(alertBox).join('');
  if (r.error) return;
  show('ex-mano', r.steps.length); $('ex-mano-b').innerHTML = stepsHtml(r.steps);
  show('ex-ans', r.answer.length); $('ex-ans-b').innerHTML = `<dl class="facts">${factsHtml(r.answer)}</dl>${r.more || ''}`;
  show('ex-teo', !!r.teoria); $('ex-teo-b').innerHTML = `<div class="teoria">${r.teoria || ''}</div>`;
  show('ex-sk', r.sketches.length); $('ex-sk-b').innerHTML = sketchesHtml(r.sketches, exX.legend !== false);
  show('ex-plano', r.plano.length); $('ex-plano-b').innerHTML = planoHtml(r.plano);
}

// ---- guided exercise: shaft + pulley, fixed fits h9 / D10 and keyway H9 / D10 as in the course example
document.querySelectorAll('[data-ejnav]').forEach(ol => {
  ol.innerHTML = EJ.map(([id, t, s], i) => `<li><a href="#/ejercicio/${id}" data-ej="${id}"><span class="no" aria-hidden="true">${i + 1}</span><b>${t}</b><span>${s}${id === 'pasos' ? ' · <span class="mono" data-cnt="pasos"></span>' : ''}</span></a></li>`).join('');
});
tabs($('v-medidas'), 'ej');
const depths = (d, k) => { const dt = k.dt.toFixed(3); return [tv(n1(k.t1), '+' + dt, '0.000'), tv(n1(f(d - k.t1)), '0.000', '-' + dt), tv(n1(k.t2), '+' + dt, '0.000'), tv(n1(f(d + k.t2)), '+' + dt, '0.000')]; };
const weldTxt = w => `${f(w.a)} ◺ ${w.n}x${f(w.l)}(${f(w.gap)})`;

// Tu eje: free end on the left, the keyed pulley against the collar, the welded seat on the right (STEP parts in proportion)
function shaftSide(d, seat, hub, L, c, k) {
  const p = pid(), cl = 0.4 * seat, T = 2 * seat + cl, sc = Math.min(398 / T, 190 / (1.3 * d)), x0 = 36, cy = 190;
  const X = v => x0 + v * sc, R = d / 2 * sc, Rc = 1.3 * R, xc = X(seat), xc2 = X(seat + cl), xe = X(T);
  const gx2 = xc - hub * sc, gw = Math.max(c.m * sc, 4), gx1 = gx2 - gw, gd = Math.max(c.depth * sc, 3), st = (hub - L) / 2;
  const k1 = xc - (st + L) * sc, k2 = xc - st * sc, sh = Math.min(k.b * sc, R * 0.8), yb = cy + Rc + 80;
  return svg(470, yb + 12, `Tu eje: asiento Ø${f(d)} × ${f(seat)}, polea de ${hub} contra el collar, chavetero ${L} centrado, ranura Ø${f(c.d2)} × ${f(c.m)} a ${hub} del collar`, `${defs(p)}
    <rect class="zone" x="${gx2}" y="${cy - Rc - 8}" width="${hub * sc}" height="${2 * Rc + 16}"/>
    <path class="body" d="M${x0} ${cy - R} H${gx1} V${cy - R + gd} H${gx2} V${cy - R} H${xc} V${cy - Rc} H${xc2} V${cy - R} H${xe} V${cy + R} H${xc2} V${cy + Rc} H${xc} V${cy + R} H${gx2} V${cy + R - gd} H${gx1} V${cy + R} H${x0} Z"/>
    <path class="edge" d="M${xc} ${cy - R} V${cy + R} M${xc2} ${cy - R} V${cy + R}"/>
    <rect class="cut" x="${k1}" y="${cy - sh / 2}" width="${L * sc}" height="${sh}" rx="${sh / 2}"/>
    <line class="cl" x1="${x0 - 14}" y1="${cy}" x2="${xe + 14}" y2="${cy}"/>
    <path class="ext" d="M${gx2} ${cy - Rc - 10} V30 M${xc} ${cy - Rc - 2} V30 M${k1} ${cy - sh / 2 - 2} V62 M${k2} ${cy - sh / 2 - 2} V62"/>
    ${dim(gx2, 36, xc, 36, p)}${lab((gx2 + xc) / 2, 28, 'ancho polea ' + hub)}
    ${dim(k1, 68, k2, 68, p)}${lab((k1 + k2) / 2, 60, `chavetero ${L}`)}
    <path class="ld" d="M${gx1 + gw / 2} ${cy + R - gd / 2} L${gx1 + gw / 2 + 14} ${cy + Rc + 30}"/>
    ${lab(gx1 + gw / 2 + 4, cy + Rc + 46, `ranura Ø${f(c.d2)} × ${f(c.m)} · prof. ${f(c.depth)}`, '', '', 'start')}
    ${lab((xc + xc2) / 2, cy + Rc + 20, 'collar', '', '', 'middle', true)}
    ${lab(xe, cy - R - 10, 'polea soldada', '', '', 'end', true)}
    ${dim((xc2 + xe) / 2 + 30, cy - R, (xc2 + xe) / 2 + 30, cy + R, p, 1)}${lab((xc2 + xe) / 2 + 38, cy + 6, 'Ø' + f(d), 'h9', '', 'start', true)}
    <path class="ext" d="M${x0} ${cy + R + 4} V${yb + 6} M${xc} ${cy + Rc + 2} V${yb + 6}"/>${dim(x0, yb, xc, yb, p, 1)}${lab((x0 + xc) / 2, yb - 6, 'asiento ' + f(seat), '', '', 'middle', true)}`);
}
// Tu polea, section: width, outer Ø, bore with its class
function pulleySec(d, od, hub) {
  const p = pid(), sc = Math.min(240 / od, 180 / hub), cx = 270, cy = 150, x1 = cx - hub * sc / 2, x2 = cx + hub * sc / 2, Ro = od / 2 * sc, R = d / 2 * sc;
  return svg(470, 330, `Sección de la polea: ancho ${hub}, exterior Ø${od}, agujero Ø${f(d)} D10`, `${defs(p)}
    <rect class="sec-body" fill="url(#${p}-h)" x="${x1}" y="${cy - Ro}" width="${hub * sc}" height="${Ro - R}"/>
    <rect class="sec-body" fill="url(#${p}-h)" x="${x1}" y="${cy + R}" width="${hub * sc}" height="${Ro - R}"/>
    <line class="cl" x1="${x1 - 14}" y1="${cy}" x2="${x2 + 14}" y2="${cy}"/>
    <path class="ext" d="M${x1 - 3} ${cy - R} H${x1 - 40} M${x1 - 3} ${cy + R} H${x1 - 40}"/>${dim(x1 - 32, cy - R, x1 - 32, cy + R, p)}
    ${lab(x1 - 40, cy - 4, 'Ø' + f(d), 'D10', '', 'end')}${lab(x1 - 40, cy + 14, '', '', KIT.pm(E.dev(d, 'D10')), 'end')}
    <path class="ext" d="M${x2 + 3} ${cy - Ro} H${x2 + 34} M${x2 + 3} ${cy + Ro} H${x2 + 34}"/>${dim(x2 + 26, cy - Ro, x2 + 26, cy + Ro, p)}${lab(x2 + 34, cy + 6, 'Ø' + od, '', '', 'start')}
    <path class="ext" d="M${x1} ${cy + Ro + 3} V${cy + Ro + 34} M${x2} ${cy + Ro + 3} V${cy + Ro + 34}"/>${dim(x1, cy + Ro + 28, x2, cy + Ro + 28, p)}${lab(cx, cy + Ro + 22, String(hub))}`);
}

let V = {};
function renderExercise(d) {
  const seat = num(S.seat), no = '—', al = [], K = BY.chaveta.draw, nosk = t => `<p class="small nosk">${t}</p>`;
  V = {};
  try {
    if (!(d > 0)) throw new Error('Escribe el Ø del asiento.');
    const s = E.spec(d, seat), k = s.key, c = s.circlip, j = s.join;
    if (!c) throw new Error(`El ejercicio necesita un circlip DIN 471 (Ø3 a Ø200). Para Ø${f(d)} usa las calculadoras.`);
    const keyL = j ? (j.key || j.short) : null, ok = j && keyL && j.hub > 0, cl = E.fit(d, 'D10', 'h9');
    [V.tT1, V.tDT1, V.tT2, V.tDT2] = depths(d, k);
    Object.assign(V, {
      b: f(k.b), t1: f(k.t1), t2: f(k.t2), m: f(c.m), d2: 'Ø' + f(c.d2), dD: 'Ø' + f(d), dpt2: f(d + k.t2),
      L: ok ? String(keyL) : no, hub: ok ? String(j.hub) : no, start: ok ? f((j.hub - keyL) / 2) : no, seatTxt: j ? f(seat) : no,
      odD: 'Ø' + s.od, pulleyShort: `Ø${s.od} × ${ok ? j.hub : no}`, ring: `DIN 471 - ${c.d1} x ${f(c.s)}`,
      keyCfg: `Parallel key A${k.b} x ${k.h} x ${keyL || 'L'} DIN 6885`, weld: weldTxt(s.weld),
      tSeat: tvd('Ø' + f(d), cl.shaft, 'h9'), tBore: tvd('Ø' + f(d), cl.hole, 'D10'),
      tKwS: tvd(n1(k.b), E.dev(k.b, 'H9'), 'H9'), tKwH: tvd(n1(k.b), E.dev(k.b, 'D10'), 'D10'),
      tD2: tvd('Ø' + f(c.d2), [c.d2Up, c.d2Lo], c.d2Class), tM: tvd(f(c.m), [c.mUp, c.mLo], 'H13'), tChord: tv(`(${f(s.chord)})`, null, null, null, true),
      clear: `${KIT.mn(E.mm(cl.jmin))} … ${KIT.mn(E.mm(cl.jmax))} mm`,
      keyTip: k.lens ? `Longitudes del Toolbox para ${k.b}×${k.h}: ${k.lens.join(', ')}.`
        : `El Toolbox no tiene chaveta ${k.b}×${k.h}: modélala tú (ranura ${k.b} × L, extruye ${k.h}) y guárdala como «Parallel key A${k.b} x ${k.h} x L DIN 6885».`,
      ejeSvg: ok ? shaftSide(d, seat, j.hub, keyL, c, k) : nosk('Escribe el largo del asiento para ver tu eje con la polea, el chavetero y la ranura.'),
      secSvg: K.shaftSec(d, k, 'H9', 'h9'), poleaSvg: K.hubFront(d, k, 'D10', s.od, 'D10'), detSvg: K.hubDetail(d, k, 'D10'),
      psecSvg: ok ? pulleySec(d, s.od, j.hub) : nosk('Escribe el largo del asiento: de él sale el ancho de la polea.'),
    });
    if (!j) al.push(['info', 'Sin largo de asiento faltan el ancho de la polea, el largo de la chaveta y las posiciones. Mídelo en SolidWorks (Tools › Evaluate › Measure: cara del collar + extremo del eje) y escríbelo arriba.']);
    else if (!ok) al.push(['warn', `Asiento de ${f(seat)} demasiado corto para una polea con chaveta ${k.b}×${k.h} y ranura de circlip.`]);
    else if (!j.key) al.push(['warn', `Asiento de ${f(seat)} corto para las chavetas ${k.b}×${k.h}${k.lens ? ' del Toolbox' : ''} (la más corta mide ${j.pool0}): polea de ${j.hub} y chaveta modelada por ti con L = ${keyL}.`]);
    if (!c.exact) al.push(['warn', `Ø${f(d)} no es un tamaño DIN 471 (vecinos ${c.below} / ${c.above}): se usa el anillo de ${c.d1} con su ranura normalizada Ø${f(c.d2)}. Detalle en Anillo.`]);
    if (!k.lens) al.push(['warn', `El Toolbox no tiene chaveta ${k.b}×${k.h}: tendrás que modelarla tú.`]);
  } catch (e) { al.push(['warn', e.message]); }
  $('ej-alerts').innerHTML = al.map(alertBox).join('');
  document.querySelectorAll('[data-v]').forEach(el => { el.innerHTML = el.dataset.v in V ? V[el.dataset.v] : '—'; });
  $('copy').disabled = !('keyCfg' in V);
}

// ---- table Ø7-200
{
  const pair = a => a.map(E.mm).map(KIT.mn).join(' / '), rows = [];
  for (let d = 7; d <= 200; d++) {
    const s = E.spec(d), k = s.key, c = s.circlip;
    rows.push(`<tr data-d="${d}"><td><button type="button" class="lnk">${d}</button></td><td class="m">${k.b}×${k.h}</td><td class="m">${f(k.t1)} / ${f(k.t2)}</td><td class="m">${pair(E.dev(d, 'h9'))}</td><td class="m">${pair(E.dev(d, 'D10'))}</td><td class="m">${pair(E.dev(k.b, 'H9'))}</td><td class="m">${pair(E.dev(k.b, 'D10'))}</td><td class="m">${c.d1} × ${f(c.s)}${c.exact ? '' : ' *'}</td><td class="m">Ø${f(c.d2)} ${c.d2Class} (${pair([c.d2Up, c.d2Lo])})</td><td class="m">${f(c.m)} (${pair([c.mUp, c.mLo])})</td><td class="m">${weldTxt(s.weld)}</td></tr>`);
  }
  const tb = $('full').querySelector('tbody');
  tb.innerHTML = rows.join('');
  tb.addEventListener('click', e => {
    const tr = e.target.closest('tr');
    if (!tr) return;
    for (const k of ['d', 'ajuste.d', 'chaveta.d', 'anillo.d', 'soldadura.d']) set(k, tr.dataset.d);
    sync(); render();
    $('tabla-msg').innerHTML = `Ø${tr.dataset.d} cargado en <a href="#/ajuste">Ajuste</a>, <a href="#/chaveta">Chaveta</a>, <a href="#/anillo">Anillo</a>, <a href="#/soldadura">Soldadura</a> y el ejercicio guiado.`;
  });
}

// ---- hand-in checklist
const ENTREGA = [
  ['Piezas y ensamblaje', [
    ['Material asignado en todas las piezas', 'El peso del cajetín y de la lista de materiales sale de ahí.'],
    ['Piezas normalizadas con su designación', 'Tornillos, chavetas, anillos: del Toolbox y del tamaño que toca (DIN / ISO).'],
    ['Sin errores ni interferencias', 'Árbol sin avisos de reconstrucción. Evaluate › Interference Detection en el ensamblaje.'],
  ]],
  ['Plano', [
    ['Formato y cajetín', 'Plantilla del curso, tamaño de hoja que toca, y nombre, fecha, título, escala, material y peso rellenos en cada hoja.'],
    ['Una hoja por pieza que se fabrica + conjunto', 'Las piezas normalizadas no llevan plano: van en la lista de materiales.'],
    ['Conjunto con globos y lista de materiales', 'La lista encima del cajetín y con las columnas que pide el curso.'],
    ['Vistas, secciones y detalles', 'Las justas para entender la pieza, con su etiqueta y su escala. Ejes de simetría y centros.'],
    ['Cotas', 'Todas las necesarias para fabricar, ninguna repetida, ninguna encima de otra.'],
    ['Tolerancias en las cotas que ajustan', 'Asientos, agujeros, chaveteros, ranuras: mira las calculadoras (Ajuste, Chaveta, Anillo).'],
  ]],
  ['Archivos', [
    ['PDF con todas las hojas', 'Ábrelo y míralo hoja a hoja: textos legibles, nada cortado, colores correctos.'],
    ['Pack and Go en zip', 'File › Pack and Go, con el plano abierto. Comprueba que dentro están todas las piezas.'],
    ['Nombres de archivo como pide el enunciado', ''],
    ['Subido, y abierto lo subido', 'Descarga lo que has subido y comprueba que es la versión buena.'],
  ]],
];
$('entrega-list').innerHTML = ENTREGA.map(([title, items]) => `<div class="phase">${title}</div><ol class="steps">${items.map(([t, s]) =>
  `<li class="step"><input type="checkbox"><div><div class="hd"><b>${t}</b></div>${s ? `<div class="bd"><ul><li>${s}</li></ul></div>` : ''}</div></li>`).join('')}</ol>`).join('');

// ---- Tarea 38/39 · reductora: the solved gearbox, part by part (values from the handed-in Task 39 drawing)
// [title, calculator ids, hand steps, drawing rows]
const REDUCTORA = [
  ['Engranaje soldado · T38', ['engranaje', 'soldadura'], [
    ['Módulo transversal', 'mt = m / cos β = 5 / cos 20° = 5.321'],
    ['Diámetro primitivo', 'dp = z · mt = 21 × 5.321 = <b>111.74</b>'],
    ['Diámetro exterior', 'de = dp + 2m = 111.74 + 10 = <b>121.74</b>'],
    ['Toolbox', 'DIN helical gear 5M 21T 20HA 20PA 15FW · la mano no la da el enunciado: RH'],
    ['Soldadura en el Ø65', 'a 4, 2 cordones de 80 con hueco 25 por lado: 2 × (80 + 25) = 210 ≥ π × 65 = 204.2 ✔'],
  ], [
    ['Hoja del eje', [['Asiento del engranaje', tv('Ø65', '0.000', '-0.030', 'h7')]]],
    ['Hoja del engranaje', [['Agujero', tv('Ø65', '+0.046', '0.000', 'H8')], ['Ancho', '<span class="big">15</span>'],
      ['Tabla GEAR DATA', '<span class="small">m 5 · z 21 · β 20° RH · α 20° · dp 111.74 · de 121.74 · b 15</span>']]],
    ['Conjunto', [['Soldadura, a cada lado', '<span class="big">4 2x80(25)</span>'], ['Tabla de soldaduras', '<span class="big">4X80(25){320}</span>']]],
  ]],
  ['Polea y chaveta · T38', ['engranaje', 'chaveta'], [
    ['Polea Z de unos 111 (como el engranaje)', 'tabla de la correa Z: D 118 · β 38° · a 10 · b 6 · h 12 · c 13'],
    ['Asiento de la polea', 'el profesor agranda el eje a <b>Ø40</b>'],
    ['Chaveta DIN 6885 (Ø38–44)', 'b × h = 12 × 8 · t1 5 · t2 3.3 · largo mínimo 32 → <b>A12 x 8 x 32</b>'],
    ['Fondo del chavetero en el eje', '40 − t1 = 40 − 5 = <b>35</b>'],
    ['Fondo del chavetero en el cubo', '40 + t2 = 40 + 3.3 = <b>43.3</b>'],
  ], [
    ['Hoja del eje', [['Asiento de la polea', tv('Ø40', '0.000', '-0.025', 'h7')], ['Chavetero · ancho', tv('12', '+0.043', '0.000', 'H9')],
      ['Chavetero · fondo desde abajo', tv('35', '0.0', '-0.2')], ['Chavetero · largo', '<span class="big">32</span>']]],
    ['Hoja de la polea', [['Agujero', tv('Ø40', '+0.039', '0.000', 'H8')], ['Chavetero · ancho', tv('12', '+0.120', '+0.050', 'D10')],
      ['Chavetero · fondo', tv('43.3', '+0.2', '0.0')], ['Garganta', '<span class="big">Ø118 · 38°</span>']]],
    ['Lista de materiales', [['Chaveta', '<span class="mono">Parallel key A12 x 8 x 32 DIN 6885</span>']]],
  ]],
  ['Caja y asientos de los rodamientos · T39', ['rodamiento'], [
    ['Aro exterior Ø90 (ISO 492)', '0 / −15 µm'],
    ['Juego máximo ≤ 34', 'ES − (−15) ≤ 34 → ES ≤ 19'],
    ['Juego mínimo ≥ 2', 'EI − 0 ≥ 2 → EI ≥ 2'],
    ['Letra G en Ø90', 'EI = +12 ✔'],
    ['Sube el IT', 'G5 12/27 ✘ · G4 12/22 ✘ · G3 12/18 ✔ → <b>90 G3</b>, juego 12 a 33'],
    ['SolidWorks no tiene G3', 'cota con desviaciones +0.018 / +0.012 escritas a mano y el texto « G3» detrás'],
    ['Eje (de las tareas anteriores)', '50 k5 (+13 / +2) con el aro interior 0 / −12 → apriete 2 a 25'],
  ], [
    ['Hoja de la caja', [['Caja', '<span class="big">Ø150 × 70 · interior Ø80</span>'], ['Alojamientos, uno por cara', tv('Ø90', '+0.018', '+0.012', 'G3')],
      ['Fondo de cada alojamiento', '<span class="big">20</span> <span class="small">= B del rodamiento</span>']]],
    ['Hoja del eje', [['Asientos de los rodamientos', tv('Ø50', '+0.013', '+0.002', 'k5')]]],
  ]],
  ['Retén · T39', [], [
    ['Uno por rodamiento', 'en el eje de Ø50 → retén radial DIN 3760 forma A, d1 = 50'],
    ['Exterior y ancho', 'tabla del fabricante para d1 50 → <b>50 × 72 × 8</b>'],
    ['Material', 'NBR (caucho nitrilo), el normal para aceite'],
    ['No está en el Toolbox', 'pieza propia con el nombre «DIN 3760 A 50x72x8», así sale bien en la lista de materiales'],
    ['Alojamiento', 'el Ø72 en H8 (DIN 3760 / ISO 6194-1) y tan hondo como el retén: 8'],
  ], [
    ['Hoja de la tapa', [['Cajera del retén', tv('Ø72', '+0.046', '0.000', 'H8')], ['Profundidad', '<span class="big">8</span>']]],
    ['Lista de materiales', [['Retén, 2 uds.', '<span class="mono">DIN 3760 A 50x72x8 · NBR</span>']]],
  ]],
  ['Tapa y tornillos · T39', [], [
    ['Tapa, una por cara', 'disco Ø130 × 10: menor que la caja (Ø150), mayor que el alojamiento (Ø90)'],
    ['Retén dentro', 'cajera Ø72 H8 de 8; el resto, Ø66 pasante: el reborde sujeta el retén y el eje Ø50 pasa holgado'],
    ['Tornillos', '4 por tapa, <b>DIN 912 M6 x 16</b> del Toolbox → 8 en total'],
    ['Agujeros de paso', 'Ø6.6 (ISO 273, serie media para M6) sobre una circunferencia Ø104'],
    ['Roscas en la caja', 'M6 con 12 de rosca y broca Ø5 de 15, en cada cara, sobre el mismo Ø104'],
    ['Rosca que agarra', '16 − 10 de tapa = 6 (= 1 × d, justo)'],
  ], [
    ['Hoja de la tapa', [['Tapa', '<span class="big">Ø130 × 10</span>'], ['Agujeros', '<span class="big">4x Ø6.6 THRU</span> <span class="small">sobre Ø104</span>'],
      ['Paso del eje', '<span class="big">Ø66</span>']]],
    ['Hoja de la caja', [['Roscas, en cada cara', '<span class="big">4x M6 ↧12 (Ø5 ↧15)</span> <span class="small">sobre Ø104</span>']]],
    ['Lista de materiales', [['Tornillos, 8 uds.', '<span class="mono">DIN 912 M6 x 16</span>']]],
  ]],
  ['Circlips · T39', ['anillo'], [
    ['Anillo', 'eje Ø50 → <b>DIN 471 - 50 x 2</b>, uno por rodamiento'],
    ['Ranura', 'd2 Ø47 h12 · m 2.15 H13 · profundidad (50 − 47) / 2 = 1.5'],
    ['Posición', 'a 20 del collar = B del rodamiento: el anillo pega al aro interior'],
  ], [
    ['Hoja del eje', [['Ranura · fondo', tv('Ø47', '0.00', '-0.25', 'h12')], ['Ranura · ancho', tv('2.15', '+0.14', '0.00', 'H13')],
      ['Ranura · posición, a cada lado', '<span class="big">20</span> <span class="small">del collar</span>']]],
    ['Lista de materiales', [['Anillo, 2 uds.', '<span class="mono">Circlip DIN 471 - 50 x 2</span>']]],
  ]],
  ['Plano: 6 hojas', [], [
    ['Conjunto · A3', 'sección A-A, globos, lista de materiales (11 posiciones) y tabla de soldaduras'],
    ['Eje · A4', 'asientos k5 / h7, chavetero con sección B-B, ranuras de los circlips'],
    ['Engranaje · A4', 'agujero H8, ancho y tabla GEAR DATA'],
    ['Polea · A4', 'garganta, agujero H8 y chavetero con sección C-C'],
    ['Caja · A3', 'alojamientos G3 y roscas, sección D-D'],
    ['Tapa · A4', 'cajera del retén y agujeros, sección E-E · rodamientos, chaveta, retenes, circlips y tornillos sin hoja: van en la lista'],
  ], []],
  ['Lo que quedó flojo', [], [
    ['Caja de una pieza', 'no se puede montar: el engranaje no pasa por los bordes del Ø80. En real, caja partida'],
    ['Rosca corta', 'el M6 x 16 agarra 6; un M6 x 20 agarraría 10 y cabe en los 12 de rosca'],
    ['Chaveta', 'la de 32 (el mínimo del profesor) es más larga que el cubo de la polea (13)'],
    ['Lista de materiales', 'la fila de los tornillos del Toolbox sale sin material ni peso'],
    ['Explosionado', 'las líneas de explosión se ponen a mano'],
    ['Tabla de soldaduras', 'sale {320} con Q 1; el profesor pone {160} con Q 2 (lo mismo, contado por lado)'],
  ], []],
];
$('red-list').innerHTML = REDUCTORA.map(([title, calcs, steps, plano], i) => `<details class="sec"${i ? '' : ' open'}><summary><h2>${title}</h2></summary><div class="sec-b">
  ${stepsHtml(steps)}${plano.length ? planoHtml(plano) : ''}${calcs.length ? `<p class="small">Con otros números: ${calcs.map(id => `<a href="#/${id}">${esc(BY[id].title)}</a>`).join(' · ')}</p>` : ''}</div></details>`).join('');

// ---- checklists (any section with data-list); "Borrar marcas" can be undone for 5 s
// shortcut: ticks are stored by position, so adding or reordering steps shifts old marks; give steps ids if lists start changing often
document.querySelectorAll('[data-list]').forEach(sec => {
  const name = sec.dataset.list, key = 'ditk-ticks-' + name, boxes = [...sec.querySelectorAll('.step input[type=checkbox]')];
  let ticks = []; try { ticks = JSON.parse(store.get(key) || '[]'); } catch (e) {}
  const prog = () => {
    const n = boxes.filter(b => b.checked).length;
    document.querySelectorAll(`[data-cnt="${name}"]`).forEach(el => { el.textContent = `${n}/${boxes.length}`; });
    sec.querySelector('[data-progtxt]').textContent = `${n} de ${boxes.length} hechos`;
    sec.querySelector('.prog i').style.transform = `scaleX(${n / boxes.length})`;
    boxes.forEach(b => b.closest('.step').classList.toggle('done', b.checked));
    store.set(key, JSON.stringify(boxes.map(b => b.checked)));
  };
  boxes.forEach((b, i) => {
    b.checked = !!ticks[i]; b.addEventListener('change', prog);
    b.setAttribute('aria-label', 'Hecho: ' + b.closest('.step').querySelector('.hd b').textContent);
    // the whole card ticks, except its own links and when he is selecting text to copy
    b.closest('.step').addEventListener('click', e => {
      if (e.target === b || e.target.closest('a') || String(getSelection())) return;
      b.checked = !b.checked; prog();
    });
  });
  const btn = sec.querySelector('[data-reset]');
  let undo = null, timer = 0;
  const idle = () => { undo = null; btn.textContent = 'Borrar marcas'; };
  btn.addEventListener('click', () => {
    clearTimeout(timer);
    if (undo) { boxes.forEach((b, i) => { b.checked = undo[i]; }); idle(); prog(); return; }
    undo = boxes.map(b => b.checked); boxes.forEach(b => { b.checked = false; }); prog();
    btn.textContent = 'Deshacer'; timer = setTimeout(idle, 5000);
  });
  prog();
});

// ---- copy the exercise data sheet
$('copy').addEventListener('click', () => {
  const t = h => { const x = document.createElement('div'); x.innerHTML = h; return x.textContent.replace(/\s+/g, ' ').trim(); };
  const txt = [`FICHA ${V.dD} · asiento ${V.seatTxt}`, `Chaveta: ${V.keyCfg}`, `Circlip: ${V.ring}`, `Polea: ${V.pulleyShort} · soldadura ${V.weld}`,
    `Eje chavetero: b ${V.b} · L ${V.L} · t1 ${V.t1} · empieza a ${V.start}`, `Ranura: ${V.d2} × ${V.m} · a ${V.hub} del collar`,
    `Polea chavetero: b ${V.b} · t2 ${V.t2} (o ${V.dpt2})`,
    `Tolerancias: asiento ${t(V.tSeat)} · agujero ${t(V.tBore)} · b eje ${t(V.tKwS)} · t1 ${t(V.tT1)} · b polea ${t(V.tKwH)} · t2 ${t(V.tT2)} · d2 ${t(V.tD2)} · m ${t(V.tM)}`].join('\n');
  const done = msg => { $('copy-msg').textContent = msg; setTimeout(() => { $('copy-msg').textContent = ''; }, 2500); };
  navigator.clipboard.writeText(txt).then(() => done('Copiada'), () => done('No se pudo copiar'));
});

// ---- Guía de neumática (neumatica.js): one folding section per topic (their titles are the index), built once
$('neu-secs').innerHTML = NEU.SECTIONS.map((x, i) => `<details class="sec" id="neu-${x.id}"><summary><h2><span class="sno" aria-hidden="true">${i + 1}</span>${esc(x.title)}</h2></summary><div class="sec-b">${x.html()}</div></details>`).join('');
// drawings with states (reposo / pulsado...): the buttons show one panel at a time
document.addEventListener('click', e => {
  const b = e.target.closest('[data-st]'); if (!b) return;
  const box = b.closest('[data-states]');
  box.querySelectorAll('[data-st]').forEach(x => x.setAttribute('aria-pressed', x === b));
  box.querySelectorAll('[data-stp]').forEach(x => { x.hidden = x.dataset.stp !== b.dataset.st; });
});

// ---- routing: #/examen[/topic], #/guias, #/neumatica[/section], #/calculadoras, #/<calculator id>, #/tabla, #/entrega, #/ejercicio/<page>
// #/ (and anything unknown) opens Examen until the day of the control, Calculadoras afterwards. #/consulta is the old name of Guías.
const ROUTES = { calculadoras: ['v-calcs', 'calculadoras', 'Calculadoras'], guias: ['v-guias', 'guias', 'Guías'], consulta: ['v-guias', 'guias', 'Guías'],
  neumatica: ['v-neumatica', 'guias', 'Neumática'], tabla: ['v-tabla', 'guias', 'Tabla Ø 7–200'], entrega: ['v-entrega', 'guias', 'Antes de entregar'],
  reductora: ['v-reductora', 'guias', 'Tarea 38/39 · Reductora'] };
for (const [id, t] of EJ) ROUTES['ejercicio/' + id] = ['v-' + id, 'guias', t];
const home = () => EXAMS.some(X => X.date >= today()) ? 'examen' : 'calculadoras';
let cur = '';
function render() {
  if (BY[cur]) renderCalc(BY[cur]);
  else if (cur === 'examen') renderExam();
  else renderExercise(num(S.d));   // cheap; also fills the exercise numbers used by Pasos and Ejemplo
  document.querySelectorAll('#full tbody tr').forEach(tr => tr.classList.toggle('hit', +tr.dataset.d === num(S.d)));
  document.querySelectorAll('[data-set]').forEach(b => b.setAttribute('aria-pressed', Object.entries(JSON.parse(b.dataset.set)).every(([k, v]) => get(k) === v)));
}
function route() {
  let h = location.hash.replace(/^#\/?/, ''), topic = null;
  if (/^(examen|neumatica)(\/|$)/.test(h)) [h, topic] = h.split('/');
  if (!BY[h] && !ROUTES[h] && h !== 'examen') h = home();
  cur = h;
  const c = BY[h], [view, top, title] = c ? ['v-calc', 'calculadoras', c.title] : h === 'examen' ? ['v-examen', 'examen', 'Examen ' + curExam().label] : ROUTES[h];
  if (c) buildCalc(c);
  if (h === 'examen') buildExam(topic);
  document.querySelectorAll('main .in > .view').forEach(v => { v.hidden = v.id !== view; });
  document.querySelectorAll('[data-top]').forEach(a => { if (a.dataset.top === top) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  document.querySelectorAll('[data-ej]').forEach(a => { if (a.getAttribute('href') === '#/' + cur) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  document.title = `${title} · DI Toolkit`;
  render();
  const part = h === 'neumatica' && topic && $('neu-' + topic);
  if (part) { part.open = true; part.scrollIntoView(); }
  // phones: the topic sits under the intro and the 12 chips, so a chosen topic scrolls into view
  else if (h === 'examen' && topic && matchMedia('(max-width: 899px)').matches) $('ex-topic').scrollIntoView();
  else window.scrollTo(0, 0);
}
bind(document);
addEventListener('hashchange', () => { route(); $('main').focus({ preventScroll: true }); });
route();
