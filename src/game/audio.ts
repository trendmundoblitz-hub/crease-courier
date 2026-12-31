let ctx: AudioContext | null = null;
let muted = false;

function audio(): AudioContext | null {
  if (muted) return null;
  if (!ctx) {
    const Ctor =
      window.AudioContext ||
      (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

export function setMuted(value: boolean): void {
  muted = value;
}

function tone(freq: number, duration: number, type: OscillatorType, gain = 0.05, delay = 0): void {
  const ac = audio();
  if (!ac) return;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  osc.connect(amp);
  amp.connect(ac.destination);
  const t = ac.currentTime + delay;
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.exponentialRampToValueAtTime(gain, t + 0.02);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.start(t);
  osc.stop(t + duration + 0.03);
}

function noise(duration: number, gain: number, delay = 0, hp = 800): void {
  const ac = audio();
  if (!ac) return;
  const buffer = ac.createBuffer(1, Math.floor(ac.sampleRate * duration), ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = "highpass";
  filter.frequency.value = hp;
  const amp = ac.createGain();
  src.connect(filter);
  filter.connect(amp);
  amp.connect(ac.destination);
  const t = ac.currentTime + delay;
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  src.start(t);
  src.stop(t + duration + 0.02);
}

export function sfxTap(): void {
  tone(460, 0.07, "triangle", 0.035);
}

export function sfxFold(): void {
  noise(0.18, 0.08, 0, 600);
  noise(0.12, 0.05, 0.08, 1200);
  tone(160, 0.16, "sine", 0.03);
}

export function sfxGo(): void {
  tone(520, 0.08, "triangle", 0.04);
  tone(680, 0.1, "triangle", 0.03, 0.06);
}

export function sfxStep(): void {
  tone(740, 0.05, "sine", 0.025);
}

export function sfxWin(): void {
  tone(392, 0.12, "triangle", 0.05);
  tone(523, 0.14, "triangle", 0.05, 0.1);
  tone(659, 0.22, "triangle", 0.05, 0.2);
  noise(0.1, 0.03, 0.05, 1500);
}

export function sfxFail(): void {
  tone(196, 0.16, "sawtooth", 0.025);
}

export function sfxPop(): void {
  tone(640, 0.09, "sine", 0.04);
}

export function sfxCoin(): void {
  tone(880, 0.08, "square", 0.025);
  tone(1174, 0.1, "square", 0.02, 0.06);
}
