import { describe, expect, it, vi } from 'vitest';
import {
  clampAudioVolume,
  createCustomCityLocation,
  DEFAULT_CITY,
  getUpcomingIslamicEvents,
  HybridPrayerService,
  InMemoryCacheStorage,
  resolveStoredCityLocation,
  saveSelectedCityLocation,
  searchCities,
  TURKEY_CITIES,
  WORLD_CITIES,
} from '../src/index.js';

describe('@namaz-vakti/core 81 il, küresel konumlar, aylık imsakiye ve dini günler', () => {
  it('Türkiye 81 ilinin tamamını benzersiz kimlik ve geçerli koordinatlarla içerir', () => {
    expect(TURKEY_CITIES).toHaveLength(81);
    const ids = new Set(TURKEY_CITIES.map((c) => c.id));
    expect(ids.size).toBe(81);

    for (const city of TURKEY_CITIES) {
      expect(city.latitude).toBeGreaterThan(35);
      expect(city.latitude).toBeLessThan(43);
      expect(city.longitude).toBeGreaterThan(25);
      expect(city.longitude).toBeLessThan(45);
    }

    expect(DEFAULT_CITY.id).toBe('tr-istanbul');
    expect(searchCities('çanakkale', 'turkey')).toHaveLength(1);
    expect(searchCities('düzce', 'turkey')).toHaveLength(1);
    expect(searchCities('hakkâri', 'turkey')).toHaveLength(1);
  });

  it('dünya şehirlerini arar ve özel koordinat konumunu kalıcı olarak saklayıp geri yükler', () => {
    expect(WORLD_CITIES.length).toBeGreaterThanOrEqual(18);
    expect(searchCities('almanya', 'world').length).toBeGreaterThanOrEqual(3);

    const storage = new InMemoryCacheStorage();
    const custom = createCustomCityLocation({
      name: 'Ayvalık',
      country: 'Türkiye',
      latitude: 39.3193,
      longitude: 26.6934,
    });
    saveSelectedCityLocation(storage, custom);

    const restored = resolveStoredCityLocation(storage);
    expect(restored.id).toBe('custom-location');
    expect(restored.name).toBe('Ayvalık');
    expect(restored.latitude).toBe(39.3193);
  });

  it('aylık imsakiye metodu çevrimdışı durumda Mayıs ayı için 31 günlük eksiksiz tablo üretir', async () => {
    const failingFetch = vi.fn(async () => {
      throw new Error('Çevrimdışı test');
    });
    const service = new HybridPrayerService({
      storage: new InMemoryCacheStorage(),
      fetchFn: failingFetch as unknown as typeof fetch,
    });

    const maySchedule = await service.getMonthlyPrayerTimes(DEFAULT_CITY, 2026, 5);
    expect(maySchedule).toHaveLength(31);
    expect(maySchedule[0]?.dateIso).toBe('2026-05-01');
    expect(maySchedule[30]?.dateIso).toBe('2026-05-31');
    expect(maySchedule[0]?.source).toBe('adhan-offline');
  });

  it('yaklaşan dini günler ve kandilleri kronolojik sırada otomatik hesaplar', () => {
    const events = getUpcomingIslamicEvents(new Date(2026, 0, 1, 12, 0, 0), 12);
    expect(events.length).toBeGreaterThanOrEqual(10);

    for (let i = 0; i < events.length - 1; i += 1) {
      expect(events[i]!.daysRemaining).toBeLessThanOrEqual(events[i + 1]!.daysRemaining);
      expect(events[i]!.daysRemaining).toBeGreaterThanOrEqual(0);
    }

    const names = events.map((e) => e.name);
    expect(names).toContain('Ramazan Başlangıcı');
    expect(names).toContain('Kadir Gecesi');
    expect(names).toContain('Kurban Bayramı (1. Gün)');
  });

  it('ses seviyesini güvenli [0.05, 1.0] aralığında sınırlar', () => {
    expect(clampAudioVolume(0)).toBe(0.05);
    expect(clampAudioVolume(1.8)).toBe(1.0);
    expect(clampAudioVolume(0.65)).toBe(0.65);
  });
});
