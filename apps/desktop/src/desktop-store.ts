import { app } from 'electron';
import * as fs from 'node:fs';
import * as path from 'node:path';

export const WIDGET_WIDTH = 312;
export const WIDGET_COMPACT_HEIGHT = 132;
export const WIDGET_EXPANDED_HEIGHT = 348;

export const MIN_WIDGET_OPACITY = 0.35;
export const MAX_WIDGET_OPACITY = 1.0;
export const DEFAULT_WIDGET_OPACITY = 0.88;

export interface DesktopWidgetSettings {
  enabled: boolean;
  expanded: boolean;
  locked: boolean;
  opacity: number;
  x: number | null;
  y: number | null;
  autoStart: boolean;
}

export interface ScreenRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function clampOpacity(value: number, fallback = DEFAULT_WIDGET_OPACITY): number {
  if (!Number.isFinite(value)) {
    return fallback;
  }
  const clamped = Math.min(MAX_WIDGET_OPACITY, Math.max(MIN_WIDGET_OPACITY, value));
  return Math.round(clamped * 100) / 100;
}

export function createDefaultSettings(): DesktopWidgetSettings {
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

export function sanitizeSettings(
  input: Partial<DesktopWidgetSettings> | null | undefined,
): DesktopWidgetSettings {
  const defaults = createDefaultSettings();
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
        ? clampOpacity(input.opacity, defaults.opacity)
        : defaults.opacity,
    x: x !== null && y !== null ? x : null,
    y: x !== null && y !== null ? y : null,
    autoStart: typeof input.autoStart === 'boolean' ? input.autoStart : defaults.autoStart,
  };
}

function getSettingsFilePath(): string {
  return path.join(app.getPath('userData'), 'desktop-widget-settings.json');
}

/**
 * Kayıtlı masaüstü widget ayarlarını kullanıcı veri dizininden okur.
 */
export function loadWidgetSettings(): DesktopWidgetSettings {
  try {
    const filePath = getSettingsFilePath();
    if (!fs.existsSync(filePath)) {
      return createDefaultSettings();
    }
    const raw = fs.readFileSync(filePath, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<DesktopWidgetSettings>;
    return sanitizeSettings(parsed);
  } catch {
    return createDefaultSettings();
  }
}

/**
 * Masaüstü widget ayarlarını kalıcı olarak diske yazar.
 */
export function saveWidgetSettings(settings: DesktopWidgetSettings): void {
  try {
    const filePath = getSettingsFilePath();
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(settings, null, 2), 'utf-8');
  } catch (error) {
    console.error('Widget ayarları diske kaydedilemedi:', error);
  }
}

/**
 * Widget konumunun mevcut monitör çalışma alanları içinde görünür kalmasını garanti eder.
 */
export function clampWidgetBounds(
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
