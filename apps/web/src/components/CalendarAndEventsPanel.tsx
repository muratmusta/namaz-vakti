import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, MoonStar, Sparkles } from 'lucide-react';
import {
  type CityLocation,
  type DailyPrayerTimes,
  getUpcomingIslamicEvents,
  type HybridPrayerService,
  type IslamicEventItem,
  toLocalDateIso,
} from '@namaz-vakti/core';

interface CalendarAndEventsPanelProps {
  city: CityLocation;
  prayerService: HybridPrayerService;
  now: Date;
}

type SubView = 'monthly' | 'events';

function formatClock(date: Date): string {
  return date.toLocaleTimeString('tr-TR', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatMonthTitle(year: number, month: number): string {
  return new Date(year, month - 1, 1).toLocaleDateString('tr-TR', {
    month: 'long',
    year: 'numeric',
  });
}

function formatShortDateTr(date: Date): string {
  return date.toLocaleDateString('tr-TR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    weekday: 'short',
  });
}

function getCategoryLabel(category: IslamicEventItem['category']): string {
  switch (category) {
    case 'kandil':
      return 'Kandil';
    case 'ramadan':
      return 'Ramazan';
    case 'eid':
      return 'Bayram';
    case 'sacred':
      return 'Mübarek Gün';
  }
}

/**
 * Aylık 30 günlük İmsakiye tablosu ve otomatik Hicri hesaplamalı Dini Günler & Kandiller paneli.
 */
export function CalendarAndEventsPanel({
  city,
  prayerService,
  now,
}: CalendarAndEventsPanelProps) {
  const [subView, setSubView] = useState<SubView>('monthly');
  const [viewYear, setViewYear] = useState<number>(() => now.getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(() => now.getMonth() + 1);
  const [monthlyDays, setMonthlyDays] = useState<DailyPrayerTimes[]>([]);
  const [loadingMonth, setLoadingMonth] = useState<boolean>(true);
  const [monthError, setMonthError] = useState<string | null>(null);

  const todayIso = toLocalDateIso(now);
  const upcomingEvents = useMemo(() => getUpcomingIslamicEvents(now, 12), [todayIso]);

  useEffect(() => {
    let active = true;
    setLoadingMonth(true);
    setMonthError(null);

    void prayerService
      .getMonthlyPrayerTimes(city, viewYear, viewMonth)
      .then((days) => {
        if (active) {
          setMonthlyDays(days);
        }
      })
      .catch((error) => {
        if (active) {
          setMonthError(error instanceof Error ? error.message : 'Aylık takvim yüklenemedi.');
        }
      })
      .finally(() => {
        if (active) {
          setLoadingMonth(false);
        }
      });

    return () => {
      active = false;
    };
  }, [city, prayerService, viewYear, viewMonth]);

  const shiftMonth = (delta: number) => {
    const shifted = new Date(viewYear, viewMonth - 1 + delta, 1);
    setViewYear(shifted.getFullYear());
    setViewMonth(shifted.getMonth() + 1);
  };

  return (
    <div className="flex flex-col gap-3.5 pb-4">
      {/* Alt Görünüm Seçici: Aylık İmsakiye | Dini Günler */}
      <div className="glass-subtle grid grid-cols-2 gap-1.5 rounded-2xl p-1">
        <button
          type="button"
          onClick={() => setSubView('monthly')}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition"
          style={{
            backgroundColor: subView === 'monthly' ? 'var(--accent-soft)' : 'transparent',
            color: subView === 'monthly' ? 'var(--accent)' : 'var(--text-2)',
            border: `1px solid ${
              subView === 'monthly' ? 'var(--accent-ring)' : 'transparent'
            }`,
          }}
        >
          <CalendarDays className="h-3.5 w-3.5" />
          Aylık İmsakiye
        </button>
        <button
          type="button"
          onClick={() => setSubView('events')}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition"
          style={{
            backgroundColor: subView === 'events' ? 'var(--warm-soft)' : 'transparent',
            color: subView === 'events' ? 'var(--warm)' : 'var(--text-2)',
            border: `1px solid ${subView === 'events' ? 'var(--warm-ring)' : 'transparent'}`,
          }}
        >
          <MoonStar className="h-3.5 w-3.5" />
          Dini Günler & Kandiller
        </button>
      </div>

      {subView === 'monthly' ? (
        <section className="glass-panel rounded-3xl p-4">
          {/* Ay Seçici Üst Çubuk */}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label="Önceki Ay"
              className="glass-subtle flex h-8 w-8 items-center justify-center rounded-xl text-skin-2 transition hover:text-skin-1"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <div className="text-center">
              <p className="text-xs font-semibold capitalize text-skin-1">
                {formatMonthTitle(viewYear, viewMonth)}
              </p>
              <p className="text-[10px] text-skin-3">{city.name} İmsakiyesi</p>
            </div>

            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label="Sonraki Ay"
              className="glass-subtle flex h-8 w-8 items-center justify-center rounded-xl text-skin-2 transition hover:text-skin-1"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {monthError && (
            <p className="mt-3 rounded-xl bg-rose-500/15 px-3 py-2 text-xs text-rose-300">
              {monthError}
            </p>
          )}

          {loadingMonth ? (
            <p className="py-10 text-center text-xs text-skin-3">Aylık imsakiye hazırlanıyor...</p>
          ) : (
            <div className="mt-3 max-h-[430px] overflow-y-auto pr-1">
              <table className="w-full border-collapse text-left text-[11px]">
                <thead
                  className="sticky top-0 z-10 backdrop-blur-md"
                  style={{ backgroundColor: 'var(--surface-2)' }}
                >
                  <tr className="border-b text-[10px] text-skin-3" style={{ borderColor: 'var(--border-hairline)' }}>
                    <th className="py-2 pl-1.5 font-semibold">Gün</th>
                    <th className="py-2 text-center font-semibold">İms</th>
                    <th className="py-2 text-center font-semibold">Gün</th>
                    <th className="py-2 text-center font-semibold">Öğle</th>
                    <th className="py-2 text-center font-semibold">İkn</th>
                    <th className="py-2 text-center font-semibold">Akş</th>
                    <th className="py-2 pr-1.5 text-center font-semibold">Yat</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
                  {monthlyDays.map((day, idx) => {
                    const isToday = day.dateIso === todayIso;
                    return (
                      <tr
                        key={day.dateIso}
                        style={{
                          backgroundColor: isToday ? 'var(--accent-soft)' : 'transparent',
                          color: isToday ? 'var(--accent)' : 'var(--text-2)',
                        }}
                      >
                        <td className="tabular-nums py-2 pl-1.5 font-mono font-semibold text-skin-1">
                          {String(idx + 1).padStart(2, '0')}
                        </td>
                        <td className="tabular-nums py-2 text-center font-mono">
                          {formatClock(day.times.fajr)}
                        </td>
                        <td className="tabular-nums py-2 text-center font-mono">
                          {formatClock(day.times.sunrise)}
                        </td>
                        <td className="tabular-nums py-2 text-center font-mono">
                          {formatClock(day.times.dhuhr)}
                        </td>
                        <td className="tabular-nums py-2 text-center font-mono">
                          {formatClock(day.times.asr)}
                        </td>
                        <td className="tabular-nums py-2 text-center font-mono font-semibold">
                          {formatClock(day.times.maghrib)}
                        </td>
                        <td className="tabular-nums py-2 pr-1.5 text-center font-mono">
                          {formatClock(day.times.isha)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : (
        <section className="glass-panel rounded-3xl p-4">
          <div className="flex items-center gap-2 text-xs font-semibold" style={{ color: 'var(--warm)' }}>
            <Sparkles className="h-4 w-4" />
            <span>Yaklaşan Dini Günler ve Kandiller</span>
          </div>
          <p className="mt-1 text-[11px] text-skin-3">
            Hicri takvime göre otomatik hesaplanır; hilal gözlemine bağlı olarak ±1 gün fark
            gösterebilir.
          </p>

          <div className="mt-3 flex flex-col gap-2">
            {upcomingEvents.map((event) => {
              const isToday = event.daysRemaining === 0;
              return (
                <div
                  key={event.id}
                  className="glass-subtle flex items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5"
                  style={{
                    borderColor: isToday ? 'var(--warm-ring)' : 'var(--border-hairline)',
                    backgroundColor: isToday ? 'var(--warm-soft)' : 'var(--surface-subtle)',
                  }}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-xs font-semibold text-skin-1">
                        {event.name}
                      </span>
                      <span
                        className="shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-semibold"
                        style={{
                          backgroundColor:
                            event.category === 'eid' || event.category === 'ramadan'
                              ? 'var(--accent-soft)'
                              : 'var(--warm-soft)',
                          color:
                            event.category === 'eid' || event.category === 'ramadan'
                              ? 'var(--accent)'
                              : 'var(--warm)',
                        }}
                      >
                        {getCategoryLabel(event.category)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-skin-3">
                      {formatShortDateTr(event.gregorianDate)} • {event.hijriDateText}
                    </p>
                  </div>

                  <span
                    className="tabular-nums shrink-0 rounded-xl px-2.5 py-1 font-mono text-[11px] font-semibold"
                    style={{
                      backgroundColor: isToday ? 'var(--warm)' : 'var(--surface-1)',
                      color: isToday ? 'var(--accent-fg)' : 'var(--accent)',
                    }}
                  >
                    {isToday ? 'Bugün' : `${event.daysRemaining} gün`}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
