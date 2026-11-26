"""
NOX API Main Module

This module serves as the main entry point for the NOX API.
"""

# Surface dependency/import errors instead of silently exporting a missing app.
from api.main import app

__all__ = ["app"]
