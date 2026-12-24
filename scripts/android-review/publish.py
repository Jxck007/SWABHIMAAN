#!/usr/bin/env python3
"""Release job only: verify provenance, create an exact review tag and publish a prerelease."""
import json
import os
import subprocess
from pathlib import Path

from evidence import PUBLIC_ASSETS, verify_promotion
from policy import REPO, api, enforce_rules, fingerprint, find_main, require_validation, released, validation_fingerprint

def gh(*args):
    subprocess.run(["gh",*args],check=True)

def main():
    repo, ref, source, run, fp, validation_run = (os.environ[k] for k in
        ("GITHUB_REPOSITORY","GITHUB_REF","SOURCE_SHA","RUN_ID","FP","VALIDATION_RUN"))
    target = os.environ["GITHUB_SHA"]
    if repo != REPO or ref != "refs/heads/releases" or os.environ["GITHUB_EVENT_NAME"] not in ("push","workflow_dispatch"):
        raise RuntimeError("Release publication is restricted to the protected releases branch")
    enforce_rules()
    if fingerprint(target) != fp or require_validation(validation_fingerprint(target))[0] != validation_run:
        raise RuntimeError("Release validation evidence changed; rerun planning")
    if released(fp):
        return
    if find_main(fp) != (run,source):
        raise RuntimeError("Main artifact provenance changed; rerun planning")
    root=Path("android-review-evidence")
    verify_promotion(root,fp,source,run)
    tag="review-"+fp
    meta=json.loads((root/"provenance.json").read_text())
    # Create the tag atomically at this reviewed releases SHA. No branch writes.
    # A collision fails closed; no delete or overwrite on uncertain outcomes.
    gh("api","--method","POST",f"repos/{REPO}/git/refs","-f",f"ref=refs/tags/{tag}","-f",f"sha={target}")
    notes=Path("review-release-notes.md")
    notes.write_text(
        "# Offline UI review only\n\n"
        "Synthetic demo data. Not a production identity, payment or trading system. "
        "No real Aadhaar, phone, payment or contact information should be entered. "
        "Test phone 9000000005; OTP 024681. "
        "Android x86_64 emulator buyer/grower and app-drawer verified; physical ARM64 hardware not verified. "
        "ARMv7 compatibility is not claimed. Development review signature, not Play Store/production signing.\n\n"
        f"- APK SHA-256: `{meta['apk_sha256']}`\n"
        f"- APK size: {meta['apk_bytes']} bytes\n"
        f"- Main source: `{source}`\n"
        f"- Approved releases commit: `{target}`\n"
        f"- Validation run: https://github.com/{REPO}/actions/runs/{validation_run}\n"
        f"- Native build run: https://github.com/{REPO}/actions/runs/{run}\n"
        f"- Exact Android input fingerprint: `{fp}`\n"
    )
    gh("release","create",tag,"--repo",REPO,"--verify-tag","--draft","--prerelease",
       "--title",f"SWABHIMAAN Review {source[:12]}","--notes-file",str(notes),
       *(str(root / p) for p in PUBLIC_ASSETS))
    draft=api(f"repos/{REPO}/releases/tags/{tag}")
    assets={a["name"]:a for a in draft["assets"]}
    if not draft["draft"] or set(assets) != set(PUBLIC_ASSETS) or any(a["state"]!="uploaded" for a in assets.values()):
        raise RuntimeError("Draft asset verification failed; do not publish")
    from evidence import hashed
    for name in PUBLIC_ASSETS:
        if assets[name].get("digest") != "sha256:"+hashed(root/name) or assets[name].get("size") != (root/name).stat().st_size:
            raise RuntimeError("GitHub asset checksum mismatch; draft retained")
    gh("release","edit",tag,"--repo",REPO,"--draft=false","--prerelease","--latest=false")
    if not released(fp):
        raise RuntimeError("Release publish could not be verified")

if __name__ == "__main__":
    main()
