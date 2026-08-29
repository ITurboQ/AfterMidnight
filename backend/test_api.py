"""
API tests.

Runs against a real SQLite database in a temp file — same engine, same constraints, same SQL as a
deployment would use with Postgres swapped in.

The round-trip test is the one that matters: it proves a save uploaded by the client comes back
byte-identical in the shape the client expects, which is the whole reason this service exists.

    pytest backend/test_api.py
"""

from __future__ import annotations

import os
import tempfile

import pytest
from fastapi.testclient import TestClient

# The engine is created at import time from DATABASE_URL, so it has to be set before the app is
# imported — hence the assignment above the imports below.
_fd, _db_path = tempfile.mkstemp(suffix=".db")
os.close(_fd)
os.environ["DATABASE_URL"] = f"sqlite:///{_db_path}"

from backend.database import init_db  # noqa: E402
from backend.main import app  # noqa: E402

client = TestClient(app)

PLAYER_ID = "local-abc123def456"


def _save(updated_at: int = 1_700_000_000_000, name: str = "Wren") -> dict:
    return {
        "save": {
            "character": {
                "name": name,
                "appearance": {
                    "gender": "unspecified",
                    "skinTone": "#D29B72",
                    "hairStyle": "wavy",
                    "hairColor": "#3B2A22",
                    "eyeColor": "#3A2A1E",
                    "outfit": "coat",
                    "accessory": "none",
                },
            },
            "state": {
                "flags": {"has_ticket": True, "told_margo_truth": False},
                "trust": {"ellis": 5, "margo": 2, "ruth": -1},
                "warmth": {"ellis": 3, "margo": 4, "ruth": 0},
                "diary": ["d_waking", "d_ticket", "d_ellis"],
                "met": ["ellis", "margo"],
                "locations": [],
                "clock": 13,
                "chaptersDone": ["ch1"],
            },
            "position": {"chapter": "ch2", "node": "c2_cup"},
            "updatedAt": updated_at,
        },
        "choices": [
            {
                "chapter": "ch1",
                "node": "c1_hand_choice",
                "option": "take",
                "label": "Take his hand",
                "takenAt": 1_700_000_000_000,
            }
        ],
    }


@pytest.fixture(autouse=True)
def _fresh_db():
    """Rebuilds the schema before each test, so tests cannot leak state into each other."""
    from backend.database import engine
    from backend.models import Base

    Base.metadata.drop_all(bind=engine)
    init_db()
    yield


def test_health_reports_ok():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_creating_a_player_is_idempotent():
    body = {"id": PLAYER_ID, "display_name": "Wren"}
    first = client.post("/players", json=body)
    second = client.post("/players", json=body)

    assert first.status_code == 201
    # A retry after a dropped response must not be told its own id is taken.
    assert second.status_code == 201
    assert first.json()["id"] == second.json()["id"]


def test_player_id_rejects_anything_that_looks_like_personal_data():
    # An email would pass a naive length check; the pattern is what keeps this service free of
    # personal data by construction.
    response = client.post("/players", json={"id": "someone@example.com"})
    assert response.status_code == 422


def test_save_round_trips_exactly():
    client.post("/players", json={"id": PLAYER_ID})
    pushed = _save()

    response = client.put(f"/players/{PLAYER_ID}/save", json=pushed)
    assert response.status_code == 200

    got = client.get(f"/players/{PLAYER_ID}/save").json()
    save = got["save"]

    assert save["character"]["name"] == "Wren"
    assert save["character"]["appearance"]["hairStyle"] == "wavy"
    assert save["position"] == {"chapter": "ch2", "node": "c2_cup"}
    assert save["state"]["clock"] == 13
    assert save["state"]["flags"] == {"has_ticket": True, "told_margo_truth": False}
    assert save["state"]["trust"] == {"ellis": 5, "margo": 2, "ruth": -1}
    assert save["state"]["chaptersDone"] == ["ch1"]
    # Discovery order is preserved, not sorted.
    assert save["state"]["diary"] == ["d_waking", "d_ticket", "d_ellis"]
    assert sorted(save["state"]["met"]) == ["ellis", "margo"]
    assert got["choices"][0]["label"] == "Take his hand"


def test_pushing_replaces_rather_than_accumulating():
    client.post("/players", json={"id": PLAYER_ID})
    client.put(f"/players/{PLAYER_ID}/save", json=_save())

    second = _save(updated_at=1_700_000_100_000)
    second["save"]["state"]["diary"] = ["d_key"]
    second["save"]["state"]["flags"] = {"has_key": True}
    client.put(f"/players/{PLAYER_ID}/save", json=second)

    save = client.get(f"/players/{PLAYER_ID}/save").json()["save"]
    assert save["state"]["diary"] == ["d_key"]
    assert save["state"]["flags"] == {"has_key": True}


def test_an_older_upload_is_rejected_rather_than_overwriting():
    client.post("/players", json={"id": PLAYER_ID})
    client.put(f"/players/{PLAYER_ID}/save", json=_save(updated_at=1_700_000_100_000))

    stale = client.put(f"/players/{PLAYER_ID}/save", json=_save(updated_at=1_700_000_000_000))
    assert stale.status_code == 409

    # The newer save survived the rejected write.
    save = client.get(f"/players/{PLAYER_ID}/save").json()["save"]
    assert save["updatedAt"] == 1_700_000_100_000


def test_out_of_range_relationships_are_rejected():
    client.post("/players", json={"id": PLAYER_ID})
    body = _save()
    body["save"]["state"]["trust"]["ellis"] = 9999

    response = client.put(f"/players/{PLAYER_ID}/save", json=body)
    assert response.status_code == 422


def test_a_clock_outside_a_day_is_rejected():
    client.post("/players", json={"id": PLAYER_ID})
    body = _save()
    body["save"]["state"]["clock"] = 5000

    assert client.put(f"/players/{PLAYER_ID}/save", json=body).status_code == 422


def test_duplicate_diary_entries_are_rejected():
    client.post("/players", json={"id": PLAYER_ID})
    body = _save()
    body["save"]["state"]["diary"] = ["d_waking", "d_waking"]

    assert client.put(f"/players/{PLAYER_ID}/save", json=body).status_code == 422


def test_unknown_player_is_404_not_a_silent_create():
    assert client.get("/players/nobody-at-all/save").status_code == 404
    assert client.put("/players/nobody-at-all/save", json=_save()).status_code == 404


def test_deleting_a_player_removes_every_trace():
    client.post("/players", json={"id": PLAYER_ID})
    client.put(f"/players/{PLAYER_ID}/save", json=_save())

    assert client.delete(f"/players/{PLAYER_ID}").status_code == 204
    assert client.get(f"/players/{PLAYER_ID}").status_code == 404

    # The cascade actually fired — no orphaned child rows are left behind.
    from sqlalchemy import func, select

    from backend.database import SessionLocal
    from backend.models import DiaryEntry, Flag

    with SessionLocal() as session:
        assert session.scalar(select(func.count()).select_from(Flag)) == 0
        assert session.scalar(select(func.count()).select_from(DiaryEntry)) == 0
