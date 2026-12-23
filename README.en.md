[Türkçe](README.md) · **English**

# Encore

![Encore](assets/img/cover.webp)

A rhythm game where you play one part of the band on stage. Pick vocals, lead, bass or drums: your part sounds while you hit and really goes silent when you miss.

It runs in the browser with nothing to install.

## What is in it

- Six full songs written for this game, on six different stages.
- Five parts (vocals, lead, bass, drums, Best of) and four difficulties. Expert has five lanes.
- Two original vocalists, [Tizemi](https://github.com/CaYatur/Tizemi) and [Kovaru](https://github.com/CaYatur/Kovaru): they sing every syllable, dance to the beat and have five styles each. You can go back to the toy vocalists.
- When you play together, everyone picks a character and a style; up to four players on one screen, or eight in an online room, appear on stage with their names.
- Setlists, a song of the day, stars.
- Practice with section loops and speeds down to 50%. The pitch stays the same.
- 2 to 4 players on one screen. Online rooms for up to 8 in the game.cayadev.com version: band, versus or two teams, with a free choice of part and difficulty between songs. Everyone adds songs to a shared setlist, including their own files.
- Your own songs: choose an audio file and the game splits it and writes the notes. Lyrics as LRC or plain text are optional.
- A chart editor on top of the waveform: add, move, stretch, delete. Chart files contain no audio.
- Keyboard, controller and touch. When you play alone they all work at once: plug the controller in and press a button. Vibration works on any controller that has it, and a DualSense can also be connected directly. Keyboard and controller buttons can be changed on the Controls screen, with three ready layouts for controllers.
- Delay setup in the main menu, before the first song and on the pause screen.
- Separate audio and video latency, colour-blind friendly lanes, reduced motion.

## Running it

It works on GitHub Pages as is. To try it on your computer:

```
node server.mjs
```

Then open http://127.0.0.1:8160.

## Keys

| | Single player | Shared keyboard, left | Shared keyboard, right |
|---|---|---|---|
| Lanes | D F J K (L) | A S D F (G) | J K L ; (') |
| Overdrive | Space | Q | P |

| Controller | Xbox | PlayStation |
|---|---|---|
| Four lanes | ← → X B | ← → □ ○ |
| Five lanes | ← → X Y B | ← → □ △ ○ |
| Overdrive | RT | R2 |
| Pause | Menu | Options |

## Your own songs

There are three ways. All of them run in the browser and the audio stays on your device, unless you add the song to the setlist of an online room yourself.

| | Download | Time* | What it does |
|---|---|---|---|
| Quick | 65 MB, once | 1-2 min | Separates the vocals with a small model (Spleeter) and needs no graphics card. |
| Normal | 151 MB, once | 1.3 min | Four stems with HTDemucs and a note-level singing model. |
| Best | 393 MB, once | 5 min | An extra model for the vocals. Cleaner vocal stem. |

*A 2:47 song on a laptop RTX 5070, without the download time. Normal and Best need WebGPU.

All three also work on game.cayadev.com, which keeps the downloaded models in the browser. On Windows, Chrome may pick a laptop's weaker graphics card: the card in use is shown under the options, and `chrome://flags/#force-high-performance-gpu` changes it.

If you already have separate stems (vocals, drums, bass, other), choose them all at once and the separation step is skipped.

### Sharing in a room

A song on the setlist goes to the players in the room together with its stems and notes. In a private room it travels directly between players (WebRTC), so their devices see each other's IP address. In a public room, or when a direct connection fails, it goes through the room's own channel. The receiving side keeps the song in memory only and deletes it when it leaves the list or the room closes. The sharing side needs WebCodecs (current Chrome and Edge).

## For developers

- `npm test`: tests for the chart generator, scoring, time stretching, lyric alignment and the editor.
- `npm run songs`: renders the demo songs again from their sources (`tools/songs`, needs ffmpeg).
- There is no build step. `REPO` in `js/config.js` decides which repository the vocal model is loaded from on a custom domain.

## Licence

Code is [MIT](LICENSE). The six demo songs (`songs`, sources in `tools/songs`) are not covered by the MIT Licence; like the Tizemi and Kovaru characters (`assets/tizemi`, `assets/kovaru`), they are [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Models and libraries used:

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
