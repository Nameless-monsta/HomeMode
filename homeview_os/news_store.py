"""News for HomeMode: the bundled publisher directory and the gateway's feed fetcher.

A fresh installation has no feed entities in Home Assistant; the directory (news_catalog.json, beside this file, built from
feeds verified on the date recorded in it) lets the display choose publishers and read real headlines. Feeds are fetched by
this gateway, never by the browser, and only for catalogue ids:
- only the catalogue's own hosts, HTTPS, public addresses (a host that resolves to a private, loopback or link-local
  address is refused), no redirects except to another approved host, a byte limit and a time limit;
- XML is refused if it carries a DTD or entity declarations, then parsed with the standard parser;
- a separate client session with no Home Assistant credential, no cookies and its own user agent;
- titles and summaries are reduced to plain text and bounded; links must be http(s);
- each source is refreshed at most once per MIN_REFRESH, cached on disk with its last update, and served from the cache
  when the publisher or the internet is down (marked stale), so the face keeps yesterdays' headlines offline.
"""
import asyncio
from urllib.parse import quote, urlsplit
import hashlib
import html
import ipaddress
import json
import re
import socket
import time
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path
from xml.etree import ElementTree

from aiohttp import ClientSession, ClientTimeout, CookieJar, TCPConnector
from multidict import CIMultiDict

MAX_BYTES = 1_000_000
MAX_IMAGE = 3_000_000
TIMEOUT_S = 12
CACHE_TTL_S = 15 * 60
MIN_REFRESH_S = 10 * 60
MAX_ITEMS = 40
MAX_SUMMARY = 320
MAX_SOURCES_PER_REQUEST = 40
NS = {"atom": "http://www.w3.org/2005/Atom", "rdf": "http://www.w3.org/1999/02/22-rdf-syntax-ns#", "dc": "http://purl.org/dc/elements/1.1/"}
TAG = re.compile(r"<[^>]{1,200}>")
SPACE = re.compile(r"\s+")


class FeedError(Exception):
    pass


def plain(text, limit):
    """HTML to plain text, entities resolved, whitespace folded, bounded."""
    if not isinstance(text, str):
        return ""
    out = html.unescape(TAG.sub(" ", text))
    out = html.unescape(SPACE.sub(" ", out)).strip()
    return out[:limit]


def parse_date(text):
    """RFC 822 (RSS) or ISO 8601 (Atom) to epoch seconds, or None."""
    if not isinstance(text, str) or not text.strip():
        return None
    text = text.strip()
    try:
        d = parsedate_to_datetime(text)
        if d.tzinfo is None:
            d = d.replace(tzinfo=timezone.utc)
        return int(d.timestamp())
    except (TypeError, ValueError):
        pass
    try:
        return int(datetime.fromisoformat(text.replace("Z", "+00").replace("z", "+00")[:32]).timestamp())
    except (TypeError, ValueError):
        return None


def safe_link(url):
    if isinstance(url, str) and re.match(r"^https?://[^\s<>\"']{1,2000}$", url):
        return url
    return None


class NoCookies(CookieJar):
    def update_cookies(self, cookies, response=None):
        return


class NewsService:
    def __init__(self, catalog_path, cache_path, clock=time.time):
        self.clock = clock
        self.catalog_path = Path(catalog_path)
        self.cache_path = Path(cache_path)
        self._catalog = None
        self._cache = None
        self._attempts = {}
        self._image_slots = asyncio.Semaphore(4)

    @property
    def catalog(self):
        if self._catalog is None:
            try:
                data = json.loads(self.catalog_path.read_text(encoding="utf-8"))
            except (OSError, ValueError):
                data = {}
            self._catalog = data if isinstance(data, dict) else {}
        return self._catalog

    def sources(self):
        out = []
        for s in self.catalog.get("sources", []):
            if isinstance(s, dict) and isinstance(s.get("id"), str) and isinstance(s.get("url"), str):
                out.append(s)
        return out

    def by_id(self, sid):
        for s in self.sources():
            if s["id"] == sid:
                return s
        return None

    def directory(self):
        """What the display needs to show the directory (no feed URLs: those stay server-side)."""
        return {"title": self.catalog.get("title", "News"), "verifiedAt": self.catalog.get("verifiedAt"), "generatedAt": self.catalog.get("generatedAt"),
                "sources": [{"id": s["id"], "publisher": s.get("publisher"), "name": s.get("name") or s.get("publisher"), "language": s.get("language"),
                             "category": s.get("category"), "region": s.get("region"), "terms": s.get("terms")} for s in self.sources()]}

    def _hosts(self, source):
        hosts = [str(source.get("host") or "")]
        hosts += [str(h) for h in (source.get("hosts") or [])]
        return {h.lower() for h in hosts if h}

    def _public(self, url, hosts):
        """Only https, only an approved host, only a public address."""
        m = re.match(r"^(https?)://([^/:#?\s]+)(?::\d+)?(?:[/?#].*)?$", url or "", re.I)
        if not m or m.group(1).lower() != "https":
            return False
        host = m.group(2).lower()
        if host not in hosts:
            return False
        try:
            infos = socket.getaddrinfo(host, 443, proto=socket.IPPROTO_TCP)
        except OSError:
            return False
        for info in infos:
            try:
                ip = ipaddress.ip_address(info[4][0])
            except ValueError:
                return False
            if not ip.is_global or ip.is_multicast or ip.is_reserved:
                return False
        return True

    def _read_cache(self):
        if self._cache is None:
            try:
                data = json.loads(self.cache_path.read_text(encoding="utf-8"))
            except (OSError, ValueError):
                data = {}
            self._cache = data if isinstance(data, dict) else {}
        return self._cache

    def _write_cache(self):
        try:
            tmp = self.cache_path.with_suffix(".tmp")
            tmp.write_text(json.dumps(self._cache, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
            tmp.replace(self.cache_path)
        except OSError:
            pass

    def _picture(self, entry, source):
        # Only record approved HTTPS candidates. DNS validation happens at fetch time.
        hosts = self._hosts(source) | set(self.catalog.get("imageHosts", []))
        candidates = []
        for node in entry.iter():
            tag = node.tag.split("}")[-1].lower()
            typ = node.get("type", "").lower()
            if tag in ("thumbnail", "content") and "search.yahoo.com/mrss" in node.tag:
                if node.get("medium", "image") == "image" and (not typ or typ.startswith("image/")):
                    candidates.append((2 if tag == "content" else 1, node.get("url")))
            elif tag == "enclosure" or (tag == "link" and node.get("rel") == "enclosure"):
                if typ.startswith("image/"):
                    candidates.append((2, node.get("url") or node.get("href")))
            elif tag == "imageurl":
                candidates.append((1, node.text))
            elif tag in ("encoded", "description", "summary", "content") and node.text:
                match = re.search(r"""<img[^>]{0,1000}?\ssrc\s*=\s*["'](https://[^"']+)["']""", node.text[:16000], re.I)
                if match:
                    candidates.append((0, html.unescape(match.group(1))))
        for _, url in sorted(candidates, key=lambda x: -x[0]):
            try:
                if safe_link(url) and urlsplit(url).scheme == "https" and urlsplit(url).netloc.lower() in hosts:
                    return url
            except ValueError:
                continue
        return None

    def parse(self, raw, source):
        """RSS 2.0, Atom or RDF to plain items. Refuses anything with a document type or entity declarations."""
        text = raw.decode("utf-8", "replace") if isinstance(raw, bytes) else str(raw)
        if "<!DOCTYPE" in text.upper() or "<!ENTITY" in text.upper():
            raise FeedError("document type refused")
        try:
            root = ElementTree.fromstring(text[:MAX_BYTES * 4])
        except ElementTree.ParseError as exc:
            raise FeedError("not a feed") from exc
        items = []
        if root.tag.endswith("feed"):
            lang = root.get("{http://www.w3.org/XML/1998/namespace}lang") or ""
            for e in root.findall("atom:entry", NS)[:MAX_ITEMS]:
                link = e.find("atom:link", NS)
                href = None
                for l in e.findall("atom:link", NS):
                    if l.get("rel") in (None, "alternate"):
                        href = l.get("href")
                        break
                link = link.get("href") if link is not None else href
                items.append(self._item(e.findtext("atom:title", default="", namespaces=NS), e.findtext("atom:summary", default="", namespaces=NS) or e.findtext("atom:content", default="", namespaces=NS),
                                        e.findtext("atom:updated", default="", namespaces=NS) or e.findtext("atom:published", default="", namespaces=NS), href or (link or None), e.findtext("atom:id", default="", namespaces=NS), source, self._picture(e, source)))
            return [i for i in items if i], lang
        channel = root if root.tag.endswith("RDF") else root.find("channel")
        if channel is None:
            raise FeedError("no channel")
        base = channel.findtext("language") or ""
        entries = root.findall("rdf:Item", NS) if root.tag.endswith("RDF") else channel.findall("item")
        for e in entries[:MAX_ITEMS]:
            enc = self._picture(e, source)
            items.append(self._item(e.findtext("title", default=""), e.findtext("description", default=""), e.findtext("pubDate", default="") or e.findtext("{http://purl.org/dc/elements/1.1/}date", default=""),
                                    e.findtext("link", default=""), e.findtext("guid", default=""), source, enc))
        return [i for i in items if i], base

    def _item(self, title, summary, date, link, guid, source, enclosure):
        title = plain(title, 200)
        if not title:
            return None
        link = safe_link(link)
        image = safe_link(enclosure)
        key = (guid or link or title).strip().lower()
        iid = hashlib.sha256((source["id"] + "|" + key).encode("utf-8")).hexdigest()[:20]
        out = {"id": iid, "source": source["id"], "publisher": source.get("publisher"), "title": title, "summary": plain(summary, MAX_SUMMARY), "link": link, "published": parse_date(date)}
        if image:
            out["image"] = "news/image?u=" + quote(image, safe="")
        return out

    async def _fetch(self, source, session):
        url = source["url"]
        hosts = self._hosts(source)
        if not await asyncio.to_thread(self._public, url, hosts):
            raise FeedError("source not approved")
        try:
            async with session.get(url, allow_redirects=False) as r:
                if r.status in (301, 302, 303, 307, 308):
                    loc = r.headers.get("Location")
                    if not (loc and await asyncio.to_thread(self._public, loc, hosts)):
                        raise FeedError("redirect refused")
                    async with session.get(loc, allow_redirects=False) as r2:
                        return await self._body(r2)
                return await self._body(r)
        except FeedError:
            raise
        except Exception as exc:  # timeouts, DNS, TLS, connection resets
            raise FeedError("fetch failed: " + type(exc).__name__) from exc

    @staticmethod
    async def _body(r):
        if r.status != 200:
            raise FeedError("HTTP " + str(r.status))
        ct = (r.headers.get("Content-Type") or "").lower()
        if not any(t in ct for t in ("xml", "rss", "atom", "text/plain", "octet-stream")):
            raise FeedError("not a feed: " + ct[:40])
        buf = bytearray()
        async for chunk in r.content.iter_chunked(16384):
            buf.extend(chunk)
            if len(buf) > MAX_BYTES:
                raise FeedError("too large")
        return bytes(buf)

    async def source_items(self, sid, force=False):
        """Items of one source: the cache when fresh, else a fetch (at most one per MIN_REFRESH), else the stale cache."""
        source = self.by_id(sid)
        if not source:
            return {"ok": False, "error": "unknown source"}, []
        now = self.clock()
        cache = self._read_cache().get(sid)
        if not force and cache and cache.get("pictures") and cache.get("ok") and now - cache.get("at", 0) < CACHE_TTL_S:
            return {"ok": True, "lastUpdate": cache.get("at"), "stale": False, "count": len(cache.get("items", []))}, cache["items"]
        last = self._attempts.get(sid, 0)
        if now - last < MIN_REFRESH_S and cache and cache.get("items"):
            return {"ok": True, "lastUpdate": cache.get("at"), "stale": True, "count": len(cache["items"]), "note": "refresh limited"}, cache["items"]
        self._attempts[sid] = now
        try:
            jar = NoCookies()
            async with ClientSession(timeout=ClientTimeout(total=TIMEOUT_S), connector=TCPConnector(limit=4), cookie_jar=jar,
                                    headers=CIMultiDict({"User-Agent": "HomeMode/1.2.0 (local news reader)", "Accept": "application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.5"})) as session:
                raw = await self._fetch(source, session)
            items, lang = self.parse(raw, source)
            items = sorted([x for x in items if x], key=lambda x: x.get("published") or 0, reverse=True)
            self._read_cache()[sid] = {"pictures": 1, "at": int(now), "ok": True, "error": None, "items": items, "lang": lang}
            self._dirty = True
            return {"ok": True, "lastUpdate": int(now), "stale": False, "count": len(items)}, items
        except Exception as exc:   # any failure (DNS, TLS, timeout, a feed that is not a feed) keeps the cached copy
            message = str(exc)[:120]
            if cache and cache.get("items"):
                self._read_cache()[sid] = dict(cache, error=message, attempted=int(now))
                self._dirty = True
                return {"ok": True, "lastUpdate": cache.get("at"), "stale": True, "count": len(cache["items"]), "error": message}, cache["items"]
            return {"ok": False, "error": message, "lastUpdate": None, "count": 0}, []

    async def stories(self, ids, force=False):
        out, seen, per_source = [], set(), {}
        slots = asyncio.Semaphore(4)
        async def fetch(sid):
            async with slots:
                return await self.source_items(sid, force)
        ids = list(dict.fromkeys(ids[:MAX_SOURCES_PER_REQUEST]))
        results = await asyncio.gather(*(fetch(sid) for sid in ids))
        if getattr(self, "_dirty", False):
            await asyncio.to_thread(self._write_cache)
            self._dirty = False
        for sid, (status, items) in zip(ids, results):
            per_source[sid] = status
            for it in items:
                key = (it.get("link") or it["id"]).lower()
                if key in seen:
                    continue
                seen.add(key)
                out.append(it)
        return {"now": int(self.clock()), "sources": per_source, "items": out}

    async def image_bytes(self, url):
        async with self._image_slots:
            return await self._fetch_picture(url)

    async def _fetch_picture(self, url):
        hosts = set()
        for s in self.sources():
            hosts |= self._hosts(s)
        hosts |= {str(h) for h in self.catalog.get("imageHosts", [])}
        if not await asyncio.to_thread(self._public, url, hosts):
            raise FeedError("image not approved")
        async with ClientSession(timeout=ClientTimeout(total=TIMEOUT_S), cookie_jar=NoCookies(), headers=CIMultiDict({"User-Agent": "HomeMode/1.2.0 (local news reader)"})) as session:
            async with session.get(url, allow_redirects=False) as r:
                if r.status != 200:
                    raise FeedError("HTTP " + str(r.status))
                ct = (r.headers.get("Content-Type") or "").lower()
                ct = ct.partition(";")[0].strip()
                if ct not in ("image/jpeg", "image/png", "image/gif", "image/webp", "image/avif"):
                    raise FeedError("not an image")
                buf = bytearray()
                async for chunk in r.content.iter_chunked(16384):
                    buf.extend(chunk)
                    if len(buf) > MAX_IMAGE:
                        raise FeedError("too large")
                return bytes(buf), ct
