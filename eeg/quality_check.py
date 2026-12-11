"""
Signal-quality check for OpenBCI Cyton recordings.

Flags the problems that make EEG unusable before any analysis is run:

  railed   - samples pinned at the ADC limit (+/-187,500 uV at gain 24).
             Almost always an electrode with no or poor skin contact.
  flat     - 1 s windows with essentially no variation that are not
             railed (dead channel or disconnected lead).
  noisy    - band-limited (1-40 Hz) RMS above a plausible scalp-EEG level,
             computed only on the samples that are not railed.
  mains    - 58-62 Hz power relative to 1-40 Hz power (60 Hz pickup).

Reads BrainFlow CSVs (tab-separated, no header) and OpenBCI GUI
"OpenBCI-RAW-*.txt" files.

Usage:
    python quality_check.py ../data/*/BrainFlow-RAW_*.csv
    python quality_check.py recording.csv --plot quality.png
"""

import argparse
import sys
from pathlib import Path

import numpy as np
from scipy import signal

from signal_processing import MONTAGE, SAMPLE_RATE

CYTON_RAIL_UV = 187_500.0      # full scale at the default gain of 24
RAIL_FRACTION = 0.98           # within 2% of full scale counts as railed
N_EEG = 8

# Pass/fail limits
MAX_RAILED_PCT = 5.0
MAX_FLAT_PCT = 5.0
MAX_RMS_UV = 100.0             # 1-40 Hz RMS; resting scalp EEG is ~10-50 uV
MAX_MAINS_RATIO = 1.0


def load_recording(path):
    """Return (n_samples, 8) array of EEG in microvolts."""
    path = Path(path)
    if path.suffix == ".csv":
        data = np.loadtxt(path, delimiter="\t")
        return data[:, 1:1 + N_EEG]
    # OpenBCI GUI text export: '%' header lines, then a column-name row.
    with open(path) as f:
        lines = [ln for ln in f if not ln.startswith("%")]
    rows = [ln.split(",")[1:1 + N_EEG] for ln in lines[1:] if ln.strip()]
    return np.array(rows, dtype=float)


def check_channel(x, fs=SAMPLE_RATE):
    railed = np.abs(x) >= RAIL_FRACTION * CYTON_RAIL_UV
    railed_pct = 100.0 * railed.mean()

    win = fs
    n_win = len(x) // win
    if n_win:
        segs = x[: n_win * win].reshape(n_win, win)
        seg_railed = railed[: n_win * win].reshape(n_win, win).any(axis=1)
        seg_flat = np.std(np.diff(segs, axis=1), axis=1) < 0.01
        # Count only windows that are flat for a reason other than railing.
        flat_pct = 100.0 * (seg_flat & ~seg_railed).mean()
    else:
        flat_pct = 0.0

    good = x[~railed]
    rms = mains = np.nan
    if len(good) >= 4 * fs:
        good = good - good.mean()
        sos = signal.butter(4, [1, 40], btype="bandpass", fs=fs, output="sos")
        rms = float(np.sqrt(np.mean(signal.sosfiltfilt(sos, good) ** 2)))
        f, pxx = signal.welch(good, fs=fs, nperseg=2 * fs)
        eeg_band = pxx[(f >= 1) & (f <= 40)].sum()
        mains = float(pxx[(f >= 58) & (f <= 62)].sum() / eeg_band) if eeg_band > 0 else np.nan

    problems = []
    if railed_pct > MAX_RAILED_PCT:
        problems.append("railed")
    if flat_pct > MAX_FLAT_PCT:
        problems.append("flat")
    if np.isfinite(rms) and rms > MAX_RMS_UV:
        problems.append("noisy")
    if np.isfinite(mains) and mains > MAX_MAINS_RATIO:
        problems.append("mains")
    if not np.isfinite(rms) and "railed" not in problems:
        problems.append("too short")
    return {"railed_pct": railed_pct, "flat_pct": flat_pct, "rms_uv": rms,
            "mains_ratio": mains, "status": "OK" if not problems else ",".join(problems)}


def check_recording(path):
    eeg = load_recording(path)
    results = {}
    for i in range(eeg.shape[1]):
        name = MONTAGE.get(i + 1, f"Ch{i + 1}")
        results[name] = check_channel(eeg[:, i])
    return eeg, results


def print_report(path, eeg, results):
    dur = eeg.shape[0] / SAMPLE_RATE
    print(f"\n{Path(path).name}  ({eeg.shape[0]} samples, {dur:.1f} s)")
    print(f"  {'channel':<8}{'railed %':>9}{'flat %':>8}{'RMS uV':>9}{'60Hz/EEG':>10}  status")
    for name, r in results.items():
        rms = f"{r['rms_uv']:.1f}" if np.isfinite(r["rms_uv"]) else "-"
        mains = f"{r['mains_ratio']:.2f}" if np.isfinite(r["mains_ratio"]) else "-"
        print(f"  {name:<8}{r['railed_pct']:>9.1f}{r['flat_pct']:>8.1f}{rms:>9}{mains:>10}  {r['status']}")
    n_ok = sum(r["status"] == "OK" for r in results.values())
    print(f"  -> {n_ok}/{len(results)} channels usable")
    return n_ok


def plot_report(recordings, out):
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(11, 4))

    names = list(next(iter(recordings.values()))[1].keys())
    x = np.arange(len(names))
    width = 0.8 / len(recordings)
    for k, (path, (_, res)) in enumerate(recordings.items()):
        ax1.bar(x + k * width - 0.4 + width / 2, [res[n]["railed_pct"] for n in names],
                width, label=Path(path).stem)
    ax1.axhline(MAX_RAILED_PCT, linestyle="--", color="k", linewidth=1)
    ax1.set_xticks(x)
    ax1.set_xticklabels(names)
    ax1.set_ylabel("% of samples railed")
    ax1.set_ylim(0, 100)
    ax1.set_title("Railed samples per channel")
    ax1.legend(fontsize=8)

    path, (eeg, res) = next(iter(recordings.items()))
    worst = int(np.argmax([res[n]["railed_pct"] for n in names]))
    seg = eeg[: 10 * SAMPLE_RATE, worst]
    t = np.arange(len(seg)) / SAMPLE_RATE
    ax2.plot(t, seg / 1000)
    ax2.axhline(CYTON_RAIL_UV / 1000, linestyle="--", color="k", linewidth=1)
    ax2.axhline(-CYTON_RAIL_UV / 1000, linestyle="--", color="k", linewidth=1)
    ax2.set_xlabel("time (s)")
    ax2.set_ylabel("raw signal (mV)")
    ax2.set_title(f"{names[worst]}, first 10 s (dashed = ADC limit)")

    fig.tight_layout()
    fig.savefig(out, dpi=120)
    print(f"\nsaved {out}")


def main():
    ap = argparse.ArgumentParser(description="Signal-quality check for Cyton recordings")
    ap.add_argument("files", nargs="+")
    ap.add_argument("--plot", help="save a summary figure to this path")
    args = ap.parse_args()

    recordings = {}
    total_ok = 0
    for f in args.files:
        eeg, res = check_recording(f)
        total_ok += print_report(f, eeg, res)
        recordings[f] = (eeg, res)
    if args.plot:
        plot_report(recordings, args.plot)
    # Non-zero exit if nothing is usable, so this can gate a pipeline.
    sys.exit(0 if total_ok else 1)


if __name__ == "__main__":
    main()
