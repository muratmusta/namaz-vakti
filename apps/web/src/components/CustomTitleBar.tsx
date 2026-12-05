import { useEffect, useState } from 'react';
import {
  Copy,
  Minus,
  Moon,
  RefreshCw,
  Sparkles,
  Square,
  Sun,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import type { CalculationSource } from '@namaz-vakti/core';
import {
  closeDesktopWindow,
  isDesktopEnvironment,
  isDesktopWindowMaximized,
  minimizeDesktopWindow,
  toggleMaximizeDesktopWindow,
} from '../platform/bridge';

export type ThemeMode = 'dynamic' | 'dark' | 'light';

interface CustomTitleBarProps {
  themeMode: ThemeMode;
  onThemeChange: (mode: ThemeMode) => void;
  source: CalculationSource | null;
  syncWarning?: string;
  isLoading: boolean;
  onRefresh: () => void;
}

const THEME_OPTIONS: ReadonlyArray<{
  id: ThemeMode;
  label: string;
  icon: typeof Sparkles;
}> = [
  { id: 'dynamic', label: 'Dinamik Gökyüzü Atmosferi', icon: Sparkles },
  { id: 'dark', label: 'Koyu Tema', icon: Moon },
  { id: 'light', label: 'Açık Tema', icon: Sun },
];

/**
 * Klasik Windows pencere çerçevesinin yerini alan modern bütünleşik başlık çubuğu.
 * Tarayıcıda pencere kontrol butonlarını gizler, masaüstünde sürüklenebilir native hissi verir.
 */
export function CustomTitleBar({
  themeMode,
  onThemeChange,
  source,
  syncWarning,
  isLoading,
  onRefresh,
}: CustomTitleBarProps) {
  const isDesktop = isDesktopEnvironment();
  const [isMaximized, setIsMaximized] = useState(false);

  useEffect(() => {
    if (!isDesktop) {
      return;
    }
    void isDesktopWindowMaximized().then(setIsMaximized);
  }, [isDesktop]);

  const handleToggleMaximize = async () => {
    const next = await toggleMaximizeDesktopWindow();
    setIsMaximized(next);
  };

  const isOffline = source === 'adhan-offline';
  const sourceLabel =
    source === 'diyanet-online'
      ? 'Diyanet'
      : source === 'diyanet-cache'
        ? 'Önbellek'
        : source === 'adhan-offline'
          ? 'Çevrimdışı'
          : '';

  return (
    <header
      className={`sticky top-0 z-30 flex h-11 w-full shrink-0 items-center justify-between gap-2 border-b px-3 backdrop-blur-xl ${
        isDesktop ? 'titlebar-drag' : ''
      }`}
      style={{
        backgroundColor: 'var(--surface-1)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      {/* Sol: Marka Amblemi + Veri Kaynağı */}
      <div className="flex min-w-0 items-center gap-2">
        <div
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg"
          style={{
            backgroundColor: 'var(--accent-soft)',
            border: '1px solid var(--accent-ring)',
          }}
          aria-hidden="true"
        >
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none">
            <path
              d="M15.8 16.9A6.8 6.8 0 0 1 9.6 5.2a7.2 7.2 0 1 0 9.2 9.8 6.8 6.8 0 0 1-3 1.9Z"
              fill="var(--accent)"
            />
            <circle cx="17.2" cy="7.4" r="1.4" fill="var(--warm)" />
          </svg>
        </div>

        <span className="truncate text-xs font-semibold tracking-tight text-skin-1">
          Namaz Vakti
        </span>

        {sourceLabel && (
          <span
            className="titlebar-no-drag hidden items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium sm:inline-flex"
            style={{
              backgroundColor: isOffline ? 'var(--warm-soft)' : 'var(--accent-soft)',
              color: isOffline ? 'var(--warm)' : 'var(--accent)',
              border: `1px solid ${isOffline ? 'var(--warm-ring)' : 'var(--accent-ring)'}`,
            }}
            title={syncWarning ?? 'Vakit kaynağı durumu'}
          >
            {isOffline ? <WifiOff className="h-2.5 w-2.5" /> : <Wifi className="h-2.5 w-2.5" />}
            {sourceLabel}
          </span>
        )}
      </div>

      {/* Sağ: Tema Seçici + Yenile + (Masaüstünde) Pencere Kontrolleri */}
      <div className="titlebar-no-drag flex shrink-0 items-center gap-1.5">
        <div
          role="group"
          aria-label="Tema Modu"
          className="flex items-center rounded-full p-0.5"
          style={{
            backgroundColor: 'var(--surface-subtle)',
            border: '1px solid var(--border-hairline)',
          }}
        >
          {THEME_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const active = themeMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onThemeChange(opt.id)}
                title={opt.label}
                aria-label={opt.label}
                aria-pressed={active}
                className="flex h-6 w-6 items-center justify-center rounded-full transition-all"
                style={{
                  backgroundColor: active ? 'var(--accent)' : 'transparent',
                  color: active ? 'var(--accent-fg)' : 'var(--text-3)',
                }}
              >
                <Icon className="h-3 w-3" />
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onRefresh}
          title="Vakitleri Yenile"
          aria-label="Vakitleri Yenile"
          className="flex h-7 w-7 items-center justify-center rounded-lg text-skin-2 transition hover:opacity-100"
          style={{ backgroundColor: 'var(--surface-subtle)' }}
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
        </button>

        {isDesktop && (
          <div
            className="ml-1 flex items-center gap-0.5 border-l pl-1.5"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <button
              type="button"
              onClick={minimizeDesktopWindow}
              title="Küçült"
              aria-label="Pencereyi Küçült"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-skin-2 transition hover:bg-white/10 hover:text-skin-1"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => void handleToggleMaximize()}
              title={isMaximized ? 'Önceki Boyut' : 'Ekranı Kapla'}
              aria-label={isMaximized ? 'Önceki Boyut' : 'Ekranı Kapla'}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-skin-2 transition hover:bg-white/10 hover:text-skin-1"
            >
              {isMaximized ? <Copy className="h-3 w-3" /> : <Square className="h-3 w-3" />}
            </button>
            <button
              type="button"
              onClick={closeDesktopWindow}
              title="Sistem Tepsisine Küçült"
              aria-label="Sistem Tepsisine Küçült"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-skin-2 transition hover:bg-rose-500/85 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
