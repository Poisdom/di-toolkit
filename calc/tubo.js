// Espesor de un tubo a presión (DI-S43t "Pipes": φi 50, 8.5 MPa, acero de 150 MPa → φe ≥ 52.83) and the pipe to buy
// from the S45t table. Class formula: the pressure opens the pipe with F = P·φi·L, the two walls hold it with
// (φe − φi)·L, so σ = P·φi/(φe − φi) ≤ σadm → φe ≥ φi·(1 + P/σadm). With a given pipe it runs backwards: σ and the
// highest pressure it takes (that is the set pressure of the safety valve in the class example).
(function () {
  'use strict';
  const { f, num, defs, dim, lab, svg, pid } = KIT;
  const T = TUBOS, r2 = x => +x.toFixed(2);

  function calc(d, st) {
    const p = num(st.p), sig = num(st.sig), de = num(st.de);
    if (!(sig > 0)) throw new Error('Escribe la tensión admisible del acero (MPa).');
    if (!(p > 0) && !(de > d)) throw new Error('Escribe la presión, o el φ exterior de un tubo para saber cuánta aguanta.');
    const r = { di: d, sig };
    if (de > 0) {
      if (de <= d) throw new Error('El φ exterior tiene que ser mayor que el interior.');
      Object.assign(r, { de, e: (de - d) / 2, Pmax: sig * (de - d) / d });
    }
    if (p > 0) {
      const P = st.up === 'bar' ? p / 10 : p, Demin = d * (1 + P / sig);
      // every pipe of the table whose bore is big enough, lightest first; ok = the wall holds P
      const all = [];
      for (const q of T.PIPES) for (const [k, c] of Object.entries(q.s)) if (c.di >= d - 1e-9) all.push({ q, k, ...c, s: T.stress(P, c.di, q.D), ok: T.stress(P, c.di, q.D) <= sig + 1e-9 });
      all.sort((a, b) => a.kg - b.kg || a.q.D - b.q.D);
      const best = all.find(x => x.ok) || null, first = all.length ? all.reduce((a, b) => b.q.D < a.q.D ? b : a).q : null;
      Object.assign(r, { P, Demin, emin: (Demin - d) / 2, best, first, rows: first ? all.filter(x => x.q === first).sort((a, b) => a.e - b.e) : [] });
      if (de > 0) Object.assign(r, { s: T.stress(P, d, de) });
    }
    return r;
  }
  const pipeTxt = x => `${T.lbl(x.q)} ${T.sch(x.k)}`;

  // the ring section: inside, outside, wall; P pushing out
  function ringSvg(t) {
    const p = pid(), cx = 200, cy = 165, De = t.de || (t.best ? t.best.q.D : t.Demin), Di = t.de ? t.di : t.best ? t.best.di : t.di;
    const Ro = 120, Ri = Math.max(Ro * Di / De, 30);
    const arrows = [0, 60, 120, 180, 240, 300].map(a => { const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180);
      return `<line class="dim" x1="${cx + c * Ri * 0.35}" y1="${cy + s * Ri * 0.35}" x2="${cx + c * (Ri - 4)}" y2="${cy + s * (Ri - 4)}" marker-end="url(#${p}-b)"/>`; }).join('');
    return svg(470, 330, `Sección del tubo: φi ${f(r2(Di))}, φe ${f(r2(De))}`, `${defs(p)}
      <circle class="hub" cx="${cx}" cy="${cy}" r="${Ro}"/><circle class="cut" cx="${cx}" cy="${cy}" r="${Ri}"/>${arrows}
      <text x="${cx}" y="${cy + 5}" text-anchor="middle">P</text>
      <path class="ext" d="M${cx + Ro + 3} ${cy - Ro} H${cx + Ro + 60} M${cx + Ro + 3} ${cy + Ro} H${cx + Ro + 60}"/>
      ${dim(cx + Ro + 50, cy - Ro, cx + Ro + 50, cy + Ro, p)}${lab(cx + Ro + 58, cy + 5, 'φe ' + f(r2(De)), '', '', 'start')}
      ${dim(cx - Ri, cy + Ri * 0.55, cx + Ri, cy + Ri * 0.55, p)}${lab(cx, cy + Ri * 0.55 - 8, 'φi ' + f(r2(Di)))}
      ${lab(cx - Ro + 2, cy - Ro + 8, 'e = ' + f(r2((De - Di) / 2)), '', '', 'end')}`);
  }

  CALCS.push({
    id: 'tubo', group: 'Tuberías', title: 'Tubo: espesor para una presión', norma: 'S43t · ASME B36.10',
    blurb: 'φe ≥ φi·(1 + P/σ), el tubo SCH que aguanta y su tensión',
    intro: 'Con el φ interior, la presión y el acero: el φ exterior y el espesor mínimos y el tubo SCH de la tabla que vale. Con un tubo dado: su tensión y la presión máxima que aguanta.',
    casos: 'control4.json', calc, planoTitle: 'Lo que escribes en el examen', legend: false,
    defaults: { d: '50', p: '8.5', up: 'MPa', sig: '150', de: '' },
    preview(d, st) { const t = calc(d, st); return t.Demin ? `φe ≥ ${f(r2(t.Demin))}` : `P máx ${f(r2(t.Pmax))} MPa`; },
    form: () => `<label class="fld">φ interior del tubo (mm)<input class="fv" data-s="tubo.d" type="number" min="0" step="any" inputmode="decimal"></label>
      <label class="fld">Presión <span class="opt">vacía si sólo quieres la que aguanta un tubo</span><input class="fv" data-s="tubo.p" type="number" min="0" step="any" inputmode="decimal" placeholder="—"></label>
      <label class="fld">Unidad<select class="fv" data-s="tubo.up"><option value="MPa">MPa (N/mm²)</option><option value="bar">bar</option></select></label>
      <label class="fld">Tensión admisible del acero (MPa) <span class="opt">con el coef. de seguridad</span><input class="fv" data-s="tubo.sig" type="number" min="0" step="any" inputmode="decimal"></label>
      <label class="fld">φ exterior de un tubo dado <span class="opt">opcional: su σ y su P máx</span><input class="fv" data-s="tubo.de" type="number" min="0" step="any" inputmode="decimal" placeholder="—"></label>`,
    mano(d, st) {
      const t = calc(d, st), out = [['Fórmula', 'F que abre el tubo = P·φi·L · la aguanta la pared (φe − φi)·L → σ = P·φi / (φe − φi) ≤ σadm']];
      if (t.P) {
        if (st.up === 'bar') out.push(['Pasa a MPa', `${f(num(st.p))} bar / 10 = <b>${f(t.P)} MPa</b>`]);
        out.push(['φ exterior mínimo', `φe ≥ φi·(1 + P/σ) = ${f(d)} × (1 + ${f(t.P)}/${f(t.sig)}) = <b>${f(r2(t.Demin))}</b>`]);
        out.push(['Espesor mínimo', `e = (φe − φi)/2 = (${f(r2(t.Demin))} − ${f(d)})/2 = <b>${f(r2(t.emin))}</b>`]);
        if (t.best) {
          const b = t.best;
          out.push(['Tubo de la tabla', `φint = φext − 2e ≥ ${f(d)}: <b>${pipeTxt(b)}</b> → φint = ${f(b.q.D)} − 2·${f(b.e)} = ${f(b.di)}`]);
          out.push(['Comprueba la tensión', `σ = ${f(t.P)} × ${f(b.di)} / (${f(b.q.D)} − ${f(b.di)}) = <b>${f(r2(b.s))} MPa</b> ≤ ${f(t.sig)} ✓ · ${f(b.kg)} kg/m`]);
        }
      }
      if (t.de) {
        out.push(['Tubo dado', `e = (${f(t.de)} − ${f(d)})/2 = ${f(r2(t.e))}${t.s !== undefined ? ` · σ = ${f(t.P)} × ${f(d)} / (${f(t.de)} − ${f(d)}) = <b>${f(r2(t.s))} MPa</b> ${t.s <= t.sig ? '≤' : '>'} ${f(t.sig)}` : ''}`]);
        out.push(['Presión máxima que aguanta', `P = σ·(φe − φi)/φi = ${f(t.sig)} × ${f(r2(t.de - d))} / ${f(d)} = <b>${f(r2(t.Pmax))} MPa = ${f(r2(t.Pmax * 10))} bar</b> (a esta se tara la válvula)`]);
      }
      return out;
    },
    run(d, st) {
      const t = calc(d, st), alerts = [], tiles = [];
      if (t.P) {
        tiles.push(['φ exterior mínimo', f(r2(t.Demin)), `espesor ≥ ${f(r2(t.emin))} · φi ${f(d)}, ${f(t.P)} MPa, σ ${f(t.sig)}`]);
        if (t.best) tiles.push(['Tubo de la tabla', pipeTxt(t.best), `φext ${f(t.best.q.D)} · e ${f(t.best.e)} · φint ${f(t.best.di)} · σ ${f(r2(t.best.s))} MPa · ${f(t.best.kg)} kg/m`]);
        else alerts.push(['warn', 'Ningún tubo de la tabla (hasta 42") tiene ese φ interior y aguanta: hace falta un tubo especial.']);
        if (t.first && t.best && t.best.q !== t.first) alerts.push(['info', `El ${T.lbl(t.first)} es el primero con φint ≥ ${f(d)}, pero ninguno de sus SCH aguanta ${f(t.P)} MPa: se sube a ${pipeTxt(t.best)}.`]);
      }
      if (t.de) {
        tiles.push(['Presión máxima del tubo dado', `${f(r2(t.Pmax))} MPa`, `${f(r2(t.Pmax * 10))} bar · e ${f(r2(t.e))}`]);
        if (t.s !== undefined) { tiles.push(['Tensión con el tubo dado', `${f(r2(t.s))} MPa`, t.s <= t.sig ? `≤ ${f(t.sig)} ✓` : `> ${f(t.sig)} ✗`]); if (t.s > t.sig) alerts.push(['warn', `El tubo dado no aguanta: σ = ${f(r2(t.s))} > ${f(t.sig)} MPa.`]); }
      }
      const rowsT = t.rows && t.rows.length ? `<article class="panel"><h3>${T.lbl(t.first)} (Ø${t.first.D}): todos sus SCH</h3>${t.rows.map(x =>
        `<div class="row"><span class="k">${T.sch(x.k)} · e ${f(x.e)} · φint ${f(x.di)} · ${f(x.kg)} kg/m</span><span class="v">σ ${f(r2(x.s))} MPa ${x.ok ? '✓' : '✗'}</span></div>`).join('')}</article>` : '';
      return {
        alerts, tiles,
        more: rowsT || null,
        sketches: [['Sección del tubo', 'La presión empuja hacia fuera; las dos paredes de espesor e la aguantan.', ringSvg(t)]],
        plano: [['Respuesta', [
          ...(t.P ? [['φe mínimo', `${f(d)}·(1 + ${f(t.P)}/${f(t.sig)}) = <span class="big">${f(r2(t.Demin))}</span>`], ['e mínimo', `<span class="big">${f(r2(t.emin))}</span>`]] : []),
          ...(t.best ? [['Tubo', `<span class="big">${pipeTxt(t.best)}</span> <span class="small">σ = ${f(r2(t.best.s))} MPa ✓</span>`]] : []),
          ...(t.de ? [['P máx (tarado)', `<span class="big">${f(r2(t.Pmax))} MPa</span>`]] : [])]]],
        source: `<p><b>Fórmula de clase (S43t):</b> σ = P·φi/(φe − φi) ≤ σadm. Ejemplo del profesor: φi 50, 8.5 MPa, acero 150 MPa → φe > 50·(1 + 8.5/150) = 52.83 mm.</p>
          <p><b>Tabla:</b> espesores y pesos B-36.10 de la S45t (copiada entera, de 1/8" a 42"). φint = φext − 2e. Se elige el más ligero cuyo φint llega al pedido y cuya σ (con su φint real) no pasa de σadm.</p>`,
      };
    },
  });
})();
