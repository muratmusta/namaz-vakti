# Namaz Vakti

[![Sürekli Doğrulama (CI)](https://github.com/muratmusta/namaz-vakti/actions/workflows/ci.yml/badge.svg)](https://github.com/muratmusta/namaz-vakti/actions/workflows/ci.yml)
[![Windows Sürümü](https://img.shields.io/github/v/release/muratmusta/namaz-vakti?label=Windows%20Setup&color=10b981)](https://github.com/muratmusta/namaz-vakti/releases/latest)
[![Lisans: MIT](https://img.shields.io/badge/Lisans-MIT-f59e0b.svg)](LICENSE)

Masaüstü (Windows/macOS/Linux), Web tarayıcısı ve ileride mobil mağazalar (App Store & Google Play Store) için tasarlanmış; açık kaynak çekirdekli, reklamsız, gizlilik ve güvenlik odaklı çoklu platform Namaz Vakti uygulaması.

---

## Hemen Kullanın (Son Kullanıcılar İçin)

- **Windows Masaüstü Kurulumu (`Setup.exe`):** [Son Sürümü İndir (GitHub Releases)](https://github.com/muratmusta/namaz-vakti/releases/latest)
  - Başlat Menüsü, Masaüstü kısayolu, Sistem Tepsisi (System Tray) ve masaüstü zemin widget'ı ile kurulur; yönetici şifresi istemez.
  - *Bilgi:* Bağımsız açık kaynak derlemesi olduğu için Windows SmartScreen *"Bilinmeyen Yayıncı"* uyarısı gösterirse **"Ek bilgi" → "Yine de çalıştır"** adımıyla güvenle kurabilir, isterseniz sürüm sayfasındaki `SHA256SUMS.txt` ile dosyayı doğrulayabilirsiniz.
- **Web Tarayıcısı (Kurulumsuz, Ücretsiz):** [Tarayıcıda Aç — muratmusta.github.io/namaz-vakti](https://muratmusta.github.io/namaz-vakti/)

---

## Mimari ve Klasör Yapısı

```text
namaz-vakti/
├── GEMINI.md                     # Proje mimari bağlamı ve mühendislik kuralları
├── package.json                  # Kök çalışma alanı komutları
├── pnpm-workspace.yaml           # Monorepo paket tanımları
├── tsconfig.base.json            # Ortak katı TypeScript yapılandırması
├── docs/
│   └── designs/
│       └── architecture.md       # Güvenlik analizi, hibrit motor ve yol haritası
├── packages/
│   └── core/                     # @namaz-vakti/core — Platformdan bağımsız çekirdek motor
│       ├── src/
│       │   ├── calculators/      # Hibrit servis, Diyanet uyumlu sağlayıcı, adhan-js çevrimdışı motor
│       │   ├── countdown/        # Canlı geri sayım ve vakit giriş tespiti
│       │   ├── locations/        # Türkiye illeri koordinat listesi
│       │   └── reminders/        # Vakit bazlı ön hatırlatıcılar, Cuma/Sabah kuralları ve Kerahat motoru
│       └── tests/                # Vitest birim testleri
└── apps/
    ├── web/                      # @namaz-vakti/web — React 19 + Vite + Tailwind CSS v4 arayüzü
    ├── desktop/                  # @namaz-vakti/desktop — Güvenli Electron kabuğu (System Tray + Bildirim)
    └── mobile/                   # Gelecek faz (Capacitor ile iOS / Android paketleme)
```

## Öne Çıkan Özellikler (MVP)

- **Dinamik Gökyüzü Atmosferi ve Çoklu Tema (`OKLCH`):** Vakte göre canlanan 6 evreli gökyüzü atmosferi *(Seher, Kuşluk, Öğle, İkindi, Akşam Alacakaranlığı, Gece)* + tek tıkla geçiş yapılabilen **Koyu** ve **Açık** tema desteği.
- **Canlı Güneş & Ay Yörüngesi (`Solar Arc`) ve Hicri Takvim:** Gündüz Güneş, gece Hilal ilerleyişini canlı SVG yay üzerinde gösterir; dönen Kıble pusulası ibresi, Hicri + Miladi tarih ve özel modern başlık çubuğu sunar.
- **Hibrit Hesaplama Motoru:** Önce yerel aylık önbellek -> Diyanet İşleri Başkanlığı uyumlu aylık takvim senkronizasyonu (`method=13`) -> internet bağlantısı veya API erişimi olmadığında **MIT lisanslı ve 0 bağımlılıklı `batoulapps/adhan-js`** ile `%100` çevrimdışı çalışma.
- **Günlük 6 Vakit ve Canlı Geri Sayım:** İmsak, Güneş, Öğle, İkindi, Akşam, Yatsı vakitleri, Kıble açısı ve saniye bazlı canlı geri sayım.
- **Windows Sistem Tepsisi (System Tray) ve Yerel Bildirimler:** Pencere kapatıldığında sistem tepsisine küçülür, tepsi ipucunda sıradaki vakte kalan süreyi gösterir ve vakit girdiğinde yerel masaüstü bildirimi gönderir.
- **Masaüstü Zemin Widget'ı (`?view=widget`):** Açık pencerelerin önüne geçmeden doğrudan masaüstü duvar kağıdının üzerinde durur (`HWND_BOTTOM`), görev çubuğunda yer kaplamaz, kompakt geri sayım / genişletilmiş 6 vakit arasında geçiş yapar, sürüklenen konumu ve saydamlığı (`%35–%100`) hatırlar, tıklama geçirgen kilit (`Click-Through`) ve **Windows ile otomatik başlatma** (`--autostart`) destekler.
- **81 İl + Küresel Şehirler + Özel Konum:** Türkiye'nin 81 ilinin tamamı, 20 popüler dünya şehri (Mekke, Medine, Kudüs, Berlin, Londra, Amsterdam, Bakü vb.) ve kullanıcı tanımlı özel enlem/boylam desteği.
- **Aylık İmsakiye ve Dini Günler Takvimi:** Ay seçicili 30 günlük imsakiye tablosu ve Hicri takvime göre her yıl otomatik hesaplanan yaklaşan Kandil, Ramazan ve Bayram günleri.
- **Sesli Uyarı, Kalıcı Özel Ezan (`IndexedDB`) ve Ses Seviyesi:** Özel `.mp3`/`.wav`/`.ogg` ezan dosyaları `IndexedDB` üzerinde uygulama kapansa da kalıcı saklanır; `%5–%100` ses seviyesi kaydırıcısı ve 3 telifsiz yerleşik makam/ton profili (`Manevi Makam`, `Huzurlu Akor`, `Kristal Çan`) sunar. Ön hatırlatmalarda vakit girdi yanılgısını önlemek için kısa/hafif uyarı tonu veya sessiz bildirim kullanılır.
- **Vakit Bazlı Akıllı Hatırlatıcılar:** Her vakit için ayrı `15 / 30 / 45 / 60 dk` veya özel dakika (`1–180 dk`) ön hatırlatma, tek tıkla *"Tüm Vakitlere Uygula"*, Güneş doğmadan önce **Sabah Namazını Kaçırmama Uyarısı**, Cuma günleri **Cuma Vakti Hatırlatıcısı** ve günün 3 **Kerahat Vakti** göstergesi.
- **Sıkı Masaüstü Güvenliği:** Electron üzerinde `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, `webSecurity: true` ve harici yönlendirme engeli varsayılan olarak etkindir.

## Kurulum ve Çalıştırma

### Ön Koşullar
- Node.js `>= 20`
- pnpm `>= 10`

### 1. Bağımlılıkları Yükle
```powershell
pnpm install
```

### 2. Masaüstü Uygulamasını Çalıştır (Öncelikli)
```powershell
pnpm dev:desktop
```

### 3. Web Tarayıcısı Üzerinde Çalıştır
```powershell
pnpm dev:web
```
Tarayıcıda `http://localhost:5173` adresini açabilirsiniz.

### 4. Windows Kurulum Paketi (`Setup.exe`) Üret
Normal bir Windows uygulaması gibi Başlat Menüsü, Yüklü Uygulamalar ve Masaüstü kısayolu oluşturan kurulum dosyasını üretmek için:
```powershell
pnpm package:win
```
Üretilen kurulum dosyası `release/Namaz-Vakti-Setup-0.1.0.exe` konumunda oluşturulur. Çift tıklayarak kurduğunuzda terminale ihtiyaç duymadan normal bir Windows programı olarak kullanabilirsiniz.

### 5. Test, Tip Kontrolü ve Üretim Derlemesi
```powershell
pnpm test
pnpm typecheck
pnpm build
```

## Açık Kaynak ve Otomatik Yayın (GitHub Actions)
- **Lisans:** [MIT](LICENSE) — Herkes ücretsiz kullanabilir, inceleyebilir ve katkı sağlayabilir (bkz. [CONTRIBUTING.md](CONTRIBUTING.md) ve [SECURITY.md](SECURITY.md)).
- **Şeffaf Masaüstü Dağıtımı:** Depoya `v*.*.*` etiketi (ör. `v0.1.0`) gönderildiğinde `.github/workflows/release-desktop.yml` Windows `Setup.exe` kurulum paketini ve `SHA256SUMS.txt` dosyasını otomatik derleyip GitHub Releases sayfasına yükler.
- **Ücretsiz Web Yayını:** `.github/workflows/deploy-web.yml` `apps/web/dist` çıktısını GitHub Pages üzerinden otomatik yayınlar.
- **Mobil Mağazalar (App Store / Google Play):** `apps/mobile` altında Capacitor entegrasyonu ile `apps/web/dist` arayüzünün iOS ve Android yerel paketlerine dönüştürülmesi (bkz. `apps/mobile/README.md`).
