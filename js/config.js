// Oyunun adı ve sürümü yalnızca burada; arayüz metinleri {name} ile alır.
export const NAME = 'Encore', VERSION = '1.10.6', AUTHOR_URL = 'https://cayadev.com';
export const SONGS = ['isik', 'tren', 'toz', 'goc', 'sifir', 'kiyi'];
export const ROOT = new URL('..', import.meta.url).href; // oyun dosyalarının kökü
export const MODEL_HOSTS = { hf: 'https://huggingface.co/' };
// Nota modeli (25 MB) ve hafif ayırma modeli (2 x 20 MB) site paketine girmesin diye aynı deponun 'model' dalında durur; Pages'ta depo adresi adresten çıkarılır, özel alan adında REPO kullanılır
export const REPO = 'CaYatur/CaYaGame-Encore';
const gh = /^([\w-]+)\.github\.io$/.exec(self.location.hostname || ''), RP = gh ? gh[1] + '/' + (ROOT.split('/')[3] || gh[1] + '.github.io') : REPO;
const RAW = `https://raw.githubusercontent.com/${RP}/model/`; export const NOTE_MODEL_URLS = [RAW + 'note.onnx'], LIGHT_MODEL_URLS = [RAW + 'spleeter-vocals.onnx', RAW + 'spleeter-accompaniment.onnx'];
// Site (game.cayadev.com) sürümünde kalıcı dosya deposu yoktur; dışarıdan yalnızca cayagame.json 'network' alanındaki kökenlere ulaşılır
export const onSite = () => !!(self.CaYaGame && self.CaYaGame.env === 'hub');
