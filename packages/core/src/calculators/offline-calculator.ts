import { CalculationMethod, Coordinates, PrayerTimes, Qibla } from 'adhan';
import {
  type CityLocation,
  type DailyPrayerTimes,
  toLocalDateIso,
} from '../types.js';

/**
 * Koordinat sınırlarını doğrular; geçersiz değerlerde anlamlı hata fırlatır.
 */
export function validateCoordinates(latitude: number, longitude: number): void {
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
    throw new Error(`Geçersiz enlem değeri: ${latitude}. Değer -90 ile 90 arasında olmalıdır.`);
  }
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    throw new Error(`Geçersiz boylam değeri: ${longitude}. Değer -180 ile 180 arasında olmalıdır.`);
  }
}

/**
 * MIT lisanslı ve sıfır bağımlılıklı adhan-js motoruyla %100 çevrimdışı namaz vakitlerini hesaplar.
 * Diyanet İşleri Başkanlığı (CalculationMethod.Turkey) parametrelerini kullanır.
 */
export function calculateOfflinePrayerTimes(
  location: Pick<CityLocation, 'latitude' | 'longitude'>,
  date: Date,
  syncWarning?: string,
): DailyPrayerTimes {
  validateCoordinates(location.latitude, location.longitude);

  if (Number.isNaN(date.getTime())) {
    throw new Error('Geçersiz tarih nesnesi ile vakit hesaplanamaz.');
  }

  const coordinates = new Coordinates(location.latitude, location.longitude);
  const params = CalculationMethod.Turkey();
  const prayerTimes = new PrayerTimes(coordinates, date, params);
  const qiblaDegrees = Number(Qibla(coordinates).toFixed(1));

  return {
    dateIso: toLocalDateIso(date),
    times: {
      fajr: prayerTimes.fajr,
      sunrise: prayerTimes.sunrise,
      dhuhr: prayerTimes.dhuhr,
      asr: prayerTimes.asr,
      maghrib: prayerTimes.maghrib,
      isha: prayerTimes.isha,
    },
    qiblaDegrees,
    source: 'adhan-offline',
    ...(syncWarning ? { syncWarning } : {}),
  };
}
