"""Set the canonical address from GitHub's configure-pages output."""
import json
import os
import re
from pathlib import Path
url = os.environ.get("PAGES_BASE_URL", "").strip()
if url:
    if not url.startswith("https://"):
        raise SystemExit("PAGES_BASE_URL must be an HTTPS address")
    path = Path("zensical.toml")
    text = re.sub(r"^site_url\s*=.*\n", "", path.read_text(encoding="utf-8"), flags=re.M)
    text = text.replace("[project]\n", "[project]\nsite_url = " + json.dumps(url.rstrip("/") + "/") + "\n", 1)
    path.write_text(text, encoding="utf-8")
    print("Canonical Pages address configured")
else:
    print("Local/PR build: canonical Pages address is not set")
