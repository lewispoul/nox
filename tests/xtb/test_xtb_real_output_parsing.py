import json

import pytest

from ai.runners.xtb import _parse_from_text, _parse_xtbout_json


def test_parse_current_xtb_json_uses_final_optimized_values(tmp_path):
    output = tmp_path / "xtbout.json"
    output.write_text(
        json.dumps(
            {
                "total energy": -5.07054441,
                "HOMO-LUMO gap / eV": 14.39649474,
                "dipole / a.u.": [0.0, 0.0, 0.81557476],
                "method": "GFN2-xTB",
                "xtb version": "6.7.1",
            }
        ),
        encoding="utf-8",
    )

    scalars = _parse_xtbout_json(output)

    assert scalars["E_total_hartree"] == pytest.approx(-5.07054441)
    assert scalars["gap_eV"] == pytest.approx(14.39649474)
    assert scalars["dipole_D"] == pytest.approx(2.073, abs=0.001)


def test_text_fallback_uses_last_energy_and_gap_after_optimization():
    text = """
    TOTAL ENERGY       -5.010000 Hartree
    HOMO-LUMO GAP      16.200000 eV
    TOTAL ENERGY       -5.070000 Hartree
    HOMO-LUMO GAP      14.400000 eV
    """

    scalars = _parse_from_text(text)

    assert scalars["E_total_hartree"] == pytest.approx(-5.07)
    assert scalars["gap_eV"] == pytest.approx(14.4)
