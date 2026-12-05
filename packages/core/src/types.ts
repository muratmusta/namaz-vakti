/**
 * Namaz vakti anahtarları (kronolojik gün içi sıra).
 */
export const PRAYER_ORDER = [
  'fajr',
  'sunrise',
  'dhuhr',
  'asr',
  'maghrib',
  'isha',
] as const;

export type PrayerKey = (typeof PRAYER_ORDER)[number];

/**
 * Türkçe arayüz ve bildirim etiketleri.
 */
export const PRAYER_LABELS_TR: Record<PrayerKey, string> = {
  fajr: 'İmsak',
  sunrise: 'Güneş',
  dhuhr: 'Öğle',
  asr: 'İkindi',
  maghrib: 'Akşam',
  isha: 'Yatsı',
};

/**
 * Konum ve şehir tanımı.
 */
export interface CityLocation {
  id: string;
  name: string;
  country: string;
  latitude: number;
  longitude: number;
  timezone: string;
}

/**
 * Hesaplama/veri kaynağı bilgisi.
 * - diyanet-online: Uzak Diyanet uyumlu takvimden yeni çekildi
 * - diyanet-cache: Daha önce çekilen aylık Diyanet önbelleğinden okundu
 * - adhan-offline: İnternet/API erişimi olmadan tamamen yerel adhan-js motoruyla hesaplandı
 */
export type CalculationSource = 'diyanet-online' | 'diyanet-cache' | 'adhan-offline';

/**
 * Tek bir güne ait namaz vakitleri ve kaynak bilgisi.
 */
export interface DailyPrayerTimes {
  /** Yerel tarih anahtarı (YYYY-AA-GG) */
  dateIso: string;
  /** 6 vaktin yerel Date karşılıkları */
  times: Record<PrayerKey, Date>;
  /** Kuzeyden saat yönünde Kıble açısı (derece) */
  qiblaDegrees: number;
  /** Vakitlerin hangi kaynaktan geldiği */
  source: CalculationSource;
  /** Çevrimdışı motora düşüldüyse kullanıcıya gösterilecek şeffaf uyarı mesajı */
  syncWarning?: string;
}

/**
 * Canlı geri sayım ve aktif vakit durumu.
 */
export interface CountdownState {
  /** İçinde bulunulan vakit (İmsak öncesi gece saatlerinde null veya önceki günün yatsısı) */
  currentPrayer: PrayerKey | null;
  /** Bir sonraki yaklaşan vakit */
  nextPrayer: PrayerKey;
  /** Bir sonraki vaktin tam zamanı */
  nextPrayerTime: Date;
  /** Kalan süre (milisaniye, asla negatif olmaz) */
  remainingMs: number;
  /** SS:DD:SN biçiminde kalan süre */
  formattedRemaining: string;
}

/**
 * Platformdan bağımsız önbellek sözleşmesi.
 * Web'de localStorage, mobilde Capacitor Preferences, testlerde bellek içi depo kullanılır.
 */
export interface CacheStorage {
  getItem(key: string): Promise<string | null> | string | null;
  setItem(key: string, value: string): Promise<void> | void;
}

/**
 * Yerel saat dilimine göre YYYY-AA-GG tarih anahtarı üretir (UTC kaymasını önler).
 */
export function toLocalDateIso(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Testler ve geçici çalışmalar için bellek içi önbellek implementasyonu.
 */
export class InMemoryCacheStorage implements CacheStorage {
  private readonly store = new Map<string, string>();

  getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.store.set(key, value);
  }
}
