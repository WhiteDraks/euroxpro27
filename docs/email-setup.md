# support@euroxpro27.com e-posta kurulumu

Durum (2 Aralık 2026): **euroxpro27.com alan adı henüz kayıtlı değil.** `.com`
kayıt kurumunun RDAP kaydı 404 dönüyor ve DNS cevabı NXDOMAIN. Sitede ve
uygulamada geçen `contact@euroxpro27.com` ve `support@euroxpro27.com`
adreslerine şu an gönderilen her e-posta geri döner. Bu yüzden ilk adım alan
adını almak.

Önerilen düzen (yıllık maliyet sadece alan adı, yaklaşık 10-11 $):

| İş | Araç | Ücret |
| --- | --- | --- |
| Alan adı | Cloudflare Registrar (maliyet fiyatına satar, DNS de orada kalır) | ~10-11 $/yıl |
| Gelen posta: support@, contact@ | Cloudflare Email Routing, var olan bir Gmail kutusuna yönlendirir | Ücretsiz |
| Uygulamanın gönderdiği postalar (kayıt, onay, şifre sıfırlama) | Resend, `noreply@euroxpro27.com` adresinden, yanıtlar support@'a | Ücretsiz (günde 100, ayda 3.000) |
| Gmail'den support@ olarak yanıt yazmak | Gmail "Farklı gönder" + Resend SMTP | Ücretsiz |

Ayrı bir posta kutusu (ayrı şifre, birden çok kişinin girdiği kutu)
istenirse: Zoho Mail Forever Free (5 kullanıcıya kadar, sadece web ve Zoho
uygulaması) ya da Google Workspace (kullanıcı başına aylık ~7 $). İkisinde de
Cloudflare Email Routing'in MX kayıtları yerine onların MX kayıtları girilir;
Resend kısmı aynen kalır.

## 1. Alan adını al

1. dash.cloudflare.com'a gir (sitenin yedek aynası `euroxpro27.pages.dev`
   hangi hesaptaysa o hesap).
2. **Domain Registration → Register Domains**, `euroxpro27.com` ara ve satın
   al. Ödeme ve sözleşme onayını sen yaparsın.
3. Otomatik yenilemeyi açık bırak. WHOIS gizliliği Cloudflare'de varsayılan
   olarak açıktır.

Site ve uygulamayı bu alan adına bağlamak için: `docs/custom-domain.md`.

## 2. Gelen posta: Cloudflare Email Routing

1. Cloudflare'de `euroxpro27.com` → **Email → Email Routing → Get started**.
2. **Destination address**: postaların gideceği Gmail adresini ekle,
   o adrese gelen doğrulama e-postasındaki bağlantıya tıkla.
3. **Routing rules → Custom address**:
   - `support@euroxpro27.com` → o Gmail
   - `contact@euroxpro27.com` → o Gmail (sitede bu adres de geçiyor)
4. Cloudflare "Add records" der; şu kayıtları kendisi ekler:
   - `MX euroxpro27.com → route1/route2/route3.mx.cloudflare.net`
   - `TXT euroxpro27.com → v=spf1 include:_spf.mx.cloudflare.net ~all`
5. Başka bir adresten support@'a deneme e-postası at, Gmail'e düştüğünü gör.

## 3. Giden posta: Resend

1. resend.com'da hesap aç → **Domains → Add domain** → `euroxpro27.com`,
   bölge **Ireland (eu-west-1)**.
2. Resend'in verdiği kayıtları Cloudflare DNS'e ekle (Resend "Sign in to
   Cloudflare" ile otomatik de ekleyebilir). Hepsi `send` alt alanında ve
   `resend._domainkey` adında olduğu için Email Routing kayıtlarıyla
   çakışmaz:
   - `MX send → feedback-smtp.eu-west-1.amazonses.com` (öncelik 10)
   - `TXT send → v=spf1 include:amazonses.com ~all`
   - `TXT resend._domainkey → p=...` (DKIM, değeri Resend verir)
   Cloudflare'de bu kayıtların proxy (turuncu bulut) ayarı kapalı olmalı.
3. Resend'de alan adı **Verified** olunca **API Keys → Create**, izin
   "Sending access", alan adı `euroxpro27.com`.

## 4. DMARC

Cloudflare DNS'e bir kayıt daha:

```
TXT _dmarc  v=DMARC1; p=none; rua=mailto:support@euroxpro27.com
```

İki-dört hafta raporlarda sorun görünmezse `p=quarantine` yap.

## 5. Uygulamayı yeni adrese geçir (Vercel)

Vercel → delege uygulamasının projesi (`app-mobile`) → **Settings → Environment Variables**
(Production):

| Değişken | Değer |
| --- | --- |
| `RESEND_API_KEY` | 3. adımdaki anahtar |
| `MAIL_FROM` | `EUROXPRO'27 <noreply@euroxpro27.com>` |
| `MAIL_REPLY_TO` | `support@euroxpro27.com` |

Şu an SMTP (`SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`) ayarlıysa onları silmek
şart değil: `RESEND_API_KEY` varken uygulama Resend'i kullanır. Resend'e
geçişten bir hafta sonra SMTP değişkenlerini ve o hesaptaki uygulama
şifresini kaldır.

Sonra **Deployments → Redeploy**. Kontrol: uygulamada şifre sıfırlama iste;
gelen e-postanın göndereni `noreply@euroxpro27.com` olmalı, "Yanıtla"
support@'a gitmeli. Gmail'de **Orijinali göster**'de SPF, DKIM ve DMARC
`PASS` görünmeli.

## 6. Gmail'den support@ olarak yanıt yazmak (isteğe bağlı)

Gmail → **Ayarlar → Hesaplar ve İçe Aktarma → Farklı gönder → Başka bir
e-posta adresi ekle**:

- Ad: `EUROXPRO'27 Support`, adres: `support@euroxpro27.com`
- SMTP sunucusu: `smtp.resend.com`, bağlantı noktası `465`, SSL
- Kullanıcı adı: `resend`, şifre: Resend API anahtarı (bunun için ayrı bir
  anahtar oluşturmak daha iyi)

Gmail doğrulama kodunu support@'a yollar; Email Routing sayesinde aynı
kutuya düşer.
