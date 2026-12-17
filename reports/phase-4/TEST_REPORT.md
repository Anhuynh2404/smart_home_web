# Phase 4 — Kết quả kiểm thử

## Xác nhận cuối ngày 17/12/2026 (Windows)

| Bộ kiểm thử | Kết quả | Log |
| --- | --- | --- |
| unittest (CPython 3.13.17, venv) | PASS 12/12, không skip | [final-unittest.log](evidence/final-unittest.log) |
| pytest (cùng venv) | PASS 12/12, không skip | [final-pytest.log](evidence/final-pytest.log) |
| Build demo mới | PASS | [final-build-demo.log](evidence/final-build-demo.log) |
| Playwright demo, Chromium | PASS 13/13: Phase 1 4/4 + Phase 2.1 9/9 | [final-demo.log](evidence/final-demo.log) |

Số test Python thay đổi từ 27 ở bản pytest cũ sang 12 ở bản unittest: 16 schema hợp lệ trước đây được pytest tách riêng, nay nằm trong một phương thức dùng `subTest`. Đây là hai runner chạy cùng bộ test, không phải 24 ca khác nhau. Ca Playwright Phase 1 xác nhận nút English, nội dung chuyển sang tiếng Anh và vẫn giữ sau reload.

## Bằng chứng mô phỏng và hồi quy trước lượt xác nhận cuối

| Hạng mục | Kết quả | Log |
| --- | --- | --- |
| Typecheck, lint, Functions build, Vitest | PASS; Vitest 49/49 | [recheck-static.log](evidence/recheck-static.log) |
| RTDB Rules | PASS 9/9 | [recheck-rules.log](evidence/recheck-rules.log) |
| Backend + gateway auth | PASS 9/9, test runner timeout 60 s; không đổi TTL/ACK deadline | [recheck-integration.log](evidence/recheck-integration.log) |
| Playwright Emulator Phase 3 | PASS 3/3 trong phiên đã chạy nóng; giữ theo dõi cold start | [recheck-emulator-ui.log](evidence/recheck-emulator-ui.log) |
| Mosquitto loopback + ESP32 simulator | PASS smoke, gồm xác thực, ACL cơ bản, boot OFF mô phỏng và 4 ACK | [broker](evidence/recheck-venv-broker.log), [simulator](evidence/recheck-venv-sim-configured.log) |
| API đến RTDB/Bridge/Mosquitto/simulator và về RTDB | PASS 4/4 đúng ACK/trạng thái | [recheck-api-roundtrip-metrics.json](evidence/recheck-api-roundtrip-metrics.json) |
| Browser đến simulator rồi về UI | PASS 100/100; p50 274 ms, p95 357 ms, max 577 ms; 0 timeout | [recheck-browser-roundtrip-metrics.json](evidence/recheck-browser-roundtrip-metrics.json) |
| PCB/Pi, nguồn tải và điều kiện LAN | **BLOCKED** | Không thử phần cứng trong phạm vi này |

Log cũ giữ để đối chiếu. Kết quả phần mềm trên Windows không đại diện cho Pi/ESP32 thật; Functions Emulator dùng Node 24 trên máy chạy, chưa xác nhận lại bằng Node 22 khai báo.
