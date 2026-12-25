const BGM_SRC = '/assets/aistudio/gears_in_the_red_d3ad1683.mp3';
const STORAGE_ENABLED_KEY = 'xo_arena_bgm_enabled';
const STORAGE_VOLUME_KEY = 'xo_arena_bgm_volume';
const DEFAULT_ENABLED = true;
const DEFAULT_VOLUME = 0.35;

function readSavedEnabled(): boolean {
  if (typeof window === 'undefined') return DEFAULT_ENABLED;
  try {
    const raw = window.localStorage.getItem(STORAGE_ENABLED_KEY);
    if (raw === null) return DEFAULT_ENABLED;
    return raw === 'true';
  } catch {
    return DEFAULT_ENABLED;
  }
}

function readSavedVolume(): number {
  if (typeof window === 'undefined') return DEFAULT_VOLUME;
  try {
    const raw = window.localStorage.getItem(STORAGE_VOLUME_KEY);
    if (raw === null) return DEFAULT_VOLUME;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return DEFAULT_VOLUME;
    return Math.min(1, Math.max(0, parsed));
  } catch {
    return DEFAULT_VOLUME;
  }
}

class BgmEngine {
  private audio: HTMLAudioElement | null = null;
  private enabled: boolean = readSavedEnabled();
  private volume: number = readSavedVolume();
  private unlockAttached: boolean = false;
  private initialized: boolean = false;

  private ensureAudio(): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    if (!this.audio) {
      const el = new Audio(BGM_SRC);
      el.loop = true;
      el.preload = 'auto';
      el.volume = this.enabled ? this.volume : 0;
      this.audio = el;
    }
    return this.audio;
  }

  public init() {
    if (typeof window === 'undefined' || this.initialized) return;
    this.initialized = true;
    this.ensureAudio();
    this.attachAutoplayUnlock();
    this.attachVisibilityHandler();
    if (this.enabled && this.volume > 0) {
      this.tryPlay();
    }
  }

  private attachAutoplayUnlock() {
    if (this.unlockAttached || typeof window === 'undefined') return;
    this.unlockAttached = true;

    const detach = () => {
      window.removeEventListener('touchstart', unlock);
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('click', unlock);
      window.removeEventListener('keydown', unlock);
      this.unlockAttached = false;
    };

    const unlock = () => {
      if (!this.enabled || this.volume <= 0) {
        detach();
        return;
      }
      const el = this.ensureAudio();
      if (!el) return;
      el.volume = this.volume;
      const playPromise = el.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            detach();
          })
          .catch(() => {
            // Keep listeners active until a gesture successfully unlocks playback
          });
      } else {
        detach();
      }
    };

    window.addEventListener('touchstart', unlock, { passive: true });
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('click', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
  }

  private attachVisibilityHandler() {
    if (typeof document === 'undefined') return;
    document.addEventListener('visibilitychange', () => {
      const el = this.audio;
      if (!el) return;
      if (document.hidden) {
        try {
          el.pause();
        } catch {
          // ignore
        }
      } else if (this.enabled && this.volume > 0) {
        this.tryPlay();
      }
    });
  }

  public tryPlay() {
    if (!this.enabled || this.volume <= 0) return;
    const el = this.ensureAudio();
    if (!el) return;
    el.volume = this.volume;
    try {
      const promise = el.play();
      if (promise && typeof promise.catch === 'function') {
        promise.catch(() => {
          this.attachAutoplayUnlock();
        });
      }
    } catch {
      this.attachAutoplayUnlock();
    }
  }

  public pause() {
    if (!this.audio) return;
    try {
      this.audio.pause();
    } catch {
      // ignore
    }
  }

  public getEnabled(): boolean {
    return this.enabled;
  }

  public getVolume(): number {
    return this.volume;
  }

  public setEnabled(enabled: boolean) {
    this.enabled = Boolean(enabled);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(STORAGE_ENABLED_KEY, String(this.enabled));
      } catch {
        // ignore storage restrictions
      }
    }
    const el = this.ensureAudio();
    if (!el) return;
    if (this.enabled && this.volume > 0) {
      el.volume = this.volume;
      this.tryPlay();
    } else {
      this.pause();
    }
  }

  public setVolume(nextVolume: number) {
    const clamped = Math.min(1, Math.max(0, Number.isFinite(nextVolume) ? nextVolume : DEFAULT_VOLUME));
    this.volume = clamped;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(STORAGE_VOLUME_KEY, clamped.toFixed(2));
      } catch {
        // ignore storage restrictions
      }
    }
    const el = this.ensureAudio();
    if (!el) return;
    el.volume = this.enabled ? clamped : 0;
    if (this.enabled) {
      if (clamped <= 0) {
        this.pause();
      } else if (el.paused) {
        this.tryPlay();
      }
    }
  }
}

export const bgm = new BgmEngine();
