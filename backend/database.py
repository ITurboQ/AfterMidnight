"""
Database engine and session wiring.

Defaults to a local SQLite file so the service runs with no infrastructure at all — clone,
install, `uvicorn backend.main:app`, and the API works. `DATABASE_URL` swaps in Postgres for a
real deployment without touching any other module.
"""

from __future__ import annotations

import os
from collections.abc import Iterator

from sqlalchemy import create_engine, event
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session, sessionmaker

from .models import Base

DATABASE_URL = os.environ.get("DATABASE_URL", "sqlite:///./aftermidnight.db")

# `check_same_thread` is a SQLite-only concern: FastAPI serves requests from a thread pool, and
# the default would reject a connection reused across threads.
_connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}

engine: Engine = create_engine(DATABASE_URL, connect_args=_connect_args, future=True)

SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, future=True)


@event.listens_for(Engine, "connect")
def _enable_sqlite_foreign_keys(dbapi_connection, connection_record) -> None:  # noqa: ANN001
    """
    Turn on foreign keys for SQLite.

    SQLite ships with foreign-key enforcement *off*, per connection. Without this the
    `ondelete="CASCADE"` rules on every child table are silently inert, and deleting a player
    would leave their flags and diary rows behind forever.
    """
    if not DATABASE_URL.startswith("sqlite"):
        return
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.close()


def init_db() -> None:
    """
    Creates any missing tables.

    Fine for local development and for the first deploy. Anything that changes an existing column
    goes through Alembic — see `backend/alembic/`.
    """
    Base.metadata.create_all(bind=engine)


def get_session() -> Iterator[Session]:
    """FastAPI dependency yielding a session that always closes."""
    session = SessionLocal()
    try:
        yield session
    finally:
        session.close()
