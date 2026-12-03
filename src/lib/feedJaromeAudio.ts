// Procedural Web Audio API synthesizer for Feed Jarome
// Zero external WAV/MP3 files required — works identically in Web and WebView2 EXE.

export class FeedJaromeAudio {
  private ctx: AudioContext | null = null;
  private muted = false;

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private getContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) this.unlock();
    if (!this.ctx) return null;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  /**
   * Hilarious synthesized deep resonant burp:
   * Low sawtooth vocal cord carrier + throat flutter LFO + bandpass formant sweep + wet rattle noise.
   */
  public playBurp(intensity = 1): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const dur = Math.min(0.68, 0.42 + intensity * 0.08);

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.001, now);
    master.gain.linearRampToValueAtTime(0.32, now + 0.04);
    master.gain.setValueAtTime(0.29, now + dur * 0.62);
    master.gain.exponentialRampToValueAtTime(0.001, now + dur);
    master.connect(ctx.destination);

    const formant = ctx.createBiquadFilter();
    formant.type = 'bandpass';
    formant.Q.setValueAtTime(4.2, now);
    formant.frequency.setValueAtTime(340, now);
    formant.frequency.exponentialRampToValueAtTime(590, now + dur * 0.35);
    formant.frequency.exponentialRampToValueAtTime(210, now + dur);
    formant.connect(master);

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    const baseHz = Math.max(62, 92 - intensity * 6);
    osc.frequency.setValueAtTime(baseHz * 1.18, now);
    osc.frequency.exponentialRampToValueAtTime(baseHz * 0.72, now + dur);

    const flutter = ctx.createOscillator();
    flutter.type = 'sine';
    flutter.frequency.setValueAtTime(26 + intensity * 3, now);
    const flutterGain = ctx.createGain();
    flutterGain.gain.setValueAtTime(19, now);
    flutter.connect(flutterGain);
    flutterGain.connect(osc.frequency);

    const sub = ctx.createOscillator();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(baseHz * 0.55, now);
    sub.frequency.exponentialRampToValueAtTime(baseHz * 0.38, now + dur);
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.55, now);
    sub.connect(subGain);
    subGain.connect(formant);

    osc.connect(formant);

    const noiseLen = Math.floor(ctx.sampleRate * dur);
    const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < noiseLen; i++) {
      const t = i / ctx.sampleRate;
      const pulse = 0.5 + 0.5 * Math.sin(t * 2 * Math.PI * 29);
      data[i] = (Math.random() * 2 - 1) * pulse * 0.25;
    }
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuf;
    noiseSrc.connect(formant);

    osc.start(now);
    flutter.start(now);
    sub.start(now);
    noiseSrc.start(now);

    osc.stop(now + dur + 0.02);
    flutter.stop(now + dur + 0.02);
    sub.stop(now + dur + 0.02);
    noiseSrc.stop(now + dur + 0.02);
  }

  /**
   * Seismic bass-boosted MEGA BURP shockwave!
   * Layered sub-bass boom + massive long guttural belch + dramatic formant roar.
   */
  public playMegaBurp(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const dur = 1.05;

    // 1. Sub-bass shockwave impact boom
    const boomGain = ctx.createGain();
    boomGain.gain.setValueAtTime(0.001, now);
    boomGain.gain.linearRampToValueAtTime(0.38, now + 0.03);
    boomGain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    boomGain.connect(ctx.destination);

    const boomOsc = ctx.createOscillator();
    boomOsc.type = 'sine';
    boomOsc.frequency.setValueAtTime(140, now);
    boomOsc.frequency.exponentialRampToValueAtTime(34, now + 0.52);
    boomOsc.connect(boomGain);
    boomOsc.start(now);
    boomOsc.stop(now + 0.56);

    // 2. Massive gravelly sea-lion mega-belch
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.001, now);
    master.gain.linearRampToValueAtTime(0.36, now + 0.05);
    master.gain.setValueAtTime(0.34, now + dur * 0.65);
    master.gain.exponentialRampToValueAtTime(0.001, now + dur);
    master.connect(ctx.destination);

    const formant = ctx.createBiquadFilter();
    formant.type = 'bandpass';
    formant.Q.setValueAtTime(3.4, now);
    formant.frequency.setValueAtTime(280, now);
    formant.frequency.exponentialRampToValueAtTime(680, now + 0.28);
    formant.frequency.exponentialRampToValueAtTime(175, now + dur);
    formant.connect(master);

    const osc1 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(84, now);
    osc1.frequency.exponentialRampToValueAtTime(46, now + dur);

    const osc2 = ctx.createOscillator();
    osc2.type = 'square';
    osc2.frequency.setValueAtTime(62, now);
    osc2.frequency.exponentialRampToValueAtTime(36, now + dur);
    const osc2Gain = ctx.createGain();
    osc2Gain.gain.setValueAtTime(0.45, now);
    osc2.connect(osc2Gain);
    osc2Gain.connect(formant);

    const flutter = ctx.createOscillator();
    flutter.type = 'sine';
    flutter.frequency.setValueAtTime(22, now);
    const flutterGain = ctx.createGain();
    flutterGain.gain.setValueAtTime(24, now);
    flutter.connect(flutterGain);
    flutterGain.connect(osc1.frequency);

    const noiseLen = Math.floor(ctx.sampleRate * dur);
    const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < noiseLen; i++) {
      const t = i / ctx.sampleRate;
      const pulse = 0.4 + 0.6 * Math.sin(t * 2 * Math.PI * 24);
      data[i] = (Math.random() * 2 - 1) * pulse * 0.32;
    }
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuf;
    noiseSrc.connect(formant);

    osc1.connect(formant);
    osc1.start(now);
    osc2.start(now);
    flutter.start(now);
    noiseSrc.start(now);

    osc1.stop(now + dur + 0.03);
    osc2.stop(now + dur + 0.03);
    flutter.stop(now + dur + 0.03);
    noiseSrc.stop(now + dur + 0.03);
  }

  /**
   * Short crisp munch/chomp sound triggered per chewing bite.
   */
  public playChew(step = 0): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const dur = 0.095;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    gain.connect(ctx.destination);

    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const arr = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      arr[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(950 + (step % 3) * 210, now);
    filter.Q.setValueAtTime(2.2, now);

    const pop = ctx.createOscillator();
    pop.type = 'triangle';
    pop.frequency.setValueAtTime(230 + (step % 2) * 45, now);
    pop.frequency.exponentialRampToValueAtTime(120, now + dur);
    const popGain = ctx.createGain();
    popGain.gain.setValueAtTime(0.12, now);
    popGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    pop.connect(popGain);
    popGain.connect(ctx.destination);

    src.connect(filter);
    filter.connect(gain);

    src.start(now);
    pop.start(now);
    src.stop(now + dur + 0.01);
    pop.stop(now + dur + 0.01);
  }

  /**
   * Fizzy carbonated hiss + refreshing ascending heal sparkle chime for Fizzy Soda (+15 HP).
   */
  public playSodaHeal(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // Carbonated fizz burst
    const fizzDur = 0.28;
    const fizzLen = Math.floor(ctx.sampleRate * fizzDur);
    const fizzBuf = ctx.createBuffer(1, fizzLen, ctx.sampleRate);
    const arr = fizzBuf.getChannelData(0);
    for (let i = 0; i < fizzLen; i++) {
      arr[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / fizzLen, 1.3);
    }
    const fizzSrc = ctx.createBufferSource();
    fizzSrc.buffer = fizzBuf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(3400, now);
    const fizzGain = ctx.createGain();
    fizzGain.gain.setValueAtTime(0.14, now);
    fizzGain.gain.exponentialRampToValueAtTime(0.001, now + fizzDur);
    fizzSrc.connect(hp);
    hp.connect(fizzGain);
    fizzGain.connect(ctx.destination);
    fizzSrc.start(now);
    fizzSrc.stop(now + fizzDur + 0.02);

    // Ascending refresh heal chime
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const start = now + 0.04 + i * 0.065;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.16, start + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
      g.connect(ctx.destination);

      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      osc.connect(g);
      osc.start(start);
      osc.stop(start + 0.24);
    });
  }

  /**
   * Hype golden arcade synth fanfare when Cheat Day Fever activates!
   */
  public playFeverStart(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [392.0, 493.88, 587.33, 783.99, 987.77];
    notes.forEach((freq, i) => {
      const start = now + i * 0.065;
      const dur = i === notes.length - 1 ? 0.36 : 0.14;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.19, start + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, start + dur);
      g.connect(ctx.destination);

      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      osc.connect(g);

      const shimmer = ctx.createOscillator();
      shimmer.type = 'sawtooth';
      shimmer.frequency.setValueAtTime(freq * 1.005, start);
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.06, start);
      sg.gain.exponentialRampToValueAtTime(0.001, start + dur);
      shimmer.connect(sg);
      sg.connect(ctx.destination);

      osc.start(start);
      shimmer.start(start);
      osc.stop(start + dur + 0.02);
      shimmer.stop(start + dur + 0.02);
    });
  }

  /**
   * Playful cartoon boing when Grease Shield bounces a veggie away!
   */
  public playShieldBounce(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const dur = 0.28;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    g.connect(ctx.destination);

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.12);
    osc.frequency.exponentialRampToValueAtTime(420, now + dur);
    osc.connect(g);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  /**
   * Quick ascending comic zip/whistle for yeeted veggies or combo milestone hype.
   */
  public playComboChime(streak: number): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const base = Math.min(880, 440 + streak * 32);
    const notes = [base, base * 1.25];
    notes.forEach((f, idx) => {
      const start = now + idx * 0.055;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.14, start + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.16);
      g.connect(ctx.destination);

      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, start);
      osc.connect(g);
      osc.start(start);
      osc.stop(start + 0.18);
    });
  }

  /**
   * Harsh comic buzzer + queasy downward gag sound when catching healthy greens.
   */
  public playGagBuzz(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const dur = 0.38;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.02);
    gain.gain.setValueAtTime(0.22, now + 0.2);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    gain.connect(ctx.destination);

    const osc1 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(168, now);
    osc1.frequency.linearRampToValueAtTime(118, now + dur);

    const osc2 = ctx.createOscillator();
    osc2.type = 'square';
    osc2.frequency.setValueAtTime(155, now);
    osc2.frequency.linearRampToValueAtTime(98, now + dur);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1100, now);
    lp.frequency.exponentialRampToValueAtTime(340, now + dur);

    osc1.connect(lp);
    osc2.connect(lp);
    lp.connect(gain);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + dur + 0.02);
    osc2.stop(now + dur + 0.02);
  }

  /**
   * Sad descending wah + splash when a junk food item hits the deck uncaught (-10 HP).
   */
  public playMissSplash(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const dur = 0.3;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    gain.connect(ctx.destination);

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(310, now);
    osc.frequency.exponentialRampToValueAtTime(138, now + dur);
    osc.connect(gain);

    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  /**
   * Comical descending sea-lion trombone fanfare on Game Over.
   */
  public playGameOver(): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [293.66, 261.63, 233.08, 174.61];
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.16;
      const dur = idx === notes.length - 1 ? 0.52 : 0.14;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.2, start + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, start + dur);
      g.connect(ctx.destination);

      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, start);
      if (idx === notes.length - 1) {
        osc.frequency.exponentialRampToValueAtTime(freq * 0.82, start + dur);
      }

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(920, start);
      osc.connect(lp);
      lp.connect(g);

      osc.start(start);
      osc.stop(start + dur + 0.02);
    });
  }
}
