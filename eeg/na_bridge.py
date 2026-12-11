"""
NeuroAssist Bridge — fresh copy
"""
import asyncio, json, numpy as np, websockets
from brainflow.board_shim import BoardShim, BrainFlowInputParams, BoardIds
from brainflow.data_filter import DataFilter, FilterTypes, DetrendOperations

SERIAL_PORT = '/dev/cu.usbserial-DP04W4GU'
BOARD_ID    = BoardIds.CYTON_BOARD.value
SAMPLE_RATE = 250
WS_PORT     = 8765
CHANNELS    = [1,2,3,4,5,6,7]
NAMES       = {1:'Fp1',2:'Fp2',3:'Fz',4:'T3',5:'T4',6:'T5',7:'T6'}

CLIENTS = set()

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
    fa = np.fft.rfft(a[:n]); fb = np.fft.rfft(b[:n])
    ff = np.fft.rfftfreq(n, 1.0/sr)
    mask = (ff >= 8) & (ff <= 13)
    cross = fa[mask] * np.conj(fb[mask])
    denom = np.sqrt(np.mean(np.abs(fa[mask])**2) * np.mean(np.abs(fb[mask])**2))
    return float(np.abs(np.mean(cross)) / denom) if denom > 1e-10 else 0.0

async def handler(websocket):
    CLIENTS.add(websocket)
    print(f"  → Client connected ({len(CLIENTS)} total)")
    try:
        await websocket.wait_closed()
    finally:
        CLIENTS.discard(websocket)
        print(f"  ← Client disconnected")

async def broadcast(board):
    eeg_ch = BoardShim.get_eeg_channels(BOARD_ID)
    win = SAMPLE_RATE * 5
    cal = SAMPLE_RATE * 10
    while True:
        await asyncio.sleep(0.1)
        if len(CLIENTS) == 0:
            continue
        try:
            raw = board.get_current_board_data(max(win, cal))
            if raw.shape[1] < 50:
                continue
            payload = {
                "type": "eeg",
                "channels": {},
                "metrics": {"alpha": {}, "theta": {}, "coherence": {}}
            }
            proc = {}
            for ch in CHANNELS:
                if ch - 1 >= len(eeg_ch):
                    continue
                d = raw[eeg_ch[ch-1]].copy()
                disp = d[-win:] if len(d) >= win else d
                met  = d[-cal:] if len(d) >= cal else d
                pd = process(disp, SAMPLE_RATE)
                pm = process(met, SAMPLE_RATE)
                proc[ch] = pm
                name = NAMES.get(ch, f'Ch{ch}')
                payload["channels"][name] = pd.tolist()
                payload["metrics"]["alpha"][name] = round(band_power(pm, SAMPLE_RATE, 8, 13), 2)
                payload["metrics"]["theta"][name] = round(band_power(pm, SAMPLE_RATE, 4, 7), 2)
            for (a, b, label) in [(1,2,"Fp1-Fp2"),(4,5,"T3-T4"),(6,7,"T5-T6")]:
                if a in proc and b in proc:
                    payload["metrics"]["coherence"][label] = round(
                        coherence(proc[a], proc[b], SAMPLE_RATE), 3)
            alphas = list(payload["metrics"]["alpha"].values())
            payload["metrics"]["eyes_closed"] = bool(np.mean(alphas) > 200) if alphas else False
            payload["metrics"]["cognitive_load"] = bool(
                np.mean(list(payload["metrics"]["theta"].values())) > 250)
            msg = json.dumps(payload)
            dead = set()
            for ws in list(CLIENTS):
                try:
                    await ws.send(msg)
                except:
                    dead.add(ws)
            for ws in dead:
                CLIENTS.discard(ws)
        except Exception as e:
            print(f"  [warn] {e}")

async def main():
    params = BrainFlowInputParams()
    params.serial_port = SERIAL_PORT
    board = BoardShim(BOARD_ID, params)
    board.prepare_session()
    board.start_stream()
    print(f"\n✓ Cyton connected on {SERIAL_PORT}")
    print(f"✓ WebSocket on ws://localhost:{WS_PORT}")
    print(f"\nWaiting for React app to connect...")
    print(f"Open http://localhost:5173 → Analyst → Connect Live EEG\n")
    server = await websockets.serve(handler, "localhost", WS_PORT)
    try:
        await asyncio.gather(server.wait_closed(), broadcast(board))
    except KeyboardInterrupt:
        print("\nStopping...")
    finally:
        server.close()
        if board.is_prepared():
            board.stop_stream()
            board.release_session()
        print("✓ Disconnected cleanly.")

if __name__ == "__main__":
    asyncio.run(main())
