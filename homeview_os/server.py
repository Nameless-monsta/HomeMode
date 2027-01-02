"""HomeMode independent local Home Assistant gateway (administrator ingress only)."""
import argparse
import asyncio
from datetime import datetime, timedelta, timezone
import hmac
import json
import mimetypes
import os
from pathlib import Path
import re
import secrets
import socket
import time

from aiohttp import ClientSession, ClientTimeout, WSMsgType, web
from photo_store import PhotoStore, PhotoError, MAX_BYTES
from profile_store import ProfileStore, ProfileError, MAX_PROFILE
from access_store import AccessStore, AccessError, DEFAULT_POLICY, clean_policy, DISPLAY as DISPLAY_ID
from news_store import NewsService, FeedError

ROOT = Path(__file__).resolve().parent / "www"
VERSION = "1.2.2"
CORE = "http://supervisor/core"
TOKEN = os.environ.get("SUPERVISOR_TOKEN", "")
NONCE = secrets.token_urlsafe(32)
# 'wasm-unsafe-eval' (CSP 3) lets WebAssembly be compiled for the Depth Effect's on-device model (js/depth-worker.js); it does not
# allow JavaScript eval. Browsers that do not know the keyword ignore it: there the Photos face simply stays normal.
CSP = ("default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; "
       "img-src 'self' data: blob: https: http:; media-src 'self' data: blob: https: http:; connect-src 'self' https: http:; font-src 'self' data:; "
       "object-src 'none'; frame-src 'self' https:; frame-ancestors 'self'; base-uri 'self'; form-action 'self'")
READ = {"ping", "get_config", "get_states", "config/area_registry/list",
        "config/device_registry/list", "config/entity_registry/list_for_display",
        "config_entries/get", "persistent_notification/get", "persistent_notification/subscribe",
        "conversation/agent/list", "assist_pipeline/pipeline/list", "media_player/browse_media", "media_source/browse_media",
        "media_source/resolve_media", "unsubscribe_events"}
EVENTS = {"state_changed", "homeassistant_started", "homeassistant_stop",
          "persistent_notifications_updated", "rehome_doorbell", "rehome_notify", "homemode_notify"}
SERVICES = {
    "light": "turn_on turn_off toggle",
    "switch": "turn_on turn_off toggle",
    "input_boolean": "turn_on turn_off toggle",
    "number": "set_value", "select": "select_option",
    "fan": "turn_on turn_off toggle set_percentage set_preset_mode oscillate set_direction",
    "climate": "turn_on turn_off set_temperature set_hvac_mode set_fan_mode set_preset_mode set_swing_mode",
    "cover": "open_cover close_cover stop_cover set_cover_position",
    "lock": "lock unlock",
    "alarm_control_panel": "alarm_arm_home alarm_arm_away alarm_arm_night alarm_arm_vacation alarm_arm_custom_bypass alarm_disarm",
    "vacuum": "start stop pause return_to_base locate clean_spot set_fan_speed",
    "media_player": "turn_on turn_off media_play media_pause media_play_pause media_stop media_next_track media_previous_track media_seek volume_set volume_mute select_source play_media",
    "weather": "get_forecasts", "calendar": "get_events create_event",
    "todo": "get_items add_item update_item remove_item",
    "scene": "turn_on", "script": "turn_on", "automation": "trigger",
    "humidifier": "turn_on turn_off set_humidity set_mode",
    "water_heater": "turn_on turn_off set_temperature set_operation_mode",
    "valve": "open_valve close_valve stop_valve set_valve_position",
    "siren": "turn_on turn_off", "button": "press",
    "music_assistant": "search get_library play_media transfer_queue",
    # Apple TV remote controls from the TV app (homeview-tv.js): one command at a time to one device
    "remote": "send_command",
}
ENTITY = re.compile(r"^[a-z0-9_]+\.[a-z0-9_]+$")
IMAGE = re.compile(r"^api/(?:camera_proxy(?:_stream)?/camera\.[a-z0-9_]+|media_player_proxy/media_player\.[a-z0-9_]+|media_player_artwork/media_player\.[a-z0-9_]+|image_proxy/image\.[a-z0-9_]+|image/serve/[a-zA-Z0-9_-]+/[0-9]+x[0-9]+|tts_proxy/[a-zA-Z0-9_-]{1,128}(?:\.(?:mp3|wav|ogg|flac|m4a|aac|opus))?)$")

def permitted(m):
    if not isinstance(m, dict) or not isinstance(m.get("id"), int):
        return False
    typ = m.get("type")
    if not isinstance(typ, str):
        return False
    if typ == "conversation/process":
        return (not set(m) - {"id", "type", "text", "agent_id", "conversation_id"}
                and isinstance(m.get("text"), str) and 0 < len(m["text"].strip()) and len(m["text"]) <= 4096
                and all(isinstance(m[k], str) and 0 < len(m[k]) <= 256
                        for k in ("agent_id", "conversation_id") if k in m))
    if typ == "assist_pipeline/run":
        # Push to talk (start_stage stt) and the optional wake-word listener (start_stage wake_word,
        # whose input carries the seconds of silence before the stage gives up, assist.js Wake.loop)
        # both run inside Home Assistant's Assist pipeline; nothing else about the run is client-controlled.
        inp = m.get("input")
        stt_input = (m.get("start_stage") == "stt" and inp == {"sample_rate": 16000}) or (
            m.get("start_stage") == "wake_word" and isinstance(inp, dict)
            and set(inp) == {"sample_rate", "timeout"} and inp.get("sample_rate") == 16000
            and type(inp.get("timeout")) is int and 1 <= inp["timeout"] <= 7200)
        return (set(m) == {"id", "type", "start_stage", "end_stage", "input"}
                and m.get("start_stage") in ("stt", "wake_word") and m["end_stage"] in ("stt", "intent", "tts")
                and stt_input)
    if typ in {"camera/capabilities", "camera/webrtc/get_client_config",
               "camera/webrtc/offer", "camera/webrtc/candidate"}:
        entity = m.get("entity_id")
        if not isinstance(entity, str) or not re.fullmatch(r"camera\.[a-z0-9_]{1,240}", entity):
            return False
        base = {"id", "type", "entity_id"}
        if typ == "camera/webrtc/offer":
            offer = m.get("offer")
            return (set(m) == base | {"offer"} and isinstance(offer, str)
                    and len(offer) <= 65536 and offer.startswith("v=0")
                    and any(line.startswith(("m=audio ", "m=video ")) for line in offer.splitlines())
                    and all(line.startswith(("m=audio ", "m=video ")) or
                            re.fullmatch(r"m=application [0-9]+ UDP/DTLS/SCTP webrtc-datachannel", line)
                            for line in offer.splitlines() if line.startswith("m=")))
        if typ == "camera/webrtc/candidate":
            ice = m.get("candidate")
            sid = m.get("session_id")
            return (set(m) == base | {"session_id", "candidate"}
                    and isinstance(sid, str) and bool(re.fullmatch("[a-zA-Z0-9_-]{1,128}", sid))
                    and isinstance(ice, dict) and not set(ice) - {"candidate", "sdpMid", "sdpMLineIndex"}
                    and isinstance(ice.get("candidate"), str) and ice["candidate"].startswith("candidate:")
                    and len(ice["candidate"]) <= 2048 and not any(c in ice["candidate"] for c in "\r\n")
                    and (ice.get("sdpMid") is None or (isinstance(ice["sdpMid"], str) and len(ice["sdpMid"]) <= 64))
                    and (ice.get("sdpMLineIndex") is None or (type(ice["sdpMLineIndex"]) is int and 0 <= ice["sdpMLineIndex"] < 64)))
        return set(m) == base
    if typ == "history/history_during_period":
        # Restrict to one sensor and a single day. No arbitrary history dump.
        if set(m) - {"id", "type", "start_time", "end_time", "entity_ids", "minimal_response", "no_attributes", "significant_changes_only"}:
            return False
        ids = m.get("entity_ids")
        if not isinstance(ids, list) or len(ids) != 1 or not isinstance(ids[0], str) or not ids[0].startswith("sensor.") or not ENTITY.fullmatch(ids[0]):
            return False
        try:
            start = datetime.fromisoformat(m["start_time"].replace("Z", "+00:00"))
            end = datetime.fromisoformat(m["end_time"].replace("Z", "+00:00"))
            return (timedelta(0) < end - start <= timedelta(hours=25) and
                    start >= datetime.now(timezone.utc) - timedelta(days=4) and
                    end <= datetime.now(timezone.utc) + timedelta(minutes=2) and
                    m.get("no_attributes") is True and m.get("minimal_response") is True)
        except (TypeError, ValueError, KeyError, AttributeError):
            return False
    if typ in READ:
        return True
    if typ == "subscribe_events":
        return m.get("event_type") in EVENTS
    if typ != "call_service":
        return False
    domain, service = m.get("domain"), m.get("service")
    if not isinstance(domain, str) or service not in SERVICES.get(domain, "").split():
        return False
    target, data = m.get("target") or {}, m.get("service_data") or {}
    if not isinstance(target, dict) or not isinstance(data, dict):
        return False
    # Only explicitly targeted entities, not entire areas/devices or "all".
    if set(target) - {"entity_id"} or set(data) & {"entity_id", "area_id", "device_id", "floor_id", "label_id"}:
        return False
    ids = target.get("entity_id")
    if not ids:
        return domain == "music_assistant" and service in {"search", "get_library"}
    ids = [ids] if isinstance(ids, str) else ids
    return (isinstance(ids, list) and 0 < len(ids) <= 40 and
            all(isinstance(x, str) and ENTITY.fullmatch(x) and
                (x.startswith(domain + ".") or (domain == "music_assistant" and x.startswith("media_player.")))
                for x in ids))

@web.middleware
async def protection(request, handler):
    remote = request.remote
    allowed = {"127.0.0.1", "::1"} if request.app["local"] else {"172.30.32.2"}
    if remote not in allowed:
        return web.json_response({"error": "HA ingress only"}, status=403)
    gate = guest_gate(request)
    if gate is not None:
        return gate
    try:
        return await handler(request)
    except web.HTTPException as exc:
        return exc

async def headers(request, response):
    # the Depth Effect runtime and weights (www/vendor, versioned paths, 20 MB) may be kept by the browser for a day:
    # they are read only when a photo asks for the effect, and only when the page loads
    response.headers["Cache-Control"] = ("private, max-age=86400" if request.path.startswith(("/vendor/ort-1.18.0/", "/vendor/u2netp/", "/news/image")) else "no-store")
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["Content-Security-Policy"] = CSP

def display_of(request):
    """The display a request comes from: the header every HomeMode page sends, else the query parameter."""
    did = request.headers.get("X-HomeView-Display") or request.query.get("display") or ""
    return did if DISPLAY_ID.fullmatch(did) else ""


def access_for(app, did):
    """(mode, policy): the policy is not None only for a display the gateway restricts."""
    mode = app["access"].mode(did)
    if mode in ("guest", "untrusted"):
        return mode, app["access"].policy_for(did)
    return mode, None


GUEST_PUBLIC_IDS = ("sun.sun", "sensor.date", "sensor.time")


def guest_entity_ok(entity, policy):
    """Is this entity's state, history and pictures served to a guest display?"""
    if not isinstance(entity, str):
        return False
    if entity in policy["devices"] or entity in GUEST_PUBLIC_IDS or entity.startswith("weather."):
        return True
    if policy["media"] and entity.startswith("media_player."):
        return True
    if policy["cameras"] and entity.startswith("camera."):
        return True
    if policy["calendar"] and entity.startswith("calendar."):
        return True
    if policy["reminders"] and entity.startswith("todo."):
        return True
    return False


def _ids(v):
    if isinstance(v, str):
        return [v]
    return v if isinstance(v, list) else []


def guest_allowed(m, policy):
    """What a display in Guest Mode may still send to Home Assistant, on top of permitted().
    States, events, images and commands are all held to the allowlists in the policy; anything not named is refused."""
    typ = m["type"]
    if typ in ("ping", "get_config", "get_states", "unsubscribe_events"):
        return True
    if typ == "subscribe_events":
        return m.get("event_type") == "state_changed"
    if typ == "history/history_during_period":
        return all(guest_entity_ok(e, policy) for e in _ids(m.get("entity_ids")))
    if typ == "call_service":
        domain, service = m.get("domain"), m.get("service")
        ids = _ids((m.get("target") or {}).get("entity_id"))
        if domain + "." + service in policy["actions"] and ids and all(i in policy["devices"] for i in ids):
            return True
        if domain == "weather" and ids and all(i.startswith("weather.") for i in ids):
            return True
        if policy["calendar"] and domain == "calendar" and service == "get_events":
            return True
        if policy["reminders"] and domain == "todo":
            return True
        if policy["media"] and domain in ("media_player", "music_assistant") and all(i.startswith("media_player.") for i in ids):
            return True
        if policy["automations"] and domain in ("scene", "script", "automation") and ids and all(i in policy["devices"] for i in ids):
            return True
        return False
    if typ.startswith(("conversation/", "assist_pipeline/")):
        return policy["assistant"]
    if typ.startswith("camera/"):
        return policy["cameras"] and guest_entity_ok(m.get("entity_id"), policy)
    if typ.startswith(("media_player/", "media_source/", "music_assistant/", "search/")):
        return policy["media"]
    if typ.startswith("persistent_notification/"):
        return policy["notifications"]
    return False


def guest_packet(p, states_ids, policy):
    """A packet on its way to a guest display, trimmed, or None when it must not arrive at all."""
    if not isinstance(p, dict):
        return None
    if p.get("type") == "event":
        ev = p.get("event") or {}
        if ev.get("event_type") in ("homeassistant_started", "homeassistant_stop"):
            return p
        d = ev.get("data") or {}
        return p if ev.get("event_type") == "state_changed" and guest_entity_ok(d.get("entity_id"), policy) else None
    if p.get("type") == "result" and p.get("id") in states_ids:
        res = p.get("result")
        if isinstance(res, list):
            return dict(p, result=[s for s in res if isinstance(s, dict) and guest_entity_ok(s.get("entity_id"), policy)])
        if isinstance(res, dict):
            return dict(p, result={k: v for k, v in res.items() if guest_entity_ok(k, policy)})
    return p


def guest_wire(data, states_ids, policy):
    """The websocket text for a guest display, or None when the whole packet is dropped."""
    try:
        packet = json.loads(data)
    except (ValueError, TypeError):
        return None
    if isinstance(packet, list):
        kept = [x for x in packet if guest_packet(x, states_ids, policy) is not None]
        return json.dumps(kept) if kept else None
    kept = guest_packet(packet, states_ids, policy)
    return None if kept is None else (data if kept is packet else json.dumps(kept))


async def configuration(request):
    did = display_of(request)
    mode, policy = access_for(request.app, did)
    if mode == "owner":
        policy = request.app["access"].policy_for(did)   # the owner's own guest policy: the Settings page previews it
    return web.json_response({"version": VERSION, "ha_configured": bool(request.app["token"]),
                              "gateway_nonce": NONCE, "mode": "ha",
                              "access": {"display": did, "pinSet": request.app["access"].configured(), "mode": mode, "policy": policy,
                                         "name": (request.app["access"].display(did) or {}).get("name")},
                              "news": bool(request.app["news"].sources())})


def guest_denied(what):
    return web.json_response({"error": "Not available in Guest Mode", "what": what}, status=403)


def guest_gate(request):
    """Guest Mode for HTTP: private files, profile writes, the recipe import and the picture proxy are refused
    for a restricted display. Nothing is refused when no owner PIN is configured (as in 1.1.0)."""
    mode, policy = access_for(request.app, display_of(request))
    if policy is None:
        return None
    p = request.path
    if p.startswith("/photos/"):
        if request.method == "POST" or not policy["photos"]:
            return guest_denied("photos")
        return None
    if p == "/profile" and request.method == "POST":
        return guest_denied("profile")
    if p.startswith("/api/"):
        return guest_denied("profile")
    if p.startswith("/news/"):
        return None if policy["news"] else guest_denied("news")
    if p.startswith("/ha/api/"):
        kind, _, rest = p[len("/ha/api/"):].partition("/")
        entity = rest.split("?")[0].split("/")[0]
        if kind in ("camera_proxy", "camera_proxy_stream"):
            return None if policy["cameras"] and entity in policy["devices"] else guest_denied("cameras")
        if kind in ("media_player_proxy", "media_player_artwork"):
            return None if policy["media"] and entity.startswith("media_player.") else guest_denied("media")
        if kind == "tts_proxy":
            return None if policy["assistant"] else guest_denied("assistant")
        if kind == "image_proxy" and entity.startswith("image."):
            return None if policy["photos"] else guest_denied("photos")
        return guest_denied("ha")
    return None

import ipaddress
import urllib.parse

# ---- narrow recipe-import service (Safari / Recipe Reader workstream) ----
# The browser page cannot read cross-origin recipe sites, so this one endpoint
# fetches one explicitly chosen public page and returns ONLY its structured
# recipe data (JSON-LD scripts, microdata text and the title) — never the HTML.
# It is deliberately not a general proxy: one URL in, bounded structured text out.
RECIPE_MAX = 2 * 1024 * 1024
RECIPE_TIMEOUT = 10
RECIPE_REDIRECTS = 3
LDJSON = re.compile(rb"<script[^>]*application/ld\+json[^>]*>(.*?)</script>", re.S | re.I)
TITLE = re.compile(rb"<title[^>]*>(.*?)</title>", re.S | re.I)
MD_ITEM = re.compile(rb"<[^>]*itemtype=[\"']https?://schema\.org/Recipe[\"'][^>]*>(.*?)</(div|section|article|body)>", re.S | re.I)


def recipe_url_ok(value):
    """Only a public http(s) URL, no credentials, no fragments, bounded length."""
    try:
        u = urllib.parse.urlsplit(value)
        port = u.port
    except ValueError:
        return None
    if u.scheme not in ("http", "https") or not u.hostname or u.username or u.password or len(value) > 2000:
        return None
    if port is not None and not (1 <= port <= 65535):
        return None
    return u


async def recipe_resolve(host, port):
    """Every A/AAAA record must be globally routable; DNS rebinding is blocked by
    re-resolving and re-validating on every redirect hop."""
    try:
        infos = await asyncio.get_running_loop().getaddrinfo(host, port or 80, type=socket.SOCK_STREAM)
    except OSError:
        return False
    for info in infos or []:
        try:
            addr = ipaddress.ip_address(info[4][0])
        except ValueError:
            return False
        if not addr.is_global or addr.is_multicast or addr.is_reserved or addr.is_link_local or addr.is_loopback:
            return False
    return bool(infos)


def recipe_extract(body):
    """Structured data only: JSON-LD scripts, microdata text and the page title."""
    jsonld = [m.group(1)[:RECIPE_MAX // 2].decode("utf-8", "replace") for m in LDJSON.finditer(body)]
    md = None
    m = MD_ITEM.search(body)
    if m:
        scope = m.group(1)
        items = re.findall(rb"<[^>]*itemprop=[\"']([A-Za-z]+)[\"'][^>]*>(?:[^<]*)", scope)
        microdata = {}
        for mm in re.finditer(rb"<[^>]*itemprop=[\"']([A-Za-z]+)[\"'][^>]*(?:content=[\"']([^\"]*)[\"'])?[^>]*>([^<]*)", scope):
            name = mm.group(1).decode("ascii", "replace")
            value = (mm.group(2) or mm.group(3) or b"").decode("utf-8", "replace").strip()
            if name not in microdata and value:
                microdata[name] = value
        md = microdata or None
    title = TITLE.search(body)
    return {"jsonld": jsonld, "microdata": md,
            "title": (title.group(1).decode("utf-8", "replace").strip() if title else "")[:200]}


async def recipe_import(request):
    try:
        body = await request.json()
    except Exception:
        return web.json_response({"ok": False, "error": "JSON only"}, status=400)
    if not isinstance(body, dict):
        return web.json_response({"ok": False, "error": "bad request"}, status=400)
    parts = recipe_url_ok(str(body.get("url") or ""))
    if not parts:
        return web.json_response({"ok": False, "error": "Only a full public http(s) recipe address is allowed."}, status=400)
    url = urllib.parse.urlunsplit(parts)
    # Never forward this gateway's credentials or cookies to a recipe site.
    async with ClientSession(headers={"User-Agent": "HomeMode-Recipe-Reader/1.2.0"},
                             cookie_jar=None, timeout=ClientTimeout(total=RECIPE_TIMEOUT)) as session:
        for hop in range(RECIPE_REDIRECTS + 1):
            if not await recipe_resolve(parts.hostname, parts.port):
                return web.json_response({"ok": False, "error": "That address is not a public website."}, status=400)
            try:
                async with session.get(url, allow_redirects=False) as resp:
                    if resp.status in (301, 302, 303, 307, 308):
                        loc = resp.headers.get("Location", "")
                        parts = recipe_url_ok(urllib.parse.urljoin(url, loc))
                        if not parts:
                            return web.json_response({"ok": False, "error": "The site redirected somewhere not allowed."}, status=400)
                        url = urllib.parse.urlunsplit(parts)
                        continue
                    if resp.status != 200:
                        return web.json_response({"ok": False, "error": "The page answered %d." % resp.status}, status=200)
                    size = resp.headers.get("Content-Length")
                    if size and size.isdigit() and int(size) > RECIPE_MAX:
                        return web.json_response({"ok": False, "error": "That page is too large to read here."}, status=200)
                    data = await resp.content.read(RECIPE_MAX + 1)
                    if len(data) > RECIPE_MAX:
                        return web.json_response({"ok": False, "error": "That page is too large to read here."}, status=200)
                    out = recipe_extract(data)
                    return web.json_response({"ok": True, **out})
            except (asyncio.TimeoutError, OSError):
                return web.json_response({"ok": False, "error": "The page took too long to answer."}, status=200)
    return web.json_response({"ok": False, "error": "Too many redirects."}, status=200)


FRAME_BLOCKERS = re.compile(r"^\s*(deny|sameorigin)\s*$", re.I)
FRAME_ANCESTORS = re.compile(r"frame-ancestors\s+([^;]*)", re.I)


def header(headers, name):
    """One header, whatever the case of its name (aiohttp's mapping is case-insensitive; a plain dict is not)."""
    lower = name.lower()
    for key in headers.keys():
        if key.lower() == lower:
            return headers[key]
    return ""


def headers_all(headers, name):
    lower = name.lower()
    if hasattr(headers, "getall"):
        return headers.getall(name) if name in headers or any(k.lower() == lower for k in headers) else []
    return [value for key, value in headers.items() if key.lower() == lower]


def frame_policy(headers):
    """Whether a site's own headers allow another site to frame it (X-Frame-Options, CSP frame-ancestors).
    The browser enforces these anyway; the probe only lets the browser say so instead of showing a blank frame."""
    xfo = header(headers, "x-frame-options")
    if FRAME_BLOCKERS.match(xfo):
        return False, "x-frame-options"
    for value in headers_all(headers, "content-security-policy"):
        m = FRAME_ANCESTORS.search(value or "")
        if m:
            sources = [t.strip().lower() for t in m.group(1).split()]
            if "*" not in sources:
                return False, "frame-ancestors"
    return True, None


async def frame_check(request):
    """Safari's framing probe: GET ?url=... asks whether a public site allows itself to be framed. The same
    public-host guard as recipe import; one request, headers only, nothing of this gateway is forwarded."""
    parts = recipe_url_ok(str(request.query.get("url") or ""))
    if not parts:
        return web.json_response({"ok": False, "error": "Only a full public http(s) address is allowed."}, status=400)
    url = urllib.parse.urlunsplit(parts)
    async with ClientSession(headers={"User-Agent": "HomeMode-Browser/1.2.0", "Accept": "text/html,*/*;q=0.8"},
                             cookie_jar=None, timeout=ClientTimeout(total=RECIPE_TIMEOUT)) as session:
        for hop in range(RECIPE_REDIRECTS + 1):
            if not await recipe_resolve(parts.hostname, parts.port):
                return web.json_response({"ok": False, "error": "That address is not a public website."}, status=400)
            try:
                async with session.get(url, allow_redirects=False) as resp:
                    if resp.status in (301, 302, 303, 307, 308):
                        loc = resp.headers.get("Location", "")
                        parts = recipe_url_ok(urllib.parse.urljoin(url, loc))
                        if not parts:
                            return web.json_response({"ok": False, "error": "The site redirected somewhere not allowed."}, status=400)
                        url = urllib.parse.urlunsplit(parts)
                        continue
                    framable, reason = frame_policy(resp.headers)
                    return web.json_response({"ok": True, "framable": framable, "status": resp.status, "reason": reason, "url": url})
            except (asyncio.TimeoutError, OSError):
                return web.json_response({"ok": False, "error": "The site took too long to answer."}, status=200)
    return web.json_response({"ok": False, "error": "Too many redirects."}, status=200)


async def connect_upstream(app):
    token = app["token"]
    if not token:
        raise RuntimeError("HA token unavailable")
    ws = await app["client"].ws_connect(app["core"] + "/websocket",
                                       headers={"Authorization": "Bearer " + token},
                                       heartbeat=30, max_msg_size=16*1024*1024)
    try:
        first = await asyncio.wait_for(ws.receive_json(), 10)
        if first.get("type") == "auth_required":
            await ws.send_json({"type": "auth", "access_token": token})
            first = await asyncio.wait_for(ws.receive_json(), 10)
        if first.get("type") != "auth_ok":
            raise RuntimeError("HA authentication failed")
        return ws, {"type": "auth_ok", "ha_version": first.get("ha_version", "")}
    except BaseException:
        await ws.close()
        raise

async def websocket(request):
    if not hmac.compare_digest(request.query.get("nonce", ""), NONCE):
        raise web.HTTPForbidden()
    if not request.app["token"]:
        raise web.HTTPServiceUnavailable(text="HA connection unavailable")
    try:
        upstream, auth = await connect_upstream(request.app)
    except Exception:
        raise web.HTTPServiceUnavailable(text="Cannot connect to local Home Assistant")
    browser = web.WebSocketResponse(heartbeat=30, max_msg_size=256*1024)
    try:
        await browser.prepare(request)
        await browser.send_json(auth)
        # Only accept PCM for a handler issued to this socket by HA Assist.
        runs = {}
        # Guest Mode: the policy is looked up by the display this socket belongs to (never trusted from the page's content).
        policy = access_for(request.app, display_of(request))[1]
        states_ids = set()
        async def to_ha():
            async for msg in browser:
                if msg.type == WSMsgType.BINARY:
                    data = msg.data
                    if data and len(data) <= 32769 and len(data) % 2 and data[0] in runs.values():
                        await upstream.send_bytes(data)
                        if len(data) == 1:
                            for key, handler in list(runs.items()):
                                if handler == data[0]:
                                    runs.pop(key, None)
                    continue
                if msg.type != WSMsgType.TEXT: continue
                try: obj = json.loads(msg.data)
                except (ValueError, TypeError): continue
                if permitted(obj) and obj["id"] not in runs and (obj["type"] != "assist_pipeline/run" or len(runs) < 4) \
                        and (policy is None or guest_allowed(obj, policy)):
                    if obj["type"] == "assist_pipeline/run":
                        runs[obj["id"]] = None
                    if policy is not None and obj["type"] == "get_states":
                        states_ids.add(obj["id"])
                    await upstream.send_json(obj)
                elif isinstance(obj, dict) and isinstance(obj.get("id"), int):
                    await browser.send_json({"id": obj["id"], "type": "result", "success": False,
                                             "error": {"code": "not_allowed", "message": "Not supported by HomeMode local gateway"}})
        async def to_browser():
            async for msg in upstream:
                if msg.type == WSMsgType.TEXT:
                    if runs:
                        packet = json.loads(msg.data)
                        for reply in packet if isinstance(packet, list) else [packet]:
                            if not isinstance(reply, dict) or reply.get("id") not in runs:
                                continue
                            event = reply.get("event") or {}
                            if event.get("type") == "run-start":
                                handler = (event.get("data") or {}).get("runner_data", {}).get("stt_binary_handler_id")
                                if type(handler) is int and 0 <= handler <= 255:
                                    runs[reply["id"]] = handler
                            if event.get("type") in ("error", "run-end") or reply.get("success") is False:
                                runs.pop(reply["id"], None)
                    if policy is None:
                        await browser.send_str(msg.data)
                        continue
                    wire = guest_wire(msg.data, states_ids, policy)
                    if wire is not None:
                        await browser.send_str(wire)
        tasks = [asyncio.create_task(to_ha()), asyncio.create_task(to_browser())]
        try:
            await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
        finally:
            for task in tasks: task.cancel()
            await asyncio.gather(*tasks, return_exceptions=True)
    finally:
        await upstream.close()
        await browser.close()
    return browser

async def pairing_image(request):
    """Keep pairing credentials out of browser URLs and ingress logs."""
    import base64
    if not hmac.compare_digest(request.headers.get("X-HomeView-Nonce", ""), NONCE):
        raise web.HTTPForbidden()
    if request.content_length is None or request.content_length > 160:
        raise web.HTTPBadRequest()
    key = await request.text()
    if not re.fullmatch(r"[A-Za-z0-9_]{1,64}-[0-9a-f]{64}", key):
        raise web.HTTPBadRequest()
    url = request.app["core"] + "/api/homekit/pairingqr?" + key
    try:
        async with request.app["client"].get(url, headers={"Authorization": "Bearer " + request.app["token"]},
                allow_redirects=False, timeout=ClientTimeout(total=8)) as response:
            if response.status != 200 or response.content_type not in ("image/svg+xml", "image/png"):
                raise web.HTTPBadGateway()
            data = bytearray()
            async for chunk in response.content.iter_chunked(32768):
                data.extend(chunk)
                if len(data) > 1024*1024:
                    raise web.HTTPBadGateway()
            return web.json_response({"src": "data:" + response.content_type + ";base64," + base64.b64encode(data).decode("ascii")})
    except (asyncio.TimeoutError, OSError):
        raise web.HTTPBadGateway()

async def image(request):
    path = request.match_info["path"]
    if not IMAGE.fullmatch(path) or not request.app["token"]:
        raise web.HTTPNotFound()
    # Prevent browser-supplied URL redirections or access to arbitrary HA endpoints.
    try:
        async with request.app["client"].get(request.app["core"] + "/" + path,
                params={k: v for k, v in request.query.items() if k in {"token", "t"}},
                headers={"Authorization": "Bearer " + request.app["token"]},
                allow_redirects=False, timeout=ClientTimeout(total=None if path.startswith("api/camera_proxy_stream/") else 15, sock_read=20, connect=10)) as response:
            typ = response.content_type
            if response.status != 200:
                raise web.HTTPBadGateway()
            if path.startswith("api/camera_proxy_stream/") and typ.startswith("multipart/"):
                stream = web.StreamResponse(headers={"Content-Type": response.headers["Content-Type"]})
                await stream.prepare(request)
                try:
                    async for chunk in response.content.iter_chunked(32768):
                        await stream.write(chunk)
                except (ConnectionError, asyncio.TimeoutError):
                    pass
                return stream
            if request.query.get("multipart") == "1" and path.startswith("api/camera_proxy_stream/"):
                raise web.HTTPBadGateway()
            # TTS answers from an Assist pipeline arrive as small audio files through tts_proxy.
            allowed = ({"audio/mpeg", "audio/ogg", "audio/wav", "audio/x-wav", "audio/mp4", "audio/aac", "audio/flac", "audio/opus"}
                       if path.startswith("api/tts_proxy/") else {"image/jpeg", "image/png", "image/webp", "image/gif"})
            if typ not in allowed:
                raise web.HTTPBadGateway()
            body = bytearray()
            async for chunk in response.content.iter_chunked(65536):
                body.extend(chunk)
                if len(body) > 12*1024*1024:
                    raise web.HTTPRequestEntityTooLarge(max_size=12*1024*1024, actual_size=len(body))
            return web.Response(body=bytes(body), content_type=typ)
    except (asyncio.TimeoutError, OSError):
        raise web.HTTPBadGateway()

def photo_write(request):
    if not hmac.compare_digest(request.headers.get("X-HomeView-Nonce", ""), NONCE):
        raise web.HTTPForbidden()

async def profile_read(request):
    try:
        async with request.app["profile_lock"]:
            profile = await asyncio.to_thread(request.app["profile"].read)
        return web.json_response({"profile": profile})
    except OSError:
        return web.json_response({"error": "Profile storage could not be read."}, status=503)

async def profile_update(request):
    photo_write(request)
    if request.content_type != "application/json":
        raise web.HTTPUnsupportedMediaType()
    if (request.content_length or 0) > MAX_PROFILE:
        raise web.HTTPRequestEntityTooLarge(max_size=MAX_PROFILE, actual_size=request.content_length)
    try:
        raw = bytearray()
        async for chunk in request.content.iter_chunked(16384):
            raw.extend(chunk)
            if len(raw) > MAX_PROFILE:
                raise web.HTTPRequestEntityTooLarge(max_size=MAX_PROFILE, actual_size=len(raw))
        patch = json.loads(raw)
        async with request.app["profile_lock"]:
            profile = await asyncio.to_thread(request.app["profile"].update, patch)
        return web.json_response({"profile": profile})
    except (ProfileError, ValueError, UnicodeError, asyncio.IncompleteReadError) as exc:
        return web.json_response({"error": str(exc) if isinstance(exc, ProfileError) else "Invalid profile update."}, status=400)
    except OSError:
        return web.json_response({"error": "Profile could not be saved to Home Assistant."}, status=503)

# ---- Guest Mode policy (the owner's side): PIN, verification, policy; every write needs the nonce like the photo writes ----
PIN_TRIES = 5
PIN_WINDOW = 60
pin_tries = {}


def pin_limited(remote):
    count, since = pin_tries.get(remote, (0, 0))
    return count >= PIN_TRIES and time.time() - since < PIN_WINDOW


def pin_failed(remote):
    count, since = pin_tries.get(remote, (0, 0))
    now = time.time()
    pin_tries[remote] = ((count if now - since < PIN_WINDOW else 0) + 1, since if now - since < PIN_WINDOW and count else now)


async def access_body(request):
    if request.content_type != "application/json":
        raise web.HTTPUnsupportedMediaType()
    try:
        raw = await request.content.read(8192)
        body = json.loads(raw)
    except (ValueError, UnicodeError, asyncio.IncompleteReadError):
        body = None
    if not isinstance(body, dict):
        raise web.HTTPBadRequest(text="Invalid request")
    return body


def access_target(request, body):
    """The display an access write is about: the one named in the body, else the caller's. A restricted display
    (guest or untrusted) may only act as itself."""
    caller = display_of(request)
    target = body.get("display") or caller
    if access_for(request.app, caller)[1] is not None and target != caller:
        raise web.HTTPForbidden(text="A guest display may only act as itself")
    return target if isinstance(target, str) and DISPLAY_ID.fullmatch(target) else ""


def access_state(app, did):
    mode, policy = access_for(app, did)
    if mode == "owner":
        policy = app["access"].policy_for(did)   # the owner's saved policy (kept from its own Guest Mode) for the Settings page
    return {"pinSet": app["access"].configured(), "mode": mode, "display": did, "policy": policy,
            "name": (app["access"].display(did) or {}).get("name")}


async def access_get(request):
    return web.json_response(access_state(request.app, display_of(request) or request.query.get("display")))


async def access_summary(request):
    if access_for(request.app, display_of(request))[1] is not None:
        return guest_denied("access")
    return web.json_response({"pinSet": request.app["access"].configured(), "displays": request.app["access"].summary()["displays"]})


def pin_error(request, message):
    pin_failed(request.remote)
    return web.json_response({"error": message}, status=403)


async def access_setup(request):
    """Sets (or changes) the owner PIN; the display it is set on becomes an owner display."""
    photo_write(request)
    body = await access_body(request)
    if pin_limited(request.remote):
        return web.json_response({"error": "Too many attempts. Wait a minute."}, status=429)
    try:
        request.app["access"].set_pin(body.get("pin"), body.get("current"))
    except AccessError as exc:
        return pin_error(request, str(exc))
    pin_tries.pop(request.remote, None)
    did = display_of(request)
    if did:
        request.app["access"].trust(did, body["pin"])
    return web.json_response(access_state(request.app, did))


async def access_enter(request):
    """Into Guest Mode on a display: anyone may restrict a display; the gateway enforces the policy from here on."""
    photo_write(request)
    body = await access_body(request)
    did = access_target(request, body)
    try:
        request.app["access"].enter(did, body.get("policy"), body.get("name"))
    except AccessError as exc:
        return web.json_response({"error": str(exc)}, status=400)
    return web.json_response(access_state(request.app, did))


async def access_exit(request):
    """Out of Guest Mode: the owner's PIN; without a PIN configured nothing is enforced, so nothing is needed."""
    photo_write(request)
    body = await access_body(request)
    did = access_target(request, body)
    app = request.app
    if not app["access"].configured():
        try:
            app["access"].exit(did, None)
        except AccessError as exc:
            return web.json_response({"error": str(exc)}, status=400)
        return web.json_response(access_state(app, did))
    if pin_limited(request.remote):
        return web.json_response({"error": "Too many attempts. Wait a minute."}, status=429)
    try:
        app["access"].exit(did, body.get("pin"))
    except AccessError:
        return pin_error(request, "Wrong PIN.")
    pin_tries.pop(request.remote, None)
    return web.json_response(access_state(app, did))


async def access_trust(request):
    """Marks a display as the owner's (once per display, with the PIN)."""
    photo_write(request)
    body = await access_body(request)
    did = access_target(request, body)
    if not request.app["access"].configured():
        return web.json_response({"error": "No owner PIN is set."}, status=400)
    if pin_limited(request.remote):
        return web.json_response({"error": "Too many attempts. Wait a minute."}, status=429)
    try:
        request.app["access"].trust(did, body.get("pin"), body.get("name"))
    except AccessError:
        return pin_error(request, "Wrong PIN.")
    pin_tries.pop(request.remote, None)
    return web.json_response(access_state(request.app, did))


async def access_policy(request):
    """Changes the guest policy of a display: an owner with the PIN (or anyone, when no PIN is configured)."""
    photo_write(request)
    body = await access_body(request)
    did = access_target(request, body)
    app = request.app
    policy = clean_policy(body.get("policy"))
    if app["access"].configured() and pin_limited(request.remote):
        return web.json_response({"error": "Too many attempts. Wait a minute."}, status=429)
    try:
        app["access"].set_policy(did, policy, body.get("pin"))
    except AccessError as exc:
        return pin_error(request, "Wrong PIN.") if "PIN" in str(exc) else web.json_response({"error": str(exc)}, status=400)
    pin_tries.pop(request.remote, None)
    return web.json_response(access_state(app, did))


async def photos_list(request):
    store = request.app["photos"]
    async with request.app["photos_lock"]:
        available = await asyncio.to_thread(store.available)
        photos = await asyncio.to_thread(store.list) if available else []
        try:
            folders = await asyncio.to_thread(store.folders)
        except (OSError, PhotoError):
            folders = None
    return web.json_response({"folders": folders, "available": available, "where": store.where, "photos": photos,
                              "slug": "local_homeview_os", "max_bytes": MAX_BYTES,
                              "reason": None if available else "Home Assistant photo storage is not writable. Check free space and restart HomeMode."})

async def photo_upload(request):
    photo_write(request)
    if request.content_type != "image/jpeg":
        return web.json_response({"error": "Only resized JPEG photos are accepted."}, status=415)
    if request.content_length is not None and request.content_length > MAX_BYTES:
        return web.json_response({"error": "That photo is too large."}, status=413)
    async with request.app["photos_lock"]:
        try:
            raw = await request.read()
            photo = await asyncio.to_thread(request.app["photos"].add, raw)
        except PhotoError as exc:
            return web.json_response({"error": str(exc)}, status=400)
        except OSError:
            return web.json_response({"error": "Could not access Home Assistant photo storage."}, status=503)
    return web.json_response({"photo": photo})

async def photo_folder(request):
    photo_write(request)
    if request.content_type != "application/json" or not 0 < (request.content_length or 0) <= 32768:
        raise web.HTTPBadRequest()
    try:
        obj = await request.json()
        async with request.app["photos_lock"]:
            folder = await asyncio.to_thread(request.app["photos"].edit_folder, obj)
        return web.json_response({"folder": folder})
    except (PhotoError, ValueError) as exc:
        return web.json_response({"error": str(exc) if isinstance(exc, PhotoError) else "Invalid request."}, status=400)
    except OSError:
        return web.json_response({"error": "Cannot save folders."}, status=503)

async def photo_metadata(request):
    photo_write(request)
    if request.content_type != "application/json" or not 0 < (request.content_length or 0) <= 4096:
        raise web.HTTPBadRequest()
    try:
        obj = await request.json()
        async with request.app["photos_lock"]:
            metadata = await asyncio.to_thread(request.app["photos"].edit_metadata, obj)
        return web.json_response({"metadata": metadata})
    except (PhotoError, ValueError) as exc:
        return web.json_response({"error": str(exc)}, status=400)
    except OSError:
        return web.json_response({"error": "Could not save photo details."}, status=503)

async def photo_delete(request):
    photo_write(request)
    if request.content_type != "application/json" or (request.content_length or 0) > 4096:
        raise web.HTTPBadRequest()
    try:
        obj = await request.json()
        name = obj.get("name") if isinstance(obj, dict) else None
        async with request.app["photos_lock"]:
            await asyncio.to_thread(request.app["photos"].delete, name)
    except (ValueError, PhotoError, OSError):
        return web.json_response({"error": "Photo not found or could not be removed."}, status=400)
    return web.json_response({"ok": True})

async def photo_file(request):
    store = request.app["photos"]
    name = request.match_info["name"]
    try:
        path = store.path(name, request.match_info["kind"] == "thumb")
        if not path.is_file() and request.match_info["kind"] == "thumb":
            path = store.path(name)
        if not path.is_file():
            raise web.HTTPNotFound()
        return web.FileResponse(path, headers={"Content-Type": "image/jpeg"})
    except PhotoError:
        raise web.HTTPNotFound()

async def static(request):
    path = request.match_info.get("path", "") or "index.html"
    if path == "upload" or (path == "index.html" and request.query.get("upload") == "1"):
        path = "upload.html"
    if "\\" in path or any(x in (".", "..") for x in path.split("/")):
        raise web.HTTPNotFound()
    file = (ROOT / path).resolve()
    if not file.is_relative_to(ROOT) or not file.is_file():
        raise web.HTTPNotFound()
    return web.FileResponse(file, headers={"Content-Type": mimetypes.guess_type(str(file))[0] or "application/octet-stream"})

async def not_supported(request):
    return web.json_response({"error": "This endpoint is not part of the local HomeMode gateway"}, status=405)

async def news_catalog(request):
    return web.json_response(request.app["news"].directory())


async def news_stories(request):
    """Headlines for catalogue ids only; refresh=1 asks for a fresh fetch (still limited per publisher)."""
    known = {s["id"] for s in request.app["news"].sources()}
    ids = [s for s in request.query.get("sources", "").split(",") if s in known]
    force = request.query.get("refresh") == "1"
    async with request.app["news_lock"]:
        result = await request.app["news"].stories(ids, force)
    return web.json_response(result)


async def news_image(request):
    try:
        data, ct = await request.app["news"].image_bytes(request.query.get("u") or "")
    except (FeedError, asyncio.TimeoutError, OSError) as exc:
        return web.json_response({"error": "Picture not available: " + str(exc)[:80]}, status=502)
    return web.Response(body=data, content_type=ct)


async def client_context(app):
    async with ClientSession(timeout=ClientTimeout(total=30, connect=10)) as client:
        app["client"] = client
        yield

def create_app(*, local=False, core=CORE, token=TOKEN, photos=None, profile_path=None, access_path=None, news_path=None):
    app = web.Application(middlewares=[protection], client_max_size=MAX_BYTES)
    app.update(local=local, core=core, token=token)
    data_dir = (profile_path and Path(profile_path).parent) or (Path.home() / ".homeview-os" if local else Path("/data/homeview_os"))
    app["access"] = AccessStore(access_path or data_dir / "access.json")
    app["news"] = NewsService(Path(__file__).resolve().parent / "news_catalog.json", news_path or data_dir / "news-cache.json")
    app["news_lock"] = asyncio.Lock()
    app["photos"] = photos or (PhotoStore(Path.home() / ".homeview-os/photos", Path.home() / ".homeview-os/thumbs", "data") if local else PhotoStore.deployed())
    app["photos_lock"] = asyncio.Lock()
    app["profile"] = ProfileStore(profile_path or (Path.home() / ".homeview-os/profile.json" if local else Path("/data/homeview_os/profile.json")))
    app["profile_lock"] = asyncio.Lock()
    app.cleanup_ctx.append(client_context)
    app.on_response_prepare.append(headers)
    app.router.add_get("/config.json", configuration)
    app.router.add_get("/access/state", access_get)
    app.router.add_get("/access/summary", access_summary)
    app.router.add_post("/access/setup", access_setup)
    app.router.add_post("/access/enter", access_enter)
    app.router.add_post("/access/exit", access_exit)
    app.router.add_post("/access/trust", access_trust)
    app.router.add_post("/access/policy", access_policy)
    app.router.add_get("/news/catalog", news_catalog)
    app.router.add_get("/news/stories", news_stories)
    app.router.add_get("/news/image", news_image)
    app.router.add_post("/api/notification-qr", pairing_image)
    app.router.add_post("/api/recipe-import", recipe_import)
    app.router.add_get("/api/frame-check", frame_check)
    app.router.add_get("/profile", profile_read)
    app.router.add_post("/profile", profile_update)
    app.router.add_get("/ws", websocket, allow_head=False)
    app.router.add_get("/photos/list", photos_list)
    app.router.add_post("/photos/upload", photo_upload)
    app.router.add_post("/photos/folders", photo_folder)
    app.router.add_post("/photos/delete", photo_delete)
    app.router.add_post("/photos/metadata", photo_metadata)
    app.router.add_get(r"/photos/{kind:file|thumb}/{name}", photo_file)
    app.router.add_get("/ha/{path:.*}", image)
    app.router.add_get("/{path:.*}", static)
    app.router.add_route("*", "/{path:.*}", not_supported)
    return app

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--local", action="store_true", help="Loopback-only UI development; no simulated home")
    parser.add_argument("--port", type=int, default=8099)
    args = parser.parse_args()
    web.run_app(create_app(local=args.local, token="" if args.local else TOKEN),
                host="127.0.0.1" if args.local else "0.0.0.0", port=args.port, access_log=None)
