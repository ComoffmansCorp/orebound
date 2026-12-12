// Inventory artwork. Every gradient is local so the icons work as standalone SVGs too.
const ink = '#081322',
  white = '#faffff';
const paint = (id) => 'url(#@' + id + ')';
const stroke = (color, width) => (color ? ` stroke="${color}" stroke-width="${width}"` : '');
const path = (d, fill, edge, width = 2) => `<path d="${d}" fill="${fill}"${stroke(edge, width)}/>`;
const line = (d, color, width = 1.5) => path(d, 'none', color, width);
const oval = (cx, cy, rx, ry, fill, edge, width = 2) =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}"${stroke(edge, width)}/>`;
const group = (transform, children) => `<g transform="${transform}">${children}</g>`;
const repeat = (count, draw) => Array.from({ length: count }, (_, i) => draw(i)).join('');
const gradient = (id, colors, direction = 'x2="0" y2="1"') =>
  `<defs><linearGradient id="@${id}" ${direction}>` +
  colors.map((c, i) => `<stop offset="${i / (colors.length - 1)}" stop-color="${c}"/>`).join('') +
  '</linearGradient></defs>';
const diagonal = 'x2="1" y2="1"',
  across = 'x2="1" y2="0"';
const metal = gradient('metal', ['#748faa', '#f4fdff', '#a8bdd9', '#465a7b', '#a0b7d1'], across);
const glint = (x, y, s = 1) =>
  group(`translate(${x} ${y}) scale(${s})`, path('M0-6 1-1 5 0 1 1 0 6-1 1-5 0-1-1Z', white));

function ore([highlight, light, mid, deep, dark]) {
  const crystal =
    path('M0-35 9-24 8-3 0 2-9-3-9-24Z', deep, ink, 2.8) +
    path('M0-35 0-22-9-24Z', highlight) +
    path('M0-35 9-24 0-22Z', mid) +
    path('M-9-24 0-22 0 2-9-3Z', paint('shard')) +
    path('M0-22 9-24 0 2Z', mid) +
    path('M-9-10 0 2-9-3Z', deep) +
    line('M-8-24 0-22 8-24M0-22V-11', light, 1.7) +
    line('M-8-24-1-33M-8-23-8-17', white);
  return (
    gradient('shard', [light, mid, deep]) +
    path('M3 32 9 22 29 18 42 23 46 37 37 44 15 46 2 39Z', dark, ink) +
    group('translate(22 38) rotate(-4)', crystal) +
    group('translate(17 40) rotate(-31) scale(.75)', crystal) +
    group('translate(29 40) rotate(29) scale(.83)', crystal) +
    path('M12 41 22 31 32 36 29 44 19 46Z', dark, ink, 1.6) +
    path('M13 41 22 32 31 36 21 40Z', light) +
    path('M13 41 21 40 19 45Z', mid) +
    path('M21 40 31 36 28 43 19 45Z', deep) +
    glint(30, 11, 0.8)
  );
}

function slabs(glass = false) {
  const face = glass
    ? ['#b2ffff', '#4de4f5', '#2ab5dd', '#a2ffff', '#58f4f9']
    : ['#a8c0da', '#ffffff', '#b9cde1', '#ecf7ff', '#d2e6f4'];
  const front = glass ? ['#8fffff', '#1297b1'] : ['#afc8e3', '#6f8da9'];
  const side = glass ? ['#148bb7', '#0b628d', '#36dde1'] : ['#57708f', '#324866', '#90a9c5'];
  const rim = glass ? '#026d9b' : '#425779';
  return (
    gradient('face', face, across) +
    gradient('front', front) +
    gradient('side', side, across) +
    repeat(glass ? 2 : 3, (n) =>
      group(
        `translate(0 ${glass ? 13 - n * 10 : 16 - n * 8})`,
        path('M2 15 27 2 46 11 46 18 21 31 2 22Z', paint('front'), ink, 2.6) +
          path('M21 24 46 11V18L21 31Z', paint('side')) +
          path('M2 15 27 2 46 11 21 25Z', paint('face'), rim, 1) +
          line('M3 15 21 24 45 11M21 24V29', glass ? '#b5ffff' : '#effbff', 1.8) +
          (glass
            ? path('M11 18 25 4 30 5 15 20ZM18 21 33 7 36 8 21 22Z', '#efffff')
            : line('M4 15 27 3', '#ffffff', 1.2))
      )
    )
  );
}

function spool() {
  const winding = 'M8 0 C8 9 38 9 38 0';
  return (
    metal +
    gradient('copper', ['#9f3715', '#f56b18', '#ffbd53', '#ff7b13', '#ba360e', '#e56416'], across) +
    path(
      'M4 13 C4-1 42-1 42 13 V16L39 19V30L42 34V36C42 49 4 49 4 36V34L7 30V19L4 16Z',
      '#3e516b',
      ink,
      2.5
    ) +
    oval(23, 33.5, 18.6, 8.6, paint('metal'), '#1e334a', 1) +
    path('M7 12H39V32C39 42 7 42 7 32Z', paint('copper'), '#4e2319', 1.8) +
    repeat(5, (i) =>
      group(
        `translate(0 ${14 + i * 4})`,
        line(winding, '#9a3314', 1.9) +
          line('M9 2Q14 9 28 8', '#ffa12f', 1.6) +
          line('M14 5.5 20 7', '#ffe4a0', 2)
      )
    ) +
    path('M4 12V15C4 27 42 27 42 15V12Z', '#657e96', ink, 1.8) +
    oval(23, 12, 19, 9.5, paint('metal'), ink, 1.8) +
    oval(23, 12, 10, 4.7, '#32455e', '#dbecff', 1.5) +
    oval(23, 13, 7.7, 3.2, ink) +
    line('M7 14Q12 21 30 20', white, 1.5) +
    line('M27 37Q39 36 44 28', '#763014', 5) +
    line('M27 37Q39 36 44 28', '#ff892b', 3.4) +
    line('M30 36Q39 34 44 27', '#ffd777', 1.5)
  );
}

function circuit() {
  const contacts = repeat(3, (i) => {
    const x = 5 + i * 5,
      y = 16 - i * 3;
    const d = `M${x} ${y}l4 2.5v3L${x} ${y + 3}ZM${x} ${43 - y}l4-2.5v3L${x} ${46 - y}Z`;
    return path(d, '#ffb522', ink, 1.8) + line(`M${x} ${y}l4 2.5M${x} ${43 - y}l4-2.5`, '#ffeba6', 1.9);
  });
  return (
    gradient('pcb', ['#b7ffd9', '#14d883', '#007660'], diagonal) +
    path('M2 21 24 6 46 21V28L24 43 2 28Z', '#095347', ink, 2.5) +
    path('M2 21 24 6 46 21 24 36Z', paint('pcb'), '#6effc4', 1.5) +
    line('M24 35V41M6 21H14M34 22H42M24 10V33', '#78ffb8', 2) +
    contacts +
    group('translate(48) scale(-1 1)', contacts) +
    path('M12 20 24 12 36 20V24L24 32 12 24Z', '#1b2838', '#053828', 1.9) +
    path('M12 20 24 12 36 20 24 28Z', '#41546b', '#bfe4c9', 1.3) +
    path('M16 20 24 15 32 20 24 25Z', '#102334') +
    path('M20 20 24 17.5 28 20 24 22.5Z', '#86f7be')
  );
}

function cog() {
  const point = (r, a) =>
    [(24 + r * Math.cos(a)).toFixed(2), (21 + r * 0.88 * Math.sin(a)).toFixed(2)].join(' ');
  const rim =
    'M' +
    repeat(8, (i) => {
      const a = (i * Math.PI) / 4;
      return (
        [point(17, a - 0.22), point(22, a - 0.16), point(22, a + 0.16), point(17, a + 0.22)].join(' ') + ' '
      );
    }) +
    'Z';
  return (
    gradient('teeth', [white, '#c6d9eb', '#8ca4bc', '#dbe9f5'], diagonal) +
    group('translate(0 5)', path(rim, '#435875', ink, 2.5)) +
    path(rim, paint('teeth'), ink, 2.2) +
    oval(24, 21, 14.5, 12.5, '#657d97', '#ddecfb', 2.2) +
    oval(24, 21, 11.5, 10, paint('teeth'), '#314358', 1.6) +
    oval(24, 21, 8, 7, '#435a79', ink) +
    oval(24, 23, 7.5, 5, ink) +
    line('M15 16Q20 9 29 13', white, 1.8)
  );
}

function beams() {
  return (
    gradient('beam', ['#506583', '#a2bad0', '#6c89a5', '#bdd2ec'], diagonal) +
    gradient('web', ['#182638', '#6c86a6']) +
    path('M2 17 26 2 46 10V16L40 20V23L46 25V31L22 46 2 38V32L8 28V25L2 23Z', '#8da6c1', ink, 2.5) +
    path('M2 17 26 2 46 10 22 25Z', paint('beam')) +
    path('M22 25 46 10V16L22 31Z', '#425673') +
    path('M16 28 40 13V23L16 38Z', paint('web')) +
    path('M16 38 40 23 46 25 22 40Z', '#7089a9') +
    path('M22 40 46 25V31L22 46Z', '#384f69') +
    line('M2 17 22 25 45 11M3 32 8 34V25M16 38 22 40 44 26', '#ddebfd', 1.8) +
    path('M2 32 8 28V34Z', '#293b51', ink, 1.2) +
    line('M3 23 8 25M16 38V28L22 31 45 17', '#24374f', 1.5)
  );
}

function cell() {
  return (
    metal +
    gradient('cell', ['#c5fc4e', '#98d232', '#3e8b28']) +
    path('M7 12 27 5 41 11V38L21 46 7 40Z', '#29364b', ink, 2.5) +
    path('M7 12 27 5 41 11 21 19Z', paint('metal'), '#162439', 1.5) +
    path('M12 10V7L17 5 22 7V10L17 12Z', '#e8f4bc', ink, 1.7) +
    path('M24 6V3L29 1 34 3V6L29 8Z', '#e8f4bc', ink, 1.7) +
    path('M7 17 21 23 41 15V34L21 42 7 36Z', paint('cell'), ink) +
    path('M8 18 20 23V41L8 36Z', '#579424') +
    line('M8 18 21 23 40 16M21 23V40', '#e2ff79', 2) +
    line('M12 23V34', '#84c534', 3) +
    path('M32 20 25 31 30 29 29 37 37 24 32 26Z', '#152723')
  );
}

function optics() {
  return (
    metal +
    gradient('lens', ['#ffd7fa', '#c176ff', '#5515be', '#2e207b', '#9c69fc'], diagonal) +
    group(
      'rotate(-38 24 24)',
      path('M3 20V28C3 52 45 52 45 28V20Z', paint('metal'), ink, 2.6) +
        line('M10 35V39M16 37V42M23 39V44M30 37V42M37 34V39', '#314560', 2.8) +
        oval(24, 21, 21, 17.5, '#8a9ebc', ink, 2.4) +
        oval(24, 21, 18.5, 15, '#1e314d', '#f2fbff', 1.3) +
        oval(24, 21, 15, 12.5, paint('lens'), '#9c6ffa', 1.7) +
        line('M13 19Q15 12 26 12', '#ffe7fc', 2.4) +
        line('M26 31Q35 29 36 24', '#e397ff', 2) +
        oval(27, 21, 6, 5, '#25136a')
    ) +
    glint(17, 18, 1.1)
  );
}

function reactor() {
  const clamp =
    path('M13 8 24 2 35 8 31 15H17Z', '#7794ae', ink, 2) +
    path('M13 8 24 2 35 8 31 10 24 6 17 10Z', '#c3d6e6') +
    line('M19 11 24 8 29 11', '#154760', 2.8);
  return (
    gradient('energy', ['#aefff7', '#08ffd1', '#03abd2', '#04487e'], diagonal) +
    path('M24 2 43 13V35L24 46 5 35V13Z', '#214865', ink, 2.6) +
    path('M24 6 40 15V33L24 42 8 33V15Z', '#062c44', '#0ceac6', 2) +
    repeat(3, (i) => group(`rotate(${i * 120} 24 24)`, clamp)) +
    path('M24 10 36 22 24 38 12 22Z', paint('energy'), '#77ffef', 1.7) +
    path('M24 10V24L12 22Z', '#b7fff8') +
    path('M24 24 36 22 24 38Z', '#00ceba') +
    path('M24 17 29 23 24 31 19 23Z', white) +
    glint(14, 21, 0.85)
  );
}

function turbine() {
  return (
    metal +
    gradient('heat', ['#fff8b6', '#ff952d', '#ff4513', '#77170c']) +
    group(
      'rotate(36 24 24)',
      path('M7 21 10 7C11 0 37 0 38 7L41 21V30H7Z', paint('metal'), ink, 2.5) +
        line('M10 10Q24 4 38 10M8 17Q24 9 40 17', '#293744', 3.5) +
        line('M9 13Q24 6 39 13', '#ff761b', 2.2) +
        oval(24, 29, 18, 16, paint('metal'), ink, 2.5) +
        oval(24, 29, 15.5, 13.5, '#202d42', '#50637c', 1.8) +
        oval(24, 29, 12.5, 11, paint('heat'), '#e54b17', 2) +
        group(
          'translate(24 29) scale(1 .88)',
          repeat(8, (i) => group(`rotate(${i * 45})`, path('M-2-4Q-4-10-2-13L2-13Q0-8 2-4Z', '#77260e')))
        ) +
        oval(24, 29, 7, 6, '#ff8718', '#aa260a', 1.5) +
        oval(24, 29, 4.6, 4, '#fff5a8')
    )
  );
}

function launch() {
  return (
    gradient('body', ['#8da0b7', '#fdfff4', '#faf7e6', '#a6b8c6', '#65768f'], across) +
    group(
      'rotate(40 24 24)',
      path('M17 37Q15 29 24 31Q33 29 31 37L24 51Z', '#ff6217', ink, 2) +
        path('M20 36H28L24 47Z', '#ffed71') +
        path('M17 26 31 26 32 38H16Z', '#4c6081', ink, 2) +
        path('M17 19Q8 23 9 39L20 31H28L39 39Q40 23 31 19Z', '#fb5b29', ink, 2.6) +
        path('M24-3C13 5 14 23 17 33H31C34 23 35 5 24-3Z', paint('body'), ink, 2.6) +
        path('M24-2Q19 2 17 9H31Q29 2 24-2Z', '#ff5a2a') +
        oval(24, 18, 5.6, 5.6, '#235b91', '#162840', 2) +
        line('M21 18Q21 15 25 15', '#76faff', 2.2) +
        path('M24 25 21 34 24 40 27 34Z', '#ff6432', '#522e37', 1.5)
    )
  );
}

function flask() {
  return (
    gradient('liquid', ['#fb91ff', '#b347ff', '#6f27d9', '#481d88']) +
    path('M15 3H33V9H30V19L43 38Q46 45 38 45H10Q2 45 5 38L18 19V9H15Z', '#7296b2', ink, 2.6) +
    path('M18 7H30V19L43 38Q46 45 38 45H10Q2 45 5 38L18 19Z', '#203856', '#dff6ff', 2) +
    path('M17 24Q22 21 31 24L41 39Q43 43 38 43H10Q5 43 7 39Z', paint('liquid')) +
    oval(24, 24, 7.5, 2.8, '#eb8bff', '#fbd9ff', 1.3) +
    oval(23, 34, 3.5, 3.5, '#f8a5ff') +
    oval(30, 30, 1.7, 1.7, '#fff0ff') +
    line('M20 13V19L10 36M17 5H31', white, 2.7) +
    line('M25 42H37', '#e795ff', 1.7) +
    glint(34, 19, 0.75)
  );
}

function lightning() {
  return (
    gradient('bolt', ['#fff884', '#ffdf37', '#ffab0c', '#ff8206']) +
    path('M19 2H39L29 17H43L13 46 17 29H5Z', '#e98509', ink, 2.8) +
    path('M19 2H39L25 20 29 17H43L15 41 22 25H7Z', paint('bolt')) +
    path('M19 2H39L34 7H21L7 25Z', '#fffdac') +
    path('M29 17H43L37 21H24Z', '#fff89a') +
    line('M19 3 8 25H22', '#ffe769', 1.6)
  );
}

const artwork = {
  iron: ore(['#e4fffe', '#95fcff', '#2bc7ff', '#1256bf', '#153065']),
  copper: ore(['#fff9c6', '#ffdc89', '#ff873b', '#cd461a', '#59283a']),
  quartz: ore(['#fff2ff', '#efbeff', '#bc73ff', '#7431d4', '#362364']),
  plate: slabs(),
  wire: spool(),
  glass: slabs(true),
  chip: circuit(),
  gear: cog(),
  steel: beams(),
  battery: cell(),
  lens: optics(),
  core: reactor(),
  engine: turbine(),
  rocket: launch(),
  science: flask(),
  power: lightning(),
};

let instance = 0;
export function icon(id) {
  const drawing = Object.hasOwn(artwork, id) ? artwork[id] : '';
  return (
    '<svg class="item-icon" xmlns="http://www.w3.org/2000/svg" width="48" height="48" ' +
    'viewBox="0 0 48 48" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    drawing.replaceAll('@', 'ore' + ++instance + '-') +
    '</svg>'
  );
}

// Stamped cargo uses the same silhouettes in the stock list and on the belt.
export const stencils = [
  [
    [6, 6],
    [20, 6],
    [20, 28],
    [42, 28],
    [42, 42],
    [6, 42],
  ],
  [
    [6, 5],
    [42, 5],
    [34, 15],
    [42, 25],
    [16, 25],
    [16, 43],
    [6, 43],
  ],
  [
    [5, 27],
    [16, 27],
    [16, 16],
    [27, 16],
    [27, 5],
    [43, 5],
    [43, 43],
    [5, 43],
  ],
];
export function partIcon({ shape, dir, color }) {
  const points = stencils[shape].map((p) => p.join(',')).join(' ');
  return `<svg class="item-icon" viewBox="0 0 48 48" aria-hidden="true"><g transform="rotate(${90 * dir} 24 24)" stroke-linejoin="round"><polygon points="${points}" fill="${color}" stroke="#0a1220" stroke-width="5"/><polygon points="${points}" fill="${color}" stroke="#ffffff85" stroke-width="1.8"/><circle cx="${stencils[shape][0][0] + 6}" cy="${stencils[shape][0][1] + 6}" r="2" fill="#19283f"/></g></svg>`;
}
