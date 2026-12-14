# Satın alma onay sunucusu: kurulum (bir kez, yaklaşık 15 dakika)

**Neden gerekli?** Google Play, bir satın alma 3 gün içinde "onaylanmazsa" (acknowledge) parayı müşteriye iade eder ve Pro'yu geri alır. Bu onay işlemi uygulamanın içinden yapılamıyor, bir sunucunun yapması gerekiyor. Bunun için Google'ın ücretsiz Apps Script hizmetini kullanıyoruz: kart ya da ödeme gerekmiyor.

Hepsi telefondan yapılabilir. Chrome'da sağ üstteki ⋮ menüsünden **"Masaüstü sitesi"** seçeneğini açın.
Her adımda **ravenmoorlabs@gmail.com** hesabıyla giriş yapmış olun.

## 1. Google Cloud projesi
1. https://console.cloud.google.com/projectcreate adresini açın. Proje adı: `loopkeeper-billing` → **Oluştur**.
2. Proje ana sayfasında **Proje numarasını** (yalnızca rakamlardan oluşur) bir yere not edin.
3. https://console.cloud.google.com/apis/library/androidpublisher.googleapis.com adresini açın. Üstte `loopkeeper-billing` seçili olsun → **Etkinleştir**.
4. https://console.cloud.google.com/auth/branding adresini açın → **Başlayın**:
   - Uygulama adı: `Loopkeeper Billing`, destek e-postası: ravenmoorlabs@gmail.com
   - Kitle: **Harici (External)**
   - İletişim e-postası: ravenmoorlabs@gmail.com → Oluştur
5. **Kitle (Audience)** sayfasında **Uygulamayı yayınla (Publish app)** → Onayla.
   Bu adım önemli: uygulama "Test" durumunda kalırsa izin 7 günde sona erer ve onay sunucusu çalışmayı bırakır.

## 2. Apps Script
1. https://script.google.com/home/projects/create adresini açın. Proje adını `Loopkeeper Play Ack` yapın.
2. Soldaki ⚙ **Proje Ayarları**:
   - **"appsscript.json manifest dosyasını düzenleyicide göster"** kutusunu işaretleyin.
   - En altta **Google Cloud Platform (GCP) Projesi → Projeyi değiştir** → 1. bölümde not ettiğiniz proje numarasını girin → **Projeyi ayarla**.
3. Soldaki **< > Düzenleyici** bölümüne geçin:
   - `Code.gs` dosyasının içini tamamen silin ve bu klasördeki **Code.gs** dosyasının içeriğini yapıştırın.
   - `appsscript.json` dosyasının içini silin ve bu klasördeki **appsscript.json** dosyasının içeriğini yapıştırın.
   - 💾 Kaydet.
4. Üstteki işlev listesinden **testAccess** seçin → **Çalıştır** → **İzinleri incele** → hesabınızı seçin.
   "Google bu uygulamayı doğrulamadı" uyarısı çıkarsa **Gelişmiş → Loopkeeper Play Ack (güvenli değil) sayfasına git → İzin ver** deyin. Bu uygulamayı siz yazdınız, uyarı normal.
   - Günlükte **HTTP 400** veya **404** görmeniz → ✅ erişim tamam.
   - **401** veya **403** görmeniz → API etkin değil ya da hesap Play Console sahibi değil.
5. Sağ üstte **Dağıt → Yeni dağıtım**:
   - Tür: ⚙ **Web uygulaması**
   - Şu kullanıcı olarak yürüt: **Ben**
   - Erişimi olanlar: **Herkes**
   - **Dağıt**
6. Size verilen **Web uygulaması URL'sini** (`https://script.google.com/macros/s/…/exec`) kopyalayıp Claude'a gönderin. Uygulamaya Claude ekleyecek.

## Güvenlik
- Sunucu yalnızca Google Play'de **gerçekten var olan** ve `com.ravenmoorlabs.loopkeeper` paketine ait satın almaları onaylar. Sahte istekleri reddeder.
- Hiçbir şifre ya da anahtar saklanmaz; kimlik, Google hesabınızın kendi izniyle sağlanır.
- Kodu değiştirdiğinizde **Dağıt → Dağıtımları yönet → ✏ → Sürüm: Yeni sürüm** adımıyla güncelleyin. Böylece URL aynı kalır.

## Kapalı testte kontrol
Bir test kullanıcısı Pro satın alır. Play Console'da **Siparişler** bölümünde sipariş görünür. 3 gün sonra satın alma hâlâ geçerliyse (iade edilmediyse) onay çalışıyor demektir.
