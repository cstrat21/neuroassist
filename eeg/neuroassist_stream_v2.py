"""
╔══════════════════════════════════════════════════════════════════╗
║         NeuroAssist — OpenBCI Cyton EEG Streaming Script         ║
║                    Lab-Ready Version v2                          ║
╚══════════════════════════════════════════════════════════════════╝

WHO THIS IS FOR
---------------
Christie Stratman, SCU BIOE 107, NeuroAssist team.
Run this the first time you sit down with the Cyton in the lab.

WHAT THIS SCRIPT DOES
----------------------
1. Connects to the OpenBCI Cyton board via USB dongle
2. Streams live EEG from up to 4 channels simultaneously
3. Applies real-time signal filtering (bandpass + notch)
4. Plots filtered EEG signal in a scrolling window
5. Computes and displays alpha power (8-13 Hz) per channel
   — this is the number that goes up when you close your eyes
6. Detects eyes-open vs. eyes-closed state automatically
7. Computes theta power (4-7 Hz) — rises with cognitive load
8. Shows interhemispheric coherence between Fp1-Fp2 and T3-T4
   — this is the key biomarker for ACC (reduced in ACC brains)

WHY THESE SPECIFIC FEATURES
-----------------------------
Alpha (8-13 Hz): Primary demo signal. Universally present in
neurotypical brains. Close eyes → alpha appears. Open → disappears.
This is your week-10 demo moment.

Theta (4-7 Hz) at frontal electrodes (Fp1, Fp2, Fz): Rises with
cognitive load / working memory demand. Run the N-back test below
to demonstrate this.

Interhemispheric coherence (Fp1-Fp2, T3-T4): Measures how
synchronised the two hemispheres are. Reduced in ACC brains vs
neurotypical. Computing this now means when you eventually test
on an ACC participant, you have a baseline to compare against.
Literature: interhemispheric coherence lower in ACC subjects than
controls for most brain regions (Lessard et al., 1992, PubMed
PMID: 8467828).

──────────────────────────────────────────────────────────────────
BEFORE YOUR FIRST LAB SESSION — DO THIS ON YOUR LAPTOP NOW
──────────────────────────────────────────────────────────────────
Run this in Terminal (Mac/Linux) or Command Prompt (Windows):

    pip install brainflow numpy matplotlib scipy

That is all you need. Takes 2-5 minutes.

──────────────────────────────────────────────────────────────────
IN THE LAB — STEP BY STEP
──────────────────────────────────────────────────────────────────
Step 1: Find your serial port
  Mac/Linux: Open Terminal, run:   ls /dev/cu.*
             Look for something like: /dev/cu.usbserial-DM00D9AD
  Windows:   Open Device Manager → Ports (COM & LPT)
             Look for: COM3, COM4, COM5 etc.

Step 2: Update SERIAL_PORT below with your port string

Step 3: Turn on the Cyton board
  - Small switch on the board — push toward the "PC" label
  - Blue LED should blink / be steady
  - If no LED: check battery charge (comes with a charger)

Step 4: Plug in the USB dongle (the little USB stick that came
        with the board) into the laptop

Step 5: Put the electrodes on your head
  Start simple: just Fp1 and Fp2 on your forehead.
  Fp1 = left side of forehead, about 1/3 of the way back
  Fp2 = right side of forehead, mirrored
  Hold them with your fingers or use medical tape for a test.
  Don't worry about the other channels yet.

Step 6: Run this script:   python neuroassist_stream_v2.py

Step 7: Look at the plot. You should see a wavy line.
  - Close your eyes for 10 seconds
  - Watch the ALPHA bar in the bottom panel go UP
  - Open your eyes
  - Watch it go DOWN
  That is your brain. That is the demo.

──────────────────────────────────────────────────────────────────
TEST PROTOCOL — run these in order
──────────────────────────────────────────────────────────────────
Test 1 — Alpha eyes open/closed (5 min)
  Purpose: Validate signal quality and prove alpha detection works
  Do: Close eyes 15s, open 15s, repeat 5 times
  Look for: Alpha power clearly higher with eyes closed

Test 2 — N-back cognitive load (10 min)
  Purpose: Validate theta/cognitive load detection on neurotypical brain
  Do: Count backwards from 300 by 3s (300, 297, 294...) for 2 min
      Then sit quietly for 2 min. Repeat 2x.
  Look for: Theta power at Fz/Fp1/Fp2 higher during counting

Test 3 — Motion artifact characterisation (5 min)
  Purpose: Document how movement affects signal
  Do: Stay still 1 min → nod head slowly 1 min → walk around 1 min
  Look for: Which channels are most affected and at what intensity
  Why: You need an IMU (accelerometer) in the final device to flag
       movement-contaminated segments. The literature shows motion
       artifact is the main source of false alarms in wearable seizure
       detection (Ingolfsson et al. 2024, PMC10844293).

Test 4 — Electrode contact quality (5 min)
  Purpose: Validate that silicone gel pads improve signal
  Do: Press electrode firmly with no gel → with gel pad → compare
  Look for: RMS noise reduction with gel pad in place

──────────────────────────────────────────────────────────────────
TROUBLESHOOTING (read this before you go to the lab)
──────────────────────────────────────────────────────────────────
Problem: "Cannot find module brainflow"
Fix: Run  pip install brainflow  in your terminal first

Problem: Board not found / connection error
Fix 1: Is the USB dongle plugged in? (not the board's USB — the
        little dongle that came with the board)
Fix 2: Is the SERIAL_PORT correct? Run ls /dev/cu.* (Mac/Linux)
        or check Device Manager (Windows) to find the right port
Fix 3: Is the board powered on? (Blue LED should be visible)
Fix 4: Try a different USB port on your laptop
Fix 5: On Mac, you may need to allow the driver in System
        Preferences → Security & Privacy

Problem: Signal is completely flat
Fix 1: The electrodes are not making skin contact — press harder
Fix 2: Check that the snap connectors are actually snapped in
Fix 3: Make sure the board is in streaming mode (it starts
        streaming automatically when you run the script)

Problem: Signal is a solid wall of noise / huge amplitude
Fix 1: 60Hz power line noise — the notch filter should handle
        this but check you're running the filtered version
Fix 2: Electrode is near a power cable or monitor — move away
Fix 3: Electrode contact is intermittent — tape it more securely

Problem: Signal looks OK but alpha doesn't change with eyes
Fix 1: Eyes need to be fully, relaxedly closed — not squinted
Fix 2: Wait 5-10 seconds after closing before looking at the bar
        — the alpha response takes a few seconds to build
Fix 3: Try a different channel — T3/T4 also show alpha

Problem: ImportError for matplotlib or numpy
Fix: pip install matplotlib numpy scipy

Problem: Permission denied on serial port (Linux/Mac)
Fix: sudo chmod 666 /dev/cu.usbserial-XXXXX
     or add yourself to the dialout group:
     sudo usermod -a -G dialout $USER  (then log out and back in)

──────────────────────────────────────────────────────────────────
ELECTRODE PLACEMENT REFERENCE (10-20 system)
──────────────────────────────────────────────────────────────────
Channel 1 → Fp1  Left prefrontal cortex
            ACC alpha coherence, executive function, fNIRS slot
            Location: left forehead, ~1/3 from midline

Channel 2 → Fp2  Right prefrontal cortex
            ACC alpha coherence, fNIRS slot
            Location: right forehead, mirrored from Fp1

Channel 3 → Fz   Frontal midline
            Interhemispheric coherence axis, cognitive load theta
            Location: midline of forehead, slightly back

Channel 4 → T3   Left temporal lobe
            Language comprehension, emotion
            Location: left side of head, above the ear

Channel 5 → T4   Right temporal lobe
            Language comprehension, emotion
            Location: right side of head, above the ear

Channel 6 → T5   Left temporoparietal junction (TPJ)
            Social cognition, theory of mind, sarcasm detection
            Location: left side, behind T3 toward back of head

Channel 7 → T6   Right TPJ
            Social cognition, theory of mind
            Location: right side, mirrored from T5

Ref → A1, A2  Mastoid processes (bony bump behind each ear)
              Reference electrodes — required for clean signal

WHY THESE POSITIONS FOR ACC
-----------------------------
ACC brains show reduced interhemispheric EEG coherence between
homologous prefrontal, frontal, central, and parietal electrode
pairs — the occipital cortex is least affected (Lessard 1992).
This means measuring Fp1-Fp2 coherence is the most sensitive
indicator of ACC-specific neural differences available to a
surface EEG device.

For seizure detection in ACC: seizures cannot spread through
the corpus callosum (it doesn't exist in complete ACC), so they
spread through the anterior commissure instead — a frontal
pathway. Fp1/Fp2 are therefore especially important for ACC
seizure monitoring, unlike in typical epilepsy where temporal
electrodes are often most critical.
"""

import time
import numpy as np
import matplotlib.pyplot as plt
import matplotlib.animation as animation
from brainflow.board_shim import BoardShim, BrainFlowInputParams, BoardIds
from brainflow.data_filter import DataFilter, FilterTypes, DetrendOperations

# ──────────────────────────────────────────────────────────────────
# CONFIGURATION — EDIT THIS SECTION BEFORE RUNNING
# ──────────────────────────────────────────────────────────────────

SERIAL_PORT = '/dev/cu.usbserial-DM03H129'
# Mac/Linux example: '/dev/cu.usbserial-DM00D9AD'
# Windows example:   'COM4'
# Linux example:     '/dev/ttyUSB0'
# To find your port:
#   Mac/Linux: open Terminal, run:  ls /dev/cu.*
#   Windows:   Device Manager → Ports

BOARD_ID = BoardIds.CYTON_BOARD.value   # Cyton = 0, Ganglion = 1

SAMPLE_RATE = 250        # Cyton: 250 Hz (do not change)
WINDOW_SECONDS = 5       # seconds of signal to show in plot
CHANNELS_TO_SHOW = [1, 2, 3, 4]    # start with these 4 channels
                                    # 1=Fp1, 2=Fp2, 3=T3/Fz, 4=T4
                                    # change to [1,2,3,4,5,6,7] for all 7

CHANNEL_LABELS = {
    1: 'Fp1 (L prefrontal)',
    2: 'Fp2 (R prefrontal)',
    3: 'T3 / Fz (L temporal / frontal midline)',
    4: 'T4 (R temporal)',
    5: 'T5 (L TPJ)',
    6: 'T6 (R TPJ)',
    7: 'Fz (frontal midline)',
    8: 'Cz (central — optional)',
}

COHERENCE_PAIRS = [(1, 2), (3, 4)]   # Fp1-Fp2 and T3-T4
# These are the interhemispheric pairs most reduced in ACC brains
# Computing them now gives you a baseline for future ACC comparison

# ──────────────────────────────────────────────────────────────────
# BOARD SETUP
# ──────────────────────────────────────────────────────────────────

def connect_board():
    BoardShim.enable_dev_board_logger()
    params = BrainFlowInputParams()
    params.serial_port = SERIAL_PORT
    board = BoardShim(BOARD_ID, params)
    board.prepare_session()
    board.start_stream()
    print(f"\n✓ Cyton connected on {SERIAL_PORT}")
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
# SIGNAL PROCESSING
# ──────────────────────────────────────────────────────────────────

def process_channel(data, sample_rate):
    """
    Standard EEG signal processing pipeline:
    1. Remove DC offset (detrend)
    2. Bandpass 1-40 Hz (removes slow drift + high-freq noise)
    3. Notch at 60 Hz (removes US power line interference)
    
    Why 1-40 Hz? The main EEG frequency bands we care about are:
    - Delta (0.5-4 Hz): deep sleep
    - Theta (4-7 Hz): cognitive load, working memory
    - Alpha (8-13 Hz): relaxed/idle state, eyes closed
    - Beta (13-30 Hz): active thinking, motor planning
    - Gamma (30-100 Hz): higher cognitive functions
    Cutting at 40 Hz keeps all of these while removing EMG artifact.
    """
    processed = data.copy()
    DataFilter.detrend(processed, DetrendOperations.CONSTANT.value)
    DataFilter.perform_bandpass(
        processed, sample_rate,
        start_freq=1.0, stop_freq=40.0,
        order=4, filter_type=FilterTypes.BUTTERWORTH.value, ripple=0
    )
    DataFilter.perform_bandstop(
        processed, sample_rate,
        start_freq=58.0, stop_freq=62.0,
        order=4, filter_type=FilterTypes.BUTTERWORTH.value, ripple=0
    )
    return processed


def band_power(data, sample_rate, low_hz, high_hz):
    """Compute mean power in a frequency band using FFT."""
    if len(data) < sample_rate:
        return 0.0
    fft_vals = np.abs(np.fft.rfft(data))
    fft_freq = np.fft.rfftfreq(len(data), 1.0 / sample_rate)
    mask = (fft_freq >= low_hz) & (fft_freq <= high_hz)
    return float(np.mean(fft_vals[mask] ** 2))


def interhemispheric_coherence(data_left, data_right, sample_rate):
    """
    Compute coherence between two channels in the alpha band (8-13 Hz).
    
    Coherence = |cross-spectrum|^2 / (power_left * power_right)
    Range: 0 (no relationship) to 1 (perfectly synchronised)
    
    In neurotypical brains: Fp1-Fp2 coherence is typically 0.4-0.8
    In ACC brains: significantly lower — this is the key biomarker
    
    Reference: Lessard et al. 1992, PMID 8467828
    """
    if len(data_left) < sample_rate or len(data_right) < sample_rate:
        return 0.0
    n = min(len(data_left), len(data_right))
    left = data_left[:n]
    right = data_right[:n]
    fft_left = np.fft.rfft(left)
    fft_right = np.fft.rfft(right)
    fft_freq = np.fft.rfftfreq(n, 1.0 / sample_rate)
    alpha_mask = (fft_freq >= 8) & (fft_freq <= 13)
    cross = fft_left[alpha_mask] * np.conj(fft_right[alpha_mask])
    power_l = np.abs(fft_left[alpha_mask]) ** 2
    power_r = np.abs(fft_right[alpha_mask]) ** 2
    denom = np.sqrt(np.mean(power_l) * np.mean(power_r))
    if denom < 1e-10:
        return 0.0
    return float(np.abs(np.mean(cross)) / denom)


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
    ax_alpha.set_ylabel('α power\n8-13 Hz', color='#00E5A0', fontsize=7)
    bar_labels = [CHANNEL_LABELS.get(ch, f'Ch{ch}').split(' ')[0]
                  for ch in CHANNELS_TO_SHOW]
    alpha_bars = ax_alpha.bar(bar_labels, np.zeros(n_ch),
                              color=[colors[i % len(colors)] for i in range(n_ch)],
                              alpha=0.75, edgecolor='none')
    ax_alpha.set_ylim(0, 500)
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
    ax_theta.set_ylabel('θ power\n4-7 Hz\n(cognitive load)', color='#FFB74D', fontsize=7)
    theta_bars = ax_theta.bar(bar_labels, np.zeros(n_ch),
                              color='#FFB74D', alpha=0.65, edgecolor='none')
    ax_theta.set_ylim(0, 500)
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
    ax_coh.set_ylabel('Interhemi-\nspheric\ncoherence\n(ACC marker)', color='#CE93D8', fontsize=7)
    coh_labels = [f'Ch{p[0]}-Ch{p[1]}' for p in COHERENCE_PAIRS]
    coh_bars = ax_coh.bar(coh_labels, np.zeros(len(COHERENCE_PAIRS)),
                          color='#CE93D8', alpha=0.65, edgecolor='none')
    ax_coh.set_ylim(0, 1.0)
    ax_coh.axhline(0.4, color='#444', linewidth=0.5, linestyle='--')
    ax_coh.text(len(COHERENCE_PAIRS) - 0.5, 0.42, 'typical neurotypical floor',
                color='#444', fontsize=6)
    coh_note = ax_coh.text(0.98, 0.85, 'lower in ACC brains',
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

                try:
                    ch_proc = process_channel(ch_data, SAMPLE_RATE)
                except Exception:
                    ch_proc = ch_data

                processed_channels[ch_idx] = ch_proc
                eeg_lines[i].set_ydata(ch_proc)

                amp = np.percentile(np.abs(ch_proc), 95)
                if amp > 5:
                    scale = max(amp * 1.5, 30)
                    eeg_axes[i].set_ylim(-scale, scale)

                alpha_powers.append(band_power(ch_proc, SAMPLE_RATE, 8, 13))
                theta_powers.append(band_power(ch_proc, SAMPLE_RATE, 4, 7))

            # Alpha bars
            if alpha_powers:
                max_a = max(max(alpha_powers), 100)
                ax_alpha.set_ylim(0, max_a * 1.3)
                for bar, p in zip(alpha_bars, alpha_powers):
                    bar.set_height(p)
                mean_alpha = np.mean(alpha_powers)
                if mean_alpha > 250:
                    eye_text.set_text('👁 EYES CLOSED — alpha elevated')
                elif mean_alpha > 80:
                    eye_text.set_text('try closing your eyes')
                else:
                    eye_text.set_text('eyes open / signal acquiring')

            # Theta bars
            if theta_powers:
                max_t = max(max(theta_powers), 100)
                ax_theta.set_ylim(0, max_t * 1.3)
                for bar, p in zip(theta_bars, theta_powers):
                    bar.set_height(p)
                mean_theta = np.mean(theta_powers)
                if mean_theta > 300:
                    load_text.set_text('⚡ HIGH COGNITIVE LOAD')
                elif mean_theta > 120:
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

        except Exception as e:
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
    print("""
╔══════════════════════════════════════════════════════╗
║     NeuroAssist — OpenBCI Cyton EEG Stream v2        ║
╚══════════════════════════════════════════════════════╝
""")
    print(f"Port:     {SERIAL_PORT}")
    print(f"Channels: {[CHANNEL_LABELS.get(c, f'Ch{c}') for c in CHANNELS_TO_SHOW]}")
    print(f"Window:   {WINDOW_SECONDS} seconds\n")
    print("Make sure:")
    print("  ✓ USB dongle is plugged into laptop")
    print("  ✓ Cyton board is powered on (blue LED)")
    print(f"  ✓ Serial port is correct: {SERIAL_PORT}")
    print("  ✓ At least 2 electrodes are on your forehead (Fp1, Fp2)\n")

    board = None
    try:
        board = connect_board()
        run_live_plot(board)

    except KeyboardInterrupt:
        print("\nStopped by user.")

    except Exception as e:
        print(f"\n✗ Error: {e}\n")
        print("TROUBLESHOOTING:")
        print("  1. USB dongle plugged in?")
        print("  2. Board powered on (blue LED)?")
        print(f"  3. Port correct? Currently: {SERIAL_PORT}")
        print("     Mac/Linux: run  ls /dev/cu.*  in Terminal")
        print("     Windows:   Device Manager → Ports → COMx")
        print("  4. brainflow installed?  pip install brainflow")
        print("  5. Mac driver issue?  System Preferences → Security → Allow")
        print("  6. Linux port permission?  sudo chmod 666 /dev/ttyUSBx")
        print("\nIf stuck: open OpenBCI GUI (free download) first to confirm")
        print("the board connects, then come back to this script.\n")

    finally:
        if board and board.is_prepared():
            disconnect_board(board)


if __name__ == '__main__':
    main()
