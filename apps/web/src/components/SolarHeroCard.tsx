import { motion, useReducedMotion } from 'motion/react';
import { Moon, Sun } from 'lucide-react';
import {
  type CelestialArcState,
  type CountdownState,
  PRAYER_LABELS_TR,
} from '@namaz-vakti/core';

interface SolarHeroCardProps {
  countdown: CountdownState | null;
  celestial: CelestialArcState | null;
  qiblaDegrees: number | null;
}

function formatClock(date: Date): string {
  return date.toLocaleTimeString('tr-TR', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Lumy & Apple Weather ilhamlı Canlı Güneş/Ay Yörüngesi (Solar Arc),
 * dönen Kıble pusulası ve büyük editoryal geri sayım odak kartı.
 */
export function SolarHeroCard({ countdown, celestial, qiblaDegrees }: SolarHeroCardProps) {
  const prefersReducedMotion = useReducedMotion();

  // Yarım daire yay geometrisi: Merkez (150, 114), Yarıçap 116
  // Açı: soldan (PI = 180°) sağa (0°), progress 0 -> 1
  const radius = 116;
  const centerX = 150;
  const centerY = 114;
  const progress = celestial?.arcProgress ?? 0.5;
  const angle = Math.PI * (1 - progress);
  const orbX = centerX + radius * Math.cos(angle);
  const orbY = centerY - radius * Math.sin(angle);

  const isSun = (celestial?.celestialBody ?? 'sun') === 'sun';
  const windowPercent = Math.round((celestial?.prayerWindowProgress ?? 0) * 100);

  return (
    <section className="glass-panel relative overflow-hidden rounded-3xl p-5">
      {/* Yumuşak Atmosferik İç Parıltı */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-20 left-1/2 h-44 w-64 -translate-x-1/2 rounded-full blur-3xl"
        style={{ backgroundColor: 'var(--bg-ambient)' }}
      />

      {/* Üst Bilgi Şeridi: Gökyüzü Evresi + Mini Kıble Pusulası */}
      <div className="relative z-10 flex items-center justify-between gap-2">
        <span
          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium"
          style={{
            backgroundColor: 'var(--accent-soft)',
            color: 'var(--accent)',
            border: '1px solid var(--accent-ring)',
          }}
        >
          {isSun ? <Sun className="h-3 w-3" /> : <Moon className="h-3 w-3" />}
          {celestial?.phaseLabel ?? 'Vakit Hesaplanıyor'}
        </span>

        {qiblaDegrees !== null && (
          <div
            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium text-skin-2"
            style={{
              backgroundColor: 'var(--surface-subtle)',
              border: '1px solid var(--border-hairline)',
            }}
            title={`Kuzeyden saat yönünde Kıble açısı: ${qiblaDegrees}°`}
          >
            <span className="relative flex h-4 w-4 items-center justify-center rounded-full border border-current/25">
              <svg
                viewBox="0 0 16 16"
                className="h-3.5 w-3.5 transition-transform duration-700"
                style={{ transform: `rotate(${qiblaDegrees}deg)` }}
                aria-hidden="true"
              >
                <polygon points="8,1.5 10.2,8.5 8,7.2 5.8,8.5" fill="var(--accent)" />
                <polygon points="8,14.5 9.6,9 8,10 6.4,9" fill="var(--text-3)" />
              </svg>
            </span>
            <span className="tabular-nums">Kıble {qiblaDegrees}°</span>
          </div>
        )}
      </div>

      {/* Editoryal Geri Sayım Bölümü */}
      <div className="relative z-10 mt-4 text-center">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-skin-2">
          {countdown
            ? `${PRAYER_LABELS_TR[countdown.nextPrayer]} vaktine kalan`
            : 'Vakitler Yükleniyor'}
        </p>

        <p
          className="tabular-nums mt-1 font-mono font-bold leading-none tracking-tight text-skin-1"
          style={{ fontSize: 'clamp(2.5rem, 9vw, 3.35rem)' }}
        >
          {countdown?.formattedRemaining ?? '--:--:--'}
        </p>

        {countdown && (
          <div className="mt-2 inline-flex items-center gap-2 text-xs text-skin-2">
            <span>
              Sıradaki:{' '}
              <strong className="font-semibold text-skin-1">
                {PRAYER_LABELS_TR[countdown.nextPrayer]}
              </strong>
            </span>
            <span className="opacity-40">•</span>
            <span
              className="tabular-nums font-mono font-semibold"
              style={{ color: 'var(--accent)' }}
            >
              {formatClock(countdown.nextPrayerTime)}
            </span>
          </div>
        )}
      </div>

      {/* Canlı SVG Güneş / Ay Yörüngesi (Solar Arc) */}
      <div className="relative z-10 mt-3">
        <svg
          viewBox="0 0 300 132"
          className="mx-auto block w-full max-w-[310px] overflow-visible"
          role="img"
          aria-label={
            celestial
              ? `${celestial.celestialBody === 'sun' ? 'Güneş' : 'Ay'} yörünge ilerlemesi %${Math.round(progress * 100)}`
              : 'Gökyüzü yörüngesi'
          }
        >
          <defs>
            <linearGradient id="namaz-solar-arc-grad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="var(--arc-start)" />
              <stop offset="100%" stopColor="var(--arc-end)" />
            </linearGradient>
            <filter id="namaz-orb-glow" x="-60%" y="-60%" width="220%" height="220%">
              <feGaussianBlur stdDeviation="4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Ufuk Çizgisi */}
          <line
            x1="14"
            y1={centerY}
            x2="286"
            y2={centerY}
            stroke="var(--border-strong)"
            strokeWidth="1"
            strokeDasharray="3 4"
          />

          {/* Arka Plan Yörünge İzi */}
          <path
            d={`M ${centerX - radius} ${centerY} A ${radius} ${radius} 0 0 1 ${centerX + radius} ${centerY}`}
            fill="none"
            stroke="var(--border-hairline)"
            strokeWidth="3.5"
            strokeLinecap="round"
          />

          {/* İlerleyen Parlak Yörünge Yayı */}
          <motion.path
            d={`M ${centerX - radius} ${centerY} A ${radius} ${radius} 0 0 1 ${centerX + radius} ${centerY}`}
            fill="none"
            stroke="url(#namaz-solar-arc-grad)"
            strokeWidth="4"
            strokeLinecap="round"
            initial={false}
            animate={{ pathLength: progress }}
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { type: 'spring', stiffness: 120, damping: 22 }
            }
          />

          {/* Ufuk Başlangıç ve Bitiş Noktaları */}
          <circle cx={centerX - radius} cy={centerY} r="3.2" fill="var(--arc-start)" />
          <circle cx={centerX + radius} cy={centerY} r="3.2" fill="var(--arc-end)" />

          {/* Hareketli Güneş veya Hilal Küresi */}
          <motion.g
            initial={false}
            animate={{ x: orbX, y: orbY }}
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { type: 'spring', stiffness: 120, damping: 22 }
            }
          >
            <circle
              r="11"
              fill={isSun ? 'var(--arc-start)' : 'var(--arc-end)'}
              opacity="0.22"
            />
            <circle
              r="6.2"
              fill={isSun ? 'var(--arc-start)' : 'var(--arc-end)'}
              stroke="var(--text-1)"
              strokeWidth="1.5"
              filter="url(#namaz-orb-glow)"
            />
          </motion.g>
        </svg>

        {/* Ufuk Etiketleri + Mevcut Vakit İlerleme Yüzdesi */}
        {celestial && (
          <div className="-mt-2 flex items-center justify-between px-2 text-[11px] text-skin-3">
            <div className="flex items-center gap-1">
              <span className="font-medium text-skin-2">{celestial.arcStartLabel}</span>
              <span className="tabular-nums font-mono">{formatClock(celestial.arcStartTime)}</span>
            </div>

            <span
              className="tabular-nums rounded-full px-2 py-0.5 text-[10px] font-medium"
              style={{
                backgroundColor: 'var(--surface-subtle)',
                color: 'var(--text-2)',
              }}
            >
              Vakit %{windowPercent}
            </span>

            <div className="flex items-center gap-1">
              <span className="font-medium text-skin-2">{celestial.arcEndLabel}</span>
              <span className="tabular-nums font-mono">{formatClock(celestial.arcEndTime)}</span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
