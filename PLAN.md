# Animated Login Page: plan (from frame-by-frame analysis)

Source: `reference/video_2026-12-02_14-49-26.mp4` (720x1280, 24 fps, 251 frames, 10.46 s). Top half = login page (kept), bottom half = meme/dev overlay (ignored).
Reference stills: `reference/frames/ref_NNN.png` (crop of the login area, NNN = frame number).

Decisions (user, 2026-12-02): vanilla HTML/CSS/JS + inline SVG, no build; client rules + fake auth; responsive + touch + keyboard; success animation, working remember/forgot/sign-up links, loading state on Log in.

## 1. Measured design tokens (video px x2 = CSS px at a 1440 wide viewport)

| Token | Value | Source |
| --- | --- | --- |
| Page / left panel bg | `#E6E5EA` | pixel sample f30 |
| Card (right) bg | `#FFFFFF`, radius ~24, inset ~14 from page edge | f100 |
| Orange dome | `#FD762A`, semicircle, w 367 h 184 in scene space | f30 |
| Purple rect | `#5B1FFD`, w 220 h 477 | f30 |
| Black rect | `#17181D`, w 135 h 337 | f30 |
| Yellow pill | `#E5C00A`, w 155, round top, h 250 | f30 |
| Beak | 8 px dark line, length 97, from yellow face | f30 |
| Primary button | `#18191E`, white 14/600 text, pill | f30 |
| Google button | `#F4F1F7`, 14/600 text, pill | f30 |
| Font | Poppins 400/500/600 (self-hosted woff2) | zoom crops |
| Heading | "Welcome back!" ~40/600; sub "Please enter your details" 14/400 grey | f30 |
| Fields | underline-only inputs, floating label (15 px idle, 10 px when focused or filled), form width ~404 | f48 to f120 |
| Row under password | checked checkbox "Remember for 30 days" (12 px grey) left, "Forgot password?" light grey right | f48 |
| Footer | "Don't have an account? **Sign Up**" 12 px, pinned to bottom of card | f48 |

Scene coordinate space (SVG viewBox units, floor y = 612): orange dome centre x 308.5; purple x 270 to 490, top 135; black x 428 to 563, top 275; yellow x 528 to 683, top 362.
z-order bottom to top: purple, black, orange dome, yellow.
Faces (idle): purple eyes (374,167) (439,167) r7 + mouth dash (406,194); black eyes (483,308) (518,308) r11 + pupil r6; orange eyes (300,538) (386,538) r9 + smile (344,555); yellow eye (583,420) r5 + beak.

## 2. Timeline read from the video (frame -> seconds at 24 fps)

| Frames | t (s) | What happens |
| --- | --- | --- |
| 0 to 6 | 0.00 to 0.25 | Arrival: yellow low with beak tilted down-right; purple is a spinning square (45 deg to 0); black is a squashed block at the top; orange is a small pill flying in from the left |
| 6 to 12 | 0.25 to 0.50 | Black swings in as a banana-bent horizontal block; orange pill grows and becomes the dome (wink face) |
| 12 to 18 | 0.50 to 0.75 | Everything stretches up: purple jumps square -> tall (overshoots ~13 px), black tilts -10 deg -> +12 deg -> 0, yellow rises, beak extends to full length |
| 18 to 27 | 0.75 to 1.10 | Settle; orange face squints once then smiles |
| 27 to 80 | 1.1 to 3.3 | Idle + pointer follow: orange face slides up to +-95 px toward the cursor, purple face +-61 px, black eyes +-31 px, yellow beak swings to point at the cursor (flips left/right, +-40 deg, hidden behind black when pointing left). Random blinks (f63 black, f84 black, f147 purple...) |
| 81 to 117 | 3.4 to 4.9 | Click Email: label floats up; characters turn to the form: purple/black/yellow lean right (top offset ~ caret position), orange face compresses into 3 dots (eye, dot-mouth, eye) and slides right, purple mouth turns into a vertical dash, beak points right. While typing "anna@gmail.com" lean follows caret; at the longest text purple bends into a banana (top edge ~43 deg) |
| 120 to 156 | 5.0 to 6.5 | Click Password: lean relaxes to a moderate straight skew; dots appear one per key |
| 156 to 192 | 6.5 to 8.0 | Click Log in with wrong password: instant sad pose: purple kinks into a Z with tilted top and frown, black ducks (height x0.74) and looks up-left, orange face drops with a frown, beak turns to a short wavy "~" |
| 195 to 228 | 8.1 to 9.5 | Click eye icon (password visible, closed-eye icon): characters straighten, look away to the left: orange face slides far left with closed arcs and dot mouth, black eyes drop low, yellow beak points left, purple frown stays |
| 231 to 250 | 9.6 to 10.4 | Eye toggled back (dots): characters turn to the form again then relax to smiling idle, orange wink |

## 3. State machine (what drives the characters)

States and the spring targets they set (springs give overshoot, so no keyframes are needed after arrival):

| State | Enter | lean | turn | sad | shy | joy | gaze |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `idle` | after arrival, field blur | 0 | 0 | 0 | 0 | 0 | pointer (touch: form centre) |
| `field` | focus email or password | 0.3 + 0.7 * caret fraction | 1 | 0 | 0 | 0 | forced right/up |
| `shy` | password revealed | 0 | 0 | 0 | 1 | 0 | away (left, down) |
| `sad` | submit fails (client or server) | 0 | 0 | 1 | 0 | 0 | black up-left |
| `loading` | valid submit, waiting for server | 0.4 | 1 | 0 | 0 | 0 | at button |
| `joy` | auth success | 0 | 0 | 0 | 0 | 1 | up; hop impulse |

Exit rules: `sad` clears on any input, focus change, eye toggle or after 4 s. `shy` wins over `field` while the password is visible. Blink timer: random 2.2 to 5.5 s per character, 110 ms, scaleY 0.08.
`prefers-reduced-motion`: no falling arrival (fade-in), springs snap, no blink, no hop.

## 4. Form behaviour and validation

- Email: required, `^[^\s@]+@[^\s@]+\.[^\s@]{2,}$`. Password: required, min 8 chars.
- Validate on blur (after first touch) and on submit; errors clear live once valid. Error = red underline + 12 px message, `aria-invalid`, `aria-describedby`, `aria-live=polite`.
- Invalid submit: focus the first invalid field, `sad` pose, no request.
- Valid submit: button shows spinner, `loading` pose, `LOGIN_LATENCY_MS` (default 900, override `?latency=0`), then fake auth stub `authenticate(email, password)`: any valid email and password signs in (changed 2026-12-02 so every visitor sees the happy path); a password starting with "wrong" fails with "Incorrect email or password." under the button (`role=alert`) and the `sad` pose. This one function is the swap point for a real API.
- Success: `joy` pose with hop, button shows a check, card swaps to a "Welcome, Anna" state with a "Log out" link that resets everything.
- Remember for 30 days: checked by default; on success stores the email in `localStorage` with a 30 day expiry and prefills it next visit.
- Eye button: `aria-pressed`, toggles `type=password|text`, icon swaps open/closed, drives `shy`.
- Forgot password / Sign Up: real anchors (`#forgot`, `#signup`) with hover + focus-visible styles; Google button is a stub hook `onGoogle()`.

## 5. Responsive, touch, keyboard

- Desktop (>= 860 px): split layout as in the video (scene left, white card right).
- Below 860 px: scene stacks above the card (scene ~32 vh), card full width; footer below the form.
- No hover pointer (touch) or keyboard use: gaze follows the focused field and the caret instead of the cursor.
- All controls reachable by Tab, visible focus rings, Enter submits, Space toggles eye and checkbox.

## 6. Assets generated (`assets/`)

`characters.svg` (assembled idle scene, exact geometry above), `logo.svg`, `google.svg`, `eye-open.svg`, `eye-closed.svg`, `check.svg`, `cursor.svg`, `favicon.svg`, `fonts/poppins-{400,500,600}.woff2`. The live page builds the same shapes in `js/scene.js` (they must animate, so they are generated, not `<img>`).

## 7. Files

```
index.html
css/styles.css
js/scene.js    characters: geometry, springs, arrival, poses, blink
js/form.js     validation, fake auth, remember, eye toggle
js/app.js      glue: pointer/focus -> scene state, query params
assets/*       see section 6
reference/*    video + reference stills
```

Test hooks: `?freeze=<ms>` renders the arrival at a fixed time, `?pose=idle|field|shy|sad|joy` forces a pose, `?latency=0`. Used for the frame-by-frame screenshot comparison.

## 8. Verification (machine first)

1. Headless Chromium screenshots at 720 px wide for arrival frames (`?freeze=0,125,250,375,500,625,750`) vs `reference/frames`, and for each pose, stacked side by side.
2. Validation matrix run in headless Chromium (empty, bad email, short password, wrong creds, correct creds).
3. Widths 390, 820, 1440; reduced-motion emulation.
4. Manual leftovers for the user: real touch device, screen reader pass, tuning feel of spring constants against the video.

## 9. Known approximations

- Source video is 720 px wide and compressed, so colours/shapes are measured to about +-2 px; text sizes are inferred (Poppins).
- Arrival is keyframed from every third frame, so in-between easing is approximate; black's "banana" flight is a rotated block with a bend, not an exact morph.
- Success state, loading state and the validation messages are not in the video; they are designed to match.

## 10. Status (2026-12-02)

Built: `index.html`, `css/styles.css`, `js/scene.js`, `js/form.js`, `js/app.js`, all `assets/*`. Open `index.html` directly (no server needed). Try `?latency=0`, `?freeze=250`, `?pose=sad`.
Live-feel details added beyond the video: breathing (0.6 % body scale), eye micro-saccades, per-character gaze lag (orange slowest, yellow fastest), body nudge on every keystroke, 20 % double blinks, haptic buzz on failure (touch devices), button spinner and check.
Mobile (< 860 px): characters stack above a rounded sheet, tightened fields so Log in and Google fit on 390x844, gaze follows the focused field on touch.
Machine-verified: arrival keyframes vs reference, idle/look/typing/sad/shy/joy poses, validation matrix (empty, bad email, short password, wrong creds, right creds, eye toggle, remember prefill, logout reset), no horizontal overflow at 360/390/820/1440, no console errors.
Not verified by machine: real touch device, screen reader, feel of spring constants (tune in `S = {...}` in `scene.js`).

## 2b. How the arrival was measured (exact, per frame)

Every frame 0 to 30 of the video was segmented by colour (purple, orange, yellow, near-black) in the left panel. Per frame: minimum-area rotated rectangle for purple and black, connected components so the black block is not merged with the beak, PCA ellipse for the flying orange pill, bounding boxes for the dome, yellow top edge and beak tip. Pixel values (video crop) were converted to scene units (x2) and corrected for the 2 px sampling grid (widths x1.04). The result is the `KF` table in `js/scene.js` (27 rows, one per video frame).
What it showed that frame-skipping missed:
- The black block arrives **upside down** (eyes at its bottom edge) and does a **half-turn flip** (170 deg to 374 deg over frames 5 to 13) while stretching about 10 % and bending at frame 9.
- The purple square spins a quarter-turn (frames 0 to 4), wobbles +5 deg, squashes at frame 11, then stretches to 492 (overshoot of 16) at frame 17.
- The orange pill flies an arc, lands at frame 10 and grows into the dome, overshooting (rx 206) at frame 14.
- The beak starts centred on the yellow's eye, tilted 22 deg and 110 long, then slides out to its final place (frames 14 to 18).
- Yellow rises frames 12 to 17 with a 16 overshoot.

## 10b. Hold times (user request, 2026-12-02)

- Failure pose: always visible for at least 3.2 s, then clears on the next edit, focus or after 6.5 s at most. Exception: a deliberate eye-icon click can end it after 1.5 s (that is what the video shows).
- Success pose: hops at 0 s, 1.1 s and 2.2 s; welcome view appears after 3 s.
- Login spinner shows for at least 0.65 s so the reaction never flashes (`?latency=0` skips this for tests).
