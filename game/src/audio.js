// All sound is synthesised with WebAudio: no audio files, nothing loaded
// from the network. The context is created on the first user gesture (a
// browser rule), and every effect is a few oscillators with an envelope.

export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (context !== null) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.25;
      master.connect(context.destination);
    } catch {
      return false;
    }
    return true;
  }

  function tone(freqStart, freqEnd, seconds, type, volume, delay) {
    if (muted || !ensure() || context.state === 'suspended') return;
    const when = context.currentTime + (delay || 0);
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, when);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), when + seconds);
    gain.gain.setValueAtTime(volume, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(when);
    osc.stop(when + seconds + 0.02);
  }

  function noise(seconds, volume, delay) {
    if (muted || !ensure() || context.state === 'suspended') return;
    const when = context.currentTime + (delay || 0);
    const length = Math.max(1, Math.floor(context.sampleRate * seconds));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    const gain = context.createGain();
    source.buffer = buffer;
    gain.gain.setValueAtTime(volume, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + seconds);
    source.connect(gain);
    gain.connect(master);
    source.start(when);
  }

  return {
    /** Call from any user gesture so the browser lets sound play. */
    unlock() {
      if (ensure() && context.state === 'suspended') context.resume();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    /** The turkey's gobble: three quick descending clucks. */
    gobble() {
      tone(420, 180, 0.09, 'square', 0.5, 0);
      tone(380, 160, 0.09, 'square', 0.5, 0.1);
      tone(340, 140, 0.14, 'square', 0.5, 0.2);
    },
    jump() {
      tone(280, 620, 0.16, 'sine', 0.5);
    },
    doubleJump() {
      tone(420, 880, 0.14, 'sine', 0.45);
    },
    dash() {
      noise(0.18, 0.35, 0);
      tone(300, 700, 0.18, 'sawtooth', 0.18);
    },
    pickup() {
      tone(880, 880, 0.07, 'sine', 0.5);
      tone(1320, 1320, 0.12, 'sine', 0.5, 0.07);
    },
    feather() {
      tone(660, 660, 0.08, 'triangle', 0.5);
      tone(990, 990, 0.08, 'triangle', 0.5, 0.08);
      tone(1320, 1320, 0.16, 'triangle', 0.5, 0.16);
    },
    hit() {
      tone(220, 60, 0.25, 'sawtooth', 0.7);
      noise(0.2, 0.5, 0);
    },
    hide() {
      tone(500, 240, 0.2, 'sine', 0.4);
    },
    stage() {
      tone(523, 523, 0.1, 'triangle', 0.5);
      tone(659, 659, 0.1, 'triangle', 0.5, 0.1);
      tone(784, 784, 0.2, 'triangle', 0.5, 0.2);
    },
    escaped() {
      const notes = [523, 659, 784, 1047, 784, 1047];
      notes.forEach((note, i) => tone(note, note, 0.22, 'triangle', 0.55, i * 0.13));
    },
    caught() {
      const notes = [392, 370, 349, 311];
      notes.forEach((note, i) => tone(note, note * 0.94, 0.3, 'sawtooth', 0.4, i * 0.18));
    },
  };
}
