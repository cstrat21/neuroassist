"""
NeuroAssist — Cyton → WebSocket Bridge
=======================================
This script reads live EEG from the OpenBCI Cyton board and
broadcasts it to your React web app over a local WebSocket.

HOW IT WORKS
------------
Cyton board (Bluetooth)
    ↓ brainflow Python library
This script (processes + formats data)
    ↓ WebSocket on ws://localhost:8765
React app (shows live EEG in the analyst view)

SETUP (run once)
----------------
pip install brainflow websockets numpy

USAGE
-----
1. Make sure the Cyton board is on and dongle is plugged in
2. Update SERIAL_PORT below if needed
3. Run:  python neuroassist_bridge.py
4. Open your React app in the browser
5. In the Analyst view, click "Connect Live EEG"

The bridge runs until you press Ctrl+C.
"""

import asyncio
import json
import numpy as np
import websockets
from brainflow.board_shim import BoardShim, BrainFlowInputParams, BoardIds
from brainflow.data_filter import DataFilter, FilterTypes, DetrendOperations

# ── CONFIG ────────────────────────────────────────────────────────
SERIAL_PORT = '/dev/cu.usbserial-DP04W4GU'  # your confirmed port
BOARD_ID    = BoardIds.CYTON_BOARD.value     # 0 = Cyton
SAMPLE_RATE = 250                             # Hz
WS_PORT     = 8765                            # WebSocket port
CHANNELS    = [1, 2, 3, 4, 5, 6, 7]         # Fp1,Fp2,Fz,T3,T4,T5,T6
CHUNK_SIZE  = 25                              # samples per broadcast (100ms)

CHANNEL_NAMES = {
    1:"Fp1", 2:"Fp2", 3:"Fz",
    4:"T3",  5:"T4",  6:"T5", 7:"T6"
}

# ── SIGNAL PROCESSING ────────────────────────────────────────────
def process(data, sr):
    """Bandpass 1-40Hz + notch 60Hz filter on one channel."""
    d = data.copy()
    try:
        DataFilter.detrend(d, 0)
        DataFilter.perform_bandpass(d, sr, 1.0, 40.0, 4, FilterTypes.BUTTERWORTH.value, 0)
        DataFilter.perform_bandstop(d, sr, 58.0, 62.0, 4, FilterTypes.BUTTERWORTH.value, 0)
    except Exception:
        pass
    return d

def band_power(data, sr, lo, hi):
    """Power in a frequency band."""
    if len(data) < sr:
        return 0.0
    fv = np.abs(np.fft.rfft(data))
    ff = np.fft.rfftfreq(len(data), 1.0/sr)
    mask = (ff >= lo) & (ff <= hi)
    return float(np.mean(fv[mask]**2)) if mask.any() else 0.0

def coherence(a, b, sr):
    """Interhemispheric coherence in alpha band (8-13Hz)."""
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
    denom = np.sqrt(np.mean(pa) * np.mean(pb))
    if denom < 1e-10:
        return 0.0
    return float(np.abs(np.mean(cross)) / denom)

# ── BOARD ─────────────────────────────────────────────────────────
def start_board():
    params = BrainFlowInputParams()
    params.serial_port = SERIAL_PORT
    board = BoardShim(BOARD_ID, params)
    board.prepare_session()
    board.start_stream()
    print(f"✓ Cyton connected on {SERIAL_PORT}")
    print(f"✓ Streaming {len(CHANNELS)} channels at {SAMPLE_RATE} Hz")
    print(f"✓ WebSocket server starting on ws://localhost:{WS_PORT}")
    print(f"\nOpen the React app and click 'Connect Live EEG' in the Analyst view.\n")
    return board

# ── WEBSOCKET SERVER ─────────────────────────────────────────────
connected_clients = set()

async def handler(websocket):
    """Handle a new WebSocket connection from the React app."""
    connected_clients.add(websocket)
    print(f"  → Client connected ({len(connected_clients)} total)")
    try:
        await websocket.wait_closed()
    finally:
        connected_clients.discard(websocket)
        print(f"  ← Client disconnected ({len(connected_clients)} remaining)")

async def broadcast_eeg(board):
    """Continuously read from the board and broadcast to all clients."""
    eeg_channels = BoardShim.get_eeg_channels(BOARD_ID)
    window = SAMPLE_RATE * 5      # 5 second window for display
    cal_window = SAMPLE_RATE * 10 # 10 seconds for power metrics

    while True:
        await asyncio.sleep(CHUNK_SIZE / SAMPLE_RATE)  # ~100ms

        if not connected_clients:
            continue

        try:
            raw = board.get_current_board_data(max(window, cal_window))
            if raw.shape[1] < 50:
                continue

            payload = {
                "type": "eeg",
                "channels": {},
                "metrics": {
                    "alpha": {},
                    "theta": {},
                    "coherence": {}
                }
            }

            processed = {}

            for ch_idx in CHANNELS:
                if ch_idx - 1 >= len(eeg_channels):
                    continue

                raw_ch = raw[eeg_channels[ch_idx - 1]].copy()

                # Display window (5s)
                display_data = raw_ch[-window:] if len(raw_ch) >= window else raw_ch
                proc_display = process(display_data, SAMPLE_RATE)

                # Metrics window (10s)
                metrics_data = raw_ch[-cal_window:] if len(raw_ch) >= cal_window else raw_ch
                proc_metrics = process(metrics_data, SAMPLE_RATE)
                processed[ch_idx] = proc_metrics

                ch_name = CHANNEL_NAMES.get(ch_idx, f"Ch{ch_idx}")
                payload["channels"][ch_name] = proc_display.tolist()
                payload["metrics"]["alpha"][ch_name] = round(band_power(proc_metrics, SAMPLE_RATE, 8, 13), 2)
                payload["metrics"]["theta"][ch_name] = round(band_power(proc_metrics, SAMPLE_RATE, 4, 7), 2)

            # Interhemispheric coherence pairs
            pairs = [(1,2,"Fp1-Fp2"), (4,5,"T3-T4"), (6,7,"T5-T6")]
            for (a, b, label) in pairs:
                if a in processed and b in processed:
                    payload["metrics"]["coherence"][label] = round(
                        coherence(processed[a], processed[b], SAMPLE_RATE), 3
                    )

            # Eyes state estimate
            mean_alpha = np.mean(list(payload["metrics"]["alpha"].values()))
            payload["metrics"]["eyes_closed"] = bool(mean_alpha > 200)
            payload["metrics"]["cognitive_load"] = bool(
                np.mean(list(payload["metrics"]["theta"].values())) > 250
            )
            payload["sample_rate"] = SAMPLE_RATE

            msg = json.dumps(payload)

            # Broadcast to all connected clients
            dead = set()
            for ws in connected_clients:
                try:
                    await ws.send(msg)
                except Exception:
                    dead.add(ws)
            connected_clients -= dead

        except Exception as e:
            print(f"  [warn] Broadcast error: {e}")

async def main():
    board = start_board()
    try:
        server = await websockets.serve(handler, "localhost", WS_PORT)
        await asyncio.gather(
            server.wait_closed(),
            broadcast_eeg(board)
        )
    except KeyboardInterrupt:
        print("\n\nStopping...")
    finally:
        if board.is_prepared():
            board.stop_stream()
            board.release_session()
            print("✓ Board disconnected cleanly.")

if __name__ == "__main__":
    asyncio.run(main())
