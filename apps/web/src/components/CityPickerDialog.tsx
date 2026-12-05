import { useMemo, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {
  Calendar,
  Check,
  ChevronDown,
  Compass,
  Globe,
  MapPin,
  Search,
  X,
} from 'lucide-react';
import {
  type CityLocation,
  createCustomCityLocation,
  formatHijriDateTr,
  searchCities,
} from '@namaz-vakti/core';

interface CityPickerDialogProps {
  selectedCity: CityLocation;
  onSelectCity: (city: CityLocation) => void;
  now: Date;
}

type PickerTab = 'turkey' | 'world' | 'custom';

function formatGregorianTr(date: Date): string {
  return date.toLocaleDateString('tr-TR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
}

/**
 * Türkiye'nin 81 ili, popüler dünya şehirleri ve manuel enlem/boylam özel konum girişini
 * destekleyen Radix Dialog tabanlı modern Şehir Seçici.
 */
export function CityPickerDialog({ selectedCity, onSelectCity, now }: CityPickerDialogProps) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<PickerTab>('turkey');
  const [query, setQuery] = useState('');

  const [customName, setCustomName] = useState('');
  const [customCountry, setCustomCountry] = useState('Türkiye');
  const [customLat, setCustomLat] = useState('');
  const [customLon, setCustomLon] = useState('');
  const [customError, setCustomError] = useState<string | null>(null);

  const filteredCities = useMemo(() => {
    if (tab === 'custom') {
      return [];
    }
    return searchCities(query, tab);
  }, [query, tab]);

  const hijriDate = useMemo(() => formatHijriDateTr(now), [now]);
  const gregorianDate = useMemo(() => formatGregorianTr(now), [now]);

  const handleChoosePreset = (city: CityLocation) => {
    onSelectCity(city);
    setOpen(false);
    setQuery('');
  };

  const handleSaveCustom = (e: React.FormEvent) => {
    e.preventDefault();
    setCustomError(null);
    try {
      const lat = Number(customLat.replace(',', '.'));
      const lon = Number(customLon.replace(',', '.'));
      const created = createCustomCityLocation({
        name: customName,
        country: customCountry,
        latitude: lat,
        longitude: lon,
      });
      onSelectCity(created);
      setOpen(false);
      setCustomName('');
      setCustomLat('');
      setCustomLon('');
    } catch (error) {
      setCustomError(error instanceof Error ? error.message : 'Geçersiz konum bilgisi.');
    }
  };

  return (
    <div className="flex items-center justify-between gap-2">
      <Dialog.Root
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) {
            setQuery('');
            setCustomError(null);
          }
        }}
      >
        <Dialog.Trigger asChild>
          <button
            type="button"
            className="glass-panel group flex items-center gap-2.5 rounded-2xl px-3.5 py-2 text-left transition-all hover:scale-[1.01]"
          >
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
              style={{
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent)',
                border: '1px solid var(--accent-ring)',
              }}
            >
              <MapPin className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1">
                <span className="truncate text-sm font-semibold text-skin-1">
                  {selectedCity.name}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-skin-3 transition-transform group-hover:translate-y-0.5" />
              </div>
              <p className="truncate text-[11px] text-skin-3">{selectedCity.country}</p>
            </div>
          </button>
        </Dialog.Trigger>

        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm" />
          <Dialog.Content
            className="glass-panel fixed top-1/2 left-1/2 z-50 flex max-h-[82vh] w-[92vw] max-w-sm -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-3xl p-4 focus:outline-none"
            style={{ backgroundColor: 'var(--surface-2)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <Dialog.Title className="text-sm font-semibold text-skin-1">
                  Konum ve Şehir Seçimi
                </Dialog.Title>
                <Dialog.Description className="text-[11px] text-skin-3">
                  Türkiye&apos;nin 81 ili, dünya şehirleri veya kendi koordinatınız.
                </Dialog.Description>
              </div>
              <Dialog.Close asChild>
                <button
                  type="button"
                  aria-label="Kapat"
                  className="flex h-7 w-7 items-center justify-center rounded-full text-skin-2 transition hover:opacity-100"
                  style={{ backgroundColor: 'var(--surface-subtle)' }}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </Dialog.Close>
            </div>

            {/* 3'lü Kapsam Sekmesi: Türkiye (81 İl) | Dünya | Özel Konum */}
            <div
              className="mt-3 grid grid-cols-3 gap-1 rounded-xl p-1"
              style={{
                backgroundColor: 'var(--surface-subtle)',
                border: '1px solid var(--border-hairline)',
              }}
            >
              {(
                [
                  { id: 'turkey', label: 'Türkiye (81)', icon: MapPin },
                  { id: 'world', label: 'Dünya', icon: Globe },
                  { id: 'custom', label: 'Özel', icon: Compass },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setTab(item.id);
                      setQuery('');
                    }}
                    className="inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold transition"
                    style={{
                      backgroundColor: active ? 'var(--accent)' : 'transparent',
                      color: active ? 'var(--accent-fg)' : 'var(--text-2)',
                    }}
                  >
                    <Icon className="h-3 w-3" />
                    {item.label}
                  </button>
                );
              })}
            </div>

            {tab === 'custom' ? (
              <form onSubmit={handleSaveCustom} className="mt-3 flex flex-col gap-2.5">
                <div>
                  <label htmlFor="custom-city-name" className="text-[11px] font-medium text-skin-2">
                    Şehir / İlçe Adı
                  </label>
                  <input
                    id="custom-city-name"
                    type="text"
                    required
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder="Örn: Ayvalık veya Köln"
                    className="mt-1 w-full rounded-xl px-3 py-2 text-xs text-skin-1 placeholder:text-skin-3 focus:outline-none"
                    style={{
                      backgroundColor: 'var(--surface-subtle)',
                      border: '1px solid var(--border-strong)',
                    }}
                  />
                </div>

                <div>
                  <label htmlFor="custom-city-country" className="text-[11px] font-medium text-skin-2">
                    Ülke / Bölge (Opsiyonel)
                  </label>
                  <input
                    id="custom-city-country"
                    type="text"
                    value={customCountry}
                    onChange={(e) => setCustomCountry(e.target.value)}
                    placeholder="Örn: Türkiye"
                    className="mt-1 w-full rounded-xl px-3 py-2 text-xs text-skin-1 placeholder:text-skin-3 focus:outline-none"
                    style={{
                      backgroundColor: 'var(--surface-subtle)',
                      border: '1px solid var(--border-strong)',
                    }}
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="custom-lat" className="text-[11px] font-medium text-skin-2">
                      Enlem (Latitude)
                    </label>
                    <input
                      id="custom-lat"
                      type="text"
                      inputMode="decimal"
                      required
                      value={customLat}
                      onChange={(e) => setCustomLat(e.target.value)}
                      placeholder="Örn: 39.3193"
                      className="tabular-nums mt-1 w-full rounded-xl px-3 py-2 font-mono text-xs text-skin-1 placeholder:text-skin-3 focus:outline-none"
                      style={{
                        backgroundColor: 'var(--surface-subtle)',
                        border: '1px solid var(--border-strong)',
                      }}
                    />
                  </div>
                  <div>
                    <label htmlFor="custom-lon" className="text-[11px] font-medium text-skin-2">
                      Boylam (Longitude)
                    </label>
                    <input
                      id="custom-lon"
                      type="text"
                      inputMode="decimal"
                      required
                      value={customLon}
                      onChange={(e) => setCustomLon(e.target.value)}
                      placeholder="Örn: 26.6934"
                      className="tabular-nums mt-1 w-full rounded-xl px-3 py-2 font-mono text-xs text-skin-1 placeholder:text-skin-3 focus:outline-none"
                      style={{
                        backgroundColor: 'var(--surface-subtle)',
                        border: '1px solid var(--border-strong)',
                      }}
                    />
                  </div>
                </div>

                {customError && (
                  <p className="rounded-xl bg-rose-500/15 px-3 py-2 text-[11px] text-rose-300">
                    {customError}
                  </p>
                )}

                <button
                  type="submit"
                  className="mt-1 rounded-xl py-2.5 text-xs font-semibold transition hover:opacity-95"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-fg)',
                  }}
                >
                  Özel Konumu Kaydet ve Kullan
                </button>
              </form>
            ) : (
              <>
                <div
                  className="mt-3 flex items-center gap-2 rounded-xl px-3 py-2"
                  style={{
                    backgroundColor: 'var(--surface-subtle)',
                    border: '1px solid var(--border-strong)',
                  }}
                >
                  <Search className="h-3.5 w-3.5 shrink-0 text-skin-3" />
                  <input
                    type="text"
                    autoFocus
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={
                      tab === 'turkey'
                        ? '81 il içinde ara (ör. Çanakkale, Mardin...)'
                        : 'Dünya şehri veya ülke ara (ör. Berlin, Mekke...)'
                    }
                    className="w-full bg-transparent text-xs text-skin-1 placeholder:text-skin-3 focus:outline-none"
                  />
                </div>

                <div className="mt-3 flex-1 space-y-1 overflow-y-auto pr-1">
                  {filteredCities.length === 0 ? (
                    <p className="py-6 text-center text-xs text-skin-3">
                      Aramanızla eşleşen şehir bulunamadı.
                    </p>
                  ) : (
                    filteredCities.map((city) => {
                      const isSelected = city.id === selectedCity.id;
                      return (
                        <button
                          key={city.id}
                          type="button"
                          onClick={() => handleChoosePreset(city)}
                          className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left transition"
                          style={{
                            backgroundColor: isSelected ? 'var(--accent-soft)' : 'transparent',
                            border: isSelected
                              ? '1px solid var(--accent-ring)'
                              : '1px solid transparent',
                          }}
                        >
                          <div>
                            <p className="text-xs font-semibold text-skin-1">{city.name}</p>
                            <p className="tabular-nums text-[10px] text-skin-3">
                              {city.country} • {city.latitude.toFixed(2)}°, {city.longitude.toFixed(2)}°
                            </p>
                          </div>
                          {isSelected && (
                            <Check className="h-4 w-4" style={{ color: 'var(--accent)' }} />
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* Sağ: Miladi ve Hicri Tarih */}
      <div className="min-w-0 text-right">
        <p className="truncate text-xs font-semibold capitalize text-skin-1">{gregorianDate}</p>
        {hijriDate && (
          <p className="mt-0.5 inline-flex items-center justify-end gap-1 text-[11px] text-skin-3">
            <Calendar className="h-3 w-3 shrink-0" style={{ color: 'var(--accent)' }} />
            <span className="truncate">{hijriDate}</span>
          </p>
        )}
      </div>
    </div>
  );
}
