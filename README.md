**English** · [Türkçe](README.tr.md)

# Encore

![Encore](assets/img/cover.webp)

A rhythm game where you play one part of the band on stage. Pick vocals, lead, bass or drums: your part sounds while you hit, goes silent when you miss and comes back on the next good hit.

It runs in the browser with nothing to install: [play on GitHub Pages](https://cayatur.github.io/CaYaGame-Encore/) or on [game.cayadev.com](https://game.cayadev.com). The game needs WebGL 2 and is available in Turkish and English.

## Songs and stages

The six full songs were written and synthesised for this game. Each has its own stage, with an LED wall, moving lights, a crowd and cameras that follow the structure of the song.

| Song | Artist | Genre | Tempo | Stage |
|---|---|---|---|---|
| Every Light | Son Durak | Arena rock | 124 BPM | Arena |
| Night Train | Peron 9 | Nu-disco | 112 BPM | Night train |
| Dust | Kum Saati | Funk | 104 BPM | Dust |
| The Long Road | Yedi Köprü | Anatolian psych | 98 BPM | Kilim |
| Zero Gravity | Yörünge | Drum and bass | 174 BPM | Point zero |
| Shoreline | Defne Sokak | Ballad | 58 BPM | Shore |

## How to play

Choose a part: vocals, lead, bass, drums, or Best of, which moves to whichever instrument leads each section. Easy, Medium and Hard use four lanes; Expert uses five. Easy charts are thinned-out versions of the Expert charts and contain no chords.

- **Single notes and chords:** press the lane key when the note reaches its outline. Each note of a chord is judged separately.
- **Long notes:** hold until the tail ends.
- **Lift notes:** the arrow notes are played by releasing the key.
- **Overdrive notes:** hit every white note in a phrase to fill one Overdrive bar (up to four). Starting Overdrive doubles your score for eight beats per bar.
- **Dance breaks:** when there are no notes for more than six seconds, the track leaves the screen. Pick one of eight dances with the lane and Overdrive keys, including Halay and Zeybek. The track returns before the next notes.

A hit within 55 ms is Perfect, and within 140 ms is Good, unless the hit window is widened in the settings. Every ten notes raises the multiplier by one, up to 4x on lead, drums and Best of, and up to 6x on vocals and bass. A miss resets it. The crown stays with you until you miss a note or press a wrong key while notes are coming in.

After each song, the results screen shows accuracy, hits, best streak, average timing and a timeline of the song. You can save the result as an image card. Best scores are saved for each song, part and difficulty, with stars and gold stars. On game.cayadev.com, results also count towards the site's leaderboards and achievements.

- **Setlists:** pick several songs and play them back to back; the scores add up.
- **Song of the day:** everyone gets the same song and part. Some days the notes come faster.
- **Practice:** loop one section or a range of sections at speeds from 50% to 100%, without changing the pitch. Your part can stay audible when you miss, and the accuracy of each lap is shown.

## Vocalists

Two original vocalists, [Tizemi](https://github.com/CaYatur/Tizemi) and [Kovaru](https://github.com/CaYatur/Kovaru), sing every syllable and dance to the beat. The other band members move to the notes of their own instrument. Both vocalists have five styles: Stage, Midnight, Daylight, Neon and Gold, or you can let the style match the stage. You can also go back to the toy vocalists.

When you play together, everyone picks a character and a style; up to four players on one screen, or eight in an online room, appear on stage with their names. Players on vocals or Best of do the singing; if there are none, everyone sings.

## Multiplayer

**On one screen:** 2 to 4 players, using a split keyboard and controllers. Each player needs a different input and chooses a part and a difficulty. Play as a band or in versus.

**Online:** rooms for up to 8 players in the [game.cayadev.com](https://game.cayadev.com) version, each on their own device. Rooms can be private or public, and there is a quick join option. Between songs, each player can change part and difficulty.

- **Band:** everyone adds to one band score. Going into Overdrive at the same time earns a band bonus.
- **Versus:** everyone plays for themselves. Scores are balanced across different parts and difficulties.
- **Teams:** two teams compete (online only). A team's score is the average of its members, so the teams need not be the same size.
- **Fog (optional, versus and teams):** starting Overdrive makes one rival see their notes late for six seconds. A rival already in Overdrive is immune.

Everyone can add songs to a shared setlist, including their own files. Players keep a combined ranking across the songs of the room.

## Controls

The key in parentheses is the fifth lane on Expert.

| | Single player | Shared keyboard, left | Shared keyboard, right |
|---|---|---|---|
| Lanes | D F J K (L) | A S D F (G) | J K L ; (') |
| Overdrive | Space | Q | P |
| Pause | Esc | Esc | Esc |

| Controller | Xbox | PlayStation |
|---|---|---|
| Four lanes | ← → X B | ← → □ ○ |
| Five lanes | ← → X Y B | ← → □ △ ○ |
| Overdrive | RT | R2 |
| Pause | Menu | Options |

Pressing Overdrive also plays the notes on the line. A long note started this way stays held until you let go; later notes need their own key.

- **Keyboard, controller and touch:** when you play alone they all work at once. On a touch screen, hold the lane of the note; several fingers can play together.
- **Controllers:** plug one in and press a button to start using it. Button prompts match Xbox, PlayStation and Nintendo controllers.
- **Vibration:** works on any controller that supports it. A DualSense or DualSense Edge can also be connected directly through WebHID over USB or Bluetooth, which gives more reliable vibration.
- **Remapping:** keyboard and controller buttons can be changed on the Controls screen, which opens from the main menu, the settings and the pause screen. There are three ready layouts for controllers.

## Settings and accessibility

- **Latency:** open the delay setup from the main menu or set it before the first song; it asks you to tap along to a click, then to a silent visual cue. Audio latency (−200 to 400 ms) and video latency (−100 to 200 ms) are adjusted separately, including on the pause screen. The results screen can apply your average timing error as the audio latency.
- **Hit window:** Normal, Wide or Very wide. The game also compensates gradually for small, consistent timing offsets.
- **Display:** standard, colour-blind safe or single-colour lanes; adjustable note size and note speed; stage brightness, dimming and track opacity.
- **Reduced motion:** calms the camera, lights and particles. Until you change it, it follows the system's reduced-motion preference.
- **Other:** no-fail mode (on by default), an optional timing line, lyrics display, separate volume for music, crowd and effects, graphics quality, language and vibration strength.

## Your own songs

Choose an audio file (MP3, M4A, OGG, WAV or FLAC) between 20 seconds and 10 minutes long. Set its title, artist and stage. The game splits the song into vocals, lead, bass and drums, detects the beats and sections, and writes charts for all four difficulties. Imported songs are kept in the browser.

All three separation modes run in the browser and the audio stays on your device, unless you add the song to the setlist of an online room yourself.

| | Download | Time* | What it does |
|---|---|---|---|
| Quick | 65 MB, once | 1-2 min | Separates the vocals with a small model (Spleeter) and needs no graphics card. |
| Normal | 151 MB, once | 1.3 min | Four stems with HTDemucs and a note-level singing model. |
| Best | 386 MB, once | 1-2 min | An extra model for the vocals. Cleaner vocal stem. |

*A 2:47 song on a laptop RTX 5070, without the download time. Since 1.12.0, audio work is split across processor cores: in Quick mode, a 3:13 song dropped from 84 seconds to 22 (32 when limited to four cores), with exactly the same output. Normal and Best need WebGPU. If the large model cannot run on the device, the game falls back to the small one.

Downloaded models are cached and can be deleted from the own-songs screen. All three modes also work on game.cayadev.com, which keeps the downloaded models in the browser. On Windows, Chrome may pick a laptop's weaker graphics card: the card in use is shown under the options, and `chrome://flags/#force-high-performance-gpu` changes it.

If you already have separate stems (vocals, drums, bass, other), choose them all at once and the separation step is skipped. File names need to contain the stem names.

Lyrics are optional: paste them as plain text or add an LRC or text file. The game supports LRC timed by line or by word and splits the lyrics into syllables across the vocal notes.

### Sharing in a room

A song on the setlist goes to the players in the room together with its stems and notes. In a private room it travels directly between players (WebRTC), so their devices see each other's IP address. In a public room, or when a direct connection fails, it goes through the room's own channel. The receiving side keeps the song in memory only and deletes it when it leaves the list or the room closes. The sharing side needs WebCodecs (current Chrome and Edge). Each player can add up to five of their own songs to the list.

## Chart editor

The chart editor shows the waveform of the selected part, separately for each difficulty.

- Click to add a note, drag from an empty spot to draw a long note, drag a note to move it, and right-click to delete.
- Snap notes to the beat grid or place them freely. Mark Overdrive phrases and lift notes.
- Undo and redo, copy and paste, listen to the song, or play the chart from the current position.
- The editor warns about notes that are too close together or put two notes on one hand at once.
- Export and import charts as JSON. A chart file contains the song's timing, lyrics and notes, but no audio, and can only be loaded onto a song of the same length.

Changes to your own songs can be saved, and the automatic notes can be restored. Editing a built-in song does not change it permanently, but you can export the edited chart.

## Running it locally

It works on GitHub Pages as is. To try it on your computer, clone the repository and run the following with Node.js. There are no dependencies to install and no build step.

```
git clone https://github.com/CaYatur/CaYaGame-Encore.git
cd CaYaGame-Encore
node server.mjs
```

Then open http://127.0.0.1:8160. `npm start` does the same, and `node server.mjs 9000` uses another port.

For deployment, serve the repository root as static files. The larger models are downloaded when needed. `REPO` in `js/config.js` decides which repository's `model` branch those models are loaded from on a custom domain.

## For developers

Encore is written in plain JavaScript as native ES modules. It uses three.js with WebGL 2 for the stage, Web Audio for playback, Web Workers for audio analysis, and ONNX Runtime Web (WebAssembly or WebGPU) to run the models. `vendor/cayagame.js` is the SDK that connects the game to game.cayadev.com and also provides a standalone mode for local use.

```
npm test
npm run songs
npm run songs -- isik
```

- `npm test`: runs the built-in Node.js test runner on `test/`. The tests cover chart generation, two-hand playability, scoring, characters, multiplayer scoring, input, dance breaks, time stretching, workers, drum detection, sharing, the editor (including lyrics) and repository size.
- `npm run songs`: renders the demo songs again from their sources (`tools/songs`, ffmpeg needed). Give one or more song ids to render only those songs.

## Project structure

```
index.html          Entry page
server.mjs          Local static server
cayagame.json       Manifest for game.cayadev.com (modes, leaderboards, languages)
js/main.js          Startup and screen management
js/config.js        Name, version, song list and model sources
js/core/            Chart generation, scoring, clock, input, vibration, saved data
js/audio/           Stem playback, sound effects, pitch-preserving slowing
js/game/            Play session and in-game display
js/gfx/             Stages, note track, band, vocalists and dances
js/ui/              Menus, settings, controls, practice and result cards
js/own/             Importing songs: separation, analysis, notes and lyrics
js/editor/          Chart editor
js/online/          Online rooms, song sharing and site scores
locales/            Turkish and English interface text
songs/              Built-in songs as separate stems and chart data
tools/              Song sources, synthesiser and song builder
assets/             Character models, fonts, cover and screenshots
models/             Bundled models and their licences
vendor/             Bundled three.js, ONNX Runtime Web and CaYaGame SDK
test/               Automated tests
```

## Licence and credits

Code is [MIT](LICENSE). The six demo songs (`songs`, sources in `tools/songs`) are not covered by the MIT Licence; like the Tizemi and Kovaru characters (`assets/tizemi`, `assets/kovaru`), they are [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The songs were written by Çağan Turgut (CaYaDev); see [songs/LICENSE.txt](songs/LICENSE.txt). Sound effects and crowd sounds are generated by the game itself.

Models and libraries used (see also [models/LICENSES.txt](models/LICENSES.txt)):

| | Licence | Where |
|---|---|---|
| [HTDemucs v4](https://huggingface.co/monteslu/htdemucs-web-onnx) | MIT | Downloaded when the player asks |
| [Mel-Band RoFormer kara2 student](https://huggingface.co/musetric/mel-band-roformer-duality-kara2-student-onnx) | Apache-2.0 | Downloaded when the player asks |
| [Phoneme-informed note-level singing transcription](https://github.com/seyong92/phoneme-informed-note-level-singing-transcription) | MIT | `model` branch |
| [Spleeter](https://github.com/deezer/spleeter) | MIT | `model` branch, downloaded when the player asks |
| [SwiftF0](https://github.com/lars76/swift-f0) | MIT | `models` |
| [Basic Pitch](https://github.com/spotify/basic-pitch) | Apache-2.0 | `models` |
| [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) | MIT | `vendor/ort` |
| [CaYaNota](https://github.com/CaYatur/CaYaNota) | MIT | `js/own/drums.js` |
| [three.js](https://threejs.org) | MIT | `vendor` |
| [Geist](https://vercel.com/font) | SIL OFL 1.1 | `assets/fonts` |

Only use recordings you have the rights to.
