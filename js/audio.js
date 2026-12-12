// Procedural Web Audio API Sound Effects
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return !this.muted;
  }

  playTone(freq, endFreq, duration, type = 'sawtooth', gainVal = 0.12) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);

    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  playGunshot(weaponId) {
    if (weaponId === 'pistol') {
      this.playTone(520, 90, 0.09, 'square', 0.11);
    } else if (weaponId === 'uzi') {
      this.playTone(680, 140, 0.06, 'sawtooth', 0.09);
    } else if (weaponId === 'shotgun') {
      this.playTone(240, 45, 0.22, 'sawtooth', 0.18);
    } else if (weaponId === 'rpg') {
      this.playTone(190, 60, 0.35, 'triangle', 0.16);
    }
  }

  playExplosion() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const bufferSize = this.ctx.sampleRate * 0.45;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.3));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.exponentialRampToValueAtTime(60, now + 0.45);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.45);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    noise.start(now);
  }

  playHit() {
    this.playTone(165, 55, 0.16, 'sawtooth', 0.22);
  }

  playWasted() {
    this.playTone(300, 70, 0.55, 'sawtooth', 0.22);
  }

  playPagerBeep() {
    this.playTone(1320, 1320, 0.08, 'square', 0.08);
    setTimeout(() => this.playTone(1760, 1760, 0.12, 'square', 0.08), 100);
  }

  playCash() {
    this.playTone(880, 880, 0.08, 'sine', 0.12);
    setTimeout(() => this.playTone(1320, 1320, 0.16, 'sine', 0.14), 85);
  }

  playHorn() {
    this.playTone(340, 330, 0.22, 'sawtooth', 0.08);
  }
}

window.SFX = new SoundEngine();
