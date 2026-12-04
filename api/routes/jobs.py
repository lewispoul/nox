from __future__ import annotations

from typing import Any, Dict, Union

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field, ValidationError

from api.schemas.job import JobRequest, JobStatus
from api.schemas.psi4_job import Psi4JobRequest
from api.schemas.result import Artifact, ResultBundle
from api.services.jobs_store import get_store
from api.services.queue import submit_job

router = APIRouter()


class SimpleJobRequest(BaseModel):
    kind: str = "echo"
    payload: Dict[str, Any] = {}


class BatchJobRequest(BaseModel):
    jobs: list[JobRequest] = Field(min_length=1, max_length=25)


@router.get("/jobs")
def list_jobs(limit: int = 50):
    """Return a compact, newest-first view of local calculation jobs."""

    limit = max(1, min(limit, 200))
    jobs = []
    for job in get_store().list(limit=limit):
        result = job.result if isinstance(job.result, dict) else {}
        artifacts = result.get("artifacts") or []
        jobs.append(
            {
                "job_id": job.id,
                "kind": job.kind,
                "state": job.state,
                "error": job.error,
                "created_at": job.created_at,
                "updated_at": job.updated_at,
                "scalars": result.get("scalars") or {},
                "artifacts": [
                    {
                        "name": artifact.get("name", "artifact"),
                        "mime": artifact.get("mime", "application/octet-stream"),
                        "size": artifact.get("size", 0),
                    }
                    for artifact in artifacts
                    if isinstance(artifact, dict)
                ],
            }
        )
    return {"jobs": jobs, "total": len(jobs)}


@router.post("/jobs")
async def create_job(body: Union[SimpleJobRequest, Psi4JobRequest, JobRequest]):
    """Create a job - supports simple, XTB, and Psi4 job formats.

    Provide one of:
    - SimpleJobRequest: {kind: str, payload: dict}
    - Psi4JobRequest: {engine: "psi4", ...psi4 fields}
    - JobRequest: {engine: "xtb" or default, ...xtb fields}
    """
    try:
        # SimpleJobRequest
        if isinstance(body, SimpleJobRequest):
            job_id = submit_job(body.kind, body.payload)
            j = get_store().get(job_id)
            if j is None:
                raise HTTPException(500, "Failed to create job")
            return {"job_id": job_id, "state": j.state}

        # Psi4JobRequest
        if isinstance(body, Psi4JobRequest):
            payload = {"job_request": body.model_dump_json()}
            job_id = submit_job("psi4", payload)
            return JobStatus(
                job_id=job_id,
                state="pending",
                message="Psi4 job queued for processing",
            )

        # JobRequest (XTB or default)
        if isinstance(body, JobRequest):
            payload = {"job_request": body.model_dump_json()}
            job_id = submit_job("xtb", payload)
            return JobStatus(
                job_id=job_id,
                state="pending",
                message="Job queued for processing",
            )

    except ValidationError as e:
        raise HTTPException(422, f"Invalid job request format: {e}")
    except Exception as e:
        raise HTTPException(400, f"Invalid request: {str(e)}")


@router.post("/jobs/simple")
def create_simple_job(req: SimpleJobRequest):
    """Create a simple job (echo, etc.) - legacy endpoint"""
    job_id = submit_job(req.kind, req.payload)
    j = get_store().get(job_id)
    if j is None:
        raise HTTPException(500, "Failed to create job")
    return {"job_id": job_id, "state": j.state}


@router.post("/jobs/batch")
def create_batch_jobs(req: BatchJobRequest):
    """Submit a bounded set of xTB jobs and return all durable identifiers."""

    submitted = []
    for job_request in req.jobs:
        payload = {"job_request": job_request.model_dump_json()}
        job_id = submit_job("xtb", payload)
        submitted.append({"job_id": job_id, "state": "pending"})
    return {"jobs": submitted, "submitted": len(submitted)}


@router.get("/jobs/{job_id}")
def get_job_simple(job_id: str):
    """Get job status (raw format) - primary endpoint for simple jobs"""
    j = get_store().get(job_id)
    if not j:
        raise HTTPException(404, detail="Job not found")
    # Convert id to job_id for consistency
    result = j.to_dict()
    if "id" in result:
        result["job_id"] = result.pop("id")
    return result


@router.get("/jobs/{job_id}/status", response_model=JobStatus)
def get_job_status(job_id: str):
    """Get job status (JobStatus format with state mapping)"""
    j = get_store().get(job_id)
    if not j:
        raise HTTPException(404, "Job not found")

    # Map our job states to the expected states
    state_mapping = {
        "queued": "pending",
        "running": "running",
        "done": "completed",
        "failed": "failed",
    }

    return JobStatus(
        job_id=job_id,
        state=state_mapping.get(j.state, j.state),
        message=j.error or "Job processing",
    )


@router.get("/jobs/{job_id}/artifacts", response_model=ResultBundle)
def get_artifacts(job_id: str):
    """Get job results and artifacts if calculation is completed"""
    j = get_store().get(job_id)
    if not j or j.state != "done" or not j.result:
        raise HTTPException(404, "Result not available")

    rb = j.result

    # Convert dict artifacts to Artifact objects for proper validation
    artifacts = []
    for art_dict in rb.get("artifacts", []):
        artifacts.append(Artifact(**art_dict))

    return ResultBundle(
        scalars=rb.get("scalars", {}), series=rb.get("series", {}), artifacts=artifacts
    )


@router.get("/jobs/{job_id}/artifacts/{artifact_name}")
def download_artifact(job_id: str, artifact_name: str):
    """Return a recorded calculation artifact without exposing arbitrary paths."""

    job = get_store().get(job_id)
    if not job or job.state != "done" or not isinstance(job.result, dict):
        raise HTTPException(404, "Result not available")
    for artifact in job.result.get("artifacts") or []:
        if not isinstance(artifact, dict) or artifact.get("name") != artifact_name:
            continue
        path = artifact.get("path")
        if not isinstance(path, str):
            break
        from pathlib import Path

        artifact_path = Path(path).resolve()
        if not artifact_path.is_file():
            break
        return FileResponse(
            artifact_path,
            media_type=artifact.get("mime", "application/octet-stream"),
            filename=artifact_name,
        )
    raise HTTPException(404, "Artifact not found")


@router.get("/jobs/{job_id}/wait")
async def wait_for_job(job_id: str, timeout: int = 30, poll_delay: float = 0.5):
    """Poll job until completion or timeout.

    - Fast-path returns immediately when job is already terminal (done/failed)
    - Polls at `poll_delay` until `timeout` seconds
    - Returns 202 when timing out with job still running/pending
    """
    import asyncio
    import time
    from fastapi.responses import JSONResponse

    # Clamp timeout and poll delay to sane bounds
    timeout = max(1, min(timeout, 300))
    poll_delay = max(0.05, min(poll_delay, 5.0))

    state_mapping = {
        "queued": "pending",
        "running": "running",
        "done": "completed",
        "failed": "failed",
    }

    def _job_status(job):
        api_state = state_mapping.get(job.state, job.state)
        msg = job.error or (
            "Job completed" if job.state == "done" else "Job processing"
        )
        return JobStatus(job_id=job_id, state=api_state, message=msg)

    job = get_store().get(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")

    # Fast-path for terminal states
    if job.state in ("done", "failed"):
        return _job_status(job)

    # Poll until timeout
    start = time.monotonic()
    while time.monotonic() - start < timeout:
        await asyncio.sleep(poll_delay)
        job = get_store().get(job_id)
        if not job:
            raise HTTPException(status_code=404, detail="Job not found")
        if job.state in ("done", "failed"):
            return _job_status(job)

    # Timed out, job still not terminal
    job = get_store().get(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")

    status_body = _job_status(job)
    status_body.message = f"Timeout after {timeout}s - job still {job.state}"
    return JSONResponse(status_code=202, content=status_body.model_dump())
