import {
  type DailyPrayerTimes,
  PRAYER_LABELS_TR,
  PRAYER_ORDER,
  type PrayerKey,
} from '../types.js';
import {
  type BuiltInToneId,
  DEFAULT_AUDIO_VOLUME,
  MAX_AUDIO_VOLUME,
  MAX_REMINDER_MINUTES,
  MIN_AUDIO_VOLUME,
  MIN_REMINDER_MINUTES,
  type PrayerReminderRule,
  type PreReminderSoundMode,
  type ReminderAudioAction,
  type ReminderEvent,
  type ReminderSettings,
} from './reminder-types.js';

const MINUTE_MS = 60_000;

/**
 * Ses seviyesini güvenli [0.05, 1.0] aralığına yuvarlar.
 */
export function clampAudioVolume(value: number, fallback = DEFAULT_AUDIO_VOLUME): number {
  if (!Number.isFinite(value)) {
    return fallback;
  }
  const clamped = Math.min(MAX_AUDIO_VOLUME, Math.max(MIN_AUDIO_VOLUME, value));
  return Math.round(clamped * 100) / 100;
}

/**
 * Ön hatırlatma dakikasını güvenli sınırlara (1–180 dk) yuvarlayarak sabitler.
 */
export function clampReminderMinutes(value: number, fallback = 45): number {
  if (!Number.isFinite(value)) {
    return fallback;
  }
  const rounded = Math.round(value);
  return Math.min(MAX_REMINDER_MINUTES, Math.max(MIN_REMINDER_MINUTES, rounded));
}

/**
 * Popüler namaz vakti uygulamalarındaki standart ve dengeli varsayılan ayarları üretir.
 * - Güneş vakti için ezan olmadığından tam vakit bildirimi kapalı, Sabah namazını kaçırmama
 *   ön hatırlatması (45 dk önce) varsayılan olarak açıktır.
 * - Cuma günü Öğle ezanından 60 dk önce özel Cuma hatırlatması varsayılan açıktır.
 */
export function createDefaultReminderSettings(): ReminderSettings {
  return {
    onTimeSoundEnabled: true,
    preReminderSoundMode: 'soft-chime',
    volume: DEFAULT_AUDIO_VOLUME,
    builtInTone: 'adhan-makam',
    showKerahatIndicator: true,
    fridayReminder: {
      enabled: true,
      beforeMinutes: 60,
    },
    perPrayer: {
      fajr: { onTimeEnabled: true, beforeEnabled: false, beforeMinutes: 45 },
      sunrise: { onTimeEnabled: false, beforeEnabled: true, beforeMinutes: 45 },
      dhuhr: { onTimeEnabled: true, beforeEnabled: true, beforeMinutes: 45 },
      asr: { onTimeEnabled: true, beforeEnabled: true, beforeMinutes: 45 },
      maghrib: { onTimeEnabled: true, beforeEnabled: true, beforeMinutes: 45 },
      isha: { onTimeEnabled: true, beforeEnabled: true, beforeMinutes: 45 },
    },
  };
}

/**
 * "Tüm Vakitlere Uygula" işlemi: Ön hatırlatma durumunu ve süresini 6 vaktin tamamına uygular.
 */
export function applyBeforeRuleToAllPrayers(
  settings: ReminderSettings,
  beforeEnabled: boolean,
  beforeMinutes: number,
): ReminderSettings {
  const safeMinutes = clampReminderMinutes(beforeMinutes);
  const nextPerPrayer = { ...settings.perPrayer };

  for (const key of PRAYER_ORDER) {
    nextPerPrayer[key] = {
      ...settings.perPrayer[key],
      beforeEnabled,
      beforeMinutes: safeMinutes,
    };
  }

  return {
    ...settings,
    perPrayer: nextPerPrayer,
  };
}

/**
 * Depolamadan okunan JSON verisini güvenli biçimde ReminderSettings nesnesine dönüştürür.
 * Bozuk veya eksik alanlar varsa uygulamayı çökertmeden varsayılan değerlerle tamamlar.
 */
export function parseReminderSettings(rawJson: string | null): ReminderSettings {
  const defaults = createDefaultReminderSettings();
  if (!rawJson) {
    return defaults;
  }

  try {
    const parsed = JSON.parse(rawJson) as Partial<ReminderSettings> | null;
    if (!parsed || typeof parsed !== 'object') {
      return defaults;
    }

    const preSound: PreReminderSoundMode =
      parsed.preReminderSoundMode === 'silent' || parsed.preReminderSoundMode === 'soft-chime'
        ? parsed.preReminderSoundMode
        : defaults.preReminderSoundMode;

    const builtInTone: BuiltInToneId =
      parsed.builtInTone === 'adhan-makam' ||
      parsed.builtInTone === 'melody-soft' ||
      parsed.builtInTone === 'bell-chime'
        ? parsed.builtInTone
        : defaults.builtInTone;

    const volume =
      typeof parsed.volume === 'number'
        ? clampAudioVolume(parsed.volume, defaults.volume)
        : defaults.volume;

    const perPrayer: Record<PrayerKey, PrayerReminderRule> = { ...defaults.perPrayer };
    const rawPerPrayer = parsed.perPrayer as Partial<Record<PrayerKey, Partial<PrayerReminderRule>>> | undefined;

    for (const key of PRAYER_ORDER) {
      const candidate = rawPerPrayer?.[key];
      const defRule = defaults.perPrayer[key];
      perPrayer[key] = {
        onTimeEnabled:
          typeof candidate?.onTimeEnabled === 'boolean'
            ? candidate.onTimeEnabled
            : defRule.onTimeEnabled,
        beforeEnabled:
          typeof candidate?.beforeEnabled === 'boolean'
            ? candidate.beforeEnabled
            : defRule.beforeEnabled,
        beforeMinutes:
          typeof candidate?.beforeMinutes === 'number'
            ? clampReminderMinutes(candidate.beforeMinutes, defRule.beforeMinutes)
            : defRule.beforeMinutes,
      };
    }

    const rawFriday = parsed.fridayReminder;
    const fridayReminder = {
      enabled:
        typeof rawFriday?.enabled === 'boolean'
          ? rawFriday.enabled
          : defaults.fridayReminder.enabled,
      beforeMinutes:
        typeof rawFriday?.beforeMinutes === 'number'
          ? clampReminderMinutes(rawFriday.beforeMinutes, defaults.fridayReminder.beforeMinutes)
          : defaults.fridayReminder.beforeMinutes,
    };

    return {
      onTimeSoundEnabled:
        typeof parsed.onTimeSoundEnabled === 'boolean'
          ? parsed.onTimeSoundEnabled
          : defaults.onTimeSoundEnabled,
      preReminderSoundMode: preSound,
      volume,
      builtInTone,
      showKerahatIndicator:
        typeof parsed.showKerahatIndicator === 'boolean'
          ? parsed.showKerahatIndicator
          : defaults.showKerahatIndicator,
      fridayReminder,
      perPrayer,
    };
  } catch {
    return defaults;
  }
}

export interface EvaluateRemindersParams {
  previousNow: Date;
  currentNow: Date;
  today: DailyPrayerTimes;
  tomorrow: DailyPrayerTimes;
  settings: ReminderSettings;
  cityName: string;
}

/**
 * Bir sonraki ezan yaklaşırken çıkmak üzere olan mevcut vakit için parantez içi uyarı metni üretir.
 */
function getExitingPrayerHint(nextPrayer: PrayerKey): string {
  switch (nextPrayer) {
    case 'asr':
      return ' (Öğle vakti çıkmak üzere)';
    case 'maghrib':
      return ' (İkindi vakti çıkmak üzere)';
    case 'isha':
      return ' (Akşam vakti çıkmak üzere)';
    default:
      return '';
  }
}

/**
 * İki ardışık zaman damgası arasında tetiklenmesi gereken tüm tam vakit ve ön hatırlatma
 * olaylarını hesaplar. Gece yarısı geçişindeki yarının İmsak ön uyarısını da kapsar.
 */
export function evaluateDueReminders(params: EvaluateRemindersParams): ReminderEvent[] {
  const { previousNow, currentNow, today, tomorrow, settings, cityName } = params;
  const prevMs = previousNow.getTime();
  const currMs = currentNow.getTime();

  if (currMs <= prevMs) {
    return [];
  }

  const didCross = (targetMs: number): boolean => prevMs < targetMs && currMs >= targetMs;
  const preAudio: ReminderAudioAction =
    settings.preReminderSoundMode === 'soft-chime' ? 'soft-chime' : 'none';
  const onTimeAudio: ReminderAudioAction = settings.onTimeSoundEnabled ? 'full-adhan' : 'none';

  const events: ReminderEvent[] = [];
  const days: DailyPrayerTimes[] = [today, tomorrow];

  for (const day of days) {
    for (const key of PRAYER_ORDER) {
      const rule = settings.perPrayer[key];
      const prayerTime = day.times[key];
      const prayerTimeMs = prayerTime.getTime();

      // 1) Tam vakit giriş bildirimi
      if (rule.onTimeEnabled && didCross(prayerTimeMs)) {
        const label = PRAYER_LABELS_TR[key];
        events.push({
          id: `${day.dateIso}:${key}:on-time`,
          kind: 'on-time',
          prayer: key,
          title: `${label} Vakti Girdi`,
          body: `${cityName} için ${label} vakti girdi.`,
          audio: onTimeAudio,
          targetTime: prayerTime,
        });
      }

      // 2) Cuma günü Öğle vakti için özel Cuma hatırlatıcısı (çift bildirimi önler)
      const isFridayDhuhr = key === 'dhuhr' && prayerTime.getDay() === 5;
      if (isFridayDhuhr && settings.fridayReminder.enabled) {
        const minutes = clampReminderMinutes(settings.fridayReminder.beforeMinutes, 60);
        const triggerMs = prayerTimeMs - minutes * MINUTE_MS;

        if (didCross(triggerMs)) {
          events.push({
            id: `${day.dateIso}:dhuhr:friday:${minutes}`,
            kind: 'friday-jumuah',
            prayer: 'dhuhr',
            title: 'Hayırlı Cumalar — Cuma Vakti Yaklaşıyor',
            body: `${cityName} için Cuma ezanına ${minutes} dakika kaldı.`,
            audio: preAudio,
            targetTime: new Date(triggerMs),
          });
        }
        continue;
      }

      // 3) Standart vakit öncesi hatırlatma (ve Güneş öncesi Sabah namazı uyarısı)
      if (rule.beforeEnabled) {
        const minutes = clampReminderMinutes(rule.beforeMinutes);
        const triggerMs = prayerTimeMs - minutes * MINUTE_MS;

        if (didCross(triggerMs)) {
          if (key === 'sunrise') {
            events.push({
              id: `${day.dateIso}:sunrise:before:${minutes}`,
              kind: 'pre-sunrise',
              prayer: 'sunrise',
              title: 'Sabah Namazı Hatırlatması',
              body: `${cityName} için Güneşin doğmasına ${minutes} dakika kaldı (Sabah vakti çıkmak üzere).`,
              audio: preAudio,
              targetTime: new Date(triggerMs),
            });
          } else {
            const label = PRAYER_LABELS_TR[key];
            const exitingHint = getExitingPrayerHint(key);
            events.push({
              id: `${day.dateIso}:${key}:before:${minutes}`,
              kind: 'pre-prayer',
              prayer: key,
              title: `${label} Vaktine ${minutes} Dakika Kaldı`,
              body: `${cityName} için ${label} ezanına ${minutes} dakika kaldı${exitingHint}.`,
              audio: preAudio,
              targetTime: new Date(triggerMs),
            });
          }
        }
      }
    }
  }

  return events;
}
