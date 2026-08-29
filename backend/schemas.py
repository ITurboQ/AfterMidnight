"""
Pydantic schemas — the wire format.

Deliberately shaped to match the client's `SaveGame` and `GameState` types in
`src/types/game.ts` field for field, so the future HTTP repository implementation can post the
object it already holds without a mapping layer.

Validation here is not defensive politeness: this service would be accepting saves from a client
it cannot audit, and a relationship value of 10^9 or a diary list of a million ids is exactly the
kind of thing that arrives from a modified build.
"""

from __future__ import annotations

import datetime as dt
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

NpcId = Literal["ellis", "margo", "ruth"]
ChapterId = Literal["ch1", "ch2", "ch3", "ch4"]

# The same bounds the engine clamps to on the device.
RELATIONSHIP_MIN = -5
RELATIONSHIP_MAX = 10
DAY_MINUTES = 24 * 60

# Caps chosen well above anything the shipped content can produce, purely to bound a hostile
# request: 4 chapters award ~32 diary entries and set a few dozen flags.
MAX_FLAGS = 512
MAX_DIARY = 512
MAX_CHOICES = 2048


class Appearance(BaseModel):
    """The character creator's output. Stored verbatim; the server does not interpret it."""

    model_config = ConfigDict(extra="forbid")

    gender: Literal["woman", "man", "unspecified"] = "unspecified"
    skinTone: str = Field(max_length=16)
    hairStyle: str = Field(max_length=24)
    hairColor: str = Field(max_length=16)
    eyeColor: str = Field(max_length=16)
    outfit: str = Field(max_length=24)
    accessory: str = Field(max_length=24)


class PlayerCharacter(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=32)
    appearance: Appearance


class StoryPosition(BaseModel):
    model_config = ConfigDict(extra="forbid")

    chapter: ChapterId
    node: str = Field(min_length=1, max_length=64)


Relationships = dict[NpcId, Annotated[int, Field(ge=RELATIONSHIP_MIN, le=RELATIONSHIP_MAX)]]


class GameState(BaseModel):
    """Mirrors `GameState` in `src/types/game.ts`."""

    model_config = ConfigDict(extra="forbid")

    flags: dict[str, bool] = Field(default_factory=dict)
    trust: Relationships = Field(default_factory=dict)
    warmth: Relationships = Field(default_factory=dict)
    diary: list[str] = Field(default_factory=list)
    met: list[NpcId] = Field(default_factory=list)
    locations: list[str] = Field(default_factory=list)
    clock: int = Field(default=0, ge=0, lt=DAY_MINUTES)
    chaptersDone: list[ChapterId] = Field(default_factory=list)

    @field_validator("flags")
    @classmethod
    def _bound_flags(cls, value: dict[str, bool]) -> dict[str, bool]:
        if len(value) > MAX_FLAGS:
            raise ValueError(f"too many flags (max {MAX_FLAGS})")
        for key in value:
            if len(key) > 64:
                raise ValueError("flag names are limited to 64 characters")
        return value

    @field_validator("diary")
    @classmethod
    def _bound_diary(cls, value: list[str]) -> list[str]:
        if len(value) > MAX_DIARY:
            raise ValueError(f"too many diary entries (max {MAX_DIARY})")
        # Duplicates would corrupt the found-order index on the way back out.
        if len(set(value)) != len(value):
            raise ValueError("diary entries must be unique")
        return value

    @field_validator("met", "chaptersDone")
    @classmethod
    def _unique(cls, value: list[str]) -> list[str]:
        if len(set(value)) != len(value):
            raise ValueError("entries must be unique")
        return value


class LoggedChoice(BaseModel):
    model_config = ConfigDict(extra="forbid")

    chapter: ChapterId
    node: str = Field(min_length=1, max_length=64)
    option: str = Field(min_length=1, max_length=64)
    label: str = Field(min_length=1, max_length=512)
    takenAt: int = Field(ge=0)


class SaveGame(BaseModel):
    """The complete save, exactly as the client holds it."""

    model_config = ConfigDict(extra="forbid")

    character: PlayerCharacter
    state: GameState
    position: StoryPosition | None = None
    updatedAt: int = Field(ge=0)


class SavePush(BaseModel):
    """A client uploading its save."""

    model_config = ConfigDict(extra="forbid")

    save: SaveGame
    choices: list[LoggedChoice] = Field(default_factory=list)

    @field_validator("choices")
    @classmethod
    def _bound_choices(cls, value: list[LoggedChoice]) -> list[LoggedChoice]:
        if len(value) > MAX_CHOICES:
            raise ValueError(f"too many choices (max {MAX_CHOICES})")
        return value


class SavePull(BaseModel):
    """A save coming back down, with the server's own timestamp alongside it."""

    save: SaveGame
    choices: list[LoggedChoice]
    server_updated_at: dt.datetime


class PlayerCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    # Supplied by the client: an opaque locally generated id, never an email or a username.
    id: str = Field(min_length=8, max_length=64, pattern=r"^[A-Za-z0-9_-]+$")
    display_name: str = Field(default="Nameless", max_length=32)


class PlayerOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    display_name: str
    created_at: dt.datetime
    updated_at: dt.datetime


class Health(BaseModel):
    status: Literal["ok"]
    version: str
    players: int
