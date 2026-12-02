# Animated Login Page

A login page with four animated characters (purple, black, orange and yellow) that watch your cursor, lean in while you type, hide their eyes when you reveal the password, look sad when the login fails and hop when it works.

Vanilla HTML, CSS and JavaScript with inline SVG. No build step, no dependencies. Open `index.html` in a browser.

- Live demo: https://bak-av4.pages.dev/
- Interaction demo video: [`interaction-demo.mp4`](interaction-demo.mp4) (10 s: arrival, cursor follow, typing, wrong password, eye toggle)

## Inspiration

About a year ago, while I was job hunting, [Saiprasad Balasubramanian](https://saiprasad.io/) ([LinkedIn](https://www.linkedin.com/in/saiprasadbala/)) reached out to me out of nowhere. He helped me rewrite my resume, got me ready for interviews and kept telling me not to give up. At some point he shared a short screen recording of an animated-characters login page and asked whether I could build it. This project is that, finished a year later, and it is for him: a recreation, as close as I could measure, of the login screen in that recording. The recording is kept in [`reference/`](reference/) so you can compare it with the result: [`reference/video_2026-12-02_14-49-26.mp4`](reference/video_2026-12-02_14-49-26.mp4), plus stills in [`reference/frames/`](reference/frames/).

The original design and animation idea belong to whoever made that recording; I do not know the original author. Only the login half of the video was recreated. If you are the author and want credit added or the video removed, open an issue.

## How it was built

1. Every frame of the reference (24 fps) was inspected and segmented by colour to measure shapes, positions and timing. [`PLAN.md`](PLAN.md) has the measured tokens, the frame-by-frame timeline, the state machine and the form rules.
2. The arrival animation replays 27 measured keyframes (one per video frame). After that, a spring-physics pose system drives everything (gaze, lean, turn, sad, shy, joy, beak angle, blinks).
3. The result was compared side by side with the video using a deterministic replay (fake clock) and screenshot sheets.

## Behaviour

- Characters follow the cursor, each with its own lag. On touch devices they follow the focused field.
- Focusing a field turns them towards the form. They lean with the caret while you type.
- Revealing the password makes them look away.
- A failed login keeps the sad pose for at least 3.2 s (6.5 s at most). A valid login hops three times, then shows a welcome view.
- A successful login throws confetti in the characters' colours and shows a note that this is a demo page. A GitHub icon links back here.
- Validation: email format, password of at least 8 characters, errors on blur and submit, `aria-*` attributes, "Remember for 30 days" via `localStorage`.
- Fake auth for the demo: any valid email and a password of 8 or more characters signs in (the welcome view uses the name from the email). A password that starts with "wrong" is rejected so you can see the sad characters on purpose. Replace `authenticate()` in `js/form.js` with a real API call.
- Responsive: split layout from 860 px, stacked layout below. `prefers-reduced-motion` is respected.

Query parameters for testing: `?latency=0` (no fake server delay), `?pose=idle|field|shy|sad|joy`, `?freeze=<ms>` (arrival at a fixed time), `?manual` (drive the animation clock yourself).

## Files

```
index.html          page structure
css/styles.css      layout, tokens, mobile
js/scene.js         characters: geometry, springs, arrival keyframes, poses
js/form.js          validation, fake auth, remember me
js/app.js           pointer and focus wiring
assets/             SVG icons and the idle scene, Poppins font files
reference/          the video that inspired this, and its key frames
PLAN.md             measurements and design notes
DEPLOY.md           how the demo is deployed (Cloudflare Pages)
```

## Notes

- Poppins is self-hosted (SIL Open Font License).
- The code is MIT licensed (see [`LICENSE`](LICENSE)). The reference video and its frames in `reference/` are not mine and are not covered by that licence.
