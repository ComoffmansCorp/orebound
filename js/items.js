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

// Outpost resources. Shape distinguishes crystals, rough rock and metal
// deposits even on the small inventory buttons.
function rock([shine, edge, top, face, side], seams) {
  return (
    gradient('stone', [top, face, side], diagonal) +
    path('M2 32 6 18 17 7 28 4 41 13 46 28 39 40 22 45 8 41Z', side, ink, 2.6) +
    path('M6 18 17 7 28 4 41 13 28 19 14 25Z', paint('stone')) +
    path('M6 18 14 25 8 41 2 32Z', face) +
    path('M14 25 28 19 34 31 22 45 8 41Z', paint('stone')) +
    path('M28 19 41 13 46 28 34 31Z', face) +
    path('M6 18 17 7 23 11 14 25Z', top) +
    path('M17 7 28 4 41 13 23 11Z', edge) +
    line('M7 18 17 8 28 5M14 25 28 19 40 13M34 31 44 28', edge, 1.7) +
    line('M18 7 26 5M15 25 21 22', shine, 1.8) +
    seams
  );
}

function salt() {
  const cube =
    path('M-12-6 0-13 12-6V6L0 13-12 6Z', '#126553', ink, 2.4) +
    path('M-12-6 0-13 12-6 0 1Z', '#abffb2') +
    path('M-12-6 0 1V13L-12 6Z', paint('salt')) +
    path('M0 1 12-6 0 13Z', '#22ba7b') +
    line('M-11-6 0 1 11-6M0 1V11', '#dcffcf', 1.6);
  return (
    gradient('salt', ['#7df597', '#0fb573']) +
    group('translate(30 17) rotate(12) scale(1.15)', cube) +
    group('translate(14 26) rotate(-13)', cube) +
    group('translate(31 34) scale(.87)', cube) +
    glint(35, 10)
  );
}

function titanium() {
  const blade =
    path('M-6 0-6-25 1-33 7-30 6-2Z', '#6683a4', ink, 2.5) +
    path('M-6 0-6-25 2-23 2-1Z', paint('crystal')) +
    path('M-6-25 1-33 7-30 2-23Z', white) +
    line('M2-4V-23L7-30', '#deedff', 1.6);
  return (
    gradient('crystal', ['#f5fbff', '#adc7e9', '#547196']) +
    group('translate(23 38) rotate(-25) scale(.85)', blade) +
    group('translate(24 37) rotate(5)', blade) +
    group('translate(29 40) rotate(28) scale(.8)', blade) +
    path('M4 35 13 28 22 35 28 30 43 34 39 42 17 45 6 42Z', '#546a89', ink) +
    path('M4 35 13 28 22 35 11 39ZM22 35 28 30 43 34 33 37Z', '#e5f1ff') +
    path('M11 39 22 35 17 45Z', '#95aac9') +
    glint(29, 13)
  );
}

function drop() {
  return (
    gradient('water', ['#b2f6ff', '#39b4ff', '#0b63e6', '#1742a9', '#13a6ff'], diagonal) +
    path('M24 2C21 10 7 18 7 29A17 17 0 0 0 41 29C41 18 28 11 24 2Z', paint('water'), ink, 2.6) +
    path('M24 8Q18 20 24 27T38 28Q37 22 24 8Z', '#6ce5ff') +
    line('M13 29Q13 24 19 18', white, 3) +
    line('M17 40Q28 46 36 35', '#72e7ff', 2.4) +
    oval(14, 34, 1.7, 1.7, '#c2faff')
  );
}

function barrel() {
  return (
    gradient('oil', ['#32294c', '#786a9b', '#514673', '#262337', '#4b4269'], across) +
    path('M7 10C7-1 41-1 41 10V38C41 48 7 48 7 38Z', paint('oil'), ink, 2.8) +
    oval(24, 10, 17, 7.5, '#817aa1', ink, 2) +
    oval(24, 10, 13, 5, '#392f54', '#beb7db', 1.4) +
    oval(29, 8, 4, 1.8, ink, '#aa9dcc', 1.3) +
    repeat(2, (i) =>
      group(
        `translate(0 ${i * 15})`,
        line('M7 17Q21 27 41 17', ink, 5) + line('M7 17Q21 27 41 17', '#aaa0c8', 2.6)
      )
    ) +
    path('M23 18Q20 23 17 28C12 39 34 39 29 28Z', '#ffbc3e', '#2a2134', 2) +
    line('M20 31 21 28', '#fff2a1', 1.8)
  );
}

function coke() {
  const lump =
    path('M-11-3-7-10 3-12 11-2 8 8-3 10-12 6Z', '#252b3b', ink, 2.4) +
    path('M-11-3-7-10 3-12 11-2 0 0Z', '#8997a8') +
    path('M-11-3 0 0-3 10-12 6Z', '#525f73') +
    oval(-3, -6, 3, 2, '#303a4d') +
    oval(4, -4, 2, 1.3, '#454e5f') +
    line('M-6 1-4 3-5 5M3 4 6 2', '#ff7035', 2);
  return (
    path('M8 20 34 14 43 33 16 41Z', '#ffb73b', ink) +
    group('translate(23 16) rotate(-8) scale(1.13)', lump) +
    group('translate(14 32) rotate(7)', lump) +
    group('translate(34 34) rotate(-9)', lump)
  );
}

function powder() {
  return (
    gradient('powder', [white, '#dfedff', '#7b91b6'], diagonal) +
    path('M2 32 7 26 15 16 20 9 28 8 33 16 39 21 46 32 43 38 29 42 13 41 3 37Z', paint('powder'), ink, 2.5) +
    path('M5 32 15 20 20 12 26 10 21 21 12 26Z', white) +
    path('M26 10 30 23 38 27 43 35 33 32 26 25 22 31 16 34 21 23Z', '#9db1cb') +
    path('M5 32 15 34 24 31 19 39 9 38Z', '#e3f0ff') +
    oval(32, 36, 2.2, 1.8, '#eefbff') +
    oval(15, 29, 1.8, 1.5, '#acc0da') +
    glint(33, 13, 0.8)
  );
}

function tubing() {
  const tube =
    path('M-5-6 14-18C22-21 29-10 23-5L5 7Z', paint('tube'), ink, 2.3) +
    line('M0-6 18-17', white, 2) +
    oval(0, 0, 8.5, 8.8, '#c7e9ff', ink, 2) +
    oval(0, 0, 5.6, 6, '#547295', '#f8fdff', 1.3) +
    oval(-1, 1, 4.2, 4.8, '#183048');
  return (
    gradient('tube', ['#83a0be', white, '#8dc1e1', '#435777'], diagonal) +
    group(
      'translate(2 2) scale(.91)',
      group('translate(10 31)', tube) + group('translate(25 36)', tube) + group('translate(19 20)', tube)
    )
  );
}

function pellets() {
  const bead =
    path('M-8-4Q-7-10 0-10T8-4V5Q7 10 0 10T-8 5Z', paint('bead'), ink, 2.3) +
    oval(0, -4, 8, 5, '#ff838a', '#872444', 1.4) +
    line('M-5-5Q-3-8 2-7', '#ffe3cc', 2.4);
  return (
    gradient('bead', ['#b93452', '#ff6974', '#981c43'], across) +
    group('translate(14 18) rotate(-32)', bead) +
    group('translate(30 12) rotate(14)', bead) +
    group('translate(36 29) rotate(48)', bead) +
    group('translate(12 32) rotate(-48)', bead) +
    group('translate(24 34) rotate(-15)', bead)
  );
}

function elastomer() {
  return (
    gradient('tread', ['#bccbe2', '#6a7c91', '#1e2534', '#788ca3'], diagonal) +
    group(
      'rotate(-27 24 24)',
      path('M4 20V28C4 51 44 51 44 28V20Z', paint('tread'), ink, 2.4) +
        line('M8 28 12 40M16 34 20 44M25 35 29 43M34 32 37 39M40 26 43 32', ink, 3) +
        oval(24, 20, 20, 16, paint('tread'), ink, 2.5) +
        oval(24, 20, 16.5, 13, '#313b50', '#8394a7', 1.5) +
        oval(24, 20, 11.5, 9.5, ink, '#101624', 2) +
        oval(24, 22.5, 10, 6, '#627188') +
        oval(24, 24, 9, 5, ink) +
        line('M9 15Q17 5 30 8', '#bdcee2', 2)
    )
  );
}

function jerrycan() {
  return (
    gradient('fuel', ['#ffdf6e', '#ffb125', '#da6412'], diagonal) +
    path('M5 17 12 7 24 3H40L43 9V40L35 45H8L5 42Z', paint('fuel'), ink, 2.8) +
    path('M35 17 42 12V39L35 44Z', '#b75411') +
    path('M20 12 25 7H38V11L35 12Z', ink) +
    path('M6 4H17V11H6Z', '#79859b', ink, 2) +
    line('M6 18H35L41 14M8 42H32', '#ffe792', 2) +
    line('M10 23 30 38M10 38 30 23', '#bd5214', 3) +
    path('M20 20Q16 26 14 30C10 41 31 41 26 30Z', '#ec4821', '#7f3011', 1.6) +
    path('M20 29Q14 36 21 36Q25 36 20 29Z', '#ffde5c')
  );
}

function reagent() {
  return (
    gradient('acid', ['#eaff82', '#a8f52a', '#28ad20'], diagonal) +
    path('M15 3H33V9H30V16A16 16 0 1 1 18 16V9H15Z', '#b5deeb', ink, 2.6) +
    path('M21 7H27V17A14 14 0 1 1 21 17Z', '#2e4e67') +
    path('M11 25Q17 21 24 25T37 25A14 14 0 1 1 11 25Z', paint('acid')) +
    line('M11 25Q17 21 24 25T37 25', '#f2ffc3', 2) +
    oval(18, 30, 2.6, 2.6, white) +
    oval(28, 36, 3.8, 3.8, '#d7ff70') +
    oval(29, 20, 1.9, 1.9, '#b1fd43') +
    line('M17 5H31M19 11V17L14 21', white, 2.3)
  );
}

function fluid() {
  return (
    metal +
    gradient('liquid', ['#0fa791', '#5dffd8', '#00a397', '#136b7d'], across) +
    group(
      'rotate(19 24 24)',
      path('M12 9 15 4Q24 1 33 4L36 9V39Q24 50 12 39Z', paint('metal'), ink, 2.6) +
        path('M12 12Q24 17 36 12V36Q24 42 12 36Z', paint('liquid'), ink, 2) +
        oval(24, 8, 11, 4, '#7189a3', '#354359', 1.3) +
        oval(24, 7, 6, 2.6, ink, '#c9e8ff', 1.2) +
        line('M15 16V32', white, 2.4) +
        line('M22 22H30M26 18V26M22 32H30', '#073844', 2.8)
    )
  );
}

function accumulator() {
  const pole = path('M-6-4Q0-8 6-4V3Q0 7-6 3Z', paint('metal'), ink, 2) + oval(0, -3, 4, 2, '#748e9a');
  return (
    metal +
    gradient('pack', ['#a0ff88', '#21cc71', '#078557'], diagonal) +
    path('M3 13 14 6 45 11V36L34 44 3 39Z', paint('pack'), ink, 2.5) +
    path('M34 17 45 11V36L34 44Z', '#087d55') +
    path('M3 13 14 6 45 11V17L34 24 3 19Z', '#334d5b', ink, 2) +
    path('M3 13 14 6 45 11 34 18Z', '#90b2c2') +
    group('translate(15 9)', pole) +
    group('translate(33 11)', pole) +
    line('M6 22 31 26M6 36 31 40', '#85ffb8', 1.9) +
    line('M8 29 15 30M11.5 26V33M23 31 30 32', ink, 2.6) +
    line('M37 24 42 21M37 30 42 27M37 36 42 33', '#2edb7e', 1.7)
  );
}

function board() {
  return (
    gradient('pcb', ['#5cee90', '#019463', '#02505b'], diagonal) +
    path('M3 13 35 4 45 11V35L13 45 3 37Z', '#0b4d43', ink, 2.4) +
    path('M3 13 35 4 45 11V31L13 41 3 34Z', paint('pcb'), '#78dd8d', 1.2) +
    line(
      'M8 16 17 13 23 19V26L13 29M10 23 16 21V17M27 33V17L35 14M33 31V24L39 22M8 35 20 31',
      '#8affb5',
      1.9
    ) +
    path('M12 31 23 28V34L12 37ZM28 8 38 5 42 9 32 13Z', '#18333e', ink, 1.6) +
    repeat(5, (i) =>
      group(`translate(${14 + i * 6} ${36 - i * 1.9})`, path('M0 0 4-1V5L0 6Z', '#ffc34b', '#644820', 0.8))
    ) +
    oval(10, 16, 2.8, 2.8, '#ffdd61', '#6b5420', 1.4) +
    oval(36, 15, 2.8, 2.8, '#ffdd61', '#6b5420', 1.4) +
    oval(15, 23, 2.5, 2.5, '#ffdd61', '#6b5420', 1.4)
  );
}

function sponge() {
  return (
    gradient('sponge', ['#deecfe', '#93aacc', '#455f85'], diagonal) +
    path('M4 13 24 3 34 8 37 7 44 12V32L39 35 38 39 24 45 4 35V27L6 25 4 23Z', paint('sponge'), ink, 2.4) +
    path('M4 13 24 3 34 8 37 7 44 12 24 23Z', '#e7f2ff') +
    path('M24 23 44 12V32L39 35 38 39 24 45Z', '#667d9e') +
    line('M5 13 24 23 43 12M24 23V43', white, 1.8) +
    [
      [16, 13, 4, 2.4],
      [25, 9, 3, 1.6],
      [27, 16, 3, 2],
      [11, 22, 3, 3],
      [18, 30, 3.8, 4],
      [12, 35, 2, 2],
      [31, 32, 3, 4],
      [37, 22, 3, 3],
      [39, 29, 1.6, 2],
    ]
      .map(([x, y, w, h]) => oval(x, y, w, h, '#354962', '#c8dff8', 1.2))
      .join('')
  );
}

function alloy() {
  const rail =
    path('M0 0 25-12 40-7V1L15 14 0 9Z', paint('rail'), ink, 2.3) +
    path('M0 0 25-12 40-7 15 6Z', paint('rail')) +
    path('M0 0 15 6V14L0 9Z', '#6390bf') +
    path('M15 6 40-7V1L15 14Z', '#31569a') +
    line('M1 0 15 6 39-6M15 7V13', white, 1.7);
  return (
    gradient('rail', ['#6296e8', '#e7faff', '#96c7ff', '#4688eb'], across) +
    group('translate(4 30)', rail) +
    group('translate(4 15)', rail) +
    path('M12 11 19 8 34 13V36L27 40V17Z', '#2073da', ink, 1.6) +
    path('M12 11 19 8 34 13 27 17Z', '#89d5ff') +
    line('M27 17 33 14M29 21 32 19', '#d5edff', 2)
  );
}

function motor() {
  return (
    metal +
    gradient('motor', ['#ffe196', '#ffaa33', '#c34d14'], diagonal) +
    path('M5 14 25 5 41 13 44 27 24 38 5 29Z', paint('motor'), ink, 2.5) +
    path('M5 14 23 23 24 38 5 29Z', '#a64918') +
    path('M5 14 25 5 41 13 23 23Z', '#ffba4f') +
    path('M10 12 17 9 34 17 27 20Z', '#36465b') +
    line('M9 19 19 24M9 24 19 29', '#ffb43c', 2.4) +
    group(
      'rotate(-27 33 26)',
      oval(33, 26, 12, 11, paint('metal'), ink, 2.3) +
        oval(33, 26, 8, 7, '#47556b', ink, 1.3) +
        path('M28 26Q33 21 38 26V43Q33 47 28 43Z', paint('metal'), ink, 2) +
        oval(33, 42, 5, 3, '#9bacca', ink, 1.6)
    )
  );
}

function iridium() {
  return (
    gradient('bar', ['#ff78d0', '#ffd8f5', '#ff8adc', '#e83eb7'], diagonal) +
    gradient('side', ['#7f2169', '#d04b93', '#721355'], across) +
    path('M2 32 7 17 29 6 42 13 46 28 20 42Z', paint('side'), ink, 2.8) +
    path('M2 32 7 17 21 25 20 42Z', '#ec61a7') +
    path('M7 17 29 6 42 13 21 25Z', paint('bar')) +
    path('M29 21 34 18 39 32 32 36Z', '#fc79c7') +
    line('M8 17 21 25 41 14M21 25 20 40', '#ffd5f4', 2) +
    line('M9 18 29 7 40 13', '#fff1ff', 1.7) +
    glint(32, 9)
  );
}

function wafer() {
  return (
    gradient('wafer', ['#95fcff', '#5889f3', '#b171ff', '#ff8ecd', '#fff493', '#57d8ff'], diagonal) +
    group(
      'rotate(-28 24 24)',
      path('M4 21C4-3 44-3 44 21V27Q44 40 33 43H15Q4 40 4 27Z', '#433668', ink, 2.4) +
        oval(24, 22, 20, 17.5, paint('wafer'), ink, 2) +
        line('M6 16H42M5 23H43M8 30H40M13 8V36M20 6V38M27 6V38M34 8V36', '#573783', 1.5) +
        line('M12 16H32M20 8V32M27 24V37M28 30H40', '#fff3ff', 1.5) +
        line('M6 17Q12 2 31 6', '#c8ffff', 1.6)
    ) +
    glint(33, 11, 1.2)
  );
}

function prism() {
  return (
    gradient('prism', ['#e4faff', '#98ecff', '#5898ff', '#7a51cc'], diagonal) +
    path('M4 35 17 8 30 4 42 32 31 41Z', paint('prism'), ink, 2.5) +
    path('M4 35 17 8 31 41Z', paint('prism')) +
    path('M17 8 30 4 42 32 31 41Z', '#3266ce') +
    line('M5 34 17 9 31 40M17 9 30 5', white, 2.3) +
    line('M2 23H22', white, 3) +
    line('M23 23 45 13', '#ff697c', 3.3) +
    line('M23 23 46 20', '#ffdf53', 3.3) +
    line('M23 23 46 27', '#4bffc6', 3.3) +
    line('M23 23 45 34', '#67bfff', 3.3) +
    glint(22, 23, 1.2)
  );
}

function carbon() {
  return (
    gradient('weave', ['#aabdd4', '#50657e', '#243449'], diagonal) +
    path('M2 17 27 4 46 13V31L21 44 2 35Z', '#253449', ink, 2.6) +
    repeat(3, (i) =>
      group(`translate(0 ${i * 5})`, line('M3 22 21 31 45 18', i === 1 ? '#77daeb' : '#8297ac', 2))
    ) +
    path('M2 17 27 4 46 13 21 26Z', '#202734', '#aebfd2', 1.8) +
    group(
      'matrix(6 -3 6 3 3 17)',
      repeat(12, (i) =>
        group(
          `translate(${i % 4} ${Math.floor(i / 4)})`,
          path('M0 0H1V1H0Z', paint('weave')) +
            line(((i % 4) + Math.floor(i / 4)) % 2 ? 'M0 .48H1' : 'M.48 0V1', '#172636', 0.23)
        )
      )
    )
  );
}

function truss() {
  return (
    gradient('gold', ['#fff5b4', '#ffcb42', '#bf6221'], diagonal) +
    line('M5 13 24 3 43 13V35L24 45 5 35ZM24 3V25L5 35M24 25 43 35', ink, 6) +
    line('M5 13 24 3 43 13V35L24 45 5 35ZM24 3V25L5 35M24 25 43 35', '#ad6326', 3.6) +
    line('M5 34 24 23 43 34M5 13 24 45 43 13', '#815120', 2.5) +
    line('M5 35V13L24 3 43 13V35L24 45 5 35M5 13 24 23 43 13M24 23V44', paint('gold'), 4.2) +
    line('M6 12 24 3 42 12M6 13 24 22 42 13', '#fff2ab', 1.7) +
    [
      [5, 13],
      [24, 23],
      [43, 13],
      [24, 44],
    ]
      .map(([x, y]) => oval(x, y, 2.7, 2.7, '#ffb326', '#442912', 1.4))
      .join('')
  );
}

function quantum() {
  const orbit = oval(24, 24, 22, 9, 'none', ink, 5.5) + oval(24, 24, 22, 9, 'none', '#a688ff', 2.8);
  return (
    gradient('spin', ['#fff5ff', '#e3adff', '#983dff', '#3b269a'], diagonal) +
    group('rotate(-52 24 24)', orbit) +
    group('rotate(52 24 24)', orbit) +
    oval(24, 24, 10.5, 10.5, paint('spin'), ink, 2.1) +
    oval(24, 24, 6.3, 6.3, '#ecceff', '#f7a8ff', 1.8) +
    glint(24, 24, 1.3) +
    line('M4 19C-1 35 49 36 44 19', ink, 5.4) +
    line('M4 19C-1 35 49 36 44 19', '#72efff', 2.7) +
    oval(40, 28, 4, 4, '#e7fdff', '#5ebfee', 2) +
    oval(15, 9, 3.8, 3.8, '#ffefe9', '#db89ff', 1.8)
  );
}

function ionDrive() {
  return (
    metal +
    gradient('jet', ['#e8ffff', '#7dfeff', '#00b9ff', '#4643ec']) +
    group(
      'rotate(41 24 24)',
      path('M7 25 11 40 14 35 24 51 34 35 37 40 41 25Z', paint('jet'), ink, 2.5) +
        path('M15 27 24 45 33 27Z', white) +
        path('M6 23 14 4 24 0 34 4 42 23 37 29H11Z', paint('metal'), ink, 2.7) +
        path('M10 15 13 8 24 4 35 8 38 15Z', '#314467', ink, 1.7) +
        line('M14 12 24 9 34 12', '#50e7ff', 2.5) +
        oval(24, 23, 17, 8, '#122b4b', ink, 2.3) +
        oval(24, 23, 13, 5.5, '#1685ff', '#4deaff', 2.5) +
        oval(24, 23, 7.5, 3.4, white)
    )
  );
}

function dome() {
  return (
    metal +
    gradient('canopy', ['#e9ffff', '#78deff', '#459ad9', '#143765'], diagonal) +
    path('M3 29Q3 22 24 21T45 29V36C45 47 3 47 3 36Z', paint('metal'), ink, 2.8) +
    oval(24, 29, 21, 9, '#516987', ink, 1.9) +
    path('M6 28C6-4 42-4 42 28C42 37 6 37 6 28Z', paint('canopy'), ink, 2.4) +
    path('M9 29 13 22 18 27 24 18 28 26 34 21 40 29Q26 38 9 29Z', '#3c9c7d') +
    line('M7 22Q25 30 41 22M24 5Q15 11 16 32M24 5Q33 11 32 32', '#e2f5ff', 2.2) +
    line('M9 19Q13 7 24 5Q35 6 39 18', white, 2.2) +
    path('M18 45V36Q24 31 30 36V45Z', '#243b56', ink, 2) +
    line('M22 37H26M8 36 13 38M35 38 40 36', '#76faff', 2) +
    glint(17, 12, 0.85)
  );
}

function ai() {
  return (
    metal +
    gradient('iris', ['#faf3ff', '#ce72ff', '#742fff', '#24144f'], diagonal) +
    path('M2 14 12 4H36L46 14V34L36 44H12L2 34Z', paint('metal'), ink, 2.6) +
    path('M5 16 14 8H34L43 16V32L34 40H14L5 32Z', '#3e315d', ink, 1.7) +
    line('M9 16 16 11H32L39 16M9 32 16 37H32L39 32', '#c59bff', 1.8) +
    path('M4 24Q24 2 44 24Q24 46 4 24Z', '#140e34', ink, 1.7) +
    oval(24, 24, 11, 11, paint('iris'), '#ddc1ff', 1.8) +
    oval(24, 24, 6, 6, '#291549', '#ee8cff', 1.7) +
    oval(22, 21, 3.5, 3.5, white)
  );
}

function ark() {
  const wing =
    path('M19 11 14 14 13 21 8 25 8 20 2 26 3 40 8 36 15 38 21 30Z', paint('hull'), ink, 2.3) +
    path('M4 28 13 23 16 28 5 35Z', '#eca327') +
    path('M7 33 13 30 12 44 7 40Z', '#39ccff', ink, 1.6) +
    line('M9 35 9 40', '#d5ffff', 1.7) +
    line('M5 29 14 23 15 18', '#fff5c3', 1.7);
  return (
    gradient('hull', ['#fffcef', '#c4d5e0', '#556583']) +
    gradient('gold', ['#ca6e10', '#ffdf7b', '#fff7ce', '#ffbd41', '#904c22'], across) +
    oval(24, 22, 20, 15, 'none', ink, 5) +
    oval(24, 22, 20, 15, 'none', '#ffda64', 2.7) +
    wing +
    group('translate(48) scale(-1 1)', wing) +
    path('M18 31H30L24 47Z', '#58dfff', ink, 2) +
    path('M16 14 24 1.5 32 14V31L28 37H20L16 31Z', paint('gold'), ink, 2.3) +
    path('M18 15 24 3 30 15 24 22Z', '#fffbea') +
    path('M20 14 24 9 28 14 24 18Z', '#337698', '#273249', 1.4) +
    path('M19 25 24 20 29 25 27 33H21Z', '#344365', ink, 1.6) +
    line('M24 23V31M22 39H26', '#83f4ff', 2.3)
  );
}

const artwork = {
  iron: ore(['#e4fffe', '#95fcff', '#2bc7ff', '#1256bf', '#153065']),
  copper: ore(['#fff9c6', '#ffdc89', '#ff873b', '#cd461a', '#59283a']),
  quartz: ore(['#fff2ff', '#efbeff', '#bc73ff', '#7431d4', '#362364']),
  coal: rock(
    ['#d0e3fa', '#9bacc0', '#5d748b', '#364257', '#1d2634'],
    line('M7 28 14 25 19 33 13 40M19 33 28 31', '#121a27', 2.6) +
      line('M31 17 40 24M20 33 25 31', '#708398', 1.8)
  ),
  bauxite: rock(
    ['#ffe5bd', '#ffa579', '#ef7042', '#ba3929', '#79242c'],
    line('M6 23 13 31 30 23 42 18M10 38 14 40 32 30 44 26', '#ffb47c', 2.2) +
      line('M14 33 30 25 42 20', '#882226', 1.7)
  ),
  sulfur: ore(['#fffed2', '#fff993', '#ffda36', '#d0800d', '#693f26']),
  lithium: salt(),
  titanium: titanium(),
  iridium: rock(
    ['#fff0fc', '#ffb8ed', '#ed58b7', '#982881', '#432057'],
    path('M7 29 14 23 19 27 17 34 10 37ZM28 16 35 12 41 15 38 22 32 24Z', '#ff88d8', '#671e61', 1.5) +
      path('M8 28 14 24 18 27 12 30ZM29 16 35 13 40 15 34 18Z', '#ffd4ef') +
      glint(31, 15, 1.15) +
      glint(19, 34, 0.78)
  ),
  water: drop(),
  oil: barrel(),
  coke: coke(),
  alumina: powder(),
  aluminum: tubing(),
  plastic: pellets(),
  rubber: elastomer(),
  fuel: jerrycan(),
  acid: reagent(),
  electrolyte: fluid(),
  cell: accumulator(),
  pcb: board(),
  sponge: sponge(),
  alloy: alloy(),
  servo: motor(),
  ingot: iridium(),
  wafer: wafer(),
  optics: prism(),
  composite: carbon(),
  frame: truss(),
  quantum: quantum(),
  thruster: ionDrive(),
  habitat: dome(),
  computer: ai(),
  ark: ark(),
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
