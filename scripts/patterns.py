"""The five haptic patterns visitors can send, and the counter state they update.

A pattern is described twice:
  presses: (time s, strength) impulses that start ripples in FIG.01 and push the keys
  bursts:  (start s, duration s, amplitude) drive envelope drawn as the waveform in FIG.02
"""
import json

from common import DATA

ORDER = ["tap", "double", "heartbeat", "buzz", "ramp"]

PATTERNS = {
    "tap": dict(
        label="TAP", period=4.0, fps=15,
        presses=[(0.40, 1.0)],
        bursts=[(0.40, 0.07, 1.0)],
        note="one short click"),
    "double": dict(
        label="DOUBLE", period=4.0, fps=15,
        presses=[(0.40, 1.0), (0.72, 0.85)],
        bursts=[(0.40, 0.07, 1.0), (0.72, 0.07, 0.85)],
        note="two clicks, 320 ms apart"),
    "heartbeat": dict(
        label="HEARTBEAT", period=2.6, fps=15,
        presses=[(0.25, 1.0), (0.55, 0.6)],
        bursts=[(0.25, 0.12, 1.0), (0.55, 0.10, 0.6)],
        note="lub-dub, then rest"),
    "buzz": dict(
        label="BUZZ", period=2.0, fps=25,
        presses=[(0.20 + 0.11 * k, 0.30) for k in range(8)],
        bursts=[(0.20, 0.88, 0.62)],
        note="900 ms continuous buzz"),
    "ramp": dict(
        label="RAMP", period=4.8, fps=15,
        presses=[(0.30, 0.35), (1.00, 0.55), (1.70, 0.80), (2.40, 1.0)],
        bursts=[(0.30, 0.08, 0.35), (1.00, 0.08, 0.55), (1.70, 0.08, 0.80), (2.40, 0.08, 1.0)],
        note="four taps, each stronger"),
}

STATE_FILE = DATA / "pulses.json"
EMPTY = {"total": 0, "counts": {k: 0 for k in ORDER}, "last": None, "updated": None}


def load_state() -> dict:
    if STATE_FILE.exists():
        state = json.loads(STATE_FILE.read_text())
        state["counts"] = {k: state.get("counts", {}).get(k, 0) for k in ORDER}
        return state
    return json.loads(json.dumps(EMPTY))


def save_state(state: dict) -> None:
    STATE_FILE.parent.mkdir(parents=True, exist_ok=True)
    STATE_FILE.write_text(json.dumps(state, indent=2) + "\n")


def current(state: dict) -> str:
    """Pattern FIG.01 plays: the last one received, TAP before anyone has pressed."""
    return state.get("last") or "tap"
