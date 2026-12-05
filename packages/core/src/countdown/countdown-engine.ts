import {
  type CountdownState,
  type DailyPrayerTimes,
  PRAYER_ORDER,
  type PrayerKey,
} from '../types.js';

/**
 * Milisaniye cinsinden kalan süreyi SS:DD:SN biçimine dönüştürür.
 */
export function formatRemainingDuration(remainingMs: number): string {
  const safeSeconds = Math.max(0, Math.floor(remainingMs / 1000));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const seconds = safeSeconds % 60;

  return [hours, minutes, seconds]
    .map((unit) => String(unit).padStart(2, '0'))
    .join(':');
}

/**
 * Anlık zamana göre aktif vakti, sıradaki vakti ve kalan süreyi hesaplar.
 * Yatsı geçtikten sonra ertesi günün İmsak vaktini sıradaki vakit olarak belirler.
 */
export function getCountdownState(
  now: Date,
  today: DailyPrayerTimes,
  tomorrow: DailyPrayerTimes,
): CountdownState {
  const nowMs = now.getTime();

  for (let i = 0; i < PRAYER_ORDER.length; i += 1) {
    const key = PRAYER_ORDER[i]!;
    const prayerDate = today.times[key];

    if (nowMs < prayerDate.getTime()) {
      const currentPrayer: PrayerKey | null = i > 0 ? PRAYER_ORDER[i - 1]! : null;
      const remainingMs = Math.max(0, prayerDate.getTime() - nowMs);

      return {
        currentPrayer,
        nextPrayer: key,
        nextPrayerTime: prayerDate,
        remainingMs,
        formattedRemaining: formatRemainingDuration(remainingMs),
      };
    }
  }

  // Yatsı vakti geçilmiştir: aktif vakit Yatsı, sıradaki vakit yarının İmsak vaktidir.
  const nextPrayerTime = tomorrow.times.fajr;
  const remainingMs = Math.max(0, nextPrayerTime.getTime() - nowMs);

  return {
    currentPrayer: 'isha',
    nextPrayer: 'fajr',
    nextPrayerTime,
    remainingMs,
    formattedRemaining: formatRemainingDuration(remainingMs),
  };
}

/**
 * İki ardışık zaman dilimi arasında bir namaz vaktinin tam o anda girip girmediğini tespit eder.
 * Sesli uyarı ve masaüstü bildiriminin her vakit için tek sefer tetiklenmesini sağlar.
 */
export function hasPrayerJustEntered(
  previousNow: Date,
  currentNow: Date,
  today: DailyPrayerTimes,
): PrayerKey | null {
  const prevMs = previousNow.getTime();
  const currMs = currentNow.getTime();

  if (currMs <= prevMs) {
    return null;
  }

  for (const key of PRAYER_ORDER) {
    const targetMs = today.times[key].getTime();
    if (prevMs < targetMs && currMs >= targetMs) {
      return key;
    }
  }

  return null;
}
