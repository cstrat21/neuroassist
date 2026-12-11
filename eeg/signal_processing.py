"""
Shared EEG signal processing for NeuroAssist.

Used by both the WebSocket bridge (bridge.py) and the desktop viewer
(live_viewer.py), so the web app and the viewer show the same numbers.

Pipeline per channel:
    1. Remove DC offset (constant detrend)
    2. 4th-order Butterworth bandpass, 1-40 Hz
    3. 4th-order Butterworth bandstop, 58-62 Hz (US mains)

Features:
    - Band power via Welch's method (alpha 8-13 Hz, theta 4-7 Hz)
    - Magnitude-squared coherence via Welch's method (scipy.signal.coherence),
      averaged over the alpha band, for homologous left/right electrode pairs
"""

import logging

import numpy as np
from scipy import signal
from brainflow.data_filter import DataFilter, DetrendOperations, FilterTypes
from brainflow.exit_codes import BrainFlowError

log = logging.getLogger(__name__)

SAMPLE_RATE = 250  # Cyton, Hz

# Electrode montage used throughout the project (Cyton channel -> 10-20 site).
# References: BIAS -> A1, SRB2 -> A2 (mastoids).
MONTAGE = {1: "Fp1", 2: "Fp2", 3: "Fz", 4: "T3", 5: "T4", 6: "T5", 7: "T6"}

# Homologous interhemispheric pairs (Cyton channel numbers).
COHERENCE_PAIRS = {"Fp1-Fp2": (1, 2), "T3-T4": (4, 5), "T5-T6": (6, 7)}

ALPHA = (8.0, 13.0)
THETA = (4.0, 7.0)


def preprocess(data, sample_rate=SAMPLE_RATE):
    """Detrend, bandpass 1-40 Hz and notch 60 Hz. Returns a filtered copy."""
    out = np.ascontiguousarray(data, dtype=np.float64).copy()
    try:
        DataFilter.detrend(out, DetrendOperations.CONSTANT.value)
        DataFilter.perform_bandpass(out, sample_rate, 1.0, 40.0, 4,
                                    FilterTypes.BUTTERWORTH.value, 0)
        DataFilter.perform_bandstop(out, sample_rate, 58.0, 62.0, 4,
                                    FilterTypes.BUTTERWORTH.value, 0)
    except BrainFlowError as e:
        # Usually means the window is too short for the filter order.
        log.warning("filtering skipped (%d samples): %s", len(out), e)
    return out


def _nperseg(n, sample_rate):
    # 2 s segments (0.5 Hz resolution) when there is enough data.
    return int(min(n, 2 * sample_rate))


def band_power(data, sample_rate=SAMPLE_RATE, band=ALPHA):
    """Mean power spectral density (uV^2/Hz) in a band, via Welch's method."""
    if len(data) < sample_rate:
        return 0.0
    f, pxx = signal.welch(data, fs=sample_rate, nperseg=_nperseg(len(data), sample_rate))
    mask = (f >= band[0]) & (f <= band[1])
    return float(pxx[mask].mean()) if mask.any() else 0.0


def band_coherence(a, b, sample_rate=SAMPLE_RATE, band=ALPHA):
    """
    Magnitude-squared coherence between two channels, averaged over a band.

    Uses Welch's method, so the estimate is averaged over overlapping
    segments. A single-FFT estimate is biased toward 1 because there is
    nothing to average over. Use at least ~4 s of data (several segments).
    """
    n = min(len(a), len(b))
    if n < 2 * sample_rate:
        return 0.0
    f, cxy = signal.coherence(a[:n], b[:n], fs=sample_rate,
                              nperseg=_nperseg(n, sample_rate) // 2)
    mask = (f >= band[0]) & (f <= band[1])
    return float(cxy[mask].mean()) if mask.any() else 0.0
