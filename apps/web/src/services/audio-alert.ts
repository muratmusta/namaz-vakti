import { type BuiltInToneId, clampAudioVolume } from '@namaz-vakti/core';
import {
  clearCustomAudioFromDb,
  loadCustomAudioFromDb,
  saveCustomAudioToDb,
} from './custom-audio-store';

export interface MainAlertPlayOptions {
  volume?: number;
  builtInTone?: BuiltInToneId;
}

export interface SoftPreReminderOptions {
  volume?: number;
}

interface SynthNote {
  frequency: number;
  delaySec: number;
  durationSec: number;
  peakGain: number;
  wave?: OscillatorType;
}

const BUILT_IN_TONES: Record<BuiltInToneId, ReadonlyArray<SynthNote>> = {
  // Hicaz / Rast esintili 6 notalı dingin manevi makam dizisi (telifsiz)
  'adhan-makam': [
    { frequency: 293.66, delaySec: 0, durationSec: 0.72, peakGain: 0.17, wave: 'triangle' }, // D4
    { frequency: 349.23, delaySec: 0.58, durationSec: 0.62, peakGain: 0.18, wave: 'triangle' }, // F4
    { frequency: 415.3, delaySec: 1.08, durationSec: 0.75, peakGain: 0.2, wave: 'sine' }, // G#4
    { frequency: 440.0, delaySec: 1.65, durationSec: 0.9, peakGain: 0.21, wave: 'sine' }, // A4
    { frequency: 415.3, delaySec: 2.32, durationSec: 0.65, peakGain: 0.17, wave: 'sine' }, // G#4
    { frequency: 349.23, delaySec: 2.82, durationSec: 0.95, peakGain: 0.16, wave: 'triangle' }, // F4
  ],
  // Huzurlu üçlü akor (C5 - E5 - G5)
  'melody-soft': [
    { frequency: 523.25, delaySec: 0, durationSec: 0.9, peakGain: 0.18, wave: 'sine' },
    { frequency: 659.25, delaySec: 0.28, durationSec: 0.9, peakGain: 0.18, wave: 'sine' },
    { frequency: 783.99, delaySec: 0.56, durationSec: 0.95, peakGain: 0.18, wave: 'sine' },
  ],
  // Berrak kristal çan ikazı
  'bell-chime': [
    { frequency: 659.25, delaySec: 0, durationSec: 0.55, peakGain: 0.16, wave: 'sine' },
    { frequency: 987.77, delaySec: 0.22, durationSec: 0.85, peakGain: 0.15, wave: 'sine' },
  ],
};

/**
 * Kalıcı IndexedDB özel ezan desteği, ses seviyesi (%5–%100) ve 3 yerleşik telifsiz
 * makam/ton profiline sahip sesli uyarı servisi.
 */
export class AudioAlertService {
  private audioElement: HTMLAudioElement | null = null;
  private customAudioUrl: string | null = null;
  private customFileName: string | null = null;
  private audioContext: AudioContext | null = null;

  /**
   * Uygulama başlangıcında IndexedDB'de kayıtlı özel ezan dosyası varsa geri yükler.
   */
  async initFromStorage(): Promise<string | null> {
    const stored = await loadCustomAudioFromDb();
    if (!stored) {
      return null;
    }
    if (this.customAudioUrl) {
      URL.revokeObjectURL(this.customAudioUrl);
    }
    this.customAudioUrl = stored.blobUrl;
    this.customFileName = stored.fileName;
    return stored.fileName;
  }

  /**
   * Kullanıcının yerel diskten seçtiği .mp3/.wav/.ogg dosyasını IndexedDB'ye kalıcı olarak kaydeder.
   */
  async setCustomAudioFile(file: File): Promise<string> {
    this.stop();
    const prevUrl = this.customAudioUrl;

    try {
      const saved = await saveCustomAudioToDb(file);
      if (prevUrl) {
        URL.revokeObjectURL(prevUrl);
      }
      this.customAudioUrl = saved.blobUrl;
      this.customFileName = saved.fileName;
      return saved.fileName;
    } catch {
      // IndexedDB yazılamazsa oturum içi geçici oynatmaya güvenli düşüş
      if (prevUrl) {
        URL.revokeObjectURL(prevUrl);
      }
      this.customAudioUrl = URL.createObjectURL(file);
      this.customFileName = file.name;
      return file.name;
    }
  }

  async clearCustomAudio(): Promise<void> {
    this.stop();
    if (this.customAudioUrl) {
      URL.revokeObjectURL(this.customAudioUrl);
      this.customAudioUrl = null;
    }
    this.customFileName = null;
    await clearCustomAudioFromDb();
  }

  getCustomFileName(): string | null {
    return this.customFileName;
  }

  /**
   * Çalan sesi durdurur.
   */
  stop(): void {
    if (this.audioElement) {
      this.audioElement.pause();
      this.audioElement.currentTime = 0;
      this.audioElement = null;
    }
  }

  async play(options?: MainAlertPlayOptions): Promise<{ ok: boolean; error?: string }> {
    return this.playMainAlert(options);
  }

  /**
   * Tam vakit girdiğinde çalar: Özel ezan dosyası varsa onu, yoksa seçili yerleşik tonu çalar.
   */
  async playMainAlert(
    options: MainAlertPlayOptions = {},
  ): Promise<{ ok: boolean; error?: string }> {
    this.stop();
    const safeVolume = clampAudioVolume(options.volume ?? 0.8);

    if (this.customAudioUrl) {
      try {
        const audio = new Audio(this.customAudioUrl);
        audio.volume = safeVolume;
        this.audioElement = audio;
        await audio.play();
        return { ok: true };
      } catch (error) {
        const detail = error instanceof Error ? error.message : String(error);
        return { ok: false, error: `Özel ses dosyası oynatılamadı: ${detail}` };
      }
    }

    const toneId = options.builtInTone ?? 'adhan-makam';
    const pattern = BUILT_IN_TONES[toneId] ?? BUILT_IN_TONES['adhan-makam'];
    return this.playSynthPattern(pattern, safeVolume);
  }

  /**
   * Ön hatırlatma (ör. 15/30/45/60 dk kala) için kısa ve nazik çift tonlu uyarı sesi çalar.
   * Özel ezan dosyasını kasıtlı olarak çalmaz.
   */
  async playSoftPreReminder(
    options: SoftPreReminderOptions = {},
  ): Promise<{ ok: boolean; error?: string }> {
    const safeVolume = clampAudioVolume(options.volume ?? 0.8);
    return this.playSynthPattern(
      [
        { frequency: 880.0, delaySec: 0, durationSec: 0.22, peakGain: 0.12, wave: 'sine' },
        { frequency: 1174.66, delaySec: 0.16, durationSec: 0.28, peakGain: 0.11, wave: 'sine' },
      ],
      safeVolume,
    );
  }

  private async playSynthPattern(
    notes: ReadonlyArray<SynthNote>,
    volumeScale: number,
  ): Promise<{ ok: boolean; error?: string }> {
    try {
      const AudioCtx = window.AudioContext;
      if (!AudioCtx) {
        return { ok: false, error: 'Web Audio API bu ortamda desteklenmiyor.' };
      }

      if (!this.audioContext || this.audioContext.state === 'closed') {
        this.audioContext = new AudioCtx();
      }
      if (this.audioContext.state === 'suspended') {
        await this.audioContext.resume();
      }

      const ctx = this.audioContext;
      const baseStart = ctx.currentTime + 0.03;

      notes.forEach((note) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const noteStart = baseStart + note.delaySec;
        const scaledPeak = Math.max(0.005, note.peakGain * volumeScale);

        osc.type = note.wave ?? 'sine';
        osc.frequency.setValueAtTime(note.frequency, noteStart);

        gain.gain.setValueAtTime(0.0001, noteStart);
        gain.gain.exponentialRampToValueAtTime(scaledPeak, noteStart + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.0001, noteStart + note.durationSec);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(noteStart);
        osc.stop(noteStart + note.durationSec + 0.05);
      });

      return { ok: true };
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      return { ok: false, error: `Sesli uyarı çalınamadı: ${detail}` };
    }
  }
}

export const audioAlertService = new AudioAlertService();
