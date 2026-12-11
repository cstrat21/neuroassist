# NeuroAssist

Prototype software for NeuroAssist, a modular EEG wearable for young people with Agenesis of the Corpus Callosum (ACC). Built for SCU BIOE 107 (Medical Device Product Development), spring 2026.

The demo streams live EEG from an OpenBCI Cyton board into a React web app.

![Analyst view of the NeuroAssist web app, showing the event queue, 7-channel EEG, ML seizure flag, and interhemispheric coherence](docs/images/analyst-view.png)
*Analyst view, showing demo data. Click "Connect Live EEG" to switch to the live Cyton stream.*

<p>
  <img src="docs/images/patient-app.png" alt="Patient-facing Spark view with pet companion, brain-watch meter, battery and SOS button" height="360">
  <img src="docs/images/cap-render.jpg" alt="Concept render: sensor strip inside a baseball cap" height="180">
  <img src="docs/images/headband-render.jpg" alt="Concept render: modular EEG headband" height="180">
</p>

*On the left is the patient-facing "Spark" view. On the right are concept renders of the modular sensor strip in two carriers, a cap and a headband.*

```
Cyton board ──USB dongle──▶ eeg/na_bridge.py ──ws://localhost:8765──▶ web-app (React)
```

## What's here

| Path | What it is |
|---|---|
| `eeg/na_bridge.py` | Cyton → WebSocket bridge (newest version, June 1). 7 channels: Fp1, Fp2, Fz, T3, T4, T5, T6. 1–40 Hz bandpass + 60 Hz notch. |
| `eeg/neuroassist_bridge.py` | Longer, fully commented version of the same bridge. |
| `eeg/neuroassist_stream.py` | Standalone live EEG viewer (matplotlib), no web app needed. |
| `eeg/neuroassist_stream_v2.py` | Lab-ready analysis viewer: alpha/theta power, eyes-open vs. eyes-closed detection, interhemispheric coherence (Fp1–Fp2, T3–T4). |
| `web-app/` | React + Vite app with three views: Spark (patient), Guardian (caregiver), and Analyst (clinician). |
| `data/2026-06-01_session/` | Sample Cyton recording from June 1, 2026 (OpenBCI GUI raw + BrainFlow CSV, 8 ch, 250 Hz). |

## Running it

**EEG side**

```bash
cd eeg
pip install -r requirements.txt
# find your dongle's port: ls /dev/cu.*   (Mac)
# then edit SERIAL_PORT at the top of the script
python na_bridge.py
```

**Web app**

```bash
cd web-app
npm install
npm run dev
```

Open the local URL Vite prints and connect to live EEG from the analyst view.

## Notes

- `SERIAL_PORT` is hard-coded to `/dev/cu.usbserial-DP04W4GU`. Change it if you use a different dongle or computer.
- Before powering the board, set the dongle switch to GPIO 6.
- This is a class prototype. It is not a medical device and has not been validated for clinical use.
