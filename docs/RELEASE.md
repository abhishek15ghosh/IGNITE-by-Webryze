# IGNITE release handoff

Version 1.0.0 is the approved production experience. This checklist covers its interactions, presentation and deployment.

## Acceptance criteria

| Area | What to verify |
| --- | --- |
| Candle and composition | The responsive still life retains the approved silhouette, grain, wick and folds. Lighting from the match and flame remains registered to it at the opening and macro camera positions. Check the desktop and portrait compositions. |
| Ignition and extinction | Ignite directly, then extinguish and reignite. Guide a match to the wick by pointer, touch and keyboard. Cancel a second match with Escape. Check the ember, rising smoke and settled afterglow. |
| Air and story | Verify that opposite strokes bend the flame in opposite directions, that it recovers, and that repeated fanning extinguishes it. Vertical touch scrolling and the footer control advance the narrative. |
| Sound and microphone | Verify silent first entry, opt-in playback, mute and preference persistence. On a secure origin, exercise opt-in microphone listening, calibration, extinction, denial and track cleanup. |
| Access and lifecycle | Exercise keyboard focus, reduced motion, repeated interaction and background/resume. Verify the CSS flame fallback, control clearance, and portrait and landscape layouts. |
| Build and assets | Run the regression suite and produce a clean static build. Check the two approved candle image hashes, local fonts and licenses, the share image, and URL resolution at the intended base path. |

## Build and inspect locally

Use Node.js 20 or later. The project ships native browser modules and has no npm dependencies.

```sh
npm test
npm run build
npm run preview
```

The preview listens on loopback. Start in darkness and use the match, scroll to a close-up, extinguish the flame and replay. [Open the production preview](http://127.0.0.1:4188/)

## GitHub Pages

The Pages workflow runs the regression suite and builds the site with the published directory URL in `SITE_URL`. GitHub Pages serves only the resulting `dist/` directory. The build supplies the canonical page address and the absolute social image URL. Self-hosted fonts, images and modules resolve relative to the site root. The hosting environment supplies HTTPS for optional microphone access.

The workflow supports manual dispatch. Release artifacts carry the same version tag as the source commit. The deployment ZIP contains the contents of `dist/` with `index.html` at its root.

[Visit IGNITE](https://abhishek15ghosh.github.io/IGNITE-by-Webryze/) · [Version 1.0.0 release](https://github.com/abhishek15ghosh/IGNITE-by-Webryze/releases/tag/v1.0.0)
