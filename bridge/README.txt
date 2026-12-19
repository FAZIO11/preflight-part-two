PREFLIGHT  |  Windows simulator capture

1. Extract the entire ZIP to a writable folder. Install Python 3.9+ if needed.
2. For a rehearsal, run Test transfer.cmd. It uses an older team recording.
   It consumes a paired session. Download a new paired ZIP before a new run.
3. Open only one simulated robot in iiQWorks.Sim, with no controller connected.
   Look for PROGRAM > Simulation configuration > Execution Mode > Shared process
   image. Enable the simulator's v1 process image if available in your edition.
   Start at the beginning with the simulation stopped.
4. Double-click Record.cmd. When it reports a simulator, play the simulation
   once. At the end, press Enter in the recording window if still waiting.
5. A CSV is saved beside this file. If pair.json is present, the script also
   sends this recording once to the paired Mac. Keep that file private.
   If the transfer fails, move the CSV manually and open it in Preflight
   under KUKA run > Open CSV. Keep simulated cell data private.

Reads only the simulated process image. No robot connection, start, stop,
write-back or execution. Inspect the captured time span for missing motion.
The reference model and sample timestamps can differ from your cell.
Never rely on this review for a physical movement.
