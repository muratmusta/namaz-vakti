import { Coordinates, Qibla } from 'adhan';
import type { CityLocation, PrayerKey } from '../types.js';
import { validateCoordinates } from './offline-calculator.js';

/**
 * Uzak sağlayıcı senkronizasyon hatalarını anlamlı biçimde taşıyan özel hata sınıfı.
 */
export class RemoteSyncError extends Error {
  public readonly statusCode?: number;

  constructor(message: string, statusCode?: number) {
    super(message);
    this.name = 'RemoteSyncError';
    this.statusCode = statusCode;
  }
}

/**
 * Önbelleğe serileştirilebilir tek gün vakit kaydı.
 */
export interface SerializedDailyEntry {
  dateIso: string;
  times: Record<PrayerKey, string>;
  qiblaDegrees: number;
}

/**
 * Aylık Diyanet takvim yanıtı (dateIso -> SerializedDailyEntry).
 */
export type MonthlyCalendarMap = Record<string, SerializedDailyEntry>;

export type FetchLike = typeof fetch;

interface AlAdhanDayItem {
  timings?: {
    Fajr?: string;
    Sunrise?: string;
    Dhuhr?: string;
    Asr?: string;
    Maghrib?: string;
    Isha?: string;
  };
  date?: {
    gregorian?: {
      date?: string; // "DD-MM-YYYY"
    };
  };
}

interface AlAdhanCalendarResponse {
  code?: number;
  data?: AlAdhanDayItem[];
}

/**
 * "05:42 (+03)" gibi bir saat metninden [saat, dakika] çıkarır.
 */
function parseClockTime(raw: string | undefined, label: string): { hour: number; minute: number } {
  if (!raw) {
    throw new RemoteSyncError(`Uzak vakit verisinde '${label}' alanı eksik.`);
  }
  const match = raw.match(/(\d{1,2}):(\d{2})/);
  if (!match || !match[1] || !match[2]) {
    throw new RemoteSyncError(`Uzak vakit verisinde '${label}' formatı geçersiz: ${raw}`);
  }
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    throw new RemoteSyncError(`Uzak vakit verisinde '${label}' saat aralığı geçersiz: ${raw}`);
  }
  return { hour, minute };
}

/**
 * "DD-MM-YYYY" biçimindeki tarihi yerel YYYY-MM-DD ve bileşenlerine çevirir.
 */
function parseGregorianDate(raw: string | undefined): {
  year: number;
  month: number;
  day: number;
  dateIso: string;
} {
  if (!raw) {
    throw new RemoteSyncError('Uzak takvim yanıtında tarih alanı eksik.');
  }
  const parts = raw.split('-');
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) {
    throw new RemoteSyncError(`Uzak takvim tarih biçimi geçersiz: ${raw}`);
  }
  const day = Number(parts[0]);
  const month = Number(parts[1]);
  const year = Number(parts[2]);
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    throw new RemoteSyncError(`Uzak takvim tarih sayıları geçersiz: ${raw}`);
  }
  const dateIso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  return { year, month, day, dateIso };
}

/**
 * Diyanet İşleri Başkanlığı hesaplama metoduyla (method=13) aylık namaz vakti takvimini çeker.
 * Zaman aşımı korumalıdır ve yanıt şemasını sıkı biçimde doğrular.
 */
export async function fetchMonthlyDiyanetCalendar(
  location: CityLocation,
  year: number,
  month: number,
  fetchFn: FetchLike = fetch,
  timeoutMs = 6000,
): Promise<MonthlyCalendarMap> {
  validateCoordinates(location.latitude, location.longitude);

  const url =
    `https://api.aladhan.com/v1/calendar/${year}/${month}` +
    `?latitude=${encodeURIComponent(location.latitude)}` +
    `&longitude=${encodeURIComponent(location.longitude)}` +
    `&method=13`;

  let response: Response;
  try {
    response = await fetchFn(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new RemoteSyncError(`Diyanet uyumlu uzak servise erişilemedi: ${detail}`);
  }

  if (!response.ok) {
    throw new RemoteSyncError(
      `Diyanet uyumlu uzak servis hata döndürdü (HTTP ${response.status}).`,
      response.status,
    );
  }

  let payload: AlAdhanCalendarResponse;
  try {
    payload = (await response.json()) as AlAdhanCalendarResponse;
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new RemoteSyncError(`Uzak servis JSON yanıtı çözümlenemedi: ${detail}`);
  }

  if (!Array.isArray(payload.data) || payload.data.length === 0) {
    throw new RemoteSyncError('Uzak servis boş veya geçersiz takvim verisi döndürdü.');
  }

  const qiblaDegrees = Number(
    Qibla(new Coordinates(location.latitude, location.longitude)).toFixed(1),
  );

  const calendar: MonthlyCalendarMap = {};

  for (const item of payload.data) {
    const { year: y, month: m, day: d, dateIso } = parseGregorianDate(item.date?.gregorian?.date);
    const timings = item.timings;

    const toIsoDateTime = (raw: string | undefined, label: string): string => {
      const { hour, minute } = parseClockTime(raw, label);
      return new Date(y, m - 1, d, hour, minute, 0, 0).toISOString();
    };

    calendar[dateIso] = {
      dateIso,
      qiblaDegrees,
      times: {
        fajr: toIsoDateTime(timings?.Fajr, 'Fajr'),
        sunrise: toIsoDateTime(timings?.Sunrise, 'Sunrise'),
        dhuhr: toIsoDateTime(timings?.Dhuhr, 'Dhuhr'),
        asr: toIsoDateTime(timings?.Asr, 'Asr'),
        maghrib: toIsoDateTime(timings?.Maghrib, 'Maghrib'),
        isha: toIsoDateTime(timings?.Isha, 'Isha'),
      },
    };
  }

  return calendar;
}
