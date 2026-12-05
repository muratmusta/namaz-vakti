export type IslamicEventCategory = 'kandil' | 'ramadan' | 'eid' | 'sacred';

/**
 * Yaklaşan mübarek gün veya gece kaydı.
 */
export interface IslamicEventItem {
  id: string;
  name: string;
  hijriDateText: string;
  gregorianDate: Date;
  daysRemaining: number;
  category: IslamicEventCategory;
}

export interface HijriDateParts {
  year: number;
  month: number;
  day: number;
}

const HIJRI_MONTHS_TR: Record<number, string> = {
  1: 'Muharrem',
  2: 'Safer',
  3: 'Rebiülevvel',
  4: 'Rebiülahir',
  5: 'Cemaziyelevvel',
  6: 'Cemaziyelahir',
  7: 'Receb',
  8: 'Şaban',
  9: 'Ramazan',
  10: 'Şevval',
  11: 'Zilkade',
  12: 'Zilhicce',
};

const hijriPartsFormatter = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
  day: 'numeric',
  month: 'numeric',
  year: 'numeric',
});

/**
 * Verilen Miladi tarihin Hicri (Ümmü'l-Kurâ) yıl, ay ve gün bileşenlerini hesaplar.
 */
export function getHijriParts(date: Date): HijriDateParts | null {
  try {
    const parts = hijriPartsFormatter.formatToParts(date);
    const yearStr = parts.find((p) => p.type === 'year')?.value;
    const monthStr = parts.find((p) => p.type === 'month')?.value;
    const dayStr = parts.find((p) => p.type === 'day')?.value;

    const year = Number(yearStr);
    const month = Number(monthStr);
    const day = Number(dayStr);

    if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
      return null;
    }
    return { year, month, day };
  } catch {
    return null;
  }
}

interface MatchedEventDef {
  slug: string;
  name: string;
  category: IslamicEventCategory;
}

function matchIslamicEventsForDay(
  gregorianDate: Date,
  hijri: HijriDateParts,
): MatchedEventDef[] {
  const matches: MatchedEventDef[] = [];
  const { month, day } = hijri;

  if (month === 1 && day === 1) {
    matches.push({ slug: 'hicri-yilbasi', name: 'Hicri Yılbaşı', category: 'sacred' });
  }
  if (month === 1 && day === 10) {
    matches.push({ slug: 'asure-gunu', name: 'Aşure Günü', category: 'sacred' });
  }
  if (month === 3 && day === 11) {
    matches.push({ slug: 'mevlid-kandili', name: 'Mevlid Kandili', category: 'kandil' });
  }
  if (month === 7 && day === 1) {
    matches.push({ slug: 'uc-aylar', name: 'Üç Aylar Başlangıcı', category: 'sacred' });
  }
  // Regaib Kandili: Receb ayının ilk Cuma gecesi (Perşembe günü)
  if (month === 7 && day >= 1 && day <= 7 && gregorianDate.getDay() === 4) {
    matches.push({ slug: 'regaib-kandili', name: 'Regaib Kandili', category: 'kandil' });
  }
  if (month === 7 && day === 26) {
    matches.push({ slug: 'mirac-kandili', name: 'Mirac Kandili', category: 'kandil' });
  }
  if (month === 8 && day === 14) {
    matches.push({ slug: 'berat-kandili', name: 'Berat Kandili', category: 'kandil' });
  }
  if (month === 9 && day === 1) {
    matches.push({ slug: 'ramazan-baslangici', name: 'Ramazan Başlangıcı', category: 'ramadan' });
  }
  if (month === 9 && day === 26) {
    matches.push({ slug: 'kadir-gecesi', name: 'Kadir Gecesi', category: 'kandil' });
  }
  if (month === 10 && day === 1) {
    matches.push({ slug: 'ramazan-bayrami', name: 'Ramazan Bayramı (1. Gün)', category: 'eid' });
  }
  if (month === 12 && day === 9) {
    matches.push({ slug: 'kurban-arefesi', name: 'Kurban Bayramı Arefesi', category: 'sacred' });
  }
  if (month === 12 && day === 10) {
    matches.push({ slug: 'kurban-bayrami', name: 'Kurban Bayramı (1. Gün)', category: 'eid' });
  }

  return matches;
}

/**
 * Verilen referans tarihten itibaren önümüzdeki 1 yıl içindeki yaklaşan Dini Günler ve Kandilleri
 * kronolojik sırayla ve kalan gün sayısıyla birlikte otomatik hesaplar.
 */
export function getUpcomingIslamicEvents(
  referenceDate: Date = new Date(),
  limit = 12,
): IslamicEventItem[] {
  const startOfToday = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
    12,
    0,
    0,
  );

  const items: IslamicEventItem[] = [];
  const seenKeys = new Set<string>();

  for (let offset = 0; offset <= 370 && items.length < limit; offset += 1) {
    const candidate = new Date(
      startOfToday.getFullYear(),
      startOfToday.getMonth(),
      startOfToday.getDate() + offset,
      12,
      0,
      0,
    );

    const hijri = getHijriParts(candidate);
    if (!hijri) {
      continue;
    }

    const matched = matchIslamicEventsForDay(candidate, hijri);
    for (const def of matched) {
      const uniqueKey = `${hijri.year}-${def.slug}`;
      if (seenKeys.has(uniqueKey)) {
        continue;
      }
      seenKeys.add(uniqueKey);

      const monthName = HIJRI_MONTHS_TR[hijri.month] ?? `${hijri.month}. Ay`;
      items.push({
        id: uniqueKey,
        name: def.name,
        hijriDateText: `${hijri.day} ${monthName} ${hijri.year}`,
        gregorianDate: candidate,
        daysRemaining: offset,
        category: def.category,
      });

      if (items.length >= limit) {
        break;
      }
    }
  }

  return items;
}
