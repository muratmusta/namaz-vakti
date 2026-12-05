import { app, BrowserWindow, ipcMain, Menu, Notification, screen, Tray } from 'electron';
import * as path from 'node:path';
import {
  clampOpacity,
  clampWidgetBounds,
  type DesktopWidgetSettings,
  loadWidgetSettings,
  saveWidgetSettings,
  WIDGET_COMPACT_HEIGHT,
  WIDGET_EXPANDED_HEIGHT,
  WIDGET_WIDTH,
} from './desktop-store';
import { createTrayIcon } from './tray-icon';
import { Win32DesktopLayerManager } from './win32-desktop-layer';

const isSmokeTest = process.argv.includes('--smoke-test');
const isAutoStart = process.argv.includes('--autostart');

let mainWindow: BrowserWindow | null = null;
let widgetWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let isQuitting = false;
let allowWidgetDestroy = false;
let widgetSettings: DesktopWidgetSettings = {
  enabled: true,
  expanded: false,
  locked: false,
  opacity: 0.88,
  x: null,
  y: null,
  autoStart: false,
};

const desktopLayer = new Win32DesktopLayerManager();

function getWidgetHeight(expanded: boolean): number {
  return expanded ? WIDGET_EXPANDED_HEIGHT : WIDGET_COMPACT_HEIGHT;
}

/**
 * Geliştirme kipinde apps/web/dist, paketlenmiş (.asar) kipte ise
 * app.asar içindeki web-dist/index.html yolunu döndürür.
 */
function resolveWebIndexPath(): string {
  if (app.isPackaged) {
    return path.join(__dirname, '../web-dist/index.html');
  }
  return path.resolve(__dirname, '../../web/dist/index.html');
}

function getAllDisplayWorkAreas() {
  const displays = screen.getAllDisplays().map((d) => d.workArea);
  const primary = screen.getPrimaryDisplay().workArea;
  return { displays, primary };
}

function showMainWindow(): void {
  if (!mainWindow || mainWindow.isDestroyed()) {
    return;
  }
  if (mainWindow.isMinimized()) {
    mainWindow.restore();
  }
  mainWindow.show();
  mainWindow.focus();
}

function broadcastWidgetSettings(): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('desktop:widget-settings-changed', widgetSettings);
  }
  if (widgetWindow && !widgetWindow.isDestroyed()) {
    widgetWindow.webContents.send('desktop:widget-settings-changed', widgetSettings);
  }
}

/**
 * Windows başlangıcında otomatik çalıştırma ayarını uygular.
 * Duman testi sırasında kullanıcının gerçek kayıt defteri ayarlarına dokunmaz.
 */
function applyAutoStartSetting(enabled: boolean): void {
  if (isSmokeTest || process.platform !== 'win32') {
    return;
  }
  try {
    if (app.isPackaged) {
      app.setLoginItemSettings({
        openAtLogin: enabled,
        args: ['--autostart'],
      });
    } else {
      app.setLoginItemSettings({
        openAtLogin: enabled,
        path: process.execPath,
        args: [app.getAppPath(), '--autostart'],
      });
    }
  } catch (error) {
    console.error('Otomatik başlatma ayarı güncellenemedi:', error);
  }
}

/**
 * Güvenlik duvarı: Pencere için harici yeni pencere ve beklenmedik navigasyon engelleri.
 */
function applyNavigationSecurity(window: BrowserWindow): void {
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', (event, targetUrl) => {
    const devUrl = process.env.NAMAZ_DEV_URL;
    if (devUrl && targetUrl.startsWith(devUrl)) {
      return;
    }
    if (targetUrl.startsWith('file://')) {
      return;
    }
    event.preventDefault();
  });
}

function destroyWidgetWindow(): void {
  if (!widgetWindow || widgetWindow.isDestroyed()) {
    widgetWindow = null;
    return;
  }
  allowWidgetDestroy = true;
  widgetWindow.destroy();
  widgetWindow = null;
  allowWidgetDestroy = false;
}

/**
 * Masaüstü zemin katmanında (açık pencerelerin arkasında) duran çerçevesiz widget penceresi.
 */
function createWidgetWindow(): BrowserWindow {
  const height = getWidgetHeight(widgetSettings.expanded);
  const { displays, primary } = getAllDisplayWorkAreas();
  const safePos = clampWidgetBounds(
    { x: widgetSettings.x, y: widgetSettings.y },
    { width: WIDGET_WIDTH, height },
    displays,
    primary,
  );

  const win = new BrowserWindow({
    width: WIDGET_WIDTH,
    height,
    x: safePos.x,
    y: safePos.y,
    frame: false,
    transparent: true,
    hasShadow: false,
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: false,
    movable: !widgetSettings.locked,
    show: false,
    title: 'Namaz Vakti Widget',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });

  applyNavigationSecurity(win);

  if (widgetSettings.locked) {
    win.setIgnoreMouseEvents(true, { forward: true });
  }

  const pushToBottomSoon = (delayMs = 30) => {
    setTimeout(() => {
      if (!win.isDestroyed()) {
        desktopLayer.sendToDesktopBottom(win);
      }
    }, delayMs);
  };

  win.once('ready-to-show', () => {
    if (!isSmokeTest && !win.isDestroyed()) {
      win.showInactive();
      desktopLayer.sendToDesktopBottom(win);
      pushToBottomSoon(150);
    }
  });

  // Sürükleme bitince yeni ekran koordinatını kalıcı olarak kaydet ve zemin katmanında tut
  win.on('moved', () => {
    if (win.isDestroyed()) {
      return;
    }
    const [nextX, nextY] = win.getPosition();
    if (typeof nextX === 'number' && typeof nextY === 'number') {
      widgetSettings = { ...widgetSettings, x: nextX, y: nextY };
      saveWidgetSettings(widgetSettings);
      broadcastWidgetSettings();
    }
    pushToBottomSoon(30);
  });

  // Etkileşim sonrasında açık pencerelerin üstüne çıkmasını engelle
  win.on('focus', () => pushToBottomSoon(40));
  win.on('blur', () => pushToBottomSoon(40));

  // Win+D / Win+M ile küçültülürse anında masaüstü zeminine geri getir
  win.on('minimize', () => {
    setTimeout(() => {
      if (!win.isDestroyed()) {
        win.restore();
        desktopLayer.sendToDesktopBottom(win);
      }
    }, 50);
  });

  win.on('close', (event) => {
    if (!isQuitting && !isSmokeTest && !allowWidgetDestroy && widgetSettings.enabled) {
      event.preventDefault();
    }
  });

  win.on('closed', () => {
    if (widgetWindow === win) {
      widgetWindow = null;
    }
  });

  const devServerUrl = process.env.NAMAZ_DEV_URL;
  if (devServerUrl) {
    const separator = devServerUrl.includes('?') ? '&' : '?';
    void win.loadURL(`${devServerUrl}${separator}view=widget`);
  } else {
    void win.loadFile(resolveWebIndexPath(), { query: { view: 'widget' } });
  }

  return win;
}

/**
 * Widget ayar değişikliğini doğrular, kaydeder ve canlı pencere / tray / başlangıç durumunu günceller.
 */
function updateWidgetSettingsState(
  patch: Partial<DesktopWidgetSettings>,
): DesktopWidgetSettings {
  const prev = widgetSettings;
  const resetPositionRequested = patch.x === null && patch.y === null;

  const next: DesktopWidgetSettings = {
    enabled: typeof patch.enabled === 'boolean' ? patch.enabled : prev.enabled,
    expanded: typeof patch.expanded === 'boolean' ? patch.expanded : prev.expanded,
    locked: typeof patch.locked === 'boolean' ? patch.locked : prev.locked,
    opacity:
      typeof patch.opacity === 'number'
        ? clampOpacity(patch.opacity, prev.opacity)
        : prev.opacity,
    x: resetPositionRequested
      ? null
      : typeof patch.x === 'number' && Number.isFinite(patch.x)
        ? Math.round(patch.x)
        : prev.x,
    y: resetPositionRequested
      ? null
      : typeof patch.y === 'number' && Number.isFinite(patch.y)
        ? Math.round(patch.y)
        : prev.y,
    autoStart: typeof patch.autoStart === 'boolean' ? patch.autoStart : prev.autoStart,
  };

  widgetSettings = next;
  saveWidgetSettings(widgetSettings);

  if (next.autoStart !== prev.autoStart) {
    applyAutoStartSetting(next.autoStart);
  }

  if (!next.enabled) {
    destroyWidgetWindow();
  } else if (!widgetWindow || widgetWindow.isDestroyed()) {
    widgetWindow = createWidgetWindow();
  } else {
    const targetHeight = getWidgetHeight(next.expanded);
    if (next.expanded !== prev.expanded) {
      widgetWindow.setContentSize(WIDGET_WIDTH, targetHeight);
    }

    if (resetPositionRequested || next.expanded !== prev.expanded) {
      const { displays, primary } = getAllDisplayWorkAreas();
      const [currX, currY] = widgetWindow.getPosition();
      const sourcePos = resetPositionRequested
        ? { x: null, y: null }
        : { x: currX ?? next.x, y: currY ?? next.y };
      const safePos = clampWidgetBounds(
        sourcePos,
        { width: WIDGET_WIDTH, height: targetHeight },
        displays,
        primary,
      );
      widgetWindow.setPosition(safePos.x, safePos.y);
      if (resetPositionRequested) {
        widgetSettings = { ...widgetSettings, x: null, y: null };
        saveWidgetSettings(widgetSettings);
      }
    }

    if (next.locked !== prev.locked) {
      widgetWindow.setMovable(!next.locked);
      widgetWindow.setIgnoreMouseEvents(next.locked, { forward: true });
    }

    desktopLayer.sendToDesktopBottom(widgetWindow);
  }

  rebuildTrayMenu();
  broadcastWidgetSettings();
  return widgetSettings;
}

/**
 * Sistem Tepsisi (System Tray) bağlam menüsünü güncel widget ayarlarıyla yeniden oluşturur.
 */
function rebuildTrayMenu(): void {
  if (!tray) {
    return;
  }

  const contextMenu = Menu.buildFromTemplate([
    {
      label: "Namaz Vakti'ni Göster",
      click: showMainWindow,
    },
    { type: 'separator' },
    {
      label: "Masaüstü Widget'ını Göster",
      type: 'checkbox',
      checked: widgetSettings.enabled,
      click: (menuItem) => {
        updateWidgetSettingsState({ enabled: menuItem.checked });
      },
    },
    {
      label: 'Widget Konumunu Kilitle (Tıklama Geçirgen)',
      type: 'checkbox',
      checked: widgetSettings.locked,
      enabled: widgetSettings.enabled,
      click: (menuItem) => {
        updateWidgetSettingsState({ locked: menuItem.checked });
      },
    },
    {
      label: 'Widget Konumunu Sıfırla',
      enabled: widgetSettings.enabled,
      click: () => {
        updateWidgetSettingsState({ x: null, y: null });
      },
    },
    {
      label: 'Windows Açıldığında Başlat',
      type: 'checkbox',
      checked: widgetSettings.autoStart,
      click: (menuItem) => {
        updateWidgetSettingsState({ autoStart: menuItem.checked });
      },
    },
    { type: 'separator' },
    {
      label: 'Tamamen Çıkış Yap',
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(contextMenu);
}

/**
 * Windows Sistem Tepsisi (System Tray) ikonunu oluşturur.
 */
function createSystemTray(): void {
  const icon = createTrayIcon();
  tray = new Tray(icon);
  tray.setToolTip('Namaz Vakti');
  rebuildTrayMenu();
  tray.on('click', showMainWindow);
}

/**
 * Güvenli IPC kanallarını kaydeder.
 */
function registerIpcHandlers(): void {
  ipcMain.handle(
    'desktop:notify',
    (_event, payload: { title?: unknown; body?: unknown }) => {
      try {
        if (!Notification.isSupported()) {
          return { ok: false, error: 'Bu işletim sisteminde yerel bildirimler desteklenmiyor.' };
        }
        const title =
          typeof payload?.title === 'string' && payload.title.trim()
            ? payload.title.slice(0, 120)
            : 'Namaz Vakti';
        const body =
          typeof payload?.body === 'string' ? payload.body.slice(0, 300) : '';

        const notification = new Notification({ title, body });
        notification.show();
        return { ok: true };
      } catch (error) {
        const detail = error instanceof Error ? error.message : String(error);
        return { ok: false, error: `Bildirim gösterilemedi: ${detail}` };
      }
    },
  );

  ipcMain.on('desktop:update-tray', (_event, statusText: unknown) => {
    if (tray && typeof statusText === 'string' && statusText.trim()) {
      tray.setToolTip(`Namaz Vakti — ${statusText.slice(0, 120)}`);
    }
  });

  ipcMain.handle('desktop:get-widget-settings', () => widgetSettings);

  ipcMain.handle(
    'desktop:update-widget-settings',
    (_event, patch: Partial<DesktopWidgetSettings>) => {
      return updateWidgetSettingsState(patch ?? {});
    },
  );

  ipcMain.on('desktop:widget-ignore-mouse', (_event, ignore: unknown) => {
    if (widgetWindow && !widgetWindow.isDestroyed() && widgetSettings.locked) {
      widgetWindow.setIgnoreMouseEvents(Boolean(ignore), { forward: true });
    }
  });

  ipcMain.on('desktop:open-main-window', () => {
    showMainWindow();
  });

  ipcMain.on('desktop:window-minimize', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.minimize();
    }
  });

  ipcMain.handle('desktop:window-toggle-maximize', () => {
    if (!mainWindow || mainWindow.isDestroyed()) {
      return false;
    }
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
    } else {
      mainWindow.maximize();
    }
    return mainWindow.isMaximized();
  });

  ipcMain.handle('desktop:window-is-maximized', () => {
    return Boolean(mainWindow && !mainWindow.isDestroyed() && mainWindow.isMaximized());
  });

  ipcMain.on('desktop:window-close', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.close();
    }
  });

  ipcMain.on('desktop:preferences-changed', () => {
    if (widgetWindow && !widgetWindow.isDestroyed()) {
      widgetWindow.webContents.send('desktop:preferences-changed');
    }
  });
}

/**
 * Sıkı güvenlik ayarlarına sahip ana masaüstü penceresini oluşturur.
 */
function createMainWindow(): BrowserWindow {
  const icon = createTrayIcon();

  const window = new BrowserWindow({
    width: 480,
    height: 820,
    minWidth: 400,
    minHeight: 660,
    title: 'Namaz Vakti',
    icon,
    frame: false,
    resizable: true,
    show: !isSmokeTest && !isAutoStart,
    backgroundColor: '#070b14',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });

  applyNavigationSecurity(window);

  // Pencere kapatıldığında sistem tepsisine küçült (arka planda bildirimler devam eder)
  window.on('close', (event) => {
    if (!isQuitting && !isSmokeTest) {
      event.preventDefault();
      window.hide();
    }
  });

  const devServerUrl = process.env.NAMAZ_DEV_URL;
  if (devServerUrl) {
    void window.loadURL(devServerUrl);
  } else {
    void window.loadFile(resolveWebIndexPath());
  }

  return window;
}

/**
 * Duman testi: Hem ana pencere hem ?view=widget penceresi + preload + System Tray doğrulaması.
 */
function runSmokeTestChecks(mainWin: BrowserWindow, widgetWin: BrowserWindow): void {
  const timeout = setTimeout(() => {
    desktopLayer.dispose();
    console.error('Duman testi zaman aşımına uğradı.');
    app.exit(1);
  }, 15000);

  let mainLoaded = false;
  let widgetLoaded = false;

  const fail = (reason: string) => {
    clearTimeout(timeout);
    desktopLayer.dispose();
    console.error(`SMOKE_TEST_FAIL: ${reason}`);
    app.exit(1);
  };

  const verifyBoth = () => {
    if (!mainLoaded || !widgetLoaded) {
      return;
    }

    setTimeout(async () => {
      try {
        const mainCheck = await mainWin.webContents.executeJavaScript(`({
          hasRootText: (document.getElementById('root')?.innerText.trim().length ?? 0) > 0,
          hasDesktopBridge: Boolean(window.namazDesktop?.isDesktop && typeof window.namazDesktop?.getWidgetSettings === 'function')
        })`);

        const widgetCheck = await widgetWin.webContents.executeJavaScript(`({
          hasRootText: (document.getElementById('root')?.innerText.trim().length ?? 0) > 0,
          isWidgetModeClass: document.documentElement.classList.contains('widget-mode'),
          hasDesktopBridge: Boolean(window.namazDesktop?.isDesktop)
        })`);

        clearTimeout(timeout);
        desktopLayer.dispose();

        if (
          mainCheck.hasRootText &&
          mainCheck.hasDesktopBridge &&
          widgetCheck.hasRootText &&
          widgetCheck.isWidgetModeClass &&
          widgetCheck.hasDesktopBridge &&
          tray
        ) {
          console.log(
            'SMOKE_TEST_OK: Ana pencere, Masaüstü Widget (?view=widget), preload köprüsü ve System Tray doğrulandı.',
          );
          app.exit(0);
        } else {
          console.error('SMOKE_TEST_FAIL:', JSON.stringify({ mainCheck, widgetCheck }));
          app.exit(1);
        }
      } catch (error) {
        fail(error instanceof Error ? error.message : String(error));
      }
    }, 1200);
  };

  mainWin.webContents.on('did-fail-load', (_e, code, desc) =>
    fail(`Ana pencere yüklenemedi (${code}): ${desc}`),
  );
  widgetWin.webContents.on('did-fail-load', (_e, code, desc) =>
    fail(`Widget penceresi yüklenemedi (${code}): ${desc}`),
  );

  mainWin.webContents.on('did-finish-load', () => {
    mainLoaded = true;
    verifyBoth();
  });
  widgetWin.webContents.on('did-finish-load', () => {
    widgetLoaded = true;
    verifyBoth();
  });
}

// Tek uygulama örneği kilidi (smoke test hariç)
const hasSingleInstanceLock = isSmokeTest ? true : app.requestSingleInstanceLock();

if (!hasSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    showMainWindow();
  });

  app.whenReady().then(() => {
    app.setAppUserModelId('com.namazvakti.desktop');
    widgetSettings = loadWidgetSettings();

    registerIpcHandlers();
    createSystemTray();
    mainWindow = createMainWindow();

    if (widgetSettings.enabled || isSmokeTest) {
      widgetWindow = createWidgetWindow();
    }

    // Ekran çözünürlüğü veya monitör düzeni değiştiğinde widget'ın ekran dışına taşmasını önle
    screen.on('display-removed', () => {
      if (widgetWindow && !widgetWindow.isDestroyed()) {
        const { displays, primary } = getAllDisplayWorkAreas();
        const height = getWidgetHeight(widgetSettings.expanded);
        const safePos = clampWidgetBounds(
          { x: widgetSettings.x, y: widgetSettings.y },
          { width: WIDGET_WIDTH, height },
          displays,
          primary,
        );
        widgetWindow.setPosition(safePos.x, safePos.y);
        desktopLayer.sendToDesktopBottom(widgetWindow);
      }
    });

    if (isSmokeTest && mainWindow && widgetWindow) {
      runSmokeTestChecks(mainWindow, widgetWindow);
    }
  });

  app.on('before-quit', () => {
    isQuitting = true;
    desktopLayer.dispose();
  });

  app.on('window-all-closed', () => {
    if (isQuitting || isSmokeTest) {
      desktopLayer.dispose();
      app.quit();
    }
  });
}
