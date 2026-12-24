#!/usr/bin/env python3
"""Deterministic Android review scheduling and trusted promotion planning."""
import hashlib
import json
import os
import re
import subprocess
import tempfile
from pathlib import Path

REPO = "Jxck007/SWABHIMAAN"
WORKFLOW = ".github/workflows/android-review-release.yml"
BUILD_PREFIXES = ("mobile/", "grower/", "scripts/android-review/")
BUILD_FILES = {WORKFLOW}
BUILD_REVIEW_EXCLUDES = {"scripts/android-review/test_policy.py", "scripts/android-review/release-safety.py", "scripts/android-review/publish.py"}
BUILD_TEST_PREFIXES = ("mobile/tests/", "grower/tests/")
DOC_PREFIXES = ("mobile/docs/", "grower/docs/")
DOC_FILES = {"mobile/README.md", "grower/README.md"}
RELEASE_ASSETS = {"SWABHIMAAN-review.apk", "SHA256SUMS.txt", "provenance.json"}
BRANCHES = ("main", "staging", "releases")
REQUIRED_RULE_TYPES = {"pull_request", "deletion", "non_fast_forward"}
SHA = re.compile(r"^[0-9a-f]{40}$")
HEX256 = re.compile(r"^[0-9a-f]{64}$")


def git(*args):
    return subprocess.check_output(["git", *args])


def is_build_path(path):
    return (path in BUILD_FILES or path.startswith(BUILD_PREFIXES)) and (
        path not in DOC_FILES and path not in BUILD_REVIEW_EXCLUDES and not path.startswith(DOC_PREFIXES + BUILD_TEST_PREFIXES)
    )


def is_validation_path(path):
    if path in {"server/README.md"}:
        return False
    return is_build_path(path) or path.startswith(BUILD_TEST_PREFIXES + (".github/", "server/", "infra/", "deploy/", "database/", "db/", "migrations/", "scripts/")) or path in {"Dockerfile", "docker-compose.yml", "compose.yml", "cloudbuild.yaml", "cloudbuild.yml", ".terraform.lock.hcl"}


def fingerprint(ref="HEAD", validation=False):
    # Git tree entries include path, file mode and blob identity; never hash the
    # working tree (which gets generated demo sources, node_modules and caches).
    entries = git("ls-tree", "-r", "-z", ref).split(b"\0")
    selected = []
    for row in entries:
        if row:
            metadata, path = row.split(b"\t", 1)
            if (is_validation_path if validation else is_build_path)(os.fsdecode(path)):
                selected.append(row)
    if not selected:
        raise RuntimeError("No tracked Android build inputs")
    return hashlib.sha256(b"\0".join(sorted(selected)) + b"\0").hexdigest()


def relevant_change(base, head="HEAD", predicate=is_validation_path):
    if not base or not SHA.fullmatch(base) or set(base) == {"0"}:
        return True
    try:
        paths = git("diff", "--no-renames", "--name-only", "-z", base, head).split(b"\0")
    except subprocess.CalledProcessError:
        return True  # missing diff evidence must not skip validation
    return any(predicate(os.fsdecode(p)) for p in paths if p)


def security_path(path):
    return (
        path.startswith((".github/", "scripts/android-review/", "infra/", "deploy/", "database/", "db/", "migrations/"))
        or path in {"mobile/package.json", "mobile/package-lock.json", "grower/package.json", "grower/package-lock.json",
                     "Dockerfile", "compose.yml", "docker-compose.yml", "cloudbuild.yaml", "cloudbuild.yml"}
    )


def security_change(base, head="HEAD"):
    return relevant_change(base, head, security_path)


def promotion_source(base, head, head_repo):
    if base == "staging" and not re.match(r"^(feature|fix|hotfix|ci|docs|chore)/[^/]", head):
        raise ValueError("Staging accepts short-lived feature/fix/ci/docs/chore branches only")
    expected = {"main": "staging", "releases": "main"}.get(base)
    if expected and (head != expected or head_repo != REPO):
        raise ValueError(f"Promotion to {base} requires a PR from {REPO}:{expected}")


def api(path, missing_ok=False):
    res = subprocess.run(
        ["gh", "api", "--method", "GET", path],
        text=True, capture_output=True, check=False,
    )
    if res.returncode:
        if missing_ok and "HTTP 404" in res.stderr:
            return None
        raise RuntimeError(f"GitHub read failed for {path}: {res.stderr.strip()[:300]}")
    return json.loads(res.stdout)


def enforce_rules(read=api):
    for branch in BRANCHES:
        types = {r["type"] for r in read(f"repos/{REPO}/rules/branches/{branch}")}
        if not REQUIRED_RULE_TYPES <= types:
            raise RuntimeError(f"{branch} is not protected by PR/deletion/non-fast-forward rules")


def trusted_metadata(artifact, run, branch="main"):
    arun = artifact.get("workflow_run") or {}
    sha = run.get("head_sha", "")
    return (
        not artifact.get("expired", True)
        and arun.get("id") == run.get("id")
        and arun.get("head_sha") == sha
        and run.get("status") == "completed"
        and run.get("conclusion") == "success"
        and run.get("head_branch") == branch
        and run.get("event") == "push"
        and (run.get("head_repository") or {}).get("full_name") == REPO
        and (run.get("path") or "").split("@", 1)[0] == WORKFLOW
        and bool(SHA.fullmatch(sha))
    )


def is_branch_ancestor(sha, branch):
    return subprocess.run(
        ["git", "merge-base", "--is-ancestor", sha, f"refs/remotes/origin/{branch}"],
        check=False,
    ).returncode == 0


def find_proof(fp, branch, prefix, read=api, digest=fingerprint, ancestry=is_branch_ancestor):
    name = prefix + fp
    # Only complete successful runs on the appropriate protected branch can
    # contribute proof. Fork, PR, failed and unrelated workflow uploads cannot.
    for page in range(1, 101):
        response = read(f"repos/{REPO}/actions/artifacts?name={name}&per_page=100&page={page}")
        artifacts = response.get("artifacts", [])
        for artifact in artifacts:
            if artifact.get("name") != name or artifact.get("expired", True):
                continue
            run_id = (artifact.get("workflow_run") or {}).get("id")
            if not isinstance(run_id, int) or run_id <= 0:
                continue
            run = read(f"repos/{REPO}/actions/runs/{run_id}")
            if not trusted_metadata(artifact, run, branch):
                continue
            sha = run["head_sha"]
            if ancestry(sha, branch) and digest(sha) == fp:
                return str(run_id), sha
        if len(artifacts) < 100:
            return None
    raise RuntimeError("Artifact discovery exceeded bounded pagination")


def validation_fingerprint(ref="HEAD"):
    return fingerprint(ref, validation=True)


def find_validation(fp):
    return find_proof(fp, "staging", "validated-", digest=validation_fingerprint)


def find_main(fp):
    return find_proof(fp, "main", "review-")


def require_validation(fp):
    proof = find_validation(fp)
    if not proof:
        raise RuntimeError("Exact successful staging regression/security proof unavailable; run protected staging first")
    return proof



def released(fp, read=api):
    tag = "review-" + fp
    release = read(f"repos/{REPO}/releases/tags/{tag}", missing_ok=True)
    if release is None:
        # Never attach an APK to a pre-existing unrelated tag or incomplete promotion.
        if read(f"repos/{REPO}/git/ref/tags/{tag}", missing_ok=True) is not None:
            raise RuntimeError("Review tag exists without a published release; owner reconciliation required")
        return False
    tag_object = read(f"repos/{REPO}/git/ref/tags/{tag}")
    if (tag_object.get("object") or {}).get("type") != "commit":
        raise RuntimeError("Review release tag is not the expected lightweight commit ref")
    assets = {a["name"]: a for a in release.get("assets", [])}
    if (
        release.get("tag_name") != tag or release.get("draft") is not False
        or release.get("prerelease") is not True or set(assets) != RELEASE_ASSETS
        or any(a.get("state") != "uploaded" for a in assets.values())
    ):
        raise RuntimeError("Existing review release is incomplete or inconsistent; do not overwrite")
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(
            ["gh", "release", "download", tag, "--repo", REPO, "--pattern", "provenance.json", "--dir", tmp],
            check=True,
        )
        meta = json.loads((Path(tmp) / "provenance.json").read_text())
    apk_asset = assets["SWABHIMAAN-review.apk"]
    if (
        meta.get("schema") != 1 or meta.get("fingerprint") != fp
        or meta.get("repository") != REPO or meta.get("review_only") is not True
        or meta.get("native_check") != "buyer_and_grower_passed"
        or not HEX256.fullmatch(meta.get("apk_sha256", ""))
        or apk_asset.get("digest") != "sha256:" + meta["apk_sha256"]
        or apk_asset.get("size") != meta.get("apk_bytes")
        or not SHA.fullmatch(meta.get("source_sha", ""))
        or not is_branch_ancestor(meta["source_sha"], "main")
        or fingerprint(meta["source_sha"]) != fp
        or fingerprint((tag_object.get("object") or {}).get("sha", "")) != fp
    ):
        raise RuntimeError("Existing release provenance/digest does not match current inputs")
    print(f"Already published and fingerprint matched: {release['html_url']}")
    return True


def plan(event, ref, repo, protected):
    fp, vfp = fingerprint(), validation_fingerprint()
    result = {
        "fingerprint": fp, "validation_fingerprint": vfp,
        "ci_needed": "false", "full_checks": "false", "scan_needed": "false",
        "validation_record": "false", "release_safety": "false",
        "build_needed": "false", "publish_needed": "false",
        "run_id": "", "source_sha": "", "validation_run_id": "",
    }
    if repo != REPO:
        print("Source repository policy: no building or publishing in a fork")
        return result
    pr = event.get("pull_request")
    if pr:
        base, head = pr["base"], pr["head"]
        promotion_source(base["ref"], head["ref"], head["repo"]["full_name"])
        same_repo = head["repo"]["full_name"] == REPO
        labels = {item["name"] for item in pr.get("labels", [])}
        native_test = same_repo and "android-native-check" in labels
        full_test = native_test or (same_repo and "review-full-check" in labels)
        changed = relevant_change(base["sha"])
        if base["ref"] in ("main", "releases"):
            enforce_rules()
            if validation_fingerprint(head["sha"]) != vfp:
                raise RuntimeError("Promotion diverges from reviewed source; reconcile through staging")
            result["validation_run_id"] = require_validation(vfp)[0]
            if base["ref"] == "releases":
                result["release_safety"] = "true"
                if not released(fp) and not find_main(fp):
                    raise RuntimeError("Exact verified native main artifact unavailable; run protected main first")
        else:
            result["ci_needed"] = str(changed or full_test).lower()
            # Explicit, owner-labeled PR verification never produces reusable main evidence.
            result["full_checks"] = str(full_test).lower()
            result["scan_needed"] = str(full_test or security_change(base["sha"])).lower()
        result["build_needed"] = str(native_test).lower()
        return result
    if ref not in ("refs/heads/staging", "refs/heads/main", "refs/heads/releases"):
        return result
    if not protected:
        raise RuntimeError("Protected-branch status absent; do not build or publish")
    enforce_rules()
    if ref == "refs/heads/staging":
        # Docs-only and identical redo runs reuse exact successful validation proof.
        proof = find_validation(vfp)
        result["ci_needed"] = result["full_checks"] = result["scan_needed"] = result["validation_record"] = str(proof is None).lower()
        if proof:
            result["validation_run_id"] = proof[0]
        return result
    result["validation_run_id"] = require_validation(vfp)[0]
    if ref == "refs/heads/releases":
        result["release_safety"] = "true"
    if released(fp):
        return result
    proof = find_main(fp)
    if ref == "refs/heads/main":
        result["build_needed"] = str(proof is None).lower()
    else:
        if proof is None:
            raise RuntimeError("No successful protected main run with exact APK inputs; release blocked")
        result.update(publish_needed="true", run_id=proof[0], source_sha=proof[1])
    return result


if __name__ == "__main__":
    data = json.loads(Path(os.environ["GITHUB_EVENT_PATH"]).read_text())
    result = plan(data, os.environ["GITHUB_REF"], os.environ["GITHUB_REPOSITORY"],
                  os.environ.get("REF_PROTECTED") == "true")
    with open(os.environ["GITHUB_OUTPUT"], "a") as out:
        for key, value in result.items():
            print(f"{key}={value}", file=out)
    print(json.dumps(result, indent=2))
