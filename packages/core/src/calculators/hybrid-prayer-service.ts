import {
  type CacheStorage,
  type CalculationSource,
  type CityLocation,
  type DailyPrayerTimes,
  InMemoryCacheStorage,
  toLocalDateIso,
} from '../types.js';
import { calculateOfflinePrayerTimes } from './offline-calculator.js';
import {
  type FetchLike,
  fetchMonthlyDiyanetCalendar,
  type MonthlyCalendarMap,
  type SerializedDailyEntry,
} from './remote-provider.js';

export interface HybridPrayerServiceOptions {
  /** Platform önbellek adaptörü (Web: localStorage, Test: InMemoryCacheStorage) */
  storage?: CacheStorage;
  /** Ağ çağrısı için enjekte edilebilir fetch fonksiyonu */
  fetchFn?: FetchLike;
  /** Uzak API istek zaman aşımı (ms) */
  timeoutMs?: number;
}

/**
 * Hibrit Namaz Vakti Servisi:
 * 1. Önce aylık yerel önbelleği kontrol eder (diyanet-cache).
 * 2. Önbellekte yoksa Diyanet uyumlu uzak servisten aylık takvimi çekip önbelleğe yazar (diyanet-online).
 * 3. Ağ/servis hatasında hatayı gizlemeden %100 çevrimdışı adhan-js motoruna geçer (adhan-offline + syncWarning).
 */
export class HybridPrayerService {
  private readonly storage: CacheStorage;
  private readonly fetchFn: FetchLike;
  private readonly timeoutMs: number;

  constructor(options: HybridPrayerServiceOptions = {}) {
    this.storage = options.storage ?? new InMemoryCacheStorage();
    this.fetchFn = options.fetchFn ?? fetch;
    this.timeoutMs = options.timeoutMs ?? 6000;
  }

  private buildCacheKey(location: CityLocation, year: number, month: number): string {
    const coordKey = `${location.latitude.toFixed(3)}_${location.longitude.toFixed(3)}`;
    return `namaz_vakti:diyanet_v1:${location.id}:${coordKey}:${year}-${String(month).padStart(2, '0')}`;
  }

  private deserializeEntry(
    entry: SerializedDailyEntry,
    source: CalculationSource,
  ): DailyPrayerTimes {
    return {
      dateIso: entry.dateIso,
      qiblaDegrees: entry.qiblaDegrees,
      source,
      times: {
        fajr: new Date(entry.times.fajr),
        sunrise: new Date(entry.times.sunrise),
        dhuhr: new Date(entry.times.dhuhr),
        asr: new Date(entry.times.asr),
        maghrib: new Date(entry.times.maghrib),
        isha: new Date(entry.times.isha),
      },
    };
  }

  private async readMonthFromCache(cacheKey: string): Promise<MonthlyCalendarMap | null> {
    try {
      const raw = await this.storage.getItem(cacheKey);
      if (!raw) {
        return null;
      }
      const parsed = JSON.parse(raw) as MonthlyCalendarMap;
      if (!parsed || typeof parsed !== 'object') {
        return null;
      }
      return parsed;
    } catch {
      // Bozuk önbellek verisi uygulamayı çökertmemeli; yok sayılarak yeniden senkronize edilir.
      return null;
    }
  }

  private async writeMonthToCache(cacheKey: string, calendar: MonthlyCalendarMap): Promise<void> {
    try {
      await this.storage.setItem(cacheKey, JSON.stringify(calendar));
    } catch {
      // Önbellek yazma hatası (ör. depolama kotası) çekilen verinin gösterilmesini engellemez.
    }
  }

  /**
   * Belirli bir konum ve gün için hibrit stratejiyle namaz vakitlerini döndürür.
   */
  async getDailyPrayerTimes(location: CityLocation, date: Date): Promise<DailyPrayerTimes> {
    const dateIso = toLocalDateIso(date);
    const year = date.getFullYear();
    const month = date.getMonth() + 1;
    const cacheKey = this.buildCacheKey(location, year, month);

    // 1. Aşama: Yerel aylık önbellek kontrolü
    const cachedMonth = await this.readMonthFromCache(cacheKey);
    const cachedEntry = cachedMonth?.[dateIso];
    if (cachedEntry) {
      return this.deserializeEntry(cachedEntry, 'diyanet-cache');
    }

    // 2. Aşama: Diyanet uyumlu aylık takvimi çevrimiçi senkronize et
    try {
      const onlineMonth = await fetchMonthlyDiyanetCalendar(
        location,
        year,
        month,
        this.fetchFn,
        this.timeoutMs,
      );
      await this.writeMonthToCache(cacheKey, onlineMonth);

      const onlineEntry = onlineMonth[dateIso];
      if (onlineEntry) {
        return this.deserializeEntry(onlineEntry, 'diyanet-online');
      }

      return calculateOfflinePrayerTimes(
        location,
        date,
        'Uzak takvimde ilgili gün bulunamadı; çevrimdışı adhan-js motoru kullanılıyor.',
      );
    } catch (error) {
      // 3. Aşama: Ağ/sunucu hatasında %100 çevrimdışı adhan-js motoruna şeffaf geçiş
      const reason = error instanceof Error ? error.message : 'Bilinmeyen ağ hatası';
      return calculateOfflinePrayerTimes(
        location,
        date,
        `Çevrimdışı motor aktif (${reason})`,
      );
    }
  }

  /**
   * Bugün ve yarının vakitlerini birlikte döndürür (Yatsı sonrası İmsak geri sayımı için).
   */
  async getTodayAndTomorrow(
    location: CityLocation,
    referenceDate: Date = new Date(),
  ): Promise<{ today: DailyPrayerTimes; tomorrow: DailyPrayerTimes }> {
    const todayDate = new Date(
      referenceDate.getFullYear(),
      referenceDate.getMonth(),
      referenceDate.getDate(),
      12,
      0,
      0,
    );
    const tomorrowDate = new Date(
      referenceDate.getFullYear(),
      referenceDate.getMonth(),
      referenceDate.getDate() + 1,
      12,
      0,
      0,
    );

    const today = await this.getDailyPrayerTimes(location, todayDate);
    const tomorrow = await this.getDailyPrayerTimes(location, tomorrowDate);

    return { today, tomorrow };
  }

  /**
   * Belirli bir yıl ve ay (1..12) için tüm günlerin aylık imsakiye listesini döndürür.
   * Tek bir önbellek veya uzak istek üzerinden tüm ayı doldurur; ağ hatasında çevrimdışı tamamlar.
   */
  async getMonthlyPrayerTimes(
    location: CityLocation,
    year: number,
    month: number,
  ): Promise<DailyPrayerTimes[]> {
    const daysInMonth = new Date(year, month, 0).getDate();
    const cacheKey = this.buildCacheKey(location, year, month);

    let monthMap = await this.readMonthFromCache(cacheKey);
    let source: CalculationSource = 'diyanet-cache';
    let syncWarning: string | undefined;

    if (!monthMap) {
      try {
        monthMap = await fetchMonthlyDiyanetCalendar(
          location,
          year,
          month,
          this.fetchFn,
          this.timeoutMs,
        );
        await this.writeMonthToCache(cacheKey, monthMap);
        source = 'diyanet-online';
      } catch (error) {
        const reason = error instanceof Error ? error.message : 'Bilinmeyen ağ hatası';
        syncWarning = `Çevrimdışı motor aktif (${reason})`;
      }
    }

    const result: DailyPrayerTimes[] = [];
    for (let day = 1; day <= daysInMonth; day += 1) {
      const date = new Date(year, month - 1, day, 12, 0, 0);
      const dateIso = toLocalDateIso(date);
      const entry = monthMap?.[dateIso];

      if (entry) {
        result.push(this.deserializeEntry(entry, source));
      } else {
        result.push(calculateOfflinePrayerTimes(location, date, syncWarning));
      }
    }

    return result;
  }
}
