// Sound, vibration and confetti. All of it is optional: without support nothing happens.
const Effects = (() => {
  let audio = null, muted = false;

  function beep(freq, dur, delay = 0, volume = .12) {
    if (muted) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume();
      const osc = audio.createOscillator(), gain = audio.createGain(), t0 = audio.currentTime + delay;
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime(volume, t0 + .006);
      gain.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start(t0);
      osc.stop(t0 + dur + .03);
    } catch (e) { /* no audio support */ }
  }
  function buzz(pattern) {
    if (navigator.vibrate) navigator.vibrate(pattern);
  }
  function confetti() {
    if (!window.matchMedia || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    const colors = ['#0b63c5', '#1e9e4a', '#f2b705', '#ff8a3d', '#8a5cf6', '#e84a5f'];
    const box = document.createElement('div');
    box.className = 'conf';
    for (let i = 0; i < 44; i++) {
      const p = document.createElement('i');
      p.style.left = Math.random() * 100 + '%';
      p.style.width = 6 + Math.random() * 5 + 'px';
      p.style.height = 10 + Math.random() * 8 + 'px';
      p.style.background = colors[i % colors.length];
      p.style.animationDuration = 1.8 + Math.random() * 1.4 + 's';
      p.style.animationDelay = Math.random() * .5 + 's';
      box.append(p);
    }
    document.body.append(box);
    setTimeout(() => box.remove(), 4200);
  }

  return {
    setMuted(v) { muted = v; },
    select() { beep(880, .04, 0, .06); },
    start() { beep(1319, .25, 0, .14); buzz(40); },
    tap() { beep(1040, .07); buzz(14); },
    finish() { beep(1175, .22); beep(1568, .3, .1); buzz(35); },
    dnf() { beep(330, .25, 0, .14); buzz(60); },
    allDone() { beep(784, .28); beep(988, .28, .14); beep(1319, .6, .28); buzz([40, 60, 40]); confetti(); },
  };
})();
