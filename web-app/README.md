# NeuroAssist web app

React + Vite front end with three views:

- **Spark**: patient-facing (ages 6–20). Calm-state meter, SOS button, mood log, pet companion.
- **Guardian**: caregiver alerts and the seizure-response flow.
- **Analyst**: clinician review, with an event queue, EEG/fNIRS/NLP tabs, coherence, and notes.

```bash
npm install
npm run dev
```

With `../eeg/bridge.py` running, go to **Analyst → Connect Live EEG** to replace the plotted EEG and the coherence values with the live stream. Everything else in the app is simulated (see the top-level README).
