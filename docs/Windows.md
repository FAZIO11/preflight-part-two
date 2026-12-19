# Rehearse with iiQWorks.Sim

Keep the physical robot disconnected. Use only a simulated cell. This workflow captures motion in the simulator and reviews the captured samples before any consideration of physical operation. It does not command, pause or interlock a robot. It cannot certify safety.

## Try it without the Windows laptop

In [Preflight](https://fazio11.github.io/preflight-part-two/), click **KUKA run → Try 466 saved poses → Replay capture**. The team’s previous simulator recording spans 7.512 seconds. It starts with an illustrative hand marker. Select **Camera** to replace it with a stationary tabletop snapshot or drag the marker. Check that the pose count stays at 466.

With the initial marker, the first estimated rate flag is at 0.528 s and the first proximity flag at 3.288 s. Click either timestamp. These are examples of screening the saved data. Large jumps can come from recording cadence or discontinuities. Check the simulator timeline before interpreting a rate estimate. The hand distance uses a modelled point and assumed geometry.

## One recording from Windows to Mac

1. On Windows, extract the supplied cell and open it in iiQWorks.Sim. Use one simulated robot. Install Python 3.9 or newer. The recorder uses only the Python standard library.
2. Look for **PROGRAM → Simulation configuration → Execution Mode → Shared process image**. This path comes from the team's earlier simulator helper. Availability depends on the installed version and licence. If missing, use the saved recording or an existing compatible CSV. There is no need to connect a controller.
3. Join a common private Wi-Fi or hotspot. On the Mac, launch the [local app](http://127.0.0.1:4173/), open **KUKA run**, select the Mac’s private address and click **Start receiver → Download paired ZIP**. Keep this dialog open. Give that ZIP privately to the Windows teammate. Each ZIP contains a short-lived session credential. Do not publish or commit it.
4. Extract the ZIP on Windows into a writable folder. Double-click **Record.cmd** while the simulator is stopped at the beginning. Wait for the recorder to identify one simulator, then play its virtual program once. When the simulation finishes, press Enter in the recorder window if required. Confirm the recorded time range covers the intended movement.
5. The script saves a timestamped CSV beside itself and sends that capture to the Mac. The Mac shows the review. **Export review** includes the joint samples, timing, marker coordinates and flags. Store that file privately. Camera images are excluded.
6. **Test transfer.cmd** rehearses the transfer with saved data and consumes a pairing. Create and extract a fresh paired ZIP for the next capture. Closing the dialog or reaching ten minutes ends the receiver.

If the venue isolates Wi-Fi clients, transfer the CSV privately by USB. Use **KUKA run → Open CSV** on either laptop. The [unpaired Windows kit](https://fazio11.github.io/preflight-part-two/Preflight-Windows-CSV.zip) only saves locally. With the source checkout, run `python bridge/record.py` directly on Windows for the same result. A Windows environment that blocks scripts can still use the existing sample in a browser. Keep local security controls enabled.

## What is checked

- Only the time and A1 through A6 in the recording are used. Accepted headers are `t,A1,A2,A3,A4,A5,A6` or the team’s original format with `,X,Y,Z,A,B,C` appended. Provide seconds and degrees with strictly increasing times, 2–5,000 rows, at most 300 seconds and 2 MB. A still capture or time reset is rejected.
- Review checks sampled joint positions against the reference limits, estimates joint rate from adjacent samples, flags intervals above 100 ms, and checks approximate link clearances against a plane and a stationary hand or bottle marker. All thresholds are demo assumptions. A frame is a pose sample, not a guarantee about motion between samples.
- The reference visualisation uses **iisy 11 R1300** geometry, simplified links, a generic tool and tabletop. The supplied sample cell names an **iisy 6 with a Zimmer gripper**. Its tool, base, cell geometry and camera mapping have not been verified. Treat measurements as illustrative. Use iiQWorks.Sim itself for the supplied cell’s own simulation.
- Imported runs are read-only. Correct a program in the simulator and capture another run to compare. Automatic candidate generation is available for the synthetic scenarios only.

## Implementation

The Windows reader adapts the team's [pre-event sim_live.py](https://github.com/fakrulislam0085/Hack-the-Future/tree/7847b45/drafts/sim-kit), originally developed with Claude. It requests read-only access to the v1 simulator process image. It never imports robot programs or opens a physical controller connection. The optional receiver is available on the Mac server with OpenSSL and /usr/bin/zip. It uses a temporary HTTPS listener for one validated CSV. Only a paired sender has the certificate and bearer token. No machine clip, local AI endpoint or app server is exposed by that listener.

For a full loopback test run `BRIDGE_TEST=1 npm test`. For the Chrome workflow start a separate test server with `PREFLIGHT_LOOPBACK_TEST=1 PORT=4176 npm start`, then run `PREFLIGHT_LOOPBACK_TEST=1 CHROME_CHANNEL=chrome node tests/simulator.mjs http://127.0.0.1:4176/`. These tests exercise a saved capture. They cannot verify the Windows shared-memory interface on a Mac.
