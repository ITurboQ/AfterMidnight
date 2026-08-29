"""
SQLAlchemy models for the optional sync layer.

These mirror the SQLite schema the app runs on locally (`src/data/schema.ts`) one table at a
time, so a save can move between the device and this service without a translation step.

Nothing in the shipped mobile app talks to this service. It exists so that cloud save can be
added later without redesigning the client's data layer — the app already speaks to a repository
interface, and an HTTP implementation of that interface would post exactly these shapes.

The one structural difference from the device schema: every table is keyed by `player_id`,
because a server holds many players' saves where a phone holds exactly one.
"""

from __future__ import annotations

import datetime as dt

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


class Base(DeclarativeBase):
    """Declarative base for every model in the service."""


def _utcnow() -> dt.datetime:
    """Timezone-aware UTC now.

    `datetime.utcnow()` returns a naive datetime, which compares incorrectly against the
    timezone-aware values the API serialises. Being explicit here avoids a class of bug that only
    shows up when a client is in a different timezone from the server.
    """
    return dt.datetime.now(dt.timezone.utc)


class Player(Base):
    """
    One save owner.

    A player is created by the client presenting a locally generated opaque id — there is no
    account, no email and no password, matching the app's no-registration promise. The id is a
    bearer token for that save and nothing else; it grants no identity and carries no personal
    data.
    """

    __tablename__ = "players"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    display_name: Mapped[str] = mapped_column(String(32), nullable=False, default="Nameless")
    created_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)
    updated_at: Mapped[dt.datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, onupdate=_utcnow
    )

    save: Mapped["SaveSlot | None"] = relationship(
        back_populates="player", uselist=False, cascade="all, delete-orphan"
    )
    flags: Mapped[list["Flag"]] = relationship(
        back_populates="player", cascade="all, delete-orphan"
    )
    relationships_: Mapped[list["Relationship"]] = relationship(
        back_populates="player", cascade="all, delete-orphan"
    )
    diary: Mapped[list["DiaryEntry"]] = relationship(
        back_populates="player", cascade="all, delete-orphan"
    )
    chapters: Mapped[list["ChapterProgress"]] = relationship(
        back_populates="player", cascade="all, delete-orphan"
    )
    choices: Mapped[list["ChoiceLog"]] = relationship(
        back_populates="player", cascade="all, delete-orphan"
    )


class SaveSlot(Base):
    """The player's single save: character, position and clock."""

    __tablename__ = "save_slots"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    player_id: Mapped[str] = mapped_column(
        ForeignKey("players.id", ondelete="CASCADE"), nullable=False, unique=True
    )

    name: Mapped[str] = mapped_column(String(32), nullable=False)
    # The appearance blob, stored verbatim as the client's JSON. The server has no reason to
    # understand hairstyles, and parsing it here would mean redeploying to add a hair colour.
    appearance: Mapped[str] = mapped_column(Text, nullable=False)

    chapter: Mapped[str | None] = mapped_column(String(8))
    node: Mapped[str | None] = mapped_column(String(64))
    clock: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    updated_at: Mapped[dt.datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, onupdate=_utcnow
    )

    player: Mapped[Player] = relationship(back_populates="save")

    __table_args__ = (
        # Minutes in a day. A clock outside this range means a client bug, and storing it would
        # hand the bad value back on the next sync.
        CheckConstraint("clock >= 0 AND clock < 1440", name="ck_clock_range"),
    )


class Flag(Base):
    """A single story flag."""

    __tablename__ = "flags"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    player_id: Mapped[str] = mapped_column(
        ForeignKey("players.id", ondelete="CASCADE"), nullable=False
    )
    flag: Mapped[str] = mapped_column(String(64), nullable=False)
    value: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    player: Mapped[Player] = relationship(back_populates="flags")

    __table_args__ = (UniqueConstraint("player_id", "flag", name="uq_player_flag"),)


class Relationship(Base):
    """Trust and warmth for one NPC."""

    __tablename__ = "relationships"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    player_id: Mapped[str] = mapped_column(
        ForeignKey("players.id", ondelete="CASCADE"), nullable=False
    )
    npc: Mapped[str] = mapped_column(String(16), nullable=False)
    trust: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    warmth: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    met: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    player: Mapped[Player] = relationship(back_populates="relationships_")

    __table_args__ = (
        UniqueConstraint("player_id", "npc", name="uq_player_npc"),
        # The same bounds the engine clamps to in `domain/state.ts`. Enforced here as well, so a
        # client that stops clamping cannot poison a save that other devices will read back.
        CheckConstraint("trust >= -5 AND trust <= 10", name="ck_trust_range"),
        CheckConstraint("warmth >= -5 AND warmth <= 10", name="ck_warmth_range"),
    )


class DiaryEntry(Base):
    """One collected diary entry, with the order it was found in."""

    __tablename__ = "diary_entries"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    player_id: Mapped[str] = mapped_column(
        ForeignKey("players.id", ondelete="CASCADE"), nullable=False
    )
    entry_id: Mapped[str] = mapped_column(String(64), nullable=False)
    found_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    player: Mapped[Player] = relationship(back_populates="diary")

    __table_args__ = (
        UniqueConstraint("player_id", "entry_id", name="uq_player_entry"),
        Index("ix_diary_player_order", "player_id", "found_order"),
    )


class ChapterProgress(Base):
    """Completion state for one chapter."""

    __tablename__ = "chapter_progress"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    player_id: Mapped[str] = mapped_column(
        ForeignKey("players.id", ondelete="CASCADE"), nullable=False
    )
    chapter: Mapped[str] = mapped_column(String(8), nullable=False)
    completed: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    completed_at: Mapped[dt.datetime | None] = mapped_column(DateTime(timezone=True))

    player: Mapped[Player] = relationship(back_populates="chapters")

    __table_args__ = (UniqueConstraint("player_id", "chapter", name="uq_player_chapter"),)


class ChoiceLog(Base):
    """An append-only record of decisions taken."""

    __tablename__ = "choice_log"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    player_id: Mapped[str] = mapped_column(
        ForeignKey("players.id", ondelete="CASCADE"), nullable=False
    )
    chapter: Mapped[str] = mapped_column(String(8), nullable=False)
    node: Mapped[str] = mapped_column(String(64), nullable=False)
    option: Mapped[str] = mapped_column(String(64), nullable=False)
    # The label as the player read it, so the log survives a content rewrite.
    label: Mapped[str] = mapped_column(Text, nullable=False)
    taken_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)

    player: Mapped[Player] = relationship(back_populates="choices")

    __table_args__ = (Index("ix_choice_player_chapter", "player_id", "chapter"),)
