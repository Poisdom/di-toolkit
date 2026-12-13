// Guía de neumática (DI-S43t / S44t): every idea with its own drawing. Symbols follow ISO 1219-1 as the course slides draw
// them. Circuits are drawn per state (reposo, pulsado...) with the air under pressure in blue and the air going out to
// escape in ochre; app.js switches the states ([data-states]). Pure (no DOM): node test.js checks every drawing.
// Valve data (VALVES, PORTS) comes from exam4.js, so load this after it.
(function (G) {
  'use strict';
  const { esc, svg, pid, defs, dim, lab } = G.KIT;
  const { VALVES, PORTS } = G.EXAMS.find(x => x.key === 'c4');
  const BW = 56, BH = 36;   // one valve box

  // markers: p-b blue (air), p-k ink, p-o ochre (escape), from KIT.defs plus two more
  const mk = (id, cls) => `<marker id="${id}" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="${cls}" d="M0 1 L10 5 L0 9 z"/></marker>`;
  const ndefs = p => defs(p) + `<defs>${mk(p + '-k', 'ark')}${mk(p + '-o', 'aro')}</defs>`;
  const fl = k => k === 'out' ? ' out' : k ? ' air' : '';   // flow class: true/'air' = pressure, 'out' = escaping
  const ln = (d, k) => `<path class="ln${fl(k)}" d="${d}"/>`;
  const pl = (d, k) => `<path class="pl${fl(k)}" d="${d}"/>`;
  const dot = (x, y) => `<circle class="dot" cx="${x}" cy="${y}" r="3"/>`;
  const src = (x, y) => `${ln(`M${x} ${y} V${y + 14}`, true)}<circle class="sym" cx="${x}" cy="${y + 21}" r="7"/><circle class="dot" cx="${x}" cy="${y + 21}" r="2"/>`;
  const exh = (x, y, k) => `${ln(`M${x} ${y} V${y + 14}`, k)}<path class="sym" d="M${x - 7} ${y + 14} H${x + 7} L${x} ${y + 23} Z"/>`;
  const txt = (x, y, t, a = 'middle', c = '') => `<text class="lbl${c ? ' ' + c : ''}" x="${x}" y="${y}" text-anchor="${a}">${t}</text>`;

  // ---------- valve actuators: x = edge of the box, dir -1 left / +1 right, m = middle height
  const spring = (x, m, dir, c = 'edge') => `<path class="${c}" d="M${x} ${m} ${Array.from({ length: 6 }, (_, i) => `L${x + dir * (5 + i * 5)} ${m + (i % 2 ? 10 : -10)}`).join(' ')} L${x + dir * 34} ${m}"/>`;
  function act(x, dir, kind, m, hot) {
    const X = v => x + dir * v, c = hot ? 'edge hot' : 'edge';
    switch (kind) {
      case 'pulsador': return `<path class="${c}" d="M${x} ${m} H${X(20)} M${X(20)} ${m - 11} A11 11 0 0 ${dir < 0 ? 0 : 1} ${X(20)} ${m + 11}"/>`;
      case 'palanca': return `<path class="${c}" d="M${x} ${m} H${X(12)} L${X(26)} ${m - 18}"/><circle class="${c}" cx="${X(28)}" cy="${m - 21}" r="3.5"/>`;
      case 'pedal': return `<path class="${c}" d="M${x} ${m} H${X(12)} M${X(8)} ${m + 12} L${X(26)} ${m - 10}"/>`;
      case 'rodillo': return `<path class="${c}" d="M${x} ${m} H${X(14)}"/><circle class="${c}" cx="${X(21)}" cy="${m}" r="7"/><circle class="dot" cx="${X(21)}" cy="${m}" r="1.6"/>`;
      case 'solenoide': return `<path class="${c}" d="M${x} ${m - 8} H${X(18)} V${m + 8} H${x} M${X(2)} ${m + 8} L${X(16)} ${m - 8}"/>`;
      case 'neumatico': return `${pl(`M${x} ${m} H${X(34)}`, hot)}<path class="sym${hot ? ' hot' : ''}" d="M${X(1)} ${m} L${X(11)} ${m - 5} L${X(11)} ${m + 5} Z"/>`;
      case 'manual': return `<path class="${c}" d="M${x} ${m} H${X(18)} M${X(18)} ${m - 9} V${m + 9}"/>`;
      case 'muelle': return spring(x, m, dir, c);
    }
    return '';
  }

  // ---------- a directional valve. The ports stay where the lines arrive (slot x); the boxes slide so the box in use sits
  // on them, as ISO 1219 draws an actuated valve. o: { p, key, x, y, state, L, R, air (supply on), out (exhaust flowing),
  // hotL, hotR, tags: [left, right], stubs (short port lines when drawn alone) }
  function valve(o) {
    const V = VALVES[o.key], P = PORTS[V.w], nb = V.boxes.length, three = nb === 3, rest = three ? 1 : nb - 1;
    const st = o.state ?? rest, x0 = o.x - st * BW, y = o.y, m = y + BH / 2;
    let s = '';
    V.boxes.forEach((box, i) => {
      const bx = x0 + i * BW, on = i === st;
      s += `<rect class="vbox${on && st !== rest ? ' on' : ''}" x="${bx}" y="${y}" width="${BW}" height="${BH}"/>`;
      for (const [a, b] of box) {
        if (a === 'x') {
          const top = b in P.top, px = bx + BW * (top ? P.top[b] : P.bot[b]), py = top ? y : y + BH, d = top ? 9 : -9;
          s += `<path class="edge" d="M${px} ${py} V${py + d} M${px - 5} ${py + d} H${px + 5}"/>`; continue;
        }
        const ta = a in P.top, tb = b in P.top, k = on && o.air && a === '1' ? 'b' : on && o.out && (b === '3' || b === '5') ? 'o' : 'k';
        const xa = bx + BW * (ta ? P.top[a] : P.bot[a]), ya = ta ? y + 4 : y + BH - 4, xb = bx + BW * (tb ? P.top[b] : P.bot[b]), yb = tb ? y + 4 : y + BH - 4;
        s += `<line class="flow${k === 'b' ? ' air' : k === 'o' ? ' out' : ''}" x1="${xa}" y1="${ya}" x2="${xb}" y2="${yb}" marker-end="url(#${o.p}-${k})"/>`;
      }
    });
    const port = {};
    for (const [k, f] of Object.entries(P.top)) port[k] = [o.x + BW * f, y];
    for (const [k, f] of Object.entries(P.bot)) port[k] = [o.x + BW * f, y + BH];
    for (const [k, [px, py]] of Object.entries(port)) {
      if (o.stubs) s += `<path class="ln" d="M${px} ${py} V${py === y ? y - 12 : py + 12}"/>`;
      s += `<text class="pn" x="${px + 3}" y="${py === y ? y - 4 : y + BH + 11}">${k}</text>`;
    }
    const L = x0, R = x0 + nb * BW, left = o.L || 'pulsador', right = o.R || (three ? left : 'muelle');
    const hotL = o.hotL ?? (st === 0 && st !== rest), hotR = o.hotR ?? (st === nb - 1 && st !== rest);
    let pL, pR;
    if (three) {
      s += spring(L, m, -1) + spring(R, m, 1) + act(L - 34, -1, left, m, hotL) + act(R + 34, 1, right, m, hotR);
      pL = [L - 68, m]; pR = [R + 68, m];
    } else {
      s += act(L, -1, left, m, hotL) + act(R, 1, right, m, hotR);
      pL = [L - 34, m]; pR = [R + 34, m];
    }
    if (o.tags) {
      const [tl, tr] = o.tags, off = three ? 51 : 14;
      if (tl) s += txt(L - off, y - 6, tl, 'middle', 'pn2');
      if (tr) s += txt(R + off, y - 6, tr, 'middle', 'pn2');
    }
    return { s, port, pL, pR };
  }

  // ---------- cylinder (ISO symbol, drawn as a section): o { x, y, L, H, se (single acting, spring return), ext 0..1, air 'rear'|'front' }
  function cyl(o) {
    const L = o.L || 150, H = o.H || 36, x = o.x, y = o.y, e = o.ext || 0, px = x + 16 + e * (L - 56), cy = y + H / 2, rl = L - 4, rh = Math.max(7, H * .22);
    let s = `<rect class="cut" x="${x}" y="${y}" width="${L}" height="${H}"/>`;
    if (o.air === 'rear') s += `<rect class="airfill" x="${x + 1}" y="${y + 1}" width="${px - x - 1}" height="${H - 2}"/>`;
    if (o.air === 'front') s += `<rect class="airfill" x="${px + 8}" y="${y + 1}" width="${x + L - px - 9}" height="${H - 2}"/>`;
    if (o.se) { const a = px + 8, w = (x + L - a) / 8;
      s += `<path class="edge thin" d="M${a} ${cy} ${Array.from({ length: 8 }, (_, i) => `L${a + (i + .5) * w} ${i % 2 ? y + 4 : y + H - 4}`).join(' ')} L${x + L} ${cy}"/>`; }
    s += `<rect class="pist" x="${px}" y="${y + 1}" width="8" height="${H - 2}"/><rect class="cut" x="${px + 8}" y="${cy - rh / 2}" width="${rl}" height="${rh}"/>`;
    return { s, rear: [x + 8, y + H], front: [x + L - 8, y + H], tip: px + 8 + rl, px };
  }

  // ---------- small valves. check: free flow from the apex side of the V (pushes the ball off its seat)
  function check(cx, cy, up, k, s = 1) {
    const d = up ? 1 : -1, c = k ? ` ${k === 'out' ? 'out' : 'air'}` : '';
    return `<path class="edge${c}" d="M${cx - 9 * s} ${cy - 3 * s * d} L${cx} ${cy + 7 * s * d} L${cx + 9 * s} ${cy - 3 * s * d}"/><circle class="sym${c}" cx="${cx}" cy="${cy - 5 * s * d}" r="${6 * s}"/>`;
  }
  const throttle = (cx, cy, k, s = 1) => `<path class="edge${k ? ` ${k === 'out' ? 'out' : 'air'}` : ''}" d="M${cx - 7 * s} ${cy - 13 * s} Q${cx - 1 * s} ${cy} ${cx - 7 * s} ${cy + 13 * s} M${cx + 7 * s} ${cy - 13 * s} Q${cx + 1 * s} ${cy} ${cx + 7 * s} ${cy + 13 * s}"/>`;
  const adj = (cx, cy, p, s = 1) => `<line class="adj" x1="${cx - 13 * s}" y1="${cy + 13 * s}" x2="${cx + 13 * s}" y2="${cy - 13 * s}" marker-end="url(#${p}-k)"/>`;
  // one-way flow control between y1 (top) and y2: throttle on the left, check on the right.
  // flow: null | 'up' | 'down' (air direction); the branch it takes lights up (up = pressure, down = escape)
  function fc(p, cx, y1, y2, freeUp, flow, s = 1) {
    const w = 22 * s, a = cx - 10 * s, b = cx + 10 * s, t = y1 + 9 * s, u = y2 - 9 * s, m = (y1 + y2) / 2;
    const k = flow === 'up' ? 'air' : flow === 'down' ? 'out' : null, viaCheck = flow && (flow === 'up') === freeUp;
    const kc = viaCheck ? k : null, kt = flow && !viaCheck ? k : null;
    return `<rect class="cut" x="${cx - w}" y="${y1}" width="${2 * w}" height="${y2 - y1}"/>
      ${ln(`M${cx} ${y1} V${t} M${cx} ${u} V${y2}`, k)}${ln(`M${a} ${t} H${b} M${a} ${u} H${b}`, k)}
      ${ln(`M${a} ${t} V${m - 13 * s} M${a} ${m + 13 * s} V${u}`, kt)}${throttle(a, m, kt, s)}${adj(a, m, p, s)}
      ${ln(`M${b} ${t} V${m - 12 * s} M${b} ${m + 8 * s} V${u}`, kc)}${check(b, m, freeUp, kc, s * .85)}`;
  }
  // OR (shuttle): the ball sits on the side with no pressure. side: 'L' | 'R' | null
  const orv = (cx, cy, side) => `<rect class="cut" x="${cx - 22}" y="${cy - 10}" width="44" height="20"/><path class="edge" d="M${cx - 16} ${cy - 10} V${cy - 4} M${cx - 16} ${cy + 4} V${cy + 10} M${cx + 16} ${cy - 10} V${cy - 4} M${cx + 16} ${cy + 4} V${cy + 10}"/><circle class="sym" cx="${cx + (side === 'L' ? -10 : side === 'R' ? 10 : 0)}" cy="${cy}" r="6"/>`;
  // AND (two-pressure): spool with a disc at each end
  const andv = (cx, cy) => `<rect class="cut" x="${cx - 22}" y="${cy - 10}" width="44" height="20"/><path class="edge" d="M${cx - 16} ${cy - 10} V${cy - 4} M${cx - 16} ${cy + 4} V${cy + 10} M${cx + 16} ${cy - 10} V${cy - 4} M${cx + 16} ${cy + 4} V${cy + 10}"/><path class="pist" d="M${cx - 12} ${cy - 6} h4 v12 h-4 Z M${cx + 8} ${cy - 6} h4 v12 h-4 Z"/><path class="edge" d="M${cx - 8} ${cy} H${cx + 8}"/>`;

  // ---------- symbol cards (viewBox 120 × 70, centred on 60,35)
  const comp = (cx, cy) => `<circle class="cut" cx="${cx}" cy="${cy}" r="16"/><path class="fill" d="M${cx + 16} ${cy} L${cx + 7} ${cy - 5} L${cx + 7} ${cy + 5} Z"/>`;
  const motor = (cx, cy) => `<circle class="cut" cx="${cx}" cy="${cy}" r="16"/><text x="${cx}" y="${cy + 6}" text-anchor="middle" class="big">M</text>`;
  const dia = (cx, cy, r = 22) => `<path class="cut" d="M${cx} ${cy - r} L${cx + r} ${cy} L${cx} ${cy + r} L${cx - r} ${cy} Z"/>`;
  const SY = {
    compresor: p => `${ln('M4 35 H44 M76 35 H116')}${comp(60, 35)}`,
    motor: p => `${motor(60, 35)}<path class="edge thin" d="M76 32 H112 M76 38 H112"/>`,
    refrigerador: p => `${ln('M4 35 H38 M82 35 H116')}${dia(60, 35)}<line class="flow" x1="60" y1="30" x2="60" y2="15" marker-end="url(#${p}-k)"/><line class="flow" x1="60" y1="40" x2="60" y2="55" marker-end="url(#${p}-k)"/>`,
    deposito: p => `${ln('M4 35 H30 M90 35 H116')}<rect class="cut" x="30" y="21" width="60" height="28" rx="14"/>`,
    filtro: p => `${ln('M4 35 H38 M82 35 H116')}${dia(60, 35)}<path class="hid" d="M60 15 V55"/>`,
    lubricador: p => `${ln('M4 35 H38 M82 35 H116')}${dia(60, 35)}<path class="edge" d="M60 15 V55"/>`,
    manometro: p => `${ln('M60 49 V68')}<circle class="cut" cx="60" cy="33" r="16"/><line class="flow" x1="50" y1="43" x2="70" y2="23" marker-end="url(#${p}-k)"/>`,
    frlsimple: p => `${ln('M4 35 H38 M82 35 H116')}<rect class="cut" x="38" y="19" width="44" height="32"/><circle class="cut" cx="60" cy="35" r="9"/><line class="edge" x1="54" y1="41" x2="66" y2="29"/>`,
    fuente: p => `${ln('M68 35 H116', true)}<circle class="sym" cx="60" cy="35" r="8"/><circle class="dot" cx="60" cy="35" r="2.4"/>`,
    escape: p => `${ln('M60 4 V40')}<path class="sym" d="M51 40 H69 L60 52 Z"/>`,
    trabajo: p => ln('M8 35 H112'),
    pilotaje: p => pl('M8 35 H112'),
    union: p => `${ln('M8 35 H112 M60 35 V64')}${dot(60, 35)}`,
    cruce: p => ln('M8 35 H112 M60 6 V64'),
    se: p => { const c = cyl({ x: 8, y: 17, L: 80, se: true }); return c.s + ln(`M${c.rear[0]} ${c.rear[1]} V68`); },
    de: p => { const c = cyl({ x: 8, y: 17, L: 80 }); return c.s + ln(`M${c.rear[0]} ${c.rear[1]} V68 M${c.front[0]} ${c.front[1]} V68`); },
    antirretorno: p => `${ln('M60 4 V24 M60 44 V66')}${check(60, 34, true)}`,
    estrangulador: p => `${ln('M60 4 V22 M60 48 V66')}${throttle(60, 35)}${adj(60, 35, p)}`,
    unidireccional: p => `${ln('M60 0 V8 M60 62 V70')}${fc(p, 60, 8, 62, true, null)}`,
    or: p => `${ln('M10 40 H38 M82 40 H110 M60 30 V6')}${orv(60, 40)}<text class="pn" x="12" y="34">X</text><text class="pn" x="102" y="34">Y</text><text class="pn" x="64" y="14">A</text>`,
    and: p => `${ln('M10 40 H38 M82 40 H110 M60 30 V6')}${andv(60, 40)}<text class="pn" x="12" y="34">X</text><text class="pn" x="102" y="34">Y</text><text class="pn" x="64" y="14">A</text>`,
    escaperapido: p => `${ln('M8 30 H38 M82 30 H112')}<rect class="cut" x="38" y="18" width="44" height="24"/><path class="edge" d="M50 18 V26 M50 34 V42"/><circle class="sym" cx="58" cy="30" r="6"/>${exh(60, 42)}<text class="pn" x="10" y="24">1</text><text class="pn" x="104" y="24">2</text>`,
  };
  for (const k of ['manual', 'pulsador', 'palanca', 'pedal', 'rodillo', 'solenoide', 'neumatico', 'muelle'])
    SY['a-' + k] = p => `<path class="vbox" d="M110 17 H70 V53 H110"/>${act(70, -1, k, 35, false)}`;
  SY.regulador = p => `${ln('M4 44 H42 M78 44 H116')}<rect class="cut" x="42" y="26" width="36" height="36"/><line class="flow" x1="47" y1="44" x2="73" y2="44" marker-end="url(#${p}-k)"/><path class="edge" d="M60 26 L52 22 L68 17 L52 12 L68 7 L60 4"/><line class="adj" x1="48" y1="22" x2="74" y2="4" marker-end="url(#${p}-k)"/>${pl('M96 44 V68 H60 V62')}`;
  SY.seguridad = p => `${ln('M50 68 V54')}<rect class="cut" x="40" y="18" width="36" height="36"/><line class="flow" x1="54" y1="48" x2="68" y2="26" marker-end="url(#${p}-k)"/><path class="ln" d="M68 54 V58"/><path class="sym" d="M61 58 H75 L68 66 Z"/>${spring(76, 36, 1)}<line class="adj" x1="80" y1="50" x2="104" y2="22" marker-end="url(#${p}-k)"/>${pl('M50 62 H28 V36 H40')}`;
  SY.frl = p => `<rect class="frame" x="16" y="8" width="168" height="62"/>${ln('M0 44 H22 M58 44 H86 M114 44 H142 M178 44 H200')}${dia(40, 44, 18)}<path class="hid" d="M40 28 V60"/>
    <rect class="cut" x="86" y="30" width="28" height="28"/><line class="flow" x1="90" y1="44" x2="110" y2="44" marker-end="url(#${p}-k)"/><path class="edge" d="M100 30 L94 27 L106 23 L94 19 L100 16"/>
    ${ln('M128 44 V34')}<circle class="cut" cx="128" cy="24" r="10"/><line class="flow" x1="122" y1="30" x2="134" y2="18" marker-end="url(#${p}-k)"/>${dot(128, 44)}${dia(160, 44, 18)}<path class="edge" d="M160 28 V60"/>`;

  const CARDS = [
    ['Producción y preparación del aire', [['compresor', 'Compresor', 'comprime el aire de la atmósfera (de émbolo)'], ['motor', 'Motor eléctrico', 'mueve el compresor'], ['refrigerador', 'Refrigerador', 'enfría el aire y condensa el agua'],
      ['deposito', 'Depósito', 'acumula aire y estabiliza la presión'], ['filtro', 'Filtro', 'quita agua y partículas (centrifugado)'], ['regulador', 'Regulador de presión', 'fija la presión de trabajo; muelle regulable'],
      ['manometro', 'Manómetro', 'mide la presión'], ['lubricador', 'Lubricador', 'añade aceite nebulizado'], ['seguridad', 'Válvula de seguridad', 'abre a escape si la presión pasa del tarado del muelle'],
      ['frl', 'Unidad de mantenimiento (FRL)', 'filtro + regulador con manómetro + lubricador', 'w2'], ['frlsimple', 'FRL, símbolo simplificado', 'la misma unidad en un solo símbolo']]],
    ['Líneas', [['fuente', 'Fuente de presión', 'círculo con punto'], ['escape', 'Escape', 'triángulo: el aire sale a la atmósfera'], ['trabajo', 'Línea de trabajo', 'continua: lleva el aire que mueve'],
      ['pilotaje', 'Línea de pilotaje', 'discontinua: señal que manda una válvula'], ['union', 'Unión', 'con punto gordo'], ['cruce', 'Cruce sin unión', 'sin punto']]],
    ['Actuadores', [['se', 'Cilindro de simple efecto', 'aire por un lado; vuelve por muelle'], ['de', 'Cilindro de doble efecto', 'aire por los dos lados; fuerza en los dos sentidos']]],
    ['Válvulas de bloqueo y de caudal', [['antirretorno', 'Antirretorno', 'pasa sólo en un sentido (de abajo arriba aquí)'], ['estrangulador', 'Estrangulador regulable', 'frena el caudal; la flecha = regulable'],
      ['unidireccional', 'Estranguladora unidireccional', 'estrangulador ∥ antirretorno: frena en un solo sentido'], ['or', 'Selectora (OR)', 'sale aire por A con X o con Y'],
      ['and', 'Simultaneidad (AND)', 'sale aire por A sólo con X y con Y'], ['escaperapido', 'Escape rápido', 'vacía la cámara directamente a la atmósfera, junto al cilindro']]],
    ['Accionamientos (a los lados de la válvula)', [['a-manual', 'Manual (general)', ''], ['a-pulsador', 'Pulsador', ''], ['a-palanca', 'Palanca', ''], ['a-pedal', 'Pedal', ''],
      ['a-rodillo', 'Rodillo', 'final de carrera: lo pisa el vástago'], ['a-solenoide', 'Electroimán', 'electroválvula (Y1, Y2…)'], ['a-neumatico', 'Presión (pilotaje)', 'la señal es aire'], ['a-muelle', 'Muelle', 'devuelve a reposo']]],
  ];
  const card = ([id, name, use, w]) => { const p = pid(), vw = w ? 200 : 120;
    return `<figure class="sym${w ? ' w2' : ''}">${svg(vw, 72, name, ndefs(p) + SY[id](p))}<figcaption><b>${esc(name)}</b>${use ? `<span>${esc(use)}</span>` : ''}</figcaption></figure>`; };
  const symGrid = groups => groups.map(([g, list]) => `<h3 class="th">${esc(g)}</h3><div class="symgrid">${list.map(card).join('')}</div>`).join('');
  const cardsById = ids => `<div class="symgrid">${ids.map(id => card(CARDS.flatMap(g => g[1]).find(c => c[0] === id))).join('')}</div>`;

  // ---------- figures with states: [{ label, svg, txt }] → buttons + one panel per state (app.js switches them)
  const states = sts => `<div class="states" data-states>${sts.length > 1 ? `<div class="seg" role="group" aria-label="Estado del esquema">${sts.map((s, i) => `<button type="button" data-st="${i}" aria-pressed="${i === 0}">${esc(s.label)}</button>`).join('')}</div>` : ''}${sts.map((s, i) =>
    `<div class="stp" data-stp="${i}"${i ? ' hidden' : ''}>${s.svg}${s.txt ? `<p class="stt">${s.txt}</p>` : ''}</div>`).join('')}</div>`;
  const fig = (title, sub, body, wide) => `<figure class="sk${wide ? ' wide' : ''}"><figcaption>${title}${sub ? `<span>${sub}</span>` : ''}</figcaption>${body}</figure>`;
  const LEG = `<p class="legend"><span><i style="background:var(--you)"></i>aire a presión</span><span><i style="background:var(--cl)"></i>aire que sale a escape</span><span><i class="dash"></i>señal de pilotaje</span></p>`;

  // ---------- the circuits
  // simple efecto con 3/2 (and, for S44 p. 5, with a one-way flow control on the line: 'entrada' or 'escape')
  function cSE(mode) {
    const mkS = (st, ext, f, cylAir, note) => {
      const p = pid(), c = cyl({ x: 150, y: 20, L: 130, se: true, ext, air: cylAir }), vx = c.rear[0] - .3 * BW;
      const v = valve({ p, key: '3/2 NC', x: vx, y: 170, state: st, L: 'pulsador', air: true, out: f === 'out' });
      const [x2, y2] = v.port[2], k = f === 'air' ? 'air' : f === 'out' ? 'out' : null;
      const line = mode ? ln(`M${x2} ${y2} V146 M${x2} 82 V${c.rear[1]}`, k) + fc(p, x2, 82, 146, mode === 'escape', f === 'air' ? 'up' : f === 'out' ? 'down' : null) + txt(x2 - 30, 118, 'estranguladora', 'end', 'gx')
        : ln(`M${x2} ${y2} V${c.rear[1]}`, k);
      return svg(480, 252, 'Cilindro de simple efecto mandado por una 3/2 con pulsador', ndefs(p) + c.s + line + v.s + src(...v.port[1]) + exh(...v.port[3], f === 'out' ? 'out' : null) + (note ? txt(c.front[0] + 18, 84, note, 'start', 'vx') : ''));
    };
    const slow = { entrada: ['sale despacio', 'vuelve rápido'], escape: ['sale rápido', 'vuelve despacio'] }[mode] || ['', ''];
    return [
      { label: 'Reposo', svg: mkS(1, 0, null, null), txt: 'La 3/2 está en su casilla de reposo (la del muelle): 1 bloqueada, 2 → 3. El cilindro está a escape y el muelle lo tiene dentro.' },
      { label: 'Pulsas', svg: mkS(0, 1, 'air', 'rear', slow[0]), txt: `Al pulsar entra la otra casilla: 1 → 2. El aire llena la cámara y el vástago sale${mode === 'entrada' ? '. El antirretorno no deja pasar hacia arriba, así que el aire entra por el estrangulador: <b>sale despacio</b>' : mode === 'escape' ? '. El aire entra libre por el antirretorno: <b>sale rápido</b>' : ' mientras mantienes pulsado'}.` },
      { label: 'Sueltas', svg: mkS(1, .45, 'out', null, slow[1]), txt: `El muelle de la válvula la devuelve a reposo (2 → 3) y el muelle del cilindro empuja el aire fuera por el escape${mode === 'entrada' ? '. Ese aire baja libre por el antirretorno: <b>vuelve rápido</b>' : mode === 'escape' ? '. El antirretorno no le deja bajar y tiene que pasar por el estrangulador: <b>vuelve despacio</b>' : ''}.` },
    ];
  }
  // doble efecto: 5/2 (pulsador + muelle), 5/3 with solenoids (dosificador), optional flow controls on both lines
  function cDE(o = {}) {
    const key = o.key || '5/2', three = key.startsWith('5/3');
    const mkS = (st, ext, f4, f2, cylAir, note) => {
      const p = pid(), c = cyl({ x: 110, y: 20, L: 150, ext, air: cylAir });
      const v = valve({ p, key, x: 170, y: 200, state: st, L: o.L || 'pulsador', R: o.R, air: true, out: f4 === 'out' || f2 === 'out', tags: o.tags });
      const [x4, y4] = v.port[4], [x2, y2] = v.port[2], [r, ry] = c.rear, [fr] = c.front;
      let s = '';
      if (o.fc) {
        const fl4 = f4 === 'air' ? 'up' : f4 === 'out' ? 'down' : null, fl2 = f2 === 'air' ? 'up' : f2 === 'out' ? 'down' : null, free = o.fc === 'escape';
        s += ln(`M${x4} ${y4} V176 H${r} V146 M${r} 82 V${ry}`, f4) + fc(p, r, 82, 146, free, fl4) + ln(`M${x2} ${y2} V166 H${fr} V146 M${fr} 82 V${ry}`, f2) + fc(p, fr, 82, 146, free, fl2);
      } else s += ln(`M${x4} ${y4} V176 H${r} V${ry}`, f4) + ln(`M${x2} ${y2} V166 H${fr} V${ry}`, f2);
      let feed = src(...v.port[1]);
      if (o.frl) { const [x1, y1] = v.port[1]; feed = `${ln(`M${x1} ${y1} V${y1 + 28}`, true)}<rect class="cut" x="${x1 - 16}" y="${y1 + 28}" width="32" height="22"/><circle class="cut" cx="${x1}" cy="${y1 + 39}" r="6"/><line class="edge" x1="${x1 - 4}" y1="${y1 + 43}" x2="${x1 + 4}" y2="${y1 + 35}"/>${src(x1, y1 + 50)}${txt(x1 - 24, y1 + 44, 'FRL', 'end', 'gx')}`; }
      return svg(480, o.frl ? 330 : 284, `Cilindro de doble efecto con válvula ${key}`, ndefs(p) + c.s + s + v.s + feed + exh(...v.port[5], f4 === 'out' ? 'out' : null) + exh(...v.port[3], f2 === 'out' ? 'out' : null) + (note ? txt(c.front[0] + 18, 84, note, 'start', 'vx') : ''));
    };
    if (three) return [
      { label: 'Centro', svg: mkS(1, .5, null, null, null), txt: 'Sin corriente los dos muelles centran la válvula: <b>centro cerrado</b>, las cinco vías bloqueadas. El aire queda encerrado en las dos cámaras y el cilindro se para donde esté, inmovilizado (dosis parcial; y si se va la luz, queda bloqueado).' },
      { label: 'Y1: sale', svg: mkS(0, .8, 'air', 'out', 'rear'), txt: 'Excitas Y1 (lado 14): 1 → 4 y 2 → 3. El aire entra detrás del émbolo y el de la cámara del vástago sale por 3: el vástago <b>sale</b>.' },
      { label: 'Y2: vuelve', svg: mkS(2, .3, 'out', 'air', 'front'), txt: 'Excitas Y2 (lado 12): 1 → 2 y 4 → 5. El aire entra por delante y el de detrás sale por 5: el vástago <b>vuelve</b>.' },
    ];
    const note = o.fc === 'escape' ? ['', 'frenado al salir el aire'] : o.fc === 'entrada' ? ['', 'frenado al entrar el aire'] : ['', ''];
    return [
      { label: 'Reposo', svg: mkS(1, 0, null, 'air', 'front'), txt: 'Reposo (casilla del muelle): 1 → 2 y 4 → 5. La cámara del vástago está a presión y lo mantiene <b>dentro</b>.' },
      { label: 'Pulsas', svg: mkS(0, .65, 'air', 'out', 'rear', note[1]), txt: `Pulsas: 1 → 4 y 2 → 3. Entra aire detrás del émbolo y el de delante sale por 3: el vástago <b>sale</b>${o.fc === 'escape' ? '. El aire que entra pasa libre por el antirretorno de su lado; el que sale tiene que pasar por el estrangulador del otro: la velocidad la fija el escape' : o.fc === 'entrada' ? '. El aire que entra tiene que pasar por el estrangulador; el que sale baja libre por el antirretorno' : ''}.` },
      { label: 'Sueltas', svg: mkS(1, .3, 'out', 'air', 'front', note[1]), txt: `Sueltas: el muelle devuelve la válvula (1 → 2, 4 → 5) y el vástago <b>vuelve</b>${o.fc ? ', frenado igual por el otro lado' : ''}.` },
    ];
  }
  // OR / AND with two 3/2 push buttons and a single-acting cylinder (S44 p. 4)
  function cLogic(kind) {
    const mkS = (a, b, note) => {
      const p = pid(), out = kind === 'or' ? a || b : a && b, c = cyl({ x: 222, y: 20, L: 130, se: true, ext: out ? 1 : 0, air: out ? 'rear' : null });
      const v1 = valve({ p, key: '3/2 NC', x: 92, y: 220, state: a ? 0 : 1, L: 'pulsador', air: true, tags: ['1', ''] }), v2 = valve({ p, key: '3/2 NC', x: 338, y: 220, state: b ? 0 : 1, L: 'pulsador', air: true, tags: ['2', ''] });
      const cx = c.rear[0], cy = 140, side = kind === 'or' ? (a && !b ? 'R' : b && !a ? 'L' : null) : null;
      const s = ln(`M${v1.port[2][0]} 220 V${cy} H${cx - 22}`, a) + ln(`M${v2.port[2][0]} 220 V${cy} H${cx + 22}`, b) + ln(`M${cx} ${cy - 10} V${c.rear[1]}`, out) + (kind === 'or' ? orv(cx, cy, side) : andv(cx, cy))
        + txt(cx + 30, cy - 16, kind === 'or' ? 'OR' : 'AND', 'start', 'gx');
      return svg(492, 284, `${kind === 'or' ? 'Válvula selectora OR' : 'Válvula de simultaneidad AND'} con dos pulsadores`, ndefs(p) + c.s + s + v1.s + v2.s + src(...v1.port[1]) + exh(...v1.port[3]) + src(...v2.port[1]) + exh(...v2.port[3]) + (note ? txt(c.tip + 6, 44, note, 'end', 'vx') : ''));
    };
    return kind === 'or' ? [
      { label: 'Reposo', svg: mkS(false, false), txt: 'Las dos 3/2 en reposo: no llega aire a la selectora y el muelle tiene el vástago dentro.' },
      { label: 'Pulsas 1', svg: mkS(true, false), txt: 'Aire por X: empuja la bola contra Y (tapa la entrada sin presión, para que no se escape por la otra 3/2) y pasa a A. <b>Sale</b>.' },
      { label: 'Pulsas 2', svg: mkS(false, true), txt: 'Aire por Y: la bola tapa X y pasa a A. <b>Sale</b> igual: mando desde dos puntos (uno <b>u</b> otro).' },
    ] : [
      { label: 'Reposo', svg: mkS(false, false), txt: 'Sin aire en ninguna entrada no hay salida.' },
      { label: 'Sólo el 1', svg: mkS(true, false), txt: 'Con presión sólo en X, la propia presión cierra su paso: <b>no sale aire por A</b> y el cilindro no se mueve.' },
      { label: 'Los dos', svg: mkS(true, true), txt: 'Con presión en X <b>y</b> en Y hay salida por A: el vástago <b>sale</b>. Es el mando a dos manos (de seguridad): el operario no puede tener una mano dentro.' },
    ];
  }
  // semi-automatic cycle: 5/2 with memory piloted by a push button (14) and the limit switch LS (12) (S44 p. 7)
  function cCycle() {
    const mkS = (s52, ext, sa, sb, f4, f2, cylAir, note) => {
      const p = pid(), c = cyl({ x: 110, y: 20, L: 150, ext, air: cylAir });
      const v = valve({ p, key: '5/2', x: 170, y: 140, state: s52, L: 'neumatico', R: 'neumatico', air: true, out: f4 === 'out' || f2 === 'out', hotL: sa, hotR: sb, tags: ['14', '12'] });
      const a = valve({ p, key: '3/2 NC', x: 90, y: 250, state: sa ? 0 : 1, L: 'pulsador', air: true }), b = valve({ p, key: '3/2 NC', x: 330, y: 250, state: sb ? 0 : 1, L: 'rodillo', air: true, tags: ['LS', ''] });
      const [x4, y4] = v.port[4], [x2, y2] = v.port[2], [r, ry] = c.rear, [fr] = c.front;
      const s = ln(`M${x4} ${y4} V110 H${r} V${ry}`, f4) + ln(`M${x2} ${y2} V100 H${fr} V${ry}`, f2)
        + pl(`M${a.port[2][0]} 250 V224 H${v.pL[0]} V${v.pL[1]}`, sa) + pl(`M${b.port[2][0]} 250 V224 H${v.pR[0]} V${v.pR[1]}`, sb)
        + `<path class="edge" d="M376 4 V30"/>${txt(382, 16, 'LS', 'start', 'pn2')}`;
      return svg(480, 312, 'Ciclo semiautomático con final de carrera', ndefs(p) + c.s + s + v.s + a.s + b.s + src(...v.port[1]) + exh(...v.port[5], f4 === 'out' ? 'out' : null) + exh(...v.port[3], f2 === 'out' ? 'out' : null)
        + src(...a.port[1]) + exh(...a.port[3]) + src(...b.port[1]) + exh(...b.port[3]) + (note ? txt(c.front[0] + 14, 84, note, 'start', 'vx') : ''));
    };
    return [
      { label: 'Reposo', svg: mkS(1, 0, false, false, null, 'air', 'front'), txt: 'La 5/2 es <b>biestable</b> (pilotada por los dos lados, sin muelle): se queda en la última posición. Ahora 1 → 2: vástago dentro.' },
      { label: 'Pulsas', svg: mkS(0, .55, true, false, 'air', 'out', 'rear', 'sale'), txt: 'El pulsador da aire a la línea de pilotaje 14 (discontinua): la 5/2 cambia a 1 → 4 y el vástago <b>sale</b>. Aunque sueltes, la 5/2 se queda así (memoria).' },
      { label: 'Llega a LS', svg: mkS(1, 1, false, true, 'out', 'air', 'front', 'vuelve'), txt: 'Al final de la carrera el vástago pisa el rodillo LS: su 3/2 pilota el lado 12, la 5/2 vuelve a 1 → 2 y el vástago <b>vuelve solo</b>. Una pulsación = ida y vuelta. Si mantuvieras pulsado, habría señal por 14 y 12 a la vez y no cambiaría.' },
    ];
  }
  // the bare valve: rest and actuated (for the anatomy figure and the gallery)
  function valveAlone(key, act, st, callouts) {
    const p = pid(), three = VALVES[key].boxes.length === 3, W = callouts ? 480 : three ? 300 : 236, x = callouts ? 220 : three ? 122 : 116, y = callouts ? 84 : 48;
    const v = valve({ p, key, x, y, state: st, L: act, air: true, tags: three ? ['14', '12'] : null });
    let s = '';
    for (const [k, [px, py]] of Object.entries(v.port)) s += k === '1' ? src(px, py) : k === '3' || k === '5' ? exh(px, py) : ln(`M${px} ${py} V${py - 26}`);
    if (callouts) { const m = y + BH / 2, L = x - BW, x2 = x + .3 * BW;
      s += `<path class="ld" d="M150 30 L${L + 28} ${y - 2} M320 30 L${x + 26} ${y - 2}"/>` + txt(150, 24, 'casilla accionada', 'end') + txt(320, 24, 'casilla de reposo', 'start')
        + txt(L - 38, m + 5, 'mando: pulsador', 'end') + txt(x + BW + 42, m + 5, 'retorno: muelle', 'start')
        + txt(x2, y - 32, '2 = al cilindro', 'middle', 'gx') + txt(x2, y + BH + 46, '1 = presión', 'middle', 'gx') + txt(x + .7 * BW + 12, y + BH + 22, '3 = escape', 'start', 'gx'); }
    return svg(W, callouts ? 176 : 130, `Válvula ${key}`, ndefs(p) + s + v.s);
  }

  // ---------- other drawings
  function chainSvg() {
    const p = pid(), y1 = 46, y2 = 156;
    const at = (x, y, id, w = 120) => `<g transform="translate(${x - w / 2} ${y - 35})">${SY[id](p)}</g>`;
    return svg(480, 214, 'De dónde sale el aire: motor, compresor, refrigerador, depósito, unidad de mantenimiento', ndefs(p)
      + motor(40, y1) + `<path class="edge thin" d="M56 ${y1 - 3} H118 M56 ${y1 + 3} H118"/>` + comp(134, y1) + ln(`M150 ${y1} H${260 - 22}`) + at(260, y1, 'refrigerador') + at(380, y1, 'deposito')
      + `<g transform="translate(380 ${y1 - 55})">${ln('M0 34 V20')}<circle class="cut" cx="0" cy="10" r="10"/><line class="flow" x1="-6" y1="16" x2="6" y2="4" marker-end="url(#${p}-k)"/></g>`
      + ln(`M440 ${y1} H466 V${y1 + 52} H14 V${y2} H40`, true) + `<g transform="translate(40 ${y2 - 44})">${SY.frl(p)}</g>` + ln(`M240 ${y2} H330`, true) + `<line class="dim" x1="330" y1="${y2}" x2="352" y2="${y2}" marker-end="url(#${p}-b)"/>`
      + txt(40, y1 + 36, 'motor') + txt(134, y1 + 36, 'compresor') + txt(87, y1 - 10, 'eje', 'middle', 'gx') + txt(260, y1 + 40, 'refrigerador') + txt(380, y1 + 34, 'depósito') + txt(410, y1 - 32, 'manómetro', 'start', 'gx')
      + txt(140, y2 + 50, 'unidad de mantenimiento (FRL)') + txt(360, y2 + 6, 'a cada máquina', 'start', 'vx'));
  }
  function unitsSvg() {
    const p = pid(), x0 = 30, k = 42, y = 100, X = b => x0 + b * k;
    let t = `<line class="edge" x1="${x0}" y1="${y}" x2="${X(10)}" y2="${y}"/>`;
    for (let b = 0; b <= 10; b++) t += `<line class="edge" x1="${X(b)}" y1="${y - (b % 5 ? 5 : 9)}" x2="${X(b)}" y2="${y + (b % 5 ? 5 : 9)}"/>${txt(X(b), y + 26, b, 'middle', 'pn2')}`;
    t += txt(X(10) + 10, y + 26, 'bar', 'start', 'pn2');
    const mark = (b, lbl, y1, y2, ty, a) => `<line class="dim" x1="${X(b)}" y1="${y1}" x2="${X(b)}" y2="${y2}" marker-end="url(#${p}-b)"/>${txt(X(b) + (a === 'start' ? -4 : a === 'end' ? 4 : 0), ty, lbl, a, 'vx')}`;
    t += mark(1.01325, '1 atm = 1,013 bar', 56, y - 12, 48, 'start') + mark(6, '≈ 6 bar: red de aire de un taller', 24, y - 12, 16, 'middle') + mark(10, '10 bar = 1 MPa = 1 N/mm²', y + 62, y + 34, y + 80, 'end');
    return svg(480, 196, 'Escala de presiones de 0 a 10 bar', ndefs(p) + t);
  }
  function forceSvg(ret) {
    const p = pid(), x = 70, y = 44, L = 250, H = 96, c = cyl({ x, y, L, H, ext: ret ? .25 : .45, air: ret ? 'front' : 'rear' }), cy = y + H / 2, rh = Math.max(7, H * .22);
    const tip = c.tip, arrow = ret ? `<line class="dim" x1="${tip + 4}" y1="${cy}" x2="${tip + 4 + 0}" y2="${cy}"/><line class="dim" x1="${tip + 60}" y1="${cy - 24}" x2="${tip + 6}" y2="${cy - 24}" marker-end="url(#${p}-b)"/>`
      : `<line class="dim" x1="${tip + 6}" y1="${cy - 24}" x2="${tip + 60}" y2="${cy - 24}" marker-end="url(#${p}-b)"/>`;
    return svg(480, 214, ret ? 'Retroceso: el aire empuja la corona' : 'Avance: el aire empuja todo el émbolo', ndefs(p) + c.s + arrow
      + `<path class="ext" d="M${x - 4} ${y} H${x - 40} M${x - 4} ${y + H} H${x - 40}"/>${dim(x - 32, y, x - 32, y + H, p)}${lab(x - 38, cy + 5, 'D', '', '', 'end')}`
      + `<path class="ext" d="M${tip - 10} ${cy - rh / 2} H${tip + 30} M${tip - 10} ${cy + rh / 2} H${tip + 30}"/>${lab(tip + 34, cy + 10, 'd', '', '', 'start')}`
      + txt(tip + 8, cy - 32, ret ? 'F = P·π(D²−d²)/4' : 'F = P·πD²/4', 'start', 'vx')
      + txt(ret ? c.px + 60 : x + 30, y + H + 26, ret ? 'área = corona (D² − d²)' : 'área = todo el émbolo (D²)', 'start', 'gx'));
  }
  function checkBig(fromBelow) {
    const p = pid(), cx = 240, cy = 100, k = fromBelow ? 'air' : null;
    return svg(480, 200, fromBelow ? 'El aire viene por abajo y pasa' : 'El aire viene por arriba y no pasa', ndefs(p)
      + ln(`M${cx} 190 V${cy + 14 * 2}`, fromBelow ? 'air' : null) + ln(`M${cx} ${cy - 22 * 2} V10`, 'air')
      + check(cx, cy + (fromBelow ? -10 : 0), true, k, 2)
      + (fromBelow ? `<line class="dim" x1="${cx + 60}" y1="170" x2="${cx + 60}" y2="30" marker-end="url(#${p}-b)"/>${txt(cx + 70, 104, 'pasa: la bola se despega', 'start', 'vx')}`
        : `<line class="dim" x1="${cx + 60}" y1="30" x2="${cx + 60}" y2="${cy - 20}" marker-end="url(#${p}-b)"/>${txt(cx + 70, 60, 'la presión aprieta', 'start', 'vx')}${txt(cx + 70, 80, 'la bola contra el asiento:', 'start', 'vx')}${txt(cx + 70, 100, 'no pasa', 'start', 'bx')}`)
      + txt(cx - 40, cy + 20, 'asiento (V)', 'end', 'gx') + txt(cx - 40, cy - 14, 'bola', 'end', 'gx'));
  }
  function fcBig(up, freeUp) {
    const p = pid(), cx = 200, k = up ? 'air' : 'out';
    return svg(480, 250, 'Estranguladora unidireccional', ndefs(p) + ln(`M${cx} 4 V40 M${cx} 210 V246`, k) + fc(p, cx, 40, 210, freeUp, up ? 'up' : 'down', 2)
      + `<line class="${up ? 'dim' : 'dim o'}" x1="${cx + 110}" y1="${up ? 200 : 50}" x2="${cx + 110}" y2="${up ? 50 : 200}" marker-end="url(#${p}-${up ? 'b' : 'o'})"/>`
      + txt(cx - 54, 130, 'estrangulador', 'end', 'gx') + txt(cx + 70, 236, 'antirretorno', 'start', 'gx')
      + txt(cx + 122, 120, (up === freeUp) ? 'por el antirretorno:' : 'por el estrangulador:', 'start', up ? 'vx' : 'cx') + txt(cx + 122, 140, (up === freeUp) ? 'pasa libre' : 'frenado', 'start', up ? 'vx' : 'cx'));
  }
  function levelsSvg() {
    const p = pid(), rows = [['Actuador', 'cilindro', 'de'], ['Regulación', 'estranguladoras', 'unidireccional'], ['Distribuidora', 'la que mueve el cilindro', null], ['Señales', 'pulsadores, finales de carrera', null], ['Alimentación', 'fuente + FRL', 'frlsimple']];
    let s = `<line class="dim" x1="26" y1="${rows.length * 70 - 10}" x2="26" y2="12" marker-end="url(#${p}-b)"/>${txt(20, rows.length * 35, 'el aire sube', 'middle', 'vx').replace('<text', `<text transform="rotate(-90 20 ${rows.length * 35})"`)}`;
    rows.forEach(([t, sub, id], i) => {
      const y = 8 + i * 70;
      s += `<rect class="zone" x="46" y="${y}" width="428" height="60" rx="6"/>${txt(60, y + 27, t, 'start')}${txt(60, y + 47, sub, 'start', 'gx')}`;
      if (id) s += `<g transform="translate(${id === 'de' ? 330 : 340} ${y - 5}) scale(${id === 'unidireccional' ? .9 : 1})">${SY[id](p)}</g>`;
      else { const v = valve({ p, key: i === 2 ? '5/2' : '3/2 NC', x: i === 2 ? 384 : 396, y: y + 12, L: 'pulsador', air: false }); s += v.s.replace(/<text class="pn"[^>]*>\d+<\/text>/g, ''); }
    });
    return svg(480, rows.length * 70 + 4, 'Niveles de un esquema neumático, de abajo arriba', ndefs(p) + s);
  }
  function compareSvg() {
    const p = pid(), tank = (x, y) => `<path class="edge" d="M${x - 16} ${y} V${y + 12} H${x + 16} V${y}"/>`;
    const part = (y0, hyd) => {
      const c = cyl({ x: 170, y: y0 + 10, L: 120, se: true, ext: .7, air: 'rear' }), v = valve({ p, key: '3/2 NC', x: c.rear[0] - .3 * BW, y: y0 + 80, state: 0, L: 'palanca', air: true });
      const [x1, y1] = v.port[1], [x3, y3] = v.port[3];
      let s = c.s + ln(`M${v.port[2][0]} ${v.port[2][1]} V${c.rear[1]}`, true) + v.s + ln(`M${x1} ${y1} V${y1 + 22} H76`, true);
      if (!hyd) s += comp(60, y1 + 22) + exh(x3, y3, 'out') + txt(x3 + 14, y3 + 24, 'escape: el aire se pierde', 'start', 'cx');
      else s += `<circle class="cut" cx="60" cy="${y1 + 22}" r="16"/><path class="fill" d="M60 ${y1 + 6} L55 ${y1 + 14} L65 ${y1 + 14} Z"/>${ln(`M60 ${y1 + 38} V${y1 + 50}`)}${tank(60, y1 + 50)}`
        + ln(`M${x3} ${y3} V${y3 + 22}`, 'out') + tank(x3, y3 + 22) + txt(x3 + 22, y3 + 32, 'el aceite vuelve al depósito', 'start', 'cx');
      return s + txt(10, y0 + 24, hyd ? 'Hidráulica' : 'Neumática', 'start') + txt(10, y0 + 44, hyd ? 'bomba + aceite' : 'compresor + aire', 'start', 'gx');
    };
    return svg(480, 400, 'Circuito neumático abierto frente a hidráulico cerrado', ndefs(p) + part(0, false) + part(200, true));
  }

  // ---------- the guide
  const table = (head, rows) => `<div class="tw"><table class="plano"><thead><tr>${head.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  const ul = items => `<ul class="tlist">${items.map(i => `<li>${i}</li>`).join('')}</ul>`;
  const grid = (...f) => `<div class="sketches">${f.join('')}</div>`;
  const CIRC = {
    se: () => ['Simple efecto, mando directo', '3/2 NC con pulsador y retorno por muelle.', states(cSE(null))],
    seEntrada: () => ['Simple efecto, regulación en la entrada', 'S44 p. 5, izquierda: la V del antirretorno mira al cilindro.', states(cSE('entrada'))],
    seEscape: () => ['Simple efecto, regulación en el escape', 'S44 p. 5, derecha: la V mira a la válvula.', states(cSE('escape'))],
    de: () => ['Doble efecto, mando directo', '5/2 con pulsador y retorno por muelle: 4 a la cámara trasera, 2 a la del vástago.', states(cDE())],
    deEscape: () => ['Doble efecto, regulación en el escape', 'S44 p. 6, derecha: se frena el aire que sale de cada cámara. La que se prefiere: movimiento más estable.', states(cDE({ fc: 'escape' }))],
    deEntrada: () => ['Doble efecto, regulación en la entrada', 'S44 p. 6, izquierda: se frena el aire que entra.', states(cDE({ fc: 'entrada' }))],
    or: () => ['Selectora OR: desde dos puntos', 'S44 p. 4, izquierda.', states(cLogic('or'))],
    and: () => ['Simultaneidad AND: mando a dos manos', 'S44 p. 4, derecha.', states(cLogic('and'))],
    ciclo: () => ['Ciclo con final de carrera', 'S44 p. 7: 5/2 biestable pilotada, pulsador de marcha y rodillo LS.', states(cCycle())],
    dosif: () => ['5/3 de centro cerrado con electroimanes', 'S43: dosificador de un reactivo tóxico, mandado a distancia.', states(cDE({ key: '5/3 CC', L: 'solenoide', R: 'solenoide', tags: ['Y1', 'Y2'], frl: true }))],
  };
  const SECTIONS = [
    { id: 'aire', title: 'De dónde sale el aire', html: () => `<p>Un circuito neumático tiene como mínimo: <b>grupo compresor</b>, <b>tuberías</b>, <b>actuadores</b> (cilindros), <b>elementos de distribución</b> (válvulas) y <b>elementos auxiliares</b>. Es como un circuito eléctrico: el compresor es la pila, los tubos los cables, las válvulas los interruptores y el cilindro la carga.</p>
      ${grid(fig('La cadena del aire', 'Cada símbolo en su sitio. El compresor va fuera del edificio por el ruido.', chainSvg(), true))}
      ${table(['Paso', 'Qué hace'], [['Compresor (de émbolo)', 'eleva la presión del aire de la atmósfera, con un motor eléctrico'], ['Refrigerador', 'el aire sale del compresor hasta a 150 °C: lo enfría a unos 25 °C y quita hasta el 80 % del agua (serpentín con agua fría)'],
        ['Depósito', 'mantiene la presión estable; si falla la luz, el circuito sigue un rato con el aire guardado'], ['Unidad de mantenimiento (FRL)', 'antes de cada máquina: <b>F</b>iltro (centrifuga agua y polvo) + <b>R</b>egulador con manómetro (presión constante) + <b>L</b>ubricador (aceite nebulizado contra la oxidación)']])}` },
    { id: 'simbolos', title: 'Todos los símbolos', html: () => `<p class="small">Norma ISO 1219-1, como en las diapositivas (S43t). Debajo de cada uno, para qué sirve.</p>${symGrid(CARDS)}` },
    { id: 'presion', title: 'Presión y fuerza', html: () => `${grid(fig('Unidades de presión', '1 bar = 10⁵ Pa = 0,1 MPa · 1 MPa = 1 N/mm² = 10 bar · 1 atm = 1,01325 bar.', unitsSvg(), true))}
      <p><b>P = F / A</b>. Con F en N y A en mm² sale en <b>MPa</b> (N/mm²); × 10 = bar. Si te dan masa: F = m·g = kg × 9,81.</p>
      ${grid(fig('Fuerza de un cilindro de doble efecto', 'El vástago quita área en el retroceso: con la misma presión empuja menos al volver.', states([{ label: 'Avance', svg: forceSvg(false), txt: 'El aire empuja todo el émbolo: A = π·D²/4.' }, { label: 'Retroceso', svg: forceSvg(true), txt: 'El aire empuja sólo la corona alrededor del vástago: A = π·(D² − d²)/4.' }])))}
      ${table(['Presión (S43t p. 47)', 'Qué es'], [['PMA · máxima admisible', 'la mayor presión efectiva que aguanta un elemento de la instalación'], ['PE · de entrada', 'la del aire que entra en un componente'], ['PS · de salida', 'la que tiene el aire al salir de un componente']])}
      <p class="small">Con números: <a href="#/cilindro">Cilindro</a> (presión para levantar una carga), <a href="#/tubo">Tubo</a> (espesor) y <a href="#/valvula">Válvula de seguridad</a> (muelle).</p>` },
    { id: 'cilindros', title: 'Cilindros', html: () => `${grid(
      fig('Simple efecto', 'Trabaja sólo al avanzar; vuelve por el muelle (o por el peso).', states([{ label: 'Dentro', svg: svg(480, 110, 'Simple efecto dentro', ndefs('cs') + cyl({ x: 60, y: 30, L: 200, H: 50, se: true }).s + ln('M68 80 V106')), txt: 'Sin aire: el muelle lo tiene dentro.' }, { label: 'Con aire', svg: svg(480, 110, 'Simple efecto fuera', ndefs('cs2') + cyl({ x: 60, y: 30, L: 200, H: 50, se: true, ext: 1, air: 'rear' }).s + ln('M68 80 V106', true)), txt: 'El aire empuja el émbolo y comprime el muelle.' }])),
      fig('Doble efecto', 'Una toma a cada lado: fuerza en los dos sentidos. Carrera larga → ojo al pandeo del vástago; muy rápidos → amortiguación.', states([{ label: 'Avance', svg: svg(480, 110, 'Doble efecto avanzando', ndefs('cd') + cyl({ x: 60, y: 30, L: 200, H: 50, ext: .7, air: 'rear' }).s + ln('M68 80 V106', true) + ln('M252 80 V106', 'out')), txt: 'Aire por detrás, escape por delante.' }, { label: 'Retroceso', svg: svg(480, 110, 'Doble efecto retrocediendo', ndefs('cd2') + cyl({ x: 60, y: 30, L: 200, H: 50, ext: .3, air: 'front' }).s + ln('M68 80 V106', 'out') + ln('M252 80 V106', true)), txt: 'Aire por delante, escape por detrás.' }])))}` },
    { id: 'valvulas', title: 'Válvulas distribuidoras', html: () => `<p><b>n/m</b> = n vías (orificios) / m posiciones (casillas). Una casilla por posición; dentro, flechas = por dónde pasa el aire y T = vía bloqueada. Las vías se dibujan sólo en la casilla de <b>reposo</b>; el mando va a la izquierda y el retorno a la derecha.</p>
      ${grid(fig('Cómo se lee una 3/2', 'Normalmente cerrada, pulsador y muelle.', states([{ label: 'Reposo', svg: valveAlone('3/2 NC', 'pulsador', 1, true), txt: 'En reposo manda la casilla del muelle: 2 → 3 (lo que haya en 2 se vacía) y 1 bloqueada.' },
        { label: 'Pulsada', svg: valveAlone('3/2 NC', 'pulsador', 0, false), txt: 'Al pulsar, la válvula «se desliza» y la otra casilla queda sobre las vías: 1 → 2 (el aire pasa) y 3 bloqueada.' }]), true))}
      ${table(['Nº (ISO 5599)', 'Letra (S43t)', 'Qué es'], [['1', 'P', 'alimentación (presión)'], ['2, 4', 'A, B, C…', 'utilización (al cilindro)'], ['3, 5', 'R, S, T…', 'escape'], ['12, 14', 'Z, Y, X…', 'pilotaje: 12 pone 1 → 2, 14 pone 1 → 4'], ['10', '—', 'pilotaje que cierra la 1']])}
      ${`<div class="vgal">${[['2/2 NC', 'abrir o cerrar un paso'], ['3/2 NA', 'normalmente abierta: 1 → 2 en reposo'], ['4/2', 'doble efecto, un solo escape'], ['5/2', 'doble efecto, un escape por cámara'], ['5/3 CC', 'centro cerrado: para y bloquea'], ['5/3 CE', 'centro a escape: vástago libre'], ['5/3 CP', 'centro a presión: sigue saliendo']]
        .map(([k, u]) => fig(esc(k), u, valveAlone(k, VALVES[k].boxes.length === 3 ? 'solenoide' : 'pulsador', undefined, false))).join('')}</div>`}
      <p class="small">Para dibujar cualquier otra con su numeración: tema <a href="#/examen/valvulas">Válvulas n/m</a> del examen.</p>` },
    { id: 'auxiliares', title: 'Antirretorno, estranguladora, OR, AND, escape rápido', html: () => `${grid(
      fig('Antirretorno', 'Deja pasar en un solo sentido: del lado del vértice de la V hacia la bola.', states([{ label: 'Aire por abajo', svg: checkBig(true) }, { label: 'Aire por arriba', svg: checkBig(false) }])),
      fig('Estranguladora unidireccional', 'Estrangulador regulable en paralelo con un antirretorno: frena en un sentido, en el otro pasa libre.', states([{ label: 'Hacia arriba', svg: fcBig(true, true), txt: 'En el sentido libre del antirretorno el aire se va por él: no frena.' }, { label: 'Hacia abajo', svg: fcBig(false, true), txt: 'Al revés, el antirretorno cierra y todo el aire pasa por el estrangulador: frena. Girando el tornillo (la flecha) cambias cuánto.' }])))}
      ${cardsById(['or', 'and', 'escaperapido'])}
      ${ul(['<b>Selectora OR</b> (antirretorno doble): sale aire por A si llega por X <b>o</b> por Y.', '<b>Simultaneidad AND</b>: sale aire por A sólo si llega por X <b>y</b> por Y. Con una sola entrada, la propia presión cierra el paso.', '<b>Escape rápido</b>: vacía el cilindro directo a la atmósfera por una sección mayor que la de la válvula → avance o retroceso más rápido. Se monta pegado al cilindro.'])}` },
    { id: 'circuitos', title: 'Los circuitos de clase, paso a paso', html: () => `${LEG}<p class="small">Toca los botones de cada esquema para ver qué pasa en cada momento.</p>${grid(...['se', 'de', 'or', 'and', 'seEntrada', 'seEscape', 'deEntrada', 'deEscape', 'ciclo', 'dosif'].map(k => fig(...CIRC[k]())))}` },
    { id: 'leer', title: 'Cómo leer (y explicar) un esquema', html: () => `${grid(fig('Por niveles, de abajo arriba', 'Así se dibuja y así se lee: el aire entra abajo y el trabajo se hace arriba.', levelsSvg()))}
      ${ul(['Se dibuja en <b>reposo</b>: cada válvula con su casilla de reposo sobre las líneas.', 'Primero nombra cada componente (con su tipo: «3/2 NC con pulsador y retorno por muelle»).', 'Luego cuenta qué pasa al accionar cada mando, en orden: qué casilla entra, qué vías se unen, a qué cámara llega el aire, hacia dónde va el vástago.', 'Si hay dos esquemas, di qué cambia: por dónde va el aire frenado (entrada / escape), OR o AND, monoestable (muelle) o biestable (memoria).', 'Líneas: continua = trabajo, discontinua = pilotaje, punto = unión. Antirretorno: libre desde el vértice de la V.'])}` },
    { id: 'hidraulica', title: 'Neumática frente a hidráulica', html: () => `${grid(fig('Circuito abierto y circuito cerrado', 'El aire se tira al escape; el aceite vuelve al depósito para reutilizarse.', compareSvg()))}
      ${table(['', 'Neumática', 'Hidráulica'], [['Fluido', 'aire (compresible)', 'aceite (incompresible)'], ['Circuito', 'abierto', 'cerrado'], ['Fugas', 'no importan', 'un problema (aceites caros)'], ['Ruido', 'escapes ruidosos', 'silenciosa'], ['Uso', 'fuerzas moderadas, rápido, poco preciso', 'grandes fuerzas, preciso y constante'], ['Ejemplos', 'martillo, atornillador, puertas, pintura', 'gato, frenos, prensa, grúa, tren de aterrizaje']])}
      ${ul(['<b>Neumática +</b> aire gratis, sin chispas, rápida y regulable, sin golpe de ariete, las sobrecargas no son peligrosas, limpia. <b>−</b> pérdidas de presión en redes grandes, hay que preparar el aire, poca fuerza, ruido.', '<b>Hidráulica +</b> suave y sin vibraciones, fácil invertir y regular velocidad, controla fuerzas y pares, arranques progresivos, protección fácil contra sobrecargas. <b>−</b> necesita central (motor + bomba), algo de elasticidad, fugas.'])}` },
  ];
  G.NEU = { SECTIONS, CIRC, CARDS, cardsById, symGrid, states, valve, cyl, cSE, cDE, cLogic, cCycle };
})(globalThis);
