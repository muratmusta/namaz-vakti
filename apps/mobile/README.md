# Mobil Katman (`apps/mobile`) — Gelecek Faz Hazırlığı

Bu dizin, uygulamanın ileride **Apple App Store** ve **Google Play Store** üzerinde yayınlanacak mobil sürümü için ayrılmıştır.

## Önerilen Yaklaşım: Capacitor ile Tek Arayüzden Mobil Paketleme

Uygulamanın tüm iş mantığı `packages/core` içinde, tüm kullanıcı arayüzü ise `apps/web` içinde geliştirildiği için **Capacitor** kullanılarak `apps/web/dist` çıktısı doğrudan iOS ve Android uygulamalarına dönüştürülebilir:

1. `apps/mobile` içine `@capacitor/core`, `@capacitor/cli`, `@capacitor/ios`, `@capacitor/android` ve `@capacitor/local-notifications` paketleri eklenir.
2. `capacitor.config.ts` dosyasında `webDir: '../web/dist'` olarak tanımlanır.
3. `apps/web/src/platform/bridge.ts` içerisine Capacitor yerel bildirim (`LocalNotifications`) ve arka plan sesli ezan bildirimi adaptörü eklenir.
4. `packages/core` üzerindeki `CacheStorage` arayüzü `@capacitor/preferences` ile bağlanır.

Bu mimari sayesinde masaüstü, web ve mobil sürümler tek bir hesaplama çekirdeğini ve tek bir kullanıcı arayüzünü paylaşır.
