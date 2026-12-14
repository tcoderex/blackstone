// Procedural Web Audio API sound effects for Blackstone

class SoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensureCtx(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) {
        this.ctx = new AC();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainVal = 0.14,
  ) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(25, endFreq), now + duration);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playCardHover() {
    this.playTone(520, 660, 0.05, 'sine', 0.04);
  }

  playCardDraw() {
    this.playTone(260, 580, 0.14, 'triangle', 0.08);
  }

  playSummon() {
    this.playTone(130, 52, 0.24, 'sawtooth', 0.16);
    setTimeout(() => this.playTone(390, 585, 0.18, 'sine', 0.09), 40);
  }

  playAttack() {
    this.playTone(180, 48, 0.18, 'sawtooth', 0.18);
    setTimeout(() => this.playTone(90, 38, 0.14, 'square', 0.1), 25);
  }

  playSpell() {
    this.playTone(440, 880, 0.22, 'sine', 0.11);
    setTimeout(() => this.playTone(660, 330, 0.2, 'triangle', 0.08), 55);
  }

  playHeroPower() {
    this.playTone(320, 640, 0.2, 'triangle', 0.12);
  }

  playWeapon() {
    this.playTone(720, 240, 0.22, 'square', 0.11);
  }

  playTurnEnd() {
    this.playTone(349, 261, 0.28, 'triangle', 0.11);
  }

  playButton() {
    this.playTone(480, 360, 0.07, 'sine', 0.07);
  }

  playVictory() {
    const notes = [261.63, 329.63, 392.0, 523.25];
    notes.forEach((n, i) => {
      setTimeout(() => this.playTone(n, n * 1.01, 0.35, 'triangle', 0.13), i * 110);
    });
  }

  playDefeat() {
    const notes = [293.66, 261.63, 220.0, 174.61];
    notes.forEach((n, i) => {
      setTimeout(() => this.playTone(n, n * 0.96, 0.38, 'sawtooth', 0.11), i * 130);
    });
  }
}

export const sound = new SoundEngine();
