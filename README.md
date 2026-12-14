# Form

[Open Form](https://benbraunstein.github.io/form/)

Form is a mobile-first home workout app built with React, TypeScript, Vite and Three.js. It uses the device clock, audio and local browser storage. It has no server-side account or analytics.

## Start a session

Select a day in Today or a routine in Routines. **Preview** opens the exercise list. Tap any built-in move for a 3D demonstration, muscle areas, technique cues and an easier variation. Drag the model to orbit, pinch to zoom, and use the reset arrow to restore the camera.

**Start workout** begins a three-second preparation countdown. The 10-minute Upper Body and 12-minute Core & Legs routines include a two-minute warm-up and two main rounds. Each main interval is 60 seconds. The large timer counts down the work portion, then the rest portion. Stop with a couple of good reps left or at the work limit. **Finished reps** confirms the target and adds any unused work time to rest. The next step starts on the original schedule. Pausing freezes the clock. Skip moves to the next interval immediately.

Use the eye to hide demonstrations and the speaker to mute. Settings includes voice coaching, chimes, silent mode, vibration, and preparation countdown. Voice uses the device speech engine and prefers an English voice stored on the device. Offline speech depends on the installed voices. Chimes are the fallback if the browser reports a speech error. Keep the app visible during workouts. The screen wake lock request is released on pause, stop, and completion. Locked-screen coaching is outside the scope of this app.

## Make it yours

- In Routines choose **New routine**, or open a routine and choose **Edit routine** or **Duplicate**. The cover and training days can be changed. Leave days empty for an on-demand workout. One routine can be scheduled per weekday. An assignment that replaces another routine is flagged before saving.
- Tap a move to change reps, per-side targets, holds, work or rest. The grip supports dragging within a section and arrows move one place at a time. Warm-up and cooldown play once each. The main set repeats for the selected rounds. Custom moves have text instructions and are reusable from saved routines.
- History tracks elapsed session time including rest, excluding pauses and preparation. Finishing the sequence logs completed intervals. Entirely skipped or stopped sessions are discarded. A partial session does not count as a full workout. Personal bests use timed intervals and rep targets explicitly confirmed with **Finished reps**. Form does not detect body movements.
- Settings → Export saves a JSON file with routines, schedule, history and preferences. Import validates the file and asks before replacing this browser’s data. Use this to move between devices, browsers or the standalone file and installed app. Clearing storage can erase these records.

## Install on Android

Open [Form](https://benbraunstein.github.io/form/) in Chrome on Android while connected. Open settings and look for **Available offline**. Use **Install app** if offered, or use Chrome’s menu → **Add to Home screen** → **Install**. The app caches the local shell, font, art and 3D renderer. Close existing Form windows to allow a pending app update to activate.

For a private test from a computer, [Chrome’s USB port forwarding](https://developer.chrome.com/docs/devtools/remote-debugging/local-server) can forward port 5173 on the phone to localhost:5173 on the computer running Form. Then use http://localhost:5173 on the phone. Plain HTTP over a LAN generally cannot run a service worker or use screen wake lock.

The portable build creates a self-contained HTML copy in the review folder. Open it in a browser that allows local scripts. It embeds its assets and does not install a service worker. Local file viewers may restrict persistent storage, audio or wake lock.

## Develop and test

Use Node 24. Run `npm ci` and `npm run dev` for development. To test the PWA, run `npm run build` followed by `npm run preview -- --port 5173`. The build script generates a content-versioned service worker from the actual production files. Rebuild with `npm run portable` to update the standalone copy.

Run `npm test` for the timer, schedule and data checks. Install the test browser once with `npx playwright install chromium`. With the production preview running, use `npm run test:browser` and `npm run test:features`. Override `FORM_URL` to use another address. The tests use an emulated phone viewport, a simulated screen wake lock in the player test and a speech recorder in the offline flow. They cannot verify physical vibration or audio output.

## Movement references

Pose targets were checked against ACE guidance for the [push-up](https://www.acefitness.org/resources/everyone/exercise-library/41/push-up/), [bodyweight squat](https://www.acefitness.org/resources/everyone/exercise-library/135/bodyweight-squat/) and [bird dog](https://www.acefitness.org/resources/everyone/exercise-library/14/bird-dog/). Refer also to [NHS warm-up guidance](https://www.nhs.uk/live-well/exercise/how-to-warm-up-before-exercising/) and [Mayo Clinic core exercises](https://www.mayoclinic.org/healthy-lifestyle/fitness/in-depth/core-strength/art-20546851). The demonstrations use simplified anatomy. Green muscle areas are illustrative.

## Artwork

The built-in imagegen tool generated these still covers. The app uses compressed WebP versions. The illustrations are separate from the interactive 3D geometry. Eight additional library stills were rendered directly from the interactive model.

## Deployment

Pushing to main runs the tests, builds the app and publishes only the contents of the dist folder via GitHub Actions. The manifest and offline cache use paths relative to the deployment directory.
