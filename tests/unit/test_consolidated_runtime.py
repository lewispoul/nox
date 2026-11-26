"""Regression checks for behavior combined from the WSL and Hub checkouts."""

import os
import subprocess
import sys

from api.services import jobs_store


def test_local_sqlite_selection_and_database_switch(tmp_path, monkeypatch):
    monkeypatch.setattr(jobs_store, "_store_singleton", None)
    monkeypatch.setattr(jobs_store, "_store_config", None)
    monkeypatch.setenv("JOBS_FORCE_LOCAL", "1")
    monkeypatch.setenv("REDIS_URL", "redis://must-not-connect:6379/0")
    monkeypatch.setenv("NOX_JOBS_STORE", "sqlite")
    monkeypatch.setenv("NOX_STATE_DB", str(tmp_path / "first.sqlite3"))
    first = jobs_store.get_store()
    assert isinstance(first, jobs_store.SQLiteJobsStore)
    assert jobs_store.get_store() is first
    job = first.create("echo")
    first.set_state(job.id, "done", result={"echo": True})
    monkeypatch.setenv("NOX_STATE_DB", str(tmp_path / "second.sqlite3"))
    second = jobs_store.get_store()
    assert isinstance(second, jobs_store.SQLiteJobsStore)
    assert second.get(job.id) is None
    monkeypatch.setenv("NOX_STATE_DB", str(tmp_path / "first.sqlite3"))
    assert jobs_store.get_store().get(job.id).result == {"echo": True}


def test_minimal_runtime_does_not_import_rdkit():
    env = dict(os.environ, NOX_ENABLE_CHROMATOGRAPHY="0", NOX_ENABLE_LIBRARY="0")
    code = """
import sys
from api.main import app
assert not any(name == 'rdkit' or name.startswith('rdkit.') for name in sys.modules)
paths = {route.path for route in app.routes}
assert '/health' in paths
assert not any(path.startswith('/library') for path in paths)
"""
    subprocess.run([sys.executable, "-c", code], env=env, check=True)
