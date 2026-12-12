// Chapter paintings. The same geometry is reused at several scales to build
// the receding skyline. Coordinates are in the 960 × 275 title frame.
const g = (transform, children) => `<g transform="${transform}">${children}</g>`;
const at = (x, y, scale, children, angle = 0) =>
  g(`translate(${x} ${y}) rotate(${angle}) scale(${scale})`, children);
const p = (color, d, opacity = 1) => `<path d="${d}" fill="${color}" opacity="${opacity}"/>`;
const l = (color, width, d, opacity = 1, dash = '') =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" opacity="${opacity}" stroke-dasharray="${dash || 'none'}"/>`;
const dot = (x, y, r, color, opacity = 1) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" opacity="${opacity}"/>`;
const ring = (rx, ry, color, width, opacity = 1) =>
  `<ellipse rx="${rx}" ry="${ry}" fill="none" stroke="${color}" stroke-width="${width}" opacity="${opacity}"/>`;
const box = (x, y, w, h, color, opacity = 1) => p(color, `M${x} ${y}h${w}v${h}h-${w}Z`, opacity);
const repeat = (size, f) => Array.from({ length: size }, (_, i) => f(i)).join('');
const ref = (name) => 'url(#@' + name + ')';
const gradient = (name, colors, direction = 'x2="0" y2="1"') =>
  `<linearGradient id="@${name}" ${direction}>` +
  colors.map((c, i) => `<stop offset="${i / (colors.length - 1)}" stop-color="${c}"/>`).join('') +
  '</linearGradient>';
const halo = (name, color) =>
  `<radialGradient id="@${name}"><stop stop-color="${color}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`;
const haze = (x, y, w, h, name, alpha = 1) =>
  g(`translate(${x} ${y}) scale(${w} ${h})`, dot(0, 0, 1, ref(name), alpha));
const ink = '#070f22',
  snow = '#f9ffff',
  fire = '#ffae47',
  ice = '#7efeff';

// Keep cloud edges and light patterns stable while browsing between chapters.
function seed(n) {
  return () => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296;
}

function stars(count, height = 210) {
  const random = seed(603);
  return repeat(count, (i) => {
    const x = Math.floor(960 * random()),
      y = Math.floor(height * random());
    if (i % 21 === 0) return flare(x, y, 0.12);
    return dot(
      x,
      y,
      i % 6 === 0 ? 1 : 0.6,
      i % 5 === 0 ? '#9bccfc' : snow,
      0.3 + Math.round(random() * 7) / 10
    );
  });
}

function flare(x, y, s, color = ice) {
  return at(
    x,
    y,
    s,
    haze(0, 0, 36, 36, 'blue', 0.6) + p(color, 'M-41 0-5-2 0-26 4-2 41 0 4 2 0 26-4 2Z') + dot(0, 0, 4, snow)
  );
}

function beacon(x, y, color = fire) {
  return (
    haze(x, y, 10, 9, color === ice ? 'blue' : 'ember', 0.88) + dot(x, y, 1.9, color) + dot(x, y, 0.85, snow)
  );
}

function aerial(x, y, scale, color) {
  return at(
    x,
    y,
    scale,
    p(color, 'M-7 0-2-42 0-61 2-42 8 0Z') +
      l(color, 1.5, 'M0-48-20 0M0-48 21 0M-8-35H9M-6-40H6M-10-12H11') +
      beacon(0, -60)
  );
}

function city(x, y, w, h, color, light, offset = 0) {
  const rnd = seed(1014 + offset);
  let dx = 0,
    skyline = '';
  while (dx < w) {
    const size = 5 + Math.floor(rnd() * 14),
      top = Math.floor(h * (0.16 + 0.84 * rnd()));
    skyline += box(dx, -top, size, top + 2, color);
    if (rnd() < 0.42) skyline += box(dx + 3, -top - 6, 2, 7, color);
    if (rnd() < 0.8) skyline += l(light, 1.5, `M${dx + 1} ${-top + 4}h${size - 2}`, 0.7, '4 3');
    dx += size - 1;
  }
  return at(x, y, 1, skyline);
}

function truss(x, y, n, size, color, light) {
  return at(
    x,
    y,
    size,
    repeat(n, (i) => at(i * 18, 0, 1, l(color, 2, 'M0 10V0L9 10 18 0V10'))) +
      box(0, -2, n * 18, 4, color) +
      box(0, 10, n * 18, 3, color) +
      l(light, 1.2, `M0-2h${n * 18}`, 0.8, '14 4')
  );
}

function outcrop(x, y, s, bright, shade) {
  const blade =
    p(shade, 'M-11 0-9-56 1-77 11-56 12 0Z') +
    p(bright, 'M-9-56 1-77 11-56-1-42-9-8Z') +
    p(snow, 'M-9-56 1-77-1-42Z', 0.56) +
    p(bright, 'M-1-42 11-56 1-8Z', 0.34);
  return at(
    x,
    y,
    s,
    at(0, 0, 1, blade, 12) +
      at(-7, 1, 0.61, blade, -19) +
      at(11, 0, 0.66, blade, 33) +
      p(ink, 'M-29 0-18-11-8-17 0-8 9-14 17-11 28 0Z')
  );
}

function telescope() {
  return (
    p(ink, 'M-23 96-12 30H14L32 96ZM-36 96-26 75H35L42 96Z') +
    p('#30556a', 'M-22 87-11 35H-3L-9 68-4 78Z') +
    l('#091927', 3, 'M-46 6-16 53H20L44 14M-50 13-6 55 42 13M-18 29H28') +
    l('#83eaee', 2, 'M-19 76H-7M-18 81H-10M-22 87H-13') +
    dot(0, 34, 17, '#11273c') +
    dot(0, 34, 12, '#366580') +
    dot(0, 34, 8, ink) +
    dot(0, 34, 4, fire) +
    at(
      0,
      0,
      1,
      p('#142c40', 'M-80 0C-51 63 48 68 80 0Z') +
        p('#2a5063', 'M-78 3Q-42 39 15 37L9 48Q-47 50-78 3Z') +
        repeat(11, (i) => l(ink, 2.1, `M${i * 15 - 75} 4Q${i * 8 - 40} 38 0 50`)) +
        l('#0d2133', 4, 'M-69 17Q0 68 70 17M-46 34Q0 61 47 35') +
        p(ref('dish'), 'M-81 0C-81-24 81-24 81 0S-81 24-81 0Z') +
        ring(81, 18, '#d7ffff', 2.4) +
        ring(63, 13, '#57aeb9', 1) +
        ring(41, 8, '#daffff', 1) +
        l('#163e50', 2.1, 'M-67 4 0-69 66 5M-4-1 0-69 5 0') +
        l('#94d7dc', 1.4, 'M-70 3-3-69M2-68 69 3') +
        box(-5, -75, 10, 16, ink) +
        box(-8, -70, 16, 4, '#265572') +
        beacon(0, -76) +
        l('#18394a', 1.3, 'M-79 0Q-25 43 79 1'),
      -28
    )
  );
}

function firstLight() {
  const rings =
    ring(126, 19, '#9bfff2', 10, 0.48) +
    ring(141, 22, '#f3dbb7', 2, 0.76) +
    ring(108, 16, '#cfffff', 5, 0.62) +
    ring(134, 20, '#b3d4ff', 1.6, 0.64);
  return (
    gradient('sky', ['#091534', '#194e74', '#42b9c3', '#f4e7b5', '#7fd9df']) +
    gradient('planet', ['#f0ffd7', '#76eddf', '#48afb5', '#2a5a85', '#163564'], 'x2=".83" y2=".5"') +
    gradient('dish', ['#27445b', '#479eae', '#9ae3e8', '#eaffdf']) +
    box(0, 0, 960, 275, ref('sky')) +
    stars(157, 122) +
    haze(643, 160, 368, 150, 'mint', 0.68) +
    at(
      587,
      80,
      1,
      rings +
        dot(0, 0, 62, ref('planet')) +
        p('#caffed', 'M-62-4A62 62 0 0 1 43-45Q-47-72-62-4Z', 0.74) +
        p('#123660', 'M-58 21Q30 38 40-47A62 62 0 0 1-58 21Z', 0.42) +
        l('#e6fff6', 1, 'M-60-10Q-6 5 49-3M-47-36Q-12-20 53-27M-56-24Q0-8 58-19', 0.38) +
        l('#c7f7f2', 8, 'M-126 0C-126 25 126 25 126 0', 0.72) +
        l('#eaffec', 1.8, 'M-141 0C-141 30 141 30 141 0M-106 0C-106 21 106 21 106 0'),
      -18
    ) +
    dot(731, 23, 10, '#8bd6d2') +
    dot(735, 22, 9, '#28577d') +
    flare(489, 39, 0.32) +
    p(
      '#b5eeec',
      'M264 110 476 101 534 106 576 107 494 115ZM591 129 709 116 771 119 807 125 705 124ZM806 57 934 43 986 46 937 55Z',
      0.46
    ) +
    p(
      '#4c9fa7',
      'M0 134 408 119 461 142 496 135 533 136 558 159 600 159 646 141 678 141 696 150 716 126 759 124 787 139 875 88 962 101V275H0Z'
    ) +
    p(
      '#2b7887',
      'M0 112 432 120 448 139 458 135 489 138 496 163 527 174 568 171 587 183 614 177 623 162 666 162 686 169 698 176 728 159 797 153 879 118 920 117 927 93 961 84V275H0Z'
    ) +
    p(
      '#85dce0',
      'M461 183 705 179 666 186 595 190 651 195 587 202 707 216 600 242 434 234 608 219 552 205 612 196Z'
    ) +
    p(
      '#17516a',
      'M0 132 388 138 406 156 454 155 490 173 533 178 539 185 573 190 505 194 497 209 568 218 457 260H0Z'
    ) +
    city(409, 160, 66, 21, '#174d63', '#ffcf8c') +
    aerial(454, 157, 0.66, '#133e58') +
    p(
      '#183954',
      'M498 250 587 229 625 212 666 207 685 187 724 185 771 202 845 158 906 154 921 133 966 129V275H489Z'
    ) +
    at(692, 171, 0.32, telescope()) +
    at(903, 133, 0.4, telescope()) +
    l('#09263d', 1.6, 'M710 191Q787 230 869 150Q904 159 951 137M710 193Q802 248 869 150') +
    at(811, 143, 1, telescope()) +
    aerial(871, 202, 1.04, ink) +
    city(710, 231, 173, 29, '#0c2032', ice, 2) +
    p(
      ink,
      'M0 189 257 185 309 200 390 206 464 224 500 231 530 251 556 272 656 249 700 245 717 224 753 221 775 218 847 213 874 202 905 196 942 161 960 156V275H0Z'
    ) +
    truss(681, 238, 8, 0.95, ink, fire) +
    beacon(736, 222) +
    outcrop(492, 247, 0.7, '#3bddd8', '#0f6c93') +
    outcrop(925, 217, 0.67, '#55e5db', '#186da4') +
    l('#4c9caa', 1.5, 'M644 258 694 249 717 226 765 220M825 218 875 202M446 222 486 235', 0.65)
  );
}

function stack(x, y, s, dark, metal, light) {
  return at(
    x,
    y,
    s,
    p(dark, 'M-13 0-7-100H7L12 0Z') +
      p(metal, 'M-12 0-7-100H-1V0Z') +
      box(-9, -100, 18, 6, dark) +
      box(-9, -100, 18, 1.8, light) +
      l(dark, 1.6, 'M10 0V-97M15 0V-97M-12-85V-93H13V-84M-14-49V-56H14V-49') +
      l(dark, 1.7, 'M10-95V-6', 1, '3 3') +
      repeat(
        4,
        (i) =>
          box(-11 + i * -0.6, -86 + i * 19, 23 + i, 4, dark) + box(-11 - i * 0.6, -87 + i * 19, 9, 1.6, light)
      ) +
      beacon(7, -100)
  );
}

function smoke(x, y, s, shade, edge) {
  return at(
    x,
    y,
    s,
    p(
      edge,
      'M-6 2C-10-25 16-10 26-30Q37-44 53-37Q78-67 95-58Q124-99 198-76L202-26Q169-12 139-22Q119-4 93-14Q82-4 60-8Q49 1 32-6L7 2Z',
      0.58
    ) +
      p(
        shade,
        'M-6 0C-8-19 18-21 25-35Q35-48 54-41Q74-71 95-63Q126-102 198-78L200-33Q164-22 146-30Q125-14 102-23Q75-7 54-15Q42-5 23-10L4 0Z',
        0.9
      )
  );
}

function mill(x, y, s, shadow, lit, windows) {
  return at(
    x,
    y,
    s,
    p(shadow, 'M-49 0V-48H-39V-71L-28-84V-115L-14-131H20L31-115V-87L41-73V-37H51V0Z') +
      p(lit, 'M-38-4V-70L-26-83V-113L-13-129H-4V0Z') +
      l(shadow, 4, 'M-27-118H30M-29-102H31M-38-79H37M-42-68H41M-42-39H41M-45-21H44') +
      l(windows, 2.4, 'M-27-117H-10M-27-101H-15M-36-79H-10M-43-68H-27M-39-36H-7M-34-22H-9') +
      l(lit, 2, 'M27-113V-82L37-72V-37M23-107H37V-72') +
      l(shadow, 3, 'M-36-79V-111H-26M-42-68V-91H-36M-32-127H31M2-128V-151M8-128V-141') +
      box(-17, -62, 36, 26, shadow) +
      box(-12, -58, 26, 17, windows) +
      box(-8, -57, 16, 15, '#fff6b8') +
      repeat(3, (i) => box(-10 + i * 8, -58, 2, 18, lit)) +
      l(windows, 2.8, 'M-18-109H18M-23-90H25M11-29H38', 1, '4 4') +
      haze(-5, -52, 36, 25, windows === ice ? 'blue' : 'ember', 0.78) +
      beacon(2, -151, windows)
  );
}

function furnace() {
  const dark = '#1c1022',
    rust = '#954038',
    r = seed(815);
  return (
    gradient('sky', ['#461938', '#b5343f', '#fe7139', '#ffb04a', '#652530']) +
    gradient('sun', ['#fff5b6', '#ffd867', '#ff7934']) +
    box(0, 0, 960, 275, ref('sky')) +
    stars(76, 80) +
    haze(588, 99, 270, 238, 'ember', 1) +
    dot(588, 107, 93, ref('sun')) +
    at(588, 107, 1, ring(100, 100, '#ffb25d', 1.5, 0.57) + ring(117, 117, '#ffb25d', 1, 0.26)) +
    dot(622, 91, 62, '#be303e', 0.27) +
    p(
      '#c84331',
      'M286 89 490 76 617 84 568 90 641 92 430 101ZM420 135 454 128 593 124 669 126 606 129 695 133 578 133 487 138Z',
      0.65
    ) +
    p(
      '#7b2c39',
      'M0 148 303 112 367 122 473 101 546 137 577 131 631 151 742 117 831 128 906 91 931 95 960 82V275H0Z'
    ) +
    smoke(520, 115, 0.91, '#942e31', '#fa682e') +
    stack(520, 189, 0.74, '#6b2532', '#a7362e', fire) +
    stack(494, 197, 0.85, '#6b2532', '#a7362e', fire) +
    city(350, 183, 610, 44, '#532031', '#ffbd5b') +
    p('#502032', 'M0 184 529 175 605 183 731 168 960 162V275H0Z') +
    haze(640, 181, 316, 73, 'ember', 0.78) +
    smoke(699, 61, 1.83, '#4a1b32', '#e24732') +
    smoke(835, 84, 1.23, '#32152c', '#9c2832') +
    stack(698, 207, 1.46, dark, rust, fire) +
    stack(836, 204, 1.2, dark, rust, fire) +
    stack(872, 192, 0.87, dark, rust, fire) +
    truss(513, 153, 16, 1.08, dark, fire) +
    truss(762, 123, 12, 1, dark, fire) +
    p(dark, 'M537 160V223H547V160ZM660 161V209H672V161ZM885 134V223H894V134Z') +
    mill(569, 223, 0.68, '#301428', '#8f312b', fire) +
    mill(766, 237, 1.27, dark, rust, fire) +
    city(406, 219, 557, 36, dark, '#ffbf6a', 1) +
    box(396, 219, 600, 62, dark) +
    l('#451526', 20, 'M400 227H620L643 203H698L728 235H842L894 187H970') +
    l('#ff571a', 9, 'M400 227H620L643 203H698L728 235H842L894 187H970') +
    l('#fff893', 3, 'M400 224H620L643 200H698L728 232H842L894 184H970') +
    haze(717, 215, 308, 46, 'ember', 0.5) +
    p(
      '#110e20',
      'M0 157 342 159 433 185 523 197 550 231 629 237 694 266 747 260 843 245 894 211 960 187V275H0Z'
    ) +
    aerial(461, 203, 1.47, dark) +
    aerial(919, 230, 1.9, dark) +
    l(
      dark,
      1.9,
      'M261 27Q336 144 461 145Q576 206 699 127M268 39Q351 159 461 148Q576 219 699 130M920 148Q864 187 776 127M920 141Q868 171 776 127'
    ) +
    repeat(52, () =>
      l(
        '#ffae52',
        1.5,
        `M${420 + Math.floor(r() * 540)} ${112 + Math.floor(r() * 160)}l3-6`,
        0.35 + r() * 0.65
      )
    ) +
    beacon(856, 214)
  );
}

function island(x, y, s, shore, land, high, light) {
  return at(
    x,
    y,
    s,
    p(
      shore,
      'M-99-9-67-18-51-27-32-24-19-33 41-31 63-23 60-17 91-11 84-3 100 3 79 11 54 10 41 16-14 17-28 10-63 9-91 2Z'
    ) +
      p(
        land,
        'M-97-15-66-27-53-32-23-33 6-40 41-39 62-29 60-21 92-17 86-9 98-3 74 5 41 5 29 9-13 9-30 3-66 3-95-7Z'
      ) +
      p(high, 'M-66-26-43-38-25-38 2-59 32-37 45-36 68-22 44-23 13-34-4-23-22-20-45-24Z') +
      p(land, 'M-54-29-43-38-37-28ZM-23-30 1-59 7-31ZM25-33 43-36 54-22Z', 0.8) +
      l(light, 2.1, 'M-82-9-53-11-46-5-25-5-17 0H20L31-9 57-4 78-6', 1, '3 4') +
      l(shore, 2, 'M-78 15-35 17M3 23H38M68 16H86')
  );
}

function launch() {
  const rocket =
    p(ref('trail'), 'M-11 51-8-4H8L17 50 42 160 14 178-12 170-40 160Z') +
    p('#fff4ab', 'M-10 12H10L21 123 0 157-12 94Z') +
    p(snow, 'M-8 9H8L3 141-5 80Z') +
    p(ink, 'M-15 18-21 23-19-3-10-21V-49L0-69 11-49V-18L20-2 21 24 11 17Z') +
    p('#e05338', 'M-18 17-17-2-9-14V12ZM18 17 17-1 9-16V11Z') +
    p(ref('hull'), 'M-10 10V-43Q-9-55 0-68Q9-55 10-43V10L6 15H-7Z') +
    p('#ff5839', 'M-9-51 0-68 9-51Z') +
    box(-10, -39, 20, 6, '#223652') +
    box(-10, -14, 20, 4, '#234062') +
    box(-10, 0, 20, 7, '#f3472f') +
    box(-6, -46, 3, 44, snow, 0.52) +
    l('#f5fbff', 1.8, 'M-18 12V-2L-10-16M18 12V-2L10-16') +
    box(-11, 10, 22, 6, ink) +
    box(-9, 15, 18, 4, '#ff9348') +
    haze(0, 20, 43, 43, 'ember', 0.88) +
    flare(0, 22, 0.58, '#ffeca1');
  const rnd = seed(552);
  return (
    gradient('sky', ['#090f2f', '#2a2566', '#ac5391', '#edb574']) +
    gradient('hull', ['#fffdeb', '#fef1d4', '#94b6d0', '#5667a1'], 'x2="1" y2="0"') +
    gradient('ocean', ['#51efe7', '#137ccc', '#134a93', '#0b285b', '#090f2b']) +
    gradient('trail', ['#fff99f', '#ff924e', '#ee5061', '#ba3984']) +
    box(0, 0, 960, 275, ref('sky')) +
    stars(230, 188) +
    dot(514, 62, 34, '#f7a794') +
    dot(522, 58, 33, '#402864') +
    p('#9b64aa', 'M298 119 461 91 580 93 505 106 602 97 694 114 581 121Z', 0.36) +
    haze(788, 94, 320, 103, 'blue', 0.56) +
    l('#b0feff', 11, 'M0 462Q578 15 972 115', 0.3) +
    p(ref('ocean'), 'M0 462Q578 15 972 115V490H0Z') +
    l('#8affff', 2.8, 'M0 462Q578 15 972 115', 1) +
    l('#c3feff', 1, 'M0 438Q578-9 972 91', 0.72) +
    p(
      '#42b9e8',
      'M490 179 586 156 735 142 666 158 742 154 855 126 962 122V148L893 151 786 172 587 192Z',
      0.36
    ) +
    p('#80defd', 'M726 178 874 142 927 142 960 147 816 167 902 163 747 186ZM499 212 648 193 540 197Z', 0.4) +
    island(537, 184, 0.35, '#9bfbf1', '#1c627d', '#388193', ice) +
    island(878, 137, 0.32, '#9bfbf1', '#1c627d', '#388193', ice) +
    island(756, 158, 0.54, '#77f1f2', '#0f436c', '#287c89', ice) +
    island(864, 211, 0.84, '#31c4ca', '#132d53', '#186071', '#ffdb71') +
    city(833, 207, 70, 10, ink, fire) +
    aerial(876, 206, 0.46, ink) +
    l('#eaffff', 1.3, 'M529 179Q631 98 762 154Q827 132 870 206M761 154Q812 81 878 136', 0.67, '5 5') +
    island(575, 274, 1.64, '#3cc3cd', '#0d2044', '#0f4667', fire) +
    city(478, 250, 195, 30, ink, '#ffd57f') +
    truss(508, 243, 11, 1.13, ink, fire) +
    at(578, 251, 1, truss(0, 0, 9, 0.78, ink, ice), -90) +
    l(ink, 4, 'M584 152H612V158M579 176H625M581 208H618') +
    beacon(583, 122) +
    haze(623, 228, 168, 84, 'ember') +
    repeat(35, (i) => {
      const rx = 531 + Math.floor(rnd() * 195);
      return dot(
        rx,
        230 + Math.floor(Math.abs(626 - rx) * 0.21) + Math.floor(19 * rnd()),
        10 + Math.floor(rnd() * 24),
        i % 4 ? '#dd5c4d' : '#fca055',
        0.85
      );
    }) +
    at(685, 79, 1, rocket, 21) +
    haze(625, 243, 92, 42, 'ember') +
    repeat(14, (i) =>
      dot(
        562 + i * 8,
        238 + Math.floor(rnd() * 13),
        10 + Math.floor(rnd() * 13),
        i % 3 ? '#ffa452' : '#ffb055',
        0.96
      )
    ) +
    p('#fdd491', 'M539 269Q564 234 602 239Q634 222 658 250Q685 247 712 275Z') +
    p(ink, 'M0 207 382 194 476 215 525 250 570 264 612 275H0ZM685 275 741 256 830 245 934 220 960 224V275Z') +
    flare(829, 33, 0.29) +
    flare(576, 98, 0.24)
  );
}

function refinery() {
  const r = seed(177),
    building = '#100f2b',
    pink = '#ff6fc1';
  return (
    gradient('sky', ['#080c29', '#392465', '#b953a1', '#74377f', '#17305b']) +
    gradient('sea', ['#443484', '#203872', '#0a1e47', '#080c24']) +
    gradient('moon', ['#ecc4ff', '#c384fa', '#614eb2']) +
    box(0, 0, 960, 275, ref('sky')) +
    stars(191, 141) +
    haze(808, 75, 231, 124, 'pink', 0.57) +
    dot(809, 80, 54, ref('moon')) +
    p('#663579', 'M675 87 807 69 886 66 955 71 868 74 826 78 912 80 810 88Z', 0.48) +
    p(
      '#492560',
      'M0 110 390 88 471 96 521 135 593 115 645 135 716 90 759 118 842 100 861 106 920 65 960 58V170H0Z'
    ) +
    p('#251947', 'M0 128 390 122 484 111 533 135 653 128 729 159 845 127 907 122 966 98V173H0Z') +
    city(360, 157, 610, 32, '#211941', pink) +
    box(0, 157, 960, 120, ref('sea')) +
    repeat(141, (i) => {
      const sky = i % 3 === 0 ? pink : ice;
      return box(
        Math.floor(r() * 960),
        157 + Math.floor(r() * 114),
        Math.floor(3 + r() * 32),
        1,
        sky,
        0.1 + r() * 0.24
      );
    }) +
    [438, 560, 602, 671, 748, 837, 884]
      .map(
        (x, i) =>
          haze(x, 179, 25, 76, i % 2 ? 'pink' : 'blue', 0.27) +
          repeat(14, (j) =>
            box(
              x - Math.floor(r() * 13),
              164 + j * 4,
              5 + Math.floor(r() * 21),
              1.4,
              i % 2 ? pink : ice,
              0.8 - j * 0.052
            )
          )
      )
      .join('') +
    island(532, 177, 0.79, '#286bbe', '#121737', '#10122e', ice) +
    island(873, 171, 0.75, '#773d91', '#0d1533', '#111732', pink) +
    island(700, 173, 1.05, '#4261c3', '#101937', '#161d3f', ice) +
    smoke(669, 52, 1.2, '#241940', '#91549f') +
    smoke(722, 37, 1.4, '#1c1738', '#653d87') +
    smoke(531, 104, 0.82, '#1a1637', '#87477f') +
    stack(531, 166, 0.62, building, '#50346b', pink) +
    stack(669, 160, 1.08, building, '#573878', pink) +
    stack(722, 160, 1.23, building, '#47316b', ice) +
    stack(746, 163, 0.85, building, '#4e3472', pink) +
    truss(502, 157, 23, 0.88, building, pink) +
    truss(649, 104, 7, 0.89, building, ice) +
    mill(573, 174, 0.43, building, '#3c2b5b', ice) +
    mill(696, 173, 0.76, building, '#433069', ice) +
    mill(813, 163, 0.51, building, '#422a63', fire) +
    city(634, 174, 128, 26, building, ice) +
    city(824, 171, 89, 24, building, pink) +
    aerial(778, 163, 0.89, building) +
    aerial(900, 164, 0.94, building) +
    l('#e296ff', 1.4, 'M486 166H588M656 176H746M803 163H858', 1, '3 4') +
    p(ink, 'M0 173 334 171 415 179 504 229 636 266 712 275H0ZM772 275 864 232 960 196V275Z') +
    l(ink, 17, 'M608 154V184L492 227 417 271M619 157V190L543 235 499 279M765 161V199L912 268') +
    l('#344576', 8, 'M607 157V183L488 225 410 270M618 157V188L539 232 493 275M765 161V197L915 266') +
    l(ice, 2, 'M606 158V181L483 224 405 268M617 159V187L534 231 487 276M764 164V195L920 265', 0.75, '18 3') +
    outcrop(496, 255, 0.92, '#16dfff', '#443eb0') +
    outcrop(447, 235, 0.73, '#21c2fd', '#3e2ea1') +
    outcrop(908, 253, 1.26, '#ff80d7', '#7738ae') +
    outcrop(865, 264, 0.63, '#7f83ff', '#432388') +
    haze(495, 226, 79, 68, 'blue', 0.44) +
    haze(908, 212, 90, 81, 'pink', 0.45) +
    flare(934, 174, 0.36, '#ffbbf7') +
    flare(507, 203, 0.35) +
    flare(608, 62, 0.25, '#ffc4ff')
  );
}

function wheel(front) {
  const rail = 'M0-83C42-83 42 83 0 83';
  return front
    ? l('#121e3a', 23, rail) +
        l(ref('ring'), 18, rail) +
        l('#293152', 12, 'M4-80C39-79 39 79 4 80', 0.82) +
        l('#ffb338', 7, rail, 0.89, '16 31') +
        l('#fff2c2', 3, rail, 0.9, '8 3') +
        l('#c3f6ff', 1.8, 'M5-84C48-81 48 81 5 84') +
        l('#081e3d', 3, 'M0-73C36-73 36 73 0 73', 1, '14 7') +
        beacon(22, -61, ice) +
        beacon(21, 62, fire)
    : ring(31, 83, '#0e1d37', 22) +
        ring(31, 83, '#a85e24', 14) +
        ring(31, 83, '#ffe5ac', 5) +
        l('#203052', 8, 'M0-83V83M-19-64 0 0-19 64') +
        l('#e3ab4f', 2.3, 'M-3-83V83M-21-66-3 0-21 66') +
        l('#ebc16b', 2, 'M2-93C-52-93-52 93 2 93');
}

function colonyShip() {
  const pod =
    p(ink, 'M-47-10-37-15H25L46-5V5L25 15H-37L-47 10Z') +
    p(ref('hull'), 'M-43-9-33-13H22L45-4V3L25 12H-33L-43 8Z') +
    box(-47, -8, 17, 16, '#1b2c4f') +
    box(-35, -11, 6, 22, '#ffb74d') +
    box(-29, -3, 44, 6, '#233053') +
    l(ice, 2.4, 'M-23 0H15', 1, '5 3') +
    l('#ffe3a2', 2, 'M-26-10H21') +
    box(-47, -7, 4, 14, '#5edaff') +
    p(ref('wake'), 'M-46-6-413-16V16L-46 6Z') +
    l(ice, 1.9, 'M-46 0-221 0', 0.7) +
    haze(-49, 0, 67, 21, 'blue', 0.92) +
    dot(-48, 0, 5, snow);
  return (
    p('#344573', 'M-151-40-105-53-33-33V33L-105 52-151 40-84 0Z') +
    l('#fcbd5d', 3, 'M-147-40-107-48-32-31M-147 40-107 48-32 31') +
    at(-114, -39, 0.85, pod) +
    at(-114, 39, 0.85, pod) +
    at(-48, 0, 1, wheel(false)) +
    at(28, 0, 0.91, wheel(false)) +
    at(91, 0, 0.63, wheel(false)) +
    p('#0c1833', 'M-156-17-114-33H65L112-28 160-22 187 0 160 21 117 28 56 33H-114L-156 17Z') +
    p(ref('hull'), 'M-142-17-113-31H70L114-26 159-21 184 0 159 19 114 25 61 31H-112L-142 17Z') +
    p('#e49032', 'M-106-30H69L121-23 96-20H-86Z') +
    p('#2a4160', 'M-111 17H78L147 13 114 26H55L-111 29Z') +
    l('#ddeeff', 1.7, 'M-87-25H110M-101 23H99', 0.7, '18 6') +
    repeat(10, (i) =>
      at(
        -87 + i * 19,
        0,
        1,
        box(0, -20, 17, 39, ref('hull')) +
          box(0, -9, 17, 15, '#152347') +
          l('#ffcd75', 2.6, 'M2-6H14M2 1H14', 1, '3 2') +
          l('#546a7a', 1.2, 'M0-20V19M3 9H14')
      )
    ) +
    at(-120, 0, 1.54, pod) +
    at(-48, 0, 1, wheel(true)) +
    at(28, 0, 0.91, wheel(true)) +
    at(91, 0, 0.63, wheel(true)) +
    p('#172748', 'M126-9H169L180 0H134Z') +
    l(ice, 2.6, 'M132-6H168', 1, '4 2') +
    p('#f3c367', 'M145 4H177L158 13H125Z') +
    l('#deffff', 2.3, 'M92-26 157-22 183-1M181-2H211M166-9H193') +
    beacon(185, 0, ice) +
    haze(139, -20, 48, 13, 'blue', 0.58)
  );
}

function voyage() {
  const r = seed(764);
  return (
    gradient('sky', ['#02081e', '#122454', '#482760', '#191941', '#080b24']) +
    gradient('hull', ['#fffdeb', '#dbedf9', '#7992b0', '#253157', '#131c3d']) +
    gradient('wake', ['#007af300', '#1655da61', '#008bffbd', '#8bfbff'], 'x2="1" y2="0"') +
    gradient('ring', ['#fff5cd', '#d8eaff', '#5481ab', '#375278', '#9cb8d3']) +
    gradient('world', ['#2582dc', '#2d256c', '#090e2b']) +
    box(0, 0, 960, 275, ref('sky')) +
    haze(671, 130, 429, 173, 'pink', 0.45) +
    p(
      '#9b52da',
      'M0 235 242 184 456 169 548 118 636 102 784 32 916 0H969L829 60 710 97 569 182 391 205Z',
      0.28
    ) +
    p('#1eaaff', 'M224 220 348 197 490 170 588 137 769 94 930 38 820 91 700 136 544 176Z', 0.22) +
    stars(330, 275) +
    repeat(31, (i) =>
      l(
        i % 4 === 0 ? '#99cbff' : '#b798e8',
        0.85,
        `M${363 + Math.floor(r() * 626)} ${Math.floor(r() * 291)}l${-17 - i} ${4 + i / 4}`,
        0.24
      )
    ) +
    p(ref('world'), 'M450 312Q639 231 789 219T970 95V300Z') +
    l('#559ffd', 8, 'M450 312Q639 231 789 219T970 95', 0.5) +
    l('#a6fcff', 2.5, 'M450 312Q639 231 789 219T970 95') +
    haze(881, 64, 244, 218, 'blue', 0.85) +
    haze(881, 64, 244, 10, 'blue') +
    at(
      881,
      64,
      1,
      ring(51, 51, '#68e4ff', 1.8, 0.44) +
        ring(69, 69, '#2cbaff', 1, 0.26) +
        p(
          '#dcffff',
          'M-121 0-12-5-49-33-5-10 0-62 6-10 41-36 13-4 108 0 13 5 48 35 6 11 0 68-6 10-42 33-14 3Z',
          0.94
        ) +
        dot(0, 0, 23, '#a5eaff', 0.67) +
        dot(0, 0, 15, snow)
    ) +
    at(634, 145, 1, colonyShip(), -17) +
    flare(829, 189, 0.28) +
    flare(501, 50, 0.22) +
    flare(699, 233, 0.31)
  );
}

const chapters = [firstLight, furnace, launch, refinery, voyage];
let instance = 0;
export function panorama(act) {
  const paint = chapters[act] || firstLight;
  const defs =
    halo('blue', '#35deff') +
    halo('pink', '#ff35d9') +
    halo('ember', '#ff5e0a') +
    halo('mint', '#e8ffca') +
    gradient(
      'shadow',
      ['#050a16', '#060c1afc', '#071022e8', '#070d1d99', '#090f1d25', '#04091300'],
      'x2=".7" y2="0"'
    ) +
    gradient('bottom', ['#040a1600', '#040a1600', '#040a1600', '#040a160e', '#02071169']);
  const content = defs + paint() + box(0, 0, 960, 275, ref('shadow')) + box(0, 0, 960, 275, ref('bottom'));
  return (
    '<svg class="panorama" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 275" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
    content.replaceAll('@', 'pn' + ++instance + '-') +
    '</svg>'
  );
}
