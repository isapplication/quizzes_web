/* Every sound of a 3D game, made in the page: waves, wind that follows the gusts, soft music and the noises of play. */

/** A scale in which every note fits every other. */
const SCALE = [220, 261.63, 293.66, 329.63, 392, 440, 523.25, 587.33];
const LOUDNESS = 0.8;
const NOTE_EVERY_MS = 900;
const NOISE_SECONDS = 3;

interface Hiss {
  filter: BiquadFilterNode;
  gain: GainNode;
}

/** What is built at the first press of the sound button. */
interface Speakers {
  audio: AudioContext;
  all: GainNode;
  noise: AudioBuffer;
  waves: Hiss;
  wind: Hiss;
  rain: Hiss;
}

export interface NoteOptions {
  volume?: number;
  lasts?: number;
  type?: OscillatorType;
  /** The pitch it slides to. */
  to?: number;
  /** Seconds to wait before it starts. */
  late?: number;
}

export interface RushOptions {
  pitch: number;
  volume: number;
  lasts: number;
  type?: BiquadFilterType;
}

function buildSpeakers(): Speakers {
  const audio = new AudioContext();
  const noise = audio.createBuffer(1, audio.sampleRate * NOISE_SECONDS, audio.sampleRate);
  const wave = noise.getChannelData(0);
  for (let i = 0; i < wave.length; i++) wave[i] = Math.random() * 2 - 1;

  const all = audio.createGain();
  all.gain.value = 0;
  all.connect(audio.destination);

  const hiss = (type: BiquadFilterType, pitch: number, volume: number, sharpness = 0.7): Hiss => {
    const source = audio.createBufferSource();
    const filter = audio.createBiquadFilter();
    const gain = audio.createGain();
    source.buffer = noise;
    source.loop = true;
    filter.type = type;
    filter.frequency.value = pitch;
    filter.Q.value = sharpness;
    gain.gain.value = volume;
    source.connect(filter).connect(gain).connect(all);
    source.start(0, Math.random() * NOISE_SECONDS);
    return { filter, gain };
  };
  return { audio, all, noise, waves: hiss("lowpass", 420, 0.05), wind: hiss("bandpass", 520, 0, 1.6), rain: hiss("highpass", 2600, 0) };
}

export class GameSound {
  isOn = false;
  private speakers: Speakers | null = null;
  private tune: ReturnType<typeof setInterval> | undefined;

  /** Browsers allow sound only after a press, so call this from a click. */
  turn(isOn: boolean): void {
    this.isOn = isOn;
    clearInterval(this.tune);
    if (isOn) this.speakers ??= buildSpeakers();
    if (!this.speakers) return;
    const { audio, all } = this.speakers;
    all.gain.setTargetAtTime(isOn ? LOUDNESS : 0, audio.currentTime, 0.25);
    if (!isOn) return;
    void audio.resume();
    this.tune = setInterval(() => this.playTune(), NOTE_EVERY_MS);
  }

  /** Silent while the page is hidden; it goes on afterwards if it was on. */
  pause(isPaused: boolean): void {
    if (!this.speakers) return;
    if (isPaused) void this.speakers.audio.suspend();
    else if (this.isOn) void this.speakers.audio.resume();
  }

  /** Follows the picture: {@code gust} 0 to 1, {@code seconds} of the world's clock. */
  follow({ gust, seconds, isRaining }: { gust: number; seconds: number; isRaining: boolean }): void {
    if (!this.isOn || !this.speakers) return;
    const { audio, waves, wind, rain } = this.speakers;
    const now = audio.currentTime;
    waves.gain.gain.setTargetAtTime(0.045 + (0.035 * (1 + Math.sin(seconds * 0.75))) / 2, now, 0.3);
    wind.gain.gain.setTargetAtTime(0.01 + gust * 0.1, now, 0.4);
    wind.filter.frequency.setTargetAtTime(380 + gust * 520, now, 0.5);
    rain.gain.gain.setTargetAtTime(isRaining ? 0.05 : 0, now, 0.6);
  }

  /** One tone. */
  note(pitch: number, { volume = 0.1, lasts = 0.6, type = "sine", to = pitch, late = 0 }: NoteOptions = {}): void {
    if (!this.isOn || !this.speakers) return;
    const { audio, all } = this.speakers;
    const start = audio.currentTime + late;
    const tone = audio.createOscillator();
    const gain = audio.createGain();
    tone.type = type;
    tone.frequency.setValueAtTime(pitch, start);
    tone.frequency.exponentialRampToValueAtTime(to, start + lasts);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + lasts);
    tone.connect(gain).connect(all);
    tone.start(start);
    tone.stop(start + lasts + 0.05);
  }

  /** Air or water that rushes past, falling in pitch. */
  rush({ pitch, volume, lasts, type = "lowpass" }: RushOptions): void {
    if (!this.isOn || !this.speakers) return;
    const { audio, all, noise } = this.speakers;
    const now = audio.currentTime;
    const source = audio.createBufferSource();
    const filter = audio.createBiquadFilter();
    const gain = audio.createGain();
    source.buffer = noise;
    filter.type = type;
    filter.frequency.setValueAtTime(pitch, now);
    filter.frequency.exponentialRampToValueAtTime(pitch * 0.35, now + lasts);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + lasts);
    source.connect(filter).connect(gain).connect(all);
    source.start(now, Math.random());
    source.stop(now + lasts);
  }

  boom(): void {
    this.note(120, { to: 38, volume: 0.5, lasts: 0.55 });
    this.rush({ pitch: 900, volume: 0.35, lasts: 0.5 });
  }

  thud(): void {
    this.note(130, { to: 60, volume: 0.3, lasts: 0.25 });
    this.rush({ pitch: 500, volume: 0.16, lasts: 0.25 });
  }

  splash(strength = 1): void {
    this.rush({ pitch: 2400, volume: 0.22 * strength, lasts: 0.9, type: "bandpass" });
  }

  win(): void {
    [523.25, 659.25, 783.99, 1046.5].forEach((pitch, i) => this.note(pitch, { volume: 0.12, lasts: 0.9, type: "triangle", late: i * 0.12 }));
  }

  /** Soft and low: a miss is a step towards the answer, not a failure. */
  miss(): void {
    this.note(329.63, { volume: 0.07, lasts: 0.5 });
    this.note(293.66, { volume: 0.07, lasts: 0.8, late: 0.18 });
  }

  dispose(): void {
    this.isOn = false;
    clearInterval(this.tune);
    void this.speakers?.audio.close();
    this.speakers = null;
  }

  private playTune(): void {
    if (Math.random() < 0.35 || document.hidden) return;
    const pitch = SCALE[Math.floor(Math.random() * SCALE.length)];
    this.note(pitch, { volume: 0.035, lasts: 2.6 });
    if (Math.random() < 0.4) this.note(pitch / 2, { volume: 0.03, lasts: 3.4 });
  }
}
