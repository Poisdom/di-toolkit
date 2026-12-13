// Control 4 (lunes 14/12, DI-S48t): electricity, pneumatics and pipes, sessions S41-S47. The S48t slides are empty, so
// the topics are the session objectives (the professor writes them as exam questions) plus every exercise in the slides.
// Calculation topics reuse calc/*.js; the rest are theory with the professor's figures (img/c4-*.png) and small solvers
// (valve symbols, terminal numbers). Pure (no DOM) so node test.js checks it; app.js draws it like the 23/11 exam.
(function (G) {
  'use strict';
  const { f, esc, svg, pid, defs } = G.KIT;
  const C = id => G.CALCS.find(c => c.id === id);
  const n = x => parseFloat(String(x ?? '').replace(',', '.'));
  const IMG = { '53-ejercicio': [883, 558], accionamientos: [656, 339], 'bornes-orden': [776, 248], 'bornes-termico': [441, 273], bornes: [879, 480], 'ciclo-ls': [705, 525],
    'colores-din': [1169, 495], conductores: [813, 495], 'estr-de': [759, 473], 'estr-se': [1084, 496], funcional: [1169, 669], 'iso-sw': [551, 723], motor: [1170, 664],
    'or-and': [1084, 443], pizarra: [829, 459], 'simb-1': [1192, 661], 'simb-2': [1192, 661], 'simb-3': [1192, 661], 'simb-letras-1': [1192, 661], 'simb-letras-2': [1192, 429], valvula: [293, 545] };
  const img = (k, alt) => `<div class="pic"><img src="img/c4-${k}.png" width="${IMG[k][0]}" height="${IMG[k][1]}" loading="lazy" alt="${esc(alt)}"></div>`;
  const fig = (k, title, sub, alt) => [title, sub, img(k, alt || title)];
  const table = (head, rows) => `<div class="tw"><table class="plano"><thead><tr>${head.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  const ul = items => `<ul class="tlist">${items.map(i => `<li>${i}</li>`).join('')}</ul>`;
  const h = t => `<h3 class="th">${t}</h3>`;
  // a calculator's page as an exam topic
  const fromCalc = (id, d, st, extra = {}) => { const c = C(id), r = c.run(d, st); return { alerts: r.alerts, steps: c.mano(d, st), answer: r.tiles, sketches: r.sketches, plano: r.plano, ...extra }; };

  const defaults = {
    dcil: '1', udcil: 'in', carga: '1000', ucarga: 'kg', pmax: '100', vas: '',
    ti: '25.4', tsig: '100', tp: '', tup: 'MPa', tde: '',
    snom: '21.3', ssch: '40', sL: '100',
    vbusco: 'dl', vphi: '2', vp: '200', vup: 'bar', vk: '10', vdl: '', vM: '8', vti: '', vte: '', vsig: '', vL0: '', vA: '', vB: '',
    iruta: '+X 2000, +Z 1500, +Y 1200, +X 800', inom: '60.3', isch: '40',
    valv: '5/3 CC', act: 'solenoide', sale: '14', circ: 'or-and', borne: '13-14 21-22 95-96 A1 KM1 S2 U',
  };
  const cilSt = ex => ({ ud: ex.udcil, carga: ex.carga, uc: ex.ucarga, pmax: ex.pmax, vas: ex.vas });

  // ---------- valve symbols (ISO 1219): boxes = positions, arrows = connections, T = blocked port
  const PORTS = { 2: { top: { 2: .5 }, bot: { 1: .5 } }, 3: { top: { 2: .3 }, bot: { 1: .3, 3: .7 } }, 4: { top: { 4: .3, 2: .7 }, bot: { 1: .3, 3: .7 } }, 5: { top: { 4: .3, 2: .7 }, bot: { 5: .15, 1: .5, 3: .85 } } };
  const B = (...c) => c;   // a box: list of [from, to] or ['x', port]
  const VALVES = {
    '2/2 NC': { w: 2, boxes: [B(['1', '2']), B(['x', '1'], ['x', '2'])], uso: 'abrir o cerrar un paso (todo o nada).' },
    '2/2 NA': { w: 2, boxes: [B(['x', '1'], ['x', '2']), B(['1', '2'])], uso: 'cortar un paso que normalmente está abierto.' },
    '3/2 NC': { w: 3, boxes: [B(['1', '2'], ['x', '3']), B(['2', '3'], ['x', '1'])], uso: 'gobernar un cilindro de simple efecto o dar una señal de pilotaje (pulsador, final de carrera).' },
    '3/2 NA': { w: 3, boxes: [B(['2', '3'], ['x', '1']), B(['1', '2'], ['x', '3'])], uso: 'simple efecto que debe estar fuera en reposo; señal que se corta al accionar.' },
    '4/2': { w: 4, boxes: [B(['1', '4'], ['2', '3']), B(['1', '2'], ['4', '3'])], uso: 'cilindro de doble efecto (un solo escape compartido).' },
    '5/2': { w: 5, boxes: [B(['1', '4'], ['2', '3']), B(['1', '2'], ['4', '5'])], uso: 'cilindro de doble efecto, cada cámara con su escape (se puede regular cada sentido en su escape).' },
    '5/3 CC': { w: 5, boxes: [B(['1', '4'], ['2', '3']), B(['x', '1'], ['x', '2'], ['x', '3'], ['x', '4'], ['x', '5']), B(['1', '2'], ['4', '5'])], uso: 'doble efecto que debe poder pararse en cualquier punto y quedar bloqueado (centro cerrado).' },
    '5/3 CE': { w: 5, boxes: [B(['1', '4'], ['2', '3']), B(['4', '5'], ['2', '3'], ['x', '1']), B(['1', '2'], ['4', '5'])], uso: 'en el centro las dos cámaras van a escape: el vástago queda libre (se puede mover a mano).' },
    '5/3 CP': { w: 5, boxes: [B(['1', '4'], ['2', '3']), B(['1', '4'], ['1', '2'], ['x', '3'], ['x', '5']), B(['1', '2'], ['4', '5'])], uso: 'en el centro las dos cámaras a presión: el vástago sigue saliendo (fuerza = P × área del vástago).' },
  };
  const VNAME = { '2/2 NC': '2/2 normalmente cerrada', '2/2 NA': '2/2 normalmente abierta', '3/2 NC': '3/2 normalmente cerrada', '3/2 NA': '3/2 normalmente abierta', '4/2': '4/2', '5/2': '5/2', '5/3 CC': '5/3 de centro cerrado', '5/3 CE': '5/3 de centro a escape', '5/3 CP': '5/3 de centro a presión' };
  const ACTS = [['pulsador', 'Pulsador'], ['palanca', 'Palanca'], ['pedal', 'Pedal'], ['rodillo', 'Rodillo (final de carrera)'], ['solenoide', 'Electroimán (solenoide)'], ['neumatico', 'Presión (pilotaje neumático)']];
  const pilot = box => { const c = box.find(([a, b]) => a === '1' && b !== undefined && a !== 'x'); return c ? '1' + c[1] : '10'; };
  const conn = box => box.filter(([a]) => a !== 'x').map(([a, b]) => `${a}→${b}`).concat(box.filter(([a]) => a === 'x').length ? [`${box.filter(([a]) => a === 'x').map(([, b]) => b).join(', ')} bloqueada${box.filter(([a]) => a === 'x').length > 1 ? 's' : ''}`] : []).join(' · ');

  function valveSvg(key, act, biestable) {
    const V = VALVES[key], P = PORTS[V.w], p = pid(), bw = 78, bh = 58, nb = V.boxes.length, three = nb === 3;
    const side = three ? 90 : 66, W = nb * bw + 2 * side, x0 = (470 - W) / 2 + side, y0 = 90, rest = three ? 1 : nb - 1;
    let s = '';
    V.boxes.forEach((box, i) => {
      const bx = x0 + i * bw;
      s += `<rect class="cut" x="${bx}" y="${y0}" width="${bw}" height="${bh}"/>`;
      for (const [a, b] of box) {
        if (a === 'x') { const top = b in P.top, x = bx + bw * (top ? P.top[b] : P.bot[b]), y = top ? y0 : y0 + bh, d = top ? 12 : -12;
          s += `<path class="edge" d="M${x} ${y} V${y + d} M${x - 7} ${y + d} H${x + 7}"/>`; continue; }
        const ta = a in P.top, tb = b in P.top;
        const xa = bx + bw * (ta ? P.top[a] : P.bot[a]), ya = ta ? y0 + 6 : y0 + bh - 6, xb = bx + bw * (tb ? P.top[b] : P.bot[b]), yb = tb ? y0 + 6 : y0 + bh - 6;
        s += `<line class="dim" x1="${xa}" y1="${ya}" x2="${xb}" y2="${yb}" marker-end="url(#${p}-b)"/>`;
      }
    });
    // ports drawn on the rest position, with their numbers
    const rx = x0 + rest * bw;
    for (const [k, fx] of Object.entries(P.top)) s += `<line class="edge" x1="${rx + bw * fx}" y1="${y0}" x2="${rx + bw * fx}" y2="${y0 - 18}"/><text x="${rx + bw * fx + 4}" y="${y0 - 8}">${k}</text>`;
    for (const [k, fx] of Object.entries(P.bot)) s += `<line class="edge" x1="${rx + bw * fx}" y1="${y0 + bh}" x2="${rx + bw * fx}" y2="${y0 + bh + 18}"/><text x="${rx + bw * fx + 4}" y="${y0 + bh + 30}">${k}</text>`;
    const spring = (x, dir) => `<path class="edge" d="M${x} ${y0 + bh / 2} ${Array.from({ length: 6 }, (_, i) => `L${x + dir * (6 + i * 6)} ${y0 + bh / 2 + (i % 2 ? 12 : -12)}`).join(' ')} L${x + dir * 40} ${y0 + bh / 2}"/>`;
    const actuator = (x, dir, kind) => {   // x = edge of the box, dir = -1 left / +1 right
      const m = y0 + bh / 2, e = x + dir * 22, X = v => x + dir * v;
      const stub = `<path class="edge" d="M${x} ${m - 9} H${e} V${m + 9} H${x}"/>`;
      if (kind === 'pulsador') return `<path class="edge" d="M${x} ${m} H${X(22)}"/><path class="edge" d="M${X(22)} ${m - 12} A12 12 0 0 ${dir < 0 ? 0 : 1} ${X(22)} ${m + 12}"/>`;
      if (kind === 'palanca') return `<path class="edge" d="M${x} ${m} H${X(14)} L${X(30)} ${m - 22}"/><circle class="edge" cx="${X(32)}" cy="${m - 25}" r="4"/>`;
      if (kind === 'pedal') return `<path class="edge" d="M${x} ${m} H${X(14)} M${X(10)} ${m + 14} L${X(30)} ${m - 12}"/>`;
      if (kind === 'rodillo') return `<path class="edge" d="M${x} ${m} H${X(16)}"/><circle class="edge" cx="${X(24)}" cy="${m}" r="8"/><circle cx="${X(24)}" cy="${m}" r="2"/>`;
      if (kind === 'solenoide') return `${stub}<line class="edge" x1="${x + dir * 2}" y1="${m + 9}" x2="${X(20)}" y2="${m - 9}"/>`;
      return `<path class="hid" d="M${x} ${m} H${X(34)}"/><path class="edge" d="M${x + dir * 2} ${m} L${X(12)} ${m - 6} L${X(12)} ${m + 6} Z"/>`;
    };
    const L = x0, R = x0 + nb * bw;
    if (three) { s += spring(L, -1) + spring(R, 1) + actuator(L - 42, -1, act) + actuator(R + 42, 1, act); s += `<path class="edge" d="M${L - 40} ${y0 + bh / 2} H${L - 42} M${R + 40} ${y0 + bh / 2} H${R + 42}"/>`; }
    else { s += actuator(L, -1, act); s += biestable ? actuator(R, 1, act) : spring(R, 1); }
    const lp = pilot(V.boxes[0]), rp = pilot(V.boxes[nb - 1]);
    s += `<text x="${L - (three ? 70 : 42)}" y="${y0 - 8}" text-anchor="middle" class="v">${lp}</text><text x="${R + (three ? 70 : 42)}" y="${y0 - 8}" text-anchor="middle" class="v">${rp}</text>`;
    return svg(470, 214, `Símbolo de la válvula ${VNAME[key]}`, `${defs(p)}${s}<text x="235" y="206" text-anchor="middle">${esc(VNAME[key])} · reposo = ${three ? 'centro' : 'casilla de la derecha'}</text>`);
  }

  // ---------- terminal markings decoder (EN 50005, UNE-EN 60617-7)
  const LETTERS = { KM: 'contactor de potencia (contactos principales + bobina)', KA: 'relé o contactor auxiliar (relés de tiempo, intermitentes…)', K: 'contactor o relé', S: 'pulsador, interruptor de mando, final de carrera, selector',
    Q: 'aparato de maniobra de potencia: magnetotérmico, interruptor, seccionador', F: 'protección: fusible, relé térmico, descargador', M: 'motor', H: 'señalización óptica o acústica (lámpara, bocina, sirena)',
    E: 'alumbrado y calefacción', T: 'transformador', P: 'aparato de medida (amperímetro, voltímetro, contador)', C: 'condensador', R: 'resistencia, potenciómetro', Y: 'aparato accionado eléctricamente: electroválvula, freno, embrague' };
  const UNIT = { 1: 'contacto de apertura (NC), entrada', 2: 'contacto de apertura (NC), salida', 3: 'contacto de cierre (NA), entrada', 4: 'contacto de cierre (NA), salida',
    5: 'contacto temporizado o especial de apertura, entrada', 6: 'contacto temporizado o especial de apertura, salida', 7: 'contacto temporizado o especial de cierre, entrada', 8: 'contacto temporizado o especial de cierre, salida' };
  function borne(tok) {
    const t = tok.trim().toUpperCase().replace(/[–—]/g, '-');
    if (!t) return null;
    let m;
    if ((m = t.match(/^([A-Z]{1,2})(\d+)$/)) && LETTERS[m[1]] && !/^[ABX]$/.test(m[1]) && !/^[UVW]$/.test(m[1]) && !/^L$/.test(m[1])) return [t, `${LETTERS[m[1]]}, nº ${m[2]}`];
    if ((m = t.match(/^([AB])([12])$/))) return [t, `bobina${m[1] === 'B' ? ' (segundo devanado)' : ''}: A1–A2 son sus dos bornes${m[1] === 'B' ? '; B1–B2 el otro devanado' : ''}`];
    if ((m = t.match(/^X([12])$/))) return [t, 'indicador luminoso (lámpara de señalización): bornes X1–X2'];
    if ((m = t.match(/^([UVW])([12])?$/))) return [t, `borne del motor, fase ${'UVW'.indexOf(m[1]) + 1}${m[2] ? ` (extremo ${m[2]} del devanado)` : ''}; el conductor que llega es L${'UVW'.indexOf(m[1]) + 1}`];
    if ((m = t.match(/^L([123])$/))) return [t, `fase ${m[1]} (conductor marrón / negro / gris: ${['marrón', 'negro', 'gris'][m[1] - 1]}); en el aparato se marca ${'UVW'[m[1] - 1]}`];
    if (t === 'N') return [t, 'neutro (azul claro)'];
    if (t === 'PE' || t === 'FE') return [t, 'conductor de protección / tierra (amarillo-verde, línea discontinua)'];
    if (t === 'L+' || t === 'C') return [t, 'continua, positivo (borne C, conductor L+)'];
    if (t === 'L-' || t === 'D') return [t, 'continua, negativo (borne D, conductor L−)'];
    if (t === 'M') return [t, 'continua: conductor medio (o M = motor si lleva número)'];
    if ((m = t.match(/^(\d)(\d)(?:-(\d)(\d))?$/))) {
      const [, d1, u1, d2, u2] = m, ord = d1 === '9' || d1 === '0' ? `relé térmico (nº de orden ${d1})` : `nº de orden ${d1}`;
      if (d2 && d2 !== d1) return [t, 'los dos bornes de un contacto llevan la misma decena: esto son dos contactos distintos'];
      const pair = u2 ? `${u1}-${u2}` : u1;
      const fn = { '1-2': 'contacto de apertura (NC)', '3-4': 'contacto de cierre (NA)', '5-6': 'contacto temporizado / especial de apertura', '7-8': 'contacto temporizado / especial de cierre', '1-4': 'contacto conmutado (1 común, 2 NC, 4 NA)' }[pair];
      if (u2 && !fn) return [t, `${u1}-${u2} no es una pareja de bornes normalizada (1-2, 3-4, 5-6, 7-8)`];
      const extra = d1 === '9' && u1 === '5' ? ' → el contacto NC del relé térmico que abre el mando al dispararse' : d1 === '9' && u1 === '7' ? ' → el contacto NA del relé térmico (avisa del disparo)' : '';
      return [t, `contacto auxiliar: ${fn || UNIT[u1] || 'unidad 9/0: no es una función'} · ${ord}${extra}`];
    }
    if ((m = t.match(/^(\d)(?:-(\d))?$/))) {
      const a = +m[1];
      return [t, a === 0 ? 'contacto principal 5 (salida: 9-0)' : `contacto principal (de potencia), polo ${Math.ceil(a / 2)}: ${a % 2 ? 'impar = entrada (red)' : 'par = salida (carga)'}${m[2] ? '' : ''}`];
    }
    return [t, 'no lo reconozco: prueba con 13-14, 95-96, 1-2, A1, X1, U1, L1, N, PE o KM1'];
  }

  // ---------- the circuits of S44 (and the 5/3 design of S43)
  const CIRC = {
    'or-and': { t: 'OR frente a AND (S44 p. 4)', img: 'or-and', draw: ['or', 'and'],
      comp: ['Fuente de presión (círculo con punto) y escapes (triángulos)', 'Dos válvulas 3/2 NC con pulsador y retorno por muelle (en reposo 2→3 a escape, 1 bloqueada)', 'Izquierda: válvula selectora (OR), entradas 12 y 14, salida 2 · derecha: válvula de simultaneidad (AND)', 'Cilindro de simple efecto con retorno por muelle'],
      exp: ['<b>Izquierda (OR):</b> la bola tapa la entrada sin presión y deja pasar la otra hacia 2. El cilindro sale pulsando <b>uno u otro</b> pulsador (mando desde dos puntos).', '<b>Derecha (AND):</b> sólo hay salida si llega presión por 12 <b>y</b> por 14. El cilindro sale sólo con los <b>dos pulsadores a la vez</b> (mando a dos manos, de seguridad: el operario no puede tener la mano dentro).', 'Al soltar, las 3/2 ponen la línea a escape y el muelle devuelve el vástago.'] },
    'estr-se': { t: 'Regulación de velocidad, simple efecto (S44 p. 5)', img: 'estr-se', draw: ['seEntrada', 'seEscape'],
      comp: ['3/2 NC con pulsador y muelle', 'Estranguladora unidireccional: estrangulador regulable (flecha) en paralelo con un antirretorno (bola + asiento en V)', 'Cilindro de simple efecto con retorno por muelle'],
      exp: ['<b>Cómo leer el antirretorno:</b> pasa libre cuando el aire llega por el lado del vértice de la V y despega la bola; al revés la bola se aprieta contra el asiento y cierra. Por donde no pasa el antirretorno, el aire tiene que ir por el estrangulador (lento).', '<b>Izquierda:</b> la V está arriba (hacia el cilindro): el aire que entra al cilindro no puede pasar por el antirretorno → va por el estrangulador → <b>sale despacio</b>; el aire que vuelve pasa libre → <b>retorno rápido</b>. Regulación en la entrada (alimentación).', '<b>Derecha:</b> la V está abajo (hacia la válvula): la entrada pasa libre → <b>salida rápida</b>; el aire que vuelve tiene que estrangularse → <b>retorno lento</b>. Regulación en el escape.'] },
    'estr-de': { t: 'Regulación de velocidad, doble efecto (S44 p. 6)', img: 'estr-de', draw: ['deEntrada', 'deEscape'],
      comp: ['5/2 con pulsador y retorno por muelle (1 presión, 2 y 4 a las cámaras, 3 y 5 escapes)', 'Dos estranguladoras unidireccionales, una por cámara', 'Cilindro de doble efecto'],
      exp: ['<b>Izquierda:</b> los antirretornos dejan pasar libre hacia la válvula: el aire que <b>entra</b> en cada cámara se estrangula → regulación en la <b>entrada</b> en los dos sentidos.', '<b>Derecha:</b> los antirretornos dejan pasar libre hacia el cilindro: se estrangula el aire que <b>sale</b> de cada cámara → regulación en el <b>escape</b> en los dos sentidos.', 'En doble efecto se prefiere la de la derecha (escape): el émbolo queda entre aire a presión y aire que sale frenado, y el movimiento es más estable y uniforme aunque cambie la carga.'] },
    'ciclo-ls': { t: 'Ciclo con final de carrera (S44 p. 7)', img: 'ciclo-ls', draw: ['ciclo'],
      comp: ['5/2 biestable pilotada neumáticamente por los dos lados (flechas de pilotaje 14 y 12): tiene memoria', 'Izquierda: 3/2 NC con pulsador (señal de marcha) · derecha: 3/2 NC con rodillo, el final de carrera LS que pisa el vástago', 'Dos estranguladoras unidireccionales con regulación en el escape', 'Cilindro de doble efecto'],
      exp: ['Pulsas: la 3/2 del pulsador pilota la 5/2, que manda aire a la cámara trasera → el vástago <b>sale</b> (a la velocidad que fija la estranguladora del lado del vástago).', 'Al final de la carrera el vástago pisa el rodillo LS: su 3/2 pilota el otro lado de la 5/2, que cambia → el vástago <b>vuelve solo</b>. Es un ciclo semiautomático: una pulsación = ida y vuelta.', 'Como la 5/2 es biestable, se queda en la última posición aunque sueltes el pulsador. Si mantienes pulsado cuando el vástago llega a LS, hay señal por los dos lados y la válvula no cambia: hay que soltar antes.'] },
    'dosificador': { t: 'Diseña: 5/3 para un dosificador de reactivo tóxico (S43)', img: null, draw: ['dosif'],
      comp: ['Unidad de mantenimiento (filtro + regulador con manómetro + lubricador) → vía 1', '5/3 de centro cerrado, electroválvula (Y1 lado 14, Y2 lado 12), centrada por muelles', 'Dos estranguladoras unidireccionales con regulación en el escape', 'Cilindro de doble efecto que empuja el émbolo del dosificador'],
      exp: ['<b>A distancia:</b> mando por solenoides, con los pulsadores eléctricos lejos del reactivo.', '<b>Centro cerrado:</b> en reposo las cinco vías están bloqueadas: el cilindro se para donde esté (dosis parcial) y, si se va la corriente, los muelles centran la válvula y el émbolo queda bloqueado. Un centro a escape lo dejaría suelto y uno a presión lo seguiría empujando.', '<b>Conexión:</b> con 14 se conecta 1→4 y 2→3: para que salga, 4 a la cámara trasera y 2 a la del vástago.'] },
  };

  const topics = [
    { id: 'presion', title: 'Presión para levantar una carga', short: 'Presión', group: 'Neumática',
      pide: 'Calcular la presión que necesita un cilindro hidráulico para levantar una carga, en MPa, bar y atm, y comprobar que no pasa del máximo (100 bar). Si pasa, el Ø mínimo.',
      entregas: 'F, A, P en las tres unidades, la comprobación y, si no cumple, el cilindro normalizado.',
      fields: [['dcil', 'Ø del cilindro', 'objetivo S43: 1 in', 'num'], ['udcil', 'Unidad', '', 'select', [['mm', 'mm'], ['in', 'pulgadas']]], ['carga', 'Carga', 'ejemplo: horno 1700 kg', 'num'],
        ['ucarga', 'Unidad', '', 'select', [['kg', 'kg'], ['N', 'N']]], ['pmax', 'P máx (bar)', '100', 'num'], ['vas', 'Ø vástago (opcional)', '', 'num']],
      solve: ex => fromCalc('cilindro', n(ex.dcil), cilSt(ex)) },
    { id: 'espesor', title: 'Espesor del tubo y tubo de la tabla', short: 'Espesor',
      pide: 'Calcular el espesor del tubo que alimenta el cilindro para que el acero (σadm con el coeficiente de seguridad) aguante la presión, y elegir el tubo SCH de la tabla.',
      entregas: 'φe y e mínimos con la fórmula de clase, el tubo de la tabla con su comprobación de tensión y su peso por metro.',
      fields: [['ti', 'φ interior (mm)', 'ej. 25.4', 'num'], ['tsig', 'σ admisible (MPa)', 'ej. 100 / 150', 'num'], ['tp', 'Presión', 'vacía = la del tema 1', 'num'],
        ['tup', 'Unidad', '', 'select', [['MPa', 'MPa'], ['bar', 'bar']]], ['tde', 'φ exterior de un tubo dado', 'opcional', 'num']],
      solve(ex) {
        let p = ex.tp, up = ex.tup, linked = '';
        if (!(n(p) > 0)) { const c = C('cilindro').calc(n(ex.dcil), cilSt(ex)); p = String(+c.P.toFixed(4)); up = 'MPa'; linked = `Presión del tema 1: ${f(+c.P.toFixed(2))} MPa (${f(+c.bar.toFixed(1))} bar)`; }
        return fromCalc('tubo', n(ex.ti), { p, up, sig: ex.tsig, de: ex.tde }, { linked });
      } },
    { id: 'sch', title: 'Comprar un tubo SCH: medidas y peso', short: 'Tubo SCH',
      pide: '«Da el peso y las medidas si compramos 100 m de 1/2" SCH40.» Puede cambiar la medida, el SCH o los metros, o pedir qué cambia entre SCH.',
      entregas: 'φext, espesor, φint = φext − 2e, kg/m y el peso total; qué cambia al subir el SCH.',
      fields: [['snom', 'Medida nominal', '', 'select', TUBOS.PIPES.map(q => [String(q.D), TUBOS.lbl(q)])], ['ssch', 'Schedule', '', 'select', TUBOS.COLS.map(k => [k, TUBOS.sch(k)])], ['sL', 'Metros', '100', 'num']],
      solve: ex => ({ ...fromCalc('sch', n(ex.snom), { sch: ex.ssch, L: ex.sL, rho: '1000' }), more: C('sch').run(n(ex.snom), { sch: ex.ssch, L: ex.sL, rho: '1000' }).more }) },
    { id: 'valvula', title: 'Válvula de seguridad / reguladora con muelle', short: 'Válvula muelle',
      pide: 'Calcular una válvula de seguridad para que la presión no pase de un valor (p. ej. 200 bar con muelle de 10 N/mm y orificio φ2): cuánto comprimir el muelle, o qué k necesita, vueltas del tornillo de tarado y la cota X de la figura.',
      entregas: 'P·πφ²/4 = k·ΔL resuelto para lo que falte, las vueltas (ΔL / paso) y X = (L0 − A + B) − ΔL.',
      fields: [['vbusco', 'Qué buscas', '', 'select', [['dl', 'ΔL (sé P y k)'], ['k', 'k (sé P y ΔL)'], ['p', 'P (sé k y ΔL)']]], ['vphi', 'φ orificio', '2', 'num'], ['vp', 'Presión', 'vacía = la del tubo', 'num'],
        ['vup', 'Unidad', '', 'select', [['bar', 'bar'], ['MPa', 'MPa']]], ['vk', 'k (N/mm)', '', 'num'], ['vdl', 'ΔL (mm)', '', 'num'], ['vM', 'Tornillo M', '8', 'num'],
        ['vti', 'Tubo φi', 'opcional', 'num'], ['vte', 'Tubo φe', 'opcional', 'num'], ['vsig', 'σ acero', 'opcional', 'num'], ['vL0', 'Muelle libre L0', 'opcional', 'num'], ['vA', 'A', 'opcional', 'num'], ['vB', 'B', 'opcional', 'num']],
      solve: ex => fromCalc('valvula', n(ex.vphi), { busco: ex.vbusco, p: ex.vp, up: ex.vup, k: ex.vk, dl: ex.vdl, M: ex.vM, ti: ex.vti, te: ex.vte, sig: ex.vsig, L0: ex.vL0, A: ex.vA, B: ex.vB },
        { extraSk: [fig('valvula', 'Figura de clase (S43t p. 19)', 'X, A, B, k y φ como en el enunciado del profesor.'), fig('pizarra', 'Pizarra del 27/11', 'M10, abre a 100 bar (10 N/mm²), φ2, muelle comprimido 10 → k = F/x, vueltas = 10/paso.')],
          teoria: `<p>Abre cuando la fuerza del fluido sobre el orificio vence al muelle: <b>P·πφ²/4 = k·ΔL</b>. Con P en MPa y φ en mm, la fuerza sale en N. Una vuelta del tornillo avanza un paso (M6 = 1, M8 = 1.25, M10 = 1.5, M12 = 1.75).</p>
            <p>Figura de clase: longitud del muelle = <b>A + X − B</b>. Con el muelle sin comprimir X0 = L0 − A + B; al tarar, X = X0 − ΔL.</p>
            <p class="small">Ojo: en la diapositiva del ejemplo (S43t p. 19) pone X = 50 − 11.78 = 33.22; la resta bien hecha da <b>38.22</b>.</p>` }) },
    { id: 'isometria', title: 'Isometría acotada de una línea', short: 'Isometría',
      pide: 'Dibujar la isometría acotada de una línea de tubería (cotas entre ejes) y dar longitud, codos y masa vacía y llena de agua.',
      entregas: 'El dibujo con una cota por tramo, la longitud total, el nº de codos de 90° y las masas.',
      fields: [['iruta', 'Ruta (mm entre ejes)', '+X 2000, +Z 1500…', 'text'], ['inom', 'Medida nominal', '', 'select', TUBOS.PIPES.map(q => [String(q.D), TUBOS.lbl(q)])], ['isch', 'Schedule', '', 'select', TUBOS.COLS.map(k => [k, TUBOS.sch(k)])]],
      solve: ex => fromCalc('isometria', n(ex.inom), { sch: ex.isch, ruta: ex.iruta, rho: '1000' },
        { extraSk: [fig('iso-sw', 'Isometría del profesor (S45t p. 17)', 'Hecha con Routing: cotas entre ejes y sección del tubo.')] }) },
    { id: 'valvulas', title: 'Válvulas n/m: símbolo y numeración de vías', short: 'Válvulas',
      pide: 'Identificar o dibujar una válvula distribuidora («5/3»: 5 vías, 3 posiciones), numerar sus vías, decir qué conecta en cada posición y cómo se conecta al cilindro (ejercicio S44 p. 8).',
      entregas: 'El símbolo con sus casillas, flechas, bloqueos, accionamientos y números; qué vía va a cada cámara del cilindro.',
      fields: [['valv', 'Válvula', '', 'select', Object.keys(VALVES).map(k => [k, VNAME[k]])], ['act', 'Accionamiento', '', 'select', ACTS], ['sale', 'El vástago sale al accionar', '', 'select', [['14', 'el lado 14 (1→4)'], ['12', 'el lado 12 (1→2)']]]],
      solve(ex) {
        const V = VALVES[ex.valv]; if (!V) throw new Error('Elige una válvula.');
        const nb = V.boxes.length, three = nb === 3, rest = V.boxes[three ? 1 : nb - 1], act = V.boxes[0], other = V.boxes[nb - 1];
        const answer = [['Designación', `${ex.valv.split(' ')[0]}: ${V.w} vías, ${nb} posiciones`, VNAME[ex.valv]], ['En reposo', conn(rest), three ? 'casilla central, centrada por muelles' : 'la casilla junto al muelle'],
          [`Accionada por ${pilot(act)}`, conn(act), 'casilla del lado de ese accionamiento'], ...(three ? [[`Accionada por ${pilot(other)}`, conn(other), '']] : []), ['Para qué', V.uso, '']];
        if (V.w >= 4) {
          const ext = ex.sale === '14' ? '4' : '2', ret = ex.sale === '14' ? '2' : '4';
          answer.push(['Conexión al cilindro', `vía ${ext} → cámara trasera (lado del émbolo) · vía ${ret} → cámara del vástago`, `así con ${ex.sale} sale el vástago (1→${ext}) y con la otra vuelve`]);
        }
        return { answer,
          steps: [['Cuenta las casillas', `una por posición: ${nb}`], ['Cuenta las vías', `las conexiones de una casilla: ${V.w}`], ['Dibuja cada casilla', 'flechas = paso (sentido del aire) · T = vía bloqueada · las vías exteriores sólo en la casilla de reposo'],
            ['Numera (ISO 5599)', '1 presión · 2 y 4 utilización · 3 y 5 escape · 12 y 14 pilotaje (12 une 1→2, 14 une 1→4) · 10 = la señal que cierra la 1'],
            ['Accionamientos', 'a cada lado, el que pone esa casilla; el muelle devuelve a reposo (monoestable). Con pilotaje o mando a los dos lados y sin muelle, se queda donde la dejas (biestable, memoria)']],
          sketches: [['Símbolo', 'Flechas = conexión (sentido del aire) · T = vía bloqueada · números en la casilla de reposo.', valveSvg(ex.valv, ex.act, false)],
            ...(V.w < 5 || three ? [] : [['Biestable', 'Misma válvula mandada por los dos lados, sin muelle: tiene memoria.', valveSvg(ex.valv, ex.act, true)]]),
            fig('53-ejercicio', 'Ejercicio S44 p. 8 · 5/3 por dentro', 'A = centro (todo cerrado). B: 1→2 y 4→5 → si B debe sacar el vástago, 2 va a la cámara trasera y 4 a la del vástago. C: 1→4 y 2→3 → vuelve.'),
            fig('accionamientos', 'Formas de accionamiento (S43t p. 25)', 'Manual, pulsador, pedal, palanca, leva, rodillo, electroimán, presión.')],
          plano: [['Respuesta', answer.map(([k, v]) => [k, v])]],
          teoria: `${h('Designación n/m')}<p>«5/3» = <b>5 vías</b> (orificios), <b>3 posiciones</b> (casillas). Primero las vías, luego las posiciones.</p>
            ${table(['Nº (ISO 5599)', 'Letra (antigua)', 'Qué es'], [['1', 'P', 'alimentación (presión)'], ['2, 4', 'A, B', 'utilización (al cilindro)'], ['3, 5', 'R, S', 'escape'], ['12, 14', 'Z, Y', 'pilotaje: 12 conecta 1→2, 14 conecta 1→4'], ['10', '—', 'pilotaje que cierra la 1 (vuelve a reposo)']])}
            ${h('Centro de la 5/3')}${ul(['<b>Cerrado:</b> todo bloqueado → el cilindro se para y queda inmovilizado donde esté.', '<b>A escape (abierto):</b> 2 y 4 a escape, 1 cerrada → el vástago queda libre, sin fuerza.', '<b>A presión:</b> 1 a 2 y a 4 → en doble efecto sigue saliendo (más área del lado del émbolo).'])}
            ${h('Cilindros')}${ul(['<b>Simple efecto:</b> una sola entrada; vuelve por muelle. Se manda con una 3/2.', '<b>Doble efecto:</b> entrada a cada lado; fuerza en los dos sentidos. Se manda con una 4/2, 5/2 o 5/3.'])}` };
      } },
    { id: 'circuitos', title: 'Leer y comparar esquemas neumáticos', short: 'Circuitos',
      pide: '«Identify components and explain diagram. Explain the difference between left and right» (S44): reconocer cada componente y decir qué hace el circuito y en qué se diferencian los dos.',
      entregas: 'La lista de componentes con su nombre y la explicación del funcionamiento y de la diferencia.',
      fields: [['circ', 'Esquema', '', 'select', Object.entries(CIRC).map(([k, c]) => [k, c.t])]],
      solve(ex) {
        const c = CIRC[ex.circ]; if (!c) throw new Error('Elige un esquema.');
        return { answer: [['Esquema', c.t, '']], steps: [],
          // redrawn with states (neumatica.js), then the professor's slide
          sketches: [...c.draw.map(k => G.NEU.CIRC[k]()), ...(c.img ? [fig(c.img, 'La diapositiva: ' + c.t, 'Así lo dibuja el profesor.')] : [])], plano: [],
          teoria: `${h('Componentes')}${ul(c.comp)}${h('Funcionamiento y diferencia')}${ul(c.exp)}${h('Cómo leer un esquema')}${ul(['Se dibuja en reposo y de abajo arriba: fuente → mando → distribuidora → reguladoras → cilindro.', 'Fuente de presión = círculo con punto; escape = triángulo; unión de líneas = punto gordo.', 'Antirretorno: libre cuando el aire viene por el vértice de la V; estranguladora unidireccional = estrangulador ∥ antirretorno.', 'OR (selectora): una entrada u otra. AND (simultaneidad): las dos a la vez. Escape rápido: vacía la cámara junto al cilindro → retorno más rápido.'])}` };
      } },
    { id: 'componentes', title: 'Componentes, unidades y neumática frente a hidráulica', short: 'Teoría neumática',
      pide: 'Preguntas de teoría o de test: qué es cada componente, unidades de presión, ventajas e inconvenientes de neumática e hidráulica.',
      entregas: 'Respuestas cortas.', fields: [],
      solve: () => ({ answer: [['Unidades', '1 bar = 10⁵ Pa = 0.1 MPa · 1 MPa = 1 N/mm² = 10 bar · 1 atm = 1.01325 bar', ''], ['Neumática', 'aire, circuito abierto, fuerzas moderadas, ruidosa', ''], ['Hidráulica', 'aceite, circuito cerrado, grandes fuerzas, movimientos precisos', '']], steps: [], plano: [],
        sketches: [['Los símbolos', 'ISO 1219-1, como en S43t. Todo explicado con dibujos en la guía de Neumática (Guías).', G.NEU.symGrid(G.NEU.CARDS)]],
        teoria: `${h('Componentes (S43t)')}${table(['Componente', 'Para qué sirve'], [['Compresor (de émbolo)', 'comprime el aire de la atmósfera'], ['Refrigerador', 'enfría el aire comprimido y condensa el agua'], ['Depósito', 'acumula aire y estabiliza la presión'],
          ['Unidad de mantenimiento', 'filtro + regulador con manómetro + lubricador, antes de cada máquina'], ['Filtro', 'quita agua y partículas'], ['Lubricador', 'añade aceite pulverizado para los componentes'], ['Regulador', 'fija la presión de trabajo'], ['Manómetro', 'mide la presión'],
          ['Válvula de seguridad / reguladora', 'abre con muelle si la presión pasa del tarado (como la olla a presión)'], ['Cilindro de simple efecto', 'empuja con aire en un sentido; vuelve por muelle'], ['Cilindro de doble efecto', 'aire por los dos lados; fuerza en los dos sentidos'],
          ['Distribuidora n/m', 'n vías, m posiciones: dirige el aire (3/2, 4/2, 5/2, 5/3…)'], ['Antirretorno', 'deja pasar en un solo sentido'], ['Escape rápido', 'vacía la cámara directamente a la atmósfera, junto al cilindro'],
          ['Estranguladora unidireccional', 'regula el caudal (la velocidad) en un sentido; en el otro pasa libre'], ['Simultaneidad (AND)', 'salida sólo con presión en las dos entradas'], ['Selectora (OR)', 'salida con presión en cualquiera de las dos entradas']])}
          ${h('Neumática frente a hidráulica (S43t)')}${table(['', 'Neumática', 'Hidráulica'], [['Fluido', 'aire (compresible)', 'aceite (incompresible)'], ['Circuito', 'abierto: el aire no vuelve', 'cerrado: el aceite vuelve y se reutiliza'],
          ['Fugas', 'sin importancia, el aire es gratis', 'un problema (aceites especiales y caros)'], ['Ruido', 'los escapes son ruidosos', 'silenciosa'], ['Uso', 'fuerzas moderadas, movimientos rápidos poco precisos', 'grandes fuerzas, movimientos precisos y constantes'],
          ['Ejemplos', 'martillo, atornilladores, taladros, remachadoras, puertas, limpieza y pintura', 'gatos, transmisión automática, frenos, prensas, robots, grúas, trenes de aterrizaje']])}
          ${h('Ventajas e inconvenientes de la neumática')}${ul(['<b>+</b> aire abundante y gratis; no explosivo (sin chispas); velocidades altas y regulables; sin golpe de ariete; las sobrecargas no son peligrosas; poco afectada por la temperatura; limpia; cambios de sentido instantáneos.', '<b>−</b> pérdidas de presión en circuitos grandes; hay que preparar el aire; presiones bajas → fuerzas pequeñas; ruido de los escapes.'])}
          ${h('Ventajas e inconvenientes de la hidráulica')}${ul(['<b>+</b> movimientos suaves sin vibraciones; fácil invertir el sentido y regular la velocidad; control fácil de fuerzas y pares; arranques y paradas progresivos; protección fácil contra sobrecargas.', '<b>−</b> necesita una central (motor + bomba…); cierta elasticidad en la transmisión; fugas en aparatos, racores y tubos.'])}` }) },
    { id: 'esquemas', title: 'Electricidad: tipos de esquema, colores y símbolos', short: 'Esquemas',
      pide: 'Interpretar símbolos eléctricos de un plano y distinguir los esquemas (instalación, funcional, multifilar, unifilar, planta); colores de los conductores; esquemas de electrónica y tipos de esquema de conexiones.',
      entregas: 'Nombre y descripción de cada esquema, colores, el esquema funcional de un circuito de vivienda.', fields: [],
      solve: () => ({ answer: [['Colores', 'fases L1/L2/L3 marrón / negro / gris · neutro azul claro · protección (PE) amarillo-verde', ''], ['Esquemas de un edificio', 'instalación · funcional · de circuito o multifilar · unifilar · plano de planta', ''],
        ['Esquemas de conexiones (electrónica)', 'punto a punto · cable · línea interrumpida · tabulado · interconexiones', '']], steps: [], plano: [],
        sketches: [fig('funcional', 'Esquema funcional (S41t p. 12)', 'L1 arriba, N y PE abajo; cada circuito en vertical.'), fig('simb-1', 'Símbolos (1/3)', 'Corrientes, conductores, canalizaciones, cajas y lámparas.'), fig('simb-2', 'Símbolos (2/3)', ''), fig('simb-3', 'Símbolos (3/3)', ''),
          fig('simb-letras-1', 'Letras de los aparatos (UNE-EN 60617-7) 1/2', 'M motores, F protección, T transformadores, P medida, C condensadores, R resistencias, Y electroválvulas.'), fig('simb-letras-2', 'Letras de los aparatos 2/2', 'Q maniobra de potencia, S pulsadores y finales de carrera, KM contactor, KA relé auxiliar, E alumbrado, H señalización.')],
        teoria: `${h('Normas')}${ul(['Símbolos de electrificación de viviendas: normas UNE y Normas Tecnológicas de la Edificación (NTE) del Ministerio de la Vivienda, para baja tensión.', 'Contactos, aparamenta, mando y protección: <b>UNE-EN 60617-7:1997</b>.', 'Marcado de bornes de aparamenta de baja tensión: <b>EN 50005:1996</b> (UNE 21805).'])}
          ${h('Los 5 esquemas de una instalación de edificio')}${table(['Esquema', 'Qué muestra'], [['a) De instalación (emplazamiento)', 'dónde va cada elemento y por dónde va la línea: caja de registro, interruptor, lámpara, base de enchufe'], ['b) Funcional', 'cómo funciona: L1 arriba, N y PE abajo, cada circuito en vertical, sin importar dónde está'],
          ['c) De circuito o multifilar', 'todos los conductores dibujados uno a uno, con sus conexiones'], ['d) Unifilar', 'toda la línea con un solo trazo; el nº de conductores con trazos oblicuos (o un trazo y el número)'], ['e) Plano de planta', 'los símbolos sobre la planta del edificio']])}
          ${h('Circuitos del esquema funcional (a–g)')}${ul(['a) base de enchufe sin protección (L1–N)', 'b) base de enchufe con protección (además a PE)', 'c) lámpara con interruptor', 'd) dos lámparas en paralelo con un interruptor', 'e) una lámpara desde dos puntos (dos conmutadores)', 'f) una lámpara desde tres puntos (dos conmutadores + uno de cruce)', 'g) dos lámparas con interruptor doble (de grupo)'])}
          <p>El interruptor siempre corta la <b>fase</b>, nunca el neutro.</p>
          ${h('Electrónica')}${ul(['Se usan los símbolos eléctricos y se añaden los de electrónica (transistores, diodos…). AENOR (Ramos) los clasifica en 12 categorías.', 'Dos tipos de plano: <b>esquema eléctrico o de circuito</b> (cómo funciona) y <b>esquema de conexiones</b> (cómo se cablea).', 'Esquemas de conexiones: <b>punto a punto</b>, <b>cable</b>, <b>línea interrumpida</b> (de/a), <b>tabulado</b> y <b>interconexiones</b>.'])}
          ${h('Cableado en SolidWorks (S41t)')}<p>Routing (licencia Office Premium): se activa el complemento, se arrastra el primer componente al ensamblaje, se siguen las rutas con abrazaderas y «Auto Route», Pack and Go para ver lo generado y «Electrical › Harness › Wiring Summary» para el plano del mazo (como el del VW, extendido para medir cables).</p>` }) },
    { id: 'bornes', title: 'Marcado de bornes', short: 'Bornes',
      pide: 'Decir qué significa un número de borne de un esquema de mando (13-14, 21-22, 95-96, A1-A2…) o numerar los contactos de un aparato.',
      entregas: 'Función (unidad) y nº de orden (decena) de cada contacto; bornes de bobinas, motores e indicadores.',
      fields: [['borne', 'Bornes o aparatos', 'separa con espacios: 13-14 95-96 A1 KM1', 'text']],
      solve(ex) {
        const rows = String(ex.borne || '').split(/[\s,;]+/).map(borne).filter(Boolean);
        if (!rows.length) throw new Error('Escribe un borne, p. ej. 13-14.');
        return { answer: rows.map(([k, v]) => [k, v, '']), steps: [['Dos cifras', 'decena = nº de orden (1, 2, 3…; el 9 y el 0 son del relé térmico) · unidad = función'], ['Unidad', '1-2 apertura (NC) · 3-4 cierre (NA) · 1-2-4 conmutado · 5-6 temporizado de apertura · 7-8 temporizado de cierre'],
          ['Una cifra', 'contactos principales: 1-2, 3-4, 5-6 (impar entrada, par salida)'], ['Letras', 'A1-A2 bobina · X1-X2 indicador luminoso · U V W motor · L1 L2 L3 N PE conductores']],
          sketches: [fig('bornes', 'Bobina, motor, indicador y contactos principales (S41t p. 18)', ''), fig('bornes-orden', 'Nº de orden (S41t p. 20)', '13-14 y 23-24 son dos NA; 21-22 y 41-42 son NC; 33-34 otro NA.'), fig('bornes-termico', 'Relé térmico (S41t p. 21)', 'Principales 1-2, 3-4, 5-6; auxiliares con orden 9: 95-96 NC y 97-98 NA.'), fig('conductores', 'Marcado de conductores (S41t p. 22)', 'Alterna U V W N / L1 L2 L3 N · continua C D M / L+ L− M · protección.')],
          plano: [['Respuesta', rows.map(([k, v]) => [k, v])]],
          teoria: table(['Unidad', 'Función'], [['.1 – .2', 'contacto de apertura (NC)'], ['.3 – .4', 'contacto de cierre (NA)'], ['.1, .2 y .4', 'contacto conmutado'], ['.5 – .6', 'temporizado o función especial de apertura'], ['.7 – .8', 'temporizado o función especial de cierre']]) +
            '<p>Los dos bornes de un mismo contacto llevan el mismo nº de orden; dos contactos con la misma función llevan órdenes distintos. En el relé térmico, los principales se numeran como los de un contactor y los auxiliares con orden 9 (si hace falta otro igual, 0).</p>' };
      } },
    { id: 'motor', title: 'Arranque de un motor trifásico con inversión de giro', short: 'Motor',
      pide: 'Leer el esquema de potencia y de mando del arranque directo con inversión de giro (S41t p. 25): identificar cada elemento y explicar qué pasa al pulsar cada botón.',
      entregas: 'Qué es cada símbolo y cada número, y el funcionamiento: marcha, realimentación, enclavamiento, paro, disparo térmico, inversión.', fields: [],
      solve: () => ({ answer: [['Potencia', '3F1 fusibles · KM1 conecta L1-L2-L3 a U-V-W · KM2 cruza dos fases · F2 relé térmico · M motor trifásico (3~) · PE tierra', ''],
        ['Mando', 'entre L1 y N (1~ 50 Hz 220 V): F3 fusible · F2 95-96 disparo térmico · S1 11-12 paro (NC) · S2, S3 13-14 marcha (NA) · KM1, KM2 13-14 realimentación · 21-22 enclavamiento · A1-A2 bobinas', '']],
        steps: [['Pulsas S2', 'se excita la bobina KM1 → se cierran sus contactos principales → el motor gira en un sentido'], ['Sueltas S2', 'sigue girando: el 13-14 de KM1, en paralelo con S2, lo mantiene (realimentación o autoalimentación)'],
          ['Pulsas S3 girando con KM1', 'no pasa nada: el 21-22 de KM1 está abierto en la rama de KM2 (enclavamiento). Así nunca entran los dos a la vez, que sería un cortocircuito entre fases'],
          ['Para invertir', 'pulsa S1 (paro: abre el mando, cae KM1) y luego S3 → KM2 cruza dos fases (L1 y L3) → el campo gira al revés → el motor también'],
          ['Sobrecarga', 'el relé térmico F2 abre su 95-96 → caen las dos bobinas → el motor para y no vuelve a arrancar solo (se perdió la realimentación)'], ['Cortocircuito', 'saltan los fusibles: 3F1 en potencia, F3 en mando'],
          ['Números de abajo (1 2 3 4)', 'las columnas del esquema de mando: sirven para referenciar dónde está cada contacto']],
        sketches: [fig('motor', 'Arranque directo con inversión de giro (S41t p. 25)', 'Izquierda potencia, derecha mando.')], plano: [],
        teoria: `<p>KM = contactor de potencia: la bobina (A1-A2) en el mando mueve a la vez sus contactos principales (1-2, 3-4, 5-6, potencia) y los auxiliares (13-14 NA, 21-22 NC, mando). Ver <b>Bornes</b> para el resto de números.</p>` }) },
    { id: 'tuberias', title: 'Tuberías: tipos, accesorios, soportes, uniones y colores', short: 'Teoría tubos',
      pide: 'Teoría de S45–S46: tubos soldados y sin soldadura, nomenclatura, accesorios, soportes, válvulas, bridas y uniones, colores de identificación y cómo se hace la ruta en SolidWorks (S47).',
      entregas: 'Respuestas cortas o de test.', fields: [],
      solve: () => ({ answer: [['Fabricación', 'soldados (chapa) o sin soldadura (estirados o extruidos)', ''], ['Nomenclatura', 'medida nominal en pulgadas + SCH (espesor); el φ exterior es fijo para cada medida', ''], ['Colores (DIN 2403)', 'agua verde · vapor rojo · aire azul · gas amarillo · ácido naranja · álcalis lila · aceite marrón · vacío gris', '']], steps: [], plano: [],
        sketches: [fig('colores-din', 'Colores de tuberías DIN 2403 (S45t p. 14)', 'Color base por fluido y anillos para el tipo.')],
        teoria: `${h('Tipos de tubo')}${ul(['<b>Soldados:</b> chapa laminada en caliente, calentada a unos 1400 °C, que pasa por una tobera de soldadura; unos rodillos rectifican la forma circular.', '<b>Sin soldadura:</b> estirados o extruidos (sin costura).'])}
          ${h('Nomenclatura')}${ul(['Medida nominal en pulgadas (NPS). No coincide con ningún diámetro: 1/2" tiene φext 21.3 (no 12.7).', 'El φ exterior es fijo para cada medida; el <b>SCH</b> (schedule 10…160) da el espesor: más SCH → pared más gruesa hacia dentro, menos φ interior, más peso.', 'API 5L: STD (estándar), XS (extrafuerte), XXS (doble extrafuerte).', 'Equivalencia DN: 1/2" = DN15 · 3/4" = DN20 · 1" = DN25 · 1 1/4" = DN32 · 1 1/2" = DN40 · 2" = DN50 · 3" = DN80 · 4" = DN100 · 6" = DN150 · 8" = DN200.'])}
          ${h('Accesorios')}${ul(['Forjados y codos de acero sin soldadura (45°, 90°, 180°), tes, reducciones, manguitos, tapones.', 'Accesorios de fundición maleable negra y galvanizada (roscados).', 'Conectores rígidos y flexibles, válvulas, bombas, anclajes. Las bridas se ven con las uniones.'])}
          ${h('Soportes')}${table(['Soporte', 'Para qué'], [['Abrazadera de horquilla', 'tubos aislados; la varilla permite ajustar la altura'], ['Abrazaderas', 'tubos sin aislar'], ['Abarcón', 'fija el tubo a la estructura con cuatro tuercas'], ['Tensor forjado y horquilla, varillas y manguitos', 'colgar y regular'],
          ['Cáncamo forjado y pernos de anclaje', 'anclar a la estructura'], ['Soportes aislantes', 'tubos calientes o fríos'], ['Patines deslizantes, placas de teflón, rodillos', 'dejan moverse el tubo por las dilataciones'], ['Cunas', 'apoyo de tubos aislados'], ['Amortiguadores hidráulicos', 'golpes y vibraciones'], ['Soportes colgantes', 'colgar el tubo del techo']])}
          ${h('Uniones (S46t)')}${ul(['<b>Rígidas:</b> bridas de acero forjado (roscadas, de enchufe y soldadura «socket welding», de cuello para soldar…), con la junta entre caras. Las caras de junta y su acabado superficial dependen de la presión (estanqueidad).', '<b>Flexibles:</b> juntas de goma y conexiones flexibles entre tubos, para vibraciones, desalineaciones y dilataciones.'])}
          ${h('Colores')}${ul(['ANSI A13.1 (antigua ASA): <b>amarillo</b> sustancias peligrosas (letras negras) · <b>verde</b> líquidos de bajo riesgo · <b>azul</b> gases de bajo riesgo · <b>rojo</b> extinción de incendios (letras blancas).', 'DIN 2403: color base por fluido (agua verde, vapor rojo, aire azul, gas amarillo, ácidos naranja, álcalis lila, aceites marrón, alquitrán negro, vacío gris) y anillos de otro color para el tipo (agua potable, caliente…).'])}
          ${h('Routing en SolidWorks (S45–S47)')}${ul(['Licencia Office Premium y complemento Routing activado.', 'Arrastra una brida al ensamblaje (elige el tipo): de ella cuelga la ruta con sus puntos de conexión.', 'Traza la ruta como croquis 3D y <b>acótalo</b>; Auto Route coloca tubos y codos.', 'Plano isométrico con cotas entre ejes y lista de materiales; se entrega el PDF (S47).'])}` }) },
  ];
  topics.forEach((t, i) => { t.n = i + 1; });

  function solveAll(ex) {
    const out = {};
    for (const t of topics) {
      try { const r = t.solve(ex); if (r.extraSk) r.sketches = [...r.sketches, ...r.extraSk]; delete r.extraSk; out[t.id] = r; } catch (e) { out[t.id] = { error: e.message }; }
    }
    return out;
  }
  G.EXAMS = G.EXAMS || [];
  G.EXAMS.unshift({ key: 'c4', date: '2026-12-14', label: '14/12', title: 'Control 4 · lunes 14/12',
    intro: 'Electricidad, neumática y tuberías (S41–S47), en papel y con calculadora. Los temas 1 y 2 van enlazados: si dejas vacía la presión del tubo, usa la del cilindro.',
    guide: ['#/neumatica', 'Guía de neumática con dibujos'],
    practice: 'https://claude.ai/artifact/NCHDjZS2jArgTVknhM9g82',
    legend: false, planoTitle: 'Lo que escribes en el examen', defaults, topics, solveAll, valveSvg, borne, VALVES, PORTS });
})(globalThis);
