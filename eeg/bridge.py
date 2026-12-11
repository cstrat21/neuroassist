"""
NeuroAssist bridge: OpenBCI Cyton -> WebSocket -> React web app.

Reads live EEG with BrainFlow, filters it, computes alpha/theta band power
and interhemispheric alpha coherence, and broadcasts JSON over
ws://localhost:8765 about 10 times a second. The web app's Analyst view
connects with "Connect Live EEG".

Usage:
    python bridge.py --port /dev/cu.usbserial-XXXX    # real Cyton
    python bridge.py --synthetic                      # no hardware needed

Message format:
    {"type": "eeg",
     "channels": {"Fp1": [...5 s of filtered uV...], ...},
     "metrics": {"alpha": {...}, "theta": {...},
                 "coherence": {"Fp1-Fp2": 0.42, ...},
                 "eyes_closed": bool, "cognitive_load": bool}}

Note: the eyes_closed and cognitive_load flags are simple fixed thresholds
for the demo, not calibrated per person.
"""

import argparse
import asyncio
import json
import logging

import numpy as np
import websockets
from brainflow.board_shim import BoardIds, BoardShim, BrainFlowInputParams

from signal_processing import (COHERENCE_PAIRS, MONTAGE, SAMPLE_RATE, ALPHA,
                               THETA, band_coherence, band_power, preprocess)

log = logging.getLogger("bridge")

WS_PORT = 8765
DISPLAY_SECONDS = 5    # what the web app plots
METRIC_SECONDS = 10    # longer window for stable spectra / coherence

# Demo thresholds on mean band PSD (uV^2/Hz).
EYES_CLOSED_ALPHA = 20.0
HIGH_LOAD_THETA = 25.0

CLIENTS = set()


async def handler(websocket):
    CLIENTS.add(websocket)
    log.info("client connected (%d total)", len(CLIENTS))
    try:
        await websocket.wait_closed()
    finally:
        CLIENTS.discard(websocket)
        log.info("client disconnected")


def build_payload(raw, eeg_rows, sample_rate):
    disp_n = DISPLAY_SECONDS * sample_rate
    met_n = METRIC_SECONDS * sample_rate
    payload = {"type": "eeg", "channels": {},
               "metrics": {"alpha": {}, "theta": {}, "coherence": {}}}
    filtered = {}
    for ch, name in MONTAGE.items():
        if ch - 1 >= len(eeg_rows):
            continue
        x = raw[eeg_rows[ch - 1]]
        disp = preprocess(x[-disp_n:], sample_rate)
        met = preprocess(x[-met_n:], sample_rate)
        filtered[ch] = met
        payload["channels"][name] = np.round(disp, 2).tolist()
        payload["metrics"]["alpha"][name] = round(band_power(met, sample_rate, ALPHA), 3)
        payload["metrics"]["theta"][name] = round(band_power(met, sample_rate, THETA), 3)

    for label, (a, b) in COHERENCE_PAIRS.items():
        if a in filtered and b in filtered:
            payload["metrics"]["coherence"][label] = round(
                band_coherence(filtered[a], filtered[b], sample_rate, ALPHA), 3)

    alphas = list(payload["metrics"]["alpha"].values())
    thetas = list(payload["metrics"]["theta"].values())
    payload["metrics"]["eyes_closed"] = bool(alphas) and float(np.mean(alphas)) > EYES_CLOSED_ALPHA
    payload["metrics"]["cognitive_load"] = bool(thetas) and float(np.mean(thetas)) > HIGH_LOAD_THETA
    return payload


async def broadcast(board, board_id):
    sample_rate = BoardShim.get_sampling_rate(board_id)
    eeg_rows = BoardShim.get_eeg_channels(board_id)
    while True:
        await asyncio.sleep(0.1)
        if not CLIENTS:
            continue
        raw = board.get_current_board_data(METRIC_SECONDS * sample_rate)
        if raw.shape[1] < sample_rate:
            continue  # still filling the buffer
        msg = json.dumps(build_payload(raw, eeg_rows, sample_rate))
        for ws in list(CLIENTS):
            try:
                await ws.send(msg)
            except websockets.ConnectionClosed:
                CLIENTS.discard(ws)


async def run(board, board_id):
    async with websockets.serve(handler, "localhost", WS_PORT):
        log.info("WebSocket on ws://localhost:%d", WS_PORT)
        log.info("Open the web app -> Analyst -> Connect Live EEG")
        await broadcast(board, board_id)


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[1])
    src = ap.add_mutually_exclusive_group(required=True)
    src.add_argument("--port", help="Cyton dongle serial port, e.g. /dev/cu.usbserial-XXXX or COM4")
    src.add_argument("--synthetic", action="store_true", help="use BrainFlow's synthetic board")
    args = ap.parse_args()

    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(name)s %(levelname)s %(message)s")

    params = BrainFlowInputParams()
    if args.synthetic:
        board_id = BoardIds.SYNTHETIC_BOARD.value
    else:
        board_id = BoardIds.CYTON_BOARD.value
        params.serial_port = args.port
    if BoardShim.get_sampling_rate(board_id) != SAMPLE_RATE:
        log.info("board samples at %d Hz", BoardShim.get_sampling_rate(board_id))

    board = BoardShim(board_id, params)
    board.prepare_session()
    board.start_stream()
    log.info("streaming from %s", "synthetic board" if args.synthetic else args.port)
    try:
        asyncio.run(run(board, board_id))
    except KeyboardInterrupt:
        log.info("stopping")
    finally:
        if board.is_prepared():
            board.stop_stream()
            board.release_session()


if __name__ == "__main__":
    main()
