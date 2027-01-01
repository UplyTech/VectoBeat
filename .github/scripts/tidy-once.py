"""Labels, issues and branches, as written in tidy-once.json. Only for one run, started by hand.

Running it twice changes nothing more. An issue that somebody has changed in the meantime only gets what still
fits, and a branch with changes that are not in main stays.
"""
import json
import os
import re
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

API = f"https://api.github.com/repos/{os.environ['GITHUB_REPOSITORY']}"


def call(method: str, path: str, data: dict | None = None):
    request = urllib.request.Request(API + path, method=method, data=json.dumps(data).encode() if data else None, headers={
        "Authorization": f"Bearer {os.environ['GH_TOKEN']}", "Accept": "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28",
    })
    # The address always begins with API. nosemgrep: dynamic-urllib-use-detected
    with urllib.request.urlopen(request, timeout=30) as answer:
        return json.loads(answer.read() or b"null")


def label(wish: dict) -> None:
    try:
        call("POST", "/labels", wish)
        print(f"Label {wish['name']}: created")
    except urllib.error.HTTPError as error:
        if error.code != 422:  # 422: it is already there
            raise


def issue(number: str, wish: dict) -> list[str]:
    now = call("GET", f"/issues/{number}")
    body, missing = (now["body"] or "").replace("\r\n", "\n"), []
    for old, new in wish.get("replace", []):
        if new and new in body:
            continue
        if old in body:
            body = body.replace(old, new, 1)
        else:
            missing.append(f"#{number}: not found any more: {old[:80]}")
    for start, new in wish.get("lines", []):  # the whole line that begins like this
        body = re.sub(rf"^{re.escape(start)}[^\n]*\n*", f"{new}\n" if new else "", body, count=1, flags=re.M)
    if body != (now["body"] or "").replace("\r\n", "\n"):
        call("PATCH", f"/issues/{number}", {"body": body})
    if wish.get("comment") and not any(old["body"].strip() == wish["comment"] for old in call("GET", f"/issues/{number}/comments?per_page=100")):
        call("POST", f"/issues/{number}/comments", {"body": wish["comment"]})
    if wish.get("close") and now["state"] == "open" and not missing:
        call("PATCH", f"/issues/{number}", {"state": "closed", "state_reason": wish["close"]})
    print(f"#{number}: {'closed' if wish.get('close') else 'updated'}")
    return missing


def branch(name: str) -> list[str]:
    address = urllib.parse.quote(name, safe="/")
    try:
        ahead = call("GET", f"/compare/main...{urllib.parse.quote(name, safe='')}")["files"]
    except urllib.error.HTTPError as error:
        if error.code == 404:
            print(f"Branch {name}: already gone")
            return []
        raise
    if ahead:
        return [f"Branch {name} has changes that are not in main, it stays"]
    call("DELETE", f"/git/refs/heads/{address}")
    print(f"Branch {name}: removed")
    return []


def main() -> int:
    plan = json.loads(Path(__file__).with_suffix(".json").read_text(encoding="utf-8"))
    for wish in plan["labels"]:
        label(wish)
    open_points = [point for number, wish in plan["issues"].items() for point in issue(number, wish)]
    open_points += [point for name in plan["branches"] for point in branch(name)]
    for point in open_points:
        print(f"::warning::{point}")
    return 1 if open_points else 0


if __name__ == "__main__":
    raise SystemExit(main())
