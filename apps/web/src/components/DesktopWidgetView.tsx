import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Compass,
  Lock,
  MapPin,
  Maximize2,
  Moon,
  Sun,
  Unlock,
} from 'lucide-react';
import {
  type ActiveKerahatState,
  type CelestialArcState,
  type CityLocation,
  type CountdownState,
  createDefaultWidgetSettings,
  type DailyPrayerTimes,
  type DesktopWidgetSettings,
  getActiveKerahat,
  getCelestialArcState,
  getCountdownState,
  HybridPrayerService,
  PRAYER_LABELS_TR,
  PRAYER_ORDER,
  type PrayerKey,
  resolveStoredCityLocation,
  toLocalDateIso,
} from '@namaz-vakti/core';
import {
  BrowserCacheStorage,
  getDesktopWidgetSettings,
  openDesktopMainWindow,
  setDesktopWidgetIgnoreMouse,
  subscribeDesktopPreferencesChanged,
  subscribeDesktopWidgetSettings,
  updateDesktopWidgetSettings,
} from '../platform/bridge';

function formatClock(date: Date): string {
  return date.toLocaleTimeString('tr-TR', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Yenilenmiş Masaüstü Zemin Katmanı Widget Görünümü (?view=widget):
 * - Salt-görseldir: Asla bildirim veya ezan sesi tetiklemez.
 * - Vakte göre atmosferik ince parıltı, tabular-nums sayaç, vakit ilerleme çubuğu
 *   ve tek tıkla açılan 6 vakit listesi sunar.
 */
export function DesktopWidgetView() {
  const storage = useMemo(() => new BrowserCacheStorage(), []);
  const prayerService = useMemo(() => new HybridPrayerService({ storage }), [storage]);

  const readSavedCity = useCallback((): CityLocation => {
    return resolveStoredCityLocation(storage);
  }, [storage]);

  const [city, setCity] = useState<CityLocation>(readSavedCity);
  const [widgetSettings, setWidgetSettings] = useState<DesktopWidgetSettings>(
    createDefaultWidgetSettings,
  );
  const [schedule, setSchedule] = useState<{
    today: DailyPrayerTimes;
    tomorrow: DailyPrayerTimes;
  } | null>(null);
  const [countdown, setCountdown] = useState<CountdownState | null>(null);
  const [celestial, setCelestial] = useState<CelestialArcState | null>(null);
  const [activeKerahat, setActiveKerahat] = useState<ActiveKerahatState | null>(null);

  const loadSchedule = useCallback(
    async (targetCity: CityLocation) => {
      try {
        const now = new Date();
        const data = await prayerService.getTodayAndTomorrow(targetCity, now);
        setSchedule(data);
        setCountdown(getCountdownState(now, data.today, data.tomorrow));
        setCelestial(getCelestialArcState(now, data.today, data.tomorrow));
        setActiveKerahat(getActiveKerahat(now, data.today));
      } catch {
        // Çevrimdışı fallback korunduğu için mevcut görünüm bozulmaz.
      }
    },
    [prayerService],
  );

  useEffect(() => {
    let active = true;
    void getDesktopWidgetSettings().then((loaded) => {
      if (active) {
        setWidgetSettings(loaded);
      }
    });

    const unsubscribeSettings = subscribeDesktopWidgetSettings((next) => {
      setWidgetSettings(next);
    });

    const syncCity = () => {
      setCity(readSavedCity());
    };

    const unsubscribePrefs = subscribeDesktopPreferencesChanged(syncCity);
    window.addEventListener('storage', syncCity);

    return () => {
      active = false;
      unsubscribeSettings();
      unsubscribePrefs();
      window.removeEventListener('storage', syncCity);
    };
  }, [readSavedCity]);

  useEffect(() => {
    void loadSchedule(city);
  }, [city, loadSchedule]);

  // Gökyüzü evresini widget kök özniteliğine uygula (dinamik vurgu rengi)
  useEffect(() => {
    document.documentElement.dataset.theme = 'dynamic';
    document.documentElement.dataset.phase = celestial?.phase ?? 'night';
  }, [celestial?.phase]);

  useEffect(() => {
    if (!schedule) {
      return undefined;
    }

    const timer = window.setInterval(() => {
      const now = new Date();
      if (toLocalDateIso(now) !== schedule.today.dateIso) {
        void loadSchedule(city);
        return;
      }
      setCountdown(getCountdownState(now, schedule.today, schedule.tomorrow));
      setCelestial(getCelestialArcState(now, schedule.today, schedule.tomorrow));
      setActiveKerahat(getActiveKerahat(now, schedule.today));
    }, 1000);

    return () => window.clearInterval(timer);
  }, [schedule, city, loadSchedule]);

  const handleToggleExpand = () => {
    void updateDesktopWidgetSettings({ expanded: !widgetSettings.expanded });
  };

  const handleToggleLock = () => {
    void updateDesktopWidgetSettings({ locked: !widgetSettings.locked });
  };

  const handleUnlockHoverStart = () => {
    if (widgetSettings.locked) {
      setDesktopWidgetIgnoreMouse(false);
    }
  };

  const handleUnlockHoverEnd = () => {
    if (widgetSettings.locked) {
      setDesktopWidgetIgnoreMouse(true);
    }
  };

  const progressPct = Math.round((celestial?.prayerWindowProgress ?? 0) * 100);
  const isSun = (celestial?.celestialBody ?? 'sun') === 'sun';

  return (
    <div
      className="relative flex h-screen w-screen flex-col justify-between overflow-hidden rounded-3xl p-3.5 text-slate-100 shadow-2xl backdrop-blur-xl"
      style={{
        backgroundColor: `rgba(7, 11, 20, ${widgetSettings.opacity})`,
        border: '1px solid var(--accent-ring)',
      }}
    >
      {/* Yumuşak Atmosferik Üst Parıltı */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 left-1/2 h-24 w-44 -translate-x-1/2 rounded-full blur-2xl"
        style={{ backgroundColor: 'var(--bg-ambient)' }}
      />

      {/* Üst Sürükleme Çubuğu ve Hızlı Kontroller */}
      <div
        className={`relative z-10 flex items-center justify-between gap-2 ${
          widgetSettings.locked ? '' : 'widget-drag cursor-grab active:cursor-grabbing'
        }`}
      >
        <div className="flex min-w-0 items-center gap-1.5">
          <MapPin className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
          <span className="truncate text-xs font-semibold text-white">{city.name}</span>
          {activeKerahat ? (
            <span
              className="inline-flex shrink-0 items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[9px] font-semibold"
              style={{
                backgroundColor: 'var(--warm-soft)',
                color: 'var(--warm)',
                border: '1px solid var(--warm-ring)',
              }}
              title={`${activeKerahat.window.label} (${activeKerahat.remainingMinutes} dk kaldı)`}
            >
              <AlertTriangle className="h-2.5 w-2.5" />
              Kerahat
            </span>
          ) : (
            <span className="inline-flex shrink-0 items-center gap-0.5 text-[10px] text-slate-400">
              {isSun ? <Sun className="h-2.5 w-2.5" /> : <Moon className="h-2.5 w-2.5" />}
            </span>
          )}
          {widgetSettings.locked && (
            <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[9px] text-slate-300">
              Kilitli
            </span>
          )}
        </div>

        <div className="widget-no-drag flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={handleToggleLock}
            onMouseEnter={handleUnlockHoverStart}
            onMouseLeave={handleUnlockHoverEnd}
            className="rounded-lg p-1 transition"
            style={{
              backgroundColor: widgetSettings.locked ? 'var(--warm-soft)' : 'transparent',
              color: widgetSettings.locked ? 'var(--warm)' : 'var(--text-3)',
            }}
            title={
              widgetSettings.locked
                ? 'Widget Kilidini Aç'
                : 'Konumu Kilitle (Tıklama Geçirgen)'
            }
            aria-label={widgetSettings.locked ? 'Widget Kilidini Aç' : 'Konumu Kilitle'}
          >
            {widgetSettings.locked ? (
              <Lock className="h-3.5 w-3.5" />
            ) : (
              <Unlock className="h-3.5 w-3.5" />
            )}
          </button>

          {!widgetSettings.locked && (
            <>
              <button
                type="button"
                onClick={handleToggleExpand}
                className="rounded-lg p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
                title={widgetSettings.expanded ? 'Kompakt Görünüm' : '6 Vakti Göster'}
                aria-label={widgetSettings.expanded ? 'Kompakt Görünüm' : '6 Vakti Göster'}
              >
                {widgetSettings.expanded ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>

              <button
                type="button"
                onClick={openDesktopMainWindow}
                className="rounded-lg p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
                title="Ana Uygulamayı ve Ayarları Aç"
                aria-label="Ana Uygulamayı Aç"
              >
                <Maximize2 className="h-3.5 w-3.5" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Kompakt Geri Sayım ve İlerleme */}
      <div className="relative z-10 mt-1.5">
        <div className="flex items-end justify-between gap-2">
          <div>
            <p
              className="text-[10px] font-semibold uppercase tracking-[0.14em]"
              style={{ color: 'var(--accent)' }}
            >
              {countdown
                ? `${PRAYER_LABELS_TR[countdown.nextPrayer]} vaktine kalan`
                : 'Hesaplanıyor...'}
            </p>
            <p className="tabular-nums font-mono text-[30px] font-bold leading-tight tracking-tight text-white">
              {countdown?.formattedRemaining ?? '--:--:--'}
            </p>
          </div>

          {countdown && (
            <div
              className="rounded-2xl px-2.5 py-1.5 text-right"
              style={{
                backgroundColor: 'var(--accent-soft)',
                border: '1px solid var(--accent-ring)',
              }}
            >
              <p className="text-[9px] font-medium uppercase tracking-wide text-slate-300">
                {PRAYER_LABELS_TR[countdown.nextPrayer]}
              </p>
              <p
                className="tabular-nums font-mono text-sm font-bold"
                style={{ color: 'var(--accent)' }}
              >
                {formatClock(countdown.nextPrayerTime)}
              </p>
            </div>
          )}
        </div>

        {/* İnce Vakit İlerleme Çubuğu */}
        <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full transition-all duration-700"
            style={{
              width: `${progressPct}%`,
              background: 'linear-gradient(90deg, var(--arc-start), var(--arc-end))',
            }}
          />
        </div>
      </div>

      {/* Genişletilmiş 6 Vakit Listesi */}
      {widgetSettings.expanded && schedule && (
        <div className="relative z-10 mt-2.5 flex flex-1 flex-col justify-between border-t border-white/10 pt-2">
          <div className="grid grid-cols-1 gap-1">
            {PRAYER_ORDER.map((key: PrayerKey) => {
              const isCurrent = countdown?.currentPrayer === key;
              const isNext = countdown?.nextPrayer === key;

              return (
                <div
                  key={key}
                  className="flex items-center justify-between rounded-xl px-2.5 py-1 text-xs transition"
                  style={{
                    backgroundColor: isCurrent
                      ? 'var(--accent-soft)'
                      : isNext
                        ? 'rgba(255,255,255,0.06)'
                        : 'transparent',
                    border: isCurrent
                      ? '1px solid var(--accent-ring)'
                      : '1px solid transparent',
                    color: isCurrent
                      ? 'var(--accent)'
                      : isNext
                        ? '#f8fafc'
                        : '#cbd5e1',
                  }}
                >
                  <span className="flex items-center gap-1.5 font-medium">
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{
                        backgroundColor: isCurrent
                          ? 'var(--accent)'
                          : isNext
                            ? 'var(--warm)'
                            : 'rgba(148,163,184,0.45)',
                      }}
                    />
                    {PRAYER_LABELS_TR[key]}
                  </span>
                  <span className="tabular-nums font-mono font-semibold">
                    {formatClock(schedule.today.times[key])}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-400">
            <span className="inline-flex items-center gap-1">
              <Compass className="h-3 w-3" style={{ color: 'var(--accent)' }} />
              Kıble {schedule.today.qiblaDegrees}°
            </span>
            <span>{celestial?.phaseLabel ?? 'Namaz Vakti'}</span>
          </div>
        </div>
      )}
    </div>
  );
}
