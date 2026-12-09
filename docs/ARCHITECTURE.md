# Interaction and rendering architecture

## One scene clock

The main module owns one requestAnimationFrame scheduler. The state machine accepts the primary interaction in DARK and EXTINGUISHED to enter IGNITING, and in BURNING to enter EXTINGUISHING. Inputs during either timed transition leave its clock intact. Ignition takes 1.95 seconds and extinction takes 3.95 seconds. EXTINGUISHED presents the Afterglow state and Reignite control. Reduced-motion transitions take 180 and 200 milliseconds.

Match ownership, air disturbance and microphone capture have independent lifetimes attached to that sequence. A held match can start ignition once. The primary text control can immediately take over. Tapping the candle guides a held match to the wick. Each lit match has its own abortable pointer and keyboard bindings. A generation counter invalidates pending module or image loads on cancellation, direct ignition or page hiding.

The scene stops scheduling frames in settled darkness and afterglow. In reduced motion, a held match, deliberate fanning or active listening session can still request the frames needed for input and timing. Visibility, freeze, pageshow and pagehide handlers coordinate the clock, tracks, synthesis and optional surfaces. Permanent teardown aborts subscriptions, disconnects the resize observer, cancels text animations and disposes the audio graph.

## Flame, light and extinction

The original photographic plates share one camera with a bounded Canvas 2D field. The wick tip is anchored at 48.8% of the plate width and 25.6% of its height. A combustion sample combines the state envelope, three bands of interpolated noise, directional airflow and current weakness. Separate values describe column width, height, shoulder, asymmetric edges, tip, heat and radiance.

The painter uses curved contours, a blue-violet lower region, a luminous core and two small soft halos. Shoulder and tip can drift at different rates while the root remains on the wick. The same energy sample controls the exposed wax, crown light, reflected ground light and room glow. Direction shifts the crown spill and ground response and shears the soft cast shadow. The match keeps its original flame contours. The candle builds both sides of its flame perpendicular to a curved centerline. Its tangent stays vertical at the wick. The tip responds to delayed airflow, and rising or falling air changes the height of the column.

At extinction the current weakness and direction carry into the collapse. The flame deforms and contracts, illumination on the candle fades, and the wick changes from a hot center to a red-orange coal. Smoke stamps a cached soft density brush along rising emission samples. Age, emission time, noise and airflow determine curl, lateral drift, width, opacity and dissipation. The source closes while earlier emissions continue upward.

## Match and air

The secondary action loads and decodes the transparent match image on demand. The head and fire travel together. Pointer movement damps toward a target and adds a small rotation to the wooden shaft. A copy of the approved plate, revealed through a small moving light mask, illuminates nearby material. The mask and match are removed after transfer or cancellation.

Contact is tested against the upper wick in screen coordinates. A fully caught match must stay within a 13–23 pixel contact radius for 360 ms. Leaving the radius clears accumulated contact. Direct controls remain available. Touch capture belongs to the draggable match. The scene permits vertical panning and pinch zoom. The held match also accepts arrow keys and fine adjustments. An unattended match goes out after 42 seconds.

Airflow accepts pointer samples only while the wick is burning and the match has been released. Each segment transfers both screen-space velocity components. The interaction area uses the rendered flame canvas bounds and the last drawn column position, so it follows camera and layout changes. Distance, event duration and swept distance determine the impulse. The field keeps a brief wake and decays with time. The flame curves progressively along its height, and contracts under strain. A slower stroke produces a gentler bend. Cross-flow also shifts spill, lowers exposure, modulates the air sound and carries the final smoke.

Fast, locally weighted movement adds strain, with a bounded contribution per stroke. Successive strokes can build enough strain to extinguish even when they start on the same side. A fresh touch establishes a new origin. Direction locks after seven CSS pixels of travel. Horizontal swipes feed the air and suppress a trailing synthetic candle click. Vertical panning and pinch zoom remain native.

## Scroll and camera

A sticky stage and a 2.25-viewport document spacer preserve native scrolling. A five-stop, smooth-interpolated camera path moves from the approved composition toward the wick, peaks near the middle, traverses a wax detail and pulls back for the final line. Peak scale is 1.86× on desktop and 1.57× in portrait. Plate-relative offsets keep camera movement proportional across devices. Text masks follow narrative thresholds independently of the continuous camera.

The dark and illuminated exposures use the same responsive candle photograph. Its contours and grain remain fixed within the camera while flame intensity, shadow and reflected light change.

## Sound and microphone

The sound switch controls one lazily created synthesis graph. An opt-in preference may be stored under `ignite.sound`. The graph uses local filtered noise, a short two-part match strike and catch, a separate wick ignition, a low combustion bed, irregular quiet crackles and a wind band. Gain and filter targets follow the scene with short ramps. A maximum of four one-shots can overlap. Each disconnects on completion. Muting fades then suspends the context.

Microphone support loads after ignition on supported secure origins. Selecting **Use microphone** creates a separate analysis context and requests an audio-only stream. Its source connects only to an analyser. The first 0.95 seconds establish a median room floor. At roughly 20 samples per second, short-window RMS, spectral flatness, low-band proportion, tonal peaks and autocorrelation estimate a sustained broadband exhalation. A quiet floor continues to adapt. The estimate bends and weakens the flame before a time-integrated threshold triggers extinction.

A session can end through the control, Escape, a device disconnect, extinction, the 20-second timeout, hiding or leaving the page. All acquired tracks stop and the input graph closes. A late grant for a cancelled request is immediately stopped. Permission refusal leaves the ordinary interaction available. Short-lived audio arrays stay in memory for the session.

## Performance and fallbacks

Core rendering has no WebGL or framework dependency. The match module and image load only when requested. The microphone module loads after ignition on supported devices. Canvas density is capped at 1.75× on fine pointers and 1.35× on coarse pointers. Sustained slow frames reduce the cap to 1×. Smoke uses 62 or 88 bounded samples and the wick uses seven initial embers. Audio modulation and microphone analysis run at lower rates than flame rendering.

Canvas failure selects the existing CSS flame and suppresses the manual match. Missing Web Audio hides sound. Missing microphone support hides the listening action. All retain primary ignition, native scroll, final text and replay.

| Source | Responsibility |
| --- | --- |
| `experience.js` | State guards and heat, smoke and light envelopes |
| `main.js` | Scene clock, input ownership, control state, lifecycle and composed lighting |
| `flame.js` | Combustion sample, dual-source flame painter, wick and smoke |
| `airflow.js` | Local signed momentum, stroke energy and decay |
| `camera.js` | Continuous plate-relative camera poses |
| `match.js` | Match image, drag/keyboard handling, local light and wick transfer |
| `breath.js` | Optional capture lifecycle and acoustic detector |
| `sound.js` | Procedural audio, ramps, voices and preference |
| `style.css` | Approved composition, responsive controls, lighting surfaces and fallbacks |
