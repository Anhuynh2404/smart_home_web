"""Least-privilege Gateway authentication for Firebase Local Emulator (ADR-010, SEC-009)."""

from __future__ import annotations

import json
import threading
import time
import urllib.error
import urllib.request
from dataclasses import dataclass
from typing import Callable

from .config import BridgeConfig
from .http_local import local_http


class GatewayAuthError(RuntimeError):
    """Raised when gateway provisioning, token exchange, or refresh fails."""


@dataclass
class GatewayTokenState:
    id_token: str
    refresh_secret: str
    token_version: int
    expires_at_s: float


HttpPostFn = Callable[[str, dict[str, object], float], tuple[int, dict[str, object]]]


def _default_http_post(
    url: str, body: dict[str, object], timeout_s: float = 10.0
) -> tuple[int, dict[str, object]]:
    data = json.dumps(body).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=data,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with local_http.open(req, timeout=timeout_s) as resp:
            raw = resp.read().decode("utf-8")
            return resp.status, json.loads(raw) if raw else {}
    except urllib.error.HTTPError as err:
        raw = err.read().decode("utf-8", errors="replace")
        try:
            parsed = json.loads(raw) if raw else {}
        except json.JSONDecodeError:
            parsed = {"raw": raw}
        return err.code, parsed
    except urllib.error.URLError as exc:
        raise GatewayAuthError(f"Network error contacting local emulator: {exc.reason}") from exc


class GatewayAuthClient:
    """
    Manages the gateway's least-privilege Firebase Emulator identity (ADR-010).

    - Uses OP-GW-001 (exchangeGatewayProvisioningCode) and OP-GW-002 (refreshGatewayToken).
    - Exchanges Firebase Custom Token via local Auth Emulator REST API for an ID token.
    - Never uses Firebase Admin SDK, service account JSON, or emulator admin bypass.
    - Never logs provisioning codes, custom tokens, ID tokens, or refresh secrets.
    """

    def __init__(
        self,
        config: BridgeConfig,
        http_post: HttpPostFn | None = None,
        clock: Callable[[], float] = time.time,
    ) -> None:
        self._config = config
        self._http_post = http_post or _default_http_post
        self._clock = clock
        self._lock = threading.Lock()
        self._state: GatewayTokenState | None = None

    @property
    def token_version(self) -> int | None:
        with self._lock:
            return self._state.token_version if self._state else None

    def exchange_provisioning_code(self, provisioning_code: str) -> GatewayTokenState:
        """OP-GW-001: Exchange one-time provisioning code for custom token + refresh secret."""
        if not provisioning_code or len(provisioning_code.strip()) < 16:
            raise GatewayAuthError("Invalid provisioning code.")
        url = f"{self._config.functions_base_url}/exchangeGatewayProvisioningCode"
        status, payload = self._http_post(
            url,
            {
                "homeId": self._config.home_id,
                "gatewayId": self._config.gateway_id,
                "provisioningCode": provisioning_code.strip(),
            },
            40.0,
        )
        if status != 200 or not payload.get("ok"):
            error_code = payload.get("errorCode", f"HTTP_{status}")
            raise GatewayAuthError(f"Provisioning exchange failed ({error_code}).")
        data = payload.get("data")
        if not isinstance(data, dict):
            raise GatewayAuthError("Malformed response from exchangeGatewayProvisioningCode.")
        return self._complete_custom_token_sign_in(
            custom_token=str(data["customToken"]),
            refresh_secret=str(data["refreshSecret"]),
            token_version=int(data["tokenVersion"]),
        )

    def refresh_credentials(self, refresh_secret: str | None = None) -> GatewayTokenState:
        """OP-GW-002: Rotate refresh secret and mint a fresh custom token + ID token."""
        with self._lock:
            secret = refresh_secret or (self._state.refresh_secret if self._state else "")
        if not secret:
            raise GatewayAuthError("No gateway refresh secret available.")
        url = f"{self._config.functions_base_url}/refreshGatewayToken"
        status, payload = self._http_post(
            url,
            {
                "homeId": self._config.home_id,
                "gatewayId": self._config.gateway_id,
                "refreshSecret": secret,
            },
            40.0,
        )
        if status != 200 or not payload.get("ok"):
            error_code = payload.get("errorCode", f"HTTP_{status}")
            with self._lock:
                self._state = None
            raise GatewayAuthError(f"Gateway token refresh denied ({error_code}).")
        data = payload.get("data")
        if not isinstance(data, dict):
            raise GatewayAuthError("Malformed response from refreshGatewayToken.")
        return self._complete_custom_token_sign_in(
            custom_token=str(data["customToken"]),
            refresh_secret=str(data["refreshSecret"]),
            token_version=int(data["tokenVersion"]),
        )

    def _complete_custom_token_sign_in(
        self,
        *,
        custom_token: str,
        refresh_secret: str,
        token_version: int,
    ) -> GatewayTokenState:
        auth_url = (
            f"{self._config.auth_emulator_url}/identitytoolkit.googleapis.com/v1/"
            f"accounts:signInWithCustomToken?key={self._config.firebase_web_api_key}"
        )
        status, resp = self._http_post(
            auth_url,
            {"token": custom_token, "returnSecureToken": True},
            40.0,
        )
        if status != 200 or "idToken" not in resp:
            raise GatewayAuthError(f"Auth Emulator custom token sign-in failed (HTTP {status}).")

        expires_in = int(resp.get("expiresIn", 3600))
        state = GatewayTokenState(
            id_token=str(resp["idToken"]),
            refresh_secret=refresh_secret,
            token_version=token_version,
            expires_at_s=self._clock() + max(60, expires_in - 60),
        )
        with self._lock:
            self._state = state
        return state

    def ensure_authenticated(self) -> str:
        """Return a valid least-privilege Gateway ID token, refreshing proactively if needed."""
        with self._lock:
            current = self._state
        if current is not None and self._clock() < current.expires_at_s:
            return current.id_token
        if current is not None:
            return self.refresh_credentials(current.refresh_secret).id_token
        if self._config.refresh_secret:
            return self.refresh_credentials(self._config.refresh_secret).id_token
        if self._config.provisioning_code:
            return self.exchange_provisioning_code(self._config.provisioning_code).id_token
        raise GatewayAuthError(
            "Gateway has no provisioning_code or refresh_secret configured (ADR-010)."
        )

    def clear_session(self) -> None:
        with self._lock:
            self._state = None
