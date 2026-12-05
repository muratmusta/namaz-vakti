import {
  Eye,
  LayoutTemplate,
  Lock,
  Monitor,
  Power,
  RotateCcw,
  Unlock,
} from 'lucide-react';
import {
  type DesktopWidgetSettings,
  MAX_WIDGET_OPACITY,
  MIN_WIDGET_OPACITY,
} from '@namaz-vakti/core';
import { Slider } from './ui/Slider';
import { Switch } from './ui/Switch';

interface DesktopWidgetSettingsCardProps {
  settings: DesktopWidgetSettings;
  onUpdate: (patch: Partial<DesktopWidgetSettings>) => void;
}

/**
 * Yeni OKLCH tasarım sistemi ve Radix Switch/Slider primitifleriyle
 * yenilenmiş Masaüstü Widget kontrol paneli.
 */
export function DesktopWidgetSettingsCard({
  settings,
  onUpdate,
}: DesktopWidgetSettingsCardProps) {
  const opacityPercent = Math.round(settings.opacity * 100);

  return (
    <div className="flex flex-col gap-3.5 pb-4">
      {/* Ana Widget Aç/Kapat */}
      <section className="glass-panel rounded-3xl p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
              style={{
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent)',
                border: '1px solid var(--accent-ring)',
              }}
            >
              <Monitor className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-xs font-semibold text-skin-1">
                Masaüstü Zemin Widget&apos;ı
              </h2>
              <p className="mt-0.5 text-[11px] text-skin-3">
                Açık pencerelerin önüne geçmeden doğrudan masaüstü duvar kağıdının üzerinde
                durur ve görev çubuğunda yer kaplamaz.
              </p>
            </div>
          </div>

          <Switch
            checked={settings.enabled}
            onCheckedChange={(checked) => onUpdate({ enabled: checked })}
            ariaLabel="Masaüstü widget'ını aç veya kapat"
          />
        </div>
      </section>

      {/* Görünüm Boyutu ve Saydamlık */}
      <section className="glass-panel rounded-3xl p-4">
        <div
          className="flex items-center gap-2 text-xs font-semibold"
          style={{ color: 'var(--accent)' }}
        >
          <LayoutTemplate className="h-4 w-4" />
          <span>Görünüm ve Saydamlık</span>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={!settings.enabled}
            onClick={() => onUpdate({ expanded: false })}
            className="rounded-xl px-3 py-2 text-xs font-medium transition disabled:opacity-40"
            style={{
              backgroundColor: !settings.expanded ? 'var(--accent-soft)' : 'var(--surface-subtle)',
              color: !settings.expanded ? 'var(--accent)' : 'var(--text-2)',
              border: `1px solid ${
                !settings.expanded ? 'var(--accent-ring)' : 'var(--border-hairline)'
              }`,
            }}
          >
            Kompakt (Geri Sayım)
          </button>
          <button
            type="button"
            disabled={!settings.enabled}
            onClick={() => onUpdate({ expanded: true })}
            className="rounded-xl px-3 py-2 text-xs font-medium transition disabled:opacity-40"
            style={{
              backgroundColor: settings.expanded ? 'var(--accent-soft)' : 'var(--surface-subtle)',
              color: settings.expanded ? 'var(--accent)' : 'var(--text-2)',
              border: `1px solid ${
                settings.expanded ? 'var(--accent-ring)' : 'var(--border-hairline)'
              }`,
            }}
          >
            Genişletilmiş (6 Vakit)
          </button>
        </div>

        {/* Radix Opaklık Kaydırıcısı */}
        <div className="glass-subtle mt-4 rounded-2xl p-3">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-skin-1">
              <Eye className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
              Arka Plan Saydamlığı
            </span>
            <span
              className="tabular-nums font-mono font-semibold"
              style={{ color: 'var(--accent)' }}
            >
              %{opacityPercent}
            </span>
          </div>

          <div className="mt-3">
            <Slider
              value={opacityPercent}
              min={Math.round(MIN_WIDGET_OPACITY * 100)}
              max={Math.round(MAX_WIDGET_OPACITY * 100)}
              step={1}
              disabled={!settings.enabled}
              ariaLabel="Widget Arka Plan Opaklığı"
              onValueChange={(nextPct) => onUpdate({ opacity: nextPct / 100 })}
            />
          </div>

          <div className="mt-1.5 flex justify-between text-[10px] text-skin-3">
            <span>Daha Şeffaf (%35)</span>
            <span>Tam Opak (%100)</span>
          </div>
        </div>
      </section>

      {/* Konum Kilitleme ve Sıfırlama */}
      <section className="glass-panel rounded-3xl p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-semibold text-skin-1">
              {settings.locked ? (
                <Lock className="h-3.5 w-3.5" style={{ color: 'var(--warm)' }} />
              ) : (
                <Unlock className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
              )}
              Konum Kilidi (Tıklama Geçirgen)
            </p>
            <p className="mt-1 text-[11px] text-skin-3">
              Kilitliyken widget yanlışlıkla sürüklenmez ve tıklamalar masaüstüne geçer.
              Kilidi buradan, Sistem Tepsisinden veya widget üzerindeki kilit ikonundan
              açabilirsiniz.
            </p>
          </div>
          <Switch
            checked={settings.locked}
            disabled={!settings.enabled}
            onCheckedChange={(checked) => onUpdate({ locked: checked })}
            ariaLabel="Widget konum kilidini aç veya kapat"
          />
        </div>

        <div
          className="mt-3 flex items-center justify-between border-t pt-3"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <span className="tabular-nums text-[11px] text-skin-3">
            Konum:{' '}
            {settings.x !== null && settings.y !== null
              ? `${settings.x}, ${settings.y}`
              : 'Varsayılan (Sağ Üst Köşe)'}
          </span>
          <button
            type="button"
            disabled={!settings.enabled}
            onClick={() => onUpdate({ x: null, y: null })}
            className="glass-subtle inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-medium text-skin-1 transition hover:opacity-90 disabled:opacity-40"
          >
            <RotateCcw className="h-3 w-3" />
            Sağ Üste Sıfırla
          </button>
        </div>
      </section>

      {/* Windows ile Otomatik Başlatma */}
      <section className="glass-panel rounded-3xl p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2.5">
            <Power className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
            <div>
              <p className="text-xs font-semibold text-skin-1">
                Windows Açıldığında Otomatik Başlat
              </p>
              <p className="mt-0.5 text-[11px] text-skin-3">
                Bilgisayar açıldığında ana pencereyi ekrana getirmeden masaüstü widget&apos;ını
                ve bildirim servisini arka planda hazırlar.
              </p>
            </div>
          </div>
          <Switch
            checked={settings.autoStart}
            onCheckedChange={(checked) => onUpdate({ autoStart: checked })}
            ariaLabel="Windows açıldığında otomatik başlat"
          />
        </div>
      </section>
    </div>
  );
}
