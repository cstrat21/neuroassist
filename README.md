# NeuroAssist

Prototype software for NeuroAssist, a modular EEG wearable concept for young people (ages 6–20) with agenesis of the corpus callosum (ACC). Built for SCU BIOE 107 (Medical Device Product Development), spring 2026.

It streams live EEG from an OpenBCI Cyton into a React app with patient, caregiver and clinician views. It also computes band power and interhemispheric coherence, the EEG feature most directly linked to ACC.

**My role:** I designed and wrote all of the software in this repo: the EEG processing, the WebSocket bridge, the live viewer, the quality checks and the web app. The class project had a six-person team; everything in this repo is my work.

![Analyst view of the NeuroAssist web app, showing the event queue, 7-channel EEG, ML seizure flag, and interhemispheric coherence](docs/images/analyst-view.png)
*Analyst view in demo mode. "Connect Live EEG" replaces the EEG traces and coherence values with the live stream. The event queue and ML scores are always simulated (see below).*

<p>
  <img src="docs/images/patient-app.png" alt="Patient-facing Spark view with pet companion, brain-watch meter, battery and SOS button" height="360">
  <img src="docs/images/cap-render.jpg" alt="Concept render: sensor strip inside a baseball cap" height="180">
  <img src="docs/images/headband-render.jpg" alt="Concept render: modular EEG headband" height="180">
</p>

*On the left is the patient-facing "Spark" view. On the right are concept renders of the modular sensor strip in two carriers, a cap and a headband.*

```
Cyton ──USB dongle──▶ eeg/bridge.py ──ws://localhost:8765 (JSON, ~10 Hz)──▶ web-app (React)
                          │
                          └─ eeg/signal_processing.py   (shared with eeg/live_viewer.py)
```

## What's real and what's simulated

| Real (computed from the EEG stream) | Simulated (hard-coded for the demo) |
|---|---|
| 7-channel EEG acquisition via BrainFlow (Cyton or synthetic board) | Event queue: seizure/overload/communication events and their timestamps |
| Filtering: DC removal, 1–40 Hz bandpass, 60 Hz notch | "ML confidence" scores (e.g. 91%) and the seizure flag. **There is no trained seizure model.** |
| Alpha (8–13 Hz) and theta (4–7 Hz) band power (Welch PSD) | Temperature, sleep, heart rate and fNIRS traces |
| Interhemispheric alpha coherence for Fp1–Fp2, T3–T4, T5–T6 (Welch magnitude-squared coherence) | NLP / sarcasm alerts, trends, and appointment booking |
| Eyes-closed and cognitive-load flags (fixed thresholds, not calibrated) | Patient app meters (brain watch, energy, battery) |
| Signal-quality checks on recorded files | |

The literature figures shown in the app are real: Sirpal et al. 2019 for EEG+fNIRS seizure-detection performance, and Koeda et al. 1995 for reduced interhemispheric coherence in ACC. They describe those studies, not this prototype.

## What's here

| Path | What it is |
|---|---|
| `eeg/signal_processing.py` | Shared pipeline: filtering, Welch band power, Welch coherence, electrode montage. |
| `eeg/bridge.py` | Cyton → WebSocket bridge that feeds the web app. `--synthetic` runs without hardware. |
| `eeg/live_viewer.py` | Desktop matplotlib viewer: EEG traces, alpha/theta power, coherence. |
| `eeg/quality_check.py` | Flags railed, flat, noisy and mains-contaminated channels in a recording, with an optional summary plot. |
| `web-app/` | React + Vite app with three views: Spark (patient), Guardian (caregiver) and Analyst (clinician). |
| `data/sample_poor_contact_2026-06-01/` | Two bench recordings with bad electrode contact, kept as a test case for the quality check. |

## Running it

**EEG side** (Python 3.10+)

```bash
cd eeg
pip install -r requirements.txt

python bridge.py --synthetic                         # no hardware: BrainFlow's synthetic board
python bridge.py --port /dev/cu.usbserial-XXXXXXXX   # real Cyton (Mac: ls /dev/cu.*; Windows: COM4 etc.)

python live_viewer.py --synthetic                    # desktop viewer instead of the web app
python quality_check.py ../data/sample_poor_contact_2026-06-01/*.csv --plot quality.png
```

**Web app** (Node 20.19+ or 22.12+)

```bash
cd web-app
npm install
npm run dev
```

Open the URL Vite prints, then go to **Analyst → Connect Live EEG** while `bridge.py` is running.

**Montage:** Cyton N1P–N7P → Fp1, Fp2, Fz, T3, T4, T5, T6; BIAS → A1, SRB2 → A2. Set the dongle switch to GPIO 6.

## Data quality

The one recording session in this repo failed: every channel was railed 42–96% of the time, which means the electrodes weren't making good contact. `quality_check.py` exists to catch this before any features are computed.

![Railed samples per channel](docs/images/quality_check.png)

## Limitations and next steps

- No real seizure detection yet. A model would need labelled pediatric EEG (e.g. the CHB-MIT Scalp EEG Database) and validation far beyond a class project.
- Coherence on short windows is noisy, and the frontal pair (Fp1–Fp2) is sensitive to eye-movement artifacts. Real use would need artifact rejection and per-person baselines.
- fNIRS is not implemented in hardware. The app's fNIRS views are mockups.
- This is a class prototype, not a medical device, and it has not been validated for any clinical use.

## References

- Koeda T, Knyazeva M, Njiokiktjien C, et al. *The EEG in acallosal children. Coherence values in the resting state: left hemisphere compensatory mechanism?* Electroencephalogr Clin Neurophysiol. 1995;95(6):397–407. doi:10.1016/0013-4694(95)00171-9
- Sirpal P, Kassab A, Pouliot P, Nguyen DK, Lesage F. *fNIRS improves seizure detection in multimodal EEG-fNIRS recordings.* J Biomed Opt. 2019;24(5):051408. doi:10.1117/1.JBO.24.5.051408
