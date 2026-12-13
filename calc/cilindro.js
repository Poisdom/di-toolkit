// Cilindro hidráulico / neumático: presión para levantar una carga (DI-S43t, objetivo "elevar 1000 kg con Ø1 in" y el
// ejemplo del horno de 1700 kg con Ø50 → 84.9 bar). Works every way round: P from the load, the smallest bore for a
// maximum pressure (rounded up to an ISO 3320 bore), the biggest load at that pressure, and the return force with a rod.
(function () {
  'use strict';
  const { f, num, defs, dim, lab, svg, pid } = KIT;
  const G = 9.81, IN = 25.4;
  const BORES = [8, 10, 12, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160, 200, 250, 320, 400, 500];   // ISO 3320
  const r2 = x => +x.toFixed(2), r1 = x => +x.toFixed(1);
  const area = D => Math.PI * D * D / 4;

  function calc(d, st) {
    const D = st.ud === 'in' ? d * IN : d, m = num(st.carga), pmax = num(st.pmax), dv = num(st.vas);
    if (!(m > 0)) throw new Error('Escribe la carga que hay que levantar.');
    const F = st.uc === 'N' ? m : m * G, A = area(D), P = F / A, bar = P * 10, atm = bar / 1.01325;
    const r = { D, m, F, A, P, bar, atm, kg: st.uc === 'N' ? m / G : m };
    if (pmax > 0) {
      const Pm = pmax / 10, Amin = F / Pm, Dmin = Math.sqrt(4 * Amin / Math.PI), Dn = BORES.find(b => b >= Dmin - 1e-9) || null;
      Object.assign(r, { pmax, Pm, ok: bar <= pmax + 1e-9, Amin, Dmin, Dn, Pn: Dn ? F / area(Dn) : null, Fmax: Pm * A });
    }
    if (dv > 0) {
      if (dv >= D) throw new Error(`El vástago (Ø${f(dv)}) tiene que ser más fino que el cilindro (Ø${f(r2(D))}).`);
      const Aa = area(D) - area(dv);
      Object.assign(r, { dv, Aa, Fret: P * Aa, Pret: F / Aa });
    }
    return r;
  }

  // the cylinder standing up with the load on the rod; P comes in from below
  function cylSvg(c) {
    const p = pid(), cx = 230, w = 150, top = 120, bot = 280, pist = 200, rod = c.dv ? Math.max(24, w * c.dv / c.D) : 34;
    return svg(470, 330, `Cilindro Ø${f(r2(c.D))} levantando ${f(r1(c.kg))} kg con ${f(r1(c.bar))} bar`, `${defs(p)}
      <rect class="body" x="${cx - w / 2}" y="${top}" width="${w}" height="${bot - top}" fill-opacity=".35"/>
      <rect class="cut" x="${cx - w / 2 + 2}" y="${pist}" width="${w - 4}" height="14"/>
      <rect class="cut" x="${cx - rod / 2}" y="${top - 50}" width="${rod}" height="${pist - top + 50}"/>
      <rect class="body" x="${cx - 70}" y="${top - 98}" width="140" height="48"/>
      <text x="${cx}" y="${top - 68}" text-anchor="middle">${f(r1(c.kg))} kg</text>
      <line class="dim" x1="${cx + 110}" y1="${top - 98}" x2="${cx + 110}" y2="${top - 40}" marker-end="url(#${p}-b)"/>${lab(cx + 118, top - 66, 'F = ' + f(Math.round(c.F)) + ' N', '', '', 'start')}
      <line class="dim" x1="${cx - w / 2 - 70}" y1="${bot - 24}" x2="${cx - w / 2 - 2}" y2="${bot - 24}" marker-end="url(#${p}-b)"/>
      ${lab(cx - w / 2 - 70, bot - 34, 'P = ' + f(r1(c.bar)) + ' bar', '', '', 'start')}
      <path class="ext" d="M${cx - w / 2} ${bot + 2} V${bot + 30} M${cx + w / 2} ${bot + 2} V${bot + 30}"/>
      ${dim(cx - w / 2, bot + 22, cx + w / 2, bot + 22, p)}${lab(cx - w / 2 - 6, bot + 27, 'Ø' + f(r2(c.D)), '', '', 'end')}
      ${c.dv ? lab(cx + rod / 2 + 6, top - 20, 'vástago Ø' + f(c.dv), '', '', 'start', true) : ''}
      <text x="${cx + w / 2 + 8}" y="${pist + 12}">émbolo</text>`);
  }

  const steps = (d, st) => {
    const c = calc(d, st), out = [];
    if (st.ud === 'in') out.push(['Pasa el Ø a mm', `${f(d)} in × 25.4 = <b>${f(r2(c.D))} mm</b>`]);
    out.push(st.uc === 'N' ? ['Fuerza', `F = <b>${f(c.F)} N</b> (te la dan)`] : ['Fuerza = peso', `F = m·g = ${f(c.m)} × 9.81 = <b>${f(r2(c.F))} N</b>`]);
    out.push(['Área del émbolo', `A = π·Ø²/4 = π × ${f(r2(c.D))}² / 4 = <b>${f(r2(c.A))} mm²</b>`]);
    out.push(['Presión', `P = F/A = ${f(r2(c.F))} / ${f(r2(c.A))} = <b>${f(r2(c.P))} MPa</b> (N/mm²) = <b>${f(r1(c.bar))} bar</b> = ${f(r1(c.atm))} atm`]);
    if (c.pmax) {
      out.push(['Comprueba', `${f(r1(c.bar))} bar ${c.ok ? '≤' : '>'} ${f(c.pmax)} bar → <b>${c.ok ? 'cumple' : 'NO cumple'}</b>`]);
      out.push(['Ø mínimo', `A mín = F / Pmáx = ${f(r2(c.F))} / ${f(c.Pm)} = ${f(r2(c.Amin))} mm² → Ø = √(4·A/π) = <b>${f(r2(c.Dmin))}</b>`]);
      if (c.Dn) out.push(['Ø normalizado', `el siguiente de la serie (… 32, 40, 50, 63, 80, 100 …) → <b>Ø${c.Dn}</b>: P = ${f(r2(c.F))} / ${f(r2(area(c.Dn)))} = ${f(r2(c.Pn))} MPa = <b>${f(r1(c.Pn * 10))} bar</b> ✓`]);
      out.push(['Carga máxima con este Ø', `F máx = Pmáx·A = ${f(c.Pm)} × ${f(r2(c.A))} = ${f(Math.round(c.Fmax))} N → <b>${f(r1(c.Fmax / G))} kg</b>`]);
    }
    if (c.dv) out.push(['Retorno (lado del vástago)', `A anular = π·(${f(r2(c.D))}² − ${f(c.dv)}²)/4 = ${f(r2(c.Aa))} mm² → con la misma P empuja ${f(Math.round(c.Fret))} N; para mover la misma carga haría falta ${f(r1(c.Pret * 10))} bar`]);
    return out;
  };

  CALCS.push({
    id: 'cilindro', group: 'Neumática e hidráulica', title: 'Cilindro: presión para levantar una carga', norma: 'S43t · ISO 3320',
    blurb: 'P = F/A en MPa, bar y atm; Ø mínimo y carga máxima',
    intro: 'Con el Ø del cilindro y la carga: la presión en MPa, bar y atm; si pasa del máximo, el Ø mínimo y el normalizado; la carga máxima; y con vástago, la fuerza de retorno.',
    casos: 'control4.json', calc, planoTitle: 'Lo que escribes en el examen', legend: false,
    defaults: { d: '1', ud: 'in', carga: '1000', uc: 'kg', pmax: '100', vas: '' },
    preview(d, st) { const c = calc(d, st); return `${f(r1(c.bar))} bar`; },
    form: () => `<label class="fld">Ø interior del cilindro<input class="fv" data-s="cilindro.d" type="number" min="0" step="any" inputmode="decimal"></label>
      <label class="fld">Unidad del Ø<select class="fv" data-s="cilindro.ud"><option value="mm">mm</option><option value="in">pulgadas (in)</option></select></label>
      <label class="fld">Carga<input class="fv" data-s="cilindro.carga" type="number" min="0" step="any" inputmode="decimal"></label>
      <label class="fld">Unidad de la carga<select class="fv" data-s="cilindro.uc"><option value="kg">kg (masa)</option><option value="N">N (fuerza)</option></select></label>
      <label class="fld">Presión máxima admisible (bar) <span class="opt">el profesor: 100</span><input class="fv" data-s="cilindro.pmax" type="number" min="0" step="any" inputmode="decimal"></label>
      <label class="fld">Ø del vástago <span class="opt">opcional: fuerza de retorno</span><input class="fv" data-s="cilindro.vas" type="number" min="0" step="any" inputmode="decimal" placeholder="—"></label>`,
    mano: steps,
    run(d, st) {
      const c = calc(d, st), alerts = [];
      if (c.pmax && !c.ok) alerts.push(['warn', `${f(r1(c.bar))} bar pasa del máximo de ${f(c.pmax)} bar: hace falta un cilindro de Ø${f(r2(c.Dmin))} como mínimo${c.Dn ? ` (normalizado Ø${c.Dn})` : ''}.`]);
      if (c.pmax && !c.Dn) alerts.push(['info', 'Ningún Ø de la serie ISO 3320 (hasta 500) llega: usa varios cilindros o más presión.']);
      return {
        alerts,
        tiles: [['Presión', `${f(r1(c.bar))} bar`, `${f(r2(c.P))} MPa · ${f(r1(c.atm))} atm`],
          ...(c.pmax ? [[`¿≤ ${f(c.pmax)} bar?`, c.ok ? 'Cumple' : 'No cumple', `Ø mínimo ${f(r2(c.Dmin))}${c.Dn ? ` → normalizado Ø${c.Dn} (${f(r1(c.Pn * 10))} bar)` : ''}`],
            ['Carga máxima con este Ø', `${f(r1(c.Fmax / G))} kg`, `${f(Math.round(c.Fmax))} N a ${f(c.pmax)} bar`]] : []),
          ['Fuerza y área', `${f(r2(c.F))} N`, `A = ${f(r2(c.A))} mm² (Ø${f(r2(c.D))} mm)`],
          ...(c.dv ? [['Retorno', `${f(Math.round(c.Fret))} N`, `área anular ${f(r2(c.Aa))} mm²`]] : [])],
        sketches: [['Cilindro y carga', 'La presión empuja el émbolo (área π·Ø²/4) y el vástago levanta la carga.', cylSvg(c)]],
        plano: [['Respuesta', [['F', `${f(r2(c.F))} N`], ['A', `${f(r2(c.A))} mm²`], ['P', `<span class="big">${f(r2(c.P))} MPa = ${f(r1(c.bar))} bar = ${f(r1(c.atm))} atm</span>`],
          ...(c.pmax ? [['Comprobación', `${f(r1(c.bar))} ${c.ok ? '≤' : '>'} ${f(c.pmax)} bar ${c.ok ? '✓' : '✗'}`], ...(c.ok ? [] : [['Cilindro', `Ø mín ${f(r2(c.Dmin))} → <span class="big">Ø${c.Dn || '?'}</span>`]])] : [])]]],
        source: `<p><b>Fórmulas de clase (S43t):</b> F = m·g con g = 9.81 · A = π·Ø²/4 · P = F/A. Con N y mm² sale en MPa (1 MPa = 1 N/mm² = 10 bar). 1 bar = 10⁵ Pa · 1 atm = 1.01325 bar · 1 in = 25.4 mm.</p>
          <p><b>Ejemplo del profesor:</b> horno de 1700 kg con un cilindro de Ø50 → F = 16677 N, P = 8.49 MPa = 84.9 bar = 83.8 atm &lt; 100 bar ✓.</p>
          <p><b>Ø normalizados</b> de cilindro (ISO 3320): ${BORES.join(', ')}.</p>`,
      };
    },
  });
})();
