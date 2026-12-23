**Türkçe** · [English](README.en.md)

# Encore

![Encore](assets/img/cover.webp)

Sahnedeki grubun bir parçasını çaldığın ritim oyunu. Vokal, solo, bas ya da davulu seç: vurduğun sürece parçan duyulur, kaçırınca gerçekten susar.

Tarayıcıda çalışır, kurulum gerekmez.

## Neler var

- Bu oyun için bestelenmiş altı tam şarkı, altı ayrı sahne.
- Beş parça (vokal, solo, bas, davul, En iyisi) ve dört zorluk. Uzman beş şeritli.
- İki özgün solist, [Tizemi](https://github.com/CaYatur/Tizemi) ve [Kovaru](https://github.com/CaYatur/Kovaru): sözleri hece hece söyler, vuruşa göre dans eder, ikisinin de beş tarzı var. İstersen oyuncak solistlere dönebilirsin.
- Birlikte çalarken herkes kendi karakterini ve tarzını seçer; aynı ekranda dört, çevrimiçi odada sekiz oyuncu sahnede adıyla görünür.
- Konser listesi, günün parçası, yıldızlar.
- Alıştırma: bölüm döngüsü ve %50'ye kadar yavaşlatma. Perde değişmez.
- Aynı ekranda 2-4 oyuncu. game.cayadev.com sürümünde 8 kişiye kadar çevrimiçi oda: grup, kapışma ya da iki takım. Şarkı aralarında herkes parçasını ve zorluğunu değiştirebilir. Herkes ortak konser listesine şarkı ekler, kendi dosyaları da dahil.
- Kendi şarkın: ses dosyasını seç, oyun kanallarına ayırıp notalarını çıkarsın. İstersen LRC ya da düz metin söz ekle.
- Nota düzenleyici: dalga biçimi üstünde ekle, taşı, uzat, sil. Nota dosyası ses içermez.
- Klavye, oyun kolu ve dokunmatik ekran. Tek başına çalarken hepsi aynı anda geçerlidir; kolu takıp bir tuşuna basman yeter. Titreşim her kolda çalışır, DualSense'te ayrıca doğrudan bağlanabilir. Klavye ve kol tuşları Kontroller ekranından değişir, kol için üç hazır yerleşim vardır.
- Gecikme ayarı ana menüde, ilk şarkıdan önce ve duraklatma ekranında.
- Ses ve görüntü için ayrı gecikme ayarı, renk körlüğüne uygun şeritler, azaltılmış hareket.

## Çalıştırma

GitHub Pages'ta doğrudan çalışır. Bilgisayarında denemek için:

```
node server.mjs
```

Sonra http://127.0.0.1:8160 adresini aç.

## Tuşlar

| | Tek oyuncu | Aynı klavyede sol | Aynı klavyede sağ |
|---|---|---|---|
| Şeritler | D F J K (L) | A S D F (G) | J K L ; (') |
| Coşku | Boşluk | Q | P |

| Kol | Xbox | PlayStation |
|---|---|---|
| Dört şerit | ← → X B | ← → □ ○ |
| Beş şerit | ← → X Y B | ← → □ △ ○ |
| Coşku | RT | R2 |
| Duraklat | Menu | Options |

## Kendi şarkın

Üç yol var. Hepsi tarayıcıda çalışır. Ses cihazından çıkmaz; tek istisna, şarkıyı çevrimiçi bir odanın listesine kendin eklemen.

| | İndirme | Süre* | Ne yapar |
|---|---|---|---|
| Hızlı | 65 MB, bir kez | 1-2 dk | Vokali küçük bir modelle (Spleeter) ayırır, ekran kartı istemez. |
| Normal | 151 MB, bir kez | 1,3 dk | HTDemucs ile dört kanal, nota düzeyinde vokal modeli. |
| En iyi | 387 MB, bir kez | 1-2 dk | Vokal için ek bir model. Vokal sesi daha temiz. |

*2 dk 47 sn'lik şarkı, dizüstü RTX 5070, indirme süresi hariç. 1.12.0'dan beri ses işleri işlemci çekirdeklerine bölünür: Hızlı mod 3 dk 13 sn'lik şarkıda 84 saniyeden 22 saniyeye indi (dört çekirdekle sınırlıyken 32), çıktı birebir aynı. Normal ve En iyi WebGPU ister.

game.cayadev.com'da da üçü birden çalışır; site inen modelleri tarayıcıda saklar. Windows'ta Chrome dizüstünün zayıf ekran kartını seçebilir: hangi kartın çalışacağı ayırma seçeneklerinin altında yazar, `chrome://flags/#force-high-performance-gpu` ile değişir.

Elinde ayrı kanallar varsa (vocals, drums, bass, other) hepsini birden seç, ayırma adımı atlanır.

### Odada paylaşma

Listeye eklenen şarkı, kanalları ve notalarıyla birlikte odadaki oyunculara gider. Özel odada oyuncular arasında doğrudan (WebRTC) aktarılır; bu sırada cihazlar birbirinin IP adresini görür. Herkese açık odada ya da doğrudan bağlantı kurulamadığında aktarım odanın kendi kanalından geçer. Alan taraf şarkıyı yalnızca bellekte tutar, listeden çıkınca ya da oda kapanınca silinir. Paylaşan tarafta WebCodecs gerekir (güncel Chrome ve Edge).

## Geliştiriciler için

- `npm test`: nota üreteci, puanlama, yavaşlatma, söz oturtma ve düzenleyici testleri.
- `npm run songs`: demo şarkıları kaynaklarından yeniden üretir (`tools/songs`, ffmpeg gerekir).
- Derleme adımı yok. `js/config.js` içindeki `REPO`, özel alan adında vokal modelinin hangi depodan ineceğini belirler.

## Lisans

Kod [MIT](LICENSE). Altı demo şarkı (`songs`, kaynakları `tools/songs`) MIT kapsamı dışındadır; Tizemi ve Kovaru karakterleri (`assets/tizemi`, `assets/kovaru`) gibi [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.tr) ile lisanslıdır. Kullanılan modeller ve kitaplıklar:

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
