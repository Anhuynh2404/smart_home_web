# Phase 4 local validation

These are loopback-only fixtures. Run from the repository root. Never use a real Firebase project or hardware.

- A Python 3.13 virtual environment with gateway/requirements.txt is recommended. Native CPython supports the tested Windows wheels.
- Prepare a private temporary directory containing the official Mosquitto executable, mosquitto_passwd, and their DLLs under broker/. Do not use the installer service or open firewall rules. This directory is never versioned.
- Standalone: python -B tools/phase4-validation/broker-smoke.py <temporary-dir>. To exercise simulator birth and commands, use sim-broker-smoke.py instead. For native embedded Python, include the repo root and tools/mqtt-node-simulator in its temporary _pth file.
- Browser verification: build Functions and dist-emulator with the copied values from .env.emulator.example (demo project, loopback). Run run-integration.py <temporary-dir> inside Firebase emulators:exec with only auth,database,functions and project demo-smart-home-iot. It seeds only the isolated demo project, creates volatile credentials in memory, starts private broker/bridge/simulator/preview processes, and cleans them up. Run this in a dedicated emulator session, since the seed replaces that demo database.
- Browser test collects 100 successful round trips if the flow remains healthy, records every attempted command and exposes failures rather than discarding them. It does not claim real hardware measurements.
- The temporary broker/password files are not source artifacts. Do not copy their raw contents into logs or Git.
