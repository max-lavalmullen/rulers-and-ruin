// ============================================================================
// Procedural Cozy Web Audio Sound Engine
// Cute marimba, wooden clicks, coin clinks, tiny horns, and gentle harp chords
// ============================================================================

export type SoundEffect =
  | 'click'
  | 'page'
  | 'coin'
  | 'build'
  | 'march'
  | 'battle'
  | 'war'
  | 'peace'
  | 'event'
  | 'advance';

class CozySoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private volume = 0.28;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    delay = 0,
    gainScale = 1,
    endFreq?: number
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }

    const peak = Math.max(0.001, this.volume * gainScale);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public play(effect: SoundEffect): void {
    if (this.muted) return;
    switch (effect) {
      case 'click':
        // Cute soft wooden marimba pop
        this.playTone(540, 0.07, 'sine', 0, 0.55, 620);
        break;
      case 'page':
        // Gentle paper rustle / soft flute blip
        this.playTone(420, 0.06, 'triangle', 0, 0.4, 520);
        this.playTone(620, 0.08, 'sine', 0.03, 0.3, 580);
        break;
      case 'coin':
        // Cheerful dual coin clink
        this.playTone(1320, 0.11, 'sine', 0, 0.45);
        this.playTone(1760, 0.18, 'sine', 0.065, 0.5);
        break;
      case 'build':
        // Warm wooden hammer tap + ascending marimba chime
        this.playTone(220, 0.08, 'triangle', 0, 0.7, 150);
        this.playTone(523.25, 0.14, 'triangle', 0.07, 0.55);
        this.playTone(659.25, 0.18, 'sine', 0.14, 0.5);
        break;
      case 'march':
        // Playful toy drum double-tap
        this.playTone(155, 0.09, 'sine', 0, 0.75, 95);
        this.playTone(170, 0.11, 'sine', 0.11, 0.65, 105);
        break;
      case 'battle':
        // Crisp toy sword clash + drum
        this.playTone(140, 0.12, 'triangle', 0, 0.7, 85);
        this.playTone(980, 0.1, 'sawtooth', 0.03, 0.2, 680);
        break;
      case 'war':
        // Storybook brass horn fifth
        this.playTone(293.66, 0.24, 'sawtooth', 0, 0.35);
        this.playTone(440.0, 0.38, 'sawtooth', 0.16, 0.4);
        break;
      case 'peace':
        // Warm major triad harp arpeggio
        this.playTone(523.25, 0.28, 'triangle', 0, 0.5);
        this.playTone(659.25, 0.3, 'triangle', 0.09, 0.5);
        this.playTone(783.99, 0.36, 'sine', 0.18, 0.55);
        this.playTone(1046.5, 0.45, 'sine', 0.27, 0.45);
        break;
      case 'event':
        // Cozy medieval lute chime
        this.playTone(587.33, 0.22, 'triangle', 0, 0.48);
        this.playTone(739.99, 0.26, 'triangle', 0.11, 0.45);
        break;
      case 'advance':
        // Sparkly discovery chord
        this.playTone(440, 0.2, 'sine', 0, 0.45);
        this.playTone(554.37, 0.24, 'sine', 0.08, 0.45);
        this.playTone(659.25, 0.28, 'triangle', 0.16, 0.5);
        this.playTone(880, 0.42, 'sine', 0.24, 0.55);
        break;
    }
  }
}

export const soundEngine = new CozySoundEngine();
