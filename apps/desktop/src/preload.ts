import { contextBridge, ipcRenderer } from 'electron';
import type { DesktopWidgetSettings } from './desktop-store';

export interface DesktopNotificationPayload {
  title: string;
  body: string;
}

/**
 * Güvenlik duvarı: Renderer süreci yalnızca burada açıkça tanımlanan
 * kısıtlı IPC kanallarına erişebilir (nodeIntegration kapalı, sandbox açık).
 */
contextBridge.exposeInMainWorld('namazDesktop', {
  isDesktop: true,
  notify: (payload: DesktopNotificationPayload): Promise<{ ok: boolean; error?: string }> => {
    return ipcRenderer.invoke('desktop:notify', payload);
  },
  updateTray: (statusText: string): void => {
    if (typeof statusText === 'string' && statusText.length <= 160) {
      ipcRenderer.send('desktop:update-tray', statusText);
    }
  },
  getWidgetSettings: (): Promise<DesktopWidgetSettings> => {
    return ipcRenderer.invoke('desktop:get-widget-settings');
  },
  updateWidgetSettings: (
    patch: Partial<DesktopWidgetSettings>,
  ): Promise<DesktopWidgetSettings> => {
    return ipcRenderer.invoke('desktop:update-widget-settings', patch);
  },
  setWidgetIgnoreMouse: (ignore: boolean): void => {
    ipcRenderer.send('desktop:widget-ignore-mouse', Boolean(ignore));
  },
  openMainWindow: (): void => {
    ipcRenderer.send('desktop:open-main-window');
  },
  minimizeMainWindow: (): void => {
    ipcRenderer.send('desktop:window-minimize');
  },
  toggleMaximizeMainWindow: (): Promise<boolean> => {
    return ipcRenderer.invoke('desktop:window-toggle-maximize');
  },
  isMainWindowMaximized: (): Promise<boolean> => {
    return ipcRenderer.invoke('desktop:window-is-maximized');
  },
  closeMainWindow: (): void => {
    ipcRenderer.send('desktop:window-close');
  },
  notifyPreferencesChanged: (): void => {
    ipcRenderer.send('desktop:preferences-changed');
  },
  onWidgetSettingsChanged: (callback: (settings: DesktopWidgetSettings) => void): (() => void) => {
    const listener = (_event: Electron.IpcRendererEvent, settings: DesktopWidgetSettings) => {
      callback(settings);
    };
    ipcRenderer.on('desktop:widget-settings-changed', listener);
    return () => {
      ipcRenderer.removeListener('desktop:widget-settings-changed', listener);
    };
  },
  onPreferencesChanged: (callback: () => void): (() => void) => {
    const listener = () => {
      callback();
    };
    ipcRenderer.on('desktop:preferences-changed', listener);
    return () => {
      ipcRenderer.removeListener('desktop:preferences-changed', listener);
    };
  },
});
