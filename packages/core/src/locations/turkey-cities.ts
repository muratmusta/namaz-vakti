import type { CacheStorage, CityLocation } from '../types.js';
import { validateCoordinates } from '../calculators/offline-calculator.js';

export const SELECTED_CITY_STORAGE_KEY = 'namaz_vakti:selected_city_id';
export const CUSTOM_CITY_STORAGE_KEY = 'namaz_vakti:custom_city_json';
export const CUSTOM_CITY_ID = 'custom-location';

/**
 * Türkiye'nin 81 ilinin tamamı (plaka sırasına göre hassas il merkezi koordinatları).
 */
export const TURKEY_CITIES: readonly CityLocation[] = [
  { id: 'tr-adana', name: 'Adana', country: 'Türkiye', latitude: 37.0, longitude: 35.3213, timezone: 'Europe/Istanbul' },
  { id: 'tr-adiyaman', name: 'Adıyaman', country: 'Türkiye', latitude: 37.7648, longitude: 38.2786, timezone: 'Europe/Istanbul' },
  { id: 'tr-afyonkarahisar', name: 'Afyonkarahisar', country: 'Türkiye', latitude: 38.7507, longitude: 30.5567, timezone: 'Europe/Istanbul' },
  { id: 'tr-agri', name: 'Ağrı', country: 'Türkiye', latitude: 39.7191, longitude: 43.0503, timezone: 'Europe/Istanbul' },
  { id: 'tr-amasya', name: 'Amasya', country: 'Türkiye', latitude: 40.6499, longitude: 35.8353, timezone: 'Europe/Istanbul' },
  { id: 'tr-ankara', name: 'Ankara', country: 'Türkiye', latitude: 39.9334, longitude: 32.8597, timezone: 'Europe/Istanbul' },
  { id: 'tr-antalya', name: 'Antalya', country: 'Türkiye', latitude: 36.8969, longitude: 30.7133, timezone: 'Europe/Istanbul' },
  { id: 'tr-artvin', name: 'Artvin', country: 'Türkiye', latitude: 41.1828, longitude: 41.8183, timezone: 'Europe/Istanbul' },
  { id: 'tr-aydin', name: 'Aydın', country: 'Türkiye', latitude: 37.856, longitude: 27.8416, timezone: 'Europe/Istanbul' },
  { id: 'tr-balikesir', name: 'Balıkesir', country: 'Türkiye', latitude: 39.6484, longitude: 27.8826, timezone: 'Europe/Istanbul' },
  { id: 'tr-bilecik', name: 'Bilecik', country: 'Türkiye', latitude: 40.1451, longitude: 29.9799, timezone: 'Europe/Istanbul' },
  { id: 'tr-bingol', name: 'Bingöl', country: 'Türkiye', latitude: 38.8855, longitude: 40.4966, timezone: 'Europe/Istanbul' },
  { id: 'tr-bitlis', name: 'Bitlis', country: 'Türkiye', latitude: 38.4006, longitude: 42.1095, timezone: 'Europe/Istanbul' },
  { id: 'tr-bolu', name: 'Bolu', country: 'Türkiye', latitude: 40.7392, longitude: 31.6089, timezone: 'Europe/Istanbul' },
  { id: 'tr-burdur', name: 'Burdur', country: 'Türkiye', latitude: 37.7203, longitude: 30.2908, timezone: 'Europe/Istanbul' },
  { id: 'tr-bursa', name: 'Bursa', country: 'Türkiye', latitude: 40.1885, longitude: 29.061, timezone: 'Europe/Istanbul' },
  { id: 'tr-canakkale', name: 'Çanakkale', country: 'Türkiye', latitude: 40.1553, longitude: 26.4142, timezone: 'Europe/Istanbul' },
  { id: 'tr-cankiri', name: 'Çankırı', country: 'Türkiye', latitude: 40.6013, longitude: 33.6134, timezone: 'Europe/Istanbul' },
  { id: 'tr-corum', name: 'Çorum', country: 'Türkiye', latitude: 40.5506, longitude: 34.9556, timezone: 'Europe/Istanbul' },
  { id: 'tr-denizli', name: 'Denizli', country: 'Türkiye', latitude: 37.7765, longitude: 29.0864, timezone: 'Europe/Istanbul' },
  { id: 'tr-diyarbakir', name: 'Diyarbakır', country: 'Türkiye', latitude: 37.9144, longitude: 40.2306, timezone: 'Europe/Istanbul' },
  { id: 'tr-edirne', name: 'Edirne', country: 'Türkiye', latitude: 41.6771, longitude: 26.5557, timezone: 'Europe/Istanbul' },
  { id: 'tr-elazig', name: 'Elazığ', country: 'Türkiye', latitude: 38.681, longitude: 39.2264, timezone: 'Europe/Istanbul' },
  { id: 'tr-erzincan', name: 'Erzincan', country: 'Türkiye', latitude: 39.75, longitude: 39.5, timezone: 'Europe/Istanbul' },
  { id: 'tr-erzurum', name: 'Erzurum', country: 'Türkiye', latitude: 39.9055, longitude: 41.2658, timezone: 'Europe/Istanbul' },
  { id: 'tr-eskisehir', name: 'Eskişehir', country: 'Türkiye', latitude: 39.7767, longitude: 30.5206, timezone: 'Europe/Istanbul' },
  { id: 'tr-gaziantep', name: 'Gaziantep', country: 'Türkiye', latitude: 37.0662, longitude: 37.3833, timezone: 'Europe/Istanbul' },
  { id: 'tr-giresun', name: 'Giresun', country: 'Türkiye', latitude: 40.9128, longitude: 38.3895, timezone: 'Europe/Istanbul' },
  { id: 'tr-gumushane', name: 'Gümüşhane', country: 'Türkiye', latitude: 40.4603, longitude: 39.4814, timezone: 'Europe/Istanbul' },
  { id: 'tr-hakkari', name: 'Hakkâri', country: 'Türkiye', latitude: 37.5744, longitude: 43.7408, timezone: 'Europe/Istanbul' },
  { id: 'tr-hatay', name: 'Hatay', country: 'Türkiye', latitude: 36.2023, longitude: 36.1613, timezone: 'Europe/Istanbul' },
  { id: 'tr-isparta', name: 'Isparta', country: 'Türkiye', latitude: 37.7648, longitude: 30.5566, timezone: 'Europe/Istanbul' },
  { id: 'tr-mersin', name: 'Mersin', country: 'Türkiye', latitude: 36.8121, longitude: 34.6415, timezone: 'Europe/Istanbul' },
  { id: 'tr-istanbul', name: 'İstanbul', country: 'Türkiye', latitude: 41.0082, longitude: 28.9784, timezone: 'Europe/Istanbul' },
  { id: 'tr-izmir', name: 'İzmir', country: 'Türkiye', latitude: 38.4237, longitude: 27.1428, timezone: 'Europe/Istanbul' },
  { id: 'tr-kars', name: 'Kars', country: 'Türkiye', latitude: 40.6013, longitude: 43.0975, timezone: 'Europe/Istanbul' },
  { id: 'tr-kastamonu', name: 'Kastamonu', country: 'Türkiye', latitude: 41.3887, longitude: 33.7827, timezone: 'Europe/Istanbul' },
  { id: 'tr-kayseri', name: 'Kayseri', country: 'Türkiye', latitude: 38.7312, longitude: 35.4787, timezone: 'Europe/Istanbul' },
  { id: 'tr-kirklareli', name: 'Kırklareli', country: 'Türkiye', latitude: 41.7333, longitude: 27.2167, timezone: 'Europe/Istanbul' },
  { id: 'tr-kirsehir', name: 'Kırşehir', country: 'Türkiye', latitude: 39.1425, longitude: 34.1709, timezone: 'Europe/Istanbul' },
  { id: 'tr-kocaeli', name: 'Kocaeli', country: 'Türkiye', latitude: 40.7654, longitude: 29.9408, timezone: 'Europe/Istanbul' },
  { id: 'tr-konya', name: 'Konya', country: 'Türkiye', latitude: 37.8746, longitude: 32.4932, timezone: 'Europe/Istanbul' },
  { id: 'tr-kutahya', name: 'Kütahya', country: 'Türkiye', latitude: 39.4167, longitude: 29.9833, timezone: 'Europe/Istanbul' },
  { id: 'tr-malatya', name: 'Malatya', country: 'Türkiye', latitude: 38.3552, longitude: 38.3095, timezone: 'Europe/Istanbul' },
  { id: 'tr-manisa', name: 'Manisa', country: 'Türkiye', latitude: 38.6191, longitude: 27.4289, timezone: 'Europe/Istanbul' },
  { id: 'tr-kahramanmaras', name: 'Kahramanmaraş', country: 'Türkiye', latitude: 37.5858, longitude: 36.9371, timezone: 'Europe/Istanbul' },
  { id: 'tr-mardin', name: 'Mardin', country: 'Türkiye', latitude: 37.3212, longitude: 40.7245, timezone: 'Europe/Istanbul' },
  { id: 'tr-mugla', name: 'Muğla', country: 'Türkiye', latitude: 37.2153, longitude: 28.3636, timezone: 'Europe/Istanbul' },
  { id: 'tr-mus', name: 'Muş', country: 'Türkiye', latitude: 38.7432, longitude: 41.5064, timezone: 'Europe/Istanbul' },
  { id: 'tr-nevsehir', name: 'Nevşehir', country: 'Türkiye', latitude: 38.6244, longitude: 34.7239, timezone: 'Europe/Istanbul' },
  { id: 'tr-nigde', name: 'Niğde', country: 'Türkiye', latitude: 37.9667, longitude: 34.6833, timezone: 'Europe/Istanbul' },
  { id: 'tr-ordu', name: 'Ordu', country: 'Türkiye', latitude: 40.9839, longitude: 37.8764, timezone: 'Europe/Istanbul' },
  { id: 'tr-rize', name: 'Rize', country: 'Türkiye', latitude: 41.0201, longitude: 40.5234, timezone: 'Europe/Istanbul' },
  { id: 'tr-sakarya', name: 'Sakarya', country: 'Türkiye', latitude: 40.7569, longitude: 30.3781, timezone: 'Europe/Istanbul' },
  { id: 'tr-samsun', name: 'Samsun', country: 'Türkiye', latitude: 41.2867, longitude: 36.33, timezone: 'Europe/Istanbul' },
  { id: 'tr-siirt', name: 'Siirt', country: 'Türkiye', latitude: 37.9333, longitude: 41.95, timezone: 'Europe/Istanbul' },
  { id: 'tr-sinop', name: 'Sinop', country: 'Türkiye', latitude: 42.0231, longitude: 35.1531, timezone: 'Europe/Istanbul' },
  { id: 'tr-sivas', name: 'Sivas', country: 'Türkiye', latitude: 39.7477, longitude: 37.0179, timezone: 'Europe/Istanbul' },
  { id: 'tr-tekirdag', name: 'Tekirdağ', country: 'Türkiye', latitude: 40.9781, longitude: 27.5117, timezone: 'Europe/Istanbul' },
  { id: 'tr-tokat', name: 'Tokat', country: 'Türkiye', latitude: 40.3167, longitude: 36.55, timezone: 'Europe/Istanbul' },
  { id: 'tr-trabzon', name: 'Trabzon', country: 'Türkiye', latitude: 41.0027, longitude: 39.7168, timezone: 'Europe/Istanbul' },
  { id: 'tr-tunceli', name: 'Tunceli', country: 'Türkiye', latitude: 39.1079, longitude: 39.5401, timezone: 'Europe/Istanbul' },
  { id: 'tr-sanliurfa', name: 'Şanlıurfa', country: 'Türkiye', latitude: 37.1674, longitude: 38.7955, timezone: 'Europe/Istanbul' },
  { id: 'tr-usak', name: 'Uşak', country: 'Türkiye', latitude: 38.6823, longitude: 29.4082, timezone: 'Europe/Istanbul' },
  { id: 'tr-van', name: 'Van', country: 'Türkiye', latitude: 38.4891, longitude: 43.4089, timezone: 'Europe/Istanbul' },
  { id: 'tr-yozgat', name: 'Yozgat', country: 'Türkiye', latitude: 39.8181, longitude: 34.8147, timezone: 'Europe/Istanbul' },
  { id: 'tr-zonguldak', name: 'Zonguldak', country: 'Türkiye', latitude: 41.4564, longitude: 31.7987, timezone: 'Europe/Istanbul' },
  { id: 'tr-aksaray', name: 'Aksaray', country: 'Türkiye', latitude: 38.3687, longitude: 34.037, timezone: 'Europe/Istanbul' },
  { id: 'tr-bayburt', name: 'Bayburt', country: 'Türkiye', latitude: 40.2552, longitude: 40.2249, timezone: 'Europe/Istanbul' },
  { id: 'tr-karaman', name: 'Karaman', country: 'Türkiye', latitude: 37.1759, longitude: 33.2287, timezone: 'Europe/Istanbul' },
  { id: 'tr-kirikkale', name: 'Kırıkkale', country: 'Türkiye', latitude: 39.8468, longitude: 33.5153, timezone: 'Europe/Istanbul' },
  { id: 'tr-batman', name: 'Batman', country: 'Türkiye', latitude: 37.8812, longitude: 41.1351, timezone: 'Europe/Istanbul' },
  { id: 'tr-sirnak', name: 'Şırnak', country: 'Türkiye', latitude: 37.5164, longitude: 42.4611, timezone: 'Europe/Istanbul' },
  { id: 'tr-bartin', name: 'Bartın', country: 'Türkiye', latitude: 41.6344, longitude: 32.3375, timezone: 'Europe/Istanbul' },
  { id: 'tr-ardahan', name: 'Ardahan', country: 'Türkiye', latitude: 41.1105, longitude: 42.7022, timezone: 'Europe/Istanbul' },
  { id: 'tr-igdir', name: 'Iğdır', country: 'Türkiye', latitude: 39.9167, longitude: 44.0333, timezone: 'Europe/Istanbul' },
  { id: 'tr-yalova', name: 'Yalova', country: 'Türkiye', latitude: 40.65, longitude: 29.2667, timezone: 'Europe/Istanbul' },
  { id: 'tr-karabuk', name: 'Karabük', country: 'Türkiye', latitude: 41.2061, longitude: 32.6204, timezone: 'Europe/Istanbul' },
  { id: 'tr-kilis', name: 'Kilis', country: 'Türkiye', latitude: 36.7184, longitude: 37.1212, timezone: 'Europe/Istanbul' },
  { id: 'tr-osmaniye', name: 'Osmaniye', country: 'Türkiye', latitude: 37.0742, longitude: 36.2478, timezone: 'Europe/Istanbul' },
  { id: 'tr-duzce', name: 'Düzce', country: 'Türkiye', latitude: 40.8438, longitude: 31.1565, timezone: 'Europe/Istanbul' },
];

/**
 * Yurt dışındaki kullanıcılar için popüler küresel şehirler.
 */
export const WORLD_CITIES: readonly CityLocation[] = [
  { id: 'sa-mecca', name: 'Mekke', country: 'Suudi Arabistan', latitude: 21.4225, longitude: 39.8262, timezone: 'Asia/Riyadh' },
  { id: 'sa-medina', name: 'Medine', country: 'Suudi Arabistan', latitude: 24.4672, longitude: 39.6111, timezone: 'Asia/Riyadh' },
  { id: 'ps-jerusalem', name: 'Kudüs', country: 'Filistin', latitude: 31.7683, longitude: 35.2137, timezone: 'Asia/Jerusalem' },
  { id: 'cy-nicosia', name: 'Lefkoşa', country: 'KKTC', latitude: 35.1856, longitude: 33.3823, timezone: 'Asia/Nicosia' },
  { id: 'az-baku', name: 'Bakü', country: 'Azerbaycan', latitude: 40.4093, longitude: 49.8671, timezone: 'Asia/Baku' },
  { id: 'de-berlin', name: 'Berlin', country: 'Almanya', latitude: 52.52, longitude: 13.405, timezone: 'Europe/Berlin' },
  { id: 'de-cologne', name: 'Köln', country: 'Almanya', latitude: 50.9375, longitude: 6.9603, timezone: 'Europe/Berlin' },
  { id: 'de-munich', name: 'Münih', country: 'Almanya', latitude: 48.1351, longitude: 11.582, timezone: 'Europe/Berlin' },
  { id: 'de-frankfurt', name: 'Frankfurt', country: 'Almanya', latitude: 50.1109, longitude: 8.6821, timezone: 'Europe/Berlin' },
  { id: 'gb-london', name: 'Londra', country: 'Birleşik Krallık', latitude: 51.5072, longitude: -0.1276, timezone: 'Europe/London' },
  { id: 'nl-amsterdam', name: 'Amsterdam', country: 'Hollanda', latitude: 52.3676, longitude: 4.9041, timezone: 'Europe/Amsterdam' },
  { id: 'nl-rotterdam', name: 'Rotterdam', country: 'Hollanda', latitude: 51.9244, longitude: 4.4777, timezone: 'Europe/Amsterdam' },
  { id: 'at-vienna', name: 'Viyana', country: 'Avusturya', latitude: 48.2082, longitude: 16.3738, timezone: 'Europe/Vienna' },
  { id: 'fr-paris', name: 'Paris', country: 'Fransa', latitude: 48.8566, longitude: 2.3522, timezone: 'Europe/Paris' },
  { id: 'be-brussels', name: 'Brüksel', country: 'Belçika', latitude: 50.8503, longitude: 4.3517, timezone: 'Europe/Brussels' },
  { id: 'ch-zurich', name: 'Zürih', country: 'İsviçre', latitude: 47.3769, longitude: 8.5417, timezone: 'Europe/Zurich' },
  { id: 'ba-sarajevo', name: 'Saraybosna', country: 'Bosna-Hersek', latitude: 43.8563, longitude: 18.4131, timezone: 'Europe/Sarajevo' },
  { id: 'mk-skopje', name: 'Üsküp', country: 'Kuzey Makedonya', latitude: 41.9981, longitude: 21.4254, timezone: 'Europe/Skopje' },
  { id: 'us-newyork', name: 'New York', country: 'ABD', latitude: 40.7128, longitude: -74.006, timezone: 'America/New_York' },
  { id: 'jp-tokyo', name: 'Tokyo', country: 'Japonya', latitude: 35.6762, longitude: 139.6503, timezone: 'Asia/Tokyo' },
];

export const ALL_PRESET_CITIES: readonly CityLocation[] = [
  ...TURKEY_CITIES,
  ...WORLD_CITIES,
];

/**
 * Varsayılan başlangıç şehri (İstanbul).
 */
export const DEFAULT_CITY: CityLocation =
  TURKEY_CITIES.find((c) => c.id === 'tr-istanbul') ?? TURKEY_CITIES[0]!;

/**
 * Kimliğe göre Türkiye veya Dünya şehirleri arasında arar.
 */
export function findCityById(id: string): CityLocation | undefined {
  return ALL_PRESET_CITIES.find((city) => city.id === id);
}

export type CitySearchScope = 'all' | 'turkey' | 'world';

/**
 * Türkçe karakter duyarlı şehir ve ülke arama yardımcısı.
 */
export function searchCities(query: string, scope: CitySearchScope = 'all'): CityLocation[] {
  const pool =
    scope === 'turkey'
      ? TURKEY_CITIES
      : scope === 'world'
        ? WORLD_CITIES
        : ALL_PRESET_CITIES;

  const normalized = query.trim().toLocaleLowerCase('tr-TR');
  if (!normalized) {
    return [...pool];
  }

  return pool.filter((city) => {
    const nameMatch = city.name.toLocaleLowerCase('tr-TR').includes(normalized);
    const countryMatch = city.country.toLocaleLowerCase('tr-TR').includes(normalized);
    return nameMatch || countryMatch;
  });
}

/**
 * Kullanıcının manuel enlem/boylam ile tanımladığı özel konumu doğrular ve oluşturur.
 */
export function createCustomCityLocation(params: {
  name: string;
  country?: string;
  latitude: number;
  longitude: number;
}): CityLocation {
  validateCoordinates(params.latitude, params.longitude);
  const trimmedName = params.name.trim();
  if (!trimmedName) {
    throw new Error('Lütfen özel konum için bir şehir veya bölge adı girin.');
  }
  const trimmedCountry = params.country?.trim() || 'Özel Konum';
  const localTz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Istanbul';

  return {
    id: CUSTOM_CITY_ID,
    name: trimmedName.slice(0, 48),
    country: trimmedCountry.slice(0, 40),
    latitude: Number(params.latitude.toFixed(4)),
    longitude: Number(params.longitude.toFixed(4)),
    timezone: localTz,
  };
}

/**
 * Depolamadan seçili şehri (81 il, dünya şehri veya özel konum) güvenli biçimde okur.
 */
export function resolveStoredCityLocation(storage: CacheStorage): CityLocation {
  try {
    const savedId = storage.getItem(SELECTED_CITY_STORAGE_KEY);
    if (typeof savedId !== 'string' || !savedId) {
      return DEFAULT_CITY;
    }

    if (savedId === CUSTOM_CITY_ID) {
      const rawCustom = storage.getItem(CUSTOM_CITY_STORAGE_KEY);
      if (typeof rawCustom === 'string' && rawCustom) {
        const parsed = JSON.parse(rawCustom) as Partial<CityLocation>;
        if (
          typeof parsed.name === 'string' &&
          typeof parsed.latitude === 'number' &&
          typeof parsed.longitude === 'number'
        ) {
          return createCustomCityLocation({
            name: parsed.name,
            country: typeof parsed.country === 'string' ? parsed.country : 'Özel Konum',
            latitude: parsed.latitude,
            longitude: parsed.longitude,
          });
        }
      }
      return DEFAULT_CITY;
    }

    return findCityById(savedId) ?? DEFAULT_CITY;
  } catch {
    return DEFAULT_CITY;
  }
}

/**
 * Seçili şehri (özel konum dahil) kalıcı depolamaya yazar.
 */
export function saveSelectedCityLocation(storage: CacheStorage, city: CityLocation): void {
  storage.setItem(SELECTED_CITY_STORAGE_KEY, city.id);
  if (city.id === CUSTOM_CITY_ID) {
    storage.setItem(CUSTOM_CITY_STORAGE_KEY, JSON.stringify(city));
  }
}
