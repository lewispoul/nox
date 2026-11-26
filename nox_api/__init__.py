"""
NOX API Package

This package provides the core API functionality for the NOX agent system.
"""

__version__ = "0.1.0"
__author__ = "lewispoul"


def __getattr__(name):
    # Keep version metadata importable without loading optional API dependencies.
    if name == "app":
        from api.main import app

        return app
    raise AttributeError(f"module {__name__!r} has no attribute {name!r}")
