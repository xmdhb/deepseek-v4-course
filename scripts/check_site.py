"""Check navigation, built local links/fragments, assets and pinned interactive evidence."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit, unquote
import json
import re
import tomllib

ROOT = Path(__file__).resolve().parents[1]
config = tomllib.loads((ROOT / "zensical.toml").read_text(encoding="utf-8"))["project"]
errors = []
def nav_paths(items):
    for item in items:
        if isinstance(item, str):
            yield item
        elif isinstance(item, dict):
            for value in item.values():
                yield from nav_paths(value if isinstance(value, list) else [value])

nav = list(nav_paths(config["nav"]))
documents = {str(p.relative_to(ROOT / "docs")).replace("\\", "/") for p in (ROOT / "docs").rglob("*.md")}
if set(nav) != documents:
    errors.append(f"Navigation/document mismatch: {set(nav) ^ documents}")
for key in ("extra_css", "extra_javascript"):
    for asset in config.get(key, []):
        if not (ROOT / "docs" / asset).is_file():
            errors.append(f"Missing configured asset: {asset}")

lock = json.loads((ROOT / "sources.lock.json").read_text(encoding="utf-8"))
revisions = [x["revision"] for x in lock["upstreams"]]
for revision in revisions:
    if not re.fullmatch(r"[0-9a-f]{40}", revision):
        errors.append("Upstream revision is not a full SHA")
data_js = (ROOT / "docs/assets/course.js").read_text(encoding="utf-8")
data = json.loads(data_js.split("=", 1)[1].strip().removesuffix(";"))
used = set()
for route in data["scenarios"]:
    for node_id in route["steps"]:
        used.add(node_id)
        if node_id not in data["nodes"]:
            errors.append(f"Unknown flow node: {node_id}")
for node_id, node in data["nodes"].items():
    for field in ("name", "description", "input", "process", "output", "source", "sourceLabel"):
        if not node.get(field):
            errors.append(f"Empty {node_id}.{field}")
    if not any(sha in node["source"] for sha in revisions):
        errors.append(f"Unpinned source: {node_id}")
if used != set(data["nodes"]):
    errors.append("Some interactive modules cannot be reached")
if not 0 <= data["quiz"]["answer"] < len(data["quiz"]["options"]):
    errors.append("Quiz answer is out of range")

class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids, self.links = set(), []
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if attrs.get("id"):
            self.ids.add(attrs["id"])
        for key in ("href", "src"):
            if attrs.get(key):
                self.links.append(attrs[key])

site = ROOT / "site"
pages = {}
for path in site.rglob("*.html"):
    parser = Page()
    parser.feed(path.read_text(encoding="utf-8"))
    pages[path.resolve()] = parser
if not pages:
    errors.append("Build output is missing")
checked = 0
for path, page in pages.items():
    for link in page.links:
        split = urlsplit(link)
        if split.scheme or split.netloc:
            continue
        if not split.path:
            target = path
        else:
            decoded = unquote(split.path)
            if decoded.startswith("/"):
                prefix = urlsplit(config.get("site_url", "")).path.rstrip("/")
                if prefix and (decoded == prefix or decoded.startswith(prefix + "/")):
                    decoded = decoded[len(prefix):]
                target = site / decoded.lstrip("/")
            else:
                target = path.parent / decoded
            target = target.resolve()
            if target.is_dir():
                target = target / "index.html"
        checked += 1
        if not target.is_file():
            errors.append(f"{path.relative_to(site)}: missing local link {link}")
        elif split.fragment and target.suffix == ".html":
            fragment = unquote(split.fragment)
            if target in pages and fragment not in pages[target].ids:
                errors.append(f"{path.relative_to(site)}: missing fragment {link}")
if errors:
    raise SystemExit("\n".join(errors))
print(json.dumps({"markdown_pages": len(documents), "html_pages": len(pages), "local_links_checked": checked, "interactive_nodes": len(data["nodes"]), "scenarios": len(data["scenarios"]), "pinned_upstreams": len(revisions), "status": "passed"}, ensure_ascii=False))
