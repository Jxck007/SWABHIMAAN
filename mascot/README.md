# WORK-IN-PROGRESS PROTOTYPE — SWABHIMAAN mascot

This is not a production asset. `verified/` holds the exact RML and generated artwork used for the existing watermarked `mascot-rig.riv` and `mascot-prototype.mp4`. The Rive CLI reported no scripts to sign, so the exported file is unsigned. `latest/` preserves newer, unexported RML with additional controls; it is not the source of the checked-in export. `assets/approved-master.png` is the immutable approved visual reference. Generated layers differ from it.

Requirements: Rive CLI 1.14.1, Node.js, npm and FFmpeg. From this directory, set `RIVE_CLI` to the executable if it is not on PATH.

```sh
${RIVE_CLI:-rive} verified --verify --format=json
${RIVE_CLI:-rive} latest --verify --format=json
${RIVE_CLI:-rive} verified --screenshot=verified/still.png --advance=1
./render-preview.sh
```

`render-preview.sh` captures source-scene frames and writes `preview.mp4`; it does not test the exported runtime. To export a new local `.riv`, sign in to Rive interactively and run `${RIVE_CLI:-rive} latest --publish=local --format=json`. Local export uses Rive's service and may be watermarked. Do not use web publishing. This creates a new file in `latest/build/`; it does not replace `verified/mascot-rig.riv`.

For logic-only runtime checks:

```sh
cd runtime
npm ci --ignore-scripts
node timeline-check.mjs ../verified/mascot-rig.riv
node check.mjs ../verified/mascot-rig.riv MascotStateMachine
```

The official WASM runtime loads the export and plays the Wave timeline directly. The state-machine check currently fails: it observes Idle → Wave but not return to Idle. The harness intentionally skips embedded-image decoding and does not verify visual playback. Rive CLI source-scene captures have observed Wave returning to Idle.

The latest RML contains additional named triggers, but it has not been exported or independently runtime-tested. Remaining work: faithful artwork reconstruction and clean edges, denser seamless arm mesh, separate pupils and facial controls, complete/refine all poses and transitions, remove success-pose leaf clipping, validate an actual React Native runtime and visually review on light/dark mobile-sized backgrounds. The Rive Editor was unavailable in the previous environment. Do not integrate this prototype as final onboarding artwork.
