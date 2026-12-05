import {
  type CacheStorage,
  createDefaultWidgetSettings,
  type DesktopWidgetSettings,
} from '@namaz-vakti/core';

/**
 * Electron preload betiği tarafından güvenli contextBridge ile sunulan masaüstü API sözleşmesi.
 */
export interface DesktopNotificationPayload {
  title: string;
  body: string;
}

export interface NamazDesktopBridge {
  readonly isDesktop: boolean;
  notify(payload: DesktopNotificationPayload): Promise<{ ok: boolean; error?: string }>;
  updateTray(statusText: string): void;
  getWidgetSettings(): Promise<DesktopWidgetSettings>;
  updateWidgetSettings(patch: Partial<DesktopWidgetSettings>): Promise<DesktopWidgetSettings>;
  setWidgetIgnoreMouse(ignore: boolean): void;
  openMainWindow(): void;
  minimizeMainWindow(): void;
  toggleMaximizeMainWindow(): Promise<boolean>;
  isMainWindowMaximized(): Promise<boolean>;
  closeMainWindow(): void;
  notifyPreferencesChanged(): void;
  onWidgetSettingsChanged(callback: (settings: DesktopWidgetSettings) => void): () => void;
  onPreferencesChanged(callback: () => void): () => void;
}

declare global {
  interface Window {
    namazDesktop?: NamazDesktopBridge;
  }
}

export function isDesktopEnvironment(): boolean {
  return Boolean(window.namazDesktop?.isDesktop);
}

export function updateDesktopTrayStatus(statusText: string): void {
  if (window.namazDesktop?.isDesktop) {
    window.namazDesktop.updateTray(statusText);
  }
}

export async function getDesktopWidgetSettings(): Promise<DesktopWidgetSettings> {
  if (window.namazDesktop?.getWidgetSettings) {
    return window.namazDesktop.getWidgetSettings();
  }
  return createDefaultWidgetSettings();
}

export async function updateDesktopWidgetSettings(
  patch: Partial<DesktopWidgetSettings>,
): Promise<DesktopWidgetSettings> {
  if (window.namazDesktop?.updateWidgetSettings) {
    return window.namazDesktop.updateWidgetSettings(patch);
  }
  return { ...createDefaultWidgetSettings(), ...patch };
}

export function setDesktopWidgetIgnoreMouse(ignore: boolean): void {
  window.namazDesktop?.setWidgetIgnoreMouse?.(ignore);
}

export function openDesktopMainWindow(): void {
  window.namazDesktop?.openMainWindow?.();
}

export function minimizeDesktopWindow(): void {
  window.namazDesktop?.minimizeMainWindow?.();
}

export async function toggleMaximizeDesktopWindow(): Promise<boolean> {
  if (window.namazDesktop?.toggleMaximizeMainWindow) {
    return window.namazDesktop.toggleMaximizeMainWindow();
  }
  return false;
}

export async function isDesktopWindowMaximized(): Promise<boolean> {
  if (window.namazDesktop?.isMainWindowMaximized) {
    return window.namazDesktop.isMainWindowMaximized();
  }
  return false;
}

export function closeDesktopWindow(): void {
  window.namazDesktop?.closeMainWindow?.();
}

export function notifyDesktopPreferencesChanged(): void {
  window.namazDesktop?.notifyPreferencesChanged?.();
}

export function subscribeDesktopWidgetSettings(
  callback: (settings: DesktopWidgetSettings) => void,
): () => void {
  if (window.namazDesktop?.onWidgetSettingsChanged) {
    return window.namazDesktop.onWidgetSettingsChanged(callback);
  }
  return () => {};
}

export function subscribeDesktopPreferencesChanged(callback: () => void): () => void {
  if (window.namazDesktop?.onPreferencesChanged) {
    return window.namazDesktop.onPreferencesChanged(callback);
  }
  return () => {};
}

export async function sendPlatformNotification(
  title: string,
  body: string,
): Promise<{ delivered: boolean; message?: string }> {
  if (window.namazDesktop?.isDesktop) {
    try {
      const result = await window.namazDesktop.notify({ title, body });
      return result.ok
        ? { delivered: true }
        : { delivered: false, message: result.error ?? 'Masaüstü bildirimi gönderilemedi.' };
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      return { delivered: false, message: `Masaüstü bildirim hatası: ${detail}` };
    }
  }

  if (typeof Notification === 'undefined') {
    return { delivered: false, message: 'Bu tarayıcı masaüstü bildirimlerini desteklemiyor.' };
  }

  try {
    let permission = Notification.permission;
    if (permission === 'default') {
      permission = await Notification.requestPermission();
    }
    if (permission !== 'granted') {
      return { delivered: false, message: 'Tarayıcı bildirim izni verilmedi.' };
    }
    new Notification(title, { body });
    return { delivered: true };
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    return { delivered: false, message: `Tarayıcı bildirim hatası: ${detail}` };
  }
}

export class BrowserCacheStorage implements CacheStorage {
  getItem(key: string): string | null {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  setItem(key: string, value: string): void {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // Depolama kotası veya gizli mod kısıtlaması uygulamayı durdurmamalı.
    }
  }
}
