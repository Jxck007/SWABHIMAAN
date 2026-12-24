#!/usr/bin/env python3
"""Review release configuration without production credentials or deployment."""
import subprocess
from pathlib import Path

tracked = subprocess.check_output(["git","ls-files","-z"]).decode().split("\0")
migration_files = [p for p in tracked if p and (
    p.startswith(("db/migrations/","database/migrations/","migrations/"))
    or "/migrations/" in p or p.endswith(".sql")
)]
infra_files = [p for p in tracked if p and (
    p.startswith(("infra/","deploy/")) or p.endswith((".tf",".tofu"))
    or p in ("cloudbuild.yaml", "cloudbuild.yml", "Dockerfile", "compose.yml", "docker-compose.yml")
)]
if migration_files:
    raise SystemExit("Database migration artifacts are present; add and demonstrate disposable migration/rollback tests before release")
if infra_files:
    raise SystemExit("Infrastructure config is present; add and demonstrate offline validation before release")
print("Database schema migrations: N/A (no tracked migration files; no production migration executed)")
print("Infrastructure deployment: N/A (no tracked deployment config; Cloud Run + existing DB retained)")
print("No credentials, production deployment, DB modification or paid services requested")
