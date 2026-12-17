"""Notify IndexNow of changed canonical pages once their public HTML is available."""
import hashlib
from html.parser import HTMLParser
import json
import os
from pathlib import Path
import re
import subprocess
import time
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import Request, urlopen
import xml.etree.ElementTree as ET


def git(*args):
    return subprocess.check_output(["git", *args])


class Content(HTMLParser):
    """Ignore layout, bundled asset names and whitespace when comparing releases."""
    def __init__(self):
        super().__init__()
        self.parts = []
        self.skip = False

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag in ("script", "style"):
            self.skip = tag == "style" or attrs.get("type") != "application/ld+json"
        if tag in ("meta", "link") and (
            tag == "meta" or attrs.get("rel") in ("canonical", "alternate")
        ):
            self.parts.append((tag, sorted(attrs.items())))
        if tag == "a":
            self.parts.append(("link", attrs.get("href")))
        if tag in ("img", "source"):
            self.parts.append(("image", attrs.get("alt"), attrs.get("src"), attrs.get("srcset")))
        if tag in ("h1", "h2", "h3", "h4") or "id" in attrs:
            self.parts.append((tag, attrs.get("id")))

    def handle_endtag(self, tag):
        if tag in ("script", "style"):
            self.skip = False

    def handle_data(self, data):
        if not self.skip and data.strip():
            self.parts.append(" ".join(data.split()))


def pages(revision, host):
    tree = ET.fromstring(git("show", revision + ":sitemap.xml"))
    results = {}
    for loc in tree.findall("{*}url/{*}loc"):
        url = urlsplit(loc.text)
        if (url.scheme, url.netloc) != ("https", host) or url.query or url.fragment:
            raise ValueError("Unexpected sitemap URL: " + loc.text)
        path = url.path.lstrip("/") + ("index.html" if url.path.endswith("/") else "")
        raw = git("show", f"{revision}:{path}")
        parser = Content()
        parser.feed(raw.decode("utf-8"))
        parser.close()
        results[loc.text] = (parser.parts, hashlib.sha256(raw.replace(b"\r\n", b"\n")).digest())
    return results


def previous_run():
    # Use the last successful notification as the checkpoint, spanning skipped or failed pushes.
    repo = os.environ["GITHUB_REPOSITORY"]
    runs = json.loads(subprocess.check_output(["gh", "api",
        f"repos/{repo}/actions/workflows/indexnow.yml/runs?branch=main&event=push&status=success&per_page=30"]))
    for run in runs["workflow_runs"]:
        sha = run["head_sha"]
        if subprocess.run(
            ["git", "merge-base", "--is-ancestor", sha, "HEAD"], capture_output=True
        ).returncode == 0:
            return sha
    return os.environ["BEFORE_PUSH"]


def live_matches(url, expected):
    try:
        with urlopen(url, timeout=12) as response:
            if expected is None:
                return response.geturl() != url
            return hashlib.sha256(response.read().replace(b"\r\n", b"\n")).digest() == expected
    except HTTPError as error:
        return expected is None and error.code in (404, 410)
    except (URLError, TimeoutError):
        return False


def main():
    host = Path("CNAME").read_text().strip()
    key_file, = [p for p in Path(".").glob("*.txt") if re.fullmatch(r"[a-f0-9]{32}", p.stem)]
    key = key_file.read_text().strip()
    if key != key_file.stem:
        raise ValueError("IndexNow key file and filename differ")
    before = previous_run()
    old = pages(before, host) if before.strip("0") else {}
    new = pages("HEAD", host)
    changed = sorted(url for url in old.keys() | new.keys()
                     if url not in old or url not in new or old[url][0] != new[url][0])
    if not changed:
        print("No canonical page content changed.")
        return
    key_url = f"https://{host}/{key_file.name}"
    pending = {url: new[url][1] if url in new else None for url in changed}
    pending[key_url] = hashlib.sha256(key_file.read_bytes().replace(b"\r\n", b"\n")).digest()
    for attempt in range(24):
        pending = {url: digest for url, digest in pending.items() if not live_matches(url, digest)}
        if not pending:
            break
        if attempt < 23:
            time.sleep(10)
    if pending:
        raise RuntimeError("Live release does not match: " + ", ".join(pending))
    payload = {"host": host, "key": key, "keyLocation": key_url, "urlList": changed}
    request = Request("https://api.indexnow.org/indexnow", data=json.dumps(payload).encode(),
                      headers={"Content-Type": "application/json; charset=utf-8"})
    with urlopen(request, timeout=30) as response:
        if response.status not in (200, 202):
            raise RuntimeError(f"Unexpected IndexNow response {response.status}")
        receipt = f"IndexNow HTTP {response.status} for {len(changed)} changed URL(s)"
    print(receipt, *changed, sep="\n")
    if "GITHUB_STEP_SUMMARY" in os.environ:
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as summary:
            print(receipt, "", *(f"- {url}" for url in changed), sep="\n", file=summary)


if __name__ == "__main__":
    main()
