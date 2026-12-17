"""MQTT 3.1.1 adapter for the Phase 4 Python Cloud Bridge (loopback-only, non-retained commands)."""

from __future__ import annotations

import json
import threading
from dataclasses import dataclass
from typing import Any, Callable, Protocol

from .config import BridgeConfig
from .validation import MAX_MQTT_PAYLOAD_BYTES, assert_no_biometric_keys, parse_mqtt_json

try:
    import paho.mqtt.client as paho_mqtt
except ImportError:  # pragma: no cover - optional when running pure unit tests without paho installed
    paho_mqtt = None  # type: ignore[assignment]


@dataclass(frozen=True)
class MqttInboundMessage:
    topic: str
    payload: dict[str, Any]
    qos: int
    retain: bool


class MqttPublishResult(Protocol):
    mid: int
    rc: int


class MqttTransportProtocol(Protocol):
    def publish_command(self, node_id: str, payload: dict[str, Any]) -> int: ...
    def is_connected(self) -> bool: ...


class MqttAdapter:
    """
    Phase 4 Cloud Bridge MQTT client.

    - Fixed clientId = gateway_id, clean_session=False (MQTT_PROTOCOL.md §1).
    - Publishes gateway LWT/birth on sh/v1/{homeId}/gw/{gatewayId}/status (QoS 1, retained).
    - Subscribes ONLY to Phase 4 node topics (telemetry, motion, ack, state, status, heartbeat).
      Does NOT subscribe or publish door/* or face/* in Phase 4.
    - Hard-enforces retain=False and QoS 1 on node/{nodeId}/cmd; maps PUBACK (on_publish) to
      transport acknowledgement callback (PENDING -> SENT, NEVER SUCCESS).
    """

    def __init__(
        self,
        config: BridgeConfig,
        *,
        on_message: Callable[[MqttInboundMessage], None],
        on_transport_ack: Callable[[str], None],
        on_broker_state: Callable[[bool], None],
        on_invalid_payload: Callable[[str, str, str], None] | None = None,
    ) -> None:
        self._config = config
        self._on_message = on_message
        self._on_transport_ack = on_transport_ack
        self._on_broker_state = on_broker_state
        self._on_invalid_payload = on_invalid_payload
        self._lock = threading.Lock()
        self._connected = False
        self._mid_to_command_id: dict[int, str] = {}
        self._client: Any = None

    @property
    def topic_root(self) -> str:
        return f"sh/v1/{self._config.home_id}"

    def gateway_status_topic(self) -> str:
        return f"{self.topic_root}/gw/{self._config.gateway_id}/status"

    def node_cmd_topic(self, node_id: str) -> str:
        return f"{self.topic_root}/node/{node_id}/cmd"

    def phase4_subscriptions(self) -> list[tuple[str, int]]:
        root = f"{self.topic_root}/node/+"
        return [
            (f"{root}/telemetry", 0),
            (f"{root}/motion", 1),
            (f"{root}/ack", 1),
            (f"{root}/state", 1),
            (f"{root}/status", 1),
            (f"{root}/heartbeat", 0),
        ]

    def is_connected(self) -> bool:
        with self._lock:
            return self._connected

    def start(self) -> None:
        if paho_mqtt is None:
            raise RuntimeError("paho-mqtt is required to connect to a live Mosquitto broker.")

        callback_api = getattr(paho_mqtt, "CallbackAPIVersion", None)
        if callback_api is not None:
            client = paho_mqtt.Client(
                callback_api_version=callback_api.VERSION2,
                client_id=self._config.gateway_id,
                clean_session=False,
                protocol=paho_mqtt.MQTTv311,
            )
        else:  # pragma: no cover - paho v1 fallback
            client = paho_mqtt.Client(
                client_id=self._config.gateway_id,
                clean_session=False,
                protocol=paho_mqtt.MQTTv311,
            )

        if self._config.mqtt_username:
            client.username_pw_set(self._config.mqtt_username, self._config.mqtt_password)

        lwt_payload = json.dumps({"schemaVersion": 1, "online": False}, separators=(",", ":"))
        client.will_set(self.gateway_status_topic(), payload=lwt_payload, qos=1, retain=True)
        client.reconnect_delay_set(min_delay=1, max_delay=30)

        client.on_connect = self._handle_connect
        client.on_disconnect = self._handle_disconnect
        client.on_message = self._handle_raw_message
        client.on_publish = self._handle_publish

        self._client = client
        client.connect(
            self._config.mqtt_host,
            self._config.mqtt_port,
            keepalive=self._config.mqtt_keepalive_s,
        )
        client.loop_start()

    def stop(self) -> None:
        if self._client is None:
            return
        try:
            offline = json.dumps({"schemaVersion": 1, "online": False}, separators=(",", ":"))
            self._client.publish(self.gateway_status_topic(), payload=offline, qos=1, retain=True)
            self._client.disconnect()
            self._client.loop_stop()
        finally:
            with self._lock:
                self._connected = False

    def publish_command(self, node_id: str, payload: dict[str, Any], *, retain: bool = False) -> int:
        """
        Publish a device command on sh/v1/{homeId}/node/{nodeId}/cmd (QoS 1, retain ALWAYS False).
        Returns the MQTT packet mid; on_publish(mid) signals transport PUBACK only.
        """
        if retain:
            raise ValueError("MQTT_PROTOCOL violation: retain=True is strictly forbidden on cmd.")
        assert_no_biometric_keys(payload)
        encoded = json.dumps(payload, separators=(",", ":")).encode("utf-8")
        if len(encoded) > MAX_MQTT_PAYLOAD_BYTES:
            raise ValueError(f"Command payload exceeds {MAX_MQTT_PAYLOAD_BYTES} bytes.")
        if self._client is None or not self.is_connected():
            raise RuntimeError("MQTT broker is not connected.")

        topic = self.node_cmd_topic(node_id)
        command_id = str(payload["commandId"])
        with self._lock:
            info = self._client.publish(topic, payload=encoded, qos=1, retain=False)
            self._mid_to_command_id[info.mid] = command_id
        return int(info.mid)

    def _handle_connect(self, client: Any, userdata: Any, flags: Any, rc: Any, *args: Any) -> None:
        ok = rc == 0 or getattr(rc, "value", 1) == 0
        with self._lock:
            self._connected = ok
        if ok:
            for topic, qos in self.phase4_subscriptions():
                client.subscribe(topic, qos=qos)
            birth = json.dumps(
                {
                    "schemaVersion": 1,
                    "online": True,
                    "version": self._config.version,
                    "faceService": "STOPPED",
                },
                separators=(",", ":"),
            )
            client.publish(self.gateway_status_topic(), payload=birth, qos=1, retain=True)
        self._on_broker_state(ok)

    def _handle_disconnect(self, client: Any, userdata: Any, *args: Any) -> None:
        with self._lock:
            self._connected = False
        self._on_broker_state(False)

    def _handle_publish(self, client: Any, userdata: Any, mid: int, *args: Any) -> None:
        with self._lock:
            command_id = self._mid_to_command_id.pop(mid, None)
        if command_id:
            self._on_transport_ack(command_id)

    def _handle_raw_message(self, client: Any, userdata: Any, msg: Any) -> None:
        topic = str(msg.topic)
        try:
            parsed = parse_mqtt_json(msg.payload)
        except Exception as exc:
            if self._on_invalid_payload:
                self._on_invalid_payload(topic, getattr(exc, "code", "INVALID_PAYLOAD"), str(exc))
            return
        self._on_message(
            MqttInboundMessage(
                topic=topic,
                payload=parsed,
                qos=int(msg.qos),
                retain=bool(msg.retain),
            )
        )
