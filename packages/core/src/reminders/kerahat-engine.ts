import type { DailyPrayerTimes } from '../types.js';
import type { ActiveKerahatState, KerahatWindow } from './reminder-types.js';

const MINUTE_MS = 60_000;

/**
 * Diyanet İşleri Başkanlığı standartlarına göre kerahat süreleri (dakika).
 */
export const SUNRISE_KERAHAT_MINUTES = 45;
export const ISTIVA_KERAHAT_MINUTES = 15;
export const MAGHRIB_KERAHAT_MINUTES = 45;

/**
 * Verilen gün için 3 klasik kerahat vakti aralığını hesaplar:
 * 1. Güneş doğuşu sonrası (45 dk)
 * 2. Öğle öncesi istiva vakti (15 dk)
 * 3. Akşam öncesi güneş batışı (45 dk)
 */
export function getKerahatWindows(today: DailyPrayerTimes): KerahatWindow[] {
  const sunriseStart = new Date(today.times.sunrise.getTime());
  const sunriseEnd = new Date(sunriseStart.getTime() + SUNRISE_KERAHAT_MINUTES * MINUTE_MS);

  const dhuhrEnd = new Date(today.times.dhuhr.getTime());
  const dhuhrStart = new Date(dhuhrEnd.getTime() - ISTIVA_KERAHAT_MINUTES * MINUTE_MS);

  const maghribEnd = new Date(today.times.maghrib.getTime());
  const maghribStart = new Date(maghribEnd.getTime() - MAGHRIB_KERAHAT_MINUTES * MINUTE_MS);

  return [
    {
      type: 'after-sunrise',
      label: 'Güneş Doğuşu Sonrası',
      description: 'Güneş doğduktan sonraki 45 dakika içinde nafile namaz kılınmaz.',
      start: sunriseStart,
      end: sunriseEnd,
    },
    {
      type: 'before-dhuhr',
      label: 'İstiva (Öğle Öncesi)',
      description: 'Güneş tam tepe noktasındayken Öğle ezanına kadar namaz kılınmaz.',
      start: dhuhrStart,
      end: dhuhrEnd,
    },
    {
      type: 'before-maghrib',
      label: 'Güneş Batışı Öncesi',
      description:
        'Akşam ezanından önceki 45 dakikada nafile namaz kılınmaz (yalnızca o günün İkindi farzı eda edilebilir).',
      start: maghribStart,
      end: maghribEnd,
    },
  ];
}

/**
 * Verilen an bir kerahat vaktinin içindeyse aktif kerahat durumunu ve kalan dakikayı döner.
 */
export function getActiveKerahat(now: Date, today: DailyPrayerTimes): ActiveKerahatState | null {
  const nowMs = now.getTime();
  const windows = getKerahatWindows(today);

  for (const window of windows) {
    const startMs = window.start.getTime();
    const endMs = window.end.getTime();

    if (nowMs >= startMs && nowMs < endMs) {
      const remainingMinutes = Math.max(1, Math.ceil((endMs - nowMs) / MINUTE_MS));
      return { window, remainingMinutes };
    }
  }

  return null;
}
