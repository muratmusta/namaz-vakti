import {
  AlertTriangle,
  Bell,
  BellRing,
  CloudSun,
  Moon,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
} from 'lucide-react';
import {
  type ActiveKerahatState,
  type CelestialArcState,
  type CountdownState,
  type DailyPrayerTimes,
  type KerahatWindow,
  PRAYER_LABELS_TR,
  PRAYER_ORDER,
  type PrayerKey,
  type ReminderSettings,
} from '@namaz-vakti/core';

interface PrayerTimelineProps {
  today: DailyPrayerTimes;
  countdown: CountdownState | null;
  celestial: CelestialArcState | null;
  reminderSettings: ReminderSettings;
  activeKerahat: ActiveKerahatState | null;
  kerahatWindows: KerahatWindow[];
  isTodayFriday: boolean;
}

const PRAYER_ICONS: Record<PrayerKey, typeof Sun> = {
  fajr: Sparkles,
  sunrise: Sunrise,
  dhuhr: Sun,
  asr: CloudSun,
  maghrib: Sunset,
  isha: Moon,
};

function formatClock(date: Date): string {
  return date.toLocaleTimeString('tr-TR', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Pillars & Sajda ilhamlı, dingin hiyerarşili 6 vakit zaman çizelgesi ve Kerahat göstergesi.
 */
export function PrayerTimeline({
  today,
  countdown,
  celestial,
  reminderSettings,
  activeKerahat,
  kerahatWindows,
  isTodayFriday,
}: PrayerTimelineProps) {
  const currentIdx = countdown?.currentPrayer
    ? PRAYER_ORDER.indexOf(countdown.currentPrayer)
    : -1;
  const activeProgressPct = Math.round((celestial?.prayerWindowProgress ?? 0) * 100);

  return (
    <div className="flex flex-col gap-3">
      {/* Aktif Kerahat Uyarısı */}
      {reminderSettings.showKerahatIndicator && activeKerahat && (
        <section
          role="status"
          className="rounded-2xl p-3.5 backdrop-blur-md"
          style={{
            backgroundColor: 'var(--warm-soft)',
            border: '1px solid var(--warm-ring)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className="inline-flex items-center gap-1.5 text-xs font-semibold"
              style={{ color: 'var(--warm)' }}
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              Kerahat Vakti: {activeKerahat.window.label}
            </span>
            <span
              className="tabular-nums rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold"
              style={{
                backgroundColor: 'var(--surface-1)',
                color: 'var(--warm)',
              }}
            >
              {activeKerahat.remainingMinutes} dk kaldı
            </span>
          </div>
          <p className="mt-1 text-[11px] text-skin-2">
            {activeKerahat.window.description} (Bitiş: {formatClock(activeKerahat.window.end)})
          </p>
        </section>
      )}

      {/* 6 Vakit Kart Listesi */}
      <section aria-label="Günlük Namaz Vakitleri" className="flex flex-col gap-2">
        {PRAYER_ORDER.map((key: PrayerKey, index: number) => {
          const Icon = PRAYER_ICONS[key];
          const isCurrent = countdown?.currentPrayer === key;
          const isNext = countdown?.nextPrayer === key;
          const isPassed = currentIdx !== -1 && index < currentIdx;
          const rule = reminderSettings.perPrayer[key];
          const showFridayBadge =
            key === 'dhuhr' && isTodayFriday && reminderSettings.fridayReminder.enabled;

          return (
            <div
              key={key}
              className="relative overflow-hidden rounded-2xl px-3.5 py-3 transition-all duration-300"
              style={{
                backgroundColor: isCurrent
                  ? 'var(--accent-soft)'
                  : isNext
                    ? 'var(--surface-2)'
                    : 'var(--surface-1)',
                border: isCurrent
                  ? '1px solid var(--accent-ring)'
                  : isNext
                    ? '1px solid var(--border-strong)'
                    : '1px solid var(--border-hairline)',
                opacity: isPassed ? 0.72 : 1,
              }}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
                    style={{
                      backgroundColor: isCurrent
                        ? 'var(--accent)'
                        : isNext
                          ? 'var(--warm-soft)'
                          : 'var(--surface-subtle)',
                      color: isCurrent
                        ? 'var(--accent-fg)'
                        : isNext
                          ? 'var(--warm)'
                          : 'var(--text-2)',
                    }}
                  >
                    <Icon className="h-4 w-4" />
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-skin-1">
                        {PRAYER_LABELS_TR[key]}
                      </span>
                      {isCurrent && (
                        <span
                          className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                          style={{
                            backgroundColor: 'var(--accent)',
                            color: 'var(--accent-fg)',
                          }}
                        >
                          Şu an
                        </span>
                      )}
                      {isNext && (
                        <span
                          className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
                          style={{
                            backgroundColor: 'var(--warm-soft)',
                            color: 'var(--warm)',
                          }}
                        >
                          Sıradaki
                        </span>
                      )}
                    </div>

                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[10px] text-skin-3">
                      {showFridayBadge ? (
                        <span
                          className="inline-flex items-center gap-1 font-medium"
                          style={{ color: 'var(--warm)' }}
                        >
                          <BellRing className="h-2.5 w-2.5" />
                          Cuma {reminderSettings.fridayReminder.beforeMinutes} dk önce
                        </span>
                      ) : rule.beforeEnabled ? (
                        <span
                          className="inline-flex items-center gap-1 font-medium"
                          style={{ color: 'var(--accent)' }}
                        >
                          <BellRing className="h-2.5 w-2.5" />
                          {key === 'sunrise'
                            ? `Sabah uyarısı ${rule.beforeMinutes} dk önce`
                            : `${rule.beforeMinutes} dk önce`}
                        </span>
                      ) : null}

                      {rule.onTimeEnabled && (
                        <span className="inline-flex items-center gap-0.5 text-skin-3">
                          <Bell className="h-2.5 w-2.5" />
                          Vakit girişi
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <span
                  className="tabular-nums shrink-0 font-mono text-base font-bold"
                  style={{ color: isCurrent ? 'var(--accent)' : 'var(--text-1)' }}
                >
                  {formatClock(today.times[key])}
                </span>
              </div>

              {/* Aktif Vakit Alt İlerleme Çizgisi */}
              {isCurrent && (
                <div
                  className="mt-2.5 h-1 w-full overflow-hidden rounded-full"
                  style={{ backgroundColor: 'var(--surface-subtle)' }}
                >
                  <div
                    className="h-full rounded-full transition-all duration-700"
                    style={{
                      width: `${activeProgressPct}%`,
                      backgroundColor: 'var(--accent)',
                    }}
                  />
                </div>
              )}
            </div>
          );
        })}
      </section>

      {/* Günün 3 Kerahat Saat Aralığı Özeti */}
      {reminderSettings.showKerahatIndicator && kerahatWindows.length > 0 && (
        <section aria-label="Kerahat Vakitleri" className="glass-panel rounded-2xl p-3.5">
          <div
            className="flex items-center gap-1.5 text-[11px] font-semibold"
            style={{ color: 'var(--warm)' }}
          >
            <Sun className="h-3.5 w-3.5" />
            <span>Bugünün Kerahat Saatleri</span>
          </div>
          <div className="mt-2 grid grid-cols-3 gap-2 text-[10px]">
            {kerahatWindows.map((win) => (
              <div
                key={win.type}
                className="glass-subtle rounded-xl px-2 py-2 text-center"
                title={win.description}
              >
                <p className="truncate font-medium text-skin-3">
                  {win.type === 'after-sunrise'
                    ? 'Güneş Sonrası'
                    : win.type === 'before-dhuhr'
                      ? 'İstiva'
                      : 'Akşam Öncesi'}
                </p>
                <p
                  className="tabular-nums mt-0.5 font-mono font-semibold"
                  style={{ color: 'var(--warm)' }}
                >
                  {formatClock(win.start)}–{formatClock(win.end)}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
