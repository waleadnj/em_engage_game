/** Short effects made on the spot with two-operator FM synthesis, the warm, bell-like sound of older consoles. */

type Note = [frequency: number, start: number, length: number];
type Effect = { notes: Note[]; ratio: number; bite: number };

const EFFECTS = {
  select: { notes: [[660, 0, 0.06]], ratio: 2, bite: 2 },
  correct: { notes: [[523, 0, 0.09], [659, 0.08, 0.09], [784, 0.16, 0.09], [1047, 0.24, 0.22]], ratio: 2, bite: 3 },
  catch: { notes: [[880, 0, 0.05], [1320, 0.05, 0.1]], ratio: 2, bite: 2 },
  bump: { notes: [[140, 0, 0.1], [90, 0.07, 0.18]], ratio: 1.4, bite: 7 },
  wrong: { notes: [[220, 0, 0.14], [165, 0.14, 0.26]], ratio: 1, bite: 5 },
  clear: {
    notes: [[392, 0, 0.12], [523, 0.12, 0.12], [659, 0.24, 0.12], [784, 0.36, 0.24], [659, 0.6, 0.12], [784, 0.72, 0.5], [523, 0.72, 0.5]],
    ratio: 3,
    bite: 4,
  },
} satisfies Record<string, Effect>;

let context: AudioContext | undefined;

export function play(name: keyof typeof EFFECTS) {
  context ??= new AudioContext();
  void context.resume();
  const { notes, ratio, bite }: Effect = EFFECTS[name];
  for (const [frequency, start, length] of notes) {
    const at = context.currentTime + start;
    const carrier = new OscillatorNode(context, { frequency });
    const modulator = new OscillatorNode(context, { frequency: frequency * ratio });
    const depth = new GainNode(context, { gain: frequency * bite });
    const volume = new GainNode(context, { gain: 0.09 });
    depth.gain.setValueAtTime(frequency * bite, at);
    depth.gain.exponentialRampToValueAtTime(1, at + length);
    volume.gain.setValueAtTime(0.09, at);
    volume.gain.exponentialRampToValueAtTime(0.0001, at + length);
    modulator.connect(depth).connect(carrier.frequency);
    carrier.connect(volume).connect(context.destination);
    for (const oscillator of [carrier, modulator]) {
      oscillator.start(at);
      oscillator.stop(at + length + 0.02);
    }
  }
}
