# ULC Player — PHP + SQLite Pro Lisans, Abonelik ve Ödeme Takip Paneli

Mustafa ULUCA · `ulcbilisim.com.tr`

Harici kütüphane (Composer) gerektirmeden, **PHP 8.0+ ve PDO SQLite** destekleyen her hostingde (cPanel, Plesk, Apache, Nginx) doğrudan çalışan tam kapsamlı **Login + Pro Lisans + Abonelik + Aylık/Yıllık Fiyat & İndirim + Ödeme Takip** web sürümüdür.

## Özellikler

- **Güvenli Giriş & İlk Kurulum:** Varsayılan şifre içermez. İlk açılışta tek seferlik yönetici hesabı oluşturulur (`password_hash` + `CSRF` + `HttpOnly` oturum).
- **Müşteri & Üye Yönetimi:** Ekleme, arama, aktif/askıda durumu, şifre güncelleme.
- **Fiyat & Yıllık Ödeme İndirimi:** Aylık ücret, otomatik yıllık indirim yüzdesi (`%` — örn. `%20` tasarruf), net yıllık tutar ve para birimi yönetimi (`plans.php`).
- **Pro Lisans & Abonelik Süresi:** Benzersiz lisans anahtarı (`ULC-PRO-XXXX-XXXX-XXXX`), Aylık/Yıllık dönem, başlangıç/bitiş tarihi, kalan gün göstergesi, tek tıkla `+1 Ay` / `+1 Yıl` uzatma, askıya alma ve iptal.
- **Ücret & Ödeme Takibi:** Her abonelik ve yenileme için **Ödendi / Bekliyor / Ödenmedi / İade Edildi** durumu, brüt tutar, yıllık indirim tutarı, net tutar, ödeme yöntemi (Havale/EFT, Kredi Kartı, Nakit, Diğer), dekont/referans numarası ve tek tıkla **Ödendi İşaretle**.
- **Özet Panel (Dashboard):** Toplam tahsil edilen gelir, bekleyen/ödenmemiş tutar, aktif Pro lisans sayısı, 7 ve 30 gün içinde süresi dolacak abonelikler.
- **Müşteri Ekranı (`account.php`):** Müşteriler giriş yaparak kendi Pro lisans anahtarını, kalan süresini, ödeme geçmişini ve yıllık indirimli yenileme karşılaştırmasını görebilir.
- **Mobil Uygulama Doğrulama API'si (`api/verify_license.php`):** Android ve iOS uygulamaları lisans anahtarını POST JSON ile doğrulayabilir.

## Kurulum (cPanel / Plesk / Apache)

1. `php-portal/` klasörü içindeki tüm dosyaları sunucunuzda istediğiniz dizine yükleyin (örn. `public_html/lisans/`).
2. PHP sürümünün **8.0+** olduğundan ve **`pdo_sqlite`** eklentisinin açık olduğundan emin olun.
3. `data/` klasörüne web sunucusunun yazma izni (`755` veya `775`) verin.
4. Tarayıcıdan `https://ulcbilisim.com.tr/lisans/` adresini açın.
5. **İlk Kurulum** formundan yönetici e-posta ve şifrenizi (en az 8 karakter) belirleyin. Veritabanı (`data/ulc_licenses.sqlite`) otomatik oluşturulur.

## Nginx Kullanıcıları İçin

Nginx `.htaccess` okumadığı için site yapılandırmanıza şu kuralı ekleyin:

```nginx
location ~ ^/lisans/(data|includes)/ { deny all; return 403; }
location ~* \.sqlite(-wal|-shm)?$ { deny all; return 403; }
location = /lisans/config.php { deny all; return 403; }
```

## API Örneği (`POST /api/verify_license.php`)

```json
{
  "license_key": "ULC-PRO-XXXX-XXXX-XXXX",
  "email": "musteri@ornek.com"
}
```
