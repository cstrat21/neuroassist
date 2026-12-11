# Sample recording: poor electrode contact (June 1, 2026)

Two short Cyton recordings (57 s and 35 s, 8 channels, 250 Hz) from the June 1 bench session, saved by the OpenBCI GUI in BrainFlow CSV format. The subject is a member of the project team.

**These recordings are not usable EEG.** Every channel spends 42–96% of the time railed, meaning pinned at the Cyton's ±187,500 µV ADC limit. That usually means the electrodes weren't making good skin contact. They're kept here as a test case for `eeg/quality_check.py`:

```bash
cd eeg
python quality_check.py ../data/sample_poor_contact_2026-06-01/*.csv --plot quality.png
```

The script marks all 8 channels as unusable in both files and exits with a non-zero status.

Two more things the report shows:

- **RMS and 60 Hz are only measured on clean stretches of at least 4 s.** Fp1, Fp2 and Fz never stay off the rail that long (their longest clean stretch is under 2 s), so they show "–".
- **The 60 Hz ratio on the other channels is about 0.0001.** That doesn't mean the signal is clean. The 1–40 Hz content is 5,000–13,000 µV RMS, when scalp EEG is about 10–50 µV, which is the amplifier saturating and recovering. Mains pickup is negligible next to that. Contact quality is the problem, not 60 Hz.

![Railed samples per channel and an example railed trace](../../docs/images/quality_check.png)

**File format:** tab-separated, no header. Column 0 is the sample index, columns 1–8 are EEG in µV (Cyton N1P–N8P: Fp1, Fp2, Fz, T3, T4, T5, T6, unused), columns 9–11 are the accelerometer, and column 22 is the Unix timestamp.

The OpenBCI GUI also wrote `.txt` copies of the same two recordings. They were removed as duplicates.
