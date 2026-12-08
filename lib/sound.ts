"use client";

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let dry: GainNode | null = null;
let reverb: GainNode | null = null;
let musicBus: GainNode | null = null;
let muted = false;
const listeners = new Set<(muted: boolean) => void>();

const MUTE_KEY = "mosif-muted";
const MASTER_LEVEL = 0.9;
const MUSIC_LEVEL = 0.55;

function impulse(audio: AudioContext, seconds: number) {
  const length = Math.floor(audio.sampleRate * seconds);
  const buffer = audio.createBuffer(2, length, audio.sampleRate);
  for (let channel = 0; channel < 2; channel += 1) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 2.6);
  }
  return buffer;
}

function ensure() {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
    muted = window.localStorage.getItem(MUTE_KEY) === "1";

    master = ctx.createGain();
    master.gain.value = muted ? 0 : MASTER_LEVEL;
    const soften = ctx.createBiquadFilter();
    soften.type = "lowpass";
    soften.frequency.value = 9500;
    const glue = ctx.createDynamicsCompressor();
    glue.threshold.value = -16;
    glue.ratio.value = 3;
    master.connect(soften);
    soften.connect(glue);
    glue.connect(ctx.destination);

    dry = ctx.createGain();
    dry.connect(master);
    const room = ctx.createConvolver();
    room.buffer = impulse(ctx, 2.8);
    reverb = ctx.createGain();
    reverb.gain.value = 0.3;
    reverb.connect(room);
    room.connect(master);

    musicBus = ctx.createGain();
    musicBus.gain.value = 0;
    musicBus.connect(dry);
    const hall = ctx.createGain();
    hall.gain.value = 1.4;
    musicBus.connect(hall);
    hall.connect(reverb);

    void loadSamples();
  }
  return ctx;
}

/** Browsers only allow sound after a click or key press. */
export function unlockAudio() {
  const audio = ensure();
  if (audio && audio.state === "suspended") void audio.resume();
}

export function installAudioUnlock() {
  const unlock = () => unlockAudio();
  window.addEventListener("pointerdown", unlock);
  window.addEventListener("keydown", unlock);
  return () => {
    window.removeEventListener("pointerdown", unlock);
    window.removeEventListener("keydown", unlock);
  };
}

export function isMuted() {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(MUTE_KEY) === "1";
}

export function setMuted(next: boolean) {
  muted = next;
  window.localStorage.setItem(MUTE_KEY, next ? "1" : "0");
  const audio = ensure();
  if (audio && master) master.gain.setTargetAtTime(next ? 0 : MASTER_LEVEL, audio.currentTime, 0.05);
  listeners.forEach((listener) => listener(next));
}

export function onMuteChange(listener: (muted: boolean) => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

type Voice = { gain?: number; out?: AudioNode; wet?: number };

function connect(node: AudioNode, { out, wet = 0.35 }: Voice) {
  if (out) {
    node.connect(out);
    return;
  }
  if (dry) node.connect(dry);
  if (reverb && ctx && wet > 0) {
    const send = ctx.createGain();
    send.gain.value = wet;
    node.connect(send);
    send.connect(reverb);
  }
}

/* ---------- Orchestra samples (FluidR3 GM, in public/audio/orch) ---------- */

type Inst =
  | "violin"
  | "flute"
  | "string_ensemble_1"
  | "french_horn"
  | "pizzicato_strings"
  | "contrabass"
  | "timpani"
  | "glockenspiel"
  | "orchestral_harp"
  | "trumpet"
  | "taiko_drum";

/** Octave range downloaded for each instrument; one sample every 3 semitones (C, Eb, Gb, A). */
const RANGES: Record<Inst, [number, number]> = {
  violin: [3, 6],
  flute: [4, 6],
  string_ensemble_1: [2, 5],
  french_horn: [2, 4],
  pizzicato_strings: [2, 5],
  contrabass: [1, 3],
  timpani: [1, 3],
  glockenspiel: [5, 7],
  orchestral_harp: [3, 6],
  trumpet: [4, 5],
  taiko_drum: [2, 3],
};
const SAMPLE_NOTES: Array<[string, number]> = [
  ["C", 0],
  ["Eb", 3],
  ["Gb", 6],
  ["A", 9],
];

type Sample = { midi: number; buffer: AudioBuffer };
const banks = new Map<Inst, Sample[]>();
let loading: Promise<void> | null = null;
let samplesReady = false;

/** Evens out loudness between samples so arrangement gains mean the same thing for every instrument. */
function normalize(buffer: AudioBuffer) {
  const span = Math.min(buffer.length, Math.floor(buffer.sampleRate * 0.6));
  let sum = 0;
  for (let c = 0; c < buffer.numberOfChannels; c += 1) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < span; i += 1) sum += data[i]! * data[i]!;
  }
  const rms = Math.sqrt(sum / Math.max(1, span * buffer.numberOfChannels));
  if (rms < 1e-5) return;
  const scale = Math.min(10, 0.12 / rms);
  for (let c = 0; c < buffer.numberOfChannels; c += 1) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < data.length; i += 1) data[i]! *= scale;
  }
}

function loadSamples() {
  if (loading) return loading;
  const audio = ctx;
  if (!audio) return Promise.resolve();
  const jobs: Promise<void>[] = [];
  (Object.keys(RANGES) as Inst[]).forEach((inst) => {
    const [low, high] = RANGES[inst];
    const bank: Sample[] = [];
    banks.set(inst, bank);
    for (let octave = low; octave <= high; octave += 1) {
      for (const [name, offset] of SAMPLE_NOTES) {
        const midi = 12 * (octave + 1) + offset;
        jobs.push(
          fetch(`/audio/orch/${inst}/${name}${octave}.mp3`)
            .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error(res.statusText))))
            .then((data) => audio.decodeAudioData(data))
            .then((buffer) => {
              normalize(buffer);
              bank.push({ midi, buffer });
            })
            .catch(() => undefined),
        );
      }
    }
  });
  loading = Promise.all(jobs).then(() => {
    samplesReady = [...banks.values()].every((bank) => bank.length > 0);
  });
  return loading;
}

type Play = Voice & { dur?: number; attack?: number; release?: number };

/** Plays a sampled note. Without `dur` the sample rings out naturally (plucked and struck instruments). */
function play(inst: Inst, midi: number, at: number, opts: Play = {}) {
  const audio = ctx;
  const bank = banks.get(inst);
  if (!audio || !bank?.length) return false;
  let best = bank[0]!;
  for (const sample of bank) if (Math.abs(sample.midi - midi) < Math.abs(best.midi - midi)) best = sample;

  const src = audio.createBufferSource();
  src.buffer = best.buffer;
  const rate = Math.pow(2, (midi - best.midi) / 12);
  src.playbackRate.value = rate;

  const amp = audio.createGain();
  const gain = opts.gain ?? 0.3;
  const attack = opts.attack ?? 0.004;
  amp.gain.setValueAtTime(0.0001, at);
  amp.gain.linearRampToValueAtTime(gain, at + attack);
  let end = at + best.buffer.duration / rate;
  if (opts.dur !== undefined) {
    const release = opts.release ?? 0.25;
    const off = at + Math.max(attack + 0.01, opts.dur);
    amp.gain.setValueAtTime(gain, off);
    amp.gain.exponentialRampToValueAtTime(0.0001, off + release);
    end = Math.min(end, off + release + 0.05);
  }
  src.connect(amp);
  connect(amp, opts);
  src.start(at);
  src.stop(end);
  return true;
}

/* ---------- Synth fallback (used only if the samples fail to load) ---------- */

function partial(freq: number, at: number, dur: number, gain: number, out: AudioNode, type: OscillatorType = "sine") {
  const audio = ctx!;
  const osc = audio.createOscillator();
  const amp = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, at);
  amp.gain.setValueAtTime(0.0001, at);
  amp.gain.exponentialRampToValueAtTime(gain, at + 0.006);
  amp.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  osc.connect(amp);
  amp.connect(out);
  osc.start(at);
  osc.stop(at + dur + 0.05);
}

function mallet(midi: number, at: number, dur: number, voice: Voice = {}) {
  const audio = ensure();
  if (!audio) return;
  const bus = audio.createGain();
  connect(bus, voice);
  const freq = hz(midi);
  const gain = voice.gain ?? 0.18;
  const ring = Math.max(0.35, Math.min(1.4, dur * 1.6));
  partial(freq, at, ring, gain, bus);
  partial(freq * 4, at, ring * 0.22, gain * 0.12, bus);
  partial(freq * 2, at, ring * 0.4, gain * 0.18, bus);
}

function bell(midi: number, at: number, dur = 1.2, voice: Voice = {}) {
  const audio = ensure();
  if (!audio) return;
  const bus = audio.createGain();
  connect(bus, { wet: 0.5, ...voice });
  const freq = hz(midi);
  const gain = voice.gain ?? 0.12;
  partial(freq, at, dur, gain, bus);
  partial(freq * 2.01, at, dur * 0.6, gain * 0.35, bus);
  partial(freq * 3.0, at, dur * 0.3, gain * 0.12, bus);
}

function breath(at: number, dur: number, gain: number, low: number, high: number, voice: Voice = {}) {
  const audio = ensure();
  if (!audio) return;
  const length = Math.max(1, Math.floor(audio.sampleRate * dur));
  const buffer = audio.createBuffer(1, length, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
  const src = audio.createBufferSource();
  src.buffer = buffer;
  const filter = audio.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(low, at);
  filter.frequency.exponentialRampToValueAtTime(high, at + dur);
  filter.Q.value = 0.8;
  const amp = audio.createGain();
  amp.gain.setValueAtTime(0.0001, at);
  amp.gain.exponentialRampToValueAtTime(gain, at + dur * 0.3);
  amp.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  src.connect(filter);
  filter.connect(amp);
  const bus = audio.createGain();
  connect(bus, voice);
  amp.connect(bus);
  src.start(at);
}

function now() {
  const audio = ensure();
  return audio ? audio.currentTime + 0.02 : 0;
}

/* ---------- Sound effects ---------- */

const D_MAJOR = [62, 66, 69, 74];
const D_MINOR_SCALE = [62, 64, 65, 67, 69, 70, 72, 74, 76, 77, 79, 81, 82, 84, 86];

function harpGliss(at: number, notes: number[], step: number, gain: number) {
  notes.forEach((note, i) => play("orchestral_harp", note, at + i * step, { gain, wet: 0.5 }));
}

export const sfx = {
  tick(urgent = false) {
    const t = now();
    if (samplesReady) play("pizzicato_strings", urgent ? 86 : 81, t, { gain: urgent ? 0.2 : 0.12, wet: 0.15 });
    else mallet(urgent ? 86 : 81, t, 0.12, { gain: urgent ? 0.1 : 0.06, wet: 0.1 });
  },
  count() {
    const t = now();
    if (!samplesReady) return bell(81, t, 0.9, { gain: 0.12 });
    play("timpani", 38, t, { gain: 0.3 });
    play("glockenspiel", 81, t, { gain: 0.14, wet: 0.5 });
  },
  go() {
    const t = now();
    if (!samplesReady) return D_MAJOR.forEach((note, i) => bell(note + 12, t + i * 0.07, 1.1, { gain: 0.1 }));
    harpGliss(t, D_MINOR_SCALE, 0.028, 0.16);
    play("glockenspiel", 86, t + 0.42, { gain: 0.16, wet: 0.5 });
    play("timpani", 38, t + 0.42, { gain: 0.3 });
  },
  pop() {
    const t = now();
    if (!samplesReady) {
      mallet(86, t, 0.3, { gain: 0.1 });
      return mallet(90, t + 0.06, 0.4, { gain: 0.08 });
    }
    play("pizzicato_strings", 74, t, { gain: 0.2 });
    play("pizzicato_strings", 81, t + 0.08, { gain: 0.18 });
  },
  lock() {
    const t = now();
    if (samplesReady) play("glockenspiel", 93, t, { gain: 0.07, wet: 0.5 });
    else bell(93, t, 0.4, { gain: 0.05 });
  },
  whoosh() {
    const t = now();
    breath(t, 0.5, 0.04, 400, 1600, { wet: 0.4 });
    if (samplesReady) harpGliss(t, [86, 81, 77, 74, 69, 65, 62], 0.03, 0.06);
  },
  gong() {
    const t = now();
    if (!samplesReady) {
      mallet(50, t, 1.4, { gain: 0.22 });
      return mallet(57, t, 1.2, { gain: 0.1 });
    }
    play("timpani", 38, t, { gain: 0.45 });
    [38, 45, 50].forEach((note) => play("string_ensemble_1", note, t, { gain: 0.12, dur: 0.9, attack: 0.06, release: 0.8 }));
  },
  correct() {
    const t = now();
    if (!samplesReady) {
      D_MAJOR.forEach((note, i) => bell(note + 12, t + i * 0.08, 1.6, { gain: 0.11 }));
      return mallet(62, t, 1.4, { gain: 0.16 });
    }
    D_MAJOR.forEach((note, i) => play("glockenspiel", note + 12, t + i * 0.08, { gain: 0.13, wet: 0.5 }));
    harpGliss(t, [62, 66, 69, 74, 78, 81, 86], 0.035, 0.1);
    [50, 57, 62, 66, 69].forEach((note) => play("string_ensemble_1", note, t, { gain: 0.1, dur: 1.3, attack: 0.08, release: 0.9 }));
    play("french_horn", 62, t + 0.05, { gain: 0.14, dur: 1.1, attack: 0.05, release: 0.6 });
  },
  sad() {
    const t = now();
    if (!samplesReady) {
      mallet(69, t, 0.6, { gain: 0.14 });
      return mallet(65, t + 0.35, 1.2, { gain: 0.14 });
    }
    play("french_horn", 57, t, { gain: 0.18, dur: 0.35, attack: 0.04, release: 0.2 });
    play("french_horn", 53, t + 0.38, { gain: 0.18, dur: 0.8, attack: 0.04, release: 0.6 });
    play("pizzicato_strings", 38, t + 0.38, { gain: 0.15 });
  },
  coins(count = 6) {
    const t = now();
    const sparkle = [86, 88, 90, 93, 95, 98];
    for (let i = 0; i < count; i += 1) {
      const note = sparkle[Math.floor(Math.random() * sparkle.length)] ?? 93;
      const at = t + i * 0.06 + Math.random() * 0.03;
      if (samplesReady) play("glockenspiel", note, at, { gain: 0.06, wet: 0.5 });
      else bell(note, at, 0.6, { gain: 0.04 });
    }
  },
  dreidel() {
    const t = now();
    if (!samplesReady) {
      for (let i = 0; i < 10; i += 1) breath(t + i * 0.13, 0.1, 0.03, 1800 - i * 80, 2400 - i * 80, { wet: 0.2 });
      bell(86, t + 1.45, 1.4, { gain: 0.12 });
      return bell(90, t + 1.55, 1.4, { gain: 0.09 });
    }
    const spin = [74, 77, 81, 77];
    for (let i = 0; i < 12; i += 1) play("orchestral_harp", spin[i % 4]!, t + i * 0.11, { gain: 0.1, wet: 0.4 });
    play("timpani", 38, t + 1.4, { gain: 0.35 });
    play("glockenspiel", 86, t + 1.45, { gain: 0.16, wet: 0.5 });
    play("glockenspiel", 93, t + 1.55, { gain: 0.12, wet: 0.5 });
  },
  drum() {
    const t = now();
    if (!samplesReady) {
      mallet(43, t, 0.8, { gain: 0.25, wet: 0.2 });
      return breath(t, 0.15, 0.03, 300, 200, { wet: 0.1 });
    }
    play("timpani", 38, t, { gain: 0.45 });
    play("taiko_drum", 36, t, { gain: 0.25, wet: 0.3 });
  },
  fanfare() {
    const t = now();
    const phrase: Array<[number, number]> = [
      [69, 0],
      [74, 0.18],
      [78, 0.36],
      [81, 0.54],
      [86, 0.9],
    ];
    if (!samplesReady) {
      phrase.forEach(([note, offset]) => bell(note, t + offset, 1.6, { gain: 0.13 }));
      return [62, 66, 69].forEach((note) => mallet(note, t + 0.9, 1.6, { gain: 0.1 }));
    }
    phrase.slice(0, 4).forEach(([note, offset]) => play("trumpet", note, t + offset, { gain: 0.2, dur: 0.16, attack: 0.01, release: 0.12 }));
    [74, 78, 81].forEach((note) => play("trumpet", note, t + 0.9, { gain: 0.16, dur: 1.4, attack: 0.02, release: 0.8 }));
    [62, 66, 69].forEach((note) => play("french_horn", note, t + 0.9, { gain: 0.14, dur: 1.4, attack: 0.03, release: 0.8 }));
    [38, 50, 57, 62].forEach((note) => play("string_ensemble_1", note, t + 0.9, { gain: 0.1, dur: 1.5, attack: 0.05, release: 1 }));
    play("timpani", 38, t + 0.9, { gain: 0.45 });
    play("glockenspiel", 86, t + 0.9, { gain: 0.14, wet: 0.5 });
  },
};

/* ---------- Music: "הנרות הללו" (Chabad), orchestral arrangement ---------- */

const PITCH: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function midiOf(name: string) {
  const match = /^([A-G])(#|b)?(\d)$/.exec(name);
  if (!match) return 69;
  const accidental = match[2] === "#" ? 1 : match[2] === "b" ? -1 : 0;
  return PITCH[match[1]!]! + accidental + 12 * (Number(match[3]) + 1);
}

/** "A4:.5 Bb4:.25" → notes laid out one after another inside a 4-beat bar. */
function phrase(text: string) {
  let beat = 0;
  return text.split(" ").map((token) => {
    const [name, len] = token.split(":");
    const note = { beat, midi: midiOf(name!), len: Number(len) };
    beat += note.len;
    return note;
  });
}

const CHORDS: Record<string, { bass: number; tones: number[] }> = {
  Dm: { bass: 38, tones: [62, 65, 69] },
  A7: { bass: 33, tones: [61, 64, 67] },
  A: { bass: 33, tones: [61, 64, 69] },
  Gm: { bass: 43, tones: [62, 67, 70] },
  C7: { bass: 36, tones: [60, 64, 70] },
  C: { bass: 36, tones: [60, 64, 67] },
  F: { bass: 41, tones: [60, 65, 69] },
};

/** "A7:2 Dm:2" → chord changes inside a bar. */
function changes(text: string) {
  let beat = 0;
  return text.split(" ").map((token) => {
    const [name, len] = token.split(":");
    const change = { beat, chord: CHORDS[name!] ?? CHORDS.Dm!, len: len ? Number(len) : 4 };
    beat += change.len;
    return change;
  });
}

type Bar = { melody: string; chords: string };
type Section = { bpm: number; style: "warm" | "drive"; bars: Bar[] };

/* Section B of the sheet ("Time", ♩=95). */
const B_THEME: Bar[] = [
  { melody: "A4:.5 Bb4:.25 A4:.25 G#4:.5 A4:.5 D4:2", chords: "Dm" },
  { melody: "A3:1 C#4:1 D4:1.5 A4:.5", chords: "A7:2 Dm:2" },
  { melody: "A4:.5 Bb4:.25 A4:.25 G#4:.5 A4:.5 D4:2", chords: "Dm" },
  { melody: "A3:1 C#4:1 D4:1.5 G4:.5", chords: "A7:2 Dm:2" },
  { melody: "G4:.5 A4:.25 G4:.25 F4:.5 G4:.25 F4:.25 E4:.5 F4:.25 E4:.25 D4:.5 E4:.25 D4:.25", chords: "Gm:1 Dm:1 A7:1 Dm:1" },
  { melody: "C#4:.5 D4:.25 C#4:.25 Bb3:.5 C#4:.25 Bb3:.25 A3:2", chords: "A:2 Gm:1 A:1" },
  { melody: "A3:1 C#4:1 A3:2", chords: "A" },
  { melody: "A3:1 C#4:1 A3:1.5 A3:.5", chords: "A" },
  { melody: "D4:1 E4:1 F4:1.5 A3:.5", chords: "Dm:1 A7:1 Dm:2" },
  { melody: "D4:1 E4:1 F4:2", chords: "Dm:1 C7:1 F:2" },
  { melody: "F4:1 F4:1 G4:1 G4:1", chords: "F:2 C7:2" },
  { melody: "A4:4", chords: "F" },
  { melody: "A4:.5 E4:1 A4:.25 A4:.25 A4:.5 D4:1.5", chords: "A:2 Dm:2" },
];

/* Section F of the sheet ("על ידי כהניך הקדושים", ♩=118). */
const F_LOW_A = { melody: "A4:.5 A4:.5 A4:.5 Bb4:.5 A4:.5 G4:.5 F4:.5 E4:.5", chords: "Dm" };
const F_LOW_B = { melody: "A4:1 A4:1 D4:.5 E4:.5 F4:.5 G4:.5", chords: "A7:2 Dm:2" };
const F_LOW_END = { melody: "A4:1 A4:1 D4:2", chords: "A7:2 Dm:2" };
const F_HIGH_A = { melody: "C5:.5 C5:.5 C5:.5 D5:.5 C5:.5 Bb4:.5 A4:.5 G4:.5", chords: "F" };
const F_HIGH_B = { melody: "C5:1 C5:1 F4:.5 G4:.5 A4:.5 Bb4:.5", chords: "C7:2 F:2" };
const F_HIGH_END = { melody: "C5:1 C5:1 A4:2", chords: "C:2 A:2" };
const F_THEME: Bar[] = [F_LOW_A, F_LOW_B, F_LOW_A, F_LOW_END, F_HIGH_A, F_HIGH_B, F_HIGH_A, F_HIGH_END, F_LOW_A, F_LOW_B, F_LOW_A, F_LOW_END];

const SONGS: Record<"lobby" | "podium", Section[]> = {
  lobby: [
    { bpm: 100, style: "warm", bars: B_THEME },
    { bpm: 116, style: "drive", bars: F_THEME },
  ],
  podium: [{ bpm: 124, style: "drive", bars: F_THEME }],
};

type MusicEvent = { t: number; inst: Inst; midi: number } & Play;
type Loop = { events: MusicEvent[]; length: number };

function chordAt(bar: Bar, beat: number) {
  const list = changes(bar.chords);
  return (list.find((change) => beat >= change.beat && beat < change.beat + change.len) ?? list[0]!).chord;
}

function arrange(sections: Section[], big: boolean): Loop {
  const events: MusicEvent[] = [];
  let clock = 0;
  for (const section of sections) {
    const beat = 60 / section.bpm;
    section.bars.forEach((bar, index) => {
      const at = (b: number) => clock + b * beat;
      const add = (b: number, inst: Inst, midi: number, opts: Play) => events.push({ t: at(b), inst, midi, ...opts });
      const highHalf = section.style === "drive" && index >= 4 && index < 8;

      for (const note of phrase(bar.melody)) {
        const dur = note.len * beat * 0.92;
        add(note.beat, "violin", note.midi + 12, { gain: 0.3, dur, attack: 0.025, release: 0.22 });
        if (section.style === "drive") add(note.beat, "flute", note.midi + 12, { gain: 0.12, dur, attack: 0.02, release: 0.18 });
        if (highHalf || big) add(note.beat, "french_horn", note.midi, { gain: 0.16, dur, attack: 0.03, release: 0.2 });
      }

      for (const change of changes(bar.chords)) {
        const padGain = section.style === "warm" ? 0.075 : 0.05;
        change.chord.tones.forEach((tone) =>
          add(change.beat, "string_ensemble_1", tone - 12, { gain: padGain, dur: change.len * beat, attack: 0.18, release: 0.5 }),
        );
      }

      for (const b of [0, 2]) {
        const chord = chordAt(bar, b);
        add(b, "contrabass", b === 0 ? chord.bass : chord.bass + 7, { gain: 0.32, dur: beat * 0.9, attack: 0.01, release: 0.15 });
      }

      if (section.style === "warm") {
        for (const b of [1, 3]) chordAt(bar, b).tones.forEach((tone) => add(b, "pizzicato_strings", tone, { gain: 0.1 }));
        for (let step = 0; step < 8; step += 1) {
          const chord = chordAt(bar, step / 2);
          const shape = [chord.bass + 12, chord.tones[0]!, chord.tones[1]!, chord.tones[2]!];
          add(step / 2, "orchestral_harp", shape[step % 4]! - (step % 4 === 0 ? 0 : 12), { gain: 0.07, wet: 0.5 });
        }
        if (index % 2 === 0) add(0, "timpani", chordAt(bar, 0).bass, { gain: 0.18 });
      } else {
        for (let step = 0; step < 8; step += 1) {
          const root = chordAt(bar, step / 2).bass + 12;
          const figure = [root, root + 7, root + 12, root + 7];
          add(step / 2, "pizzicato_strings", figure[step % 4]!, { gain: step % 2 === 0 ? 0.15 : 0.1 });
        }
        for (const b of [1, 3]) {
          chordAt(bar, b).tones.forEach((tone) =>
            add(b, "french_horn", tone - 12, { gain: 0.07, dur: beat * 0.45, attack: 0.015, release: 0.12 }),
          );
        }
        add(0, "timpani", chordAt(bar, 0).bass, { gain: 0.26 });
        add(2, "timpani", chordAt(bar, 2).bass + 7, { gain: 0.15 });
        for (const b of [0, 1.5, 2.5]) add(b, "taiko_drum", 36, { gain: b === 0 ? 0.16 : 0.09, wet: 0.25 });
        add(0, "glockenspiel", phrase(bar.melody)[0]!.midi + 24, { gain: 0.06, wet: 0.5 });
      }
      clock += 4 * beat;
    });
  }
  events.sort((a, b) => a.t - b.t);
  return { events, length: clock };
}

let musicTimer: number | null = null;
let musicMode: "lobby" | "podium" | null = null;
let loop: Loop | null = null;
let loopStart = 0;
let scheduledTo = 0;

function fallback(event: MusicEvent, at: number, out: AudioNode) {
  if (event.inst === "violin") mallet(event.midi, at, event.dur ?? 0.4, { gain: 0.18, out });
  else if (event.inst === "contrabass") partial(hz(event.midi), at, event.dur ?? 0.4, 0.26, out);
}

function scheduleMusic() {
  const audio = ctx;
  if (!audio || !musicBus || !loop) return;
  const to = audio.currentTime + 0.6;
  const from = scheduledTo;
  const first = Math.floor((from - loopStart) / loop.length);
  const last = Math.floor((to - loopStart) / loop.length);
  for (let round = first; round <= last; round += 1) {
    const base = loopStart + round * loop.length;
    for (const event of loop.events) {
      const at = base + event.t;
      if (at < from || at >= to) continue;
      const humanAt = at + (Math.random() - 0.5) * 0.012;
      const gain = (event.gain ?? 0.3) * (0.9 + Math.random() * 0.2);
      if (!play(event.inst, event.midi, humanAt, { ...event, gain, out: musicBus })) fallback(event, humanAt, musicBus);
    }
  }
  scheduledTo = to;
}

function beginMusic(mode: "lobby" | "podium") {
  const audio = ctx;
  if (!audio || !musicBus) return;
  loop = arrange(SONGS[mode], mode === "podium");
  loopStart = audio.currentTime + 0.15;
  scheduledTo = loopStart;
  musicBus.gain.cancelScheduledValues(audio.currentTime);
  musicBus.gain.setTargetAtTime(MUSIC_LEVEL, audio.currentTime, 0.4);
  musicTimer = window.setInterval(scheduleMusic, 120);
  scheduleMusic();
}

export function startMusic(mode: "lobby" | "podium" = "lobby") {
  const audio = ensure();
  if (!audio || !musicBus) return;
  if (musicMode === mode) return;
  if (musicTimer !== null) {
    window.clearInterval(musicTimer);
    musicTimer = null;
  }
  musicMode = mode;
  void loadSamples().then(() => {
    if (musicMode === mode && musicTimer === null) beginMusic(mode);
  });
}

export function stopMusic() {
  const audio = ensure();
  musicMode = null;
  if (musicTimer !== null) {
    window.clearInterval(musicTimer);
    musicTimer = null;
  }
  if (audio && musicBus) {
    musicBus.gain.cancelScheduledValues(audio.currentTime);
    musicBus.gain.setTargetAtTime(0, audio.currentTime, 0.25);
  }
}
