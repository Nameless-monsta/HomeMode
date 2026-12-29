"""Persistent local photo library for HomeMode, not a public file server."""
import json
from io import BytesIO
from pathlib import Path
import os
import re
import secrets
import shutil
from PIL import Image, ImageOps

MAX_BYTES = 12 * 1024 * 1024
MAX_PHOTOS = 500
MAX_LIBRARY = 1024 * 1024 * 1024
NAME = re.compile(r"photo-[a-f0-9]{32}\.jpg")
Image.MAX_IMAGE_PIXELS = 10_000_000

class PhotoError(Exception):
    pass

class PhotoStore:
    def __init__(self, root, thumbs, where="media"):
        self.root = Path(root)
        self.thumbs = Path(thumbs)
        self.where = where

    @classmethod
    def deployed(cls):
        # /media is explicitly mounted read/write by the app's config.
        data = Path("/data/homeview_os")
        if Path("/media").is_dir():
            store = cls("/media/homeview_os", data / "thumbs", "media")
            if store.available():
                return store
        return cls(data / "photos", data / "thumbs", "data")

    def available(self):
        try:
            self.root.mkdir(parents=True, exist_ok=True)
            self.thumbs.mkdir(parents=True, exist_ok=True)
            # A real write probe, not just a permission-bit check.
            probe = self.root / (".write-" + secrets.token_hex(8))
            try:
                with probe.open("xb") as f:
                    f.write(b"")
            finally:
                if probe.exists():
                    probe.unlink()
            return True
        except OSError:
            return False

    def path(self, name, thumb=False):
        if not isinstance(name, str) or not NAME.fullmatch(name):
            raise PhotoError("Invalid photo name.")
        p = (self.thumbs if thumb else self.root) / name
        if p.is_symlink():
            raise PhotoError("Invalid photo file.")
        return p

    def entries(self):
        return [p for p in self.root.glob("photo-*.jpg")
                if NAME.fullmatch(p.name) and not p.is_symlink() and p.is_file()]

    def entry(self, path):
        # Only images written by the upload endpoint are included.
        with Image.open(path) as im:
            w, h = im.size
        return {"name": path.name, "url": "photos/file/" + path.name,
                "thumb": "photos/thumb/" + path.name, "w": w, "h": h,
                "mtime": int(path.stat().st_mtime)}

    def list(self):
        out = []
        metadata = self.metadata()
        for p in sorted(self.entries(), key=lambda p: p.stat().st_mtime, reverse=True):
            try:
                entry = self.entry(p)
                entry.update(metadata.get(p.name, {}))
                out.append(entry)
            except (OSError, ValueError):
                continue
        return out

    def metadata(self):
        path = self.thumbs.parent / "photo-metadata.json"
        try:
            obj = json.loads(path.read_text(encoding="utf8"))
            if not isinstance(obj, dict):
                return {}
            return {k: {"favorite": bool(v.get("favorite", False)),
                        "caption": str(v.get("caption", ""))[:120]}
                    for k, v in obj.items() if NAME.fullmatch(k) and isinstance(v, dict)}
        except (OSError, ValueError, TypeError):
            return {}

    def edit_metadata(self, obj):
        if not isinstance(obj, dict):
            raise PhotoError("Invalid request.")
        name = obj.get("name")
        if not self.path(name).is_file():
            raise PhotoError("Photo not found.")
        patch = {}
        if "favorite" in obj:
            if not isinstance(obj["favorite"], bool):
                raise PhotoError("Invalid favourite.")
            patch["favorite"] = obj["favorite"]
        if "caption" in obj:
            caption = obj["caption"]
            if not isinstance(caption, str) or len(caption) > 120 or (caption and not caption.isprintable()):
                raise PhotoError("Caption must be 120 characters or fewer.")
            patch["caption"] = caption.strip()
        if not patch:
            raise PhotoError("No changes.")
        rows = self.metadata()
        live = {p.name for p in self.entries()}
        rows = {k: v for k, v in rows.items() if k in live}
        rows.setdefault(name, {}).update(patch)
        path = self.thumbs.parent / "photo-metadata.json"
        path.parent.mkdir(parents=True, exist_ok=True)
        tmp = path.with_suffix("." + secrets.token_hex(8))
        try:
            tmp.write_text(json.dumps(rows), encoding="utf8")
            os.replace(tmp, path)
        finally:
            tmp.unlink(missing_ok=True)
        return rows[name]

    def add(self, raw):
        if not raw or len(raw) > MAX_BYTES:
            raise PhotoError("Photo is empty or too large (12 MB maximum).")
        if not self.available():
            raise PhotoError("Home Assistant photo storage is not writable.")
        existing = self.entries()
        if len(existing) >= MAX_PHOTOS:
            raise PhotoError("The photo library is full (500 photos). Delete a photo first.")
        if sum(p.stat().st_size for p in existing) + len(raw) > MAX_LIBRARY:
            raise PhotoError("The photo library has reached its 1 GB limit.")
        if shutil.disk_usage(self.root).free < 24 * 1024 * 1024:
            raise PhotoError("Not enough free storage on Home Assistant.")
        try:
            with Image.open(BytesIO(raw)) as im:
                if im.format != "JPEG" or min(im.size) < 1 or max(im.size) > 2600:
                    raise PhotoError("Please upload a JPEG resized to 2400 pixels or less.")
                im.load()
                photo = ImageOps.exif_transpose(im).convert("RGB")
                photo.thumbnail((2400, 2400), Image.Resampling.LANCZOS)
        except (OSError, ValueError, SyntaxError, Image.DecompressionBombError) as exc:
            raise PhotoError("The photo could not be decoded.") from exc
        name = "photo-" + secrets.token_hex(16) + ".jpg"
        full, miniature = self.path(name), self.path(name, True)
        # Re-encoding strips metadata, including location. A temporary write avoids
        # exposing partially saved files; full image is published last.
        tmp_full, tmp_thumb = full.with_suffix(".tmp"), miniature.with_suffix(".tmp")
        try:
            photo.save(tmp_full, format="JPEG", quality=88, optimize=True)
            if sum(p.stat().st_size for p in existing) + tmp_full.stat().st_size > MAX_LIBRARY:
                raise PhotoError("The photo library has reached its 1 GB limit.")
            thumb = photo.copy()
            thumb.thumbnail((360, 360), Image.Resampling.LANCZOS)
            thumb.save(tmp_thumb, format="JPEG", quality=80, optimize=True)
            os.replace(tmp_thumb, miniature)
            os.replace(tmp_full, full)
            return self.entry(full)
        except OSError as exc:
            miniature.unlink(missing_ok=True)
            raise PhotoError("Could not save the photo to Home Assistant.") from exc
        finally:
            tmp_full.unlink(missing_ok=True)
            tmp_thumb.unlink(missing_ok=True)

    def delete(self, name):
        p = self.path(name)
        if not p.is_file():
            raise PhotoError("Photo not found.")
        p.unlink()
        self.path(name, True).unlink(missing_ok=True)

    def folders(self):
        path = self.thumbs.parent / "photo-folders.json"
        if not path.exists():
            return []
        try:
            rows = json.loads(path.read_text(encoding="utf8"))
            live = {p.name for p in self.entries()}
            for row in rows:
                if not isinstance(row["title"], str) or not isinstance(row["id"], str):
                    raise ValueError()
                row["names"] = [n for n in row["names"] if n in live]
            return rows
        except (ValueError, TypeError, KeyError) as exc:
            raise PhotoError("Folder data needs repair.") from exc

    def edit_folder(self, obj):
        if not isinstance(obj, dict):
            raise PhotoError("Invalid request.")
        rows = self.folders()
        op, key = obj.get("action"), obj.get("id")
        row = next((r for r in rows if r["id"] == key), None)
        if op != "create" and row is None and not (op == "move" and key == ""):
            raise PhotoError("Folder not found.")
        if op in ("create", "rename"):
            title = obj.get("title")
            if not isinstance(title, str) or not 1 <= len(title.strip()) <= 60 or not title.isprintable():
                raise PhotoError("Enter a folder name of 1 to 60 characters.")
            title = title.strip()
            if any(r["title"].casefold() == title.casefold() and (op == "create" or r != row) for r in rows):
                raise PhotoError("That folder already exists.")
            if op == "create":
                if len(rows) >= 200:
                    raise PhotoError("Folder limit reached.")
                row = {"id": secrets.token_hex(8), "names": []}
                rows.append(row)
            row["title"] = title
        elif op == "delete":
            rows.remove(row)
        elif op == "move":
            names = obj.get("names")
            if not isinstance(names, list) or not 1 <= len(names) <= MAX_PHOTOS or not all(self.path(n).is_file() for n in names):
                raise PhotoError("Choose existing HomeMode photos.")
            chosen = set(names)
            for r in rows:
                r["names"] = [n for n in r["names"] if n not in chosen]
            if row:
                row["names"].extend(sorted(chosen))
        else:
            raise PhotoError("Invalid folder action.")
        path = self.thumbs.parent / "photo-folders.json"
        path.parent.mkdir(parents=True, exist_ok=True)
        tmp = path.with_suffix("." + secrets.token_hex(8))
        try:
            tmp.write_text(json.dumps(rows), encoding="utf8")
            os.replace(tmp, path)
        finally:
            tmp.unlink(missing_ok=True)
        return row
