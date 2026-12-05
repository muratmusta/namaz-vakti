import { describe, expect, it } from 'vitest';
import {
  calculateOfflinePrayerTimes,
  DEFAULT_CITY,
  formatHijriDateTr,
  getCelestialArcState,
  getSkyPhase,
} from '../src/index.js';

describe('@namaz-vakti/core gökyüzü evresi, yörünge ve Hicri takvim', () => {
  const yesterday = calculateOfflinePrayerTimes(DEFAULT_CITY, new Date(2026, 4, 14, 12, 0, 0));
  const today = calculateOfflinePrayerTimes(DEFAULT_CITY, new Date(2026, 4, 15, 12, 0, 0));
  const tomorrow = calculateOfflinePrayerTimes(DEFAULT_CITY, new Date(2026, 4, 16, 12, 0, 0));

  it('günün 6 atmosferik gökyüzü evresini doğru sınıflandırır', () => {
    expect(getSkyPhase(new Date(today.times.fajr.getTime() - 10 * 60_000), today)).toBe('night');
    expect(getSkyPhase(new Date(today.times.fajr.getTime() + 10 * 60_000), today)).toBe('dawn');
    expect(getSkyPhase(new Date(today.times.sunrise.getTime() + 30 * 60_000), today)).toBe('morning');
    expect(getSkyPhase(new Date(today.times.dhuhr.getTime() + 30 * 60_000), today)).toBe('noon');
    expect(getSkyPhase(new Date(today.times.asr.getTime() + 30 * 60_000), today)).toBe('afternoon');
    expect(getSkyPhase(new Date(today.times.maghrib.getTime() + 20 * 60_000), today)).toBe('dusk');
    expect(getSkyPhase(new Date(today.times.isha.getTime() + 20 * 60_000), today)).toBe('night');
  });

  it('gündüz ortasında Güneş yörüngesini ve vakit ilerleme yüzdesini doğru hesaplar', () => {
    const solarNoonMs = Math.round(
      (today.times.sunrise.getTime() + today.times.maghrib.getTime()) / 2,
    );
    const state = getCelestialArcState(new Date(solarNoonMs), today, tomorrow, yesterday);

    expect(state.celestialBody).toBe('sun');
    expect(state.arcProgress).toBeGreaterThan(0.45);
    expect(state.arcProgress).toBeLessThan(0.55);
    expect(state.arcStartLabel).toBe('Güneş');
    expect(state.arcEndLabel).toBe('Akşam');
    expect(state.prayerWindowProgress).toBeGreaterThanOrEqual(0);
    expect(state.prayerWindowProgress).toBeLessThanOrEqual(1);
  });

  it('gece saatlerinde Hilal (Ay) yörüngesine geçer', () => {
    const lateNight = new Date(today.times.isha.getTime() + 45 * 60_000);
    const state = getCelestialArcState(lateNight, today, tomorrow, yesterday);

    expect(state.phase).toBe('night');
    expect(state.celestialBody).toBe('moon');
    expect(state.arcProgress).toBeGreaterThan(0);
    expect(state.arcProgress).toBeLessThan(1);
    expect(state.arcStartLabel).toBe('Akşam');
    expect(state.arcEndLabel).toBe('Güneş');

    // İmsak öncesi gece saatlerinde de Hilal aktif ve ilerleme 0.5 üstünde olmalı
    const preFajr = new Date(today.times.fajr.getTime() - 30 * 60_000);
    const preFajrState = getCelestialArcState(preFajr, today, tomorrow, yesterday);
    expect(preFajrState.celestialBody).toBe('moon');
    expect(preFajrState.arcProgress).toBeGreaterThan(0.5);
    expect(preFajrState.arcProgress).toBeLessThan(1);
  });

  it('Türkçe Hicri tarih biçimlendiricisi geçerli yıl içeren metin döner', () => {
    const hijri = formatHijriDateTr(new Date(2026, 4, 15, 12, 0, 0));
    expect(hijri.length).toBeGreaterThan(5);
    expect(hijri).toMatch(/14\d{2}/);
  });
});
