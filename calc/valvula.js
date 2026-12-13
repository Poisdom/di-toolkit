// Válvula de seguridad / reguladora con muelle (DI-S43t): opens when the fluid on the orifice beats the spring,
// P·πφ²/4 = k·ΔL. Solves for any one of ΔL, k or P; turns of the set screw = ΔL / pitch; with the class figure's
// A, B and the free spring length: spring length = A + X − B (p. 19: φi 50 / φe 55, 150 MPa → 15 MPa, X 50 → 33.22).
(function () {
  'use strict';
  const { f, num, defs, dim, lab, svg, pid } = KIT;
  const PITCH = { 3: 0.5, 4: 0.7, 5: 0.8, 6: 1, 8: 1.25, 10: 1.5, 12: 1.75, 14: 2, 16: 2, 18: 2.5, 20: 2.5, 22: 2.5, 24: 3, 27: 3, 30: 3.5, 36: 4 };
  const r2 = x => +x.toFixed(2), r3 = x => +x.toFixed(3);
  const MODES = [['dl', 'Cuánto comprimir el muelle (sé P y k)'], ['k', 'La k del muelle (sé P y cuánto se comprime)'], ['p', 'A qué presión abre (sé k y cuánto se comprime)']];

  function calc(d, st) {
    const mode = st.busco || 'dl', k0 = num(st.k), dl0 = num(st.dl), M = num(st.M), L0 = num(st.L0), A = num(st.A), B = num(st.B);
    const Aor = Math.PI * d * d / 4, r = { mode, d, Aor };
    if (mode !== 'p') {
      const p = num(st.p), ti = num(st.ti), te = num(st.te), sig = num(st.sig);
      if (p > 0) Object.assign(r, { P: st.up === 'MPa' ? p : p / 10, from: 'dato' });
      else if (ti > 0 && te > ti && sig > 0) Object.assign(r, { P: sig * (te - ti) / ti, from: 'tubo', ti, te, sig });
      else throw new Error('Escribe la presión de tarado, o el tubo (φi, φe y σ) para sacarla de lo que aguanta.');
    }
    if (mode === 'dl') { if (!(k0 > 0)) throw new Error('Escribe la k del muelle (N/mm).'); r.k = k0; r.F = r.P * Aor; r.dl = r.F / k0; }
    if (mode === 'k') { if (!(dl0 > 0)) throw new Error('Escribe cuántos mm se comprime el muelle.'); r.dl = dl0; r.F = r.P * Aor; r.k = r.F / dl0; }
    if (mode === 'p') { if (!(k0 > 0 && dl0 > 0)) throw new Error('Escribe la k del muelle y cuántos mm se comprime.'); r.k = k0; r.dl = dl0; r.F = k0 * dl0; r.P = r.F / Aor; }
    if (M > 0) { if (!PITCH[M]) throw new Error(`M${M} no es una métrica de la tabla (M3–M36).`); Object.assign(r, { M, pitch: PITCH[M], turns: r.dl / PITCH[M] }); }
    if (L0 > 0 && A > 0 && B > 0) Object.assign(r, { L0, A, B, X0: L0 - A + B, X: L0 - A + B - r.dl });
    else if (L0 > 0) r.L0 = L0;
    return r;
  }

  // the class figure (S43t p. 19), not to scale: body, set screw with gap X, spring k, plug on the orifice φ
  function valveSvg(v) {
    const p = pid(), cx = 220, y0 = 110, gap = 26, yh = y0 - gap, Apx = 150, yp = y0 + Apx, spr = 70, ypl = yp - spr, yb = yp + 20;
    const coils = Array.from({ length: 9 }, (_, i) => `L${cx + (i % 2 ? 22 : -22)} ${ypl + 6 + i * (spr - 12) / 8}`).join(' ');
    return svg(470, 340, `Válvula: tornillo M${v.M || ''}, muelle k ${f(r2(v.k))} N/mm comprimido ${f(r2(v.dl))} mm, orificio φ${f(v.d)}`, `${defs(p)}
      <path class="body" d="M120 ${y0} H${cx - 18} V${y0 + 22} H150 V${yb} H${cx - 6} V${yb + 26} H120 Z M${cx + 18} ${y0} H320 V${yb + 26} H${cx + 6} V${yb} H290 V${y0 + 22} H${cx + 18} Z"/>
      <rect class="cut" x="${cx - 60}" y="${yh - 26}" width="120" height="26"/><rect class="cut" x="${cx - 14}" y="${yh}" width="28" height="${ypl - yh}"/>
      <rect class="body" x="${cx - 30}" y="${ypl - 6}" width="60" height="6"/>
      <path class="edge" d="M${cx} ${ypl} ${coils} L${cx} ${yp}"/>
      <path class="body" d="M${cx - 26} ${yp} H${cx + 26} V${yp + 10} L${cx + 8} ${yb} H${cx - 8} L${cx - 26} ${yp + 10} Z"/>
      <line class="dim" x1="${cx}" y1="${yb + 70}" x2="${cx}" y2="${yb + 30}" marker-end="url(#${p}-b)"/>${lab(cx + 10, yb + 64, 'P = ' + f(r2(v.P * 10)) + ' bar', '', '', 'start')}
      ${lab(cx - 12, yb + 44, 'φ' + f(v.d), '', '', 'end')}${lab(cx + 30, ypl + spr / 2, 'k ' + f(r2(v.k)), '', '', 'start')}
      <path class="ext" d="M${cx - 62} ${yh} H70 M118 ${y0} H70 M148 ${yp} H70"/>
      ${dim(80, yh, 80, y0, p)}${lab(74, yh + 18, 'X' + (v.X !== undefined ? ' ' + f(r2(v.X)) : ''), '', '', 'end')}
      ${dim(80, y0, 80, yp, p, 1)}${lab(74, (y0 + yp) / 2, 'A' + (v.A ? ' ' + f(v.A) : ''), '', '', 'end', true)}
      <path class="ext" d="M${cx + 62} ${yh} H370 M${cx + 32} ${ypl} H370"/>${dim(360, yh, 360, ypl, p, 1)}${lab(366, (yh + ypl) / 2, 'B' + (v.B ? ' ' + f(v.B) : ''), '', '', 'start', true)}
      <text x="${cx}" y="${yh - 34}" text-anchor="middle">tornillo${v.M ? ' M' + v.M : ''}</text>`);
  }

  function steps(d, st) {
    const v = calc(d, st), out = [];
    if (v.from === 'tubo') out.push(['Presión de tarado = la que aguanta el tubo', `P = σ·(φe − φi)/φi = ${f(v.sig)} × (${f(v.te)} − ${f(v.ti)}) / ${f(v.ti)} = <b>${f(r3(v.P))} MPa</b>`]);
    else if (v.mode !== 'p' && st.up !== 'MPa') out.push(['Pasa a MPa', `${f(num(st.p))} bar / 10 = <b>${f(v.P)} MPa</b> (= N/mm²)`]);
    out.push(['Área del orificio', `π·φ²/4 = π × ${f(d)}² / 4 = <b>${f(r3(v.Aor))} mm²</b>`]);
    out.push(['Abre cuando', 'P · π·φ²/4 = k · ΔL']);
    if (v.mode === 'dl') out.push(['Fuerza del fluido', `F = ${f(r3(v.P))} × ${f(r3(v.Aor))} = <b>${f(r2(v.F))} N</b>`], ['Compresión', `ΔL = F/k = ${f(r2(v.F))} / ${f(v.k)} = <b>${f(r2(v.dl))} mm</b>`]);
    if (v.mode === 'k') out.push(['Fuerza del fluido', `F = ${f(r3(v.P))} × ${f(r3(v.Aor))} = <b>${f(r2(v.F))} N</b>`], ['Constante', `k = F/ΔL = ${f(r2(v.F))} / ${f(v.dl)} = <b>${f(r2(v.k))} N/mm</b>`]);
    if (v.mode === 'p') out.push(['Fuerza del muelle', `F = k·ΔL = ${f(v.k)} × ${f(v.dl)} = <b>${f(r2(v.F))} N</b>`], ['Presión', `P = F / área = ${f(r2(v.F))} / ${f(r3(v.Aor))} = <b>${f(r2(v.P))} MPa = ${f(r2(v.P * 10))} bar</b>`]);
    if (v.pitch) out.push(['Vueltas del tornillo', `M${v.M} → paso ${v.pitch} mm · vueltas = ΔL/paso = ${f(r2(v.dl))} / ${v.pitch} = <b>${f(r2(v.turns))}</b>`]);
    if (v.X0 !== undefined) out.push(['Muelle en reposo', `A + X − B = L0 → X = ${f(v.L0)} − ${f(v.A)} + ${f(v.B)} = <b>${f(r2(v.X0))}</b>`],
      ['Cota X de tarado', `X = ${f(r2(v.X0))} − ${f(r2(v.dl))} = <b>${f(r2(v.X))} mm</b>`]);
    return out;
  }

  CALCS.push({
    id: 'valvula', group: 'Neumática e hidráulica', title: 'Válvula de seguridad con muelle', norma: 'S43t',
    blurb: 'P·πφ²/4 = k·ΔL: compresión, k o presión; vueltas y cota X',
    intro: 'Con el φ del orificio y dos de los tres datos (presión, k, compresión) sale el tercero. Con el tornillo, las vueltas; con A, B y el muelle libre, la cota X de tarado.',
    casos: 'control4.json', calc, planoTitle: 'Lo que escribes en el examen', legend: false, figure: ['img/c4-valvula.png', 293, 545, 'Figura de la válvula reguladora de la S43t con las cotas X, A, B, k y φ', 'La figura de clase (S43t p. 19): X entre la cabeza del tornillo y el cuerpo, A del cuerpo al asiento del muelle, B bajo la cabeza.'],
    defaults: { d: '2', busco: 'dl', p: '200', up: 'bar', k: '10', dl: '', M: '8', ti: '', te: '', sig: '', L0: '', A: '', B: '' },
    preview(d, st) { const v = calc(d, st); return `ΔL ${f(r2(v.dl))} · k ${f(r2(v.k))} · ${f(r2(v.P * 10))} bar`; },
    form: () => `<label class="fld">Qué buscas<select class="fv" data-s="valvula.busco">${MODES.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></label>
      <label class="fld">φ del orificio (mm)<input class="fv" data-s="valvula.d" type="number" min="0" step="any" inputmode="decimal"></label>
      <label class="fld">Presión de tarado <span class="opt">vacía = la que aguanta el tubo de abajo</span><input class="fv" data-s="valvula.p" type="number" min="0" step="any" inputmode="decimal" placeholder="—"></label>
      <label class="fld">Unidad<select class="fv" data-s="valvula.up"><option value="bar">bar</option><option value="MPa">MPa</option></select></label>
      <label class="fld">k del muelle (N/mm)<input class="fv" data-s="valvula.k" type="number" min="0" step="any" inputmode="decimal" placeholder="—"></label>
      <label class="fld">Compresión ΔL (mm)<input class="fv" data-s="valvula.dl" type="number" min="0" step="any" inputmode="decimal" placeholder="—"></label>
      <label class="fld">Tornillo de tarado M <span class="opt">p. ej. 8</span><input class="fv" data-s="valvula.M" type="number" min="3" step="1" inputmode="numeric" placeholder="—"></label>
      <fieldset><legend>Si la presión sale del tubo</legend><div class="fg">
      <label class="fld">φ interior<input class="fv" data-s="valvula.ti" type="number" min="0" step="any" inputmode="decimal" placeholder="—"></label>
      <label class="fld">φ exterior<input class="fv" data-s="valvula.te" type="number" min="0" step="any" inputmode="decimal" placeholder="—"></label>
      <label class="fld">σ del acero (MPa)<input class="fv" data-s="valvula.sig" type="number" min="0" step="any" inputmode="decimal" placeholder="—"></label></div></fieldset>
      <fieldset><legend>Cota X (figura de clase)</legend><div class="fg">
      <label class="fld">Muelle libre L0<input class="fv" data-s="valvula.L0" type="number" min="0" step="any" inputmode="decimal" placeholder="—"></label>
      <label class="fld">A<input class="fv" data-s="valvula.A" type="number" min="0" step="any" inputmode="decimal" placeholder="—"></label>
      <label class="fld">B<input class="fv" data-s="valvula.B" type="number" min="0" step="any" inputmode="decimal" placeholder="—"></label></div></fieldset>`,
    mano: steps,
    run(d, st) {
      const v = calc(d, st), alerts = [];
      if (v.L0 && v.dl >= v.L0) alerts.push(['warn', `El muelle mide ${f(v.L0)} libre y tendría que comprimirse ${f(r2(v.dl))}: no cabe. Usa un muelle más duro (más k).`]);
      if (v.X !== undefined && v.X < 0) alerts.push(['warn', `La cota X sale negativa (${f(r2(v.X))}): el tornillo no puede apretar tanto. Cambia A, B o el muelle.`]);
      return {
        alerts,
        tiles: [['Compresión del muelle', `${f(r2(v.dl))} mm`, `F = ${f(r2(v.F))} N`], ['Constante k', `${f(r2(v.k))} N/mm`, ''], ['Presión de apertura', `${f(r2(v.P * 10))} bar`, `${f(r3(v.P))} MPa${v.from === 'tubo' ? ' · la que aguanta el tubo' : ''}`],
          ...(v.pitch ? [['Vueltas del tornillo', f(r2(v.turns)), `M${v.M} paso ${v.pitch}`]] : []),
          ...(v.X0 !== undefined ? [['Cota X', `${f(r2(v.X))} mm`, `en reposo ${f(r2(v.X0))} → aprieta ${f(r2(v.dl))}`]] : [])],
        sketches: [['La válvula', 'Esquema como la figura de clase (no a escala). Al apretar el tornillo baja X y se comprime el muelle.', valveSvg(v)]],
        plano: [['Respuesta', [['P·πφ²/4 = k·ΔL', `${f(r3(v.P))} × ${f(r3(v.Aor))} = ${f(r2(v.F))} N`],
          [MODES.find(m => m[0] === v.mode)[1].split(' (')[0], `<span class="big">${v.mode === 'dl' ? f(r2(v.dl)) + ' mm' : v.mode === 'k' ? f(r2(v.k)) + ' N/mm' : f(r2(v.P * 10)) + ' bar'}</span>`],
          ...(v.pitch ? [['Vueltas', `<span class="big">${f(r2(v.turns))}</span>`]] : []), ...(v.X !== undefined ? [['X', `<span class="big">${f(r2(v.X))}</span>`]] : [])]]],
        source: `<p><b>S43t, válvula reguladora:</b> abre si P·πφ²/4 &gt; F = k·ΔL. Ejemplo del profesor: tubo φi 50 / φe 55 de acero de 150 MPa → se tara a P = 150·5/50 = 15 MPa; muelle libre 50, k 1 N/mm, A = B = 300, φ 1 → X en reposo 50, ΔL = 15·π·1²/4 / 1 = 11.78 → X = 50 − 11.78 = 38.22 (la diapositiva pone 33.22: la resta está mal); con M6 (paso 1) son 11.78 vueltas.</p>
          <p><b>Pizarra del 27/11:</b> abre a 100 bar (10 N/mm²), φ 2, tornillo M10, muelle comprimido 10 → F = 31.42 N, k = F/x = 3.14 N/mm, vueltas = 10/1.5 = 6.67.</p>
          <p><b>Pasos de rosca gruesa:</b> ${Object.entries(PITCH).map(([m, s]) => `M${m} ${s}`).join(' · ')}.</p>`,
      };
    },
  });
})();
