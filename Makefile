# NOX local development workflow

.PHONY: run test test-e2e smoke worker clean help

run:  ## Start the pinned local API on 127.0.0.1:8080
	bash scripts/run_local.sh serve --port 8080

worker:  ## Start a Dramatiq worker (requires Redis)
	bash scripts/run_local.sh worker --redis-url $${REDIS_URL:-redis://127.0.0.1:6379/0}

test:  ## Run the complete pytest suite
	./.venv/bin/python -m pytest -q

test-e2e:  ## Run end-to-end pytest tests
	./.venv/bin/python -m pytest tests/e2e -q

smoke:  ## Run the synthetic local runtime check
	bash scripts/run_local.sh smoke

clean:  ## Remove Python cache and pytest artifacts
	find . -type f -name "*.pyc" -delete
	find . -type d -name "__pycache__" -empty -delete
	rm -rf .pytest_cache

help:  ## Show available commands
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  %-12s %s\n", $$1, $$2}'

.DEFAULT_GOAL := help
