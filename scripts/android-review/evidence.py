#!/usr/bin/env python3
"""Verify exact native review evidence; emit only approved public assets."""
import hashlib
import json
import os
import re
import sys
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path

from policy import HEX256, REPO, SHA, fingerprint

APP_ID = "dev.jxcks.swabhimaan.review"
APK = "SWABHIMAAN-review.apk"
MAX_APK_BYTES = 85 * 1024 * 1024
ALLOWED = {
    "android.permission.VIBRATE",
    APP_ID + ".DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION",
}
ABI_REQUIRED = {"arm64-v8a", "x86_64"}
PUBLIC_ASSETS = (APK, "SHA256SUMS.txt", "provenance.json")


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def hashed(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def verify_apk(directory):
    apk = directory / APK
    manifest = (directory / "manifest.txt").read_text()
    perms_source = (directory / "permissions.txt").read_text()
    signature = (directory / "signature.txt").read_text()
    require(f"package: name='{APP_ID}'" in manifest, "Wrong native app identity")
    require("SWABHIMAAN Review" in manifest, "Review label absent")
    require(re.search(r"application-icon-[0-9]+:\x27[^\x27]+\x27", manifest), "Launcher icon resource absent")
    permissions = set(re.findall(r"uses-permission(?:-sdk-\d+)?: name='([^']+)'", perms_source))
    require(permissions == ALLOWED, f"Unexpected or missing review permission(s): {permissions}")
    require("Verified using v2 scheme (APK Signature Scheme v2): true" in signature, "APK v2 signature absent")
    size = apk.stat().st_size
    require(0 < size <= MAX_APK_BYTES, f"APK size {size} exceeds review budget {MAX_APK_BYTES}")
    abi_sizes = {}
    with zipfile.ZipFile(apk) as zf:
        for item in zf.infolist():
            parts = item.filename.split("/")
            if len(parts) > 2 and parts[0] == "lib" and parts[-1].endswith(".so"):
                abi_sizes[parts[1]] = abi_sizes.get(parts[1], 0) + item.compress_size
    require(set(abi_sizes) == ABI_REQUIRED, f"Expected universal review ABI set {ABI_REQUIRED}; got {abi_sizes}")
    min_sdk = re.search(r"sdkVersion:'(\d+)'", manifest)
    require(min_sdk is not None, "Missing Android minimum API")
    return {
        "apk_sha256": hashed(apk),
        "apk_bytes": size,
        "abi_compressed_bytes": abi_sizes,
        "min_sdk": int(min_sdk.group(1)),
        "app_id": APP_ID,
        "permissions": sorted(permissions),
        "signature_v2": True,
    }


def verify_native(directory):
    launcher = (directory / "launcher.xml").read_text()
    require("swabhimaan review" in launcher.lower(), "Review app entry absent from launcher")
    require(APP_ID in (directory / "launcher-activity.txt").read_text(), "Wrong launcher activity")
    launcher_png = directory / "launcher.png"
    require(launcher_png.stat().st_size > 1024 and launcher_png.read_bytes().startswith(b"\x89PNG\r\n\x1a\n"),
            "Launcher screenshot missing")
    for role, keywords in (
        ("buyer", r"market-profile|market-notifications|Browse Market|Browse market|My Bids"),
        ("grower", r"Add Produce|Active Inventory|Stock in active bids|Incoming Bids"),
    ):
        xml = (directory / (role + ".xml")).read_text()
        root = ET.fromstring(xml)
        require(root.findall(".//node"), f"{role} native UI hierarchy empty")
        require(re.search(keywords, xml, flags=re.IGNORECASE), f"{role} native route not confirmed")
        require(any(node.attrib.get("package") == APP_ID for node in root.iter("node")),
                f"{role} UI not from expected app")
        if role == "grower":
            require("android.webkit.WebView" in xml, "Native grower WebView absent")
        png = directory / (role + ".png")
        require(png.stat().st_size > 1024 and png.read_bytes().startswith(b"\x89PNG\r\n\x1a\n"),
                f"{role} native screenshot missing")


def record(directory, fp, source_sha, run_id):
    require(HEX256.fullmatch(fp) and SHA.fullmatch(source_sha), "Malformed provenance identity")
    require(run_id.isdigit(), "Missing Actions run identity")
    require(fingerprint(source_sha) == fp, "Source input fingerprint drift")
    verify_native(directory)
    metadata = verify_apk(directory)
    metadata.update(schema=1, repository=REPO, fingerprint=fp, source_sha=source_sha,
                    actions_run_id=run_id, review_only=True, native_check="buyer_and_grower_passed")
    (directory / "provenance.json").write_text(json.dumps(metadata, indent=2, sort_keys=True) + "\n")
    (directory / "SHA256SUMS.txt").write_text(f"{metadata['apk_sha256']}  {APK}\n")
    print(json.dumps(metadata, indent=2))


def verify_promotion(directory, fp, source_sha, run_id):
    require(fingerprint(source_sha) == fp, "Promoted input source differs")
    meta = json.loads((directory / "provenance.json").read_text())
    expected = {
        "schema": 1, "repository": REPO, "fingerprint": fp, "source_sha": source_sha,
        "actions_run_id": run_id, "review_only": True, "native_check": "buyer_and_grower_passed",
    }
    require(all(meta.get(k) == v for k, v in expected.items()), "Artifact source/run/native provenance mismatch")
    verify_native(directory)
    require(all(meta.get(k) == v for k, v in verify_apk(directory).items()), "APK metadata/digest mismatch")
    require((directory / "SHA256SUMS.txt").read_text() == f"{meta['apk_sha256']}  {APK}\n",
            "Published checksum file mismatch")
    print("Exact verified native review artifact accepted for promotion")


if __name__ == "__main__":
    cmd, root, fp, sha, run = sys.argv[1:]
    if cmd == "record":
        record(Path(root), fp, sha, run)
    elif cmd == "verify":
        verify_promotion(Path(root), fp, sha, run)
    else:
        raise SystemExit("Unknown command")
