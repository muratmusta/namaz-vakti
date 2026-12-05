# Güvenlik Politikası (`SECURITY.md`)

## Güvenlik ve Gizlilik İlkelerimiz
**Namaz Vakti**, tamamen açık kaynaklı, reklamsız ve gizlilik odaklı bir uygulamadır:

- **Sıfır Telemetri:** Hiçbir analitik, izleme kodu, kullanıcı profili veya kişisel veri toplanmaz ve hiçbir sunucuya gönderilmez.
- **Sıkı İçerik Güvenlik Politikası (`CSP`):** Uygulama internette yalnızca `https://api.aladhan.com` adresinden seçilen şehrin sabit koordinatıyla aylık Diyanet takvimi (`method=13`) çekmeye yetkilidir; başka hiçbir harici adrese bağlanamaz.
- **Çevrimdışı Çekirdek:** İnternet bağlantısı olmadan MIT lisanslı ve sıfır dış bağımlılıklı `batoulapps/adhan-js` kütüphanesiyle `%100` yerel çalışır.
- **Electron İzolasyon Zırhı:** Tüm pencerelerde `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true` ve `webSecurity: true` zorunludur. Harici pencere açma ve beklenmeyen yönlendirmeler engellenir.
- **Yönetici İzni Gerektirmez:** Windows kurulum paketi (`perMachine: false`) sistem dosyalarına dokunmadan yalnızca kullanıcının kendi klasörüne kurulur.

## İndirilen Kurulum Dosyasını Doğrulama (SHA-256)
GitHub Releases üzerinden indirdiğiniz `Namaz-Vakti-Setup-*.exe` dosyasının bütünlüğünü Windows PowerShell'de şu komutla doğrulayıp sürüm sayfasındaki `SHA256SUMS.txt` dosyasıyla karşılaştırabilirsiniz:

```powershell
Get-FileHash .\Namaz-Vakti-Setup-0.1.0.exe -Algorithm SHA256
```

## Güvenlik Açığı Bildirimi
Bir güvenlik açığı tespit ederseniz, herkesin görebileceği açık bir Issue açmak yerine GitHub deposunun **Security → Advisories → Report a vulnerability** bölümünden gizli bildirimde bulunun. Bildirimler en kısa sürede incelenip yama yayınlanacaktır.
