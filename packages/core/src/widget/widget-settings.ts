/**
 * Masaüstü widget boyut ve saydamlık sabitleri.
 */
export const WIDGET_WIDTH = 312;
export const WIDGET_COMPACT_HEIGHT = 132;
export const WIDGET_EXPANDED_HEIGHT = 348;

export const MIN_WIDGET_OPACITY = 0.35;
export const MAX_WIDGET_OPACITY = 1.0;
export const DEFAULT_WIDGET_OPACITY = 0.88;

/**
 * Masaüstü widget kalıcı ayar modeli.
 */
export interface DesktopWidgetSettings {
  /** Masaüstü widget penceresi açık mı? */
  enabled: boolean;
  /** Genişletilmiş 6 vakit görünümü aktif mi? */
  expanded: boolean;
  /** Konum kilitli ve tıklama geçirgen (click-through) mi? */
  locked: boolean;
  /** Kart arka plan opaklığı (0.35 - 1.0 arası) */
  opacity: number;
  /** Kayıtlı ekran X koordinatı (null ise sağ üst köşe) */
  x: number | null;
  /** Kayıtlı ekran Y koordinatı (null ise sağ üst köşe) */
  y: number | null;
  /** Windows açıldığında otomatik başlatılsın mı? */
  autoStart: boolean;
}

export interface ScreenRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Opaklık değerini izin verilen [0.35, 1.0] aralığına yuvarlar.
 */
export function clampWidgetOpacity(value: number, fallback = DEFAULT_WIDGET_OPACITY): number {
  if (!Number.isFinite(value)) {
    return fallback;
  }
  const clamped = Math.min(MAX_WIDGET_OPACITY, Math.max(MIN_WIDGET_OPACITY, value));
  return Math.round(clamped * 100) / 100;
}

/**
 * Varsayılan masaüstü widget ayarlarını üretir.
 */
export function createDefaultWidgetSettings(): DesktopWidgetSettings {
  return {
    enabled: true,
    expanded: false,
    locked: false,
    opacity: DEFAULT_WIDGET_OPACITY,
    x: null,
    y: null,
    autoStart: false,
  };
}

/**
 * Dış kaynaktan gelen kısmi veya bozuk widget ayar nesnesini güvenli biçimde temizler.
 */
export function sanitizeWidgetSettings(
  input: Partial<DesktopWidgetSettings> | null | undefined,
): DesktopWidgetSettings {
  const defaults = createDefaultWidgetSettings();
  if (!input || typeof input !== 'object') {
    return defaults;
  }

  const x =
    typeof input.x === 'number' && Number.isFinite(input.x) ? Math.round(input.x) : null;
  const y =
    typeof input.y === 'number' && Number.isFinite(input.y) ? Math.round(input.y) : null;

  return {
    enabled: typeof input.enabled === 'boolean' ? input.enabled : defaults.enabled,
    expanded: typeof input.expanded === 'boolean' ? input.expanded : defaults.expanded,
    locked: typeof input.locked === 'boolean' ? input.locked : defaults.locked,
    opacity:
      typeof input.opacity === 'number'
        ? clampWidgetOpacity(input.opacity, defaults.opacity)
        : defaults.opacity,
    x: x !== null && y !== null ? x : null,
    y: x !== null && y !== null ? y : null,
    autoStart: typeof input.autoStart === 'boolean' ? input.autoStart : defaults.autoStart,
  };
}

/**
 * Widget konumunun mevcut monitörlerin çalışma alanları içinde görünür kalmasını sağlar.
 * Monitör çıkarılması gibi durumlarda birincil ekranın sağ üst köşesine geri çeker.
 */
export function clampWidgetPositionToDisplays(
  pos: { x: number | null; y: number | null },
  size: { width: number; height: number },
  displays: ReadonlyArray<ScreenRect>,
  primaryWorkArea: ScreenRect,
): { x: number; y: number } {
  const defaultTopRight = {
    x: Math.round(primaryWorkArea.x + Math.max(0, primaryWorkArea.width - size.width - 24)),
    y: Math.round(primaryWorkArea.y + 24),
  };

  if (pos.x === null || pos.y === null || !Number.isFinite(pos.x) || !Number.isFinite(pos.y)) {
    return defaultTopRight;
  }

  const minVisible = 80;
  const candidates = displays.length > 0 ? displays : [primaryWorkArea];

  for (const area of candidates) {
    const overlapX =
      Math.min(pos.x + size.width, area.x + area.width) - Math.max(pos.x, area.x);
    const overlapY =
      Math.min(pos.y + size.height, area.y + area.height) - Math.max(pos.y, area.y);

    if (overlapX >= minVisible && overlapY >= minVisible) {
      const clampedX = Math.min(
        Math.max(pos.x, area.x),
        area.x + Math.max(0, area.width - size.width),
      );
      const clampedY = Math.min(
        Math.max(pos.y, area.y),
        area.y + Math.max(0, area.height - size.height),
      );
      return { x: Math.round(clampedX), y: Math.round(clampedY) };
    }
  }

  return defaultTopRight;
}
