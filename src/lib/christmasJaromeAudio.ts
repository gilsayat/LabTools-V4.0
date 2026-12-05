// Playful zero-dependency Web Audio synthesizer for the hidden Christmas Santa Jarome cameo

export class ChristmasJaromeAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private disposed = false;

  public unlock(): void {
    if (this.disposed || typeof window === 'undefined') return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      if (!this.ctx) {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.24;
        this.masterGain.connect(this.ctx.destination);
      }

      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    } catch {
      // Ignore audio failures on restricted environments
    }
  }

  private getReady(): { ctx: AudioContext; out: GainNode } | null {
    if (this.disposed) return null;
    if (!this.ctx || !this.masterGain) {
      this.unlock();
    }
    if (!this.ctx || !this.masterGain || this.ctx.state === 'closed') return null;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return { ctx: this.ctx, out: this.masterGain };
  }

  private playBellShimmer(startTime: number, volume = 0.14, duration = 0.28): void {
    const ready = this.getReady();
    if (!ready) return;
    const { ctx, out } = ready;

    // Bright sleigh-bell cluster (inharmonic metallic chime partials)
    const partials = [2637, 3520, 4434, 5274];
    partials.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, startTime);

      const peak = volume / (idx + 1.4);
      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.001, peak), startTime + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

      osc.connect(gain);
      gain.connect(out);
      osc.start(startTime);
      osc.stop(startTime + duration + 0.02);
    });
  }

  public playPeekJingle(): void {
    const ready = this.getReady();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime + 0.01;

    // Soft magical holiday sparkle + 3 rising chime notes
    this.playBellShimmer(now, 0.16, 0.32);
    this.playBellShimmer(now + 0.14, 0.13, 0.34);

    const notes = [659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const t = now + i * 0.095;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.16, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  public playTiptoeStep(stepIndex: number, frantic = false): void {
    const ready = this.getReady();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;

    // Classic sneaky cartoon pizzicato melody
    const pattern = frantic
      ? [392.0, 440.0, 493.88, 523.25, 587.33, 523.25]
      : [261.63, 329.63, 392.0, 349.23, 329.63, 293.66];
    const freq = pattern[stepIndex % pattern.length];

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq * 0.96, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.06, now + 0.05);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(frantic ? 0.2 : 0.16, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + (frantic ? 0.09 : 0.12));

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.14);

    // Subtle sleigh bell jingle on alternating footsteps
    if (stepIndex % 2 === 0) {
      this.playBellShimmer(now + 0.01, frantic ? 0.1 : 0.075, 0.16);
    }
  }

  public playSlipAndBonk(): void {
    const ready = this.getReady();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;

    // 1. Cartoon slip whistle (quick upward zip then slide)
    const slip = ctx.createOscillator();
    const slipGain = ctx.createGain();
    slip.type = 'sine';
    slip.frequency.setValueAtTime(480, now);
    slip.frequency.exponentialRampToValueAtTime(1320, now + 0.12);
    slip.frequency.exponentialRampToValueAtTime(360, now + 0.24);
    slipGain.gain.setValueAtTime(0.0001, now);
    slipGain.gain.exponentialRampToValueAtTime(0.24, now + 0.02);
    slipGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
    slip.connect(slipGain);
    slipGain.connect(out);
    slip.start(now);
    slip.stop(now + 0.27);

    // 2. Comical wooden/springy BONK impact
    const bonkTime = now + 0.09;
    const bonk = ctx.createOscillator();
    const bonkGain = ctx.createGain();
    bonk.type = 'triangle';
    bonk.frequency.setValueAtTime(240, bonkTime);
    bonk.frequency.exponentialRampToValueAtTime(68, bonkTime + 0.19);
    bonkGain.gain.setValueAtTime(0.0001, bonkTime);
    bonkGain.gain.exponentialRampToValueAtTime(0.55, bonkTime + 0.012);
    bonkGain.gain.exponentialRampToValueAtTime(0.0001, bonkTime + 0.22);
    bonk.connect(bonkGain);
    bonkGain.connect(out);
    bonk.start(bonkTime);
    bonk.stop(bonkTime + 0.24);

    // 3. Springy "boing!" wobble for the crooked button
    const boingTime = now + 0.14;
    const boing = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const boingGain = ctx.createGain();
    boing.type = 'sine';
    boing.frequency.setValueAtTime(195, boingTime);
    boing.frequency.exponentialRampToValueAtTime(340, boingTime + 0.34);

    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(22, boingTime);
    lfoGain.gain.setValueAtTime(42, boingTime);
    lfo.connect(lfoGain);
    lfoGain.connect(boing.frequency);

    boingGain.gain.setValueAtTime(0.0001, boingTime);
    boingGain.gain.exponentialRampToValueAtTime(0.26, boingTime + 0.025);
    boingGain.gain.exponentialRampToValueAtTime(0.0001, boingTime + 0.42);

    boing.connect(boingGain);
    boingGain.connect(out);
    boing.start(boingTime);
    lfo.start(boingTime);
    boing.stop(boingTime + 0.44);
    lfo.stop(boingTime + 0.44);

    // 4. Scattered sleigh bells crashing
    this.playBellShimmer(bonkTime + 0.02, 0.22, 0.36);
  }

  public playGiftBounce(index: number): void {
    const ready = this.getReady();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;
    const pitches = [587.33, 659.25, 783.99, 880.0, 523.25, 739.99];
    const freq = pitches[index % pitches.length];

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.18, now + 0.045);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.14, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playPanicHide(): void {
    const ready = this.getReady();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;

    // Quick cartoonish downward "whooop-duck!" slide
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(720, now);
    osc.frequency.exponentialRampToValueAtTime(195, now + 0.22);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.22, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  public playScoopPop(index: number): void {
    const ready = this.getReady();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;
    const base = 420 + (index % 6) * 65;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.75, now + 0.065);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.15, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  public playPushSqueak(): void {
    const ready = this.getReady();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;

    // Rubbery cartoon scoot/squeak while shoving the button back
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(290, now);
    osc.frequency.exponentialRampToValueAtTime(610, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.22);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.2, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  public playPatSnap(): void {
    const ready = this.getReady();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;

    // Crisp cheerful "fixed!" two-tone snap chime
    [659.25, 987.77].forEach((freq, i) => {
      const t = now + i * 0.065;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.2, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.22);
    });
    this.playBellShimmer(now + 0.05, 0.12, 0.22);
  }

  public playExitChime(): void {
    const ready = this.getReady();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;

    // Quick playful Jingle Bells exit motif (E5-E5-E5-G5)
    const notes = [
      { f: 659.25, t: 0.0, d: 0.11 },
      { f: 659.25, t: 0.12, d: 0.11 },
      { f: 659.25, t: 0.24, d: 0.18 },
      { f: 783.99, t: 0.44, d: 0.34 },
    ];
    for (const n of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n.f, now + n.t);
      gain.gain.setValueAtTime(0.0001, now + n.t);
      gain.gain.exponentialRampToValueAtTime(0.18, now + n.t + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + n.t + n.d);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now + n.t);
      osc.stop(now + n.t + n.d + 0.03);
    }
    this.playBellShimmer(now, 0.16, 0.35);
    this.playBellShimmer(now + 0.24, 0.14, 0.42);
  }

  public dispose(): void {
    this.disposed = true;
    try {
      if (this.ctx && this.ctx.state !== 'closed') {
        this.ctx.close().catch(() => {});
      }
    } catch {
      // Ignore cleanup errors
    }
    this.ctx = null;
    this.masterGain = null;
  }
}
