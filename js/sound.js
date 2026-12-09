// Alignable Air sound: built-in synthesized effects plus optional sound files (window.AA_SFX).
(function () {
  let ctx = null, master = null, muted = false, ambient = null, hum = null;
  try { muted = localStorage.getItem('aa-muted') === '1'; } catch (e) { }
  function ac() {
    if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createGain(); master.gain.value = muted ? 0 : 1; master.connect(ctx.destination); }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  document.addEventListener('pointerdown', () => { try { ac(); } catch (e) { } }, { capture: true });
  const now = () => ac().currentTime;
  function tone(f, d, type, vol, at) {
    try { const c = ac(), o = c.createOscillator(), g = c.createGain(), t = (at || 0) + c.currentTime; o.type = type || 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.2, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g).connect(master); o.start(t); o.stop(t + d + 0.05); } catch (e) { }
  }
  let noiseBuf = null;
  function noise() { const c = ac(); if (noiseBuf) return noiseBuf; const len = c.sampleRate * 2, b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0); let last = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } noiseBuf = b; return b; }
  function noiseNode(freq, type, vol, q) { const c = ac(), s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = noise(); s.loop = true; f.type = type || 'lowpass'; f.frequency.value = freq; if (q) f.Q.value = q; g.gain.value = 0; s.connect(f).connect(g).connect(master); s.start(); return { s, g, f }; }
  function fadeTo(g, v, sec) { try { g.gain.cancelScheduledValues(now()); g.gain.setTargetAtTime(v, now(), sec / 3); } catch (e) { } }
  function stopNode(n, sec) { if (!n) return; fadeTo(n.g, 0, sec || 0.6); setTimeout(() => { try { n.s.stop(); } catch (e) { } }, (sec || 0.6) * 1000 + 300); }

  // Files Hanna adds later (audio/*.mp3). Missing files fail quietly.
  function file(name, opt) {
    const src = (window.AA_SFX || {})[name]; if (!src) return null;
    try { const a = new Audio(src); a.loop = !!(opt && opt.loop); a.volume = (opt && opt.vol) || 0.5; a.muted = muted; a.play().catch(() => { }); return a; } catch (e) { return null; }
  }

  const S = {
    get muted() { return muted; },
    toggle() { muted = !muted; try { localStorage.setItem('aa-muted', muted ? '1' : '0'); } catch (e) { } if (master) master.gain.value = muted ? 0 : 1; if (ambient && ambient.audio) ambient.audio.muted = muted; if (S.voice) S.voice.muted = muted; return muted; },
    beep: (f, d, type) => tone(f, d, type, 0.2),
    // Seatbelt "bing bong"
    ding() { tone(988, 1.4, 'sine', 0.22); tone(1976, 0.6, 'sine', 0.03); tone(784, 1.8, 'sine', 0.2, 0.55); },
    // Chicago L "doors closing" two-tone
    lchime() { tone(740, 0.5, 'triangle', 0.18); tone(554, 0.9, 'triangle', 0.18, 0.45); },
    // Tower radio crackle
    radio(sec) { try { const n = noiseNode(1800, 'bandpass', 0, 1.2); const d = sec || 1.4; for (let t = 0; t < d; t += 0.07) n.g.gain.setValueAtTime(Math.random() < 0.3 ? 0.02 : 0.11, now() + t); n.g.gain.setValueAtTime(0, now() + d); setTimeout(() => { try { n.s.stop(); } catch (e) { } }, d * 1000 + 200); } catch (e) { } },
    alarm() { [0, 0.5, 1].forEach(t => { tone(880, 0.22, 'square', 0.05, t); tone(660, 0.22, 'square', 0.05, t + 0.25); }); },
    touchdown() { tone(70, 0.6, 'sine', 0.35); try { const n = noiseNode(900, 'bandpass', 0, 0.8); n.g.gain.setValueAtTime(0.12, now() + 0.05); n.g.gain.exponentialRampToValueAtTime(0.0001, now() + 0.9); setTimeout(() => { try { n.s.stop(); } catch (e) { } }, 1200); } catch (e) { } },
    humOn() { if (hum) return; try { hum = noiseNode(260, 'lowpass', 0); fadeTo(hum.g, 0.07, 1.5); } catch (e) { } },
    humOff() { stopNode(hum, 1.2); hum = null; },
    file,
    // Quiet background for each stop
    ambientFor(st) {
      if (ambient && ambient.st === st) return;
      S.ambientOff();
      ambient = { st };
      try {
        if (st === 's1') ambient.audio = file('brooklyn', { loop: true, vol: 0.12 });
        if (st === 's2') { ambient.node = noiseNode(140, 'lowpass', 0); fadeTo(ambient.node.g, 0.05, 2); ambient.timer = setInterval(() => { if (Math.random() < 0.25) S.lchime(); }, 45000); }
        if (st === 's3') { ambient.timer = setInterval(() => { tone(2400, 0.03, 'square', 0.025); }, 1000); }
        if (st === 's4') ambient.audio = file('la', { loop: true, vol: 0.12 });
        if (st === 'fin') { ambient.timer = setInterval(() => { if (Math.random() < 0.3) S.radio(0.8); }, 20000); }
      } catch (e) { }
    },
    ambientOff() { if (!ambient) return; if (ambient.audio) { try { ambient.audio.pause(); } catch (e) { } } if (ambient.timer) clearInterval(ambient.timer); stopNode(ambient.node, 1); ambient = null; },
    arrive(st) {
      S.humOff(); S.ding();
      setTimeout(() => {
        if (st === 's1') file('ice', { vol: 0.5 });
        if (st === 's2') S.lchime();
        if (st === 's3') file('screen-door', { vol: 0.5 });
        if (st === 's4') file('bakery-bell', { vol: 0.5 });
        if (st === 'fin') { S.radio(1.6); setTimeout(S.alarm, 1700); }
        S.ambientFor(st);
      }, 1300);
    },
    depart() { S.ambientOff(); S.ding(); setTimeout(S.humOn, 900); },
    landed() { S.ambientOff(); S.humOff(); S.touchdown(); setTimeout(() => file('applause', { vol: 0.5 }), 700); setTimeout(() => file('celebrate', { vol: 0.15 }), 2500); }
  };
  window.AA_SND = S;
})();
