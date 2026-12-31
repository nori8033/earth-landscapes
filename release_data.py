"""Attach the verified landscape pack without replacing existing release assets."""
import json
import os
import re
import subprocess
from pathlib import Path

from data import NAME, digest


def gh(*args):
    return subprocess.check_output(["gh", *args], text=True).strip()


def main():
    tag = os.environ["RELEASE_TAG"]
    if not re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9.+_-]*", tag):
        raise SystemExit("Expected a simple release tag")
    url = gh("release", "view", tag, "--json", "apiUrl", "--jq", ".apiUrl")
    draft = os.environ["GITHUB_EVENT_NAME"] == "workflow_dispatch"

    def assets():
        release = json.loads(gh("api", url))
        if (release["tag_name"] != tag or release["draft"] != draft or
                release["prerelease"] or
                (not draft and str(release["id"]) != os.environ["RELEASE_ID"])):
            raise SystemExit("Unexpected release target or publication status")
        return {a["name"]: a["digest"] for a in release["assets"]}

    expected = {name: "sha256:" + digest(Path("dist", name)) for name in (NAME, NAME + ".sha256")}
    existing = assets()
    for name, sha in expected.items():
        if name in existing and existing[name] != sha:
            raise SystemExit(f"Refusing to overwrite {name}")
    missing = ["dist/" + name for name in expected if name not in existing]
    if missing:
        gh("release", "upload", tag, *missing)
    uploaded = assets()
    for name, sha in expected.items():
        if uploaded.get(name) != sha:
            raise SystemExit(f"Upload verification failed for {name}")
        print(tag, name, sha)


if __name__ == "__main__":
    main()
