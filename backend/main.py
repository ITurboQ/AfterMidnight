"""
After Midnight — optional save-sync API.

**The shipped mobile game never calls this service.** It runs entirely offline, stores everything
in on-device SQLite, and the release build has the INTERNET permission stripped from its manifest,
so it could not reach this API even if someone pointed it at one.

This exists because the brief asks for the storage layer to be swappable later. The app talks to
the repository interface in `src/data/repositories/index.ts`; the endpoints below are shaped so
that an HTTP implementation of that interface is a thin translation and nothing above it changes.

Design notes:

  * No accounts. A player id is an opaque string the client generates locally. There is no email,
    no password and no personal data anywhere in the schema — adding cloud save must not quietly
    turn a no-data game into one that collects data.
  * Last-write-wins on `updatedAt`. Two devices editing one save is a conflict this game has no
    good answer to, so the API is explicit about the rule rather than pretending to merge.

Run locally:

    pip install -r backend/requirements.txt
    uvicorn backend.main:app --reload
"""

from __future__ import annotations

import datetime as dt
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, HTTPException, Response, status
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from . import models, schemas
from .database import get_session, init_db

API_VERSION = "1.0.0"


def _epoch_ms(value: dt.datetime) -> int:
    """Epoch milliseconds from a stored timestamp.

    SQLite has no native timestamp type, so a ``DateTime(timezone=True)`` column comes back
    *naive* however it went in. Calling ``.timestamp()`` on a naive datetime makes Python apply
    the server's local timezone, which shifts every value by the UTC offset — enough to invert
    the last-write-wins comparison below and to hand clients a save timestamped hours away from
    when they wrote it. Anything naive is therefore read back as the UTC it was stored as.
    """
    if value.tzinfo is None:
        value = value.replace(tzinfo=dt.timezone.utc)
    return int(value.timestamp() * 1000)


@asynccontextmanager
async def _lifespan(_: FastAPI):
    """Creates any missing tables on startup."""
    init_db()
    yield


app = FastAPI(
    title="After Midnight — Save Sync",
    version=API_VERSION,
    summary="Optional cloud save for a game that does not need one.",
    description=__doc__,
    lifespan=_lifespan,
)


# ------------------------------------------------------------------ #
# Health
# ------------------------------------------------------------------ #


@app.get("/health", response_model=schemas.Health, tags=["meta"])
def health(session: Session = Depends(get_session)) -> schemas.Health:
    players = session.scalar(select(func.count()).select_from(models.Player)) or 0
    return schemas.Health(status="ok", version=API_VERSION, players=players)


# ------------------------------------------------------------------ #
# Players
# ------------------------------------------------------------------ #


@app.post(
    "/players",
    response_model=schemas.PlayerOut,
    status_code=status.HTTP_201_CREATED,
    tags=["players"],
)
def create_player(
    body: schemas.PlayerCreate, session: Session = Depends(get_session)
) -> models.Player:
    """
    Registers an opaque player id.

    Idempotent: re-posting an id that already exists returns the existing player rather than a
    conflict, because a client retrying after a dropped response must not be told its own id is
    taken.
    """
    existing = session.get(models.Player, body.id)
    if existing is not None:
        return existing

    player = models.Player(id=body.id, display_name=body.display_name)
    session.add(player)
    session.commit()
    session.refresh(player)
    return player


@app.get("/players/{player_id}", response_model=schemas.PlayerOut, tags=["players"])
def get_player(player_id: str, session: Session = Depends(get_session)) -> models.Player:
    player = session.get(models.Player, player_id)
    if player is None:
        raise HTTPException(status_code=404, detail="No such player.")
    return player


@app.delete("/players/{player_id}", status_code=status.HTTP_204_NO_CONTENT, tags=["players"])
def delete_player(player_id: str, session: Session = Depends(get_session)) -> Response:
    """
    Erases a player and everything belonging to them.

    The mobile app's "Reset all progress" would call this. A delete that left rows behind would
    make the app's privacy claim untrue the moment sync was switched on.
    """
    player = session.get(models.Player, player_id)
    if player is None:
        raise HTTPException(status_code=404, detail="No such player.")
    session.delete(player)
    session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ------------------------------------------------------------------ #
# Save sync
# ------------------------------------------------------------------ #


def _require_player(session: Session, player_id: str) -> models.Player:
    player = session.get(models.Player, player_id)
    if player is None:
        raise HTTPException(status_code=404, detail="No such player.")
    return player


@app.put("/players/{player_id}/save", response_model=schemas.SavePull, tags=["save"])
def push_save(
    player_id: str, body: schemas.SavePush, session: Session = Depends(get_session)
) -> schemas.SavePull:
    """
    Uploads a save, replacing whatever the server held.

    Last-write-wins, decided by the client's `updatedAt`: an upload older than the stored save is
    rejected with 409 rather than silently discarded, so a second device that has been offline
    finds out it is behind instead of destroying the newer progress.
    """
    player = _require_player(session, player_id)
    incoming = body.save

    stored = player.save
    if stored is not None:
        if incoming.updatedAt < _epoch_ms(stored.updated_at):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=(
                    "The stored save is newer than the one being uploaded. "
                    "Pull first, or force with a later updatedAt."
                ),
            )

    # Child rows are replaced wholesale rather than diffed. The volumes are tiny and a diff would
    # risk leaving a flag set that the client has cleared — the same reasoning as the device.
    for table in (
        models.Flag,
        models.Relationship,
        models.DiaryEntry,
        models.ChapterProgress,
    ):
        session.execute(delete(table).where(table.player_id == player_id))

    if stored is None:
        stored = models.SaveSlot(player_id=player_id, name=incoming.character.name, appearance="{}")
        session.add(stored)

    stored.name = incoming.character.name
    stored.appearance = incoming.character.appearance.model_dump_json()
    stored.chapter = incoming.position.chapter if incoming.position else None
    stored.node = incoming.position.node if incoming.position else None
    stored.clock = incoming.state.clock
    stored.updated_at = dt.datetime.fromtimestamp(incoming.updatedAt / 1000, dt.timezone.utc)

    session.add_all(
        [
            models.Flag(player_id=player_id, flag=flag, value=value)
            for flag, value in incoming.state.flags.items()
        ]
    )

    for npc in ("ellis", "margo", "ruth"):
        session.add(
            models.Relationship(
                player_id=player_id,
                npc=npc,
                trust=incoming.state.trust.get(npc, 0),
                warmth=incoming.state.warmth.get(npc, 0),
                met=npc in incoming.state.met,
            )
        )

    session.add_all(
        [
            models.DiaryEntry(player_id=player_id, entry_id=entry, found_order=index)
            for index, entry in enumerate(incoming.state.diary)
        ]
    )

    session.add_all(
        [
            models.ChapterProgress(
                player_id=player_id,
                chapter=chapter,
                completed=True,
                completed_at=stored.updated_at,
            )
            for chapter in incoming.state.chaptersDone
        ]
    )

    if body.choices:
        # The choice log is append-only and is replaced only when the client sends a full run,
        # which it does after a "new story" wipes the previous one.
        session.execute(
            delete(models.ChoiceLog).where(models.ChoiceLog.player_id == player_id)
        )
        session.add_all(
            [
                models.ChoiceLog(
                    player_id=player_id,
                    chapter=choice.chapter,
                    node=choice.node,
                    option=choice.option,
                    label=choice.label,
                    taken_at=dt.datetime.fromtimestamp(choice.takenAt / 1000, dt.timezone.utc),
                )
                for choice in body.choices
            ]
        )

    session.commit()
    return pull_save(player_id, session)


@app.get("/players/{player_id}/save", response_model=schemas.SavePull, tags=["save"])
def pull_save(player_id: str, session: Session = Depends(get_session)) -> schemas.SavePull:
    """Downloads the stored save, rebuilt into the exact shape the client holds in memory."""
    player = _require_player(session, player_id)
    stored = player.save
    if stored is None:
        raise HTTPException(status_code=404, detail="This player has no save yet.")

    flags = {row.flag: row.value for row in player.flags}
    trust = {row.npc: row.trust for row in player.relationships_}
    warmth = {row.npc: row.warmth for row in player.relationships_}
    met = [row.npc for row in player.relationships_ if row.met]

    diary = [
        row.entry_id for row in sorted(player.diary, key=lambda r: r.found_order)
    ]
    chapters = [row.chapter for row in player.chapters if row.completed]

    state = schemas.GameState(
        flags=flags,
        trust=trust,
        warmth=warmth,
        diary=diary,
        met=met,
        # Locations are derived from the story rather than stored: the client recomputes them, so
        # there is nothing here worth a table of its own.
        locations=[],
        clock=stored.clock,
        chaptersDone=chapters,
    )

    save = schemas.SaveGame(
        character=schemas.PlayerCharacter(
            name=stored.name,
            appearance=schemas.Appearance.model_validate_json(stored.appearance),
        ),
        state=state,
        position=(
            schemas.StoryPosition(chapter=stored.chapter, node=stored.node)
            if stored.chapter and stored.node
            else None
        ),
        updatedAt=_epoch_ms(stored.updated_at),
    )

    choices = [
        schemas.LoggedChoice(
            chapter=row.chapter,
            node=row.node,
            option=row.option,
            label=row.label,
            takenAt=_epoch_ms(row.taken_at),
        )
        for row in sorted(player.choices, key=lambda r: r.taken_at, reverse=True)
    ]

    return schemas.SavePull(save=save, choices=choices, server_updated_at=stored.updated_at)
