# Phase 4 (V0.5-dev): tích hợp ESP32 và MQTT
**Trạng thái:** APPROVED — mô phỏng trước (An, 2026-12-17).
**Ngày:** 2026-12-17 (UTC+07)
**Baseline:** Gate 3 CLOSED / PASS trên Firebase Local Emulator Suite, được An duyệt ngày 2026-12-17; code baseline `0335b93`, hồ sơ đóng gate `072ac07`, tag local `V0.4-dev`. Không đưa kết quả Phase 3 thành kết quả Phase 4.

## 1. Phạm vi và điều kiện bắt đầu
- An đã chọn **Mosquitto local + ESP32 MQTT simulator trước**. Sau khi duyệt kế hoạch mới tạo `phase-4/esp32-mqtt-integration`. Nhánh phải xuất phát từ `main` chứa commit đóng Gate 3; nếu chưa tích hợp commit tài liệu, báo An và tích hợp theo quy trình nhánh được bảo vệ, không tự push hoặc merge vào `main`. Baseline code không thay đổi trong commit đóng gate.
- Phase 4 kết nối Website → Cloud Functions trên Local Emulator → RTDB → Cloud Bridge → Mosquitto → simulator (sau đó mới tới thiết bị thật). Bridge thay mock **trong chế độ tích hợp MQTT**; giữ `tools/mock-gateway` cho hồi quy Phase 3. Một môi trường/home thử nghiệm chỉ có một gateway xử lý lệnh tại một thời điểm.
- Bắt buộc trong phạm vi MVP: đèn/quạt, DHT22 nhiệt độ/độ ẩm, PIR motion, presence, vòng đời lệnh. `ac` chỉ là đối tượng kiểm tra từ chối hành động không hỗ trợ: API giới hạn `LAMP/FAN`. Gas/light không phải điều kiện PASS chức năng theo đặc tả Phase 4 hiện có; chỉ kiểm tra không đưa dữ liệu chưa được hợp đồng cho phép lên UI/RTDB. Không thêm thiết bị, sensor type, action hoặc đổi `schemaVersion` nếu chưa duyệt thay đổi hợp đồng.
- Không sửa repo FaceEdge hoặc firmware ngoài repo; không nạp PCB, không điều khiển tải thật, không có mở khóa từ xa, không chuyển dữ liệu sinh trắc học; không sửa thiết kế UI đã chốt, không triển khai Android/iOS, không Blaze/Cloud deploy. Face Adapter/Access Controller là biên module dành cho Phase 5, không bật hoặc cấp quyền topic Phase 4.
- Điều kiện kết thúc Phase 4 theo MASTER_SPEC §12 vẫn cần bằng chứng phần cứng SYS-FR-001…008. Mô phỏng có thể hoàn tất trước; đánh dấu phần cứng B TBLOCKED`, không biến thành PASS hay ngầm miễn. Nếu cần thông qua gate khi thiếu thiết bị, trình An một waiver riêng và giữ nguyên dấu vết test thiếu.

## 2. ADR đã duyệt và thiết kế dự kiến
| ADR | Quyết định | Cách áp dụng |
|---|---|---|
| 007 | Mosquitto LAN-only trên Pi | Khi mô phỏng, bind loopback, không mở firewall/routing. Khi thử Pi, listener chỉ trên LAN nội bộ, không port forward/WAN. Xác thực từng principal và cấp quyền theo đúng home/node/gateway; mật khẩu không lưu Git. |
| 008 | Đo ngân sách tài nguyên Pi 3B | Khi có Pi: ghi RSS/CPU, free memory, nhiệt/throttled flags, độ bền queue và kết quả soak. So với SYS-NFR-008/TC-050; không dùng kết quả PC thay số Pi, tải đồng thời FaceService kiểm chứng ở Phase 5. |
| 009 | Một dịch vụ Python, systemd non-root | Cloud Bridge chạy riêng logic dưới một service; không chạy root. Mô phỏng chạy tiến trình local có cấu hình tách biệt OS; manifest Pi chỉ chuẩn bị sau duyệt. |
| 010 | Gateway custom token, quyền tối thiểu | Đối chiếu OP-GW-001/002 với Functions hiện có. Thiết kế/kiểm thử đường cấp và refresh token trên Emulator theo hợp đồng; xác thực danh tính máy và scope theo `homeId`, revoke và hết hạn phải ngừng ghi. Không dùng Admin SDK/credential trên Pi/bridge, không coi Emulator admin bypass là PASS. Không đưa token thật, provisioning code hoặc refresh secret vào log, repo, fixture, browser. |
| 018 | ESP boot OFF, UI UNKNOWN đến khi có reportedState | Simulator mô hình hóa boot/restart; thực tế chỉ PASS sau khi có log thiết bị và đo ngõ ra lúc reset. Không khôi phục ON từ retained command. Retained state phải được kiểm tra tính mới và gắn với node đã kết nối; không lấy trạng thái phiên cũ làm state của phiên mới. |

## 3. Thành phần và ngữ nghĩa tích hợp
Dự kiến thư mục `gateway/cloud_bridge/`: `config` (emulator-only guard), `auth` (lifecycle phiên định danh), `rtdb_adapter`, `mqtt_adapter`, `command_lifecycle`, `telemetry` và `presence`; `deploy/mosquitto/` dành cho cấu hình mẫu tách local/LAN, `tools/mqtt-node-simulator/` cho fixture node MQTT; `tests/` cho unit/contract/integration/E2E. Tên đường dẫn là thiết kế dự kiến, không thay hợp đồng.

**MQTT 3.1.1:** root `sh/v1/{homeId}/node/{nodeId}/`. `cmd` và `ack` QoS 1, không retained; `state` và `status` QoS 1 retained (birth/LWT); `motion` QoS 1 không retained; `telemetry` và `heartbeat` QoS 0 không retained. Gateway status `sh/v1/{homeId}/gw/{gatewayId}/status` QoS 1 retained. Gateway dùng client ID ổn định, cleanSession=false; node cleanSession=true, subscribe lại và phát birth/state khi nối lại. Chuẩn UTF-8 JSON ≤512 B, schemaVersion 1; lọc/validate trước khi ghi RTDB. Broker ACL ràng buộc topic/principal, **không thay cho kiểm tra nội dung payload** ở bridge và đối chiếu contract. Không cấp các quyền topic cửa/khuôn mặt cho bridge Phase 4. Quyền và khả năng ngăn retained command phải được xác minh; nếu cấu hình broker không cưỡng chế được theo topic thì không tuyên bố đã chặn ở broker, đưa vấn đề về trước Gate 4.

**RTDB:** root `/homes/{homeId}`; lấy lệnh PENDING từ `commands`, gửi lệnh đủ điều kiện sang MQTT, trả trạng thái command và tách trạng thái thiết bị tại `devices/{deviceId}/reportedState`; ánh xạ `sensors/{sensorId}`, `telemetryHistory/raw` và `telemetryHistory/motion` theo Database Schema; presence/diagnostics cập nhật `system/gateway` và `system/nodes/{nodeId}`; sự kiện đã lọc đi `systemEvents`. Tôn trọng policy băng thông, không đổi schema hoặc thêm đường ghi rộng để làm test qua. Đối chiếu cách API mô tả đường lịch sử motion với cấu trúc Database Schema; nếu bản hợp đồng và code va nhau, ghi discrepancy, dừng thay đổi semantics và xin duyệt.

**Command lifecycle (ADR-016/017, API §5):**
1. `clientRequestId` nhận lệnh trùng một lần; validate target, connection và expiry tại thời điểm tiếp nhận lẫn dispatch. Mốc 15 s TTL, 10 s ACK deadline mặc định đã duyệt; không làm mới đồng hồ khi reconnect. Chỉ chuyển phần TTL còn lại theo MQTT protocol.
2. `SENT` phản ánh gửi tới broker theo hợp đồng. PUBACK xác nhận vận chuyển, **không phải** node đã bật tải. Chỉ ACK đúng identity/command/version, đúng hạn, `result=OK` và state khớp mới cho `SUCCESS`. Nếu phần cứng không có readback độc lập, ghi rõ ACK xác nhận trạng thái logic, không chứng minh tải vật lý.
3. Node xử lý commandId một lần, có thứ tự theo protocol; transaction theo version tránh dispatch/ghi đè khi trùng, cạnh tranh hoặc nhiều consumer. Lệnh offline fail-fast; không replay lệnh đã gửi hoặc hết hạn sau crash/reconnect. Terminal state bất biến; late ACK hợp lệ chỉ cập nhật reportedState khi mới hơn, không đổi TIMEOUT; ACK cũ không ghi đè state mới (TC-055).
4. LWT, heartbeat timeout và broker disconnect phải tạo đúng trạng thái OFFLINE/degraded; online trở lại không tự đồng nghĩa có state mới. Reconcile retained snapshot và phát hiện phiên cũ. Bộ đệm local chỉ dành cho sự kiện hợp lệ, có giới hạn, idempotent; không dùng cho lệnh tải đã hết hạn.

## 4. Mốc công việc sau khi duyệt
1. **Contract & safety:** xác nhận mapping theo spec/JSON Schemas; chốt test IDs, thực thi xác thực/ACL và guard Local Emulator; lập register sai khác (đặc biệt provisioning, retention và thời điểm terminal). Không bật broker bằng mạng LAN trong giai đoạn mô phỏng.
2. **Bridge & simulator:** thực hiện gateway ↔ emulator ↔ local Mosquitto; broker/bridge dùng dữ liệu giả; simulator node mô hình hóa lamp/fan/DHT22/PIR và lỗi hợp đồng; giữ mock chỉ ở luồng test cũ. Dừng nếu phát hiện spec/code xung đột ảnh hưởng semantics.
3. **Qualification:** chạy qualification local và toàn bộ regression Phase 1–3; lập log có timestamp/correlation ID đã loại dữ liệu nhạy cảm. Rà soát DEF-P3-002 bằng snapshot và phụ thuộc hiện tại; đề xuất bump tương thích riêng, chạy lại Rules/Integration/E2E nếu thay đổi, không fix cưỡng bức và không deploy cloud trong Phase 4.
4. **Evidence & handoff:** lưu IMPLEMENTATION_REPORT.md, TEST_REPORT.md, DEFECT_REPORT.md, TRACEABILITY_MATRIX.md, GATE_4_REPORT.md (PENDING APPROVAL), và evidence/ dưới `reports/phase-4/`. Chỉ tiến đến nghiệm thu phần cứng sau xác nhận riêng về môi trường bench, tiến hành theo trình tự đã duyệt; dừng trước Gate 4 sign-off.

**Môi trường đã kiểm tra sơ bộ:** Python 3.14.6 có trên máy Windows; chưa tìm thấy Mosquitto trên PATH, ở vị trí cài đặt chuẩn hoặc dưới dạng Windows service. Chưa cài gì. Milestone 1 sẽ chọn runtime Python và broker local tương thích sau khi An duyệt. Việc cài môi trường không được dùng để mở cổng ra LAN.

**Phân công Antigravity:** Orchestrator Gemini 4 Neon High cho rà thiết kế, hợp đồng, trạng thái lệnh và Gate 4; Neon Medium cho triển khai/test sau duyệt; tùy chọn nhẹ như Hydrogen cho tài liệu/lint và tổng hợp log. Không tự động chọn model đắt hơn hoặc nâng gói. Tài liệu và trạng thái Git được đối chiếu độc lập.

## 5. Tiêu chí chấp nhận dự kiến
| ID | Kịch bản và kết quả cần thấy | Bằng chứng | Trạng thái ban đầu |
|---|---|---|---|
| G4-AC-001 | Khởi chạy local sạch; bridge dùng đúng Home/Emulator, không fallback cloud, mock Phase 3 không chạy cùng bridge | hướng dẫn tái lập, startup log | NOT RUN |
| G4-AC-002 | Round-trip LAMP/FAN ON/OFF; UI không SUCCESS tại PUBACK; ACK hợp lệ mới cập nhật command và reportedState (TC-013/014) | E2E + timestamps | NOT RUN |
| G4-AC-003 | DHT22 hợp lệ tới UI trong giới hạn hợp đồng; mẫu INVALID bị gắn cờ/không vẽ như hợp lệ; PIR MOTION/CLEAR và stale (TC-008…012) | fixtures + RTDB/UI | NOT RUN |
| G4-AC-004 | LWT hoặc mất heartbeat → OFFLINE; lệnh mới fail-fast; broker down hiển thị degraded, không chuyển offline command thành SUCCESS (TC-020/021) | status + timeline | NOT RUN |
| G4-AC-005 | Duplicate/cạnh tranh, lệnh quá TTL, ACK quá hạn, ACK sai ID/version; replay không tác động; TIMEOUT bất biến, reconcile đúng và không ghi đè bởi ACK cũ (TC-015…019/055) | state-transition assertions | NOT RUN |
| G4-AC-006 | Restart node trong mô phỏng: OFF, trước báo cáo mới UI UNKNOWN; retained state hợp lệ không bị nhầm với retained cmd (TC-024) | simulator + event trace | NOT RUN |
| G4-AC-007 | Xác minh quyền đúng/sai qua bộ kiểm tra allow/deny trên fixture local: sai định danh/home/topic thì bị từ chối, bridge không có quyền cửa; schema lọc dữ liệu sinh trắc học giả, payload quá cỡ và không ghi đè dữ liệu hợp lệ | assertions trên repo/test fixture | NOT RUN |
| G4-AC-008 | Token gateway có quyền tối thiểu, hết hạn/revoke bị từ chối, không có Admin key; không ghi members/audit hoặc home khác | emulator auth/RBAC assertions | NOT RUN |
| G4-AC-009 | Độ trễ end-to-end UI → UI p95 ≤ 3 s trong cấu hình mô phỏng đã ghi. Đề xuất ≥100 lệnh đo (chia lamp/fan, ON/OFF), dùng mốc browser monotonic, ghi p50/p95/max, lỗi/timeout và mẫu thô; không trộn số Phase 3 hay Pi. Báo rõ timeout, không loại bỏ để làm đẹp p95 | raw log + methodology | NOT RUN |
| G4-AC-010 | typecheck, lint, Functions build, Vitest, RTDB Rules, integration, E2E emulator & demo; DEF-P3-002 được đánh giá và ghi quyết định, không gắn PASS cho audit chưa chạy | logs và ma trận hồi quy | NOT RUN |
| G4-AC-011 | Pi LAN-only, RSS/CPU/nhiệt/soak, ESP32 thật round-trip, boot OFF, kiểm tra tín hiệu tải với bench đã được duyệt, sensor/presence/reconnect (SYS-FR-001…008, TC-024/050) | nhật ký Pi và ESP32, số đo bench | BLOCKED |
| G4-AC-012 | Không có APK/iOS, cloud/Blaze, remote unlock, biometric data, thay đổi ngoài repo hoặc phá vỡ UI freeze; đủ hồ sơ và kết quả truy vết được | diff + bằng chứng | NOT RUN |

**Plan approved; Gate 4 chưa được duyệt.** Kết quả thực thi và các phần BLOCKED được cập nhật trong reports/phase-4/.
