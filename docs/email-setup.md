# Destek e-postası: euroxpro27@gmail.com

Karar (2 Aralık 2026): alan adı almak yerine destek ve iletişim adresi olarak
**euroxpro27@gmail.com** kullanılıyor. Sitede, mağaza metninde, sık sorulan
sorularda ve uygulamanın KVKK aydınlatma metninde artık bu adres geçiyor.

(Not: `euroxpro27.com` alan adı 2 Aralık 2026 itibarıyla kimsede kayıtlı
değildi. İleride alınırsa `support@` adresi bu Gmail kutusuna yönlendirilebilir.)

## 1. Gmail hesabını aç

1. accounts.google.com/signup adresinden `euroxpro27` kullanıcı adıyla hesabı
   aç. Bunu hesabın sahibi yapar; şifreyi ve kurtarma telefonunu ekip içinde
   güvenli bir yerde tutun.
2. **2 adımlı doğrulamayı aç** (Google Hesabı → Güvenlik). Uygulama şifresi
   için gerekli.
3. Ad olarak `EUROXPRO'27` yaz; giden e-postalarda bu ad görünür.

## 2. Uygulamanın e-postalarını bu hesaptan gönder (isteğe bağlı)

Delege uygulaması kayıt, onay ve şifre sıfırlama e-postalarını SMTP ile
gönderebilir. Gmail'in `gmail.com` adresleri için SPF ve DKIM'i Google kendisi
yapar; ek DNS kaydı gerekmez. (Resend bu adresle kullanılamaz: Resend kendi
alan adınızı doğrulamayı ister.)

1. Google Hesabı → Güvenlik → **Uygulama şifreleri** → yeni şifre oluştur
   (ad: `EUROXPRO app`). 16 haneli şifreyi bir kez gösterir.
2. Vercel → delege uygulamasının projesi (`app-mobile`) → **Settings →
   Environment Variables** (Production). Şifreyi repoya veya sohbete yazma,
   sadece buraya gir:

| Değişken | Değer |
| --- | --- |
| `SMTP_HOST` | `smtp.gmail.com` |
| `SMTP_USER` | `euroxpro27@gmail.com` |
| `SMTP_PASS` | 1. adımdaki uygulama şifresi |
| `MAIL_FROM` | `EUROXPRO'27 <euroxpro27@gmail.com>` |

   `RESEND_API_KEY` tanımlıysa uygulama önce Resend'i kullanır; Gmail'den
   gitmesi için onu kaldır.
3. Uygulama e-postaları başka bir hesaptan gitmeye devam edecekse sadece
   `MAIL_REPLY_TO` = `euroxpro27@gmail.com` ekle: delegeler "Yanıtla"
   dediğinde cevap bu kutuya gelir.
4. Yeni kayıt bildirimleri `SIGNUP_NOTIFY_EMAIL` adresine gider (varsayılan
   `elifkurnaz@aiesec.org.tr`). Bu kutuya da gelsin istenirse:
   `elifkurnaz@aiesec.org.tr,euroxpro27@gmail.com`.
5. **Deployments → Redeploy.** Kontrol: uygulamada şifre sıfırlama iste,
   gelen e-postanın göndereni `euroxpro27@gmail.com` olsun.

Sınır: kişisel Gmail günde yaklaşık 500 alıcıya gönderir. Uygulama
`MAIL_DAILY_MAX` (varsayılan 450) ile bunun altında kalır. Kongre öncesi
toplu onay gibi yoğun günlerde bu yetmezse alan adı + Resend'e geçilebilir.
