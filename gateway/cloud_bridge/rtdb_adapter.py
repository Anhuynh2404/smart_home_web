"""Least-privilege Firebase RTDB Emulator REST adapter with outbound biometric filter & offline queue."""

from __future__ import annotations

import json
import time
import urllib.error
import urllib.parse
import urllib.request
from typing import Any, Callable, Protocol

from .auth import GatewayAuthClient
from .config import BridgeConfig
from .http_local import local_http
from .storage import BridgeStorage, PRIORITY_SYSTEM
from .validation import assert_no_biometric_keys


class RtdbError(RuntimeError):
    """Raised on RTDB Emulator request failure."""

    def __init__(self, status_code: int, message: str) -> None:
        super().__init__(message)
        self.status_code = status_code


class RtdbClientProtocol(Protocol):
    def get(self, relative_path: str) -> Any: ...
    def put(self, relative_path: str, payload: Any) -> None: ...
    def patch(self, relative_path: str, payload: dict[str, Any]) -> None: ...
    def delete(self, relative_path: str) -> None: ...
    def write_or_buffer(
        self,
        *,
        dedupe_key: str,
        method: str,
        relative_path: str,
        payload: dict[str, Any],
        priority: int,
    ) -> bool: ...
    def flush_queue(self) -> int: ...


class RtdbEmulatorAdapter:
    """
    Talks strictly to local RTDB Emulator REST API using the gateway's least-privilege ID token.
    Never uses Admin SDK or `?auth=owner` bypass.
    """

    def __init__(
        self,
        config: BridgeConfig,
        auth_client: GatewayAuthClient,
        storage: BridgeStorage,
        clock_ms: Callable[[], int] | None = None,
    ) -> None:
        self._config = config
        self._auth = auth_client
        self._storage = storage
        self._clock_ms = clock_ms or (lambda: int(time.time() * 1000))

    def _build_url(self, relative_path: str, id_token: str) -> str:
        clean = relative_path.strip("/")
        encoded_path = urllib.parse.quote(clean, safe="/")
        params = urllib.parse.urlencode(
            {"ns": self._config.rtdb_namespace, "auth": id_token}
        )
        return f"{self._config.rtdb_emulator_url}/{encoded_path}.json?{params}"

    def _request(self, method: str, relative_path: str, payload: Any = None) -> Any:
        if payload is not None:
            assert_no_biometric_keys(payload)
        id_token = self._auth.ensure_authenticated()
        url = self._build_url(relative_path, id_token)
        data = json.dumps(payload).encode("utf-8") if payload is not None else None
        req = urllib.request.Request(
            url,
            data=data,
            headers={"Content-Type": "application/json"} if data is not None else {},
            method=method,
        )
        try:
            with local_http.open(req, timeout=8.0) as resp:
                raw = resp.read().decode("utf-8")
                return json.loads(raw) if raw else None
        except urllib.error.HTTPError as err:
            if err.code == 401:
                self._auth.clear_session()
            raise RtdbError(err.code, f"RTDB {method} {relative_path} failed ({err.code})") from err
        except urllib.error.URLError as exc:
            raise RtdbError(0, f"RTDB network error on {method} {relative_path}: {exc.reason}") from exc

    def get(self, relative_path: str) -> Any:
        return self._request("GET", relative_path)

    def put(self, relative_path: str, payload: Any) -> None:
        self._request("PUT", relative_path, payload)

    def patch(self, relative_path: str, payload: dict[str, Any]) -> None:
        self._request("PATCH", relative_path, payload)

    def delete(self, relative_path: str) -> None:
        self._request("DELETE", relative_path)

    def write_or_buffer(
        self,
        *,
        dedupe_key: str,
        method: str,
        relative_path: str,
        payload: dict[str, Any],
        priority: int = PRIORITY_SYSTEM,
    ) -> bool:
        """
        Attempt an idempotent RTDB write; on transient network outage, persist to SQLite queue (ADR-017).
        Security/permission errors (HTTP 401/403) are NEVER silently swallowed as offline.
        """
        assert_no_biometric_keys(payload)
        try:
            if method == "PUT":
                self.put(relative_path, payload)
            elif method == "PATCH":
                self.patch(relative_path, payload)
            else:
                raise ValueError(f"Unsupported buffered method '{method}'.")
            return True
        except RtdbError as err:
            if err.status_code in (401, 403):
                raise
            self._storage.enqueue_event(
                dedupe_key=dedupe_key,
                method=method,
                path=relative_path,
                payload=payload,
                priority=priority,
                created_at_ms=self._clock_ms(),
            )
            return False

    def flush_queue(self, batch_size: int = 50) -> int:
        """Flush buffered events in FIFO order; idempotent by path/key (MQTT_PROTOCOL.md §9)."""
        flushed = 0
        for item in self._storage.peek_events(limit=batch_size):
            try:
                if item.method == "PUT":
                    self.put(item.path, item.payload)
                elif item.method == "PATCH":
                    self.patch(item.path, item.payload)
                self._storage.delete_event(item.row_id)
                flushed += 1
            except RtdbError as err:
                if err.status_code in (401, 403):
                    raise
                break
        return flushed
