"""
NeuroAssist live viewer: real-time EEG and features from an OpenBCI Cyton.

Desktop (matplotlib) counterpart to the web app's Analyst view. It shows:
  - filtered EEG traces (1-40 Hz bandpass, 60 Hz notch)
  - alpha (8-13 Hz) band power per channel, with a simple eyes-open /
    eyes-closed indicator (alpha rises when the eyes close)
  - frontal theta (4-7 Hz) power as a rough cognitive-load indicator
  - interhemispheric alpha coherence for homologous pairs (Fp1-Fp2, T3-T4)

Why coherence: interhemispheric EEG coherence is reduced in people with
agenesis of the corpus callosum (ACC), the project's target population
(Koeda et al., 1995, Electroencephalogr Clin Neurophysiol 95(6):397-407,
PMID 8536568). This viewer computes it so recordings can be compared
against a baseline. It is not a diagnostic measure.

Montage (Cyton N1P-N7P): Fp1, Fp2, Fz, T3, T4, T5, T6; BIAS -> A1, SRB2 -> A2.

Usage:
    python live_viewer.py --port /dev/cu.usbserial-XXXX
    python live_viewer.py --synthetic            # no hardware needed
    python live_viewer.py --port COM4 --channels 1 2 3 4 5 6 7
"""

import argparse
import logging
import time

import numpy as np
import matplotlib.pyplot as plt
import matplotlib.animation as animation
from brainflow.board_shim import BoardShim, BrainFlowInputParams, BoardIds

from signal_processing import (ALPHA, THETA, MONTAGE, SAMPLE_RATE,
                               band_coherence, band_power, preprocess)

log = logging.getLogger("live_viewer")

WINDOW_SECONDS = 5                  # seconds of signal shown
CHANNELS_TO_SHOW = [1, 2, 3, 4, 5]  # overridden by --channels
COHERENCE_PAIRS = [(1, 2), (4, 5)]  # Fp1-Fp2, T3-T4

# Demo thresholds on mean band PSD (uV^2/Hz); not calibrated per person.
EYES_CLOSED_ALPHA, SOME_ALPHA = 20.0, 8.0
HIGH_LOAD_THETA, MODERATE_THETA = 25.0, 10.0
CHANNEL_LABELS = MONTAGE
SERIAL_PORT = None
BOARD_ID = BoardIds.CYTON_BOARD.value


def process_channel(data, sample_rate):
    return preprocess(data, sample_rate)


def interhemispheric_coherence(left, right, sample_rate):
    return band_coherence(left, right, sample_rate, ALPHA)


# ──────────────────────────────────────────────────────────────────
# BOARD SETUP
# ──────────────────────────────────────────────────────────────────

def connect_board():
    BoardShim.enable_dev_board_logger()
    params = BrainFlowInputParams()
    params.serial_port = SERIAL_PORT or ""
    board = BoardShim(BOARD_ID, params)
    board.prepare_session()
    board.start_stream()
    print(f"\n✓ Connected: {SERIAL_PORT or 'synthetic board'}")
    print(f"✓ Streaming at {SAMPLE_RATE} Hz")
    print(f"✓ Showing {len(CHANNELS_TO_SHOW)} channels")
    print("\n→ Close your eyes to see alpha waves appear")
    print("→ Count backwards by 3s from 300 to see theta rise")
    print("→ Press Ctrl+C to stop cleanly\n")
    time.sleep(2)
    return board


def disconnect_board(board):
    board.stop_stream()
    board.release_session()
    print("\n✓ Board disconnected cleanly.")


# ──────────────────────────────────────────────────────────────────
# LIVE VISUALISATION
# ──────────────────────────────────────────────────────────────────

def run_live_plot(board):
    n_ch = len(CHANNELS_TO_SHOW)
    window_samples = WINDOW_SECONDS * SAMPLE_RATE
    eeg_channels = BoardShim.get_eeg_channels(BOARD_ID)

    # Figure: EEG traces + alpha bars + theta bar + coherence bar
    fig = plt.figure(figsize=(14, 9), facecolor='#0D1117')
    fig.suptitle('NeuroAssist — Live EEG  |  Cyton Board',
                 color='#00E5A0', fontsize=13, fontweight='bold', y=0.98)

    n_metric_rows = 3  # alpha, theta, coherence
    gs = fig.add_gridspec(
        n_ch + n_metric_rows, 1, hspace=0.45,
        left=0.09, right=0.96, top=0.94, bottom=0.05
    )

    colors = ['#00E5A0', '#4FC3F7', '#FFB74D', '#F06292',
              '#CE93D8', '#80CBC4', '#FFF176', '#FFAB91']

    x_data = np.linspace(-WINDOW_SECONDS, 0, window_samples)
    eeg_axes, eeg_lines = [], []

    # ── EEG trace panels ──
    for i, ch in enumerate(CHANNELS_TO_SHOW):
        ax = fig.add_subplot(gs[i])
        ax.set_facecolor('#0D1117')
        for spine in ['top', 'right']:
            ax.spines[spine].set_visible(False)
        for spine in ['bottom', 'left']:
            ax.spines[spine].set_color('#222')
        ax.tick_params(colors='#555', labelsize=7)
        ax.set_ylabel(CHANNEL_LABELS.get(ch, f'Ch{ch}'),
                      color=colors[i % len(colors)], fontsize=8, labelpad=4)
        ax.set_xlim(-WINDOW_SECONDS, 0)
        ax.set_ylim(-150, 150)
        ax.axhline(0, color='#1a1a1a', linewidth=0.5)
        if i < n_ch - 1:
            ax.set_xticklabels([])
        else:
            ax.set_xlabel('seconds', color='#555', fontsize=7)
        line, = ax.plot(x_data, np.zeros(window_samples),
                        color=colors[i % len(colors)], linewidth=0.8, alpha=0.9)
        eeg_axes.append(ax)
        eeg_lines.append(line)

    # ── Alpha power bar ──
    ax_alpha = fig.add_subplot(gs[n_ch])
    ax_alpha.set_facecolor('#0D1117')
    for spine in ['top', 'right']:
        ax_alpha.spines[spine].set_visible(False)
    for spine in ['bottom', 'left']:
        ax_alpha.spines[spine].set_color('#222')
    ax_alpha.tick_params(colors='#555', labelsize=7)
    ax_alpha.set_ylabel('α PSD\n8-13 Hz\n(µV²/Hz)', color='#00E5A0', fontsize=7)
    bar_labels = [CHANNEL_LABELS.get(ch, f'Ch{ch}').split(' ')[0]
                  for ch in CHANNELS_TO_SHOW]
    alpha_bars = ax_alpha.bar(bar_labels, np.zeros(n_ch),
                              color=[colors[i % len(colors)] for i in range(n_ch)],
                              alpha=0.75, edgecolor='none')
    ax_alpha.set_ylim(0, 50)
    eye_text = ax_alpha.text(0.98, 0.85, '', transform=ax_alpha.transAxes,
                             ha='right', color='#00E5A0', fontsize=8, fontweight='bold')

    # ── Theta power bar ──
    ax_theta = fig.add_subplot(gs[n_ch + 1])
    ax_theta.set_facecolor('#0D1117')
    for spine in ['top', 'right']:
        ax_theta.spines[spine].set_visible(False)
    for spine in ['bottom', 'left']:
        ax_theta.spines[spine].set_color('#222')
    ax_theta.tick_params(colors='#555', labelsize=7)
    ax_theta.set_ylabel('θ PSD\n4-7 Hz\n(µV²/Hz)', color='#FFB74D', fontsize=7)
    theta_bars = ax_theta.bar(bar_labels, np.zeros(n_ch),
                              color='#FFB74D', alpha=0.65, edgecolor='none')
    ax_theta.set_ylim(0, 50)
    load_text = ax_theta.text(0.98, 0.85, '', transform=ax_theta.transAxes,
                              ha='right', color='#FFB74D', fontsize=8, fontweight='bold')

    # ── Interhemispheric coherence bar ──
    ax_coh = fig.add_subplot(gs[n_ch + 2])
    ax_coh.set_facecolor('#0D1117')
    for spine in ['top', 'right']:
        ax_coh.spines[spine].set_visible(False)
    for spine in ['bottom', 'left']:
        ax_coh.spines[spine].set_color('#222')
    ax_coh.tick_params(colors='#555', labelsize=7)
    ax_coh.set_ylabel('α coherence\n(Welch)', color='#CE93D8', fontsize=7)
    coh_labels = [f'{MONTAGE[a]}-{MONTAGE[b]}' for a, b in COHERENCE_PAIRS]
    coh_bars = ax_coh.bar(coh_labels, np.zeros(len(COHERENCE_PAIRS)),
                          color='#CE93D8', alpha=0.65, edgecolor='none')
    ax_coh.set_ylim(0, 1.0)
    ax_coh.axhline(0.4, color='#444', linewidth=0.5, linestyle='--')
    ax_coh.text(len(COHERENCE_PAIRS) - 0.5, 0.42, 'reference 0.4',
                color='#444', fontsize=6)
    ax_coh.text(0.98, 0.85, 'lower in ACC brains',
                           transform=ax_coh.transAxes, ha='right',
                           color='#CE93D8', fontsize=7)

    # Status bar
    status_text = fig.text(0.5, 0.005, 'Status: connecting...',
                           ha='center', color='#555', fontsize=8)

    # ── Animation update ──
    def update(frame):
        try:
            raw = board.get_current_board_data(window_samples)
            if raw.shape[1] < 10:
                status_text.set_text('Status: waiting for data — check board power + dongle')
                return eeg_lines + list(alpha_bars) + list(theta_bars) + list(coh_bars)

            processed_channels = {}
            alpha_powers, theta_powers = [], []

            for i, ch_idx in enumerate(CHANNELS_TO_SHOW):
                if ch_idx - 1 >= len(eeg_channels):
                    continue
                ch_data = raw[eeg_channels[ch_idx - 1]].copy()
                if len(ch_data) < window_samples:
                    ch_data = np.pad(ch_data, (window_samples - len(ch_data), 0))
                else:
                    ch_data = ch_data[-window_samples:]

                ch_proc = process_channel(ch_data, SAMPLE_RATE)

                processed_channels[ch_idx] = ch_proc
                eeg_lines[i].set_ydata(ch_proc)

                amp = np.percentile(np.abs(ch_proc), 95)
                if amp > 5:
                    scale = max(amp * 1.5, 30)
                    eeg_axes[i].set_ylim(-scale, scale)

                alpha_powers.append(band_power(ch_proc, SAMPLE_RATE, ALPHA))
                theta_powers.append(band_power(ch_proc, SAMPLE_RATE, THETA))

            # Alpha bars
            if alpha_powers:
                max_a = max(max(alpha_powers), 1.0)
                ax_alpha.set_ylim(0, max_a * 1.3)
                for bar, p in zip(alpha_bars, alpha_powers):
                    bar.set_height(p)
                mean_alpha = np.mean(alpha_powers)
                if mean_alpha > EYES_CLOSED_ALPHA:
                    eye_text.set_text('👁 EYES CLOSED — alpha elevated')
                elif mean_alpha > SOME_ALPHA:
                    eye_text.set_text('try closing your eyes')
                else:
                    eye_text.set_text('eyes open / signal acquiring')

            # Theta bars
            if theta_powers:
                max_t = max(max(theta_powers), 1.0)
                ax_theta.set_ylim(0, max_t * 1.3)
                for bar, p in zip(theta_bars, theta_powers):
                    bar.set_height(p)
                mean_theta = np.mean(theta_powers)
                if mean_theta > HIGH_LOAD_THETA:
                    load_text.set_text('⚡ HIGH COGNITIVE LOAD')
                elif mean_theta > MODERATE_THETA:
                    load_text.set_text('moderate load')
                else:
                    load_text.set_text('low load / resting')

            # Interhemispheric coherence
            for bi, (ch_l, ch_r) in enumerate(COHERENCE_PAIRS):
                if ch_l in processed_channels and ch_r in processed_channels:
                    coh = interhemispheric_coherence(
                        processed_channels[ch_l],
                        processed_channels[ch_r],
                        SAMPLE_RATE
                    )
                    coh_bars[bi].set_height(coh)
                    # Colour code: high coherence = green, low = red
                    color = '#00E5A0' if coh > 0.4 else '#F06292'
                    coh_bars[bi].set_color(color)

            status_text.set_text(
                f'Status: streaming  |  {SAMPLE_RATE} Hz  |  '
                f'{len(CHANNELS_TO_SHOW)} channels  |  '
                f'α={np.mean(alpha_powers):.0f}  θ={np.mean(theta_powers):.0f}'
            )

        except Exception as e:  # keep the window alive; surface the error
            log.exception("update failed")
            status_text.set_text(f'Error: {str(e)[:80]}')

        return eeg_lines + list(alpha_bars) + list(theta_bars) + list(coh_bars)

    ani = animation.FuncAnimation(
        fig, update, interval=50, blit=False, cache_frame_data=False
    )
    plt.show()
    return ani


# ──────────────────────────────────────────────────────────────────
# MAIN
# ──────────────────────────────────────────────────────────────────

def main():
    global SERIAL_PORT, BOARD_ID, CHANNELS_TO_SHOW
    ap = argparse.ArgumentParser(description="NeuroAssist live EEG viewer")
    src = ap.add_mutually_exclusive_group(required=True)
    src.add_argument("--port", help="Cyton dongle serial port, e.g. /dev/cu.usbserial-XXXX or COM4")
    src.add_argument("--synthetic", action="store_true", help="use BrainFlow's synthetic board")
    ap.add_argument("--channels", type=int, nargs="+", default=CHANNELS_TO_SHOW,
                    help="Cyton channels to plot (1-7, see montage)")
    args = ap.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")

    if args.synthetic:
        BOARD_ID = BoardIds.SYNTHETIC_BOARD.value
    else:
        SERIAL_PORT = args.port
    CHANNELS_TO_SHOW = args.channels

    board = None
    try:
        board = connect_board()
        run_live_plot(board)
    except KeyboardInterrupt:
        print("\nStopped by user.")
    except Exception:
        log.exception("could not start the viewer")
        print("Check: dongle plugged in, board on (blue LED), dongle switch on GPIO 6,")
        print("and the port (Mac/Linux: ls /dev/cu.*   Windows: Device Manager -> Ports).")
    finally:
        if board and board.is_prepared():
            disconnect_board(board)


if __name__ == '__main__':
    main()
