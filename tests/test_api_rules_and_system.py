"""Rules lab equals CLAUDE.md section 4 at the default thresholds; system and artifact endpoints."""

from __future__ import annotations

import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from walletguard.app import create_app
from walletguard.config import Settings, default_data_dir
from walletguard.services.artifacts import Artifacts

SECTION_4 = {  # held, fraud caught, genuine held
    "model_only": (4_038, 2_081, 1_957),
    "approved": (10_984, 2_098, 8_886),
    "refined": (4_051, 2_084, 1_967),
}


def test_rules_lab_defaults_equal_section_4(client: TestClient, artifacts: Artifacts) -> None:
    lab = client.get("/api/rules/lab").json()
    assert (lab["risk_threshold"], lab["registry_min_risk"]) == (0.8, 0.5)
    assert (lab["test_rows"], lab["test_fraud"]) == (818_501, 4_557)
    for key, (held, caught, genuine) in SECTION_4.items():
        s = lab["setups"][key]
        assert (s["transfers_held"], s["fraud_caught"], s["genuine_held"]) == (held, caught, genuine), key
    assert round(lab["setups"]["model_only"]["share_of_holds_fraud"], 4) == 0.5154  # RF precision
    assert round(lab["setups"]["model_only"]["fraud_caught_pct"], 4) == 0.4567  # RF recall
    # Every field, every set-up, equals the notebook simulation's own summary.
    for key, expected in artifacts.simulation["setups"].items():
        for field, value in expected.items():
            got = lab["setups"][key][field]
            assert (round(got, 4) == round(value, 4)) if isinstance(value, float) else got == value, (key, field)


def test_rules_lab_responds_to_thresholds_and_caches(client: TestClient, settings: Settings) -> None:
    looser = client.get("/api/rules/lab", params={"risk_threshold": 0.5, "registry_min_risk": 0.3}).json()
    default = client.get("/api/rules/lab").json()
    assert looser["setups"]["model_only"]["transfers_held"] > default["setups"]["model_only"]["transfers_held"]
    assert looser["setups"]["registry_only"] == default["setups"]["registry_only"]
    assert looser["setups"]["refined"]["label"] == "Refined rule: risk > 0.5 OR (registry AND risk > 0.3)"
    lab = client.app.state.services.rules_lab  # type: ignore[attr-defined]
    hits = lab._cached.cache_info().hits
    client.get("/api/rules/lab")
    assert lab._cached.cache_info().hits == hits + 1


def test_health(client: TestClient, artifacts: Artifacts) -> None:
    health = client.get("/api/health").json()
    assert health["status"] == "ok"
    assert health["model_loaded"] is True and health["chain_valid"] is True
    assert health["chain_blocks"] == 429 and health["flagged_accounts"] == 8_154
    assert health["versions"] == artifacts.versions and health["versions"]["scikit_learn"] == "1.9.1"
    assert health["model_seeds"] == {"random_forest": 42, "logistic_regression": 42}


def test_overview_reads_the_artifacts(client: TestClient, artifacts: Artifacts) -> None:
    overview = client.get("/api/overview").json()
    rf = overview["models"]["random_forest"]
    assert (round(rf["precision"], 4), round(rf["recall"], 4), round(rf["f1"], 4)) == (0.5154, 0.4567, 0.4842)
    assert (round(rf["roc_auc"], 4), round(rf["pr_auc"], 4), rf["genuine_held"]) == (0.8920, 0.4529, 1_957)
    lr = overview["models"]["logistic_regression"]
    assert (round(lr["precision"], 4), round(lr["f1"], 4), lr["genuine_held"]) == (0.0930, 0.1536, 19_649)
    assert overview["dataset"]["test"]["rows"] == 818_501
    assert overview["contract"]["setups"]["approved"]["transfers_held"] == 10_984
    assert overview["registry_after_simulation"]["final_blocks"] == 429
    assert overview["live_chain"]["blocks"] == 429


@pytest.mark.parametrize(("path", "attr"), [
    ("/api/metrics", "metrics"), ("/api/curves", "curves"), ("/api/feature-tiers", "feature_tiers")])
def test_artifact_passthrough(client: TestClient, artifacts: Artifacts, path: str, attr: str) -> None:
    assert client.get(path).json() == json.loads(json.dumps(getattr(artifacts, attr)))


def test_replay(client: TestClient, artifacts: Artifacts) -> None:
    replay = client.get("/api/replay").json()
    assert replay["hours"] == len(replay["hourly"]) == len(artifacts.simulation["hourly"])
    assert replay["hourly"][-1]["blocks"] == 429 and replay["hourly"][-1]["flagged_accounts"] == 8_154
    # The replay page sums the hourly counts; they must give the article's totals (CLAUDE.md section 4).
    for rule, expected in {"approved": (10_984, 2_098, 8_886), "refined": (4_051, 2_084, 1_967)}.items():
        sums = tuple(sum(hour[rule][key] for hour in replay["hourly"]) for key in ("holds", "fraud_caught", "genuine_held"))
        setup = replay["setups"][rule]
        assert sums == expected == (setup["transfers_held"], setup["fraud_caught"], setup["genuine_held"])
    steps = [hour["step"] for hour in replay["hourly"]]
    assert replay["hours"] == 420 and steps == list(range(324, 744))


def test_openapi_docs(client: TestClient) -> None:
    assert client.get("/api/docs").status_code == 200
    paths = client.get("/api/openapi.json").json()["paths"]
    assert {"/api/score", "/api/chain/tamper-demo", "/api/rules/lab"} <= set(paths)


def test_cors_only_for_vite_dev_server(client: TestClient) -> None:
    def preflight(origin: str) -> str | None:
        return client.options("/api/score", headers={
            "Origin": origin, "Access-Control-Request-Method": "POST"}).headers.get("access-control-allow-origin")

    assert preflight("http://localhost:5173") == "http://localhost:5173"
    assert preflight("http://evil.example") is None


def test_frontend_served_with_spa_fallback(tmp_path: Path, settings: Settings, artifacts: Artifacts) -> None:
    dist = tmp_path / "dist"
    (dist / "assets").mkdir(parents=True)
    (dist / "index.html").write_text("<!doctype html><title>WalletGuard</title>", encoding="utf-8")
    (dist / "assets" / "app.js").write_text("console.log('wg')", encoding="utf-8")
    (tmp_path / "secret.txt").write_text("outside dist", encoding="utf-8")
    spa_settings = Settings(settings.artifacts_dir, settings.data_dir, dist)
    with TestClient(create_app(spa_settings, artifacts)) as client:
        assert "WalletGuard" in client.get("/").text
        assert client.get("/assets/app.js").text == "console.log('wg')"
        assert "WalletGuard" in client.get("/registry/blocks/12").text  # client-side route
        assert client.get("/api/health").json()["status"] == "ok"  # API wins
        missing = client.get("/api/no-such-endpoint")
        assert missing.status_code == 404 and missing.json() == {"detail": "Not Found"}
        assert "outside dist" not in client.get("/..%2Fsecret.txt").text


def test_data_dir_override(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    monkeypatch.setenv("WALLETGUARD_DATA_DIR", str(tmp_path / "custom"))
    assert Settings.from_env().chain_path == tmp_path / "custom" / "chain.json"
    monkeypatch.setenv("APPDATA", str(tmp_path / "roaming"))
    monkeypatch.delenv("WALLETGUARD_DATA_DIR")
    import sys
    if sys.platform == "win32":
        assert default_data_dir() == tmp_path / "roaming" / "WalletGuardPK"
    assert Settings.from_env().data_dir == default_data_dir()


def test_warm_up_caches_research_lab_and_leaves_chain_alone(settings: Settings, artifacts: Artifacts) -> None:
    app = create_app(settings, artifacts)
    services = app.state.services
    chain_before = settings.chain_path.read_bytes()
    services.warm_up()
    assert settings.chain_path.read_bytes() == chain_before
    # The Lab's first request at the research thresholds is now a cache hit.
    assert services.rules_lab._cached.cache_info().currsize == 1
    with TestClient(app) as client:
        client.get("/api/rules/lab")
    assert services.rules_lab._cached.cache_info().hits == 1
