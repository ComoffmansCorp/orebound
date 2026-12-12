// Project insignia follow campaign order. Cutouts are transparent so every
// state of a project card can tint the same drawing with CSS color.
const shape = (d) => `<path fill-rule="evenodd" d="${d}"/>`;
const stroke = (d, w = 4) =>
  `<path fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>`;
const dot = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}"/>`;
const group = (transform, children) => `<g transform="${transform}">${children}</g>`;
const radial = (n, children) =>
  Array.from({ length: n }, (_, i) => group(`rotate(${(i * 360) / n} 32 32)`, children)).join('');
const star = (x, y, k) =>
  group(`translate(${x} ${y}) scale(${k})`, shape('M0-10 2-2 9 0 2 2 0 10-2 2-9 0-2-2Z'));
const mirror = (children) => children + group('translate(64) scale(-1 1)', children);
const vessel = shape('M0-23 15 13 0 6-15 13ZM0-11-3 1H3Z M-4 11 0 9 4 11 0 23Z');

const designs = [
  // First radio contact
  shape('M4 13 44 49C21 58-2 36 4 13Z') +
    shape('M19 45 13 56H8V61H45V56H39L34 48 28 49 32 56H20L25 48Z') +
    stroke('M13 24 33 21 32 42M22 33 33 21', 3.3) +
    dot(33, 21, 5) +
    stroke('M35 10A11 11 0 0 1 44 20M35 3A19 19 0 0 1 52 21M52 5Q60 12 60 22', 4),

  // Integrated circuit
  radial(4, shape('M14 4H20V14H14ZM24 4H30V14H24ZM34 4H40V14H34ZM44 4H50V14H44Z')) +
    shape('M17 11H47L53 17V47L47 53H17L11 47V17ZM18 18V46H46V18Z') +
    shape('M22 22H37L42 27V42H22ZM26 34H30V38H26Z'),

  // Quartz and a split gear
  shape(
    'M35 8H45L47 15 52 18 58 16 63 25 57 30V36L63 41 58 50 51 48 47 51 45 58H35L33 52 29 50 31 43A14 14 0 1 0 32 21L29 14 34 14Z'
  ) +
    shape(
      'M9 22 17 4 26 20 18 25ZM9 26 16 29V57L8 49ZM20 29 27 24 26 43 20 58ZM30 33 38 25 38 36 29 49ZM2 32 6 36 6 48 2 43Z'
    ),

  // Six-bladed iris
  shape('M32 2A30 30 0 1 1 32 62A30 30 0 1 1 32 2ZM32 8A24 24 0 1 0 32 56A24 24 0 1 0 32 8Z') +
    radial(6, shape('M17 17A21 21 0 0 1 33 11L39 26 33 22Z')),

  // Power grid
  shape('M29 2A30 30 0 0 0 14 56L19 49A22 22 0 0 1 25 11ZM44 5A30 30 0 0 1 30 62L37 53A22 22 0 0 0 40 12Z') +
    shape('M33 2H42L34 25H49L21 62 27 37H13Z'),

  // Engine bell and exhaust
  shape('M20 3H44V10H20ZM16 13H48V21H16ZM21 24H43L53 41H11ZM24 35H29L30 27H27ZM35 35H40L37 27H34Z') +
    mirror(shape('M12 14H8L3 34H10L12 27ZM15 45H23L22 56Z')) +
    shape('M26 45H38L32 63Z'),

  // Orbital launch
  shape(
    'M18 37Q27 11 60 4Q58 35 28 47ZM41 17A6 6 0 1 0 41 29A6 6 0 1 0 41 17ZM4 33 10 23 24 20 15 33ZM31 49 44 40 41 54 31 60ZM16 40 24 48 11 55 5 59 9 50Z'
  ) +
    star(13, 10, 0.88) +
    star(54, 48, 0.85),

  // Refined ingots
  shape(
    'M13 30 19 14H42L49 30ZM22 18 19 26H24L27 18ZM2 52 8 34H26L31 52ZM11 38 8 48H12L16 38ZM34 52 29 34H55L62 52ZM36 38 39 48H43L40 38Z'
  ) +
    star(53, 12, 1) +
    star(9, 21, 0.58),

  // Oil derrick and crude drop
  shape(
    'M15 4H26L36 54H40V60H1V54H5ZM18 15 16 26H25L23 15ZM15 31 20 37 26 31ZM13 36 11 47 17 41ZM28 36 23 41 30 47ZM20 45 11 54H30Z'
  ) +
    shape(
      'M8 11H33V16H8ZM6 26H34V31H6ZM48 12C45 22 37 28 37 37A12 12 0 1 0 61 37C61 29 52 21 48 12ZM41 36C40 41 43 45 49 45V42Q44 41 44 36Z'
    ),

  // Lithium reserve
  shape(
    'M9 9H23V15H9ZM41 9H55V15H41ZM3 18H61V52L57 56H7L3 52ZM11 25V29H7V33H11V37H15V33H19V29H15V25ZM45 29V33H56V29ZM31 22 21 39H30L27 53 43 33H34L39 22ZM8 44V49H20V44ZM44 44V49H56V44Z'
  ),

  // Servo-driven handling arm
  shape('M5 55H36V61H5ZM9 52 14 41H25L32 52ZM11 29 15 17 24 18 25 29Z') +
    shape('M26 7 47 15 43 26 24 20ZM28 12 27 15 42 21 43 18Z') +
    shape('M18 24A10 10 0 1 0 18 44A10 10 0 1 0 18 24ZM18 30A4 4 0 1 0 18 38A4 4 0 1 0 18 30Z') +
    shape('M20 3A10 10 0 1 1 20 23A10 10 0 1 1 20 3ZM20 9A4 4 0 1 0 20 17A4 4 0 1 0 20 9Z') +
    dot(49, 22, 8) +
    stroke('M49 27V34M43 47 38 41 44 34H54L60 41 55 47', 5),

  // Photonic crystal
  shape(
    'M4 27 15 14H23L16 27ZM20 27 28 14H36L44 27ZM41 14H49L60 27H48ZM5 31H16L27 55ZM20 31H44L32 61ZM48 31H59L37 55Z'
  ) +
    star(48, 6, 0.64) +
    star(8, 10, 0.77) +
    star(56, 48, 0.58),

  // Orbital shipyard with paired solar wings
  group(
    'rotate(-27 32 32)',
    mirror(
      shape('M3 19H12V30H3ZM3 34H12V45H3ZM15 19H22V30H15ZM15 34H22V45H15Z') + shape('M20 29H28V35H20Z')
    ) + shape('M26 17H38V47H26ZM30 22V31H34V22ZM29 10H35V15H29ZM29 49H35V54H29Z')
  ) +
    stroke('M6 22Q14 2 37 4M58 42Q50 62 27 60', 4.3) +
    dot(38, 4, 3.8) +
    dot(26, 60, 3.8),

  // Three escort ships in formation
  group('translate(32 25)', vessel) +
    mirror(group('translate(12 45) scale(.73)', vessel)) +
    star(9, 14, 0.62) +
    star(54, 10, 0.92),

  // Ark, habitat rings and engine trails
  mirror(
    shape(
      'M25 14Q5 16 3 35L8 31Q13 21 25 20ZM21 25 6 37V53L12 48 18 51 22 42ZM11 39 17 34V39L11 44ZM12 51 17 54 14 60Z'
    )
  ) +
    shape('M32 2 40 16V40L36 49H28L24 40V16ZM32 13 28 21 32 24 36 21ZM30 30V41H34V30ZM28 52H36L32 63Z') +
    star(50, 9, 0.79) +
    star(13, 8, 0.5),
];

export function emblem(i) {
  return `<svg class="emblem" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" viewBox="0 0 64 64" fill="currentColor">${designs[i] || designs[0]}</svg>`;
}
