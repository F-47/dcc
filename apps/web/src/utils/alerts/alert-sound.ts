let context: AudioContext | null = null;
let suspendTimer: ReturnType<typeof setTimeout> | undefined;

function playNote(audio: AudioContext, frequency: number, startsIn: number) {
  const start = audio.currentTime + startsIn;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();

  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(0.12, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + 0.25);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(start);
  oscillator.stop(start + 0.25);
}

export function playAlertSound() {
  const audio = (context ??= new AudioContext());
  clearTimeout(suspendTimer);
  void audio.resume();
  playNote(audio, 660, 0);
  playNote(audio, 880, 0.12);
  // A running context keeps the browser's audio thread busy even in silence.
  suspendTimer = setTimeout(() => void audio.suspend(), 600);
}
