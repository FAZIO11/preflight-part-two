# Preflight · Check the plan. Spot the risk. Then move.

**[Open the simulator](https://fazio11.github.io/preflight-part-two/)** · [Jury QR code](docs/qr.png) · Token Mafia · Hack the Future · Track 8, Checking the plan

A colleague changed a robot program. You’re beside the arm, with a hand near its path. Where will the gripper be in the next second?

Preflight checks a proposed movement, shows the closest approach and explains what failed. You can review an alternative and approve its **simulated preview**. There is no robot connection or physical motion command. Never use this prototype to authorise a real machine.

[![A raised transfer increases the modelled hand clearance from 4.1 cm to 24.2 cm](docs/alternate-path.jpg)](https://fazio11.github.io/preflight-part-two/)

## Route demo

[Compare A-to-B routes with a pink-tagged foam box](https://fazio11.github.io/preflight-part-two/#routes). Rehearse with the built-in paths or load two simulator captures. The camera locates a single bright pink marker on a separate table between previews. [Camera setup and limitations](docs/Route-demo.md).

## Review an iiQWorks.Sim run

Open **KUKA run → Try 466 saved poses** or import a simulator CSV. The [two-laptop setup guide](docs/Windows.md) covers the Windows capture tool, one-use private transfer to a Mac and offline fallback. Camera markers work on captured motion. Captures have no approval or reroute commands. The iisy 11 reference geometry differs from the supplied iisy 6 sample cell.

## Show it in a minute

1. Start on **Hand nearby**. Point to 4.1 cm at 0.98 m/s. Scrub across the red part of the timeline. Drag the hand and watch the verdict change. **Reset** restores the reference case.
2. Select **Find alternate path**. Compare the red and green paths. The raised candidate has 24.2 cm clearance with the same endpoints. **Approve simulation** saves the review and plays the preview.
3. Choose **Two arms**. Both enter the shared space. Select **Test timing offset**. A 1.05 s delay leaves 12.3 cm between the modelled links.
4. Open **Test suite**. Select a row to inspect a failure. Try **Joint limit** to show the case where the planner refuses to offer a path.
5. If time permits, choose **Bottle on path**. Drag the bottle onto or away from the route, or mark its base in the camera view. The demo assumes a fixed bottle shape.

## Camera input

Choose **Camera → Start webcam → Detect palm**. Hold one hand still, then select **Check this position**. The simulator takes a snapshot. Moving the hand afterwards requires another check. Use a separate demonstration table away from machinery.

- The browser can also open a local photo or clip. Click the image or empty grid for a manual point. **Mark a bottle** switches to manual object placement.
- The default grid maps a rectangle 116 cm wide by 70 cm deep, starting 30 cm from the base. For an angled view, mark the four corners clockwise from the upper left, robot base at the top. The assumed palm height is 6 cm.
- **Compare second view** holds the first point. Switch camera or image, map the same rectangle and select the same stationary point. At most 5 cm apart, the demo uses their mean. Otherwise it withholds the combined input.
- This is a tabletop projection into a predefined 3D model. There is no depth estimation, automatic room reconstruction, continuous tracking after capture or connection to machines. A missing hand input is shown as **No input**.
- Frames stay in the browser. On GitHub Pages, selecting palm detection downloads a checksum-verified MediaPipe model from Google. No AI service runs on the public site. Local Llama can paraphrase a failed rule when using the included server. It receives a fixed description of the fault and has no control over the verdict.

## Run locally

Use Node 22 or newer and a WebGL 2 browser. In a fresh checkout, run

```sh
npm ci
npm run model
npm test
npm start
```

Open [localhost](http://127.0.0.1:4173/). The model download is optional for mouse and file input. With the model installed, the server can run offline. For a plain-language warning, **Explain with local AI** displays a short text explanation when Ollama serves an installed llama3.2 model on loopback port 11434. If unavailable, the rule remains visible.

For a self-contained fallback, run `npm run build` and open `dist/index.html`. It supports interactive 3D, manual markers, files, rerouting and the test suite. Automatic palm detection needs the server or GitHub Pages. Keep personal footage out of builds intended for sharing.

For browser regression tests, run `npx playwright install chromium` then `npm run smoke` after building. With Chrome already installed, use `CHROME_CHANNEL=chrome npm run smoke`. To test a deployment, append `-- https://fazio11.github.io/preflight-part-two/`.

## Evidence and limits

The ten synthetic scenarios exercise five controls and five planted faults. The current run catches 5/5 with zero false alarms on the controls. This measures agreement with these fixtures only. Export JSON from **Test suite** to inspect predicted and expected classes. **Records** stores up to 100 reviews in browser storage, including plan inputs, coordinates, and outcomes. Replay recalculates the verdict. Exported data excludes images. No model is trained from these records.

- The engine generates joint trajectories and samples 180 intervals per movement, extending the horizon for delays. It evaluates position and speed bounds, link capsules against a tabletop plane, a spherical palm, a bottle capsule and a second arm.
- For this demonstration only, hand contact or a gap under 20 cm at link speed over 0.25 m/s triggers a warning. The two-arm threshold is 2 cm. These values are illustrative. The planner tries a bounded set of lifts or timing offsets and checks each candidate again.
- The implementation omits continuous collision detection, self-collision, accurate finger geometry, payloads, braking distance, sensor uncertainty and full-body tracking. It cannot certify a plan or replace a machine's safeguards.
- Future work would synchronise calibrated cameras and machine state, account for occlusion and uncertainty, and validate on unseen cases before drawing conclusions from saved reviews.

## Provenance

Based on [the team’s earlier work](https://github.com/fakrulislam0085/Hack-the-Future/tree/7847b45/drafts) and [KUKA robot descriptions](https://github.com/kroshu/kuka_robot_descriptions). The LBR iisy 11 R1300 is a reference model. The photographed venue arm is an LBR iisy 6 R1300. Its tooling and world coordinates are unverified. Visual meshes are repacked as indexed geometry with 0.1 mm quantisation and separate orange caps. See [packing script](assets/pack.py) and [Apache licence](assets/LICENSE-Apache-2.0.txt). No affiliation with KUKA. The 466 recorded poses check forward kinematics only. The browser uses Three.js, MediaPipe, Lucide, Manrope and Space Grotesk. The build includes licence notices in dist/NOTICE.txt.
