import { type DailyPrayerTimes, PRAYER_ORDER } from '../types.js';

/**
 * Günün 6 atmosferik gökyüzü evresi (dinamik renk teması için).
 */
export type SkyPhase = 'dawn' | 'morning' | 'noon' | 'afternoon' | 'dusk' | 'night';

export const SKY_PHASE_LABELS_TR: Record<SkyPhase, string> = {
  dawn: 'Seher Vakti',
  morning: 'Kuşluk Vakti',
  noon: 'Öğle Vakti',
  afternoon: 'İkindi Vakti',
  dusk: 'Akşam Alacakaranlığı',
  night: 'Gece Vakti',
};

/**
 * Canlı Güneş & Ay Yörüngesi (Solar Arc) ve vakit içi ilerleme durumu.
 */
export interface CelestialArcState {
  phase: SkyPhase;
  phaseLabel: string;
  celestialBody: 'sun' | 'moon';
  /** Gündüz Güneş, gece Hilal yörüngesindeki [0..1] ilerleme oranı */
  arcProgress: number;
  arcStartLabel: string;
  arcStartTime: Date;
  arcEndLabel: string;
  arcEndTime: Date;
  /** İçinde bulunulan vaktin bir sonraki vakte kadar olan [0..1] tamamlanma oranı */
  prayerWindowProgress: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function clamp01(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.min(1, Math.max(0, value));
}

function computeProgress(nowMs: number, startMs: number, endMs: number): number {
  const span = endMs - startMs;
  if (span <= 0) {
    return 0;
  }
  return clamp01((nowMs - startMs) / span);
}

/**
 * Anlık saate göre günün 6 gökyüzü evresinden hangisinde bulunulduğunu belirler.
 */
export function getSkyPhase(now: Date, today: DailyPrayerTimes): SkyPhase {
  const nowMs = now.getTime();
  const t = today.times;

  if (nowMs < t.fajr.getTime() || nowMs >= t.isha.getTime()) {
    return 'night';
  }
  if (nowMs < t.sunrise.getTime()) {
    return 'dawn';
  }
  if (nowMs < t.dhuhr.getTime()) {
    return 'morning';
  }
  if (nowMs < t.asr.getTime()) {
    return 'noon';
  }
  if (nowMs < t.maghrib.getTime()) {
    return 'afternoon';
  }
  return 'dusk';
}

/**
 * İçinde bulunulan vaktin başlangıcından sıradaki vakte kadar geçen oransal ilerlemeyi hesaplar.
 */
function computePrayerWindowProgress(
  nowMs: number,
  today: DailyPrayerTimes,
  tomorrow: DailyPrayerTimes,
  yesterday?: DailyPrayerTimes,
): number {
  const fajrMs = today.times.fajr.getTime();

  // İmsak öncesi gece: Dünün Yatsı vaktinden bugünün İmsak vaktine kadar
  if (nowMs < fajrMs) {
    const prevIshaMs = yesterday
      ? yesterday.times.isha.getTime()
      : today.times.isha.getTime() - DAY_MS;
    return computeProgress(nowMs, prevIshaMs, fajrMs);
  }

  for (let i = 0; i < PRAYER_ORDER.length - 1; i += 1) {
    const startKey = PRAYER_ORDER[i]!;
    const endKey = PRAYER_ORDER[i + 1]!;
    const startMs = today.times[startKey].getTime();
    const endMs = today.times[endKey].getTime();
    if (nowMs >= startMs && nowMs < endMs) {
      return computeProgress(nowMs, startMs, endMs);
    }
  }

  // Yatsı sonrası: Bugünün Yatsı vaktinden yarının İmsak vaktine kadar
  const ishaMs = today.times.isha.getTime();
  const nextFajrMs = tomorrow.times.fajr.getTime();
  return computeProgress(nowMs, ishaMs, nextFajrMs);
}

/**
 * Güneş/Ay yörünge yayının (Solar Arc) anlık ilerlemesini ve gökyüzü evresini hesaplar.
 * - Gündüz (Güneş → Akşam): Güneş soldaki ufuktan doğup sağdaki ufukta batar.
 * - Gece (Akşam → Ertesi Güneş): Parlayan Hilal gece yayı boyunca ilerler.
 */
export function getCelestialArcState(
  now: Date,
  today: DailyPrayerTimes,
  tomorrow: DailyPrayerTimes,
  yesterday?: DailyPrayerTimes,
): CelestialArcState {
  const nowMs = now.getTime();
  const phase = getSkyPhase(now, today);
  const phaseLabel = SKY_PHASE_LABELS_TR[phase];

  const sunriseMs = today.times.sunrise.getTime();
  const maghribMs = today.times.maghrib.getTime();
  const prayerWindowProgress = computePrayerWindowProgress(nowMs, today, tomorrow, yesterday);

  // Gündüz dilimi: Güneş doğuşu ile batışı arası
  if (nowMs >= sunriseMs && nowMs < maghribMs) {
    return {
      phase,
      phaseLabel,
      celestialBody: 'sun',
      arcProgress: computeProgress(nowMs, sunriseMs, maghribMs),
      arcStartLabel: 'Güneş',
      arcStartTime: today.times.sunrise,
      arcEndLabel: 'Akşam',
      arcEndTime: today.times.maghrib,
      prayerWindowProgress,
    };
  }

  // Gece dilimi 1: Bugünün Akşam vaktinden yarının Güneş doğuşuna kadar
  if (nowMs >= maghribMs) {
    const nextSunrise = tomorrow.times.sunrise;
    return {
      phase,
      phaseLabel,
      celestialBody: 'moon',
      arcProgress: computeProgress(nowMs, maghribMs, nextSunrise.getTime()),
      arcStartLabel: 'Akşam',
      arcStartTime: today.times.maghrib,
      arcEndLabel: 'Güneş',
      arcEndTime: nextSunrise,
      prayerWindowProgress,
    };
  }

  // Gece dilimi 2: Gece yarısından bugünün Güneş doğuşuna kadar
  const prevMaghrib = yesterday
    ? yesterday.times.maghrib
    : new Date(maghribMs - DAY_MS);

  return {
    phase,
    phaseLabel,
    celestialBody: 'moon',
    arcProgress: computeProgress(nowMs, prevMaghrib.getTime(), sunriseMs),
    arcStartLabel: 'Akşam',
    arcStartTime: prevMaghrib,
    arcEndLabel: 'Güneş',
    arcEndTime: today.times.sunrise,
    prayerWindowProgress,
  };
}

/**
 * Sıfır harici bağımlılıkla (Intl islamic-umalqura) Türkçe Hicri tarih üretir.
 */
export function formatHijriDateTr(date: Date): string {
  try {
    const formatted = new Intl.DateTimeFormat('tr-TR-u-ca-islamic-umalqura', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(date);
    return formatted.replace(/\s*AH$/i, '').trim();
  } catch {
    return '';
  }
}
