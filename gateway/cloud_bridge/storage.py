"""SQLite durable storage for processed commands (24h dedupe) and bounded offline event queue."""

from __future__ import annotations

import json
import sqlite3
import threading
from dataclasses import dataclass
from typing import Any

PRIORITY_TELEMETRY = 0
PRIORITY_SYSTEM = 1
PRIORITY_COMMAND = 2
PRIORITY_SECURITY = 3


@dataclass(frozen=True)
class QueuedEvent:
    row_id: int
    dedupe_key: str
    method: str
    path: str
    payload: dict[str, Any]
    priority: int
    created_at_ms: int


class BridgeStorage:
    """Thread-safe SQLite store for command deduplication and bounded event buffering (ADR-017)."""

    def __init__(self, db_path: str, max_event_queue: int = 10000) -> None:
        self._db_path = db_path
        self._max_event_queue = max_event_queue
        self._lock = threading.Lock()
        self._conn = sqlite3.connect(db_path, check_same_thread=False)
        self._conn.execute("PRAGMA journal_mode=WAL;")
        self._init_schema()

    def _init_schema(self) -> None:
        with self._lock:
            self._conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS processed_commands (
                    command_id TEXT PRIMARY KEY,
                    status TEXT NOT NULL,
                    device_id TEXT NOT NULL,
                    desired_version INTEGER NOT NULL,
                    updated_at_ms INTEGER NOT NULL
                );

                CREATE TABLE IF NOT EXISTS event_queue (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    dedupe_key TEXT UNIQUE NOT NULL,
                    method TEXT NOT NULL,
                    path TEXT NOT NULL,
                    payload_json TEXT NOT NULL,
                    priority INTEGER NOT NULL,
                    created_at_ms INTEGER NOT NULL
                );

                CREATE INDEX IF NOT EXISTS idx_event_queue_priority_created
                ON event_queue(priority ASC, created_at_ms ASC, id ASC);
                """
            )
            self._conn.commit()

    def close(self) -> None:
        with self._lock:
            self._conn.close()

    # -- Processed command dedupe store (MQTT_PROTOCOL.md §8: 24h) -----------

    def has_processed_command(self, command_id: str) -> bool:
        with self._lock:
            row = self._conn.execute(
                "SELECT 1 FROM processed_commands WHERE command_id = ?", (command_id,)
            ).fetchone()
            return row is not None

    def get_processed_command_status(self, command_id: str) -> str | None:
        with self._lock:
            row = self._conn.execute(
                "SELECT status FROM processed_commands WHERE command_id = ?", (command_id,)
            ).fetchone()
            return str(row[0]) if row else None

    def record_processed_command(
        self,
        command_id: str,
        status: str,
        device_id: str,
        desired_version: int,
        updated_at_ms: int,
    ) -> None:
        with self._lock:
            self._conn.execute(
                """
                INSERT INTO processed_commands(command_id, status, device_id, desired_version, updated_at_ms)
                VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(command_id) DO UPDATE SET
                    status = excluded.status,
                    updated_at_ms = excluded.updated_at_ms
                """,
                (command_id, status, device_id, desired_version, updated_at_ms),
            )
            self._conn.commit()

    def prune_processed_commands(self, cutoff_ms: int) -> int:
        with self._lock:
            cur = self._conn.execute(
                "DELETE FROM processed_commands WHERE updated_at_ms < ?", (cutoff_ms,)
            )
            self._conn.commit()
            return cur.rowcount

    # -- Bounded durable event queue (MQTT_PROTOCOL.md §9: 10,000 cap) -------

    def enqueue_event(
        self,
        dedupe_key: str,
        method: str,
        path: str,
        payload: dict[str, Any],
        priority: int,
        created_at_ms: int,
    ) -> bool:
        """Enqueue an idempotent RTDB write; drops oldest lowest-priority (telemetry) first if full."""
        payload_json = json.dumps(payload, separators=(",", ":"))
        with self._lock:
            existing = self._conn.execute(
                "SELECT 1 FROM event_queue WHERE dedupe_key = ?", (dedupe_key,)
            ).fetchone()
            if existing is not None:
                return False

            count = int(self._conn.execute("SELECT COUNT(*) FROM event_queue").fetchone()[0])
            if count >= self._max_event_queue:
                # Drop oldest lowest-priority entry first (telemetry before security/command)
                victim = self._conn.execute(
                    """
                    SELECT id, priority FROM event_queue
                    ORDER BY priority ASC, created_at_ms ASC, id ASC
                    LIMIT 1
                    """
                ).fetchone()
                if victim is None:
                    return False
                victim_id, victim_priority = int(victim[0]), int(victim[1])
                if victim_priority > priority:
                    # Never drop higher-priority (e.g. security) event to make room for telemetry
                    return False
                self._conn.execute("DELETE FROM event_queue WHERE id = ?", (victim_id,))

            self._conn.execute(
                """
                INSERT INTO event_queue(dedupe_key, method, path, payload_json, priority, created_at_ms)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (dedupe_key, method, path, payload_json, priority, created_at_ms),
            )
            self._conn.commit()
            return True

    def peek_events(self, limit: int = 100) -> list[QueuedEvent]:
        with self._lock:
            rows = self._conn.execute(
                """
                SELECT id, dedupe_key, method, path, payload_json, priority, created_at_ms
                FROM event_queue
                ORDER BY id ASC
                LIMIT ?
                """,
                (limit,),
            ).fetchall()
        return [
            QueuedEvent(
                row_id=int(r[0]),
                dedupe_key=str(r[1]),
                method=str(r[2]),
                path=str(r[3]),
                payload=json.loads(str(r[4])),
                priority=int(r[5]),
                created_at_ms=int(r[6]),
            )
            for r in rows
        ]

    def delete_event(self, row_id: int) -> None:
        with self._lock:
            self._conn.execute("DELETE FROM event_queue WHERE id = ?", (row_id,))
            self._conn.commit()

    def queue_depth(self) -> int:
        with self._lock:
            return int(self._conn.execute("SELECT COUNT(*) FROM event_queue").fetchone()[0])
