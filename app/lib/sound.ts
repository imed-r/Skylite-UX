type Note = { frequency: number; at: number; length: number };

let context: AudioContext | null = null;

/** Browsers only allow sound after a tap on the page; until then this stays quiet. */
function play(notes: Note[], type: OscillatorType) {
  try {
    context ??= new AudioContext();
    void context.resume();
    const start = context.currentTime + 0.02;
    for (const { frequency, at, length } of notes) {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = type;
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, start + at);
      gain.gain.exponentialRampToValueAtTime(0.16, start + at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + at + length);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(start + at);
      oscillator.stop(start + at + length);
    }
  }
  catch {
    // Sound is a bonus: a device without audio still shows everything.
  }
}

export function playFanfare(big: boolean) {
  const notes = big ? [523, 659, 784, 1047, 784, 1047, 1319] : [523, 659, 784, 1047];
  play(notes.map((frequency, i) => ({ frequency, at: i * 0.11, length: 0.35 })), "triangle");
}

export function playTimerChime() {
  play([0, 1.1, 2.2].flatMap(at => [
    { frequency: 880, at, length: 0.7 },
    { frequency: 1109, at: at + 0.18, length: 0.8 },
  ]), "sine");
}
