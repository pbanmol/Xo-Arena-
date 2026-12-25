class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private unlocked: boolean = false;
  public enabled: boolean = true;

  constructor() {
    if (typeof window !== 'undefined') {
      const detach = () => {
        window.removeEventListener('touchstart', unlockHandler);
        window.removeEventListener('pointerdown', unlockHandler);
        window.removeEventListener('click', unlockHandler);
      };
      const unlockHandler = () => {
        this.unlock();
        if (this.unlocked && this.ctx && this.ctx.state === 'running') {
          detach();
        }
      };
      window.addEventListener('touchstart', unlockHandler, { passive: true });
      window.addEventListener('pointerdown', unlockHandler, { passive: true });
      window.addEventListener('click', unlockHandler, { passive: true });
    }
  }

  private init(): { ctx: AudioContext; out: AudioNode } | null {
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioContextClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextClass) return null;

      this.ctx = new AudioContextClass();

      // Master loudness & soft limiter bus so mobile phone speakers sound loud, punchy & crisp
      const master = this.ctx.createGain();
      master.gain.setValueAtTime(1.15, this.ctx.currentTime);

      try {
        const compressor = this.ctx.createDynamicsCompressor();
        compressor.threshold.setValueAtTime(-14, this.ctx.currentTime);
        compressor.knee.setValueAtTime(14, this.ctx.currentTime);
        compressor.ratio.setValueAtTime(6, this.ctx.currentTime);
        compressor.attack.setValueAtTime(0.003, this.ctx.currentTime);
        compressor.release.setValueAtTime(0.12, this.ctx.currentTime);
        master.connect(compressor);
        compressor.connect(this.ctx.destination);
      } catch {
        master.connect(this.ctx.destination);
      }

      this.masterGain = master;
    }

    return {
      ctx: this.ctx,
      out: this.masterGain || this.ctx.destination
    };
  }

  public unlock() {
    if (this.unlocked && this.ctx && this.ctx.state === 'running') return;
    const engine = this.init();
    if (!engine) return;
    const { ctx } = engine;
    try {
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      // Play a 1-sample silent buffer to unlock iOS Safari / WKWebView WebAudio reliably
      const buffer = ctx.createBuffer(1, 1, 22050);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.start(0);
      this.unlocked = true;
    } catch {
      // Ignore unlock failures on restricted contexts
    }
  }

  private withReadyContext(fn: (ctx: AudioContext, out: AudioNode) => void) {
    if (!this.enabled) return;
    const engine = this.init();
    if (!engine) return;
    const { ctx, out } = engine;

    if (ctx.state === 'suspended') {
      ctx
        .resume()
        .then(() => fn(ctx, out))
        .catch(() => {});
      return;
    }

    fn(ctx, out);
  }

  private scheduleNote(
    ctx: AudioContext,
    out: AudioNode,
    freqStart: number,
    freqEnd: number | null,
    type: OscillatorType,
    duration: number,
    gainVal: number,
    delaySec: number = 0
  ) {
    try {
      const startTime = ctx.currentTime + delaySec;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, startTime);
      if (freqEnd !== null && freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), startTime + duration * 0.85);
      }

      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(gainVal, startTime + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);

      osc.connect(gain);
      gain.connect(out);
      osc.start(startTime);
      osc.stop(startTime + duration + 0.02);
    } catch {
      // Audio autoplay policy or not supported
    }
  }

  public playTone(
    freq: number,
    type: OscillatorType = 'triangle',
    duration: number = 0.12,
    gainVal: number = 0.55,
    delaySec: number = 0
  ) {
    this.withReadyContext((ctx, out) => {
      this.scheduleNote(ctx, out, freq, null, type, duration, gainVal, delaySec);
    });
  }

  /** Punchy, distinct arcade move sounds for X and O (clearly audible on phone speakers) */
  public playMove(player: 'X' | 'O') {
    this.withReadyContext((ctx, out) => {
      if (player === 'X') {
        // Crisp bright upward pop + harmonic chime
        this.scheduleNote(ctx, out, 360, 780, 'triangle', 0.095, 0.72, 0);
        this.scheduleNote(ctx, out, 1046.5, 1174.66, 'sine', 0.16, 0.52, 0.015);
      } else {
        // Warm punchy downward tok + resonant body
        this.scheduleNote(ctx, out, 540, 290, 'triangle', 0.11, 0.74, 0);
        this.scheduleNote(ctx, out, 659.25, 523.25, 'sine', 0.16, 0.5, 0.018);
      }
    });
  }

  /** Tactile UI button click */
  public playClick() {
    this.withReadyContext((ctx, out) => {
      this.scheduleNote(ctx, out, 960, 520, 'triangle', 0.055, 0.45, 0);
    });
  }

  /** Distinct futuristic radar-start chime when clicking Quick Matchmaking */
  public playMatchmakingStart() {
    this.withReadyContext((ctx, out) => {
      this.scheduleNote(ctx, out, 523.25, null, 'triangle', 0.14, 0.62, 0);
      this.scheduleNote(ctx, out, 659.25, null, 'triangle', 0.14, 0.66, 0.085);
      this.scheduleNote(ctx, out, 880, 987.77, 'sine', 0.24, 0.7, 0.17);
    });
  }

  /** Alert when a challenge is sent */
  public playChallengeSent() {
    this.withReadyContext((ctx, out) => {
      this.scheduleNote(ctx, out, 587.33, null, 'triangle', 0.12, 0.6, 0);
      this.scheduleNote(ctx, out, 880, null, 'sine', 0.2, 0.66, 0.095);
    });
  }

  /** Urgent ring when an incoming challenge arrives */
  public playChallengeReceived() {
    this.withReadyContext((ctx, out) => {
      this.scheduleNote(ctx, out, 783.99, null, 'triangle', 0.13, 0.68, 0);
      this.scheduleNote(ctx, out, 1046.5, null, 'triangle', 0.16, 0.72, 0.11);
      this.scheduleNote(ctx, out, 783.99, null, 'sine', 0.14, 0.62, 0.23);
      this.scheduleNote(ctx, out, 1046.5, null, 'sine', 0.22, 0.72, 0.34);
    });
  }

  /** Rewarding match-joined fanfare */
  public playJoin() {
    this.withReadyContext((ctx, out) => {
      this.scheduleNote(ctx, out, 523.25, null, 'triangle', 0.13, 0.65, 0);
      this.scheduleNote(ctx, out, 659.25, null, 'triangle', 0.14, 0.68, 0.075);
      this.scheduleNote(ctx, out, 783.99, null, 'triangle', 0.16, 0.72, 0.15);
      this.scheduleNote(ctx, out, 1046.5, null, 'triangle', 0.28, 0.78, 0.225);
      this.scheduleNote(ctx, out, 1318.5, null, 'sine', 0.3, 0.45, 0.24);
    });
  }

  /** Celebratory uplifting rising chord/chime (~1.5s, 100% offline Web Audio API) */
  public playWin() {
    this.withReadyContext((ctx, out) => {
      const now = ctx.currentTime;

      const scheduleFilteredTone = (
        freq: number,
        type: OscillatorType,
        startOffset: number,
        duration: number,
        peakGain: number,
        filterCutoff: number
      ) => {
        try {
          const t0 = now + startOffset;
          const osc = ctx.createOscillator();
          const filter = ctx.createBiquadFilter();
          const gain = ctx.createGain();

          osc.type = type;
          osc.frequency.setValueAtTime(freq, t0);

          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(filterCutoff, t0);
          filter.frequency.exponentialRampToValueAtTime(Math.max(400, filterCutoff * 0.45), t0 + duration);

          gain.gain.setValueAtTime(0.0001, t0);
          gain.gain.linearRampToValueAtTime(peakGain, t0 + 0.015);
          gain.gain.exponentialRampToValueAtTime(0.0008, t0 + duration);

          osc.connect(filter);
          filter.connect(gain);
          gain.connect(out);
          osc.start(t0);
          osc.stop(t0 + duration + 0.03);
        } catch {
          // ignore
        }
      };

      // Rising celebratory arpeggio
      const arpeggio = [
        { freq: 523.25, delay: 0.0, dur: 0.28, gain: 0.45 },   // C5
        { freq: 659.25, delay: 0.09, dur: 0.30, gain: 0.48 },  // E5
        { freq: 783.99, delay: 0.18, dur: 0.34, gain: 0.50 },  // G5
        { freq: 987.77, delay: 0.27, dur: 0.38, gain: 0.42 },  // B5
        { freq: 1046.5, delay: 0.36, dur: 1.15, gain: 0.54 }   // C6 peak
      ];
      arpeggio.forEach((n) => {
        scheduleFilteredTone(n.freq, 'triangle', n.delay, n.dur, n.gain, 3600);
        scheduleFilteredTone(n.freq * 2, 'sine', n.delay + 0.01, n.dur * 0.8, n.gain * 0.18, 4800);
      });

      // Warm sustained victory major chord shimmer out to ~1.52s
      const chord = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      chord.forEach((freq, i) => {
        scheduleFilteredTone(freq, 'sine', 0.38 + i * 0.02, 1.12, 0.28 - i * 0.025, 3400);
      });
    });
  }

  public playWinSound() {
    this.playWin();
  }

  /** Smooth low double-tone descending "dun-dun" game-over sound (~1.2s, muted synth) */
  public playLoss() {
    this.withReadyContext((ctx, out) => {
      const now = ctx.currentTime;

      const scheduleMutedThud = (
        freqStart: number,
        freqEnd: number,
        startOffset: number,
        duration: number,
        peakGain: number,
        cutoff: number
      ) => {
        try {
          const t0 = now + startOffset;
          const osc = ctx.createOscillator();
          const sub = ctx.createOscillator();
          const filter = ctx.createBiquadFilter();
          const gain = ctx.createGain();

          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(freqStart, t0);
          osc.frequency.exponentialRampToValueAtTime(Math.max(55, freqEnd), t0 + duration * 0.9);

          sub.type = 'triangle';
          sub.frequency.setValueAtTime(freqStart * 0.5, t0);
          sub.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd * 0.5), t0 + duration * 0.9);

          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(cutoff, t0);
          filter.frequency.exponentialRampToValueAtTime(140, t0 + duration);
          filter.Q.setValueAtTime(1.2, t0);

          gain.gain.setValueAtTime(0.0001, t0);
          gain.gain.linearRampToValueAtTime(peakGain, t0 + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.0008, t0 + duration);

          osc.connect(filter);
          sub.connect(filter);
          filter.connect(gain);
          gain.connect(out);
          osc.start(t0);
          sub.start(t0);
          osc.stop(t0 + duration + 0.04);
          sub.stop(t0 + duration + 0.04);
        } catch {
          // ignore
        }
      };

      // First low muted note ("dun")
      scheduleMutedThud(196.0, 164.81, 0.0, 0.42, 0.48, 460);
      // Second deeper descending muted note ("duuun") finishing at ~1.2s
      scheduleMutedThud(155.56, 110.0, 0.36, 0.84, 0.54, 340);
    });
  }

  public playLoseSound() {
    this.playLoss();
  }

  /** Clean, balanced, neutral two-note chime/pluck (~1.2s) */
  public playDraw() {
    this.withReadyContext((ctx, out) => {
      const now = ctx.currentTime;

      const schedulePluck = (
        freq: number,
        startOffset: number,
        duration: number,
        peakGain: number
      ) => {
        try {
          const t0 = now + startOffset;
          const body = ctx.createOscillator();
          const shimmer = ctx.createOscillator();
          const gain = ctx.createGain();
          const filter = ctx.createBiquadFilter();

          body.type = 'sine';
          body.frequency.setValueAtTime(freq, t0);

          shimmer.type = 'triangle';
          shimmer.frequency.setValueAtTime(freq * 2, t0);

          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(2200, t0);
          filter.frequency.exponentialRampToValueAtTime(600, t0 + duration);

          const shimmerGain = ctx.createGain();
          shimmerGain.gain.setValueAtTime(0.18, t0);
          shimmerGain.gain.exponentialRampToValueAtTime(0.001, t0 + duration * 0.45);

          gain.gain.setValueAtTime(0.0001, t0);
          gain.gain.linearRampToValueAtTime(peakGain, t0 + 0.012);
          gain.gain.exponentialRampToValueAtTime(0.0008, t0 + duration);

          body.connect(filter);
          shimmer.connect(shimmerGain);
          shimmerGain.connect(filter);
          filter.connect(gain);
          gain.connect(out);

          body.start(t0);
          shimmer.start(t0);
          body.stop(t0 + duration + 0.03);
          shimmer.stop(t0 + duration + 0.03);
        } catch {
          // ignore
        }
      };

      // Neutral, balanced two-note chime (A4 -> D5 open neutral interval, resolving smoothly to ~1.2s)
      schedulePluck(440.0, 0.0, 0.56, 0.50);
      schedulePluck(587.33, 0.25, 0.95, 0.44);
    });
  }

  public playDrawSound() {
    this.playDraw();
  }

  /** Clear alert sound when opponent disconnects / goes offline */
  public playDisconnect() {
    this.withReadyContext((ctx, out) => {
      this.scheduleNote(ctx, out, 740, 440, 'triangle', 0.16, 0.74, 0);
      this.scheduleNote(ctx, out, 622.25, 349.23, 'triangle', 0.24, 0.76, 0.18);
    });
  }
}

export const sound = new SoundEngine();
