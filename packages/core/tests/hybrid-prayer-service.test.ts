import { describe, expect, it, vi } from 'vitest';
import {
  calculateOfflinePrayerTimes,
  DEFAULT_CITY,
  getCountdownState,
  hasPrayerJustEntered,
  HybridPrayerService,
  InMemoryCacheStorage,
  PRAYER_ORDER,
} from '../src/index.js';

describe('@namaz-vakti/core çekirdek hesaplama ve hibrit motor', () => {
  it('İstanbul için çevrimdışı adhan-js vakitlerini kronolojik sırada ve geçerli Kıble açısıyla üretir', () => {
    const targetDate = new Date(2026, 4, 15, 12, 0, 0);
    const result = calculateOfflinePrayerTimes(DEFAULT_CITY, targetDate);

    expect(result.source).toBe('adhan-offline');
    expect(result.dateIso).toBe('2026-05-15');
    expect(result.qiblaDegrees).toBeGreaterThan(140);
    expect(result.qiblaDegrees).toBeLessThan(160);

    // Tüm 6 vakit kesin kronolojik sırada olmalı
    for (let i = 0; i < PRAYER_ORDER.length - 1; i += 1) {
      const currentKey = PRAYER_ORDER[i]!;
      const nextKey = PRAYER_ORDER[i + 1]!;
      expect(result.times[currentKey].getTime()).toBeLessThan(result.times[nextKey].getTime());
    }
  });

  it('geçersiz koordinat verildiğinde anlamlı hata fırlatır', () => {
    expect(() =>
      calculateOfflinePrayerTimes({ latitude: 120, longitude: 28.9 }, new Date()),
    ).toThrow(/Geçersiz enlem/);
  });

  it('gün içi geri sayımı ve Yatsı sonrası ertesi gün İmsak geçişini doğru hesaplar', () => {
    const todayDate = new Date(2026, 4, 15, 12, 0, 0);
    const tomorrowDate = new Date(2026, 4, 16, 12, 0, 0);

    const today = calculateOfflinePrayerTimes(DEFAULT_CITY, todayDate);
    const tomorrow = calculateOfflinePrayerTimes(DEFAULT_CITY, tomorrowDate);

    // Öğle ile İkindi arasında bir an
    const middayNow = new Date(today.times.dhuhr.getTime() + 15 * 60 * 1000);
    const middayCountdown = getCountdownState(middayNow, today, tomorrow);

    expect(middayCountdown.currentPrayer).toBe('dhuhr');
    expect(middayCountdown.nextPrayer).toBe('asr');
    expect(middayCountdown.remainingMs).toBeGreaterThan(0);

    // Yatsı sonrası gece saatinde sıradaki vakit yarının İmsak vakti olmalı
    const lateNightNow = new Date(today.times.isha.getTime() + 30 * 60 * 1000);
    const nightCountdown = getCountdownState(lateNightNow, today, tomorrow);

    expect(nightCountdown.currentPrayer).toBe('isha');
    expect(nightCountdown.nextPrayer).toBe('fajr');
    expect(nightCountdown.nextPrayerTime.getTime()).toBe(tomorrow.times.fajr.getTime());

    // Vakit tam giriş anı tespiti
    const oneSecBeforeMaghrib = new Date(today.times.maghrib.getTime() - 1000);
    const exactMaghrib = new Date(today.times.maghrib.getTime());
    expect(hasPrayerJustEntered(oneSecBeforeMaghrib, exactMaghrib, today)).toBe('maghrib');
    expect(hasPrayerJustEntered(exactMaghrib, new Date(exactMaghrib.getTime() + 1000), today)).toBeNull();
  });

  it('çevrimiçi Diyanet verisini çeker, önbelleğe yazar ve ikinci çağrıda önbellekten okur', async () => {
    const storage = new InMemoryCacheStorage();
    const mockFetch = vi.fn(async () => {
      const payload = {
        code: 200,
        data: [
          {
            date: { gregorian: { date: '15-05-2026' } },
            timings: {
              Fajr: '03:54 (+03)',
              Sunrise: '05:45 (+03)',
              Dhuhr: '13:07 (+03)',
              Asr: '17:00 (+03)',
              Maghrib: '20:18 (+03)',
              Isha: '22:02 (+03)',
            },
          },
        ],
      };

      return new Response(JSON.stringify(payload), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    const service = new HybridPrayerService({
      storage,
      fetchFn: mockFetch as unknown as typeof fetch,
    });

    const targetDate = new Date(2026, 4, 15, 12, 0, 0);

    // 1. çağrı -> çevrimiçi
    const first = await service.getDailyPrayerTimes(DEFAULT_CITY, targetDate);
    expect(first.source).toBe('diyanet-online');
    expect(first.times.maghrib.getHours()).toBe(20);
    expect(first.times.maghrib.getMinutes()).toBe(18);
    expect(mockFetch).toHaveBeenCalledTimes(1);

    // 2. çağrı -> önbellekten (ağa gitmemeli)
    const second = await service.getDailyPrayerTimes(DEFAULT_CITY, targetDate);
    expect(second.source).toBe('diyanet-cache');
    expect(second.times.maghrib.getHours()).toBe(20);
    expect(second.times.maghrib.getMinutes()).toBe(18);
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it('ağ hatası olduğunda çevrimdışı adhan-js motoruna geçer ve syncWarning üretir', async () => {
    const storage = new InMemoryCacheStorage();
    const failingFetch = vi.fn(async () => {
      throw new Error('İnternet bağlantısı yok');
    });

    const service = new HybridPrayerService({
      storage,
      fetchFn: failingFetch as unknown as typeof fetch,
    });

    const targetDate = new Date(2026, 4, 15, 12, 0, 0);
    const result = await service.getDailyPrayerTimes(DEFAULT_CITY, targetDate);

    expect(result.source).toBe('adhan-offline');
    expect(result.syncWarning).toContain('Çevrimdışı motor aktif');
    expect(result.times.fajr.getTime()).toBeLessThan(result.times.isha.getTime());
  });
});
