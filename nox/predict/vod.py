from __future__ import annotations

from typing import Dict, Optional


def kamlet_jacobs_vod_kms(
    rho_g_cc: float,
    N_mol_gas_per_g: float,
    M_g_mol: float,
    Q_cal_g: float,
) -> float:
    """Compute VoD (km/s) using a standard Kamlet–Jacobs form.

    phi = N * sqrt(M) * sqrt(Q)
    D (km/s) = 1.01 * sqrt(phi) * (1 + 1.30 * rho)
    where rho: density (g/cc), N: moles gaseous products per gram,
    M: average molar mass (g/mol), Q: heat of detonation (cal/g).

    The correlation was developed for CHNO explosives at loading densities
    above approximately 1 g/cm3. Inputs outside that domain are extrapolations.
    """
    from math import sqrt

    phi = N_mol_gas_per_g * sqrt(M_g_mol) * sqrt(Q_cal_g)
    return 1.01 * sqrt(phi) * (1.0 + 1.30 * rho_g_cc)


def keshavarz_vod_kms(
    rho_g_cc: float,
    ob: float,
    q_MJ_kg: Optional[float] = None,
) -> float:
    """Return an unvalidated illustrative baseline.

    This is not a published Keshavarz equation. It is retained only for explicit
    compatibility tests and must never be presented as a validated prediction.
    """
    a0, a1, a2 = 1.0, 1.2, 0.01  # placeholder coefficients
    base = a0 + a1 * rho_g_cc + a2 * ob
    if q_MJ_kg is not None:
        base += 0.05 * q_MJ_kg  # small sensitivity to energy content
    return max(base, 0.0)


def simple_ml_vod_kms(features: Dict[str, float]) -> float:
    """Return an unvalidated fixed-weight illustrative baseline.

    The weights were not fitted to a documented dataset. Callers must label the
    result as an unvalidated placeholder.
    """
    # Default weights; tune later
    weights = {
        "rho_g_cc": 1.1,
        "Q_MJ_kg": 0.06,
        "OB": 0.012,
        "N": 0.4,
        "M": -0.002,
    }
    bias = 0.5
    s = bias
    for k, w in weights.items():
        s += w * float(features.get(k, 0.0))
    return max(s, 0.0)
