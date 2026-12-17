# Phase 4: kết quả chạy lại trên Windows ngày 17/12/2026

- Nhánh `phase-4/esp32-mqtt-integration`, HEAD `d8b5a21`, với ba tệp test Python sửa chưa commit. Kết quả Python 27/27 của lượt trước **không áp dụng** cho ba tệp này.
- Gate 4 giữ **PENDING APPROVAL**; kiểm thử Pi/ESP32 thật **BLOCKED**. Không mở broker ra LAN, không push, deploy hoặc thao tác phần cứng. Không thay đổi mã nguồn/test do Antigravity đang sửa.

## Kết quả đã xác nhận

- Mosquitto 2.1.4: tái tạo cấu hình từ `deploy/mosquitto/prepare_loopback.py` trong thư mục tạm mới. Chỉ bind `127.0.0.1`; chặn anonymous, tách principal gateway/node và kiểm tra ACL. Không lưu thông tin đăng nhập thật trong Git. Test boot OFF, DHT22 và 4 ACK MQTT đều đạt; kiểm tra này không chứng minh RETAIN bị chặn ở broker.
- Venv CPython 3.13.17: cài từ `gateway/requirements.txt`; `pip check` đạt. Phiên bản chính: paho-mqtt 2.2.0, jsonschema 4.26.0, pytest 8.4.2. MQTT smoke chạy đạt trên venv; khi chạy script simulator độc lập, thêm thư mục `tools/mqtt-node-simulator` vào `PYTHONPATH`.
- Typecheck, lint, Functions build và build demo/emulator: PASS. Vitest: 49/49. Emulator Functions dùng Node 24 trên Windows thay vì Node 22 khai báo; chưa xác minh tương đương Node 22.
- RTDB Rules: 9/9 PASS. Integration/gateway auth: 9/9 PASS với timeout của test runner 60 s (không đổi TTL/ACK deadline). API qua Emulator → bridge → Mosquitto → simulator: 4/4 đúng command/ACK/state.
- Browser E2E với ESP32 mô phỏng: **100/100**, 50 lệnh đèn và 50 lệnh quạt, xen kẽ ON/OFF; p50 **274 ms**, p95 **357 ms**, max **577 ms**, không timeout. Đo bằng đồng hồ trình duyệt từ thao tác đến UI xác nhận và cho phép thao tác tiếp theo; mục tiêu p95 ≤ 3 s. Dùng CPython portable 3.13.17 cho lượt đo toàn tuyến này; venv riêng đã được kiểm tra qua smoke.
- Hồi quy E2E demo: **12/13** (Phase 1: 3/4; Phase 2.1: 9/9). Hồi quy E2E Firebase Emulator Phase 3: **3/3** trong phiên Emulator đã chạy bài toàn tuyến và integration, không đổi test hay ứng dụng.
- Audit mới: root 0; Functions 8 mức moderate, 0 high/critical. DEF-P3-002 vẫn mở. `verify:docs` còn lỗi cũ VER-12 vì áp điều kiện Phase 0 cho repo đã phát triển.

## Lỗi cần sửa

1. **Python collection** — `tests/python/test_command_lifecycle_and_simulator.py:43`: bản chuyển sang unittest bỏ đăng ký module động trước `exec_module`, làm `@dataclass` không tra được module. unittest: 7 ca chạy được và 1 lỗi nhập module; pytest: dừng ở collection. Khôi phục `sys.modules[_SPEC.name] = _SIM_MOD` trước khi chạy module (có `import sys`), hoặc dùng import chuẩn, rồi chạy lại cả hai bộ.
2. **Phase 1 language selector** — `tests/e2e/foundation.spec.ts:91`: test chờ combobox “Ngôn ngữ/Language” nhưng DOM có nút “English”. Đồng bộ test với control hiện tại như Phase 2.1; vẫn giữ assertion đổi ngôn ngữ và lưu sau reload.

## Theo dõi đăng nhập Phase 3

Ca nhập mật khẩu sai rồi nhập đúng đã PASS ở lượt này; đây không phải xác nhận đã sửa lỗi lần trước. Trace lượt trước ghi Auth trả 400 rồi 200, còn lời gọi `getMySession` chưa có phản hồi khi test dừng. Cần giữ test và kiểm tra thêm cold start nếu lỗi tái diễn, không kết luận sai mật khẩu hoặc nới assertion.

## Bằng chứng

Log và số liệu của lượt này ở [evidence/](evidence/) với tiền tố `recheck-`. Số liệu chính: [API](evidence/recheck-api-roundtrip-metrics.json), [Browser](evidence/recheck-browser-roundtrip-metrics.json), [unittest](evidence/recheck-venv-unittest.log), [pytest](evidence/recheck-venv-pytest.log), [E2E demo](evidence/recheck-demo-ui.log), [RTDB Rules](evidence/recheck-rules.log), [integration](evidence/recheck-integration.log), [Phase 3 E2E](evidence/recheck-emulator-ui.log). Các báo cáo và số liệu đã commit của lượt trước được giữ nguyên.
