#!/usr/bin/env python3
"""Private local API launcher and synthetic end-to-end runtime checks."""
from __future__ import annotations

import argparse
import json
import os
from pathlib import Path
import shutil
import socket
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request

from redis.exceptions import RedisError

ROOT = Path(__file__).resolve().parents[1]


def environment(redis_url=None):
    env = dict(os.environ)
    env.update(
        JOBS_FORCE_LOCAL="0" if redis_url else "1",
        IAM_USE_REMOTE="false",
        NOX_ENABLE_CHROMATOGRAPHY="0",
        NOX_ENABLE_LIBRARY="0",
        PYTHONDONTWRITEBYTECODE="1",
    )
    env.pop("IAM_BASE_URL", None)
    if redis_url:
        env["REDIS_URL"] = redis_url
    else:
        env.pop("REDIS_URL", None)
    return env


def free_port():
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        return sock.getsockname()[1]


def request(base, path, payload=None):
    data = None if payload is None else json.dumps(payload).encode()
    req = urllib.request.Request(
        base + path, data=data, headers={"Content-Type": "application/json"}
    )
    with urllib.request.urlopen(req, timeout=3) as response:
        return json.load(response)


def wait_for(check, description, seconds=20):
    deadline = time.monotonic() + seconds
    last = None
    while time.monotonic() < deadline:
        try:
            result = check()
            if result:
                return result
        except (OSError, ValueError, RedisError) as exc:
            last = exc
        time.sleep(0.1)
    raise RuntimeError(f"Timeout: {description}; last error: {last}")


def smoke(redis_server=None):
    processes = []
    handles = []
    with tempfile.TemporaryDirectory(prefix="nox-local-smoke-") as directory:
        work = Path(directory)

        def start(name, args, env):
            log = (work / (name + ".log")).open("ab")
            handles.append(log)
            proc = subprocess.Popen(args, cwd=ROOT, env=env, stdout=log, stderr=log)
            processes.append(proc)
            return proc

        def stop(proc):
            if proc.poll() is None:
                proc.terminate()
                try:
                    proc.wait(timeout=12)
                except subprocess.TimeoutExpired:
                    proc.kill()
                    proc.wait()

        try:
            redis_port = free_port() if redis_server else None
            url = f"redis://127.0.0.1:{redis_port}/0" if redis_server else None
            env = environment(url)
            env.update(
                ARTIFACTS_ROOT=str(work / "artifacts"), JOBS_PREFIX="smoke:jobs:"
            )

            def start_redis():
                proc = start(
                    "redis",
                    [
                        redis_server,
                        "--bind",
                        "127.0.0.1",
                        "--port",
                        str(redis_port),
                        "--dir",
                        str(work),
                        "--save",
                        "",
                        "--appendonly",
                        "yes",
                        "--appendfsync",
                        "always",
                    ],
                    env,
                )
                import redis

                client = redis.Redis.from_url(
                    url, socket_connect_timeout=1, socket_timeout=1
                )
                wait_for(client.ping, "Redis readiness")
                return proc

            redis_proc = start_redis() if redis_server else None
            port = free_port()
            base = f"http://127.0.0.1:{port}"

            def start_api():
                proc = start(
                    "api",
                    [
                        sys.executable,
                        "-m",
                        "uvicorn",
                        "api.main:app",
                        "--host",
                        "127.0.0.1",
                        "--port",
                        str(port),
                    ],
                    env,
                )
                wait_for(
                    lambda: request(base, "/health") == {"status": "ok"},
                    "API readiness",
                )
                return proc

            def start_worker():
                return start(
                    "worker",
                    [
                        sys.executable,
                        "-m",
                        "dramatiq",
                        "workers.jobs_worker",
                        "--processes",
                        "1",
                        "--threads",
                        "1",
                    ],
                    env,
                )

            def submit(label):
                return request(
                    base,
                    "/jobs",
                    {"kind": "echo", "payload": {"synthetic": True, "label": label}},
                )["job_id"]

            def done(job_id):
                job = request(base, "/jobs/" + job_id)
                if job["state"] == "failed":
                    raise RuntimeError(f"Synthetic job failed: {job}")
                return job if job["state"] == "done" else None

            api = start_api()
            first = submit("first")
            checks = ["health"]
            if redis_server:
                time.sleep(0.3)
                assert request(base, "/jobs/" + first)["state"] == "queued"
                checks.append("queued_without_worker")
                worker = start_worker()
            result = wait_for(lambda: done(first), "first echo result")
            assert result["result"]["payload"]["label"] == "first"
            checks.append("echo_done")
            if redis_server:
                stop(worker)
                second = submit("worker_restart")
                time.sleep(0.3)
                assert request(base, "/jobs/" + second)["state"] == "queued"
                stop(api)
                api = start_api()
                assert request(base, "/jobs/" + second)["state"] == "queued"
                checks.append("queued_job_survives_api_restart")
                worker = start_worker()
                result = wait_for(lambda: done(second), "echo after worker restart")
                assert result["result"]["payload"]["label"] == "worker_restart"
                checks.append("worker_restart_completes_job")
                stop(worker)
                stop(api)
                stop(redis_proc)
                redis_proc = start_redis()
                api = start_api()
                assert done(first) and done(second)
                checks.append("results_survive_redis_aof_restart")
                stop(redis_proc)
                try:
                    request(base, "/jobs/" + first)
                except urllib.error.HTTPError as exc:
                    assert exc.code == 500
                else:
                    raise AssertionError("Redis outage was hidden by the API")
                checks.append("redis_outage_is_visible")
                redis_proc = start_redis()
                assert wait_for(lambda: done(first), "Redis reconnection")
                checks.append("api_reconnects_after_redis_restart")
            print(
                json.dumps(
                    {
                        "mode": "redis" if redis_server else "local",
                        "checks": checks,
                        "status": "passed",
                    },
                    indent=2,
                )
            )
        except BaseException:
            for path in work.glob("*.log"):
                print(
                    f"--- {path.name} ---\n{path.read_text(errors='replace')[-5000:]}",
                    file=sys.stderr,
                )
            raise
        finally:
            for proc in reversed(processes):
                stop(proc)
            for handle in handles:
                handle.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["serve", "worker", "smoke"])
    parser.add_argument("--port", type=int, default=8080)
    parser.add_argument("--redis-url", help="Explicit Redis URL for API/worker mode")
    parser.add_argument(
        "--redis-server", help="Redis binary for an isolated smoke check"
    )
    args = parser.parse_args()
    if args.command == "smoke":
        binary = args.redis_server
        if binary:
            binary = shutil.which(binary)
            if not binary:
                parser.error("Redis binary was not found")
        smoke(binary)
        return
    if args.command == "worker" and not args.redis_url:
        parser.error("worker requires --redis-url")
    env = environment(args.redis_url)
    if args.command == "serve":
        command = [
            sys.executable,
            "-m",
            "uvicorn",
            "api.main:app",
            "--host",
            "127.0.0.1",
            "--port",
            str(args.port),
        ]
    else:
        command = [
            sys.executable,
            "-m",
            "dramatiq",
            "workers.jobs_worker",
            "--processes",
            "1",
            "--threads",
            "1",
        ]
    os.chdir(ROOT)
    os.execve(sys.executable, command, env)


if __name__ == "__main__":
    main()
