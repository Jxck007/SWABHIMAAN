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

def verified_draft(tag, target, root, expected_title, expected_notes, read=api):
    """Use authenticated release listing, not published-only /releases/tags lookup."""
    tag_object=(read(f"repos/{REPO}/git/ref/tags/{tag}").get("object") or {})
    if tag_object.get("sha") != target or tag_object.get("type") != "commit":
        raise RuntimeError("Draft tag does not target the exact reviewed releases commit")
    matches=[]
    for page in range(1,101):
        batch=read(f"repos/{REPO}/releases?per_page=100&page={page}")
        if not isinstance(batch,list):
            raise RuntimeError("Malformed release listing; do not publish")
        matches.extend(r for r in batch if r.get("tag_name")==tag)
        if len(batch)<100:
            break
    else:
        raise RuntimeError("Draft lookup exceeded bounded pagination")
    if len(matches)!=1 or type(matches[0].get("id")) is not int or matches[0]["id"]<=0:
        raise RuntimeError("Expected one exact draft release, not a missing or ambiguous tag")
    release_id=matches[0]["id"]
    draft=read(f"repos/{REPO}/releases/{release_id}")
    if (draft.get("id") != release_id or draft.get("tag_name") != tag
            or draft.get("draft") is not True or draft.get("prerelease") is not True
            or draft.get("name") != expected_title or (draft.get("body") or "").rstrip("\r\n") != expected_notes.rstrip("\r\n")):
        raise RuntimeError("Draft identity, review status or notes mismatch; do not publish")
    assets=draft.get("assets")
    if not isinstance(assets,list) or len(assets)!=len(PUBLIC_ASSETS):
        raise RuntimeError("Draft asset count mismatch; do not publish")
    by_name={a["name"]:a for a in assets}
    if set(by_name)!=set(PUBLIC_ASSETS) or any(a.get("state")!="uploaded" for a in assets):
        raise RuntimeError("Draft asset verification failed; do not publish")
    from evidence import hashed
    for name in PUBLIC_ASSETS:
        if by_name[name].get("digest") != "sha256:"+hashed(root/name) or by_name[name].get("size") != (root/name).stat().st_size:
            raise RuntimeError("GitHub asset checksum mismatch; draft retained")
    return release_id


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
    release_id=verified_draft(tag,target,root,f"SWABHIMAAN Review {source[:12]}",notes.read_text())
    # A draft's tag endpoint may return 404 until publication; update the exact numeric ID.
    gh("api","--method","PATCH",f"repos/{REPO}/releases/{release_id}",
       "-F","draft=false","-F","prerelease=true","-f","make_latest=false")
    if not released(fp):
        raise RuntimeError("Release publish could not be verified")

if __name__ == "__main__":
    main()
