"""One shared display profile in persistent Home Assistant app data."""
import base64
import binascii
import json
import os
import tempfile
from io import BytesIO
from pathlib import Path
from PIL import Image, ImageOps

DEFAULT = {"name": "Home display", "photo": None, "initialized": False}
MAX_PROFILE = 768 * 1024


class ProfileError(ValueError):
    pass


class ProfileStore:
    def __init__(self, path):
        self.path = Path(path)

    def read(self):
        try:
            p = json.loads(self.path.read_text(encoding="utf-8"))
        except FileNotFoundError:
            return dict(DEFAULT)
        except (ValueError, UnicodeError) as exc:
            raise OSError("Invalid saved profile") from exc
        if not isinstance(p, dict) or not isinstance(p.get("name"), str) or "photo" not in p:
            raise OSError("Invalid saved profile")
        return {"name": p["name"], "photo": p["photo"], "initialized": True}

    @staticmethod
    def photo(value):
        if value is None:
            return None
        prefix = "data:image/jpeg;base64,"
        if not isinstance(value, str) or not value.startswith(prefix) or len(value) > MAX_PROFILE:
            raise ProfileError("Choose a valid JPEG profile photo.")
        try:
            raw = base64.b64decode(value[len(prefix):], validate=True)
            with Image.open(BytesIO(raw)) as im:
                if im.format != "JPEG" or not (1 <= im.width <= 512 and 1 <= im.height <= 512):
                    raise ProfileError("Profile image must be a resized JPEG.")
                result = ImageOps.fit(im.convert("RGB"), (192, 192))
                output = BytesIO()
                result.save(output, format="JPEG", quality=88)
        except (OSError, ValueError, binascii.Error, Image.DecompressionBombError) as exc:
            raise ProfileError("Could not decode the profile photo.") from exc
        return prefix + base64.b64encode(output.getvalue()).decode("ascii")

    def update(self, patch):
        if not isinstance(patch, dict) or set(patch) - {"name", "photo", "if_unset"} or not set(patch) & {"name", "photo"}:
            raise ProfileError("Invalid profile update.")
        if "if_unset" in patch and not isinstance(patch["if_unset"], bool):
            raise ProfileError("Invalid migration flag.")
        p = self.read()
        if patch.get("if_unset") and p["initialized"]:
            return p
        if "name" in patch:
            name = patch["name"]
            if not isinstance(name, str) or not name.strip() or len(name) > 40 or any(ord(c) < 32 for c in name):
                raise ProfileError("Enter a display name of 1–40 characters.")
            p["name"] = name.strip()
        if "photo" in patch:
            p["photo"] = self.photo(patch["photo"])
        p["initialized"] = True
        self.path.parent.mkdir(parents=True, exist_ok=True)
        tmp = None
        try:
            with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=self.path.parent, delete=False) as out:
                tmp = Path(out.name)
                json.dump(p, out, ensure_ascii=False)
                out.flush()
                os.fsync(out.fileno())
            os.replace(tmp, self.path)
        finally:
            if tmp and tmp.exists():
                tmp.unlink()
        return p
