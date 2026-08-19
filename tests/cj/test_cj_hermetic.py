from pathlib import Path

import pytest

from nox.chemistry.cj import CJNotAvailable, run_cj


def test_cj_hermetic_fallback(tmp_path, monkeypatch):
    # Force hermetic path by pretending Cantera is unavailable
    monkeypatch.setattr("nox.chemistry.cj._has_cantera", lambda: False)
    monkeypatch.setenv("NOX_HERMETIC_CHEMISTRY", "1")

    res = run_cj(
        Path(tmp_path), {"reactants": {"H2": 2, "O2": 1}, "T0": 300.0, "P0": 101325.0}
    )

    assert res.get("returncode") == 0
    scalars = res.get("scalars", {})
    assert scalars.get("Pcj_Pa") is not None
    assert scalars.get("Tcj_K") is not None
    assert scalars.get("Dcj_m_per_s") is not None
    artifacts = res.get("artifacts", [])
    assert any(a.get("name") == "cj_results.csv" for a in artifacts)


def test_cj_unavailable_never_returns_fake_values_by_default(tmp_path, monkeypatch):
    monkeypatch.setattr("nox.chemistry.cj._has_cantera", lambda: False)
    monkeypatch.delenv("NOX_HERMETIC_CHEMISTRY", raising=False)

    with pytest.raises(CJNotAvailable, match="no CJ calculation"):
        run_cj(
            Path(tmp_path),
            {"reactants": {"H2": 2, "O2": 1}, "T0": 300.0, "P0": 101325.0},
        )
