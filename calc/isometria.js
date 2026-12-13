// Isometría acotada de una línea de tubería (DI-S45t/S46t "Isometric Pipe Dimensioning", S47t Routing): the route as
// lengths between centre lines along ±X ±Y ±Z, drawn in isometric with one dimension per run, plus total length,
// 90° elbows and the mass empty and full from the S45t table.
(function () {
  'use strict';
  const { f, num, defs, lab, svg, pid, esc } = KIT;
  const T = TUBOS, r1 = x => +x.toFixed(1), r2 = x => +x.toFixed(2);
  const AX = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };

  // "+X 2000, +Z 1500, y-300 …" → merged runs; a run straight back on itself is not a 90° elbow
  function parse(txt) {
    const runs = [], re = /([+-]?)\s*([xyz])\s*([+-]?)\s*=?\s*(\d+(?:[.,]\d+)?)/gi;
    let m, used = 0;
    while ((m = re.exec(String(txt || '')))) {
      used++;
      const ax = m[2].toLowerCase(), s = (m[1] || m[3] || '+') === '-' ? -1 : 1, L = parseFloat(m[4].replace(',', '.'));
      if (!(L > 0)) continue;
      const last = runs[runs.length - 1];
      if (last && last.ax === ax && last.s === s) { last.L += L; continue; }
      if (last && last.ax === ax) throw new Error(`El tramo ${runs.length + 1} vuelve hacia atrás por el mismo eje (${s > 0 ? '+' : '−'}${ax.toUpperCase()} después de ${last.s > 0 ? '+' : '−'}${ax.toUpperCase()}): eso no es un codo de 90°.`);
      runs.push({ ax, s, L });
    }
    if (!used) throw new Error('Escribe la ruta: un tramo por eje, p. ej. «+X 2000, +Z 1500, +Y 1200, +X 800».');
    return runs;
  }

  function calc(d, st) {
    const q = T.find(d);
    if (!q) throw new Error('Elige una medida nominal de la lista.');
    const c = q.s[st.sch];
    if (!c) throw new Error(`La tabla no tiene ${T.sch(st.sch)} para ${T.lbl(q)}: tiene ${Object.keys(q.s).map(T.sch).join(', ')}.`);
    const runs = parse(st.ruta), L = runs.reduce((a, r) => a + r.L, 0), rho = num(st.rho) > 0 ? num(st.rho) : 1000;
    const lpm = Math.PI * c.di ** 2 / 4 / 1000, kg = c.kg * L / 1000, fl = lpm * L / 1000 * rho / 1000;
    return { q, c, k: st.sch, runs, L, elbows: runs.length - 1, lpm, kg, fl, rho };
  }
  const name = r => `${r.s > 0 ? '+' : '−'}${r.ax.toUpperCase()}`;

  // isometric: X to the lower right, Y to the lower left, Z up; dimensions parallel to their run, off the drawing's side
  function isoSvg(t) {
    const p = pid(), C = Math.cos(Math.PI / 6), S = 0.5;
    const pr = ([x, y, z]) => [(x - y) * C, (x + y) * S - z];
    let P = [0, 0, 0];
    const pts = [pr(P)];
    for (const r of t.runs) { P = P.map((v, i) => v + AX[r.ax][i] * r.s * r.L); pts.push(pr(P)); }
    const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]), w = Math.max(...xs) - Math.min(...xs) || 1, h = Math.max(...ys) - Math.min(...ys) || 1;
    const sc = Math.min(330 / w, 230 / h), ox = 70 + (330 - w * sc) / 2 - Math.min(...xs) * sc, oy = 60 + (230 - h * sc) / 2 - Math.min(...ys) * sc;
    const Q = pts.map(([u, v]) => [ox + u * sc, oy + v * sc]), cx = Q.reduce((a, q) => a + q[0], 0) / Q.length, cy = Q.reduce((a, q) => a + q[1], 0) / Q.length;
    let dims = '';
    t.runs.forEach((r, i) => {
      const [x1, y1] = Q[i], [x2, y2] = Q[i + 1], len = Math.hypot(x2 - x1, y2 - y1) || 1;
      let nx = -(y2 - y1) / len, ny = (x2 - x1) / len;
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      if (Math.hypot(mx + nx - cx, my + ny - cy) < Math.hypot(mx - cx, my - cy)) { nx = -nx; ny = -ny; }   // dimension on the outer side
      const o = 22, a = [x1 + nx * o, y1 + ny * o], b = [x2 + nx * o, y2 + ny * o];
      dims += `<path class="ext" d="M${x1 + nx * 4} ${y1 + ny * 4} L${x1 + nx * (o + 6)} ${y1 + ny * (o + 6)} M${x2 + nx * 4} ${y2 + ny * 4} L${x2 + nx * (o + 6)} ${y2 + ny * (o + 6)}"/>
        <line class="dim" x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" marker-start="url(#${p}-b)" marker-end="url(#${p}-b)"/>
        ${lab((a[0] + b[0]) / 2 + nx * 12, (a[1] + b[1]) / 2 + ny * 12 + 5, f(r.L))}`;
    });
    const fl = (i, j, tag) => { const [x, y] = Q[i], [x2, y2] = Q[j], len = Math.hypot(x2 - x, y2 - y) || 1, nx = -(y2 - y) / len * 9, ny = (x2 - x) / len * 9;
      return `<line class="edge" x1="${x - nx}" y1="${y - ny}" x2="${x + nx}" y2="${y + ny}" style="stroke-width:4"/><text x="${x - (x2 - x) / len * 16}" y="${y - (y2 - y) / len * 16 + 5}" text-anchor="middle">${tag}</text>`; };
    const n = Q.length - 1;
    return svg(470, 330, `Isometría de la línea: ${t.runs.map(r => name(r) + ' ' + f(r.L)).join(', ')}`, `${defs(p)}
      <polyline class="edge" points="${Q.map(q => q.join(',')).join(' ')}" style="stroke-width:3;stroke-linejoin:round"/>
      ${Q.slice(1, -1).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" class="cut"/>`).join('')}
      ${fl(0, 1, 'A')}${fl(n, n - 1, 'B')}${dims}
      <g transform="translate(40 296)"><path class="ld" d="M0 0 L${C * 22} ${S * 22} M0 0 L${-C * 22} ${S * 22} M0 0 V-22"/>
        <text x="${C * 22 + 3}" y="${S * 22 + 6}">X</text><text x="${-C * 22 - 12}" y="${S * 22 + 6}">Y</text><text x="-4" y="-26">Z</text></g>`);
  }

  CALCS.push({
    id: 'isometria', group: 'Tuberías', title: 'Isometría de una línea', norma: 'S45t–S47t',
    blurb: 'Ruta entre ejes → isometría acotada, longitud, codos y masa',
    intro: 'Escribe la ruta tramo a tramo (eje y longitud entre ejes): sale la isometría acotada, la longitud total, los codos de 90° y la masa vacía y llena.',
    casos: 'control4.json', calc, parse, planoTitle: 'Lo que escribes en el examen', legend: false,
    figure: ['img/c4-iso-sw.png', 551, 723, 'Plano isométrico de una línea hecho con Routing de SolidWorks (S45t)', 'Ejemplo del profesor (S45t p. 17): isométrica acotada entre ejes y sección del tubo.'],
    defaults: { d: '60.3', sch: '40', ruta: '+X 2000, +Z 1500, +Y 1200, +X 800', rho: '1000' },
    preview(d, st) { const t = calc(d, st); return `L ${f(t.L)} · ${t.elbows} codos`; },
    form: () => `<label class="fld" style="grid-column:1/-1">Ruta entre ejes (mm) <span class="opt">+X 2000, +Z 1500, −Y 300…</span><input class="fv" data-s="isometria.ruta" spellcheck="false" autocomplete="off"></label>
      <label class="fld">Medida nominal<select class="fv" data-s="isometria.d">${T.options()}</select></label>
      <label class="fld">Schedule<select class="fv" data-s="isometria.sch">${T.schOptions()}</select></label>
      <label class="fld">Densidad del fluido (kg/m³)<input class="fv" data-s="isometria.rho" type="number" min="0" step="any" inputmode="decimal"></label>`,
    mano(d, st) {
      const t = calc(d, st);
      return [
        ['Longitud', `${t.runs.map(r => f(r.L)).join(' + ')} = <b>${f(t.L)} mm</b> entre ejes`],
        ['Codos de 90°', `uno en cada cambio de dirección: ${t.runs.length} tramos → <b>${t.elbows} codos</b>`],
        ['Tubo', `${T.lbl(t.q)} ${T.sch(t.k)}: φext ${t.q.D} · e ${t.c.e} · φint ${t.c.di} · ${t.c.kg} kg/m`],
        ['Masa vacío', `${f(t.L / 1000)} m × ${t.c.kg} kg/m = <b>${f(r1(t.kg))} kg</b>`],
        ['Fluido', `π × ${t.c.di}²/4 = ${f(r1(t.lpm * 1000))} mm² = ${f(r2(t.lpm))} L/m → ${f(r1(t.lpm * t.L / 1000))} L = <b>${f(r1(t.fl))} kg</b>`],
        ['Masa lleno', `${f(r1(t.kg))} + ${f(r1(t.fl))} = <b>${f(r1(t.kg + t.fl))} kg</b>`],
      ];
    },
    run(d, st) {
      const t = calc(d, st);
      return {
        alerts: t.runs.length === 1 ? [['info', 'Un solo tramo: no hay codos.']] : [],
        tiles: [['Longitud entre ejes', `${f(t.L)} mm`, `${t.runs.length} tramos`], ['Codos de 90°', String(t.elbows), 'uno por cambio de dirección'],
          ['Masa vacío', `${f(r1(t.kg))} kg`, `${T.lbl(t.q)} ${T.sch(t.k)} · ${t.c.kg} kg/m`], ['Masa lleno', `${f(r1(t.kg + t.fl))} kg`, `${f(r1(t.lpm * t.L / 1000))} L de fluido`]],
        sketches: [['Isometría acotada', 'X hacia abajo a la derecha, Y hacia abajo a la izquierda, Z arriba. Cotas en mm entre ejes, una por tramo, paralelas a su tramo.', isoSvg(t)]],
        plano: [['Isometría', t.runs.map((r, i) => [`Tramo ${i + 1} (${name(r)})`, `<span class="big">${f(r.L)}</span>`])],
          ['Respuesta', [['Longitud', `<span class="big">${f(t.L)} mm</span>`], ['Codos', `<span class="big">${t.elbows} × 90°</span>`], ['Vacío / lleno', `<span class="big">${f(r1(t.kg))} / ${f(r1(t.kg + t.fl))} kg</span>`]]]],
        source: `<p><b>Reglas de la isometría:</b> una cota por tramo, cotas encadenadas entre ejes (no a las caras), paralelas a su tramo y con las líneas de referencia en las direcciones isométricas; no se repite ninguna cota. Se marcan las bridas o extremos (A, B) y los codos.</p>
          <p><b>En SolidWorks (S45t–S47t):</b> se arrastra una brida al ensamblaje, se traza la ruta como croquis 3D <i>acotado</i>, Auto Route, y el plano isométrico sale con sus cotas y la lista de materiales. Ruta leída: ${esc(t.runs.map(r => name(r) + ' ' + f(r.L)).join(', '))}.</p>`,
      };
    },
  });
})();
