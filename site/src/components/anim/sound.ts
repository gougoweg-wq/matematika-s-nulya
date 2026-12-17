/* Звуки интерактивов: короткий синтез на WebAudio, файлов нет. По умолчанию выключено, выбор хранится в localStorage. */
const KEY = 'rts.sound';
let ctx: AudioContext | null = null;

export function soundOn(): boolean {
  try { return localStorage.getItem(KEY) === '1'; } catch { return false; }
}
export function setSound(on: boolean): void {
  try { on ? localStorage.setItem(KEY, '1') : localStorage.removeItem(KEY); } catch { /* приватный режим */ }
  document.dispatchEvent(new CustomEvent('an:sound'));
  if (on) play('ding');
}

function tone(a: AudioContext, f0: number, f1: number, dur: number, vol: number, at = 0) {
  const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + at;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur);
}

export function play(name: 'pop' | 'whoosh' | 'ding'): void {
  if (!soundOn()) return;
  try {
    const a = (ctx ??= new AudioContext());
    if (name === 'pop') tone(a, 520, 170, 0.09, 0.25);
    else if (name === 'ding') { tone(a, 1318, 1318, 0.5, 0.16); tone(a, 1976, 1976, 0.4, 0.09, 0.07); }
    else { // whoosh: шум через полосовой фильтр, частота едет вверх
      const n = a.createBufferSource(), buf = a.createBuffer(1, a.sampleRate * 0.22, a.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const f = a.createBiquadFilter(), g = a.createGain(), t = a.currentTime;
      f.type = 'bandpass';
      f.frequency.setValueAtTime(400, t);
      f.frequency.exponentialRampToValueAtTime(1800, t + 0.2);
      g.gain.setValueAtTime(0.12, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      n.buffer = buf;
      n.connect(f).connect(g).connect(a.destination);
      n.start();
    }
  } catch { /* звук не обязателен */ }
}
