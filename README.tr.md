[English](README.md) · **Türkçe**

# Encore

![Encore](assets/img/cover.webp)

Sahnedeki grubun bir parçasını çaldığın ritim oyunu. Vokal, solo, bas ya da davulu seç: vurduğun sürece parçan duyulur, kaçırınca gerçekten susar ve sonraki doğru vuruşta geri gelir.

Tarayıcıda çalışır, kurulum gerekmez: [GitHub Pages'ta oyna](https://cayatur.github.io/CaYaGame-Encore/) ya da [game.cayadev.com](https://game.cayadev.com). Oyun WebGL 2 gerektirir; Türkçe ve İngilizce dillerinde oynanabilir.

## Şarkılar ve sahneler

Altı tam şarkı bu oyun için bestelendi ve sentezlendi. Her birinin LED duvarı, hareketli ışıkları, seyircisi ve şarkının yapısını izleyen kameraları olan kendi sahnesi var.

| Şarkı | Sanatçı | Tür | Tempo | Sahne |
|---|---|---|---|---|
| Bütün Işıklar | Son Durak | Arena rock | 124 BPM | Arena |
| Gece Treni | Peron 9 | Nu-disko | 112 BPM | Gece treni |
| Toz | Kum Saati | Funk | 104 BPM | Toz |
| Göç Yolu | Yedi Köprü | Anadolu psikedelik | 98 BPM | Kilim |
| Sıfır Yerçekimi | Yörünge | Drum and bass | 174 BPM | Sıfır noktası |
| Kıyı | Defne Sokak | Balad | 58 BPM | Kıyı |

## Nasıl oynanır

Bir parça seç: vokal, solo, bas, davul ya da her bölümde öne çıkan çalgıya geçen En iyisi. Kolay, Orta ve Zor dört şeritli, Uzman beş şeritlidir. Kolay notalar Uzman notalarının seyreltilmiş hâlidir ve akor içermez.

- **Tek notalar ve akorlar:** nota kendi çerçevesine ulaştığında o şeridin tuşuna bas. Akordaki her nota ayrı değerlendirilir.
- **Uzun notalar:** kuyruğu bitene kadar basılı tut.
- **Bırakma notaları:** oklu notalar tuşu bırakarak çalınır.
- **Coşku notaları:** bir cümledeki bütün beyaz notalara vurunca bir Coşku çubuğu dolar (en çok dört). Coşku, her çubuk için sekiz vuruş boyunca puanı ikiye katlar.
- **Dans araları:** altı saniyeden uzun süre nota yoksa nota yolu ekrandan çekilir. Şerit tuşları ve Coşku tuşuyla, aralarında Halay ve Zeybek'in de bulunduğu sekiz danstan birini seç. Nota yolu sonraki notalardan önce geri gelir.

Ayarlardan vuruş aralığı genişletilmedikçe, 55 ms içinde yapılan vuruş Kusursuz, 140 ms içinde yapılan vuruş İyi sayılır. Her on notada çarpan bir artar: solo, davul ve En iyisi'nde en çok 4x, vokal ve basta en çok 6x olur. Kaçırınca çarpan sıfırlanır. Bir notayı kaçırana ya da notalar gelirken yanlış tuşa basana kadar taç sende kalır.

Her şarkıdan sonra sonuç ekranı isabet oranını, vurulan notaları, en uzun seriyi, ortalama zamanlamayı ve şarkının zaman çizelgesini gösterir. Sonucu bir görsel kart olarak kaydedebilirsin. En iyi puanlar her şarkı, parça ve zorluk için yıldızlar ve altın yıldızlarla birlikte kaydedilir. game.cayadev.com'da sonuçlar sitenin sıralamalarına ve başarımlarına da yansır.

- **Konser listesi:** birkaç şarkı seç ve arka arkaya çal; puanlar toplanır.
- **Günün parçası:** herkese aynı şarkı ve aynı parça gelir. Bazı günler notalar daha hızlı gelir.
- **Alıştırma:** bir bölümü ya da birkaç bölümü, perdeyi değiştirmeden %50 ile %100 arasındaki hızlarda döngüye al. Kaçırdığında parçan duyulmaya devam edebilir ve her turun isabet oranı gösterilir.

## Solistler

İki özgün solist, [Tizemi](https://github.com/CaYatur/Tizemi) ve [Kovaru](https://github.com/CaYatur/Kovaru), sözleri hece hece söyler ve vuruşa göre dans eder. Grubun diğer üyeleri kendi çalgılarının notalarına göre hareket eder. İki solistin de beş tarzı var: Sahne, Gece, Gündüz, Neon ve Altın; istersen tarz sahneye uyum sağlar. Oyuncak solistlere de dönebilirsin.

Birlikte çalarken herkes kendi karakterini ve tarzını seçer; aynı ekranda dört, çevrimiçi odada sekiz oyuncuya kadar herkes sahnede adıyla görünür. Şarkıyı vokal ya da En iyisi çalanlar söyler; yoksa herkes birlikte söyler.

## Birlikte oynama

**Aynı ekranda:** bölünmüş klavye ve oyun kollarıyla 2-4 oyuncu. Her oyuncunun farklı bir giriş aygıtı olmalı; herkes kendi parçasını ve zorluğunu seçer. Grup olarak ya da kapışma modunda oynanır.

**Çevrimiçi:** [game.cayadev.com](https://game.cayadev.com) sürümünde, herkesin kendi cihazında oynadığı 8 kişiye kadar odalar. Odalar özel ya da herkese açık olabilir; hızlı katılma seçeneği de vardır. Şarkı aralarında herkes parçasını ve zorluğunu değiştirebilir.

- **Grup:** herkes ortak grup puanına katkıda bulunur. Aynı anda Coşku başlatmak grup bonusu kazandırır.
- **Kapışma:** herkes kendisi için oynar. Farklı parça ve zorluklar arasında puanlar dengelenir.
- **Takımlar:** iki takım yarışır (yalnızca çevrimiçi). Takımın puanı üyelerinin ortalamasıdır, bu yüzden takımların eşit sayıda olması gerekmez.
- **Sis (isteğe bağlı, kapışma ve takımlar):** Coşku başlatınca bir rakip notalarını altı saniye boyunca geç görür. Coşkusu devam eden rakip etkilenmez.

Herkes ortak konser listesine kendi dosyaları da dahil olmak üzere şarkı ekleyebilir. Odada çalınan şarkılar boyunca oyuncuların toplam sıralaması tutulur.

## Kontroller

Parantez içindeki tuş, Uzman zorluktaki beşinci şerittir.

| | Tek oyuncu | Aynı klavyede sol | Aynı klavyede sağ |
|---|---|---|---|
| Şeritler | D F J K (L) | A S D F (G) | J K L ; (') |
| Coşku | Boşluk | Q | P |
| Duraklat | Esc | Esc | Esc |

| Kol | Xbox | PlayStation |
|---|---|---|
| Dört şerit | ← → X B | ← → □ ○ |
| Beş şerit | ← → X Y B | ← → □ △ ○ |
| Coşku | RT | R2 |
| Duraklat | Menu | Options |

Coşku tuşuna basmak çizgideki notaları da çalar. Bu şekilde başlatılan uzun nota tuşu bırakana kadar basılı kalır; sonraki notalar için kendi tuşları gerekir.

- **Klavye, oyun kolu ve dokunmatik ekran:** tek başına çalarken hepsi aynı anda geçerlidir. Dokunmatik ekranda notanın şeridine bas; birden fazla parmakla çalabilirsin.
- **Oyun kolları:** kolu takıp bir tuşuna basman yeter. Tuş göstergeleri Xbox, PlayStation ve Nintendo kollarına göre değişir.
- **Titreşim:** destekleyen her kolda çalışır. Daha güvenilir titreşim için DualSense ya da DualSense Edge, USB veya Bluetooth üzerinden WebHID ile doğrudan da bağlanabilir.
- **Tuş değiştirme:** ana menüden, ayarlardan ve duraklatma ekranından açılan Kontroller ekranında klavye ve kol tuşları değiştirilir. Kol için üç hazır yerleşim vardır.

## Ayarlar ve erişilebilirlik

- **Gecikme:** gecikme ayarı ana menüden açılır ve ilk şarkıdan önce de önerilir; önce bir tıklama sesine, sonra sessiz bir görsel işarete göre dokunmanı ister. Ses gecikmesi (−200 ile 400 ms) ve görüntü gecikmesi (−100 ile 200 ms), duraklatma ekranı da dahil olmak üzere ayrı ayrı ayarlanır. Sonuç ekranında ortalama zamanlama farkın ses gecikmesi olarak uygulanabilir.
- **Vuruş aralığı:** Normal, Geniş ya da Çok geniş. Oyun ayrıca küçük ve tutarlı zamanlama kaymalarını zamanla dengeler.
- **Görünüm:** standart, renk körlüğüne uygun ya da tek renkli şeritler; ayarlanabilir nota boyutu ve nota hızı; sahne parlaklığı, karartma ve nota yolunun opaklığı.
- **Azaltılmış hareket:** kamerayı, ışıkları ve parçacıkları sakinleştirir. Sen değiştirene kadar sistemin azaltılmış hareket tercihine uyar.
- **Diğer:** Yarıda kesilme yok (varsayılan olarak açık), isteğe bağlı zamanlama çizgisi, sözlerin gösterimi, müzik, seyirci ve efektler için ayrı ses düzeyi, grafik kalitesi, dil ve titreşim gücü.

## Kendi şarkın

20 saniye ile 10 dakika arasında bir ses dosyası seç (MP3, M4A, OGG, WAV ya da FLAC). Başlığını, sanatçısını ve sahnesini belirle. Oyun şarkıyı vokal, solo, bas ve davul kanallarına ayırır, vuruşları ve bölümleri bulur, dört zorluk için de nota yazar. Eklenen şarkılar tarayıcıda saklanır.

Üç ayırma yolu da tarayıcıda çalışır. Ses cihazından çıkmaz; tek istisna, şarkıyı çevrimiçi bir odanın listesine kendin eklemen.

| | İndirme | Süre* | Ne yapar |
|---|---|---|---|
| Hızlı | 65 MB, bir kez | 1-2 dk | Vokali küçük bir modelle (Spleeter) ayırır, ekran kartı istemez. |
| Normal | 151 MB, bir kez | 1,3 dk | HTDemucs ile dört kanal, nota düzeyinde vokal modeli. |
| En iyi | 386 MB, bir kez | 1-2 dk | Vokal için ek bir model. Vokal sesi daha temiz. |

*2 dk 47 sn'lik şarkı, dizüstü RTX 5070, indirme süresi hariç. 1.12.0'dan beri ses işleri işlemci çekirdeklerine bölünür: Hızlı mod 3 dk 13 sn'lik şarkıda 84 saniyeden 22 saniyeye indi (dört çekirdekle sınırlıyken 32), çıktı birebir aynı. Normal ve En iyi WebGPU ister. Büyük model cihazda çalışmazsa oyun küçük modele geçer.

İnen modeller önbellekte saklanır ve kendi şarkıların ekranından silinebilir. game.cayadev.com'da da üçü birden çalışır; site inen modelleri tarayıcıda saklar. Windows'ta Chrome dizüstünün zayıf ekran kartını seçebilir: hangi kartın çalışacağı ayırma seçeneklerinin altında yazar, `chrome://flags/#force-high-performance-gpu` ile değişir.

Elinde ayrı kanallar varsa (vocals, drums, bass, other) hepsini birden seç, ayırma adımı atlanır. Dosya adlarında kanal adları bulunmalıdır.

Sözler isteğe bağlıdır: düz metin olarak yapıştır ya da bir LRC veya metin dosyası ekle. Oyun satır ya da sözcük zamanlı LRC'yi destekler ve sözleri hecelere bölerek vokal notalarına dağıtır.

### Odada paylaşma

Listeye eklenen şarkı, kanalları ve notalarıyla birlikte odadaki oyunculara gider. Özel odada oyuncular arasında doğrudan (WebRTC) aktarılır; bu sırada cihazlar birbirinin IP adresini görür. Herkese açık odada ya da doğrudan bağlantı kurulamadığında aktarım odanın kendi kanalından geçer. Alan taraf şarkıyı yalnızca bellekte tutar, listeden çıkınca ya da oda kapanınca silinir. Paylaşan tarafta WebCodecs gerekir (güncel Chrome ve Edge). Her oyuncu listeye kendi şarkılarından en fazla beş tane ekleyebilir.

## Nota düzenleyici

Nota düzenleyici, seçilen parçanın dalga biçimini her zorluk için ayrı ayrı gösterir.

- Nota eklemek için tıkla, uzun nota çizmek için boş bir yerden sürükle, notayı taşımak için sürükle, silmek için sağ tıkla.
- Notaları vuruş ızgarasına oturt ya da serbestçe yerleştir. Coşku cümlelerini ve bırakma notalarını işaretle.
- Geri al ve yinele, kopyala ve yapıştır, şarkıyı dinle ya da notaları bulunduğun yerden çal.
- Düzenleyici, birbirine çok yakın olan ya da aynı ele aynı anda iki nota düşüren notalar için uyarır.
- Notaları JSON olarak dışa aktar ve içe aktar. Nota dosyası şarkının zamanlamasını, sözlerini ve notalarını içerir, ses içermez ve yalnızca aynı uzunluktaki bir şarkıya yüklenebilir.

Kendi şarkılarındaki değişiklikler kaydedilebilir ve otomatik notalar geri yüklenebilir. Oyunla gelen bir şarkıyı düzenlemek onu kalıcı olarak değiştirmez, ancak düzenlenen notaları dışa aktarabilirsin.

## Yerelde çalıştırma

GitHub Pages'ta doğrudan çalışır. Bilgisayarında denemek için depoyu klonla ve Node.js ile aşağıdakileri çalıştır. Kurulacak bağımlılık ya da derleme adımı yoktur.

```
git clone https://github.com/CaYatur/CaYaGame-Encore.git
cd CaYaGame-Encore
node server.mjs
```

Sonra http://127.0.0.1:8160 adresini aç. `npm start` aynı işi yapar, `node server.mjs 9000` başka bir port kullanır.

Yayımlamak için deponun kök dizinini statik dosyalar olarak sun. Büyük modeller gerektiğinde indirilir. `js/config.js` içindeki `REPO`, özel alan adında bu modellerin hangi deponun `model` dalından ineceğini belirler.

## Geliştiriciler için

Encore, yerel ES modülleri kullanan düz JavaScript ile yazılmıştır. Sahne için WebGL 2 üzerinde three.js, ses çalma için Web Audio, ses çözümleme için Web Worker'lar ve modelleri çalıştırmak için ONNX Runtime Web (WebAssembly ya da WebGPU) kullanır. `vendor/cayagame.js`, oyunu game.cayadev.com'a bağlayan ve yerel kullanım için bağımsız bir kip de sunan SDK'dır.

```
npm test
npm run songs
npm run songs -- isik
```

- `npm test`: Node.js'in yerleşik test çalıştırıcısıyla `test/` altındaki testleri çalıştırır. Testler nota üretimini, iki elle çalınabilirliği, puanlamayı, karakterleri, çok oyunculu puanlamayı, girişi, dans aralarını, zaman esnetmeyi, yardımcı işçileri, davul algılamayı, paylaşımı, sözleri içeren düzenleyiciyi ve depo boyutunu kapsar.
- `npm run songs`: demo şarkıları kaynaklarından yeniden üretir (`tools/songs`, ffmpeg gerekir). Yalnızca belirli şarkıları üretmek için bir ya da birkaç şarkı kimliği ver.

## Proje yapısı

```
index.html          Giriş sayfası
server.mjs          Yerel statik sunucu
cayagame.json       game.cayadev.com bildirimi (modlar, sıralamalar, diller)
js/main.js          Başlatma ve ekran yönetimi
js/config.js        Ad, sürüm, şarkı listesi ve model kaynakları
js/core/            Nota üretimi, puanlama, saat, giriş, titreşim, kayıtlı veriler
js/audio/           Kanal çalma, ses efektleri, perdeyi koruyan yavaşlatma
js/game/            Oyun oturumu ve oyun içi gösterge
js/gfx/             Sahneler, nota yolu, grup, solistler ve danslar
js/ui/              Menüler, ayarlar, kontroller, alıştırma ve sonuç kartları
js/own/             Şarkı ekleme: ayırma, çözümleme, notalar ve sözler
js/editor/          Nota düzenleyici
js/online/          Çevrimiçi odalar, şarkı paylaşımı ve site puanları
locales/            Türkçe ve İngilizce arayüz metinleri
songs/              Ayrı kanallar ve nota verileriyle oyunun şarkıları
tools/              Şarkı kaynakları, sentezleyici ve şarkı üretici
assets/             Karakter modelleri, yazı tipleri, kapak ve ekran görüntüleri
models/             Oyunla gelen modeller ve lisansları
vendor/             three.js, ONNX Runtime Web ve CaYaGame SDK
test/               Otomatik testler
```

## Lisans ve emeği geçenler

Kod [MIT](LICENSE). Altı demo şarkı (`songs`, kaynakları `tools/songs`) MIT kapsamı dışındadır; Tizemi ve Kovaru karakterleri (`assets/tizemi`, `assets/kovaru`) gibi [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.tr) ile lisanslıdır. Şarkıları Çağan Turgut (CaYaDev) yazdı; ayrıntılar için [songs/LICENSE.txt](songs/LICENSE.txt). Ses efektleri ve seyirci sesleri oyunun kendisi tarafından üretilir.

Kullanılan modeller ve kitaplıklar (ayrıca bkz. [models/LICENSES.txt](models/LICENSES.txt)):

| | Lisans | Nerede |
|---|---|---|
| [HTDemucs v4](https://huggingface.co/monteslu/htdemucs-web-onnx) | MIT | Oyuncu isteyince iner |
| [Mel-Band RoFormer kara2 student](https://huggingface.co/musetric/mel-band-roformer-duality-kara2-student-onnx) | Apache-2.0 | Oyuncu isteyince iner |
| [Phoneme-informed note-level singing transcription](https://github.com/seyong92/phoneme-informed-note-level-singing-transcription) | MIT | `model` dalı |
| [Spleeter](https://github.com/deezer/spleeter) | MIT | `model` dalı, oyuncu isteyince iner |
| [SwiftF0](https://github.com/lars76/swift-f0) | MIT | `models` |
| [Basic Pitch](https://github.com/spotify/basic-pitch) | Apache-2.0 | `models` |
| [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) | MIT | `vendor/ort` |
| [CaYaNota](https://github.com/CaYatur/CaYaNota) | MIT | `js/own/drums.js` |
| [three.js](https://threejs.org) | MIT | `vendor` |
| [Geist](https://vercel.com/font) | SIL OFL 1.1 | `assets/fonts` |

Kendi şarkılarını yalnızca hakkına sahip olduğun kayıtlarla kullan.
