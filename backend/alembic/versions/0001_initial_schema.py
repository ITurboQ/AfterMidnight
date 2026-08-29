"""Initial schema.

Mirrors the on-device SQLite schema in `src/data/schema.ts`, keyed by player.

Revision ID: 0001
Revises:
Create Date: 2026-08-29
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "players",
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("display_name", sa.String(32), nullable=False, server_default="Nameless"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "save_slots",
        sa.Column("id", sa.Integer, primary_key=True, autoincrement=True),
        sa.Column(
            "player_id",
            sa.String(64),
            sa.ForeignKey("players.id", ondelete="CASCADE"),
            nullable=False,
            unique=True,
        ),
        sa.Column("name", sa.String(32), nullable=False),
        sa.Column("appearance", sa.Text, nullable=False),
        sa.Column("chapter", sa.String(8)),
        sa.Column("node", sa.String(64)),
        sa.Column("clock", sa.Integer, nullable=False, server_default="0"),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("clock >= 0 AND clock < 1440", name="ck_clock_range"),
    )

    op.create_table(
        "flags",
        sa.Column("id", sa.Integer, primary_key=True, autoincrement=True),
        sa.Column(
            "player_id",
            sa.String(64),
            sa.ForeignKey("players.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("flag", sa.String(64), nullable=False),
        sa.Column("value", sa.Boolean, nullable=False, server_default=sa.false()),
        sa.UniqueConstraint("player_id", "flag", name="uq_player_flag"),
    )

    op.create_table(
        "relationships",
        sa.Column("id", sa.Integer, primary_key=True, autoincrement=True),
        sa.Column(
            "player_id",
            sa.String(64),
            sa.ForeignKey("players.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("npc", sa.String(16), nullable=False),
        sa.Column("trust", sa.Integer, nullable=False, server_default="0"),
        sa.Column("warmth", sa.Integer, nullable=False, server_default="0"),
        sa.Column("met", sa.Boolean, nullable=False, server_default=sa.false()),
        sa.UniqueConstraint("player_id", "npc", name="uq_player_npc"),
        sa.CheckConstraint("trust >= -5 AND trust <= 10", name="ck_trust_range"),
        sa.CheckConstraint("warmth >= -5 AND warmth <= 10", name="ck_warmth_range"),
    )

    op.create_table(
        "diary_entries",
        sa.Column("id", sa.Integer, primary_key=True, autoincrement=True),
        sa.Column(
            "player_id",
            sa.String(64),
            sa.ForeignKey("players.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("entry_id", sa.String(64), nullable=False),
        sa.Column("found_order", sa.Integer, nullable=False, server_default="0"),
        sa.UniqueConstraint("player_id", "entry_id", name="uq_player_entry"),
    )
    op.create_index("ix_diary_player_order", "diary_entries", ["player_id", "found_order"])

    op.create_table(
        "chapter_progress",
        sa.Column("id", sa.Integer, primary_key=True, autoincrement=True),
        sa.Column(
            "player_id",
            sa.String(64),
            sa.ForeignKey("players.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("chapter", sa.String(8), nullable=False),
        sa.Column("completed", sa.Boolean, nullable=False, server_default=sa.false()),
        sa.Column("completed_at", sa.DateTime(timezone=True)),
        sa.UniqueConstraint("player_id", "chapter", name="uq_player_chapter"),
    )

    op.create_table(
        "choice_log",
        sa.Column("id", sa.Integer, primary_key=True, autoincrement=True),
        sa.Column(
            "player_id",
            sa.String(64),
            sa.ForeignKey("players.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("chapter", sa.String(8), nullable=False),
        sa.Column("node", sa.String(64), nullable=False),
        sa.Column("option", sa.String(64), nullable=False),
        sa.Column("label", sa.Text, nullable=False),
        sa.Column("taken_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_choice_player_chapter", "choice_log", ["player_id", "chapter"])


def downgrade() -> None:
    op.drop_index("ix_choice_player_chapter", table_name="choice_log")
    op.drop_table("choice_log")
    op.drop_table("chapter_progress")
    op.drop_index("ix_diary_player_order", table_name="diary_entries")
    op.drop_table("diary_entries")
    op.drop_table("relationships")
    op.drop_table("flags")
    op.drop_table("save_slots")
    op.drop_table("players")
