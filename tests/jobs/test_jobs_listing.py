import pytest
from httpx import ASGITransport, AsyncClient

from api.main import app
from api.services import jobs_store
from api.services.jobs_store import InMemoryJobsStore


def test_in_memory_jobs_are_listed_newest_first():
    store = InMemoryJobsStore()
    first = store.create(kind="echo")
    second = store.create(kind="xtb")
    store.set_state(second.id, "done", result={"scalars": {"energy": -1.0}})

    jobs = store.list()

    assert [job.id for job in jobs] == [second.id, first.id]
    assert jobs[0].kind == "xtb"


@pytest.mark.asyncio
async def test_jobs_endpoint_returns_compact_results(monkeypatch):
    store = InMemoryJobsStore()
    monkeypatch.setattr(jobs_store, "_store_singleton", store)
    job = store.create(kind="xtb")
    store.set_state(
        job.id,
        "done",
        result={
            "scalars": {"E_total_hartree": -5.07},
            "artifacts": [
                {"name": "xtbopt.xyz", "mime": "chemical/x-xyz", "size": 128}
            ],
        },
    )

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.get("/jobs")

    assert response.status_code == 200
    payload = response.json()
    assert payload["total"] == 1
    assert payload["jobs"][0]["job_id"] == job.id
    assert payload["jobs"][0]["kind"] == "xtb"
    assert payload["jobs"][0]["scalars"]["E_total_hartree"] == -5.07
    assert payload["jobs"][0]["artifacts"][0]["name"] == "xtbopt.xyz"
