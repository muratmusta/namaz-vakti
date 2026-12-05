# Katkıda Bulunma Rehberi (`CONTRIBUTING.md`)

**Namaz Vakti** açık kaynak projesine katkı sağlamak istediğiniz için teşekkür ederiz.

## Geliştirme Ortamı Kurulumu

### Ön Koşullar
- Node.js `>= 20`
- pnpm `>= 10`

### Kurulum ve Çalıştırma
```powershell
pnpm install
pnpm test
pnpm typecheck
pnpm dev:web      # Tarayıcı geliştirme sunucusu
pnpm dev:desktop  # Electron masaüstü uygulaması
```

## Mimari Kurallar
1. **`packages/core` (`@namaz-vakti/core`):** Platformdan bağımsız saf iş mantığıdır. DOM, Electron veya Node'a özgü API'ler doğrudan kullanılamaz.
2. **`apps/web` (`@namaz-vakti/web`):** React 19 + Tailwind CSS v4 ortak arayüzüdür. Hem Web, hem Electron hem de gelecek mobil katman tarafından paylaşılır.
3. **`apps/desktop` (`@namaz-vakti/desktop`):** Yalnızca işletim sistemi entegrasyonunu (System Tray, Masaüstü Widget, yerel bildirim) yönetir. Electron güvenlik bayrakları (`contextIsolation`, `sandbox`, `nodeIntegration: false`) gevşetilemez.

## Pull Request Kontrol Listesi
- Tüm kullanıcı arayüzü metinleri ve kod içi açıklamalar **Türkçe** olmalıdır.
- Yeni çekirdek işlevleri veya hata düzeltmeleri için `packages/core/tests/` altında **Vitest** birim testi eklenmelidir.
- Gönderim öncesi aşağıdaki tüm kontroller yeşil olmalıdır:
  ```powershell
  pnpm test
  pnpm typecheck
  pnpm build
  ```
