import sys
import time
import types

import fakeredis
import pytest

from api.services import jobs_store, queue
from api.services.settings import settings


@pytest.fixture(autouse=True)
def isolated_store(monkeypatch):
    monkeypatch.setattr(jobs_store, '_store_singleton', None)
    monkeypatch.setattr(jobs_store, '_store_config', None)
    monkeypatch.setattr(settings, 'jobs_force_local', False)
    monkeypatch.delenv('REDIS_URL', raising=False)
    monkeypatch.delenv('JOBS_FORCE_LOCAL', raising=False)


def wait_terminal(store, job_id):
    deadline = time.monotonic() + 3
    while time.monotonic() < deadline:
        job = store.get(job_id)
        if job.state in ('done', 'failed'):
            return job
        time.sleep(0.01)
    pytest.fail('job did not reach a terminal state')


@pytest.mark.parametrize('value', ['1', 'true', 'yes'])
def test_force_local_ignores_redis_for_storage_and_dispatch(monkeypatch, value):
    monkeypatch.setenv('REDIS_URL', 'redis://must-not-connect:6379/0')
    monkeypatch.setenv('JOBS_FORCE_LOCAL', value)
    import redis

    def no_redis(*args, **kwargs):
        pytest.fail('local mode attempted Redis access')

    monkeypatch.setattr(redis, 'from_url', no_redis)
    store = jobs_store.get_store()
    assert isinstance(store, jobs_store.InMemoryJobsStore)
    assert wait_terminal(store, queue.submit_job('echo', {'synthetic': True})).state == 'done'


def test_settings_force_local_and_explicit_environment_override(monkeypatch):
    monkeypatch.setattr(settings, 'jobs_force_local', True)
    monkeypatch.setenv('REDIS_URL', 'redis://configured:6379/0')
    assert jobs_store.get_job_redis_url() is None
    monkeypatch.setenv('JOBS_FORCE_LOCAL', 'false')
    assert jobs_store.get_job_redis_url() == 'redis://configured:6379/0'


def test_store_changes_with_configuration_and_is_stable_within_it(monkeypatch):
    local = jobs_store.get_store()
    assert jobs_store.get_store() is local
    import redis
    fake = fakeredis.FakeRedis()
    monkeypatch.setattr(redis, 'from_url', lambda *a, **kw: fake)
    monkeypatch.setenv('REDIS_URL', 'redis://simulated:6379/0')
    remote = jobs_store.get_store()
    assert isinstance(remote, jobs_store.RedisJobsStore)
    assert remote is not local
    assert jobs_store.get_store() is remote


def test_broker_failure_does_not_execute_locally(monkeypatch):
    import redis
    fake = fakeredis.FakeRedis()
    monkeypatch.setattr(redis, 'from_url', lambda *a, **kw: fake)
    monkeypatch.setenv('REDIS_URL', 'redis://simulated:6379/0')
    calls = []

    def send(*args):
        raise RuntimeError('simulated ambiguous broker delivery')

    monkeypatch.setitem(sys.modules, 'workers.jobs_worker', types.SimpleNamespace(
        enqueue_job=types.SimpleNamespace(send=send)))
    monkeypatch.setattr(queue, 'echo_worker', lambda payload: calls.append(payload))
    store = jobs_store.get_store()
    job = wait_terminal(store, queue.submit_job('echo', {'synthetic': True}))
    assert job.state == 'failed'
    assert job.error == 'Job dispatch failed'
    assert calls == []


def test_broker_success_remains_queued_until_worker_runs(monkeypatch):
    import redis
    fake = fakeredis.FakeRedis()
    monkeypatch.setattr(redis, 'from_url', lambda *a, **kw: fake)
    monkeypatch.setenv('REDIS_URL', 'redis://simulated:6379/0')
    sent = []
    monkeypatch.setitem(sys.modules, 'workers.jobs_worker', types.SimpleNamespace(
        enqueue_job=types.SimpleNamespace(send=lambda *args: sent.append(args))))
    job_id = queue.submit_job('echo', {'synthetic': True})
    deadline = time.monotonic() + 3
    while not sent and time.monotonic() < deadline:
        time.sleep(0.01)
    assert len(sent) == 1
    assert sent[0][0] == job_id
    assert jobs_store.get_store().get(job_id).state == 'queued'


def test_api_entry_points_share_the_same_application():
    from api.main import app
    from nox_api import app as compatibility_app
    from nox_api.main import app as module_app
    assert app is compatibility_app is module_app
