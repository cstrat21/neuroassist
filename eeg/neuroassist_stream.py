"""
NeuroAssist — Live EEG Visualization
=====================================
Run this to see your brainwaves in real time.

BEFORE RUNNING:
  pip install brainflow numpy matplotlib scipy

HOW TO FIND YOUR PORT:
  Mac/Linux: ls /dev/cu.*  → look for /dev/cu.usbserial-XXXXXX
  Windows:   Device Manager → Ports → COM3, COM4 etc.

SETUP ORDER (important):
  1. Plug USB dongle into laptop
  2. Check dongle switch is on GPIO 6 (toward USB plug end)
  3. Connect electrodes to pins (see PIN MAP below)
  4. Put electrodes on head
  5. Turn board on (switch toward PC, blue LED lights)
  6. Run this script

PIN MAP — Cyton board to head:
  N1P  → Fp1  (left forehead)
  N2P  → Fp2  (right forehead)
  N3P  → Fz   (center forehead, midline)
  N4P  → T3   (left side, above left ear)
  N5P  → T4   (right side, above right ear)
  N6P  → T5   (left side, one hand behind T3)
  N7P  → T6   (right side, mirror of T5)
  BIAS → A1   (bony bump behind LEFT ear)
  SRB2 → A2   (bony bump behind RIGHT ear)

WHAT GOOD SIGNAL LOOKS LIKE:
  - Wavy lines, not flat, not solid noise
  - Close eyes → alpha bars go UP (8-13 Hz)
  - Open eyes → alpha bars go DOWN
  - Jaw clench → huge spike (that's EMG, normal)

TROUBLESHOOTING:
  Flat line    → electrode not touching skin, press harder
  Solid noise  → BIAS/reference electrode lost contact, repress behind ear
  Can't connect → wrong port, board not on, dongle switch wrong side
  No port found → install FTDI driver from ftdichip.com/drivers/vcp-drivers
"""

import time
import numpy as np
import matplotlib.pyplot as plt
import matplotlib.animation as animation
from brainflow.board_shim import BoardShim, BrainFlowInputParams, BoardIds
from brainflow.data_filter import DataFilter, FilterTypes, DetrendOperations

# ── CHANGE THIS TO YOUR PORT ──────────────────────────────────
SERIAL_PORT = '/dev/cu.usbserial-DP04W4GU'
# Mac:     /dev/cu.usbserial-XXXXXXXX
# Windows: COM4
# Linux:   /dev/ttyUSB0

BOARD_ID    = BoardIds.CYTON_BOARD.value  # 0
SAMPLE_RATE = 250
WINDOW_SECS = 5
CHANNELS    = [1, 2, 3, 4, 5, 6, 7]  # all 7 active electrodes

CHANNEL_NAMES = {
    1:'Fp1 (L prefrontal)',
    2:'Fp2 (R prefrontal)',
    3:'Fz  (frontal midline)',
    4:'T3  (L temporal)',
    5:'T4  (R temporal)',
    6:'T5  (L TPJ)',
    7:'T6  (R TPJ)',
}

COLORS = ['#5CC9A8','#6BB5D4','#FFD166','#FF8B7B','#B8A9FF','#88DDB5','#FF9AB8']

# ── SIGNAL PROCESSING ─────────────────────────────────────────
def process(data, sr):
    d = data.copy()
    try:
        DataFilter.detrend(d, 0)
        DataFilter.perform_bandpass(d, sr, 1.0, 40.0, 4, FilterTypes.BUTTERWORTH.value, 0)
        DataFilter.perform_bandstop(d, sr, 58.0, 62.0, 4, FilterTypes.BUTTERWORTH.value, 0)
    except:
        pass
    return d

def band_power(data, sr, lo, hi):
    if len(data) < sr:
        return 0.0
    fv = np.abs(np.fft.rfft(data))
    ff = np.fft.rfftfreq(len(data), 1.0/sr)
    mask = (ff >= lo) & (ff <= hi)
    return float(np.mean(fv[mask]**2)) if mask.any() else 0.0

def coherence(a, b, sr):
    n = min(len(a), len(b))
    if n < sr:
        return 0.0
    fa = np.fft.rfft(a[:n])
    fb = np.fft.rfft(b[:n])
    ff = np.fft.rfftfreq(n, 1.0/sr)
    mask = (ff >= 8) & (ff <= 13)
    cross = fa[mask] * np.conj(fb[mask])
    pa = np.abs(fa[mask])**2
    pb = np.abs(fb[mask])**2
    denom = np.sqrt(np.mean(pa)*np.mean(pb))
    if denom < 1e-10:
        return 0.0
    return float(np.abs(np.mean(cross))/denom)

# ── BOARD ─────────────────────────────────────────────────────
def connect():
    params = BrainFlowInputParams()
    params.serial_port = SERIAL_PORT
    board = BoardShim(BOARD_ID, params)
    board.prepare_session()
    board.start_stream()
    print(f"\n✓ Connected on {SERIAL_PORT}")
    print(f"✓ Streaming {len(CHANNELS)} channels at {SAMPLE_RATE} Hz")
    print(f"\nClose your eyes → watch alpha bars rise")
    print(f"Open your eyes  → watch alpha bars fall")
    print(f"Press Ctrl+C to stop\n")
    time.sleep(2)
    return board

# ── PLOT ──────────────────────────────────────────────────────
def run_plot(board):
    n = len(CHANNELS)
    win = WINDOW_SECS * SAMPLE_RATE
    eeg_ch = BoardShim.get_eeg_channels(BOARD_ID)
    x = np.linspace(-WINDOW_SECS, 0, win)

    fig = plt.figure(figsize=(14, 9), facecolor='#060C10')
    fig.suptitle('NeuroAssist — Live EEG', color='#5CC9A8', fontsize=13, fontweight='bold')

    gs = fig.add_gridspec(n+2, 1, hspace=0.4, left=0.08, right=0.96, top=0.93, bottom=0.05)

    axes, lines = [], []
    for i, ch in enumerate(CHANNELS):
        ax = fig.add_subplot(gs[i])
        ax.set_facecolor('#060C10')
        for sp in ['top','right']: ax.spines[sp].set_visible(False)
        for sp in ['bottom','left']: ax.spines[sp].set_color('#1A3028')
        ax.tick_params(colors='#3A6055', labelsize=7)
        ax.set_ylabel(CHANNEL_NAMES.get(ch, f'Ch{ch}'), color=COLORS[i%len(COLORS)], fontsize=8)
        ax.set_xlim(-WINDOW_SECS, 0)
        ax.set_ylim(-150, 150)
        if i < n-1: ax.set_xticklabels([])
        else: ax.set_xlabel('seconds', color='#3A6055', fontsize=7)
        ln, = ax.plot(x, np.zeros(win), color=COLORS[i%len(COLORS)], lw=0.9, alpha=0.9)
        axes.append(ax); lines.append(ln)

    # Alpha power bars
    ax_a = fig.add_subplot(gs[n])
    ax_a.set_facecolor('#060C10')
    for sp in ['top','right']: ax_a.spines[sp].set_visible(False)
    for sp in ['bottom','left']: ax_a.spines[sp].set_color('#1A3028')
    ax_a.tick_params(colors='#3A6055', labelsize=7)
    ax_a.set_ylabel('Alpha\n8-13 Hz\n← close eyes', color='#5CC9A8', fontsize=7)
    bnames = [CHANNEL_NAMES.get(c,'').split(' ')[0] for c in CHANNELS]
    abars = ax_a.bar(bnames, np.zeros(n), color=COLORS[:n], alpha=0.75)
    ax_a.set_ylim(0, 500)

    # Coherence bars
    ax_c = fig.add_subplot(gs[n+1])
    ax_c.set_facecolor('#060C10')
    for sp in ['top','right']: ax_c.spines[sp].set_visible(False)
    for sp in ['bottom','left']: ax_c.spines[sp].set_color('#1A3028')
    ax_c.tick_params(colors='#3A6055', labelsize=7)
    ax_c.set_ylabel('Coherence\n(ACC marker)', color='#B8A9FF', fontsize=7)
    cbars = ax_c.bar(['Fp1-Fp2','T3-T4','T5-T6'], [0,0,0], color='#B8A9FF', alpha=0.65)
    ax_c.set_ylim(0, 1.0)
    ax_c.axhline(0.4, color='#333', lw=0.5, ls='--')
    ax_c.text(2.5, 0.42, 'neurotypical floor', color='#333', fontsize=6)

    status = fig.text(0.5, 0.005, 'Status: connecting...', ha='center', color='#3A6055', fontsize=8)

    def update(frame):
        try:
            raw = board.get_current_board_data(max(win, SAMPLE_RATE*10))
            if raw.shape[1] < 10:
                status.set_text('Waiting for data — check electrodes and board power')
                return lines + list(abars) + list(cbars)

            proc = {}
            apow = []

            for i, ch in enumerate(CHANNELS):
                if ch-1 >= len(eeg_ch): continue
                d = raw[eeg_ch[ch-1]].copy()
                disp = d[-win:] if len(d)>=win else np.pad(d,(win-len(d),0))
                met  = d[-SAMPLE_RATE*10:] if len(d)>=SAMPLE_RATE*10 else d
                pd = process(disp, SAMPLE_RATE)
                pm = process(met, SAMPLE_RATE)
                proc[ch] = pm
                lines[i].set_ydata(pd)
                amp = np.percentile(np.abs(pd), 95)
                if amp > 5:
                    axes[i].set_ylim(-max(amp*1.5,30), max(amp*1.5,30))
                apow.append(band_power(pm, SAMPLE_RATE, 8, 13))

            if apow:
                mx = max(max(apow),100)
                ax_a.set_ylim(0, mx*1.3)
                for bar, p in zip(abars, apow): bar.set_height(p)
                ma = np.mean(apow)
                eye = 'EYES CLOSED — alpha elevated ✓' if ma>200 else 'eyes open / acquiring'
                status.set_text(f'Status: streaming  |  {eye}  |  α={ma:.0f}')

            # Coherence
            pairs = [(1,2,0),(4,5,1),(6,7,2)]
            for (a,b,idx) in pairs:
                if a in proc and b in proc:
                    c = coherence(proc[a], proc[b], SAMPLE_RATE)
                    cbars[idx].set_height(c)
                    cbars[idx].set_color('#5CC9A8' if c>0.4 else '#FF8B7B')

        except Exception as e:
            status.set_text(f'Error: {str(e)[:80]}')

        return lines + list(abars) + list(cbars)

    ani = animation.FuncAnimation(fig, update, interval=50, blit=False, cache_frame_data=False)
    plt.show()
    return ani

# ── MAIN ──────────────────────────────────────────────────────
def main():
    print("\n" + "="*50)
    print("  NeuroAssist — OpenBCI Cyton EEG Stream")
    print("="*50)
    print(f"\nPort: {SERIAL_PORT}")
    print("Make sure: dongle plugged in, board on (blue LED), electrodes on head\n")
    board = None
    try:
        board = connect()
        run_plot(board)
    except KeyboardInterrupt:
        print("\nStopped.")
    except Exception as e:
        print(f"\n✗ Error: {e}")
        print("\nTROUBLESHOOTING:")
        print("  1. Dongle plugged in?")
        print("  2. Board powered on? (blue LED)")
        print(f"  3. Port correct? Currently: {SERIAL_PORT}")
        print("     Run: ls /dev/cu.*  (Mac) to find your port")
        print("  4. Dongle switch on GPIO 6 side?")
        print("  5. FTDI driver installed? → ftdichip.com/drivers/vcp-drivers")
    finally:
        if board and board.is_prepared():
            board.stop_stream()
            board.release_session()
            print("✓ Board disconnected.")

if __name__ == '__main__':
    main()
