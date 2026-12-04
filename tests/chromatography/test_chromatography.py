from fastapi.testclient import TestClient

from api.main import app
from nox.chromatography.features import molecule_features
from nox.chromatography.optimizer import optimize_eluent


COMPOUNDS = [
    {"name": "Benzophenone", "smiles": "O=C(c1ccccc1)c1ccccc1", "role": "product"},
    {"name": "Benzhydrol", "smiles": "OC(c1ccccc1)c1ccccc1", "role": "reactant"},
]


def test_molecule_features_are_deterministic():
    first = molecule_features("O=Cc1ccccc1")
    second = molecule_features("c1ccccc1C=O")
    assert first.canonical_smiles == second.canonical_smiles
    assert first.vector.shape == second.vector.shape
    assert first.vector.shape[0] == 182


def test_optimizer_returns_ranked_predictions():
    result = optimize_eluent(COMPOUNDS, target_index=0)
    assert result["stationary_phase"] == "normal-phase silica"
    assert len(result["recommendations"]) == 5
    assert result["recommendations"][0]["rank"] == 1
    assert 0 < result["recommendations"][0]["target_rf"] < 1
    assert len(result["recommendations"][0]["predictions"]) == 2


def test_chromatography_api():
    client = TestClient(app)
    response = client.post(
        "/predict/chromatography/v1",
        json={"compounds": COMPOUNDS, "target_index": 0},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["target_compound"] == "Benzophenone"
    assert body["recommendations"][0]["score"] >= body["recommendations"][1]["score"]


def test_api_rejects_invalid_smiles():
    client = TestClient(app)
    response = client.post(
        "/predict/chromatography/v1",
        json={
            "compounds": [COMPOUNDS[0], {"name": "Invalid", "smiles": "not-a-smiles"}],
            "target_index": 0,
        },
    )
    assert response.status_code == 422
