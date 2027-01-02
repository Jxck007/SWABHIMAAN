import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from policy import (
    REPO, WORKFLOW, fingerprint, is_build_path, is_validation_path, promotion_source, trusted_metadata,
    find_proof, plan, enforce_rules,
)

FP, VFP, SHA1, SHA2 = "a" * 64, "b" * 64, "1" * 40, "2" * 40


def pr(base, head, repo=REPO, label=False):
    return {"pull_request": {
        "base": {"ref": base, "sha": SHA1},
        "head": {"ref": head, "sha": SHA2, "repo": {"full_name": repo}},
        "labels": [{"name": "android-native-check"}] if label else [],
    }}


def artifact(branch="main"):
    return {"name": "review-" + FP, "expired": False,
            "workflow_run": {"id": 99, "head_sha": SHA2}}


def run(branch="main", **updates):
    return dict(id=99, head_sha=SHA2, status="completed", conclusion="success",
                head_branch=branch, event="push", head_repository={"full_name": REPO},
                path=WORKFLOW, **{}) | updates


class PathPolicy(unittest.TestCase):
    def test_docs_only_do_not_rebuild(self):
        for path in ("README.md", "docs/DESIGN.md", "mobile/docs/SETTINGS-RELEASE.md", "grower/README.md"):
            self.assertFalse(is_build_path(path))
            self.assertFalse(is_validation_path(path))

    def test_runtime_assets_config_locks_and_workflow_rebuild(self):
        for path in ("mobile/app/index.tsx", "mobile/assets/picture.png", "mobile/package-lock.json",
                     "grower/package-lock.json", "grower/src/App.tsx", WORKFLOW, "scripts/android-review/policy.py"):
            self.assertTrue(is_build_path(path), path)
            self.assertTrue(is_validation_path(path), path)

    def test_server_infra_only_revalidate_not_rebuild(self):
        for path in ("server/index.mjs", "infra/main.tf", "database/migrations/0001.sql", "cloudbuild.yaml", "mobile/tests/journey.mjs", "scripts/android-review/test_policy.py"):
            self.assertTrue(is_validation_path(path), path)
            self.assertFalse(is_build_path(path), path)

    def test_promotion_order(self):
        for b, h in (("staging", "feature/foo"), ("staging","fix/client-review-ux"),
                     ("main","staging"), ("releases","main")):
            promotion_source(b,h,REPO)
        for b,h,r in (("staging","main",REPO),("main","feature/foo",REPO),
                      ("releases","staging",REPO),("main","staging","other/fork")):
            with self.assertRaises(ValueError):
                promotion_source(b,h,r)

    def test_unprotected_branch_rejected(self):
        with self.assertRaises(RuntimeError):
            enforce_rules(lambda path:[{"type":"pull_request"}])


class EvidencePolicy(unittest.TestCase):
    def test_exact_successful_main_run_only(self):
        self.assertTrue(trusted_metadata(artifact(), run()))
        for invalid in (
            run(branch="staging"), run(conclusion="failure"), run(status="in_progress"),
            run(event="pull_request"), run(event="workflow_dispatch"), run(head_repository={"full_name":"other/fork"}),
            run(head_sha=SHA1), run(path=".github/workflows/untrusted.yml"),
        ):
            self.assertFalse(trusted_metadata(artifact(), invalid))
        self.assertFalse(trusted_metadata(artifact() | {"expired":True}, run()))
        self.assertTrue(trusted_metadata(artifact("staging"),run("staging"),"staging"))

    def test_artifact_same_name_wrong_source_rejected(self):
        def read(path):
            return {"artifacts":[artifact()]} if "/artifacts?" in path else run(event="pull_request")
        self.assertIsNone(find_proof(FP,"main","review-",read,lambda _: FP,lambda _s,_b: True))

    def test_artifact_wrong_fingerprint_rejected(self):
        def read(path):
            return {"artifacts":[artifact()]} if "/artifacts?" in path else run()
        self.assertIsNone(find_proof(FP,"main","review-",read,lambda _: VFP,lambda _s,_b: True))

    def test_matching_proof_selected(self):
        def read(path):
            return {"artifacts":[artifact()]} if "/artifacts?" in path else run()
        self.assertEqual(find_proof(FP,"main","review-",read,lambda _: FP,lambda _s,_b: True), ("99",SHA2))


class Scheduling(unittest.TestCase):
    def setUp(self):
        functions = {
            "fingerprint": FP, "validation_fingerprint": VFP,
            "released": False, "find_validation": None, "find_main": None,
            "relevant_change": True, "security_change": False, "enforce_rules": None,
        }
        self.mocks = {name: self.enterContext(patch("policy." + name, return_value=value))
                      for name, value in functions.items()}

    def test_feature_fast_only(self):
        r = plan(pr("staging","feature/demo"),"refs/pull/7/merge",REPO,False)
        self.assertEqual((r["ci_needed"],r["full_checks"],r["build_needed"],r["publish_needed"]),
                         ("true","false","false","false"))

    def test_full_review_label_forces_full_checks_without_native_or_reusable_proof(self):
        self.mocks["relevant_change"].return_value = False
        for repo in (REPO,"fork/project"):
            event=pr("staging","feature/demo",repo)
            event["pull_request"]["labels"]=[{"name":"review-full-check"}]
            r=plan(event,"refs/pull/7/merge",REPO,False)
            flag="true" if repo == REPO else "false"
            self.assertEqual((r["ci_needed"],r["full_checks"],r["scan_needed"]),(flag,flag,flag))
            self.assertEqual((r["build_needed"],r["validation_record"],r["publish_needed"]),("false","false","false"))

    def test_dependency_change_scans_before_staging_without_native_or_full_browser(self):
        self.mocks["security_change"].return_value = True
        r = plan(pr("staging","fix/security"),"refs/pull/7/merge",REPO,False)
        self.assertEqual((r["scan_needed"],r["full_checks"],r["build_needed"]),("true","false","false"))

    def test_docs_pr_stable_no_expensive_jobs(self):
        self.mocks["relevant_change"].return_value = False
        r=plan(pr("staging","docs/typo"),"refs/pull/7/merge",REPO,False)
        self.assertEqual(r["ci_needed"],"false")

    def test_stage_runs_full_once(self):
        r=plan({},"refs/heads/staging",REPO,True)
        self.assertEqual((r["ci_needed"],r["full_checks"],r["validation_record"]),("true","true","true"))
        self.mocks["find_validation"].return_value=("55",SHA2)
        r=plan({},"refs/heads/staging",REPO,True)
        self.assertEqual((r["ci_needed"],r["validation_record"]),("false","false"))

    def test_main_promotion_refuses_missing_staging_proof(self):
        with self.assertRaises(RuntimeError):
            plan(pr("main","staging"),"refs/pull/7/merge",REPO,False)

    def test_main_builds_once_and_requires_stage(self):
        self.mocks["find_validation"].return_value=("55",SHA2)
        r=plan({},"refs/heads/main",REPO,True)
        self.assertEqual(r["build_needed"],"true")
        self.mocks["find_main"].return_value=("99",SHA2)
        self.assertEqual(plan({},"refs/heads/main",REPO,True)["build_needed"],"false")

    def test_release_never_recompiles(self):
        self.mocks["find_validation"].return_value=("55",SHA2)
        with self.assertRaises(RuntimeError):
            plan({},"refs/heads/releases",REPO,True)
        self.mocks["find_main"].return_value=("99",SHA2)
        r=plan({},"refs/heads/releases",REPO,True)
        self.assertEqual((r["build_needed"],r["publish_needed"],r["run_id"]),("false","true","99"))
        self.assertEqual(r["release_safety"],"true")

    def test_existing_release_skips_publish(self):
        self.mocks["find_validation"].return_value=("55",SHA2)
        self.mocks["released"].return_value=True
        self.assertEqual(plan({},"refs/heads/releases",REPO,True)["publish_needed"],"false")

    def test_unprotected_push_never_builds(self):
        with self.assertRaises(RuntimeError):
            plan({},"refs/heads/main",REPO,False)

    def test_pr_label_never_publishes_even_same_repo(self):
        r=plan(pr("fix/client-review-ux","ci/android-review-release",label=True),"refs/pull/7/merge",REPO,False)
        self.assertEqual((r["build_needed"],r["publish_needed"]),("true","false"))
        r=plan(pr("staging","feature/demo","fork/project",label=True),"refs/pull/7/merge",REPO,False)
        self.assertEqual(r["build_needed"],"false")


class WorkflowIsolation(unittest.TestCase):
    def test_review_disclosure_is_access_only_and_offline_safety_is_retained(self):
        root=Path(__file__).resolve().parents[2]
        prepare=(root/"scripts/android-review/prepare.py").read_text()
        phone=(root/"mobile/app/auth/mobile.tsx").read_text()
        welcome=(root/"mobile/src/screens/WelcomeScreen.tsx").read_text()
        self.assertNotIn('testID="sample-welcome-note"',welcome)
        self.assertNotIn("REVIEW ONLY · Synthetic data",prepare)
        self.assertIn('!publicAccessOnly && previewAuth && <Text testID="sample-access-note"',phone)
        self.assertIn("Review access-only disclosure is required",prepare)
        self.assertIn("SWABHIMAAN Review",prepare)
        self.assertIn("phone !== '+919000000005'",prepare)
        self.assertIn("android.permission.INTERNET",prepare)
        self.assertIn("allowFileAccess={false}",prepare)
        self.assertIn("offline review: external navigation disabled",prepare)

    def test_native_prepare_executes_on_fresh_copy_and_keeps_offline_guards(self):
        root=Path(__file__).resolve().parents[2]
        paths=(
            "mobile/app.json", "mobile/src/auth/service.ts", "mobile/src/auth/copy.ts",
            "mobile/src/setup/business-verification.ts", "mobile/src/setup/identity-verification.ts",
            "mobile/src/profile/benefits.ts", "mobile/app/market/index.tsx", "mobile/src/setup/map-access.ts",
            "mobile/src/setup/BusinessMap-offline.ts", "mobile/src/billing/domain.ts", "grower/src/domain/producePhotos.ts",
            "mobile/src/profile/SettingsSheets.tsx", "mobile/src/setup/BusinessMap.tsx",
            "grower/src/data/seedData.ts", "mobile/src/market/buyer-data.ts",
            "mobile/src/workspace/GrowerFrame.tsx", "mobile/app/auth/mobile.tsx", "mobile/src/screens/WelcomeScreen.tsx",
        )
        originals={name:(root/name).read_bytes() for name in paths}
        with tempfile.TemporaryDirectory() as work:
            review=Path(work)
            for name in paths:
                target=review/name
                target.parent.mkdir(parents=True,exist_ok=True)
                shutil.copyfile(root/name,target)
            result=subprocess.run([sys.executable,str(root/"scripts/android-review/prepare.py")],
                                  cwd=review,capture_output=True,text=True)
            self.assertEqual(result.returncode,0,result.stdout+result.stderr)
            grower=(review/"mobile/src/workspace/GrowerFrame.tsx").read_text()
            self.assertEqual(grower.count("onShouldStartLoadWithRequest="),1)
            self.assertEqual(grower.count("originWhitelist="),1)
            self.assertIn("source={{ html: reviewGrowerHtml, baseUrl: 'https://swabhimaan-review.invalid/' + source.current.slice(source.current.indexOf('?')) }}",grower)
            self.assertIn("const nativeGrowerOrigin = 'https://swabhimaan-review.invalid';",grower)
            self.assertIn("originWhitelist={['*']}",grower)
            self.assertIn("onShouldStartLoadWithRequest={({url}) => url === 'about:blank' || url.split('?')[0] === 'https://swabhimaan-review.invalid/'}",grower)
            self.assertIn("new URL(event.nativeEvent.url).origin !== nativeGrowerOrigin",grower)
            for prop in ("allowFileAccess","allowFileAccessFromFileURLs","allowUniversalAccessFromFileURLs",
                         "javaScriptCanOpenWindowsAutomatically","setSupportMultipleWindows"):
                self.assertIn(prop+"={false}",grower)
            self.assertIn('mixedContentMode="never"',grower)
            self.assertIn("src={source.current}",grower) # browser branch untouched
            config=json.loads((review/"mobile/app.json").read_text())["expo"]
            self.assertEqual(config["name"],"SWABHIMAAN Review")
            self.assertEqual(config["android"]["package"],"dev.jxcks.swabhimaan.review")
            self.assertIn("android.permission.INTERNET",config["android"]["blockedPermissions"])
            self.assertIn("export const mapAccessEnabled = true;",(review/"mobile/src/setup/map-access.ts").read_text())
            self.assertIn("export const offlineMap = true;",(review/"mobile/src/setup/BusinessMap-offline.ts").read_text())
            self.assertIn("export const syntheticBillingReview = true;",(review/"mobile/src/billing/domain.ts").read_text())
            self.assertIn("export const reviewProducePhotosSessionOnly=true;",(review/"grower/src/domain/producePhotos.ts").read_text())
            self.assertIn("export const offlineMap = false;",(root/"mobile/src/setup/BusinessMap-offline.ts").read_text())
            self.assertIn("export const syntheticBillingReview = false;",(root/"mobile/src/billing/domain.ts").read_text())
            for permission in ("CAMERA","RECORD_AUDIO","ACCESS_FINE_LOCATION","READ_CONTACTS","SEND_SMS","READ_EXTERNAL_STORAGE"):
                self.assertIn("android.permission."+permission,config["android"]["blockedPermissions"])
            auth=(review/"mobile/src/auth/service.ts").read_text()
            self.assertIn("phone !== '+919000000005'",auth)
            self.assertIn("previewAuth = process.env.EXPO_PUBLIC_SWABHIMAAN_AUTH_PREVIEW === '1'",auth)
            self.assertNotIn('EXPO_PUBLIC_SWABHIMAAN_AUTH_PROVIDER',auth)
            self.assertIn("String('') === 'server'",auth)
            self.assertIn("publicAccessOnly = false",auth)
            identity=(review/"mobile/src/setup/identity-verification.ts").read_text()
            self.assertNotIn("__DEV__",identity)
            self.assertIn("EXPO_PUBLIC_SWABHIMAAN_IDENTITY_TEST_FIXTURE === 'approved'",identity)
            self.assertIn("!identityReviewEnabled || signal.aborted",identity)
            business=(review/"mobile/src/setup/business-verification.ts").read_text()
            self.assertNotIn("fetch(",business)
            self.assertNotIn("EXPO_PUBLIC_API_URL",business)
            self.assertIn("!businessReviewEnabled || signal.aborted",business)
            self.assertIn("fixture !== 'approved' && fixture !== 'not-confirmed'",business)
            self.assertIn("fetch(",(root/"mobile/src/setup/business-verification.ts").read_text())
            for name in ("mobile/src/setup/business-verification.ts","mobile/src/profile/benefits.ts"):
                transformed=(review/name).read_text()
                self.assertNotIn("__DEV__",transformed)
                self.assertIn("EXPO_PUBLIC_SWABHIMAAN_AUTH_PREVIEW",transformed)
            self.assertNotIn("Linking.openURL(",(review/"mobile/app/market/index.tsx").read_text())
            self.assertNotIn("Linking.openURL(url)",(review/"mobile/src/profile/SettingsSheets.tsx").read_text())
            self.assertNotIn("Linking.openURL(url)",(review/"mobile/src/setup/BusinessMap.tsx").read_text())
            copy=(review/"mobile/src/auth/copy.ts").read_text()
            self.assertNotIn("Use the provided access number.",copy)
            self.assertIn("Use the provided mobile number and OTP. No SMS is sent.",copy)
            self.assertIn("Enter the provided 6-digit OTP.",copy)
            self.assertIn("024681",(review/"mobile/app/review-smoke.tsx").read_text())
        self.assertEqual({name:(root/name).read_bytes() for name in paths},originals)

    def test_cached_build_lane_has_no_publication_credentials_or_release_trigger(self):
        root = Path(__file__).resolve().parents[2]
        ci = (root / ".github/workflows/android-review-release.yml").read_text()
        publication = (root / ".github/workflows/android-review-publish.yml").read_text()
        self.assertNotIn("contents: write",ci)
        self.assertNotIn("branches: [staging, main, releases]",ci)
        self.assertNotIn("workflow_dispatch:",ci)
        self.assertNotIn("scripts/android-review/publish.py",ci)
        self.assertIn("cache: npm",ci)
        self.assertIn("gradle/actions/setup-gradle@",ci)
        self.assertIn("branches: [releases]",publication)
        self.assertNotIn("pull_request:",publication)
        self.assertNotIn("cache: npm",publication)
        self.assertNotIn("gradle/actions/setup-gradle@",publication)
        self.assertIn("package-manager-cache: false",publication)
        self.assertIn("contents: write",publication)
        self.assertIn("scripts/android-review/publish.py",publication)


class DraftPublication(unittest.TestCase):
    def test_publisher_and_its_policy_tests_do_not_invalidate_apk(self):
        for path in ('scripts/android-review/publish.py','scripts/android-review/test_policy.py'):
            self.assertFalse(is_build_path(path))
            self.assertTrue(is_validation_path(path))

    def setUp(self):
        from publish import verified_draft
        from evidence import PUBLIC_ASSETS, hashed
        self.lookup=verified_draft
        self.tmp=tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root=Path(self.tmp.name)
        self.tag="review-"+FP
        self.title="SWABHIMAAN Review "+SHA2[:12]
        self.notes="# Offline UI review only\\n"
        assets=[]
        for name in PUBLIC_ASSETS:
            file=self.root/name
            file.write_bytes(("synthetic "+name).encode())
            assets.append(dict(name=name,state="uploaded",digest="sha256:"+hashed(file),size=file.stat().st_size))
        self.release=dict(id=42,tag_name=self.tag,draft=True,prerelease=True,name=self.title,body=self.notes,assets=assets)
        self.listing=[dict(id=42,tag_name=self.tag,draft=True)]
        self.tag_object=dict(type="commit",sha=SHA1)
        self.paths=[]

    def read(self,path):
        self.paths.append(path)
        if path.endswith("/git/ref/tags/"+self.tag):
            return {"object":self.tag_object}
        if path.endswith("/releases?per_page=100&page=1"):
            return self.listing
        if path.endswith("/releases/42"):
            return self.release
        raise AssertionError("Unexpected endpoint "+path)

    def resolve(self):
        return self.lookup(self.tag,SHA1,self.root,self.title,self.notes,read=self.read)

    def test_exact_draft_uses_list_then_id_not_published_tag_lookup(self):
        self.assertEqual(self.resolve(),42)
        self.assertEqual(len(self.paths),3)
        self.assertFalse(any("/releases/tags/" in p for p in self.paths))

    def test_wrong_tag_commit_and_missing_or_duplicate_draft_fail_closed(self):
        self.tag_object["sha"]=SHA2
        with self.assertRaises(RuntimeError): self.resolve()
        self.tag_object["sha"]=SHA1
        self.listing=[]
        with self.assertRaises(RuntimeError): self.resolve()
        self.listing=[self.release,self.release]
        with self.assertRaises(RuntimeError): self.resolve()

    def test_wrong_identity_status_notes_and_assets_are_rejected(self):
        for key,value in (("id",43),("tag_name","other"),("draft",False),("prerelease",False),("body","changed"),("name","other")):
            old=self.release[key];self.release[key]=value
            with self.assertRaises(RuntimeError): self.resolve()
            self.release[key]=old
        asset=self.release["assets"][0]
        for key,value in (("digest","sha256:bad"),("size",0),("state","new")):
            old=asset[key];asset[key]=value
            with self.assertRaises(RuntimeError): self.resolve()
            asset[key]=old
        self.release["assets"].append(asset)
        with self.assertRaises(RuntimeError): self.resolve()


if __name__ == "__main__":
    unittest.main()
