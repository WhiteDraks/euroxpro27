# Güvenlik sertleştirmesi ve inceleme — 2 Aralık 2026

Kapsam: web sitesi (Next.js, `euroxpro27.vercel.app`) ve delege uygulaması (`app-mobile`).
Önceki çalışmalar (PR #11/#12, #44, #52, #55–#58, #61/#62) yeniden kontrol edildi; zaten olan korumalar tekrar yazılmadı, sadece eksikler kapatıldı.

## Madde madde durum

| İstek | Durum | Nerede / ne yapıldı |
|---|---|---|
| Sağlam kimlik doğrulama | ✅ vardı + güçlendirildi | App: scrypt şifre, 30 gün rastgele oturum, cihaz bazlı yavaşlatma, yeni cihazdan organizatör girişine bildirim. **Yeni:** kullanıcı kendi şifresini değiştirebiliyor; organizatörün verdiği şifre artık geçici (48 saat) ve girişte değiştirilmesi isteniyor. Site: editör oturumu 7 günden **2 güne** indi. |
| API anahtarlarını gizle | ✅ | Tüm anahtarlar Vercel ortam değişkenlerinde; tarayıcıya giden kodda anahtar yok. Turnstile'ın yalnızca herkese açık "site key"i istemciye gidiyor (öyle olması gerekiyor). |
| Veritabanını güvenli hale getir | ✅ vardı | Upstash Redis yalnızca sunucudan, token ile erişiliyor; tarayıcıdan doğrudan erişim yok. Organizatör-only uç noktalar `needAdmin` ile korunuyor. |
| HTTPS zorunlu | ✅ | Vercel HTTP'yi HTTPS'e yönlendiriyor; HSTS 2 yıl. **Yeni:** app HSTS'ine `includeSubDomains` eklendi. CSP'de `upgrade-insecure-requests`. |
| Şifreleri hashle | ✅ vardı | App: scrypt + kullanıcıya özel salt, sabit süreli karşılaştırma. Site: tek ortak şifre, saklanmıyor; HMAC ile sabit süreli karşılaştırma. |
| Formları sunucuda doğrula | ✅ vardı | App: her alan sunucuda kırpılıyor/uzunluk/format kontrolü (`clean`, `readJson` boyut sınırı). Site: `validateContent`, görsel tipi sihirli baytlarla. |
| XSS koruması | ✅ vardı | App DOM'u `textContent` ile kuruyor (tek `innerHTML` sabit ikonlar için); sıkı CSP (`script-src 'self'`). Site: React kaçışlıyor, link doğrulaması (`javascript:` yok), CSP. |
| Şüpheli hareketleri kaydet/izle | 🆕 | **App:** yeni güvenlik kaydı (`dsec`, son 500 olay): hatalı şifre, yavaşlatma, başka siteden istek, aşırı istek, yetkisiz yönetim isteği, bot kaydı, şifre sıfırlama/değiştirme, organizatörün rol/durum değişiklikleri. Organizatörler **Sistem durumu → Güvenlik kayıtları**'nda görüyor. 15 dakikada 60+ hatalı giriş olursa organizatörlere bildirim + e-posta gidiyor. **Site:** aynı olaylar Vercel loglarına JSON olarak yazılıyor (`security` diye aranabilir). IP adreslerinin son bölümü gizleniyor (KVKK). |
| Yönetim yollarına erişimi kısıtla | ✅ vardı + log | App `/api/admin/*` organizatör rolü istiyor; deneme artık kayda geçiyor. Site `/api/admin/*` imzalı çerez istiyor, `/admin` noindex. |
| Parametreli sorgular | ✅ (SQL yok) | Veritabanı Redis; komutlar dizi olarak gönderiliyor (birleştirilmiş metin yok), enjeksiyon yüzeyi yok. |
| Ortam değişkenlerini kontrol et | 🆕 | App: **Sistem durumu → Güvenlik ayarları** hangi güvenlik ayarının açık/eksik olduğunu gösteriyor (değer göstermez). Site: `ADMIN_PASSWORD` 16 karakterden kısaysa editörde uyarı. |
| İstek sınırı | ✅ vardı + güçlendirildi | App: IP ve hesap başına sınırlar (Redis), Vercel Firewall kuralı. **Yeni:** şifre sıfırlama (IP başına 30/saat, adres başına 3 e-posta/saat), şifre değiştirme (10/15 dk). Site: editör girişi IP başına 5 deneme/15 dk; **yeni:** Upstash bağlanırsa sayaç tüm sunucularda ortak ve tüm adresler için toplam 100 hata sınırı. |
| CORS kısıtla | ✅ | Hiçbir uç nokta `Access-Control-Allow-Origin` göndermiyor; başka siteler cevapları okuyamıyor (canlı test edildi). |
| Güvenlik başlıkları | ✅ vardı | HSTS, CSP, X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy, COOP; `X-Powered-By` kapalı. |
| Oturum çerezleri | ✅ | `HttpOnly; Secure; SameSite` (site Strict, app Lax). Çerezde sadece rastgele token (app) / imzalı süre (site). vercel.app "public suffix" listesinde olduğu için komşu alt alan adları çerez yazamaz. |
| CSRF | ✅ vardı | App: `Sec-Fetch-Site` + `Origin` kontrolü (canlı test: 403). Site: SameSite=Strict + Origin kontrolü. |
| Süreli şifre sıfırlama linki | 🆕 | **"Şifremi unuttum"**: 30 dakika geçerli, tek kullanımlık, şifre değişince geçersizleşen link. Kod `#` sonrasında (sunucu loglarına düşmez), veritabanında sadece hash'i tutuluyor. Cevap hesap olsa da olmasa da aynı (kimin kayıtlı olduğu öğrenilemez). Organizatörün verdiği geçici şifre 48 saat geçerli. |
| Yayında debug kapalı | ✅ | Next `poweredByHeader:false`, prod'da `unsafe-eval` yok, kaynak haritası (source map) yayınlanmıyor; app hataları kullanıcıya sadece `server_error` olarak dönüyor, test kancası (`?now=`) Vercel'de kapalı. |
| Açığı olan bağımlılıklar | 🆕 | `npm audit`: 1 kritik (cross-spawn, sadece geliştirme aracı) güncellendi → **0 açık**. App'in hiç npm bağımlılığı yok. **Yeni:** Dependabot haftalık kontrol. |
| Kullanılmayan paketler | 🆕 | `@tailwindcss/turbopack` kaldırıldı; create-next-app'ten kalan 5 kullanılmayan SVG silindi. |
| Açıkta kalan dosyalar | ✅ | `.env`, `.git`, `package.json`, kaynak kodu, `.claude` vb. yayında değil (canlı tarama aşağıda). |
| Git geçmişinde sızıntı | ✅ temiz | 95 commit'lik tüm geçmiş tarandı: API anahtarı, token, özel anahtar, `.env` yok. Sadece silinmiş bot test hesaplarının şifreleri var (hesaplar silindi, risk yok). **Not: depo herkese açık (public)**; kod ve geçmiş herkes tarafından okunabilir, bu yüzden hiçbir zaman anahtar commit'lenmemeli. **Yeni:** her PR'da ve haftalık gitleaks taraması. |
| Sızan anahtarları iptal et | ✅ gerek yok | Sızan anahtar bulunmadı; iptal/rotasyon gerekmiyor. |

## Canlı / yerel test sonuçları

Yerel (bu PR'ın kodu, `node` ile uygulama API'si ve `next start` ile site):

- App akış testi **26/26 geçti**: CSRF reddi, delege/anonim yönetim reddi, 6. hatalı şifrede yavaşlatma, şifre değiştirme (yanlış mevcut şifre, zayıf şifre, eski oturumların kapanması), şifremi unuttum (bilinmeyen adreste aynı cevap, e-posta linki APP_URL + `#`), sahte link reddi, linkin tek kullanımlık olması, saatte en fazla 3 e-posta, geçici şifre → zorunlu değişiklik, güvenlik kaydında olayların ve maskeli IP'nin görünmesi, delegelerin kaydı görememesi.
- Site: 5 hatalı denemeden sonra 429, başka siteden giriş 403, girişsiz kaydetme 401, CORS ön isteğine izin başlığı yok, tüm güvenlik başlıkları mevcut, çerez `HttpOnly; Secure; SameSite=Strict`, 2 gün; kısa şifre uyarısı görünüyor.
- Mobil görünüm (390 px): giriş, şifremi unuttum, yeni şifre, profil → şifre değiştir, Sistem durumu → güvenlik bölümü kontrol edildi; yatay taşma yok.

Canlı (yayındaki site ve app): `scripts/security-probe.sh`, GitHub Actions "Security checks" iş akışında bu PR'da çalışıyor; sonuçlar PR'ın kontrol sekmesinde. Yeni uç noktalar (şifre sıfırlama vb.) birleştirme sonrası yayına girince aynı betik onları da test ediyor.

## Senin yapman gerekenler (Vercel paneli, app-mobile projesi)

1. **E-posta ayarı** (SMTP_HOST/SMTP_USER/SMTP_PASS veya RESEND_API_KEY + doğrulanmış alan adı): olmadan "Şifremi unuttum" e-postası gidemez; ekran o durumda "organizatöre yaz" diyor.
2. **APP_URL** = `https://app-mobile-murex.vercel.app`: e-posta linkleri her zaman doğru adrese gitsin.
3. **CRON_SECRET** (en az 16 karakter, rastgele) + GitHub'da aynı değerle `APP_CRON_SECRET` secret'ı.
4. **TURNSTILE_SITE_KEY / TURNSTILE_SECRET_KEY** (Cloudflare, ücretsiz): kayıtta görünmez bot kontrolü.
5. İsteğe bağlı: **DEMO_USERS=0** (örnek delegeleri gizler).
6. Site projesi: `ADMIN_PASSWORD` en az 16 karakter olsun. İstersen Upstash'i site projesine de bağla, editör giriş kilidi tüm sunucularda ortak olur.

Ayarların durumu uygulamada **Sistem durumu → Güvenlik ayarları**'nda görünüyor.

## Bilinçli olarak bırakılanlar

- Next.js kendi sayfa verisi için satır içi script istediğinden sitede `script-src 'unsafe-inline'` kalıyor (nonce'a geçiş tüm sayfaları dinamik yapar, hızı düşürür).
- App çerezlerinin adı `__Host-` önekine çevrilmedi: herkesin oturumu kapanırdı, vercel.app zaten public suffix olduğu için kazancı küçük.
- Geçici şifreyle giren kişiye şifre değiştirme ekranı kapatılamaz şekilde açılıyor; sunucu ayrıca 48 saat sonra geçici şifreyi reddediyor.
