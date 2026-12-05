import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { CalendarDays, Clock, Monitor, SlidersHorizontal } from 'lucide-react';
import {
  type ActiveKerahatState,
  type CelestialArcState,
  type CityLocation,
  type CountdownState,
  createDefaultWidgetSettings,
  type DailyPrayerTimes,
  type DesktopWidgetSettings,
  evaluateDueReminders,
  getActiveKerahat,
  getCelestialArcState,
  getCountdownState,
  getKerahatWindows,
  HybridPrayerService,
  parseReminderSettings,
  PRAYER_LABELS_TR,
  PRAYER_ORDER,
  type ReminderSettings,
  resolveStoredCityLocation,
  saveSelectedCityLocation,
  toLocalDateIso,
} from '@namaz-vakti/core';
import {
  BrowserCacheStorage,
  getDesktopWidgetSettings,
  isDesktopEnvironment,
  notifyDesktopPreferencesChanged,
  sendPlatformNotification,
  subscribeDesktopWidgetSettings,
  updateDesktopTrayStatus,
  updateDesktopWidgetSettings,
} from './platform/bridge';
import { audioAlertService } from './services/audio-alert';
import { CustomTitleBar, type ThemeMode } from './components/CustomTitleBar';
import { CityPickerDialog } from './components/CityPickerDialog';
import { SolarHeroCard } from './components/SolarHeroCard';
import { PrayerTimeline } from './components/PrayerTimeline';
import { CalendarAndEventsPanel } from './components/CalendarAndEventsPanel';
import { ReminderSettingsPanel } from './components/ReminderSettingsPanel';
import { DesktopWidgetSettingsCard } from './components/DesktopWidgetSettingsCard';

const REMINDER_SETTINGS_KEY = 'namaz_vakti:reminder_settings_v1';
const THEME_STORAGE_KEY = 'namaz_vakti:theme_mode_v1';

type ActiveTab = 'times' | 'calendar' | 'reminders' | 'widget';

function parseThemeMode(raw: string | null): ThemeMode {
  if (raw === 'dynamic' || raw === 'dark' || raw === 'light') {
    return raw;
  }
  return 'dynamic';
}

export default function App() {
  const storage = useMemo(() => new BrowserCacheStorage(), []);
  const prayerService = useMemo(() => new HybridPrayerService({ storage }), [storage]);
  const desktopMode = useMemo(() => isDesktopEnvironment(), []);
  const prefersReducedMotion = useReducedMotion();

  const [activeTab, setActiveTab] = useState<ActiveTab>('times');
  const [themeMode, setThemeMode] = useState<ThemeMode>(() =>
    parseThemeMode(storage.getItem(THEME_STORAGE_KEY)),
  );
  const [selectedCity, setSelectedCity] = useState<CityLocation>(() =>
    resolveStoredCityLocation(storage),
  );

  const [reminderSettings, setReminderSettings] = useState<ReminderSettings>(() =>
    parseReminderSettings(storage.getItem(REMINDER_SETTINGS_KEY)),
  );
  const [widgetSettings, setWidgetSettings] = useState<DesktopWidgetSettings>(
    createDefaultWidgetSettings,
  );

  const [customAudioName, setCustomAudioName] = useState<string | null>(null);
  const [nowDate, setNowDate] = useState<Date>(() => new Date());
  const [schedule, setSchedule] = useState<{
    today: DailyPrayerTimes;
    tomorrow: DailyPrayerTimes;
  } | null>(null);
  const [countdown, setCountdown] = useState<CountdownState | null>(null);
  const [celestial, setCelestial] = useState<CelestialArcState | null>(null);
  const [activeKerahat, setActiveKerahat] = useState<ActiveKerahatState | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const lastTickRef = useRef<Date>(new Date());
  const triggeredIdsRef = useRef<Set<string>>(new Set());

  // Açılışta IndexedDB'deki kalıcı özel ezan dosyasını geri yükle
  useEffect(() => {
    let active = true;
    void audioAlertService.initFromStorage().then((savedName) => {
      if (active && savedName) {
        setCustomAudioName(savedName);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Tema ve dinamik gökyüzü evresi özniteliklerini <html> köküne senkronize et
  useEffect(() => {
    document.documentElement.dataset.theme = themeMode;
    document.documentElement.dataset.phase = celestial?.phase ?? 'night';
  }, [themeMode, celestial?.phase]);

  const handleThemeChange = useCallback(
    (nextMode: ThemeMode) => {
      setThemeMode(nextMode);
      storage.setItem(THEME_STORAGE_KEY, nextMode);
    },
    [storage],
  );

  // Masaüstü kipindeyken widget ayarlarını ana süreçle senkronize tut
  useEffect(() => {
    if (!desktopMode) {
      return undefined;
    }
    let active = true;
    void getDesktopWidgetSettings().then((loaded) => {
      if (active) {
        setWidgetSettings(loaded);
      }
    });
    const unsubscribe = subscribeDesktopWidgetSettings((next) => {
      setWidgetSettings(next);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [desktopMode]);

  const handleUpdateWidgetSettings = useCallback(
    async (patch: Partial<DesktopWidgetSettings>) => {
      const updated = await updateDesktopWidgetSettings(patch);
      setWidgetSettings(updated);
    },
    [],
  );

  const handleUpdateSettings = useCallback(
    (next: ReminderSettings) => {
      setReminderSettings(next);
      storage.setItem(REMINDER_SETTINGS_KEY, JSON.stringify(next));
      if (!next.onTimeSoundEnabled) {
        audioAlertService.stop();
      }
    },
    [storage],
  );

  const loadSchedule = useCallback(
    async (city: CityLocation) => {
      setIsLoading(true);
      setErrorMessage(null);
      try {
        const now = new Date();
        const data = await prayerService.getTodayAndTomorrow(city, now);
        setSchedule(data);
        setNowDate(now);
        setCountdown(getCountdownState(now, data.today, data.tomorrow));
        setCelestial(getCelestialArcState(now, data.today, data.tomorrow));
        setActiveKerahat(getActiveKerahat(now, data.today));
        lastTickRef.current = now;
      } catch (error) {
        const detail = error instanceof Error ? error.message : 'Vakitler hesaplanamadı.';
        setErrorMessage(detail);
      } finally {
        setIsLoading(false);
      }
    },
    [prayerService],
  );

  useEffect(() => {
    void loadSchedule(selectedCity);
  }, [selectedCity, loadSchedule]);

  // Her saniye çalışan geri sayım, gökyüzü yörüngesi, kerahat, tray ve hatırlatıcı motoru
  useEffect(() => {
    if (!schedule) {
      return undefined;
    }

    const intervalId = window.setInterval(() => {
      const now = new Date();

      if (toLocalDateIso(now) !== schedule.today.dateIso) {
        triggeredIdsRef.current.clear();
        void loadSchedule(selectedCity);
        return;
      }

      const nextState = getCountdownState(now, schedule.today, schedule.tomorrow);
      setNowDate(now);
      setCountdown(nextState);
      setCelestial(getCelestialArcState(now, schedule.today, schedule.tomorrow));
      setActiveKerahat(getActiveKerahat(now, schedule.today));

      const nextLabel = PRAYER_LABELS_TR[nextState.nextPrayer];
      updateDesktopTrayStatus(
        `${selectedCity.name} • ${nextLabel} vaktine ${nextState.formattedRemaining}`,
      );

      const dueEvents = evaluateDueReminders({
        previousNow: lastTickRef.current,
        currentNow: now,
        today: schedule.today,
        tomorrow: schedule.tomorrow,
        settings: reminderSettings,
        cityName: selectedCity.name,
      });
      lastTickRef.current = now;

      for (const event of dueEvents) {
        if (triggeredIdsRef.current.has(event.id)) {
          continue;
        }
        triggeredIdsRef.current.add(event.id);

        void sendPlatformNotification(event.title, event.body);

        if (event.audio === 'full-adhan') {
          void audioAlertService.playMainAlert({
            volume: reminderSettings.volume,
            builtInTone: reminderSettings.builtInTone,
          });
        } else if (event.audio === 'soft-chime') {
          void audioAlertService.playSoftPreReminder({
            volume: reminderSettings.volume,
          });
        }
      }
    }, 1000);

    return () => window.clearInterval(intervalId);
  }, [schedule, selectedCity, reminderSettings, loadSchedule]);

  const handleCitySelect = (city: CityLocation) => {
    saveSelectedCityLocation(storage, city);
    setSelectedCity(city);
    setFeedbackMessage(null);
    notifyDesktopPreferencesChanged();
  };

  const handleTestMainAlert = async () => {
    setFeedbackMessage(null);
    const notifResult = await sendPlatformNotification(
      'Namaz Vakti — Ezan / Vakit Testi',
      `${selectedCity.name} için tam vakit bildirimi aktif.`,
    );
    const audioResult = reminderSettings.onTimeSoundEnabled
      ? await audioAlertService.playMainAlert({
          volume: reminderSettings.volume,
          builtInTone: reminderSettings.builtInTone,
        })
      : { ok: true };

    if (!notifResult.delivered && notifResult.message) {
      setFeedbackMessage(notifResult.message);
    } else if (!audioResult.ok && audioResult.error) {
      setFeedbackMessage(audioResult.error);
    } else {
      setFeedbackMessage('Tam vakit bildirimi ve ana ses başarıyla test edildi.');
    }
  };

  const handleTestPreAlert = async () => {
    setFeedbackMessage(null);
    const notifResult = await sendPlatformNotification(
      'Ön Hatırlatma Testi (60 Dakika Kala)',
      `${selectedCity.name} için sıradaki ezan vaktine 60 dakika kaldı.`,
    );
    const audioResult =
      reminderSettings.preReminderSoundMode === 'soft-chime'
        ? await audioAlertService.playSoftPreReminder({
            volume: reminderSettings.volume,
          })
        : { ok: true };

    if (!notifResult.delivered && notifResult.message) {
      setFeedbackMessage(notifResult.message);
    } else if (!audioResult.ok && audioResult.error) {
      setFeedbackMessage(audioResult.error);
    } else {
      setFeedbackMessage(
        reminderSettings.preReminderSoundMode === 'soft-chime'
          ? 'Ön hatırlatma bildirimi ve hafif uyarı tonu test edildi.'
          : 'Sessiz ön hatırlatma bildirimi test edildi.',
      );
    }
  };

  const handleSelectAudioFile = async (file: File) => {
    const name = await audioAlertService.setCustomAudioFile(file);
    setCustomAudioName(name);
    setFeedbackMessage(`Özel ezan sesi kalıcı olarak kaydedildi: ${name}`);
  };

  const handleClearAudioFile = async () => {
    await audioAlertService.clearCustomAudio();
    setCustomAudioName(null);
    setFeedbackMessage('Özel ses kaldırıldı; yerleşik ses profiline dönüldü.');
  };

  const kerahatWindows = useMemo(
    () => (schedule ? getKerahatWindows(schedule.today) : []),
    [schedule],
  );
  const isTodayFriday = schedule ? schedule.today.times.dhuhr.getDay() === 5 : false;
  const activeBeforeCount = PRAYER_ORDER.filter(
    (key) => reminderSettings.perPrayer[key].beforeEnabled,
  ).length;

  const navTabs: ReadonlyArray<{
    id: ActiveTab;
    label: string;
    icon: typeof Clock;
    badge?: number;
  }> = desktopMode
    ? [
        { id: 'times', label: 'Vakitler', icon: Clock },
        { id: 'calendar', label: 'Takvim', icon: CalendarDays },
        { id: 'reminders', label: 'Uyarılar', icon: SlidersHorizontal, badge: activeBeforeCount },
        { id: 'widget', label: 'Widget', icon: Monitor },
      ]
    : [
        { id: 'times', label: 'Vakitler', icon: Clock },
        { id: 'calendar', label: 'Takvim', icon: CalendarDays },
        { id: 'reminders', label: 'Uyarılar', icon: SlidersHorizontal, badge: activeBeforeCount },
      ];

  return (
    <div className="flex min-h-screen flex-col">
      {/* Özel Modern Başlık Çubuğu */}
      <CustomTitleBar
        themeMode={themeMode}
        onThemeChange={handleThemeChange}
        source={schedule?.today.source ?? null}
        syncWarning={schedule?.today.syncWarning}
        isLoading={isLoading}
        onRefresh={() => void loadSchedule(selectedCity)}
      />

      {/* Ana İçerik Akışı */}
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-3.5 px-4 py-4">
        {/* Şehir Arama Komutu (81 İl + Dünya + Özel) + Miladi & Hicri Tarih */}
        <CityPickerDialog
          selectedCity={selectedCity}
          onSelectCity={handleCitySelect}
          now={nowDate}
        />

        {/* Yay Animasyonlu Sekme Çubuğu */}
        <nav
          aria-label="Görünüm Sekmeleri"
          className="glass-subtle relative grid gap-1 rounded-2xl p-1"
          style={{ gridTemplateColumns: `repeat(${navTabs.length}, minmax(0, 1fr))` }}
        >
          {navTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className="relative z-10 inline-flex items-center justify-center gap-1 rounded-xl py-2 text-[11px] font-semibold transition-colors"
                style={{ color: isActive ? 'var(--accent-fg)' : 'var(--text-2)' }}
              >
                {isActive && (
                  <motion.span
                    layoutId="active-nav-tab"
                    className="absolute inset-0 -z-10 rounded-xl shadow-sm"
                    style={{ backgroundColor: 'var(--accent)' }}
                    transition={
                      prefersReducedMotion
                        ? { duration: 0 }
                        : { type: 'spring', stiffness: 420, damping: 32 }
                    }
                  />
                )}
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{tab.label}</span>
                {typeof tab.badge === 'number' && (
                  <span
                    className="tabular-nums rounded-full px-1.5 py-0.5 text-[9px] font-bold"
                    style={{
                      backgroundColor: isActive
                        ? 'oklch(0 0 0 / 0.18)'
                        : 'var(--surface-1)',
                      color: isActive ? 'var(--accent-fg)' : 'var(--accent)',
                    }}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Hata veya Bilgi Uyarıları */}
        {errorMessage && (
          <div
            role="alert"
            className="rounded-2xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2.5 text-xs text-rose-200"
          >
            {errorMessage}
          </div>
        )}

        {feedbackMessage && (
          <div
            className="rounded-2xl px-3.5 py-2 text-xs font-medium"
            style={{
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent)',
              border: '1px solid var(--accent-ring)',
            }}
          >
            {feedbackMessage}
          </div>
        )}

        {/* Akıcı Sekme İçerikleri */}
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={activeTab}
            initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="flex flex-1 flex-col gap-3.5"
          >
            {activeTab === 'calendar' ? (
              <CalendarAndEventsPanel
                city={selectedCity}
                prayerService={prayerService}
                now={nowDate}
              />
            ) : activeTab === 'reminders' ? (
              <ReminderSettingsPanel
                settings={reminderSettings}
                onChange={handleUpdateSettings}
                customAudioName={customAudioName}
                onSelectAudioFile={(file) => void handleSelectAudioFile(file)}
                onClearAudioFile={() => void handleClearAudioFile()}
                onTestMainAlert={() => void handleTestMainAlert()}
                onTestPreAlert={() => void handleTestPreAlert()}
                onStopAudio={() => audioAlertService.stop()}
              />
            ) : activeTab === 'widget' && desktopMode ? (
              <DesktopWidgetSettingsCard
                settings={widgetSettings}
                onUpdate={(patch) => void handleUpdateWidgetSettings(patch)}
              />
            ) : (
              <>
                {schedule?.today.syncWarning && (
                  <div
                    className="rounded-2xl px-3.5 py-2 text-xs"
                    style={{
                      backgroundColor: 'var(--warm-soft)',
                      color: 'var(--warm)',
                      border: '1px solid var(--warm-ring)',
                    }}
                  >
                    {schedule.today.syncWarning}
                  </div>
                )}

                <SolarHeroCard
                  countdown={countdown}
                  celestial={celestial}
                  qiblaDegrees={schedule?.today.qiblaDegrees ?? null}
                />

                {schedule && (
                  <PrayerTimeline
                    today={schedule.today}
                    countdown={countdown}
                    celestial={celestial}
                    reminderSettings={reminderSettings}
                    activeKerahat={activeKerahat}
                    kerahatWindows={kerahatWindows}
                    isTodayFriday={isTodayFriday}
                  />
                )}

                <footer className="mt-auto flex items-center justify-between pt-1 text-[10px] text-skin-3">
                  <span>
                    {desktopMode
                      ? widgetSettings.enabled
                        ? 'Masaüstü Widget Aktif • Sistem Tepsisinde'
                        : 'Masaüstü Modu • Sistem Tepsisinde'
                      : 'Tarayıcı Modu • adhan-js açık kaynak çekirdek'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveTab(desktopMode ? 'widget' : 'calendar')}
                    className="font-medium transition hover:underline"
                    style={{ color: 'var(--accent)' }}
                  >
                    {desktopMode ? 'Widget Ayarları →' : 'Aylık İmsakiye →'}
                  </button>
                </footer>
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}
