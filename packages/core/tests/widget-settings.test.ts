import { describe, expect, it } from 'vitest';
import {
  clampWidgetOpacity,
  clampWidgetPositionToDisplays,
  createDefaultWidgetSettings,
  DEFAULT_WIDGET_OPACITY,
  sanitizeWidgetSettings,
  WIDGET_COMPACT_HEIGHT,
  WIDGET_WIDTH,
} from '../src/index.js';

describe('@namaz-vakti/core masaüstü widget ayarları ve konum koruması', () => {
  it('opaklık değerini [0.35, 1.0] aralığında sınırlar', () => {
    expect(clampWidgetOpacity(0.1)).toBe(0.35);
    expect(clampWidgetOpacity(1.5)).toBe(1.0);
    expect(clampWidgetOpacity(0.724)).toBe(0.72);
    expect(clampWidgetOpacity(Number.NaN)).toBe(DEFAULT_WIDGET_OPACITY);
  });

  it('kısmi veya geçersiz ayar nesnelerini varsayılanlarla güvenli biçimde temizler', () => {
    expect(sanitizeWidgetSettings(null)).toEqual(createDefaultWidgetSettings());

    const cleaned = sanitizeWidgetSettings({
      enabled: false,
      opacity: 0.2,
      locked: true,
      x: 120.4,
      y: undefined as unknown as number,
    });

    expect(cleaned.enabled).toBe(false);
    expect(cleaned.opacity).toBe(0.35);
    expect(cleaned.locked).toBe(true);
    // x veya y eksikse ikisi birden null olmalı (sağ üst varsayılana düşer)
    expect(cleaned.x).toBeNull();
    expect(cleaned.y).toBeNull();
  });

  it('ilk açılışta (konum yokken) birincil ekranın sağ üst köşesine yerleştirir', () => {
    const primary = { x: 0, y: 0, width: 1920, height: 1040 };
    const pos = clampWidgetPositionToDisplays(
      { x: null, y: null },
      { width: WIDGET_WIDTH, height: WIDGET_COMPACT_HEIGHT },
      [primary],
      primary,
    );

    expect(pos).toEqual({ x: 1920 - WIDGET_WIDTH - 24, y: 24 });
  });

  it('ikinci monitör çıkarıldığında ekran dışı kalan koordinatı birincil ekrana geri çeker', () => {
    const primary = { x: 0, y: 0, width: 1920, height: 1040 };
    const pos = clampWidgetPositionToDisplays(
      { x: 3200, y: 100 },
      { width: WIDGET_WIDTH, height: WIDGET_COMPACT_HEIGHT },
      [primary],
      primary,
    );

    expect(pos).toEqual({ x: 1920 - WIDGET_WIDTH - 24, y: 24 });
  });

  it('geçerli ikinci monitördeki konumu korur ve kenar taşmasını düzeltir', () => {
    const primary = { x: 0, y: 0, width: 1920, height: 1040 };
    const secondary = { x: 1920, y: 0, width: 1920, height: 1040 };
    const pos = clampWidgetPositionToDisplays(
      { x: 3650, y: 80 },
      { width: WIDGET_WIDTH, height: WIDGET_COMPACT_HEIGHT },
      [primary, secondary],
      primary,
    );

    expect(pos).toEqual({ x: 1920 + 1920 - WIDGET_WIDTH, y: 80 });
  });
});
