// Oyunun adı ve sürümü yalnızca burada; arayüz metinleri {name} ile alır.
export const NAME = 'Encore', VERSION = '1.3.0', AUTHOR_URL = 'https://cayadev.com';
export const SONGS = ['isik', 'tren', 'toz', 'goc', 'sifir', 'kiyi'];
export const ROOT = new URL('..', import.meta.url).href; // oyun dosyalarının kökü
export const MODEL_HOSTS = { hf: 'https://huggingface.co/' };
// Nota modeli (25 MB) site paketine girmesin diye aynı deponun 'model' dalında durur; Pages'ta depo adresi adresten çıkarılır, özel alan adında REPO kullanılır
export const REPO = 'CaYatur/CaYaGame-Encore';
const gh = /^([\w-]+)\.github\.io$/.exec(self.location.hostname || ''), RP = gh ? gh[1] + '/' + (ROOT.split('/')[3] || gh[1] + '.github.io') : REPO;
export const NOTE_MODEL_URLS = [`https://raw.githubusercontent.com/${RP}/model/note.onnx`];
// Site (game.cayadev.com) sürümünde dış indirme ve kalıcı dosya deposu yoktur
export const onSite = () => !!(self.CaYaGame && self.CaYaGame.env === 'hub');
