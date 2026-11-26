from __future__ import annotations

import json
import os
import threading
import time
import uuid
from dataclasses import asdict, dataclass
from typing import Dict, Optional

from api.services.state_db import connect_state_db, initialize_state_db


@dataclass
class Job:
    id: str
    kind: str = "unknown"
    state: str = "queued"  # queued|running|done|failed
    result: Optional[dict] = None
    error: Optional[str] = None
    created_at: float = 0.0
    updated_at: float = 0.0

    def to_dict(self) -> dict:
        d = asdict(self)
        d.pop("created_at", None)
        d.pop("updated_at", None)
        return d


class InMemoryJobsStore:
    def __init__(self) -> None:
        self._jobs: Dict[str, Job] = {}
        self._lock = threading.RLock()

    def create(self, kind: str = "unknown") -> Job:
        with self._lock:
            now = time.time()
            j = Job(id=uuid.uuid4().hex, kind=kind, created_at=now, updated_at=now)
            self._jobs[j.id] = j
            return j

    def get(self, job_id: str) -> Optional[Job]:
        with self._lock:
            return self._jobs.get(job_id)

    def set_state(
        self,
        job_id: str,
        state: str,
        *,
        result: Optional[dict] = None,
        error: Optional[str] = None,
    ) -> None:
        with self._lock:
            j = self._jobs[job_id]
            j.state = state
            j.result = result
            j.error = error
            j.updated_at = time.time()

    def list(self, limit: int = 50) -> list[Job]:
        with self._lock:
            jobs = sorted(
                self._jobs.values(), key=lambda job: job.updated_at, reverse=True
            )
            return jobs[:limit]


class RedisJobsStore:
    def __init__(self, redis_client) -> None:
        self.r = redis_client
        self.prefix = os.getenv("JOBS_PREFIX", "jobs:")

    def _key(self, job_id: str) -> str:
        return f"{self.prefix}{job_id}"

    def create(self, kind: str = "unknown") -> Job:
        job_id = uuid.uuid4().hex
        now = time.time()
        payload = {
            "id": job_id,
            "kind": kind,
            "state": "queued",
            "result": None,
            "error": None,
            "created_at": now,
            "updated_at": now,
        }
        self.r.hset(
            self._key(job_id), mapping={k: json.dumps(v) for k, v in payload.items()}
        )
        return Job(**payload)

    def get(self, job_id: str) -> Optional[Job]:
        data = self.r.hgetall(self._key(job_id))
        if not data:
            return None
        decoded = {k.decode(): json.loads(v) for k, v in data.items()}
        decoded.setdefault("kind", "unknown")
        return Job(**decoded)

    def set_state(
        self,
        job_id: str,
        state: str,
        *,
        result: Optional[dict] = None,
        error: Optional[str] = None,
    ) -> None:
        key = self._key(job_id)
        now = time.time()
        if result is None:
            result_json = None
        else:
            result_json = result
        self.r.hset(
            key,
            mapping={
                "state": json.dumps(state),
                "result": json.dumps(result_json),
                "error": json.dumps(error),
                "updated_at": json.dumps(now),
            },
        )

    def list(self, limit: int = 50) -> list[Job]:
        jobs = []
        for key in self.r.scan_iter(match=f"{self.prefix}*"):
            job_id = key.decode().removeprefix(self.prefix)
            job = self.get(job_id)
            if job is not None:
                jobs.append(job)
        jobs.sort(key=lambda job: job.updated_at, reverse=True)
        return jobs[:limit]


class SQLiteJobsStore:
    """Durable local job store shared by the Chemistry Hub launcher."""

    def __init__(self) -> None:
        initialize_state_db()
        with connect_state_db() as connection:
            connection.execute(
                """
                UPDATE jobs
                SET state = 'failed',
                    error = 'Calculation interrupted by an API restart',
                    updated_at = ?
                WHERE state IN ('queued', 'running')
                """,
                (time.time(),),
            )

    @staticmethod
    def _from_row(row) -> Job:
        result = json.loads(row["result_json"]) if row["result_json"] else None
        return Job(
            id=row["id"],
            kind=row["kind"],
            state=row["state"],
            result=result,
            error=row["error"],
            created_at=row["created_at"],
            updated_at=row["updated_at"],
        )

    def create(self, kind: str = "unknown") -> Job:
        now = time.time()
        job = Job(id=uuid.uuid4().hex, kind=kind, created_at=now, updated_at=now)
        with connect_state_db() as connection:
            connection.execute(
                """
                INSERT INTO jobs(
                    id, kind, state, result_json, error, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (job.id, job.kind, job.state, None, None, now, now),
            )
        return job

    def get(self, job_id: str) -> Optional[Job]:
        with connect_state_db() as connection:
            row = connection.execute(
                "SELECT * FROM jobs WHERE id = ?", (job_id,)
            ).fetchone()
        return self._from_row(row) if row is not None else None

    def set_state(
        self,
        job_id: str,
        state: str,
        *,
        result: Optional[dict] = None,
        error: Optional[str] = None,
    ) -> None:
        with connect_state_db() as connection:
            connection.execute(
                """
                UPDATE jobs
                SET state = ?, result_json = ?, error = ?, updated_at = ?
                WHERE id = ?
                """,
                (
                    state,
                    json.dumps(result) if result is not None else None,
                    error,
                    time.time(),
                    job_id,
                ),
            )

    def list(self, limit: int = 50) -> list[Job]:
        with connect_state_db() as connection:
            rows = connection.execute(
                "SELECT * FROM jobs ORDER BY updated_at DESC LIMIT ?", (limit,)
            ).fetchall()
        return [self._from_row(row) for row in rows]


# Dispatch and storage must agree about the execution mode.
def get_job_redis_url():
    from api.services.settings import settings

    force_local = os.getenv("JOBS_FORCE_LOCAL")
    if force_local is not None:
        local = force_local.lower() in ("1", "true", "yes")
    else:
        local = settings.jobs_force_local
    return None if local else (os.getenv("REDIS_URL") or None)


_store_singleton = None
_store_config = None
_store_lock = threading.RLock()


def get_store():
    global _store_singleton, _store_config
    redis_url = get_job_redis_url()
    local_backend = os.getenv("NOX_JOBS_STORE", "").strip().lower()
    config = (
        redis_url,
        os.getenv("JOBS_PREFIX", "jobs:"),
        local_backend,
        os.getenv("NOX_STATE_DB"),
    )
    with _store_lock:
        if _store_singleton is None or _store_config != config:
            if redis_url:
                import redis

                client = redis.from_url(redis_url)
                store = RedisJobsStore(client)
            elif local_backend == "sqlite":
                store = SQLiteJobsStore()
            else:
                store = InMemoryJobsStore()
            _store_singleton = store
            _store_config = config
        return _store_singleton
