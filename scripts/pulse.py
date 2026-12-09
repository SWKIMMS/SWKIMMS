"""Turn 'pulse: <pattern>' issues into the counters and redraw what depends on them.

The state is always recounted from the full issue list, so runs are idempotent and a
run that GitHub cancels or skips loses nothing: the next run counts everything again.
Rules: a valid pattern title, and at most one counted pulse per person per 10 minutes.

    python scripts/pulse.py sync    # recount, write data/pulses.json, redraw, write the close list
    python scripts/pulse.py close   # comment on and close the open pulse issues (after the push)

Local test without the API:
    python scripts/pulse.py sync --issues-json sample.json --close-list /tmp/close.json
"""
import json
import os
import sys
import urllib.request
from datetime import datetime

import hero
import keys
import panel
from patterns import ORDER, PATTERNS, load_state, save_state

COOLDOWN_S = 600
API = "https://api.github.com"


def _req(method: str, path: str, body: dict | None = None):
    repo = os.environ["GITHUB_REPOSITORY"]
    req = urllib.request.Request(
        f"{API}/repos/{repo}{path}", method=method,
        data=json.dumps(body).encode() if body is not None else None,
        headers={"Authorization": f"Bearer {os.environ['GITHUB_TOKEN']}",
                 "Accept": "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28",
                 "User-Agent": "profile-pulse"})
    with urllib.request.urlopen(req) as r:
        return json.loads(r.read() or b"null")


def fetch_issues() -> list[dict]:
    out, page = [], 1
    while True:
        batch = _req("GET", f"/issues?state=all&per_page=100&page={page}&sort=created&direction=asc")
        out += [i for i in batch if "pull_request" not in i]
        if len(batch) < 100:
            return out
        page += 1


def parse(title: str) -> str | None:
    """'pulse: heartbeat' -> 'heartbeat'; '' if it is a pulse issue with a bad pattern; None if not a pulse issue."""
    head, _, rest = title.strip().partition(":")
    if head.strip().lower() != "pulse" or not _:
        return None
    name = rest.strip().lower()
    return name if name in PATTERNS else ""


def recount(issues: list[dict]) -> tuple[dict, list[dict]]:
    pulses = [(i, parse(i["title"])) for i in issues]
    pulses = sorted(((i, p) for i, p in pulses if p is not None), key=lambda x: x[0]["created_at"])
    counts = {k: 0 for k in ORDER}
    last_by_user: dict[str, datetime] = {}
    total, last, updated = 0, None, None
    verdicts = []
    for issue, name in pulses:
        user = issue["user"]["login"]
        at = datetime.fromisoformat(issue["created_at"].replace("Z", "+00:00"))
        if not name:
            verdict = "invalid"
        elif user in last_by_user and (at - last_by_user[user]).total_seconds() < COOLDOWN_S:
            verdict = "cooldown"
        else:
            verdict = "counted"
            last_by_user[user] = at
            counts[name] += 1
            total += 1
            last, updated = name, issue["created_at"]
        if issue["state"] == "open":
            verdicts.append(dict(number=issue["number"], verdict=verdict, pattern=name, ordinal=total))
    return {"total": total, "counts": counts, "last": last, "updated": updated}, verdicts


def sync(issues_json: str | None, close_list: str) -> None:
    issues = json.load(open(issues_json)) if issues_json else fetch_issues()
    state, verdicts = recount(issues)
    if state != load_state():
        save_state(state)
        hero.main(state)
        panel.main(state)
        keys.main(state)
        print(f"state: {state['total']} pulses, now playing {state['last']}")
    else:
        print("state unchanged")
    with open(close_list, "w") as f:
        json.dump(verdicts, f)
    print(f"{len(verdicts)} open pulse issue(s) to answer")


MESSAGES = {
    "counted": ("Pulse received: **{label}** (pulse #{ordinal} overall). FIG.01 on the profile now plays it. "
                "GitHub caches README images, so it can take a few minutes to show up. Thanks for the touch."),
    "cooldown": ("Thanks! Only one pulse per person is counted every 10 minutes, so this one was not added. "
                 "Try again a little later."),
    "invalid": ("This does not look like a pulse. Use one of the keys on the profile: "
                + ", ".join(f"`pulse: {k}`" for k in ORDER) + "."),
}


def close(close_list: str) -> None:
    for v in json.load(open(close_list)):
        label = PATTERNS[v["pattern"]]["label"] if v["pattern"] else ""
        text = MESSAGES[v["verdict"]].format(label=label, ordinal=v["ordinal"])
        _req("POST", f"/issues/{v['number']}/comments", {"body": text})
        _req("PATCH", f"/issues/{v['number']}",
             {"state": "closed", "state_reason": "not_planned" if v["verdict"] == "invalid" else "completed"})
        print(f"#{v['number']}: {v['verdict']}")


def main(argv: list[str]) -> None:
    cmd = argv[0] if argv else ""
    opts = dict(zip(argv[1::2], argv[2::2]))
    close_list = opts.get("--close-list") or os.environ.get("CLOSE_LIST", "close.json")
    if cmd == "sync":
        sync(opts.get("--issues-json"), close_list)
    elif cmd == "close":
        close(close_list)
    else:
        sys.exit(__doc__)


if __name__ == "__main__":
    main(sys.argv[1:])
