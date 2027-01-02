"""Owner PIN and per-display access for HomeMode's Guest Mode (the gateway's side).

The browser generates a display id (a UUID kept in its storage) and presents it to the gateway with every request and with
its Home Assistant websocket. The gateway keeps the registry of displays here: an owner PIN (PBKDF2-HMAC-SHA256) and, per
display, a mode and a guest policy.

Model (documented in INSTALL.md and the 1.2.0 report):
- No PIN configured: nothing is enforced (as in 1.1.0). Guest Mode still exists on the display as a "limited display mode".
- PIN configured: every display the registry has verified (its owner entered the PIN on it) is an owner display; every
  display put into Guest Mode is served a policy by the gateway for data, subscriptions and commands whatever its page does;
  a display the registry does not know gets the default guest policy. Leaving Guest Mode or changing a policy needs the PIN.
- The Home Assistant administrator session (the ingress) is the trust root: an administrator can reach Home Assistant directly,
  so Guest Mode is a display restriction inside that boundary, never a replacement for it.
"""
import hashlib
import hmac
import json
import os
import re
import time
from pathlib import Path

DISPLAY = re.compile(r"^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$")
PIN = re.compile(r"^[0-9]{4,8}$")
ITEM = re.compile(r"^[A-Za-z0-9_.:-]{1,120}$")
LIST_KEYS = ("faces", "apps", "widgets", "rooms", "devices", "actions")
BOOL_KEYS = ("media", "photos", "news", "automations", "search", "assistant", "notifications", "cameras", "intercom", "calendar", "reminders")
MAX_ITEMS = 200
ITERATIONS = 120_000
DEFAULT_POLICY = {"faces": ["clock"], "apps": ["timers"], "widgets": ["clock", "weather", "timers"], "rooms": [],
                  "devices": [], "actions": [], "media": False, "photos": False, "news": False, "automations": False,
                  "search": False, "assistant": False, "notifications": False, "cameras": False, "intercom": False,
                  "calendar": False, "reminders": False}
MAX_DISPLAYS = 200


class AccessError(Exception):
    pass


def valid_id(text):
    return isinstance(text, str) and bool(ITEM.fullmatch(text))


def clean_policy(policy):
    """A policy as the gateway will apply it: unknown keys dropped, everything typed and bounded."""
    out = dict(DEFAULT_POLICY)
    if not isinstance(policy, dict):
        return out
    for key in LIST_KEYS:
        v = policy.get(key)
        if isinstance(v, list):
            out[key] = [x for x in v if valid_id(x)][:MAX_ITEMS]
    for key in BOOL_KEYS:
        v = policy.get(key)
        if isinstance(v, bool):
            out[key] = v
    return out


class AccessStore:
    def __init__(self, path, clock=time.time):
        self.path = Path(path)
        self.clock = clock
        self._data = None

    def _load(self):
        if self._data is None:
            try:
                data = json.loads(self.path.read_text(encoding="utf-8"))
            except (OSError, ValueError):
                data = None
            self._data = data if isinstance(data, dict) else {}
            self._data.setdefault("pin", None)
            self._data.setdefault("displays", {})
            if not isinstance(self._data["displays"], dict):
                self._data["displays"] = {}
        return self._data

    def _save(self):
        tmp = self.path.with_suffix(".tmp")
        tmp.write_text(json.dumps(self._load(), ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        os.replace(tmp, self.path)

    @staticmethod
    def _derive(pin, salt):
        return hashlib.pbkdf2_hmac("sha256", pin.encode("utf-8"), bytes.fromhex(salt), ITERATIONS)

    def configured(self):
        return isinstance(self._load()["pin"], dict) and "hash" in self._load()["pin"]

    def verify_pin(self, pin):
        rec = self._load()["pin"]
        if not isinstance(rec, dict) or not isinstance(pin, str) or not PIN.fullmatch(pin):
            return False
        try:
            calc = self._derive(pin, rec["salt"]).hex()
        except (KeyError, ValueError):
            return False
        return hmac.compare_digest(calc, rec["hash"])

    def set_pin(self, new, current=None):
        if not isinstance(new, str) or not PIN.fullmatch(new):
            raise AccessError("A PIN is 4 to 8 digits.")
        if self.configured() and not self.verify_pin(current or ""):
            raise AccessError("The current PIN is wrong.")
        salt = os.urandom(16).hex()
        self._load()["pin"] = {"salt": salt, "hash": self._derive(new, salt).hex(), "iterations": ITERATIONS, "at": int(self.clock())}
        self._save()

    def display(self, did):
        if not (isinstance(did, str) and DISPLAY.fullmatch(did)):
            return None
        rec = self._load()["displays"].get(did)
        return dict(rec) if isinstance(rec, dict) else None

    def _put(self, did, rec):
        displays = self._load()["displays"]
        if len(displays) >= MAX_DISPLAYS and did not in displays:
            oldest = min(displays, key=lambda k: displays[k].get("at", 0))
            displays.pop(oldest, None)
        displays[did] = rec
        self._save()
        return dict(rec)

    def mode(self, did):
        """owner, guest, untrusted (unknown display once a PIN exists) or None (nothing configured: no enforcement)."""
        if not self.configured():
            return None
        rec = self.display(did)
        if not rec:
            return "untrusted"
        return "owner" if rec.get("mode") == "owner" else "guest"

    def policy_for(self, did):
        rec = self.display(did)
        if rec and rec.get("mode") == "guest" and isinstance(rec.get("policy"), dict):
            return clean_policy(rec["policy"])
        return clean_policy(DEFAULT_POLICY)

    def enter(self, did, policy=None, name=None):
        """Puts a display into Guest Mode: anyone may restrict a display."""
        if not (isinstance(did, str) and DISPLAY.fullmatch(did)):
            raise AccessError("Unknown display.")
        old = self.display(did) or {}
        return self._put(did, {"mode": "guest", "name": old.get("name") if name is None else str(name)[:60], "policy": clean_policy(policy), "at": int(self.clock())})

    def exit(self, did, pin):
        """Back to the owner: with the PIN. While no PIN is configured nothing is enforced, so nothing is asked
        (a display unknown to the registry that shows the PIN becomes an owner display, as with trust())."""
        if not (isinstance(did, str) and DISPLAY.fullmatch(did)):
            raise AccessError("Unknown display.")
        if self.configured() and not self.verify_pin(pin or ""):
            raise AccessError("Wrong PIN.")
        old = self.display(did) or {}
        return self._put(did, {"mode": "owner", "name": old.get("name"), "policy": old.get("policy"), "at": int(self.clock())})

    def trust(self, did, pin, name=None):
        """Marks this display as the owner's (done once per display, with the PIN)."""
        if not self.configured():
            raise AccessError("No owner PIN is set.")
        if not self.verify_pin(pin or ""):
            raise AccessError("Wrong PIN.")
        old = self.display(did) or {}
        return self._put(did, {"mode": "owner", "name": old.get("name") if name is None else str(name)[:60], "policy": old.get("policy"), "at": int(self.clock())})

    def set_policy(self, did, policy, pin):
        """Changes the guest policy of a display: the owner, with the PIN (anyone, while no PIN is configured)."""
        if not (isinstance(did, str) and DISPLAY.fullmatch(did)):
            raise AccessError("Unknown display.")
        if self.configured() and not self.verify_pin(pin or ""):
            raise AccessError("Wrong PIN.")
        old = self.display(did) or {}
        return self._put(did, {"mode": old.get("mode") or "owner", "name": old.get("name"), "policy": clean_policy(policy), "at": int(self.clock())})

    def summary(self):
        d = self._load()
        return {"pinSet": self.configured(), "displays": [{"id": k, "mode": v.get("mode"), "name": v.get("name"), "at": v.get("at")} for k, v in d["displays"].items() if isinstance(v, dict)]}
