# GEMINI.md — Namaz Vakti Projesi Bağlam ve Mühendislik Kuralları

## Proje Vizyonu
Masaüstü (Windows/macOS/Linux), Web tarayıcısı ve ileride mobil mağazalarda (App Store / Google Play Store) ücretsiz yayınlanabilecek, güvenli, açık kaynak çekirdekli, reklamsız ve gizlilik odaklı bir Namaz Vakti uygulaması geliştirmek.

## Mimari Katmanlar ve Sınırlar
Bu depo `pnpm` Workspaces tabanlı bir TypeScript monoreposudur:

1. **`packages/core` (`@namaz-vakti/core`)**
   - Platformdan tamamen bağımsız iş mantığı.
   - Çevrimdışı motor olarak MIT lisanslı ve sıfır bağımlılıklı `adhan` (`batoulapps/adhan-js`) kütüphanesini kullanır.
   - Hibrit veri stratejisi uygular: Önce yerel önbellek -> Diyanet uyumlu uzak aylık takvim (`method=13`) -> Ağ/hata durumunda `%100` çevrimdışı `adhan` yedek motoru.
   - DOM, Electron veya Node'a özgü API'lere doğrudan bağımlı olamaz (`CacheStorage` ve `fetch` soyutlamaları kullanılır).

2. **`apps/web` (`@namaz-vakti/web`)**
   - React 19 + TypeScript + Vite + Tailwind CSS v4 ile geliştirilen ortak kullanıcı arayüzü.
   - Hem doğrudan web tarayıcısında çalışır hem de Electron ve ileride Capacitor mobil kabuğu tarafından yüklenir.
   - Vite yapılandırmasında `base: './'` zorunludur (Electron `file://` protokolü uyumu).

3. **`apps/desktop` (`@namaz-vakti/desktop`)**
   - Güvenli Electron masaüstü kabuğu.
   - Sadece işletim sistemi entegrasyonundan sorumludur: Sistem tepsisi (System Tray), yerel masaüstü bildirimleri ve tek örnek kilidi.
   - CommonJS olarak derlenir (`preload.js` sandbox uyumluluğu için).

4. **`apps/mobile`**
   - Gelecek fazda `@capacitor/core`, `@capacitor/ios` ve `@capacitor/android` ile `apps/web/dist` arayüzünü App Store ve Google Play Store'a paketleyecek katman.

## Güvenlik İlkeleri (Zorunlu)
- Electron `BrowserWindow` ayarlarında `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, `webSecurity: true` kuralları asla gevşetilmez.
- Renderer ile ana süreç arasındaki iletişim yalnızca `preload.ts` üzerindeki kısıtlı `contextBridge` API'si ile yapılır.
- Harici pencere açma (`setWindowOpenHandler`) ve beklenmeyen yönlendirmeler (`will-navigate`) engellenir.
- Hatalar asla yutulmaz; anlamlı hata tipleri (`RemoteSyncError` vb.) ve kullanıcıya şeffaf uyarılar (`syncWarning`) ile yönetilir.

## Kodlama ve Dil Standartları
- Tüm dokümantasyon, kullanıcı arayüzü metinleri ve kod içi yorum satırları **Türkçe** olmalıdır.
- Yeni çekirdek işlevsellik veya hata düzeltmeleri mutlaka `packages/core/tests/` altında Vitest birim testleriyle doğrulanmalıdır.
- `pnpm typecheck`, `pnpm test` ve `pnpm build` komutları her anlamlı değişiklik sonrası yeşil olmalıdır.
