import { describe, expect, it } from 'vitest';
import {
  applyBeforeRuleToAllPrayers,
  calculateOfflinePrayerTimes,
  clampReminderMinutes,
  createDefaultReminderSettings,
  DEFAULT_CITY,
  evaluateDueReminders,
  getActiveKerahat,
  getKerahatWindows,
  parseReminderSettings,
  PRAYER_ORDER,
} from '../src/index.js';

describe('@namaz-vakti/core hatırlatıcı ve kerahat motoru', () => {
  it('özel dakika sınırlarını ve bozuk JSON ayarlarını güvenli biçimde yönetir', () => {
    expect(clampReminderMinutes(0)).toBe(1);
    expect(clampReminderMinutes(-15)).toBe(1);
    expect(clampReminderMinutes(240)).toBe(180);
    expect(clampReminderMinutes(44.6)).toBe(45);
    expect(clampReminderMinutes(Number.NaN, 30)).toBe(30);

    const fromBrokenJson = parseReminderSettings('{bozuk-json');
    expect(fromBrokenJson).toEqual(createDefaultReminderSettings());

    const partial = parseReminderSettings(
      JSON.stringify({
        preReminderSoundMode: 'silent',
        perPrayer: { asr: { beforeMinutes: 999 } },
      }),
    );
    expect(partial.preReminderSoundMode).toBe('silent');
    expect(partial.perPrayer.asr.beforeMinutes).toBe(180);
    expect(partial.perPrayer.sunrise.onTimeEnabled).toBe(false);
  });

  it('tüm vakitlere uygula yardımcısı 6 vaktin ön hatırlatma ayarını günceller', () => {
    const initial = createDefaultReminderSettings();
    const updated = applyBeforeRuleToAllPrayers(initial, true, 60);

    for (const key of PRAYER_ORDER) {
      expect(updated.perPrayer[key].beforeEnabled).toBe(true);
      expect(updated.perPrayer[key].beforeMinutes).toBe(60);
    }
    // Tam vakit giriş ayarı bozulmamalı (ör. Güneş hâlâ false)
    expect(updated.perPrayer.sunrise.onTimeEnabled).toBe(false);
  });

  it('İkindi ezanından 60 dk önce hafif uyarı tonuyla ve Öğle vakti çıkmak üzere metniyle tetiklenir', () => {
    const thursday = new Date(2026, 4, 14, 12, 0, 0); // Perşembe
    const friday = new Date(2026, 4, 15, 12, 0, 0);
    const today = calculateOfflinePrayerTimes(DEFAULT_CITY, thursday);
    const tomorrow = calculateOfflinePrayerTimes(DEFAULT_CITY, friday);

    const settings = applyBeforeRuleToAllPrayers(createDefaultReminderSettings(), true, 60);
    const triggerMs = today.times.asr.getTime() - 60 * 60_000;

    const events = evaluateDueReminders({
      previousNow: new Date(triggerMs - 1000),
      currentNow: new Date(triggerMs),
      today,
      tomorrow,
      settings,
      cityName: 'İstanbul',
    });

    expect(events).toHaveLength(1);
    expect(events[0]?.kind).toBe('pre-prayer');
    expect(events[0]?.prayer).toBe('asr');
    expect(events[0]?.audio).toBe('soft-chime');
    expect(events[0]?.body).toContain('60 dakika kaldı');
    expect(events[0]?.body).toContain('Öğle vakti çıkmak üzere');
  });

  it('Güneş doğmadan 45 dk önce Sabah namazı uyarısı üretir ve Güneş doğuşunda ezan çalmaz', () => {
    const thursday = new Date(2026, 4, 14, 12, 0, 0);
    const friday = new Date(2026, 4, 15, 12, 0, 0);
    const today = calculateOfflinePrayerTimes(DEFAULT_CITY, thursday);
    const tomorrow = calculateOfflinePrayerTimes(DEFAULT_CITY, friday);
    const settings = createDefaultReminderSettings();

    const preSunriseMs = today.times.sunrise.getTime() - 45 * 60_000;
    const preEvents = evaluateDueReminders({
      previousNow: new Date(preSunriseMs - 1000),
      currentNow: new Date(preSunriseMs),
      today,
      tomorrow,
      settings,
      cityName: 'İstanbul',
    });

    expect(preEvents).toHaveLength(1);
    expect(preEvents[0]?.kind).toBe('pre-sunrise');
    expect(preEvents[0]?.title).toContain('Sabah Namazı');
    expect(preEvents[0]?.audio).toBe('soft-chime');

    // Güneş tam doğduğunda varsayılan olarak onTimeEnabled false olduğu için bildirim üretilmemeli
    const onSunriseMs = today.times.sunrise.getTime();
    const onSunriseEvents = evaluateDueReminders({
      previousNow: new Date(onSunriseMs - 1000),
      currentNow: new Date(onSunriseMs),
      today,
      tomorrow,
      settings,
      cityName: 'İstanbul',
    });
    expect(onSunriseEvents).toHaveLength(0);
  });

  it('Cuma günü Öğle ezanından 60 dk önce özel Cuma bildirimi üretir ve çift bildirim oluşturmaz', () => {
    const friday = new Date(2026, 4, 15, 12, 0, 0); // 15 Mayıs 2026 Cuma
    const saturday = new Date(2026, 4, 16, 12, 0, 0);
    expect(friday.getDay()).toBe(5);

    const today = calculateOfflinePrayerTimes(DEFAULT_CITY, friday);
    const tomorrow = calculateOfflinePrayerTimes(DEFAULT_CITY, saturday);
    const settings = createDefaultReminderSettings();

    const fridayTriggerMs = today.times.dhuhr.getTime() - 60 * 60_000;
    const fridayEvents = evaluateDueReminders({
      previousNow: new Date(fridayTriggerMs - 1000),
      currentNow: new Date(fridayTriggerMs),
      today,
      tomorrow,
      settings,
      cityName: 'İstanbul',
    });

    expect(fridayEvents).toHaveLength(1);
    expect(fridayEvents[0]?.kind).toBe('friday-jumuah');
    expect(fridayEvents[0]?.title).toContain('Cuma');

    // Normal 45 dk kala Öğle ön hatırlatması Cuma günü çift tetiklenmemeli
    const regularDhuhrMs = today.times.dhuhr.getTime() - 45 * 60_000;
    const duplicateCheck = evaluateDueReminders({
      previousNow: new Date(regularDhuhrMs - 1000),
      currentNow: new Date(regularDhuhrMs),
      today,
      tomorrow,
      settings,
      cityName: 'İstanbul',
    });
    expect(duplicateCheck).toHaveLength(0);
  });

  it('gece yarısı geçişinde yarının İmsak ön hatırlatmasını bu geceden yakalar', () => {
    const today = calculateOfflinePrayerTimes(DEFAULT_CITY, new Date(2026, 4, 14, 12, 0, 0));
    const tomorrow = calculateOfflinePrayerTimes(DEFAULT_CITY, new Date(2026, 4, 15, 12, 0, 0));
    // Yarının İmsak vaktini 00:30 olarak simüle et
    const simulatedTomorrow = {
      ...tomorrow,
      times: {
        ...tomorrow.times,
        fajr: new Date(2026, 4, 15, 0, 30, 0),
      },
    };

    const settings = createDefaultReminderSettings();
    settings.perPrayer.fajr.beforeEnabled = true;
    settings.perPrayer.fajr.beforeMinutes = 60;

    // 14 Mayıs 23:30 anı -> yarının 00:30 İmsak vaktine tam 60 dk kala
    const triggerMs = new Date(2026, 4, 14, 23, 30, 0).getTime();
    const events = evaluateDueReminders({
      previousNow: new Date(triggerMs - 1000),
      currentNow: new Date(triggerMs),
      today,
      tomorrow: simulatedTomorrow,
      settings,
      cityName: 'İstanbul',
    });

    expect(events).toHaveLength(1);
    expect(events[0]?.prayer).toBe('fajr');
    expect(events[0]?.kind).toBe('pre-prayer');
  });

  it('gün içindeki 3 kerahat penceresini ve aktif kerahat durumunu doğru tespit eder', () => {
    const today = calculateOfflinePrayerTimes(DEFAULT_CITY, new Date(2026, 4, 14, 12, 0, 0));
    const windows = getKerahatWindows(today);

    expect(windows).toHaveLength(3);
    expect(windows[0]?.type).toBe('after-sunrise');
    expect(windows[1]?.type).toBe('before-dhuhr');
    expect(windows[2]?.type).toBe('before-maghrib');

    // Güneş doğuşundan 20 dk sonra aktif kerahat olmalı (25 dk kalmış olmalı)
    const afterSunriseNow = new Date(today.times.sunrise.getTime() + 20 * 60_000);
    const activeSunrise = getActiveKerahat(afterSunriseNow, today);
    expect(activeSunrise?.window.type).toBe('after-sunrise');
    expect(activeSunrise?.remainingMinutes).toBe(25);

    // Öğle ezanından 10 dk önce istiva kerahati aktif olmalı
    const beforeDhuhrNow = new Date(today.times.dhuhr.getTime() - 10 * 60_000);
    const activeDhuhr = getActiveKerahat(beforeDhuhrNow, today);
    expect(activeDhuhr?.window.type).toBe('before-dhuhr');
    expect(activeDhuhr?.remainingMinutes).toBe(10);

    // Akşam ezanından 30 dk önce akşam kerahati aktif olmalı
    const beforeMaghribNow = new Date(today.times.maghrib.getTime() - 30 * 60_000);
    const activeMaghrib = getActiveKerahat(beforeMaghribNow, today);
    expect(activeMaghrib?.window.type).toBe('before-maghrib');
    expect(activeMaghrib?.remainingMinutes).toBe(30);

    // Öğle ezanından 30 dk sonra kerahat olmamalı
    const normalMidday = new Date(today.times.dhuhr.getTime() + 30 * 60_000);
    expect(getActiveKerahat(normalMidday, today)).toBeNull();
  });
});
