/**
 * Audio & Priority Cues Service
 * Implements a Web Audio API synthesized audio controller with distinct tonal frequencies,
 * persistent alerting for high/urgent priority items, and global mute/volume controls.
 */

import { PriorityLevel } from '../types/reminder';

class SoundService {
  private audioCtx: AudioContext | null = null;
  private isMuted: boolean = false;
  private volume: number = 0.8; // 0.0 to 1.0
  private activeLoopOscillators: OscillatorNode[] = [];
  private loopIntervalId: number | null = null;

  constructor() {
    // Lazily init AudioContext upon first user interaction to comply with browser autoplay policies
  }

  private getAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.audioCtx) {
      const AudioContextClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioContextClass) {
        this.audioCtx = new AudioContextClass();
      }
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume();
    }
    return this.audioCtx;
  }

  public setMuted(muted: boolean): void {
    this.isMuted = muted;
    if (muted) {
      this.stopAlarm();
    }
  }

  public getMuted(): boolean {
    return this.isMuted;
  }

  public setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
  }

  public getVolume(): number {
    return this.volume;
  }

  /**
   * Plays a single harmonious chime for standard/medium alerts.
   */
  public playStandardChime(): void {
    if (this.isMuted) return;
    const ctx = this.getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const gainNode = ctx.createGain();
    gainNode.gain.setValueAtTime(this.volume * 0.4, now);
    gainNode.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
    gainNode.connect(ctx.destination);

    // Two-tone bell harmonic (E5 -> B5)
    [659.25, 987.77].forEach((freq, index) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + index * 0.12);
      osc.connect(gainNode);
      osc.start(now + index * 0.12);
      osc.stop(now + 1.2);
    });
  }

  /**
   * Plays a distinct double chime for low/break/water alerts.
   */
  public playGentleChime(): void {
    if (this.isMuted) return;
    const ctx = this.getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const gainNode = ctx.createGain();
    gainNode.gain.setValueAtTime(this.volume * 0.3, now);
    gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.8);
    gainNode.connect(ctx.destination);

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(523.25, now); // C5
    osc.frequency.exponentialRampToValueAtTime(783.99, now + 0.4); // G5
    osc.connect(gainNode);
    osc.start(now);
    osc.stop(now + 0.8);
  }

  /**
   * Starts an attention-demanding pulse for High/Urgent tasks (e.g. Server ON/OFF, Salary).
   * Repeats until dismissed or snoozed.
   */
  public startHighPriorityAlarm(persistent: boolean = true): void {
    if (this.isMuted) return;
    this.stopAlarm(); // Stop any existing loop first

    const playBeepPair = () => {
      const ctx = this.getAudioContext();
      if (!ctx || this.isMuted) return;

      const now = ctx.currentTime;
      const gainNode = ctx.createGain();
      gainNode.gain.setValueAtTime(this.volume * 0.6, now);
      gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.45);
      gainNode.connect(ctx.destination);

      // Alert tone combination (880Hz A5 + 1046.5Hz C6)
      [880, 1046.5].forEach((freq) => {
        const osc = ctx.createOscillator();
        osc.type = 'square';
        osc.frequency.setValueAtTime(freq, now);
        osc.connect(gainNode);
        osc.start(now);
        osc.stop(now + 0.45);
      });
    };

    playBeepPair();

    if (persistent) {
      // Re-trigger every 2.5 seconds until dismissed
      this.loopIntervalId = window.setInterval(() => {
        playBeepPair();
      }, 2500);
    }
  }

  /**
   * Plays two short telephone-style rings for urgent alerts.
   */
  public startUrgentDoubleRing(persistent: boolean = false): void {
    if (this.isMuted) return;
    this.stopAlarm();

    const playDoubleRing = () => {
      const ctx = this.getAudioContext();
      if (!ctx || this.isMuted) return;

      const playRing = (startAt: number) => {
        const gainNode = ctx.createGain();
        gainNode.gain.setValueAtTime(0.001, startAt);
        gainNode.gain.linearRampToValueAtTime(this.volume * 0.55, startAt + 0.02);
        gainNode.gain.setValueAtTime(this.volume * 0.55, startAt + 0.2);
        gainNode.gain.exponentialRampToValueAtTime(0.001, startAt + 0.34);
        gainNode.connect(ctx.destination);

        [440, 480].forEach((frequency) => {
          const oscillator = ctx.createOscillator();
          oscillator.type = 'sine';
          oscillator.frequency.setValueAtTime(frequency, startAt);
          oscillator.connect(gainNode);
          oscillator.start(startAt);
          oscillator.stop(startAt + 0.35);
        });
      };

      const now = ctx.currentTime;
      playRing(now);
      playRing(now + 0.5);
    };

    playDoubleRing();

    if (persistent) {
      this.loopIntervalId = window.setInterval(playDoubleRing, 2500);
    }
  }

  /**
   * Stops any currently playing persistent alarm or chime loop.
   */
  public stopAlarm(): void {
    if (this.loopIntervalId !== null) {
      clearInterval(this.loopIntervalId);
      this.loopIntervalId = null;
    }
    this.activeLoopOscillators.forEach((osc) => {
      try {
        osc.stop();
        osc.disconnect();
      } catch {
        // already stopped
      }
    });
    this.activeLoopOscillators = [];
  }

  /**
   * Alias for playing an alert tone for a given priority level.
   */
  public playAlert(priority: PriorityLevel): void {
    this.triggerForPriority(priority);
  }

  /**
   * Routes sound trigger based on reminder priority.
   */
  public triggerForPriority(priority: PriorityLevel, sticky: boolean = false): void {
    if (priority === 'urgent') {
      this.startUrgentDoubleRing(sticky);
    } else if (priority === 'high') {
      this.startHighPriorityAlarm(sticky);
    } else if (priority === 'medium') {
      this.playStandardChime();
    } else {
      this.playGentleChime();
    }
  }
}

export const soundService = new SoundService();
