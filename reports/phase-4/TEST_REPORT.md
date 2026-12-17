# Phase 4: kết quả test

| Suite | Kết quả | Log trong evidence/ |
| --- | --- | --- |
| Typecheck và lint | PASS | phase4-typecheck.log, phase4-final-lint.log |
| Functions compile | PASS | log lần build gateway-auth cục bộ |
| Vitest 49 test hồi quy | PASS | baseline-vitest.log |
| Playwright Demo 9 test | PASS | baseline-demo-e2e.log |
| RTDB Rules 9 test | PASS | phase4-rules.log |
| Backend + Gateway Auth 9 test | PASS | phase4-integration.log (rerun 60 s; không đổi deadline lệnh) |
| Playwright Emulator hồi quy | FAIL | phase4-emulator-regression.log |
| Python Phase 4 27 test | PASS | phase4-python-tests.log |
| Mosquitto loopback, xác thực & ACL cơ bản | PASS | broker-smoke.log |
| ESP32 simulator qua Mosquitto thật | PASS | simulator-mqtt-smoke.log |
| Browser → Emulator → Bridge → Mosquitto → simulator → UI | PASS | browser-roundtrip-metrics.json, phase4-vertical.log |
| PCB/Pi, nguồn tải và điều kiện LAN | BLOCKED | Không có số đo trong scope này |

**Callable/API → RTDB → Bridge/Mosquitto/simulator → ACK/RTDB:** PASS (4/4). Thời gian API: 9854, 540, 527, 552 ms, không phải p95 trình duyệt.

**Browser metrics:** Thành công 100/100 lệnh đã thử, mục tiêu 100; p95=1543 ms. Không biến kết quả test Python hoặc broker smoke thành số đo độ trễ toàn tuyến.
