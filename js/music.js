// OREBOUND • Orbital drift. Each row is a bass note and a four-voice pad.
// Two bars per chord at 80 BPM. The melody has its own, longer cycle.
const chords = {
  e: [40, 55, 59, 62, 66], // Em9
  c: [36, 55, 59, 62, 64], // Cmaj9
  g: [43, 55, 59, 62, 69], // Gadd9
  d: [38, 54, 57, 62, 64], // Dadd9
  a: [45, 55, 59, 60, 64], // Am9
  b: [35, 54, 57, 62, 66], // Bm7
  s: [38, 55, 57, 62, 64], // Dsus4
  h: [43, 55, 59, 62, 64], // G6
};
const route = 'ecgdechs' + 'agcdeabc' + 'hcgedcas' + 'echbagcd';
const figures = [
  // [eighth note, chord voice]. Phrases leave room for their echo.
  [
    [0, 2],
    [3, 3],
    [6, 4],
    [12, 3],
  ],
  [
    [2, 3],
    [5, 4],
    [6, 3],
    [9, 1],
  ],
  [
    [0, 3],
    [4, 2],
    [7, 1],
    [9, 2],
    [14, 3],
  ],
  [
    [5, 2],
    [8, 3],
    [13, 4],
  ],
  [
    [0, 4],
    [4, 3],
    [10, 1],
    [11, 2],
    [14, 3],
  ],
  [
    [1, 1],
    [4, 3],
    [8, 2],
  ],
  [],
];
const eighth = 0.375;
const hz = (n) => 440 * 2 ** ((n - 69) / 12);
const clamp = (x) => Math.min(1, Math.max(0, x || 0));

function bus(ctx, output, level = 1) {
  const node = ctx.createGain();
  node.gain.value = level;
  node.connect(output);
  return node;
}

function filter(ctx, output, type, frequency, q = 0.65) {
  const node = ctx.createBiquadFilter();
  node.type = type;
  node.frequency.value = frequency;
  node.Q.value = q;
  node.connect(output);
  return node;
}

function noise(ctx, seconds, impulse = false) {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(impulse ? 2 : 1, length, ctx.sampleRate);
  for (let channel = 0; channel < buffer.numberOfChannels; ++channel) {
    const data = buffer.getChannelData(channel);
    let tail = 0;
    for (let i = 0; i < length; ++i) {
      const sample = Math.random() * 2 - 1;
      // Gradually remove treble and energy from the diffuse stereo tail.
      tail = tail * 0.77 + sample * 0.23;
      data[i] = impulse ? tail * (1 - i / length) ** 4 : sample;
    }
  }
  return buffer;
}

// A dotted eighth echo feeding a dark stereo reverb. Only melodic voices
// enter this return, so kick and machinery keep their transients.
function space(ctx, output, impulse, flight) {
  const input = bus(ctx, output);
  const room = ctx.createConvolver();
  room.buffer = impulse;
  room.connect(bus(ctx, output, 0.39));
  input.connect(room);
  const echo = ctx.createDelay(1);
  echo.delayTime.value = eighth * 1.5;
  const repeat = filter(ctx, echo, 'lowpass', 2200);
  input.connect(repeat);
  const feedback = bus(ctx, repeat, 0.29);
  echo.connect(feedback);
  if (flight) flight.feedback = feedback;
  echo.connect(bus(ctx, output, 0.25));
  echo.connect(bus(ctx, room, 0.45));
  return input;
}

export class Score {
  constructor() {
    this.prefs = { music: false, sound: true, visible: true, night: 0, busy: 0 };
  }

  start() {
    if (!this.ctx) {
      const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!Audio) return;
      try {
        const ctx = (this.ctx = new Audio({ latencyHint: 'playback' }));
        const wave = (partials) =>
          ctx.createPeriodicWave(new Float32Array(partials.length), new Float32Array(partials));
        this.waves = {
          pad: wave([0, 1, 0.28, 0.21, 0.08, 0.07, 0.03, 0.025, 0.02]),
          bell: wave([0, 1, 0.44, 0.06, 0.22, 0, 0.03, 0.04]),
          bass: wave([0, 1, 0.23, 0.09]),
          brass: wave([0, 1, 0.56, 0.25, 0.24, 0.14, 0.08, 0.08, 0.04, 0.03, 0.02]),
        };
        this.air = noise(ctx, 3.2);
        this.impulse = noise(ctx, 2.8, true);
        this.music = bus(ctx, ctx.destination, 0);
        this.effects = bus(ctx, ctx.destination, 0);
        this.orbit = bus(ctx, this.music, 0);
        this.sky = bus(ctx, this.effects, 0);
        this.pad = filter(ctx, space(ctx, this.orbit, this.impulse), 'lowpass', 2300);
        this.ambience();
        this.step = 0;
        this.next = ctx.currentTime + 0.07;
      } catch {
        this.ctx?.close().catch(() => {});
        this.ctx = null;
        return;
      }
    }
    this.mix(this.prefs);
  }

  // Called by the game clock. Schedule against the audio clock instead of
  // frame times, with enough headroom to absorb short rendering stalls.
  mix(options) {
    this.prefs = { ...this.prefs, ...options };
    const ctx = this.ctx;
    if (!ctx) return;
    const { music, sound, visible } = this.prefs;
    const busy = clamp(this.prefs.busy),
      night = clamp(this.prefs.night);
    const now = ctx.currentTime;
    if (!visible || !(music || sound)) {
      if (ctx.state === 'running') ctx.suspend().catch(() => {});
      return;
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    if (this.flight && now >= this.flight.until) this.endLaunch();
    const set = (param, value, fade = 0.2) => param.setTargetAtTime(value, now, fade);
    set(this.music.gain, music ? 0.87 : 0, 0.055);
    set(this.effects.gain, sound ? 0.86 : 0, 0.055);
    set(this.orbit.gain, this.flight ? 0 : 1, this.flight ? 0.3 : 0.7);
    set(this.sky.gain, this.flight ? 0 : 1);
    set(this.pad.frequency, 2700 - night * 1450 + busy * 200, 1);
    set(this.motors.gain, 0.001 + 0.009 * busy, 0.65);
    set(this.breeze.frequency, 520 - 230 * night, 1.5);
    if (!music || this.flight) return;
    if (this.next < now) this.next = now + 0.04;
    while (this.next < now + 1.15) {
      this.play(this.step++, this.next, night, busy);
      this.next += eighth;
    }
  }

  // The wind and distant machinery move independently of the musical meter.
  ambience() {
    const ctx = this.ctx;
    const wind = ctx.createBufferSource();
    wind.buffer = this.air;
    wind.loop = true;
    this.breeze = filter(ctx, bus(ctx, this.sky, 0.046), 'bandpass', 520, 0.93);
    wind.connect(this.breeze);
    wind.start();
    const drift = ctx.createOscillator();
    drift.frequency.value = 0.039;
    drift.connect(bus(ctx, this.breeze.frequency, 130));
    drift.start();
    this.motors = bus(ctx, this.sky, 0);
    for (const note of [65.4, 97.8, 131.6]) {
      const motor = ctx.createOscillator();
      motor.setPeriodicWave(this.waves.bass);
      motor.frequency.value = note;
      motor.connect(bus(ctx, this.motors, 0.55));
      motor.start();
    }
    wind.connect(filter(ctx, bus(ctx, this.motors, 5), 'bandpass', 165, 0.8));
  }

  // Voices have finite lifetimes. Finishing a cutscene can also cancel its
  // queued voices, including those scheduled beyond the current audio time.
  voice(output, at, timbre, frequency, peak, attack, hold, decay, pan = 0, target = 0) {
    const ctx = this.ctx,
      end = at + attack + hold + decay;
    const env = bus(ctx, output, 0);
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(peak, at + attack);
    env.gain.setValueAtTime(peak, at + attack + hold);
    env.gain.exponentialRampToValueAtTime(0.00001, end);
    let outputNode = env;
    if (pan && ctx.createStereoPanner) {
      outputNode = ctx.createStereoPanner();
      outputNode.pan.value = pan;
      outputNode.connect(env);
    }
    let src;
    if (timbre === 'noise') {
      src = ctx.createBufferSource();
      src.buffer = this.air;
      src.loop = true;
      outputNode = filter(ctx, outputNode, 'bandpass', frequency, 0.85);
      outputNode.frequency.setValueAtTime(frequency, at);
      if (target) outputNode.frequency.exponentialRampToValueAtTime(target, end);
    } else {
      src = ctx.createOscillator();
      if (this.waves[timbre]) src.setPeriodicWave(this.waves[timbre]);
      src.frequency.setValueAtTime(frequency, at);
      if (target) src.frequency.exponentialRampToValueAtTime(target, at + attack + hold + decay * 0.43);
    }
    src.connect(outputNode);
    src.start(at);
    src.stop(end);
    this.flight?.sources.push(src);
  }

  play(step, at, night, busy) {
    const section = Math.floor(step / 16),
      beat = step % 16;
    const chord = chords[route[section % route.length]];
    const pulse = section % 8 >= 2 && section % 8 < 7;
    if (beat === 0) {
      chord.slice(1).forEach((note, i) => {
        const stereo = [-0.52, 0.46, 0.12, -0.25][i];
        this.voice(this.pad, at + i * 0.065, 'pad', hz(note), 0.021, 1.6, 3.48, 4.8, stereo);
        this.voice(this.pad, at, 'sine', hz(note + 0.065), 0.009, 1.85, 3.24, 4.6, -stereo);
      });
    }
    if (beat === 0 || beat === 8 || (pulse && (beat === 6 || beat === 13))) {
      const note = chord[0] + (beat === 6 ? 7 : beat === 13 ? 12 : 0);
      const main = beat % 8 === 0;
      this.voice(
        this.orbit,
        at,
        'bass',
        hz(note),
        main ? 0.033 : 0.017,
        0.11,
        main ? 1.3 : 0.12,
        main ? 2.7 : 1.2
      );
    }
    const phrase = figures[(section + Math.floor(section / 8) * 2) % figures.length];
    for (const [pos, index] of phrase) {
      if (pos !== beat) continue;
      const note = chord[index] + 12;
      this.voice(
        this.pad,
        at,
        'bell',
        hz(note),
        0.028 - 0.006 * night,
        0.025,
        0.04,
        2.8,
        0.36 * Math.sin(step)
      );
      if (index === 4 && section % 3 === 1)
        this.voice(this.pad, at + 0.07, 'sine', hz(note + 12), 0.006, 0.09, 0, 2, -0.4);
    }
    if (!pulse) return;
    const dynamics = (0.56 + 0.44 * busy) * (1 - 0.5 * night);
    if ([0, 6, 8].includes(beat))
      this.voice(this.orbit, at, 'sine', 99, 0.058 * dynamics, 0.006, 0, 0.45, 0, 43);
    if (beat === 4 || beat === 12)
      this.voice(this.orbit, at, 'noise', 1700, 0.033 * dynamics, 0.011, 0, 0.43, 0.14);
    if (beat % 2 && section % 8 > 3)
      this.voice(this.orbit, at + 0.015, 'noise', 7100, 0.009 * dynamics, 0.005, 0, 0.2, -0.25);
  }

  launch() {
    if (!this.ctx) this.start();
    if (!this.ctx) return;
    this.endLaunch();
    const ctx = this.ctx,
      start = ctx.currentTime + 0.045;
    const music = bus(ctx, this.music),
      fx = bus(ctx, this.effects);
    this.flight = { music, fx, until: start + 12, sources: [] };
    this.mix(this.prefs);
    const hall = space(ctx, music, this.impulse, this.flight);
    const swell = (at, chord, attack, hold, decay, level) =>
      chord.forEach((note, i) => {
        const t = start + at + i * 0.025,
          pan = i % 2 ? 0.4 : -0.4;
        this.voice(hall, t, 'brass', hz(note), level, attack, hold, decay, pan);
        this.voice(hall, t, 'pad', hz(note - 0.08), level * 0.58, attack, hold, decay, -pan);
      });
    swell(0, [40, 47, 55, 59, 66], 2.6, 0, 1.8, 0.029);
    swell(2.93, [36, 43, 48, 55, 64, 71], 0.28, 1.12, 4.2, 0.039);
    swell(5.2, [38, 45, 54, 57, 62, 69], 1.15, 0.55, 3.8, 0.03);
    swell(7.85, [31, 43, 50, 59, 64, 69], 0.72, 0.6, 3.1, 0.035);
    // Ignition whine, broad exhaust, low-frequency impact and Doppler fall.
    this.voice(fx, start, 'noise', 125, 0.13, 2.9, 0, 0.9, 0, 1350);
    this.voice(fx, start, 'bass', 36, 0.053, 2.87, 0, 0.6, 0, 92);
    this.voice(fx, start + 2.94, 'bass', 120, 0.115, 0.01, 0, 1.55, 0, 32);
    this.voice(fx, start + 2.95, 'noise', 340, 0.56, 0.12, 3.65, 3.5, 0, 104);
    this.voice(fx, start + 3, 'bass', 57, 0.079, 0.3, 2.9, 3.7, 0, 32);
    for (const side of [-1, 1])
      this.voice(fx, start + 3 + side * 0.03, 'noise', 1250, 0.12, 0.13, 1.4, 5.2, side * 0.65, 510);
    const stars = [71, 74, 79, 81, 83, 86, 88, 91];
    stars.forEach((note, i) =>
      this.voice(
        hall,
        start + 7.93 + i * 0.17,
        'bell',
        hz(note),
        0.028 - 0.002 * i,
        0.02,
        0,
        2.35,
        Math.sin(i) * 0.55
      )
    );
  }

  endLaunch() {
    const flight = this.flight;
    if (!flight) return;
    const now = this.ctx.currentTime;
    flight.music.gain.setTargetAtTime(0, now, 0.025);
    flight.fx.gain.setTargetAtTime(0, now, 0.025);
    flight.feedback.disconnect();
    for (const source of flight.sources) source.stop(now + 0.14);
    this.flight = null;
    this.step -= this.step % 16;
    this.next = now + 0.14;
    this.mix(this.prefs);
  }
}
