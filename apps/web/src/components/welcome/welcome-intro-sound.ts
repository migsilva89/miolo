import type * as WelcomeTypes from '../../types/welcome.types';

const WELCOME_SOUND_LEVEL = 0.9;

const between = (low: number, high: number) => low + Math.random() * (high - low);

function noise(mix: WelcomeTypes.WelcomeSoundMix, seconds: number, decay = 0): AudioBuffer {
  const buffer = mix.context.createBuffer(1, Math.ceil(mix.context.sampleRate * seconds), mix.context.sampleRate);
  const data = buffer.getChannelData(0);

  for (let index = 0; index < data.length; index++) {
    data[index] = (Math.random() * 2 - 1) * (decay ? (1 - index / data.length) ** decay : 1);
  }

  return buffer;
}

function send(mix: WelcomeTypes.WelcomeSoundMix, node: AudioNode, dry: number) {
  const gain = mix.context.createGain();

  gain.gain.value = dry;
  node.connect(gain).connect(mix.master);
  node.connect(mix.reverb);
}

function play(mix: WelcomeTypes.WelcomeSoundMix, buffer: AudioBuffer, at: number): AudioBufferSourceNode {
  const source = mix.context.createBufferSource();

  source.buffer = buffer;
  source.start(at);

  return source;
}

function filter(mix: WelcomeTypes.WelcomeSoundMix, type: BiquadFilterType, frequency: number, q = 1): BiquadFilterNode {
  const node = mix.context.createBiquadFilter();

  node.type = type;
  node.frequency.value = frequency;
  node.Q.value = q;

  return node;
}

function tone(mix: WelcomeTypes.WelcomeSoundMix, type: OscillatorType, frequency: number, at: number, until: number): OscillatorNode {
  const oscillator = mix.context.createOscillator();

  oscillator.type = type;
  oscillator.frequency.value = frequency;
  oscillator.start(at);
  oscillator.stop(until);

  return oscillator;
}

function braam(mix: WelcomeTypes.WelcomeSoundMix, at: number, level: number) {
  const { context } = mix;
  const bus = context.createGain();
  const clipper = context.createWaveShaper();
  const curve = new Float32Array(1024);

  for (let index = 0; index < curve.length; index++) {
    curve[index] = Math.tanh(2.2 * (index / 512 - 1));
  }

  clipper.curve = curve;

  const lowpass = filter(mix, 'lowpass', 140, 2.5);

  lowpass.frequency.setValueAtTime(140, at);
  lowpass.frequency.exponentialRampToValueAtTime(1500, at + 0.28);
  lowpass.frequency.exponentialRampToValueAtTime(380, at + 3.5);

  const envelope = context.createGain();

  envelope.gain.setValueAtTime(0, at);
  envelope.gain.linearRampToValueAtTime(0.34 * level, at + 0.07);
  envelope.gain.setTargetAtTime(0.0001, at + 0.5, 1.6);
  bus.connect(clipper).connect(lowpass).connect(envelope);
  send(mix, envelope, 0.9);

  for (const [frequency = 55, detune = 0] of [[55, 0], [55, -14], [55, 13], [82.41, 7], [110, -9], [110, 10], [164.81, 4]]) {
    const saw = tone(mix, 'sawtooth', frequency, at, at + 7);
    const gain = context.createGain();

    saw.detune.value = detune;
    gain.gain.value = frequency < 60 ? 0.28 : 0.16;
    saw.connect(gain).connect(bus);
  }

  const sub = tone(mix, 'sine', 55, at, at + 6);
  const subGain = context.createGain();

  sub.frequency.setValueAtTime(55, at);
  sub.frequency.exponentialRampToValueAtTime(41.2, at + 0.4);
  subGain.gain.setValueAtTime(0, at);
  subGain.gain.linearRampToValueAtTime(0.5 * level, at + 0.03);
  subGain.gain.setTargetAtTime(0.0001, at + 0.3, 1.2);
  send(mix, sub.connect(subGain), 1);

  const air = context.createGain();

  air.gain.setValueAtTime(0, at + 0.4);
  air.gain.linearRampToValueAtTime(0.05, at + 2.2);
  air.gain.linearRampToValueAtTime(0, at + 6);
  send(mix, play(mix, noise(mix, 6), at + 0.4).connect(filter(mix, 'bandpass', 5200, 6)).connect(air), 0.3);
}

function drone(mix: WelcomeTypes.WelcomeSoundMix, at: number) {
  [55, 82.41, 110].forEach((frequency, index) => {
    const oscillator = tone(mix, index ? 'sine' : 'triangle', frequency, at, at + 19.5);
    const lowpass = filter(mix, 'lowpass', 120);
    const gain = mix.context.createGain();

    oscillator.detune.value = between(-6, 6);
    lowpass.frequency.setValueAtTime(120, at);
    lowpass.frequency.exponentialRampToValueAtTime(900, at + 6);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(0.16 / (index + 1), at + 2.5);
    gain.gain.linearRampToValueAtTime(0.11 / (index + 1), at + 11);
    gain.gain.linearRampToValueAtTime(0, at + 19);
    send(mix, oscillator.connect(lowpass).connect(gain), 0.9);
  });
}

function whoosh(mix: WelcomeTypes.WelcomeSoundMix, at: number, seconds = 2.6) {
  const bandpass = filter(mix, 'bandpass', 200, 1.2);
  const gain = mix.context.createGain();

  bandpass.frequency.setValueAtTime(200, at);
  bandpass.frequency.exponentialRampToValueAtTime(3200, at + seconds * 0.8);
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(0.16, at + seconds * 0.6);
  gain.gain.linearRampToValueAtTime(0, at + seconds);
  send(mix, play(mix, noise(mix, seconds), at).connect(bandpass).connect(gain), 0.6);
}

function spark(mix: WelcomeTypes.WelcomeSoundMix, at: number) {
  const oscillator = tone(mix, 'sine', 2000, at, at + 0.2);
  const gain = mix.context.createGain();

  oscillator.frequency.setValueAtTime(between(1800, 2800), at);
  oscillator.frequency.exponentialRampToValueAtTime(900, at + 0.12);
  gain.gain.setValueAtTime(0.04, at);
  gain.gain.exponentialRampToValueAtTime(0.0005, at + 0.18);
  send(mix, oscillator.connect(gain), 0.4);
}

function blip(mix: WelcomeTypes.WelcomeSoundMix, at: number, frequency: number) {
  const oscillator = tone(mix, 'sine', frequency, at, at + 0.3);
  const gain = mix.context.createGain();

  oscillator.frequency.setValueAtTime(frequency * 0.6, at);
  oscillator.frequency.exponentialRampToValueAtTime(frequency, at + 0.07);
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(0.09, at + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0005, at + 0.25);
  send(mix, oscillator.connect(gain), 0.6);
}

function land(mix: WelcomeTypes.WelcomeSoundMix, at: number) {
  const frequency = between(92, 108);
  const oscillator = tone(mix, 'sine', frequency, at, at + 0.35);
  const gain = mix.context.createGain();

  oscillator.frequency.setValueAtTime(frequency * 1.9, at);
  oscillator.frequency.exponentialRampToValueAtTime(frequency, at + 0.06);
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(0.22, at + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0005, at + 0.32);
  send(mix, oscillator.connect(gain), 0.85);

  const felt = mix.context.createGain();

  felt.gain.value = 0.08;
  send(mix, play(mix, noise(mix, 0.05, 6), at).connect(filter(mix, 'lowpass', 1800)).connect(felt), 0.7);
}

function tick(mix: WelcomeTypes.WelcomeSoundMix, at: number) {
  const gain = mix.context.createGain();

  gain.gain.value = 0.05;
  send(mix, play(mix, noise(mix, 0.03, 4), at).connect(filter(mix, 'highpass', 3000)).connect(gain), 0.5);
}

function tail(mix: WelcomeTypes.WelcomeSoundMix, at: number) {
  const { context } = mix;
  const oscillator = tone(mix, 'sine', 440, at, at + 5.2);
  const gain = context.createGain();

  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(0.05, at + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0003, at + 5);
  oscillator.connect(gain).connect(mix.reverb);

  const echo = context.createDelay(2);
  const feedback = context.createGain();
  const lowpass = filter(mix, 'lowpass', 1800);
  const wet = context.createGain();
  const dry = context.createGain();

  echo.delayTime.value = 0.42;
  feedback.gain.value = 0.45;
  wet.gain.value = 0.5;
  dry.gain.value = 0.6;
  gain.connect(echo).connect(lowpass).connect(feedback).connect(echo);
  lowpass.connect(wet).connect(mix.master);
  wet.connect(mix.reverb);
  gain.connect(dry).connect(mix.master);
}

function mixOf(): WelcomeTypes.WelcomeSoundMix {
  const context = new AudioContext();
  const master = context.createGain();
  const reverb = context.createConvolver();
  const wet = context.createGain();
  const seconds = 3;
  const impulse = context.createBuffer(2, seconds * context.sampleRate, context.sampleRate);

  for (let channel = 0; channel < 2; channel++) {
    const data = impulse.getChannelData(channel);

    for (let index = 0; index < data.length; index++) {
      data[index] = (Math.random() * 2 - 1) * (1 - index / data.length) ** 3;
    }
  }

  master.gain.value = WELCOME_SOUND_LEVEL;
  master.connect(context.createDynamicsCompressor()).connect(context.destination);
  reverb.buffer = impulse;
  wet.gain.value = 0.45;
  reverb.connect(wet).connect(master);

  return { context, master, reverb };
}

export function welcomeIntroSound(cues: WelcomeTypes.WelcomeSoundCues): WelcomeTypes.WelcomeSound {
  const mix = mixOf();
  const start = mix.context.currentTime + 0.05;

  braam(mix, start + 0.05, 0.75);
  drone(mix, start + 0.6);
  whoosh(mix, start + 0.9);

  for (let index = 0; index < 16; index++) {
    spark(mix, start + 1.3 + index * 0.15 + between(0, 0.05));
  }

  for (const card of cues.cards) {
    land(mix, start + card.at);

    for (let face = 0; face < card.faces; face++) {
      blip(mix, start + card.at + 0.3 + face * 0.12, 330 + face * 40);
    }
  }

  for (const chat of cues.chats) {
    blip(mix, start + chat.at, 523);

    for (let index = 0; index < chat.ticks; index++) {
      tick(mix, start + chat.typingAt + index * 0.13);
    }
  }

  tail(mix, start + cues.tailAt);

  let isFaded = false;

  return {
    mute: (isMuted) => {
      if (!isFaded) {
        mix.master.gain.setTargetAtTime(isMuted ? 0 : WELCOME_SOUND_LEVEL, mix.context.currentTime, 0.05);
      }
    },
    fade: () => {
      isFaded = true;
      mix.master.gain.setTargetAtTime(0, mix.context.currentTime, 0.6);
    },
    close: () => void mix.context.close(),
  };
}
