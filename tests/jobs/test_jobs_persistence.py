from api.services.jobs_store import SQLiteJobsStore


def test_sqlite_jobs_survive_store_recreation(tmp_path, monkeypatch):
    monkeypatch.setenv("NOX_STATE_DB", str(tmp_path / "state.sqlite3"))
    first_store = SQLiteJobsStore()
    job = first_store.create(kind="xtb")
    first_store.set_state(
        job.id,
        "done",
        result={"scalars": {"E_total_hartree": -5.07}, "artifacts": []},
    )

    recreated_store = SQLiteJobsStore()
    restored = recreated_store.get(job.id)

    assert restored is not None
    assert restored.kind == "xtb"
    assert restored.state == "done"
    assert restored.result["scalars"]["E_total_hartree"] == -5.07


def test_sqlite_jobs_mark_interrupted_work_after_restart(tmp_path, monkeypatch):
    monkeypatch.setenv("NOX_STATE_DB", str(tmp_path / "state.sqlite3"))
    first_store = SQLiteJobsStore()
    job = first_store.create(kind="xtb")
    first_store.set_state(job.id, "running")

    restored = SQLiteJobsStore().get(job.id)

    assert restored is not None
    assert restored.state == "failed"
    assert "restart" in restored.error.lower()
