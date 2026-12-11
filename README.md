# NeuroAssist

Prototype software for NeuroAssist, a modular EEG wearable for young people with Agenesis of the Corpus Callosum (ACC). Built for SCU BIOE 107 (Medical Device Product Development), spring 2026.

The demo streams live EEG from an OpenBCI Cyton board into a React web app.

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
| `web-app/` | React + Vite analyst/caregiver app. |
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
