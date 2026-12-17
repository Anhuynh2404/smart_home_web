"""Prepare an authenticated, loopback-only Mosquitto sandbox (no service install)."""
from __future__ import annotations

import argparse
import pathlib
import re
import subprocess

TARGET_RE = re.compile(r"[a-z0-9][a-z0-9-]{0,62}\Z")
INET_LOOPBACK = "127.0.0.1"


def safe_id(value: str) -> str:
    if not TARGET_RE.fullmatch(value):
        raise ValueError("Invalid MQTT identifier")
    return value


def acl(home: str, node: str, gateway: str) -> str:
    root = f"sh/v1/{safe_id(home)}"
    link = f"{root}/node/{safe_id(node)}"
    gateway_status = f"{root}/gw/{safe_id(gateway)}/status"
    incoming = ("ack", "state", "status", "heartbeat", "telemetry", "motion")
    return "\n".join(
        [
            "user sim-gateway",
            *[f"topic read {link}/{name}" for name in incoming],
            f"topic write {link}/cmd",
            f"topic readwrite {gateway_status}",
            "user sim-node",
            f"topic read {link}/cmd",
            *[f"topic write {link}/{name}" for name in incoming],
            "",
        ]
    )


def prepare(
    output: pathlib.Path, port: int, home: str, node: str, gateway: str, passwd: pathlib.Path
) -> None:
    if not 1024 <= port <= 65535:
        raise ValueError("Use an unprivileged TCP port")
    if not passwd.is_file():
        raise ValueError("Supply a Mosquitto password file outside the repo")
    # Paths are relative to the broker working directory so that Windows paths with
    # spaces need no quoting in Mosquitto configuration. Credentials are never read here.
    output.mkdir(parents=True, exist_ok=True)
    for name in ("acl.conf", "mosquitto.conf", "passwords"):
        if (output / name).exists() or (output / name).is_symlink():
            raise FileExistsError("Choose a new runtime directory")
    (output / "passwords").write_bytes(passwd.read_bytes())
    (output / "acl.conf").write_text(acl(home, node, gateway), encoding="ascii")
    (output / "mosquitto.conf").write_text(
        "\n".join(
            (
                f"listener {port} {INET_LOOPBACK}",
                "allow_anonymous false",
                "password_file passwords",
                "acl_file acl.conf",
                "persistence false",
                "max_packet_size 4096",
                "max_queued_messages 100",
                "log_type error",
                "log_type notice",
                "",
            )
        ),
        encoding="ascii",
    )


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--runtime-dir", type=pathlib.Path, required=True)
    parser.add_argument("--password-file", type=pathlib.Path, required=True)
    parser.add_argument("--port", type=int, default=18883)
    parser.add_argument("--home", required=True)
    parser.add_argument("--node", required=True)
    parser.add_argument("--gateway", required=True)
    parser.add_argument("--broker", type=pathlib.Path)
    args = parser.parse_args()
    out = args.runtime_dir.resolve()
    prepare(out, args.port, args.home, args.node, args.gateway, args.password_file.resolve())
    if args.broker is not None:
        subprocess.run(
            [str(args.broker.resolve(strict=True)), "-c", "mosquitto.conf"],
            cwd=out,
            check=True,
        )


if __name__ == "__main__":
    main()
