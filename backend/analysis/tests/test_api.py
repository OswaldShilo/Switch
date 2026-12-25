import pytest
from fastapi.testclient import TestClient

from app.config import settings
from app.main import app

client = TestClient(app)
KEY = {"X-Internal-Key": "test-key"}


@pytest.fixture(autouse=True)
def internal_key(monkeypatch):
    monkeypatch.setattr(settings, "INTERNAL_SERVICE_KEY", "test-key")


def test_health_endpoint():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "service": "switch-analysis"}


def test_everything_else_needs_the_key(test_account):
    assert client.post("/run/all").status_code == 401
    assert client.get(f"/results/forecast/{test_account.id}", headers={"X-Internal-Key": "wrong"}).status_code == 401


def test_run_all_for_one_account(test_account):
    response = client.post(f"/run/all?account_id={test_account.id}", headers=KEY)
    assert response.status_code == 200
    assert response.json()["anomalies"] == {"count": 0}
    for name in ("anomalies", "forecast", "categorize", "subscriptions"):
        assert client.get(f"/results/{name}/{test_account.id}", headers=KEY).json() == []


def test_run_invalid_pipeline_endpoint():
    assert client.post("/run/unknown_pipeline", headers=KEY).status_code == 400
