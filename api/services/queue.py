from __future__ import annotations

import threading
import time
from typing import Any, Dict

from .jobs_store import get_job_redis_url, get_store


def _normalize_remote_result(resp: Dict[str, Any]) -> Dict[str, Any]:
    """Normalize a remote IAM response into Nox result shape.

    Expected shape: {scalars, series, artifacts, returncode}. If missing,
    infer from common fields like 'energy' and add defaults.
    """
    if not isinstance(resp, dict):
        return {"scalars": {}, "series": {}, "artifacts": [], "returncode": 1}

    result = dict(resp)
    scalars = result.get("scalars") or {}
    series = result.get("series") or {}
    artifacts = result.get("artifacts") or []
    rc = result.get("returncode")

    # Infer energy if provided under other keys
    if not scalars:
        energy = None
        for k in ("energy", "E_total_hartree", "etot", "total_energy"):
            if k in result:
                try:
                    energy = float(result[k])
                except (TypeError, ValueError):
                    # Ignore values that cannot be converted to float and try next key
                    continue
                break
        if energy is not None:
            scalars = {"E_total_hartree": energy}

    if rc is None:
        rc = 0 if scalars else 1

    return {
        "scalars": scalars,
        "series": series,
        "artifacts": artifacts,
        "returncode": rc,
    }


# Simple demo work; replace with real task kinds
def echo_worker(payload: Dict[str, Any]) -> Dict[str, Any]:
    time.sleep(0.05)
    # Return both an echo and keep the original payload under 'payload'
    return {"echo": payload, "payload": payload}


def submit_job(kind: str, payload: Dict[str, Any]) -> str:
    store = get_store()
    job = store.create(kind=kind)
    job_id = job.id

    # Ensure payload carries the job_id for worker/local runner
    try:
        payload["job_id"] = job_id
    except Exception:
        # If payload is not a mutable dict for any reason, ignore
        pass

    def _run_local():
        try:
            store.set_state(job_id, "running")
            # Small delay to ensure immediate follow-up reads see a non-final state
            time.sleep(0.05)
            if kind == "echo":
                result = echo_worker(payload)
            elif kind == "xtb":
                # For local mode, run XTB calculation directly
                result = _xtb_runner(payload)
            elif kind == "psi4":
                result = _psi4_runner(payload)
            elif kind == "cj":
                result = _cj_runner(payload)
            else:
                result = {"echo": payload}
            # If runner returned a returncode, treat non-success as failure
            if isinstance(result, dict) and "returncode" in result:
                rc = result.get("returncode")
                has_energy = (
                    result.get("scalars", {}).get("E_total_hartree") is not None
                )
                success = (rc == 0) or (rc == 2 and has_energy)
                if not success:
                    store.set_state(
                        job_id,
                        "failed",
                        error=f"returncode={rc}",
                        result=result,
                    )
                else:
                    store.set_state(job_id, "done", result=result)
            else:
                store.set_state(job_id, "done", result=result)
        except Exception as e:  # noqa: BLE001
            store.set_state(job_id, "failed", error=str(e))

    if get_job_redis_url():
        # Never move a broker job to the API host after an enqueue failure:
        # delivery may be ambiguous and a fallback can duplicate execution.
        def _send():
            try:
                from workers.jobs_worker import enqueue_job

                enqueue_job.send(job_id, kind, payload)
            except Exception:  # noqa: BLE001
                import logging

                logging.getLogger(__name__).exception(
                    "Job dispatch failed; local execution is disabled",
                    extra={"job_id": job_id, "kind": kind},
                )
                store.set_state(job_id, "failed", error="Job dispatch failed")

        threading.Thread(target=_send, daemon=True).start()
        return job_id

    # Local thread mode for CI or dev without Redis
    threading.Thread(target=_run_local, daemon=True).start()
    return job_id


def _default_xtb_runner(payload: Dict[str, Any]) -> Dict[str, Any]:
    """Default runner that executes XTB calculations locally.

    Kept as an injectable callable so tests can replace it with a stub.
    """
    from nox.runners.xtb import run_xtb_job
    from api.schemas.job import JobRequest
    from api.services.storage import job_dir
    from api.services.settings import settings

    # Parse the job request
    job_request_json = payload.get("job_request", "{}")
    try:
        JR = JobRequest.model_validate_json(job_request_json)
    except Exception as e:
        raise ValueError(f"Invalid job request: {e}")

    job_id = payload.get("job_id", "unknown")
    jd = job_dir(job_id)

    if settings.iam_use_remote and settings.iam_base_url:
        from ai.iam_client import IAMClient

        try:
            client = IAMClient(base_url=settings.iam_base_url)
            result = _normalize_remote_result(client.run_xtb(JR.model_dump()))
        except Exception as e:
            # Normalize IAM errors into a failure result so caller logic remains consistent
            result = {
                "scalars": {},
                "series": {},
                "artifacts": [],
                "returncode": 1,
                "error": f"IAM XTB invocation failed: {e}",
            }
        # Assume IAM returns compatible structure; otherwise adapt here
    else:
        result = run_xtb_job(
            jd,
            JR.inputs.xyz,
            JR.inputs.charge,
            JR.inputs.multiplicity,
            JR.inputs.params.model_dump(),
        )

    # Include the original payload in the result
    result["payload"] = payload

    # XTB success: return code 0 OR (return code 2 with valid energy results)
    has_energy = result.get("scalars", {}).get("E_total_hartree") is not None
    success = (result.get("returncode") == 0) or (
        result.get("returncode") == 2 and has_energy
    )

    if not success:
        error_msg = (
            "XTB calculation failed with return code " f"{result.get('returncode')}"
        )
        raise RuntimeError(error_msg)

    return result


# Exported runner and setter to allow tests to inject a stub
_xtb_runner = _default_xtb_runner


def set_xtb_runner(runner_callable):
    """Replace the XTB runner callable (used in tests).

    The callable must accept a payload dict and return a result dict.
    """
    global _xtb_runner
    _xtb_runner = runner_callable


def _default_psi4_runner(payload: Dict[str, Any]) -> Dict[str, Any]:
    from api.schemas.psi4_job import Psi4JobRequest
    from api.services.storage import job_dir
    from ai.runners.psi4 import run_psi4_job
    from api.services.settings import settings

    job_request_json = payload.get("job_request", "{}")
    try:
        JR = Psi4JobRequest.model_validate_json(job_request_json)
    except Exception as exc:
        raise ValueError(f"Invalid Psi4 job_request payload: {exc}") from exc

    job_id = payload.get("job_id", "unknown")
    jd = job_dir(job_id)

    if settings.iam_use_remote and settings.iam_base_url:
        from ai.iam_client import IAMClient

        client = IAMClient(base_url=settings.iam_base_url)
        result = _normalize_remote_result(client.run_psi4(JR.model_dump()))
    else:
        result = run_psi4_job(
            jd,
            JR.inputs.xyz,
            JR.inputs.charge,
            JR.inputs.multiplicity,
            JR.inputs.params.model_dump(),
        )

    result["payload"] = payload

    rc = result.get("returncode")
    if rc != 0:
        raise RuntimeError(f"Psi4 calculation failed, returncode={rc}")
    return result


_psi4_runner = _default_psi4_runner


def set_psi4_runner(runner_callable):
    global _psi4_runner
    _psi4_runner = runner_callable


def _default_cj_runner(payload: Dict[str, Any]) -> Dict[str, Any]:
    # Light wrapper around optional Cantera-based CJ module
    from api.services.storage import job_dir
    from nox.chemistry.cj import run_cj  # lazy import; file will handle availability

    jd = job_dir(payload.get("job_id", "unknown"))
    req = payload.get("cj_request", {})
    res = run_cj(jd, req)
    res["payload"] = payload

    rc = res.get("returncode")
    if rc != 0:
        raise RuntimeError(f"CJ calculation failed, returncode={rc}")
    return res


_cj_runner = _default_cj_runner


def set_cj_runner(runner_callable):
    global _cj_runner
    _cj_runner = runner_callable
