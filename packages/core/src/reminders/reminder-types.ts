import type { PrayerKey } from '../types.js';

/**
 * Standart hazır ön hatırlatma süre seçenekleri (dakika).
 */
export const PRESET_REMINDER_MINUTES = [15, 30, 45, 60] as const;

/**
 * Özel dakika girişinin izin verilen alt ve üst sınırları.
 */
export const MIN_REMINDER_MINUTES = 1;
export const MAX_REMINDER_MINUTES = 180;

/**
 * Ön hatırlatma ses davranışı:
 * - soft-chime: Kısa, hafif bildirim tonu (tam ezan sesi çalınmaz)
 * - silent: Yalnızca sessiz masaüstü/tarayıcı bildirimi
 */
export type PreReminderSoundMode = 'soft-chime' | 'silent';

/**
 * Telifsiz yerleşik vakit uyarı / makam ses profilleri.
 */
export type BuiltInToneId = 'adhan-makam' | 'melody-soft' | 'bell-chime';

export const MIN_AUDIO_VOLUME = 0.05;
export const MAX_AUDIO_VOLUME = 1.0;
export const DEFAULT_AUDIO_VOLUME = 0.8;

/**
 * Tek bir vakit için bildirim kuralı.
 */
export interface PrayerReminderRule {
  /** Vakit tam girdiğinde bildirim gönderilsin mi? */
  onTimeEnabled: boolean;
  /** Vakit girmeden / mevcut vakit çıkmadan önce hatırlatma gönderilsin mi? */
  beforeEnabled: boolean;
  /** Kaç dakika önce hatırlatılacağı (1–180 dk) */
  beforeMinutes: number;
}

/**
 * Cuma günü Öğle ezanı öncesi özel hatırlatıcı ayarı.
 */
export interface FridayReminderConfig {
  enabled: boolean;
  beforeMinutes: number;
}

/**
 * Tüm hatırlatıcı ve bildirim ayarlarının kalıcı veri modeli.
 */
export interface ReminderSettings {
  /** Tam vakit girdiğinde ana ezan/vakit sesi çalsın mı? */
  onTimeSoundEnabled: boolean;
  /** Ön hatırlatmalarda ses tercihi */
  preReminderSoundMode: PreReminderSoundMode;
  /** Genel ses seviyesi (0.05 - 1.0) */
  volume: number;
  /** Özel ezan seçili değilken kullanılacak yerleşik ses profili */
  builtInTone: BuiltInToneId;
  /** Vakit bazlı bireysel kurallar */
  perPrayer: Record<PrayerKey, PrayerReminderRule>;
  /** Cuma namazı özel hatırlatıcısı */
  fridayReminder: FridayReminderConfig;
  /** Ana ekranda kerahat vakti uyarısı ve aralıkları gösterilsin mi? */
  showKerahatIndicator: boolean;
}

/**
 * Tetiklenen bildirimin türü.
 */
export type ReminderKind = 'on-time' | 'pre-prayer' | 'pre-sunrise' | 'friday-jumuah';

/**
 * Tetiklenen bildirimde çalınacak ses aksiyonu.
 */
export type ReminderAudioAction = 'full-adhan' | 'soft-chime' | 'none';

/**
 * Zamanlayıcı tarafından üretilen tekil bildirim olayı.
 */
export interface ReminderEvent {
  /** Aynı bildirimin iki kez tetiklenmesini önleyen benzersiz kimlik */
  id: string;
  kind: ReminderKind;
  prayer: PrayerKey;
  title: string;
  body: string;
  audio: ReminderAudioAction;
  targetTime: Date;
}

/**
 * Gün içindeki 3 klasik kerahat vakti türü.
 */
export type KerahatType = 'after-sunrise' | 'before-dhuhr' | 'before-maghrib';

/**
 * Bir kerahat vaktinin başlangıç/bitiş aralığı ve bilgilendirme metni.
 */
export interface KerahatWindow {
  type: KerahatType;
  label: string;
  description: string;
  start: Date;
  end: Date;
}

/**
 * İçinde bulunulan aktif kerahat vakti bilgisi.
 */
export interface ActiveKerahatState {
  window: KerahatWindow;
  remainingMinutes: number;
}
