# Hand Sign Cam

Make a hand sign in front of your webcam: open **Infinite Void** behind you, fire **Hollow Purple** at the camera, or vanish. Made for Google Meet, Teams and Zoom.

![Top: three moments of Infinite Void behind a hand. Bottom: three moments of Hollow Purple](docs/demo.jpg)

Hand photos with the effects added. With a face in view, the hair and eyes change too.

| Effect | Sign | What happens |
|---|---|---|
| **Infinite Void** (default) | Index and middle finger crossed, the others folded | Lines of light rush out of your fingers, the picture goes white, and a black hole with a pale rainbow ring opens in deep space. White paint tears across it and brings the room back |
| **Hollow Purple** | One index finger up, other fingers folded, then the same with your other hand | The room goes black and a glowing planet lights up on each finger: red on the right, blue on the left. Touch your fingers together and they swirl into purple. It stays on your right index with lightning and floating rocks, then leaves as a beam that takes over the picture |
| **Crow Clone** | Three fingers up: index, middle and ring | You go black and burst into a flock of crows. They fly off, some right past the camera, and the room is empty. Then they come back and become you |
| **Substitution** | Thumb and little finger out, the others folded | A burst of white smoke, and a log hangs where you were, drops and bounces. Another burst, and you are back |

All signs work at the same time; you do not need to switch. During Infinite Void and Hollow Purple your hair turns white and floats a little, and your eyes glow blue.

> **Unofficial fan project.** Infinite Void and Hollow Purple are a homage to Satoru Gojo's techniques in *Jujutsu Kaisen* by Gege Akutami. Crow Clone and Substitution are a homage to techniques in *Naruto* by Masashi Kishimoto. This project is not affiliated with, or endorsed by, the authors, Shueisha, MAPPA or Pierrot. All code and visuals here were made from scratch, and the sounds are synthesised or CC0 recordings (see [CREDITS.md](CREDITS.md)): no frames, art or audio from the shows. The characters and the techniques' names belong to their owners.

> **Light warning.** Effects contain a bright pulse and fast moving light. Turn on **Reduced flash** if you, or anyone in your call, is sensitive to light.

The video stays on your computer. The hand-tracking library tries to send usage statistics to Google; this app blocks that, and a test checks it.

## Start (Windows)

1. Install [Node.js](https://nodejs.org) (the LTS version) and Chrome or Edge.
2. Download this project (green **Code** button, **Download ZIP**) and unzip it.
3. Double-click `start.cmd`. Your browser opens the app.
4. Click **Start camera** and allow the camera.
5. Make one of the signs above and hold it for a third of a second. Or pick an effect and press **Space**.

On Mac or Linux, run `node server.mjs` and open http://localhost:4173.

| Key | Does |
|---|---|
| Space | Play now |
| Esc | Stop, and show the controls |
| H | Hide or show the controls |

**Voice.** There is no voice by default. Pick an audio file under **Void voice** or **Purple voice**; it stays in your browser. Or put files in `app/voice/` (ignored by git) with a `clips.json` such as `{"hollow-purple": {"file": "mine.mp3", "hit": 10.5}}`. `hit` is the second where the blast happens: the clip then starts when both spheres are lit, and the beam waits for that moment. This project contains no audio from the shows; only add clips you have the right to use.

**Save empty room.** Do this once before Crow Clone and Substitution: press **Save empty room**, step out of view and wait 5 seconds. When you vanish, the picture switches to that photo, the effect plays on top, and your live camera returns at the end. Do it again if you move the camera or the light changes. The photo stays in memory and is gone when you close the page. Without a photo, the app remembers the parts of the room it has seen as you move and guesses the rest, which looks blurry.

**Room video.** Instead of a photo, a video of your room can play while you are gone, for example with someone walking in to look for you. Film it with the same camera in the same place, starting with the room empty. Pick it under **Room video** (it stays in your browser), or save it as `app/room/room.mp4` (ignored by git), which the extension uses too. It plays without sound, from the moment the effect starts. The effects run for about 14 seconds at the normal duration; after that the last frame stays. Turn it off with **Play room video** (**Friend hits you** when the video has a hit, see below): you then vanish at once, in front of your saved photo or the first picture of the video. **Save empty room** turns it off too. To vanish when someone in the video hits you, add `app/room/room.json`, such as `{"hit": 4.46, "x": 0.45, "y": 0.47, "away": 1.5}`: the second and place (0 to 1, from the top left) of the hit, and how long you are gone. You stay in the picture until then.

## Use it in a call

### Way 1: OBS (desktop apps and browsers)

1. Start the app, then open `http://localhost:4173/?clean=1` in its own browser window. This shows only the picture.
2. In [OBS](https://obsproject.com), add a **Window Capture** source and pick that window. Crop the browser bar, or press F11 in the window.
3. In the **Controls** dock, click **Start Virtual Camera** ([OBS guide](https://obsproject.com/kb/virtual-camera-guide)).
4. Pick **OBS Virtual Camera** in your call:

| App | Where |
|---|---|
| Google Meet | Before joining: the camera menu under your preview. In a call: the arrow next to the camera button ([help](https://support.google.com/meet/answer/10409699)) |
| Teams | **Settings and more** > **Settings** > **Devices** > **Camera** ([help](https://support.microsoft.com/en-us/teams/notifications-settings/manage-your-device-settings-in-microsoft-teams)) |
| Zoom | **Settings** > **Video & effects** > **Camera** ([help](https://support.zoom.com/hc/en/article?id=zm_kb&sysparm_article=KB0060612)) |

Keep the clean window open and not minimised. You can add settings to the address, for example `?clean=1&calm=1&hold=12&mirror=0`.

### Way 2: browser extension (Meet, Teams and Zoom in Chrome or Edge)

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and choose the `app` folder.
3. Click the extension icon and turn on **Use in meetings**. It is off until you do.
4. **Sound** plays on your computer. **Let the call hear it** also adds it to your microphone; it is off until you turn it on. Turn off noise cancellation in the meeting, or it may remove the sound.
5. Reload the meeting tab. The effect engine needs about 6 to 9 seconds; until then people see your normal camera.

**Tested on a local test page only, not in a real Meet, Teams or Zoom call.** If a site changes how it opens the camera, use Way 1.

## Common fixes

| Problem | Fix |
|---|---|
| Camera is blocked | Click the icon left of the address, allow the camera, reload |
| "Another app is using the camera" | Close other apps that use it. In the call, choose OBS Virtual Camera, not the real one |
| OBS shows a black window | In the source, change **Capture Method** to Windows 10 (1903 and up) |
| Text looks backwards to others | Turn off **Mirror** |
| The sign is not seen | Face the palm or back of your hand to the camera, in good light, fingers up. Or press Space |
| Picture is slow | Set **Quality** to Medium or Light |

## How well it works

| Check | Result |
|---|---|
| Crossed fingers in sign-language photos (letter R) | 22 of 28. The model found no hand in 4 |
| Other hands wrongly accepted (V, U, open palm, fist, pointing and 14 more letters) | 0 of 246 |
| Separate Flickr photos | 1 of 9 crossed; 0 of 8 wrong. Hands behind backs, close-ups and dark shots are missed |
| Same hands tilted up to 60 degrees and mirrored | 230 of 280 crossed, 0 of 2,630 wrong (calculated from the detected points) |
| One index finger up (letter D). One such hand starts Hollow Purple | 19 of 26. The model found no hand in 5 |
| Other hands wrongly accepted as an index finger, tilted and mirrored too | 40 of 2,580, mostly a hooked index finger |
| Three fingers up (letter W) / thumb and little finger out (letter Y), hands the model found | 13 of 13 / 8 of 8 |
| Other hands wrongly accepted for those two, tilted and mirrored too | 0 of 2,780 / 10 of 2,830, all one hand with only the little finger up |
| Person replaced by a saved room, average difference from the real room (0 to 255) | Under 1, on still photos |
| Speed at 1280 x 720, RTX 3060 Ti, Chrome through Direct3D 11 | Keeps up with a 25 fps test video. About 15 ms a frame, most of it the person mask |
| Flashes a second, over a quarter of the picture (limit is 3) | 3 or fewer for every effect; 2 or fewer with Reduced flash |

The thresholds were tuned on the sign-language photos, so only the Flickr row is an independent check. The two-hand sign was tested on a video made from photos. Not tested: a real webcam, OBS itself, weaker computers.

## Add a sign or an effect

- A sign is a file in `app/src/signs`: `id`, `label`, `score(hand)` from 0 to 1, `anchor(hand)`.
- An effect is a module in `app/src/effects`: names, a `timeline`, a WebGL2 `render`, optional `sound`, and optional `drive` when the hands lead it (see `hollow-purple.js`). Copy `infinite-void.js` and add yours to `index.js`. The first in the list is the default.
- Preview without a webcam: `node dev/shots.mjs test/assets/hand.jpg out/hand infinite-void 0.52,0.12 0.4,0.8,1.15,5`

Tests: `npm install`, then `npm test`.

## Licence

Code: MIT. Library, models and photos: see [CREDITS.md](CREDITS.md).
