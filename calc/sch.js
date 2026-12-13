// Tubo de acero por medida nominal y SCH (DI-S45t objetivo: "da el peso y las medidas si compramos 100 m de 1/2" SCH40").
// Values straight from the course table (calc/_tubos.js); the calculator's Ø is the outside Ø of the nominal size.
(function () {
  'use strict';
  const { f, num, defs, dim, lab, svg, pid } = KIT;
  const T = TUBOS, r2 = x => +x.toFixed(2), r1 = x => +x.toFixed(1);

  function calc(d, st) {
    const q = T.find(d);
    if (!q) throw new Error('Elige una medida nominal de la lista.');
    const c = q.s[st.sch];
    if (!c) throw new Error(`La tabla no tiene ${T.sch(st.sch)} para ${T.lbl(q)}: tiene ${Object.keys(q.s).map(T.sch).join(', ')}.`);
    const L = num(st.L) > 0 ? num(st.L) : 1, rho = num(st.rho) > 0 ? num(st.rho) : 1000;
    const Ai = Math.PI * c.di ** 2 / 4, lpm = Ai / 1000;   // mm² × 1 m = mm²·1000 mm → litres = /1e6 → Ai/1000 L per m
    const kgCalc = T.RHO * Math.PI / 4 * (q.D ** 2 - c.di ** 2) * 1e-6;
    return { q, c, k: st.sch, L, rho, Ai, lpm, kgCalc, tot: c.kg * L, fl: lpm * L * rho / 1000 };
  }

  function ringSvg(t) {
    const p = pid(), cx = 200, cy = 160, Ro = 120, Ri = Ro * t.c.di / t.q.D;
    return svg(470, 320, `Sección a escala de ${T.lbl(t.q)} ${T.sch(t.k)}: φext ${t.q.D}, e ${t.c.e}, φint ${t.c.di}`, `${defs(p)}
      <circle class="hub" cx="${cx}" cy="${cy}" r="${Ro}"/><circle class="cut" cx="${cx}" cy="${cy}" r="${Ri}"/>
      <line class="cl" x1="${cx - Ro - 14}" y1="${cy}" x2="${cx + Ro + 14}" y2="${cy}"/><line class="cl" x1="${cx}" y1="${cy - Ro - 14}" x2="${cx}" y2="${cy + Ro + 14}"/>
      <path class="ext" d="M${cx + 3} ${cy - Ro} H${cx + Ro + 70} M${cx + 3} ${cy + Ro} H${cx + Ro + 70}"/>
      ${dim(cx + Ro + 60, cy - Ro, cx + Ro + 60, cy + Ro, p)}${lab(cx + Ro + 66, cy - 6, 'φext', '', '', 'start')}${lab(cx + Ro + 66, cy + 12, String(t.q.D), '', '', 'start')}
      ${dim(cx - Ri, cy + Ri * 0.5, cx + Ri, cy + Ri * 0.5, p)}${lab(cx, cy + Ri * 0.5 - 8, 'φint ' + t.c.di)}
      ${lab(cx - Ro * 0.72, cy - Ro * 0.72 - 6, 'e ' + t.c.e, '', '', 'end')}
      <text x="12" y="20">${T.lbl(t.q)} ${T.sch(t.k)} · a escala</text>`);
  }

  CALCS.push({
    id: 'sch', group: 'Tuberías', title: 'Tubo SCH: medidas y peso', norma: 'ASME B36.10 · API 5L',
    blurb: 'Nominal + SCH → φext, espesor, φint, kg/m y el peso de L metros',
    intro: 'Con la medida nominal y el SCH: diámetros, espesor, peso por metro y total, y cuánto pesa lleno. Debajo, todos los SCH de esa medida para ver qué cambia.',
    casos: 'control4.json', calc, planoTitle: 'Lo que escribes en el examen', legend: false,
    defaults: { d: '21.3', sch: '40', L: '100', rho: '1000' },
    preview(d, st) { const t = calc(d, st); return `${T.lbl(t.q)} ${T.sch(t.k)}: e ${t.c.e} · ${t.c.kg} kg/m`; },
    form: () => `<label class="fld">Medida nominal<select class="fv" data-s="sch.d">${T.options()}</select></label>
      <label class="fld">Schedule<select class="fv" data-s="sch.sch">${T.schOptions()}</select></label>
      <label class="fld">Longitud (m)<input class="fv" data-s="sch.L" type="number" min="0" step="any" inputmode="decimal"></label>
      <label class="fld">Densidad del fluido (kg/m³) <span class="opt">agua 1000</span><input class="fv" data-s="sch.rho" type="number" min="0" step="any" inputmode="decimal"></label>`,
    mano(d, st) {
      const t = calc(d, st), q = t.q, c = t.c;
      return [
        ['Busca la fila', `${T.lbl(q)} → φext = <b>${q.D}</b> (fijo para la medida; ${f(r1(q.inch * 25.4))} mm = ${T.lbl(q)} no es ningún Ø real)`],
        ['Columna ' + T.sch(t.k), `arriba kg/m = <b>${c.kg}</b>, abajo espesor e = <b>${c.e}</b>`],
        ['φ interior', `φint = φext − 2e = ${q.D} − 2 × ${c.e} = <b>${c.di}</b>`],
        ['Peso', `${c.kg} kg/m × ${f(t.L)} m = <b>${f(r1(t.tot))} kg</b>`],
        ['Compruébalo', `7850 × π/4 × (${q.D}² − ${c.di}²) × 10⁻⁶ = ${f(r2(t.kgCalc))} kg/m ≈ ${c.kg} ✓`],
        ['Lleno de fluido', `π × ${c.di}²/4 = ${f(r1(t.Ai))} mm² = ${f(r2(t.lpm))} L/m → ${f(r1(t.lpm * t.L))} L = ${f(r1(t.fl))} kg · total ${f(r1(t.tot + t.fl))} kg`],
      ];
    },
    run(d, st) {
      const t = calc(d, st), q = t.q, c = t.c;
      const cmp = Object.entries(q.s).map(([k, x]) => `<div class="row"><span class="k">${T.sch(k)}${k === t.k ? ' ◀' : ''}</span><span class="v">e ${x.e} · φint ${x.di} · ${x.kg} kg/m · ${f(r1(x.kg * t.L))} kg</span></div>`).join('');
      return {
        alerts: [],
        tiles: [['φ ext · e · φ int', `${q.D} · ${c.e} · ${c.di}`, `${T.lbl(q)} ${T.sch(t.k)}`], ['Peso por metro', `${c.kg} kg/m`, `comprobado con la densidad: ${f(r2(t.kgCalc))}`],
          [`${f(t.L)} m de tubo`, `${f(r1(t.tot))} kg`, 'vacío'], ['Lleno', `${f(r1(t.tot + t.fl))} kg`, `${f(r1(t.lpm * t.L))} L de fluido = ${f(r1(t.fl))} kg`]],
        more: `<article class="panel"><h3>${T.lbl(q)}: qué cambia con el SCH</h3>${cmp}<p class="small">El φ exterior no cambia: al subir el SCH la pared crece hacia dentro, baja el φ interior y sube el peso.</p></article>`,
        sketches: [['Sección', 'A escala. La medida nominal en pulgadas no es ningún diámetro del tubo.', ringSvg(t)]],
        plano: [['Respuesta', [['φ exterior', `<span class="big">${q.D}</span>`], ['Espesor', `<span class="big">${c.e}</span>`], ['φ interior', `<span class="big">${c.di}</span>`],
          ['Peso', `<span class="big">${c.kg} kg/m · ${f(r1(t.tot))} kg</span>`]]]],
        source: `<p><b>Tabla de la S45t</b> («Dimensions and weights of welded and seamless pipes»): espesores y pesos B-36.10 (SCH 10 a 160) y API 5L (STD, XS, XXS). En cada celda, arriba kg/m y abajo el espesor en mm.</p>
          <p><b>Ejemplo del profesor:</b> 1/2" SCH40 → φext 21.3, e 2.77, φint 15.76, 1.26 kg/m; en SCH160 e 4.75 y φint 11.8.</p>`,
      };
    },
  });
})();
