# Lenger

Firebase tabanlı Android mesajlaşma uygulaması (Capacitor + düz JS).

## Klasörler
- `src/main.js`: uygulamanın tüm kodu (esbuild ile `www/app.js` dosyasına paketlenir)
- `src/firebase-config.js`: Firebase proje ayarları (**doldurulmalı**)
- `www/`: `index.html`, `style.css` ve derlenmiş `app.js`
- `firestore.rules`: Firestore güvenlik kuralları
- `apk_derle.ps1`: APK'yi derler ve `cikti\Lenger.apk` dosyasına yazar

## Başka bir bilgisayarda çalışmak
1. **İmza anahtarı (en önemlisi):** Eski bilgisayardaki `C:\Users\<ad>\.android\debug.keystore` dosyasını yeni bilgisayarda
   aynı yere (`C:\Users\<yeni ad>\.android\debug.keystore`) kopyala. Farklı anahtarla derlenen APK telefondaki uygulamanın
   üzerine kurulmaz. Bu dosyayı kimseyle paylaşma, herkese açık bir yere yükleme. `apk_derle.ps1` dosya yoksa derlemeyi durdurur.
2. **Proje:** `Lenger_proje.zip` dosyasını istediğin bir klasöre aç.
3. **Araçlar:**
   - Node.js (LTS): https://nodejs.org
   - JDK 21: https://adoptium.net (Temurin 21) ya da Android Studio'nun kendi JDK'sı
   - Android SDK: Android Studio kur ve bir kez aç (SDK `%LOCALAPPDATA%\Android\Sdk` klasörüne iner). Ya da eski bilgisayardaki
     `C:\Users\<ad>\Android` klasörünü (jdk21 + Sdk) olduğu gibi `C:\Users\<yeni ad>\Android` olarak kopyala. Bu en kolay yol.
   - Araçlar başka bir yerdeyse `LENGER_JDK` / `LENGER_SDK` ortam değişkenlerine klasörlerini yaz.
4. **Derle:** `powershell -ExecutionPolicy Bypass -File apk_derle.ps1`. İlk çalıştırmada `npm install` kendiliğinden yapılır.

## Güncelleme yayınlama
1. `android/app/build.gradle` içinde `versionCode` değerini 1 artır ve `versionName` değerini yeni sürüm yap.
   `src/main.js` içindeki `const VERSION` değerini de aynı yap.
2. `powershell -ExecutionPolicy Bypass -File yayinla.ps1`: APK'yi derler, `cikti\parcalar` içine 6,5 MB'lık parçalar yazar
   ve sürüm bilgisini (JSON) ekrana yazar.
3. Parçaları Google Drive'daki sürüm klasörüne yükle. Bu klasör "bağlantıya sahip herkes görüntüleyebilir" olarak paylaşılmıştır:
   https://drive.google.com/drive/folders/16KuCDmxIq03LdZZN_f18BjJbrsT83g1d
   Yüklenen her parçanın kimliğini bağlantısından al (`/file/d/<KİMLİK>/view`).
4. "JARVIS surum" belgesini aç: https://docs.google.com/document/d/1qK_mX04PPYaFVwXq5A6_AHXFAu4WK5O8BC2s2bhJJSY/edit
   En sondaki `"lenger": {...}` kısmını şöyle değiştir (JARVIS'in kısımlarına dokunma):
   `"lenger": {"versionCode": 9, "version": "1.8", "notes": "Yenilikler", "size": <bayt>, "sha256": "<sha256>", "parts": ["<kimlik1>", "<kimlik2>"]}}`
   `size` ve `sha256` değerleri `yayinla.ps1` çıktısında yazar. Telefonlar yeni sürümü bir sonraki açılışta bulur.
5. `firestore.rules` değiştiyse içeriğini Firebase konsolunda **Firestore → Kurallar** sekmesine yapıştırıp **Yayınla**'ya bas:
   https://console.firebase.google.com/project/lenger-63127/firestore/databases/-default-/rules

Claude Code kullanıyorsan proje klasöründe "yayınla" demen yeterli. 3. ve 4. adımlar Google Drive ve Docs bağlantılarıyla yapılır.

## Firebase kurulumu (bir kez, zaten yapıldı)
1. https://console.firebase.google.com adresine git, **Proje ekle** de ve adını "Lenger" yap (Analytics gerekmez).
2. **Authentication** bölümünde **Başlayın**'a bas ve Oturum açma yöntemi olarak **E-posta/Şifre**'yi etkinleştir.
3. **Firestore Database** bölümünde **Veritabanı oluştur**'a bas. Konum olarak `europe-west` / `eur3` seç ve **üretim modu**nu seç.
   Ardından **Kurallar** sekmesine `firestore.rules` dosyasının içeriğini yapıştırıp **Yayınla**'ya bas.
4. **Proje ayarları** (dişli simgesi) → **Genel** → **Uygulamalarınız** bölümünde **Web (</>)** simgesine bas, uygulamayı kaydet
   ve çıkan `firebaseConfig` değerlerini `src/firebase-config.js` dosyasına yaz.
5. Derle: `powershell -ExecutionPolicy Bypass -File apk_derle.ps1`

Ücretsiz (Spark) plan yeterli. Fotoğraflar sıkıştırılıp (~700 KB altına) doğrudan Firestore'a yazılır, bu yüzden Storage gerekmez.

## Veri modeli
- `users/{uid}`: name, nameLower, username, photo, online, lastSeen (e-posta burada TUTULMAZ, herkese açık)
- `usernames/{kullaniciadi}`: uid (kullanıcı adlarının benzersiz olmasını sağlar)
- `chats/{id}`: type (direct|group), members[], admins[], names{}, name, lastMessage, updatedAt, reads{uid: zaman}
  - birebir sohbetlerin kimliği iki uid'nin sıralanıp `_` ile birleştirilmesiyle oluşur: `uidA_uidB`
- `chats/{id}/messages/{id}`: type (text|image|system), text, image (dataURL), senderId, senderName, at

- `chats/{id}.ttl` ve mesajda `exp`: kaybolan mesajlar (saniye / bitiş zamanı ms)
- `blocks/{engelleyen}_{engellenen}`: by, target, at
- `config/turn`: aramalar için aktarma sunucusu (yalnızca konsoldan yazılır)

## Aramalar için TURN sunucusu (isteğe bağlı)
Mobil veride bazı aramalar ancak TURN sunucusuyla bağlanır. Yeni sürüm yayınlamak gerekmez:
Firestore → Veri → Koleksiyon başlat: kimlik `config`, belge kimliği `turn`, alan `apiUrl` (string) = sağlayıcının
iceServers döndüren adresi (API anahtarı dahil). Ya da `urls`, `username`, `credential` alanları.

## Bildirimler
Uygulama arka planda açık kaldığı sürece, yeni mesajlar telefonun yerel bildirimi olarak gösterilir.
Uygulama tamamen kapalıyken de bildirim gelmesi için FCM ve bir Cloud Function gerekir. Bunun için Blaze planı gerekir.
