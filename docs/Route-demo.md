# A to B with a foam box

[Open Route demo](https://fazio11.github.io/preflight-part-two/#routes) on the phone or use [the Mac app](http://127.0.0.1:4173/#routes). This is a simulation comparison between runs. The camera captures a single tabletop marker. No motion commands leave the browser.

## Live rehearsal

1. Open **Route demo** and choose **Preview direct route**. Both A and B are labelled in the 3D view. Finish the preview before introducing the prop.
2. Use a separate demo table outside the robot workspace. Centre one bright pink square on the top of a foam box. A 4–6 cm bright pink sticky note works as a starting point. Avoid other pink areas. Measure the actual box and enter its **Box size** in centimetres. The rehearsal assumes 14 cm depth, 16 cm width and 22 cm height.
3. Place the box near the middle of the overhead camera view. Keep the phone still, landscape, looking straight down. Choose **Camera → Start camera**. Select the phone from the camera list if using it as a Mac webcam. If the phone runs the page itself, use the public HTTPS link and show its screen. A photo also works.
4. For the demo, the full image grid represents a 116 × 70 cm rectangle starting 30 cm forward from the simulated base. **Map four corners** optionally maps that rectangle clockwise from the upper left. If using a scale model, the resulting gaps are illustrative. The tag's top face is projected onto the tabletop, so off-axis views and tall boxes can shift the estimate.
5. Choose **Find pink marker**. Check that the ring is on the correct tag. If the tag is unclear or missing, reframe and retry, or tap the centre for a manual estimate. Choose **Compare both routes**. Repeat after any change. The camera is no longer active after capture.
6. Select the first row to inspect a conflict. Preview the suggested route from A to B. If both routes have flags, leave the result on hold. To repeat without a camera choose **Rehearsal → Add sample box**. The sample produces a direct-route flag at 0.62 s and about 14 cm of separation on the raised route.

## Compare your own simulator runs

Record two alternatives using [the Windows recorder](Windows.md). Keep the same joint start and end poses on both runs. At **Load two CSVs**, select the direct capture first, then the alternate. The browser compares captured samples using the existing iisy 11 reference geometry and simplified gripper. Loading a new pair clears the obstacle. Capture or add the box again.

The demo requires endpoints to agree within one degree per joint and one centimetre at the modelled tip. Timing gaps over 100 ms or joint-rate flags hold the whole comparison. The first candidate with no flags is preferred. A capsule within 2 cm of the axis-aligned box is flagged. These are illustrative thresholds. A capture may omit motion and does not represent a continuously checked path. The app has no depth sensing, hardware interlock or robot authority.

## Physical demonstration

The photographed arm is an LBR iisy 6 R1300. This browser uses an iisy 11 reference, with unverified tooling, camera geometry and base position. Keep the camera and prop on the separate table. Only the venue's authorised operator can assess the actual cell and demonstrate independently validated motions under its safeguards. If that setup is unavailable, present the simulation alone.

Suggested line for the jury

> The destination stays the same. Between runs we add a box, take a snapshot and compare two paths. The operator can see the conflict and preview the alternative before deciding what to do on the real cell.
