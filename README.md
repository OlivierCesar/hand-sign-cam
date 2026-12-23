# Hand Sign Cam

Cross your index and middle finger in front of your webcam and open **Infinite Void** behind you. Made for Google Meet, Teams and Zoom.

![Four moments of the Infinite Void effect behind a hand making the sign](docs/demo.jpg)

| Effect | What happens |
|---|---|
| **Infinite Void** (default) | The room goes dark, light rushes out of your fingers, and a black sun with a burning rim opens in deep space. At the end the void is pulled back into your hand |
| **Gilded Hollow** | An original effect: gold cracks race out from your fingertips, the room falls away like broken porcelain, and you stand inside a vast bowl mended with molten gold |

> **Unofficial fan project.** Infinite Void is a homage to Satoru Gojo's domain expansion in *Jujutsu Kaisen* by Gege Akutami. It is not affiliated with, or endorsed by, the author, Shueisha or MAPPA. All code, visuals and sounds here were made from scratch: no frames, art or audio from the show. The character and the technique's name belong to their owners.

> **Light warning.** Effects contain a bright pulse and fast moving light. Turn on **Reduced flash** if you, or anyone in your call, is sensitive to light.

The video stays on your computer. The hand-tracking library tries to send usage statistics to Google; this app blocks that, and a test checks it.

## Start (Windows)

1. Install [Node.js](https://nodejs.org) (the LTS version) and Chrome or Edge.
2. Download this project (green **Code** button, **Download ZIP**) and unzip it.
3. Double-click `start.cmd`. Your browser opens the app.
4. Click **Start camera** and allow the camera.
5. Cross your fingers, ring and little finger folded, and hold for a third of a second. Or press **Space**.

On Mac or Linux, run `node server.mjs` and open http://localhost:4173.

| Key | Does |
|---|---|
| Space | Play now |
| Esc | Stop, and show the controls |
| H | Hide or show the controls |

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
4. Reload the meeting tab. The effect engine needs about 6 to 9 seconds; until then people see your normal camera.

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
| Same hands tilted up to 60 degrees and mirrored | 230 of 280 crossed, 0 of 2,540 wrong (calculated from the detected points) |
| Speed at 1280 x 720, RTX 3060 Ti, Chrome through Direct3D 11 | Keeps up with a 25 fps test video. About 15 ms a frame, most of it the person mask |
| Flashes a second, over a quarter of the picture (limit is 3) | Infinite Void: 3, or 2 with Reduced flash. Gilded Hollow: 2 |

The thresholds were tuned on the sign-language photos, so only the Flickr row is an independent check. Not tested: a real webcam, OBS itself, weaker computers.

## Add a sign or an effect

- A sign is a file in `app/src/signs`: `id`, `label`, `score(hand)` from 0 to 1, `anchor(hand)`.
- An effect is a module in `app/src/effects`: names, a `timeline`, a WebGL2 `render`, and optional `sound`. Copy `gilded` and add yours to `index.js`. The first in the list is the default.
- Preview without a webcam: `node dev/shots.mjs test/assets/hand.jpg out/hand infinite-void 0.52,0.12 0.4,0.8,1.15,5`

Tests: `npm install`, then `npm test`.

## Licence

Code: MIT. Library, models and photos: see [CREDITS.md](CREDITS.md).
