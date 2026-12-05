# Namaz Vakti — Mimari ve Güvenlik Tasarım Belgesi

## 1. Açık Kaynak Araştırması ve Teknoloji Seçimi

### Neden Hazır Bir Masaüstü Uygulamasını Forklamadık?
GitHub üzerindeki açık kaynaklı namaz vakti projeleri incelendiğinde iki temel risk öne çıkmıştır:
- **Eski Bağımlılıklar (Supply-Chain / CVE Riski):** Popüler bazı Electron projeleri (`DBChoco/Muezzin` vb.) eski Electron ve npm paket sürümlerinde kaldığı için güvenlik yamalarından yoksundur.
- **Tek Platform Kilitlenmesi:** Hazır masaüstü projeleri yalnızca masaüstü odaklıdır; aynı kod tabanıyla Web tarayıcısına, App Store'a ve Google Play Store'a çıkış imkânı sunmaz.

### Neden `batoulapps/adhan-js` (`adhan`) Seçildi?
- **Lisans:** MIT Lisansı (ücretsiz ve mağaza yayınına tam uyumlu).
- **Güvenlik:** **0 dış çalışma zamanı bağımlılığı (`0 dependencies`)**. Tedarik zinciri saldırısı yüzeyi en alt düzeydedir.
- **Bilimsel Doğruluk:** Jean Meeus'un *Astronomical Algorithms* formüllerini kullanır, Diyanet (`CalculationMethod.Turkey()`) dahil küresel hesaplama metotlarını ve Kıble açısını `%100` çevrimdışı hesaplar.

---

## 2. Hibrit Hesaplama Motoru Akışı

Uygulama hem Türkiye'deki Diyanet vakitleriyle uyumu korumak hem de internet bağlantısı olmadan kesintisiz çalışmak için 3 kademeli hibrit bir mimari kullanır:

```mermaid
flowchart TD
    A["Kullanıcı Konumu + Tarih"] --> B{"Yerel Önbellekte\nAylık Diyanet Verisi Var mı?"}
    B -- "Evet" --> C["Önbellekten Döndür\n(source: diyanet-cache)"]
    B -- "Hayır" --> D["Diyanet Uyumlu Uzak Sağlayıcı\n(method=13, 6sn Zaman Aşımı)"]
    D -- "Başarılı" --> E["Aylık Takvimi Önbelleğe Yaz\nve Döndür (source: diyanet-online)"]
    D -- "Ağ Hatası / Çevrimdışı" --> F["adhan-js Çevrimdışı Motor\n(CalculationMethod.Turkey)"]
    F --> G["Vakitleri + syncWarning Döndür\n(source: adhan-offline)"]
```

---

## 3. Çoklu Platform Yayın Yol Haritası

| Faz | Platform | Katman | Yayın Ortamı |
| :--- | :--- | :--- | :--- |
| **Faz 1 (Mevcut MVP)** | Windows Masaüstü | `apps/desktop` (Electron) + `apps/web` + `packages/core` | Yerel çalışma, ileride NSIS/MSIX kurulum paketi |
| **Faz 2** | Web Tarayıcısı (PWA) | `apps/web` + `packages/core` | Cloudflare Pages / Vercel / Netlify (Ücretsiz) |
| **Faz 3** | iOS & Android | `apps/mobile` (Capacitor) + `apps/web` + `packages/core` | Apple App Store & Google Play Store |

---

## 4. Güvenlik Sınırları (Electron)
- `contextIsolation: true`
- `nodeIntegration: false`
- `sandbox: true`
- `webSecurity: true`
- Yalnızca `preload.ts` üzerinden izin verilen `desktop:notify` ve `desktop:update-tray` IPC kanalları açıktır.
- Harici URL navigasyonları ve yeni pencere açma girişimleri engellenir.

---

## 5. Hatırlatıcı ve Kerahat Motoru (`packages/core/src/reminders`)
- **Vakit Bazlı Kurallar:** 6 vakit için bağımsız `onTimeEnabled`, `beforeEnabled` ve `beforeMinutes` (`1–180 dk`) ayarı ile toplu `"Tüm Vakitlere Uygula"` dönüşümü.
- **Akıllı Özel Kurallar:**
  - Güneş (`sunrise`) öncesinde Sabah namazının kazaya kalmaması için özel metinli ön uyarı (tam Güneş doğuşunda ezan çalmaz).
  - Cuma günleri Öğle (`dhuhr`) öncesinde özel Cuma hatırlatıcısı (çift bildirim üretmez).
  - Ön hatırlatma ses aksiyonu (`soft-chime` / `none`) ile tam vakit ses aksiyonu (`full-adhan` / `none`) kesin biçimde ayrılır.
- **Kerahat Vakitleri:** Güneş doğuşu sonrası `45 dk`, Öğle öncesi istiva `15 dk` ve Akşam öncesi `45 dk` pencereleri saf fonksiyonlarla hesaplanır ve arayüzde anlık olarak gösterilir.

---

## 6. Masaüstü Zemin Katmanı Widget Mimarisi (`apps/desktop` & `?view=widget`)
- **Çift Pencere / Tek Bildirim Kuralı:** `mainWindow` kapandığında gizlenir ve bildirim/ezan zamanlayıcısını tek başına yürütür; ikinci pencere (`widgetWindow`, `?view=widget`) tamamen **salt-görsel** çalışır (çift bildirim veya çift ses üretmez).
- **Windows Zemin Katmanı (`win32-desktop-layer.ts`):** Harici native npm paketi eklemeden gizli bir PowerShell/P/Invoke işçisi aracılığıyla `user32.dll` (`GWLP_HWNDPARENT` -> `Progman`/`WorkerW` + `SetWindowPos(HWND_BOTTOM)`) kullanarak widget'ı normal pencerelerin arkasında, masaüstü duvar kağıdının üstünde tutar ve `Win + D` / `Win + M` küçültme olaylarına direnç gösterir.
- **Konum, Opaklık, Kilit ve Otomatik Başlatma:** Ayarlar `userData/desktop-widget-settings.json` içinde saklanır; çoklu monitör değişimlerinde `clampWidgetBounds` ile ekran dışına taşma engellenir. Kilitli modda `setIgnoreMouseEvents(true, { forward: true })` ile tıklama geçirgenliği sağlanır. Windows açılışında `--autostart` ile ana pencere gizli, masaüstü widget'ı görünür başlar.
