# IGNITE

**A WEBRYZE Experiment**

![IGNITE beside an illuminated beeswax candle](public/assets/ignite-cover.jpg)

Every light begins in darkness. A single beeswax candle, a charred wick and a dark slate surface form the stage for IGNITE. A passing match lights the ridges around the wick. A draft moves the hot column of gas above the wick. When the flame goes out, smoke carries its last movement into the dark.

[Experience IGNITE](https://abhishek15ghosh.github.io/IGNITE-by-Webryze/) · [Read the case study](portfolio/ignite-case-study.pdf) · [Watch the 20-second film](portfolio/ignite-film.mp4)

## Enter the experience

- **Ignite** or tap the candle for immediate ignition. **Use a match** puts a lit wooden match in the scene. Guide its head to the wick and hold it there briefly. On touchscreens, drag the match. Arrow keys move it by nine pixels and Shift with an arrow moves it by two. Escape or **Put down match** cancels.
- Move across the flame to stir the air. An upward diagonal lifts the flame and a downward diagonal compresses it. A passing movement settles naturally. Repeated, brisk passes can put the flame out. On touchscreens, swipe horizontally near the flame. Vertical swipes scroll the story.
- Scroll closer to the wick, flame and folded candle surface. The final passage draws the camera back. The footer control also advances the narrative.
- Choose **Extinguish** whenever the candle burns. **Reignite** starts another cycle. The afterglow and smoke are part of the transition.
- On supported devices, **Use microphone** starts a short local listening session. Give the room a moment to calibrate, then blow gently toward the microphone. **Stop microphone** or Escape ends listening.
- The first visit starts silent. **Sound off** enables the synthesized soundscape. The site remembers the sound switch when local storage is available. Playback on a returning visit starts with a deliberate gesture.

## Access and privacy

The primary buttons work with Tab, Enter and Space. The match, sound and microphone are optional. Reduced motion keeps the narrative and primary controls, fixes the camera, and suppresses idle flicker and smoke. Deliberate fanning still works.

Microphone processing requires browser support and a secure context such as HTTPS or localhost. The microphone button is the sole entry point to the permission request. A Web Audio analyser reads short-lived local samples. The implementation has no recording, upload or audio-storage path. Tracks stop on cancellation, extinction, timeout, page hiding or navigation. The only saved preference is the sound switch.

## Run the production preview

Use Node.js 20 or later with npm. The project has no package dependencies.

```sh
npm test
npm run build
npm run preview
```

Open [IGNITE locally](http://127.0.0.1:4188/). The build checks every source module and copies the application, imagery, local fonts and licenses into `dist/`. For source editing, use `npm run dev`. A static host can serve the build at a root or subdirectory path. The existing Netlify configuration supports `SITE_URL` for canonical and absolute Open Graph URLs.

[Release requirements and deployment preparation](docs/RELEASE.md) · [Technical architecture](docs/ARCHITECTURE.md) · [Asset credits and font license](docs/ASSETS.md)

## Portfolio stills

[Desktop composition](portfolio/desktop.jpg) · [Portrait composition](portfolio/mobile.jpg)

## Rights

The bundled Cormorant Garamond fonts are distributed under the SIL Open Font License 1.1. The repository carries no project-wide software license. [Font license](docs/Cormorant-Garamond-OFL.txt) · [Asset credits](docs/ASSETS.md)
