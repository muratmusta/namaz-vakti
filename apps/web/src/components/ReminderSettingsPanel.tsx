import { useRef, useState } from 'react';
import {
  Bell,
  BellOff,
  CheckCheck,
  Clock,
  RotateCcw,
  Sparkles,
  Square,
  Sun,
  Upload,
  Volume2,
} from 'lucide-react';
import {
  applyBeforeRuleToAllPrayers,
  type BuiltInToneId,
  clampReminderMinutes,
  MAX_AUDIO_VOLUME,
  MAX_REMINDER_MINUTES,
  MIN_AUDIO_VOLUME,
  MIN_REMINDER_MINUTES,
  PRAYER_LABELS_TR,
  PRAYER_ORDER,
  type PrayerKey,
  PRESET_REMINDER_MINUTES,
  type ReminderSettings,
} from '@namaz-vakti/core';
import { Slider } from './ui/Slider';
import { Switch } from './ui/Switch';

const BUILT_IN_TONE_OPTIONS: ReadonlyArray<{ id: BuiltInToneId; label: string }> = [
  { id: 'adhan-makam', label: 'Manevi Makam' },
  { id: 'melody-soft', label: 'Huzurlu Akor' },
  { id: 'bell-chime', label: 'Kristal Çan' },
];

interface ReminderSettingsPanelProps {
  settings: ReminderSettings;
  onChange: (next: ReminderSettings) => void;
  customAudioName: string | null;
  onSelectAudioFile: (file: File) => void;
  onClearAudioFile: () => void;
  onTestMainAlert: () => void;
  onTestPreAlert: () => void;
  onStopAudio: () => void;
}

/**
 * Yeni OKLCH tasarım sistemi ve Radix Switch primitifleriyle yenilenmiş
 * vakit bazlı hatırlatıcı ayarları paneli.
 */
export function ReminderSettingsPanel({
  settings,
  onChange,
  customAudioName,
  onSelectAudioFile,
  onClearAudioFile,
  onTestMainAlert,
  onTestPreAlert,
  onStopAudio,
}: ReminderSettingsPanelProps) {
  const [bulkMinutes, setBulkMinutes] = useState<number>(60);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const updatePrayerRule = (
    key: PrayerKey,
    patch: Partial<ReminderSettings['perPrayer'][PrayerKey]>,
  ) => {
    onChange({
      ...settings,
      perPrayer: {
        ...settings.perPrayer,
        [key]: {
          ...settings.perPrayer[key],
          ...patch,
        },
      },
    });
  };

  const handleApplyAll = () => {
    onChange(applyBeforeRuleToAllPrayers(settings, true, bulkMinutes));
  };

  const handleDisableAllBefore = () => {
    onChange(applyBeforeRuleToAllPrayers(settings, false, bulkMinutes));
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    onSelectAudioFile(file);
    event.target.value = '';
  };

  return (
    <div className="flex flex-col gap-3.5 pb-4">
      {/* Hızlı Toplu Ön Hatırlatma Kartı */}
      <section className="glass-panel rounded-3xl p-4">
        <div
          className="flex items-center gap-2 text-xs font-semibold"
          style={{ color: 'var(--accent)' }}
        >
          <Clock className="h-4 w-4" />
          <span>Hızlı Ön Hatırlatma (Tüm Vakitlere Uygula)</span>
        </div>
        <p className="mt-1 text-[11px] text-skin-3">
          Sıradaki ezandan kaç dakika önce hatırlatılacağını seçip tek tıkla 6 vaktin tamamına
          uygulayabilirsiniz.
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {PRESET_REMINDER_MINUTES.map((mins) => {
            const active = bulkMinutes === mins;
            return (
              <button
                key={mins}
                type="button"
                onClick={() => setBulkMinutes(mins)}
                className="tabular-nums rounded-xl px-2.5 py-1.5 text-xs font-medium transition"
                style={{
                  backgroundColor: active ? 'var(--accent-soft)' : 'var(--surface-subtle)',
                  color: active ? 'var(--accent)' : 'var(--text-2)',
                  border: `1px solid ${active ? 'var(--accent-ring)' : 'var(--border-hairline)'}`,
                }}
              >
                {mins} dk
              </button>
            );
          })}

          <div
            className="flex items-center gap-1 rounded-xl px-2.5 py-1"
            style={{
              backgroundColor: 'var(--surface-subtle)',
              border: '1px solid var(--border-strong)',
            }}
          >
            <label htmlFor="bulk-custom-minutes" className="text-[11px] text-skin-3">
              Özel:
            </label>
            <input
              id="bulk-custom-minutes"
              type="number"
              min={MIN_REMINDER_MINUTES}
              max={MAX_REMINDER_MINUTES}
              value={bulkMinutes}
              onChange={(e) => setBulkMinutes(clampReminderMinutes(Number(e.target.value), 45))}
              className="tabular-nums w-12 bg-transparent text-center font-mono text-xs text-skin-1 focus:outline-none"
            />
            <span className="text-[11px] text-skin-3">dk</span>
          </div>
        </div>

        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={handleApplyAll}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition hover:opacity-95"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-fg)',
            }}
          >
            <CheckCheck className="h-3.5 w-3.5" />
            Tümüne ({bulkMinutes} dk) Uygula
          </button>
          <button
            type="button"
            onClick={handleDisableAllBefore}
            className="glass-subtle inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-medium text-skin-2 transition hover:text-skin-1"
          >
            <BellOff className="h-3.5 w-3.5" />
            Kapat
          </button>
        </div>
      </section>

      {/* Ses Ayrımı ve Test Kartı */}
      <section className="glass-panel rounded-3xl p-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-skin-1">Ses Ayrımı ve Bildirim Testi</span>
          <button
            type="button"
            onClick={onStopAudio}
            className="glass-subtle inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-skin-2 transition hover:text-skin-1"
            title="Çalan Sesi Durdur"
          >
            <Square className="h-2.5 w-2.5" />
            Durdur
          </button>
        </div>

        {/* Ön Hatırlatma Sesi */}
        <div className="glass-subtle mt-3 rounded-2xl p-3">
          <p className="text-xs font-semibold text-skin-1">Ön Hatırlatma Sesi</p>
          <p className="mt-0.5 text-[11px] text-skin-3">
            Vakit girmeden önce ezan okunmaz; hafif uyarı tonu veya sessiz bildirim kullanılır.
          </p>
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onChange({ ...settings, preReminderSoundMode: 'soft-chime' })}
                className="rounded-xl px-2.5 py-1 text-xs font-medium transition"
                style={{
                  backgroundColor:
                    settings.preReminderSoundMode === 'soft-chime'
                      ? 'var(--accent-soft)'
                      : 'var(--surface-1)',
                  color:
                    settings.preReminderSoundMode === 'soft-chime'
                      ? 'var(--accent)'
                      : 'var(--text-3)',
                  border: `1px solid ${
                    settings.preReminderSoundMode === 'soft-chime'
                      ? 'var(--accent-ring)'
                      : 'var(--border-hairline)'
                  }`,
                }}
              >
                Hafif Ton
              </button>
              <button
                type="button"
                onClick={() => onChange({ ...settings, preReminderSoundMode: 'silent' })}
                className="rounded-xl px-2.5 py-1 text-xs font-medium transition"
                style={{
                  backgroundColor:
                    settings.preReminderSoundMode === 'silent'
                      ? 'var(--warm-soft)'
                      : 'var(--surface-1)',
                  color:
                    settings.preReminderSoundMode === 'silent' ? 'var(--warm)' : 'var(--text-3)',
                  border: `1px solid ${
                    settings.preReminderSoundMode === 'silent'
                      ? 'var(--warm-ring)'
                      : 'var(--border-hairline)'
                  }`,
                }}
              >
                Sessiz Bildirim
              </button>
            </div>
            <button
              type="button"
              onClick={onTestPreAlert}
              className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-semibold transition"
              style={{
                backgroundColor: 'var(--surface-1)',
                color: 'var(--accent)',
                border: '1px solid var(--border-hairline)',
              }}
            >
              <Bell className="h-3 w-3" />
              Test
            </button>
          </div>
        </div>

        {/* Tam Vakit (Ezan) Sesi */}
        <div className="glass-subtle mt-2.5 rounded-2xl p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-skin-1">Tam Vakit (Ezan) Sesi</p>
              <p className="truncate text-[11px] text-skin-3">
                {customAudioName
                  ? `Kalıcı Özel Ses: ${customAudioName}`
                  : 'Yerleşik Telifsiz Ses Profili'}
              </p>
            </div>
            <Switch
              checked={settings.onTimeSoundEnabled}
              onCheckedChange={(checked) =>
                onChange({ ...settings, onTimeSoundEnabled: checked })
              }
              ariaLabel="Tam vakit ezan sesini aç veya kapat"
            />
          </div>

          {/* Yerleşik 3 Makam / Ton Profili (özel dosya seçili değilken) */}
          {!customAudioName && (
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              {BUILT_IN_TONE_OPTIONS.map((tone) => {
                const active = settings.builtInTone === tone.id;
                return (
                  <button
                    key={tone.id}
                    type="button"
                    onClick={() => onChange({ ...settings, builtInTone: tone.id })}
                    className="rounded-lg px-2 py-1 text-[11px] font-medium transition"
                    style={{
                      backgroundColor: active ? 'var(--accent-soft)' : 'var(--surface-1)',
                      color: active ? 'var(--accent)' : 'var(--text-2)',
                      border: `1px solid ${
                        active ? 'var(--accent-ring)' : 'var(--border-hairline)'
                      }`,
                    }}
                  >
                    {tone.label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Genel Ses Seviyesi Kaydırıcısı (%5 - %100) */}
          <div className="mt-3">
            <div className="flex items-center justify-between text-[11px]">
              <span className="inline-flex items-center gap-1 font-medium text-skin-2">
                <Volume2 className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                Ses Seviyesi
              </span>
              <span
                className="tabular-nums font-mono font-semibold"
                style={{ color: 'var(--accent)' }}
              >
                %{Math.round(settings.volume * 100)}
              </span>
            </div>
            <div className="mt-1.5">
              <Slider
                value={Math.round(settings.volume * 100)}
                min={Math.round(MIN_AUDIO_VOLUME * 100)}
                max={Math.round(MAX_AUDIO_VOLUME * 100)}
                step={1}
                ariaLabel="Bildirim ve ezan ses seviyesi"
                onValueChange={(pct) => onChange({ ...settings, volume: pct / 100 })}
              />
            </div>
          </div>

          <div className="mt-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-medium transition"
                style={{
                  backgroundColor: 'var(--surface-1)',
                  color: 'var(--accent)',
                  border: '1px solid var(--border-hairline)',
                }}
              >
                <Upload className="h-3 w-3" />
                Özel Ezan Seç
              </button>
              {customAudioName && (
                <button
                  type="button"
                  onClick={onClearAudioFile}
                  className="inline-flex items-center gap-1 rounded-xl px-2 py-1 text-[11px] text-skin-3 transition hover:text-skin-1"
                  style={{
                    backgroundColor: 'var(--surface-1)',
                    border: '1px solid var(--border-hairline)',
                  }}
                >
                  <RotateCcw className="h-3 w-3" />
                  Sıfırla
                </button>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="audio/mpeg,audio/wav,audio/ogg"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            <button
              type="button"
              onClick={onTestMainAlert}
              className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-semibold transition"
              style={{
                backgroundColor: 'var(--surface-1)',
                color: 'var(--accent)',
                border: '1px solid var(--border-hairline)',
              }}
            >
              <Bell className="h-3 w-3" />
              Test
            </button>
          </div>
        </div>
      </section>

      {/* Akıllı Standart Hatırlatıcılar (Cuma & Kerahat) */}
      <section className="glass-panel rounded-3xl p-4">
        <div
          className="flex items-center gap-2 text-xs font-semibold"
          style={{ color: 'var(--warm)' }}
        >
          <Sparkles className="h-4 w-4" />
          <span>Akıllı Hatırlatıcılar ve Göstergeler</span>
        </div>

        {/* Cuma Vakti Hatırlatıcısı */}
        <div className="glass-subtle mt-3 rounded-2xl p-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-skin-1">Cuma Vakti Hatırlatıcısı</p>
              <p className="text-[11px] text-skin-3">
                Cuma günleri Öğle ezanından önce özel Cuma bildirimi gönderir.
              </p>
            </div>
            <Switch
              checked={settings.fridayReminder.enabled}
              onCheckedChange={(checked) =>
                onChange({
                  ...settings,
                  fridayReminder: { ...settings.fridayReminder, enabled: checked },
                })
              }
              ariaLabel="Cuma vakti hatırlatıcısını aç veya kapat"
            />
          </div>

          {settings.fridayReminder.enabled && (
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              {PRESET_REMINDER_MINUTES.map((mins) => {
                const active = settings.fridayReminder.beforeMinutes === mins;
                return (
                  <button
                    key={mins}
                    type="button"
                    onClick={() =>
                      onChange({
                        ...settings,
                        fridayReminder: { ...settings.fridayReminder, beforeMinutes: mins },
                      })
                    }
                    className="tabular-nums rounded-lg px-2 py-1 text-[11px] font-medium transition"
                    style={{
                      backgroundColor: active ? 'var(--warm-soft)' : 'var(--surface-1)',
                      color: active ? 'var(--warm)' : 'var(--text-2)',
                      border: `1px solid ${active ? 'var(--warm-ring)' : 'var(--border-hairline)'}`,
                    }}
                  >
                    {mins} dk
                  </button>
                );
              })}
              <input
                type="number"
                min={MIN_REMINDER_MINUTES}
                max={MAX_REMINDER_MINUTES}
                value={settings.fridayReminder.beforeMinutes}
                onChange={(e) =>
                  onChange({
                    ...settings,
                    fridayReminder: {
                      ...settings.fridayReminder,
                      beforeMinutes: clampReminderMinutes(Number(e.target.value), 60),
                    },
                  })
                }
                aria-label="Cuma hatırlatma dakikası"
                className="tabular-nums w-14 rounded-lg px-2 py-1 text-center font-mono text-[11px] text-skin-1 focus:outline-none"
                style={{
                  backgroundColor: 'var(--surface-1)',
                  border: '1px solid var(--border-strong)',
                }}
              />
            </div>
          )}
        </div>

        {/* Kerahat Vakti Göstergesi */}
        <div className="glass-subtle mt-2.5 flex items-center justify-between gap-2 rounded-2xl p-3">
          <div className="flex items-start gap-2">
            <Sun className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--warm)' }} />
            <div>
              <p className="text-xs font-semibold text-skin-1">Kerahat Vakti Göstergesi</p>
              <p className="text-[11px] text-skin-3">
                Ana ekranda kerahat saatlerini ve aktif kerahat uyarısını gösterir.
              </p>
            </div>
          </div>
          <Switch
            checked={settings.showKerahatIndicator}
            onCheckedChange={(checked) =>
              onChange({ ...settings, showKerahatIndicator: checked })
            }
            ariaLabel="Kerahat vakti göstergesini aç veya kapat"
          />
        </div>
      </section>

      {/* Vakit Bazlı Detaylı Ayarlar */}
      <section className="glass-panel rounded-3xl p-4">
        <p className="text-xs font-semibold text-skin-1">Vakit Bazlı Bildirim Kuralları</p>
        <p className="mt-0.5 text-[11px] text-skin-3">
          Her vakit için tam giriş bildirimini ve ön hatırlatma dakikasını ayrı yönetebilirsiniz.
        </p>

        <div className="mt-3 flex flex-col gap-2">
          {PRAYER_ORDER.map((key) => {
            const rule = settings.perPrayer[key];
            const isSunrise = key === 'sunrise';

            return (
              <div key={key} className="glass-subtle rounded-2xl p-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-semibold text-skin-1">
                      {PRAYER_LABELS_TR[key]}
                    </span>
                    {isSunrise && (
                      <span
                        className="ml-1.5 rounded-full px-2 py-0.5 text-[10px] font-medium"
                        style={{
                          backgroundColor: 'var(--warm-soft)',
                          color: 'var(--warm)',
                        }}
                      >
                        Sabah Uyarısı
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        updatePrayerRule(key, { onTimeEnabled: !rule.onTimeEnabled })
                      }
                      className="rounded-lg px-2 py-1 text-[11px] font-medium transition"
                      style={{
                        backgroundColor: rule.onTimeEnabled
                          ? 'var(--accent-soft)'
                          : 'var(--surface-1)',
                        color: rule.onTimeEnabled ? 'var(--accent)' : 'var(--text-3)',
                        border: `1px solid ${
                          rule.onTimeEnabled ? 'var(--accent-ring)' : 'var(--border-hairline)'
                        }`,
                      }}
                    >
                      Vakit Girişi
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updatePrayerRule(key, { beforeEnabled: !rule.beforeEnabled })
                      }
                      className="rounded-lg px-2 py-1 text-[11px] font-medium transition"
                      style={{
                        backgroundColor: rule.beforeEnabled
                          ? 'var(--warm-soft)'
                          : 'var(--surface-1)',
                        color: rule.beforeEnabled ? 'var(--warm)' : 'var(--text-3)',
                        border: `1px solid ${
                          rule.beforeEnabled ? 'var(--warm-ring)' : 'var(--border-hairline)'
                        }`,
                      }}
                    >
                      Öncesinde
                    </button>
                  </div>
                </div>

                {rule.beforeEnabled && (
                  <div
                    className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t pt-2"
                    style={{ borderColor: 'var(--border-hairline)' }}
                  >
                    {PRESET_REMINDER_MINUTES.map((mins) => {
                      const active = rule.beforeMinutes === mins;
                      return (
                        <button
                          key={mins}
                          type="button"
                          onClick={() => updatePrayerRule(key, { beforeMinutes: mins })}
                          className="tabular-nums rounded-lg px-2 py-0.5 text-[11px] font-medium transition"
                          style={{
                            backgroundColor: active ? 'var(--warm-soft)' : 'var(--surface-1)',
                            color: active ? 'var(--warm)' : 'var(--text-2)',
                            border: `1px solid ${
                              active ? 'var(--warm-ring)' : 'var(--border-hairline)'
                            }`,
                          }}
                        >
                          {mins} dk
                        </button>
                      );
                    })}
                    <div
                      className="ml-auto flex items-center gap-1 rounded-lg px-2 py-0.5"
                      style={{
                        backgroundColor: 'var(--surface-1)',
                        border: '1px solid var(--border-strong)',
                      }}
                    >
                      <input
                        type="number"
                        min={MIN_REMINDER_MINUTES}
                        max={MAX_REMINDER_MINUTES}
                        value={rule.beforeMinutes}
                        onChange={(e) =>
                          updatePrayerRule(key, {
                            beforeMinutes: clampReminderMinutes(
                              Number(e.target.value),
                              rule.beforeMinutes,
                            ),
                          })
                        }
                        aria-label={`${PRAYER_LABELS_TR[key]} ön hatırlatma dakikası`}
                        className="tabular-nums w-11 bg-transparent text-center font-mono text-[11px] text-skin-1 focus:outline-none"
                      />
                      <span className="text-[10px] text-skin-3">dk önce</span>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
