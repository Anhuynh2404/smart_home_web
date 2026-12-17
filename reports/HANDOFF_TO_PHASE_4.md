# Báo cáo Tiến độ Dự án & Yêu cầu Bàn giao Phase 4 (`smart_home_web`)

**Ngày lập:** 2026-12-17  
**Phiên bản hiện tại:** `V0.4-dev` (Phase 3 hoàn tất kỹ thuật — Gate 3 đang `PENDING APPROVAL`)  
**Nhánh Git:** `main` @ `0335b93` (đã merge PR #7 từ `phase-3/firebase-backend-integration`; tag Git mới nhất: `V0.3-dev`, chưa gắn tag `V0.4-dev`)  
**Workspace:** `d:\anhc_ws\SmartHome_Ws\smart_home_web`

---

## Phần 1: Báo cáo Tiến độ Hiện tại của Website

### 1.1. Tổng quan tiến độ theo lộ trình 10 Phase (`docs/MASTER_SPEC.md` §12)

| Phase | Phiên bản | Phạm vi chính | Trạng thái | Bằng chứng chính |
|---|---|---|---|---|
| **Phase 0** | `V0.1.1-dev` | Hệ thống 10 tài liệu đặc tả & kiểm tra nhất quán | **CLOSED / PASS** | `reports/phase-0/GATE_0_CLOSURE.md` |
| **Phase 1** | `V0.2-dev` | UI Design System, App Shell, i18n (`vi`/`en`), Light/Dark, `contracts/` JSON Schemas, `DataProvider` interface | **TRANSITIONED (WITH WAIVER)** | `reports/phase-1/GATE_1_REPORT.md` |
| **Phase 2 / 2.2** | `V0.3.3-dev` | Đủ 15 routes / 12 module trên Mock Data, UI Redesign + Polish, zero vulnerabilities ở frontend | **CLOSED / PASS** | `reports/phase-2/GATE_2_REPORT.md` |
| **Phase 3** | `V0.4-dev` | Tích hợp Firebase Backend thật trên **Local Emulator Suite** (Auth, RTDB Rules, 14 Cloud Functions v2, `FirebaseDataProvider`, `MockIotGateway` 16 kịch bản) | **DONE (Kỹ thuật) — GATE 3 `PENDING APPROVAL`** | `reports/phase-3/GATE_3_REPORT.md` |
| **Phase 4** | `V0.5-dev` | Tích hợp ESP32 & MQTT (IoT Gateway Cloud Bridge, Mosquitto LAN hardening, kiểm thử round-trip) | **CHƯA BẮT ĐẦU** *(Chờ đóng Gate 3 & duyệt ADR)* | `docs/MASTER_SPEC.md` §12 |
| **Phase 5 → 9** | `V0.6-dev` → `V1.0` | Pi & Face Integration → Security & User Mgmt → Automation → System Test → Deploy & Release | **CHƯA BẮT ĐẦU** | `docs/MASTER_SPEC.md` §12 |

### 1.2. Những hạng mục đã hoàn thành & xác minh thực tế (tính đến `V0.4-dev`)

Theo `reports/phase-3/IMPLEMENTATION_REPORT.md`, `reports/phase-3/TEST_REPORT.md` và `reports/phase-3/API_COVERAGE_MATRIX.md`:

- **Frontend Website (`src/`):**
  - Hoàn thiện 15 routes (`Login`, `Forgot Password`, `Overview`, `Devices`, `Device Detail`, `Environment`, `Security`, `Faces`, `Access`, `Users`, `Automation`, `Notifications`, `Diagnostics`, `Logs`, `Settings`) với UI Design Freeze (`Be Vietnam Pro`, `#1A4D43` / `#587A75` / `#F3F5F7`, Bento Grid 3 hàng, `SlidePowerSwitch`).
  - Tách biệt sạch `MockDataProvider` (`src/mocks/`) và `FirebaseDataProvider` / `FirebaseFaceServiceProvider`, kiểm soát bằng ESLint boundary rules và chặn build production dùng mock (`MOCK_PROD_ISO_EXIT=1`).
- **Backend Firebase trên Local Emulator (`functions/`, `database.rules.json`):**
  - `14` Cloud Functions v2 đã biên dịch và chạy thực tế trên Emulator (`demo-smart-home-iot`: Auth `9099`, RTDB `9000`, Functions `5001`).
  - **RBAC chuẩn backend (`ADMIN` / `MEMBER` / `VIEWER`)** kèm giao dịch bảo vệ last-ADMIN.
  - **RTDB Security Rules deny-by-default**: cô lập cross-home, cấm client ghi audit logs, chống spoofing, chặn hoàn toàn dữ liệu sinh trắc học (`image`, `photo`, `embedding`, `vector`, `template`, `faceData`) và cấm điều khiển mở khóa cửa từ xa.
  - **Command Lifecycle (`ADR-016` / `ADR-017`):** TTL `15s`, `ackDeadline` `10s`, idempotency (`clientRequestId`), fail-fast khi thiết bị `OFFLINE`, xử lý timeout/late-ack.
- **Mock IoT Gateway (`tools/mock-gateway/index.ts`):** Hỗ trợ 16 kịch bản mô phỏng phần cứng cục bộ.
- **Kết quả kiểm thử thực tế (`13/13` tiêu chí Gate 3 `PASS`):**
  - `npm run typecheck`, `npm run lint` (`0` errors, `0` warnings), `npm --prefix functions run build`: **PASS**.
  - Unit / Component / Contract (Vitest): **49/49 PASS**.
  - RTDB Security Rules (`npm run test:rules`): **6/6 PASS**.
  - Backend Integration (`npm run test:integration`): **8/8 PASS**.
  - Playwright E2E trên Emulator (`npm run test:e2e:emulator`, gồm đồng bộ realtime giữa 2 phiên trình duyệt độc lập): **3/3 PASS**.
  - Playwright E2E Regression Demo (`phase2_verification.spec.ts`): **9/9 PASS**.
  - Độ trễ lệnh cục bộ trên Emulator (`10` mẫu): `p95 = 142 ms` (mục tiêu `ADR-016`: `≤ 3000 ms`, chỉ áp dụng cho môi trường Emulator, không đại diện cho phần cứng thật).
  - Security Audit: Root frontend **0 lỗ hổng**.

### 1.3. Hạng mục tồn đọng, rủi ro & điều kiện cần chốt trước Phase 4

1. **Thủ tục đóng Gate 3 (`V0.4-dev`):**
   - `reports/phase-3/GATE_3_REPORT.md` đang ở `PENDING APPROVAL` (cần người dùng xác nhận chính thức, cập nhật trạng thái đóng Gate 3 trong `docs/MASTER_SPEC.md`, `AGENTS.md`, tạo `CHANGELOG.md` và gắn tag `V0.4-dev`).
2. **Defect đang mở:**
   - `DEF-P3-002` *(S3 – Moderate)*: `functions/package.json` có 9 moderate transitive advisories từ `firebase-admin` / `firebase-functions` (0 critical, 0 high; hiện chỉ chạy Local Emulator, cần cập nhật trước khi deploy cloud staging).
3. **Các ADR còn `PROPOSED` cần duyệt trước/trong Phase 4:**
   - `ADR-007`: Mosquitto MQTT broker chạy LAN-only trên Raspberry Pi.
   - `ADR-008`: Ngân sách tài nguyên Raspberry Pi 3B (1 GB RAM dùng chung).
   - `ADR-009`: Kiến trúc IoT Gateway (1 dịch vụ Python gồm `Cloud Bridge` / `Access Controller` / `Face Adapter`, chạy systemd non-root).
   - `ADR-010`: Cơ chế xác thực Gateway với Firebase (Custom Token qua provisioning code thay vì đặt Admin SDK key lên Pi).
   - `ADR-018`: Trạng thái khởi động thiết bị (ESP32 boot `OFF` an toàn cho MOSFET, publish retained state; Website hiển thị `UNKNOWN` tới khi nhận báo cáo).
4. **Rủi ro phần cứng / phụ thuộc ngoài:**
   - `ISSUE-02` / `ISSUE-08`: Phần cứng khóa cửa & cảm biến trạng thái cửa (`ADR-005`, `ADR-006`) và cơ chế thoát hiểm cơ học chưa chốt (chặn Phase 5, chưa chặn Phase 4 điều khiển đèn/quạt/cảm biến).
   - `ISSUE-03` / `ISSUE-04`: Module nhận diện khuôn mặt `FaceEdge_WS/face-edge` (repo ngoài, **không sửa từ repo này**) vẫn ở Phase 0 và cần hooks `DEP-02` trước Phase 5.
   - `ADR-002`: Chưa bật Blaze billing / chưa deploy Firebase Cloud (vẫn chạy Local Emulator cho đến khi người dùng phê duyệt rõ ràng).

---

## Phần 2: Yêu cầu Bàn giao cho Dot (ChatGPT) để Tiếp tục Triển khai

> **Hướng dẫn sử dụng:** Copy toàn bộ nội dung trong khối dưới đây (hoặc trỏ trực tiếp Dot đọc file `reports/HANDOFF_TO_PHASE_4.md`) để Dot tiếp quản và điều phối triển khai tiếp bằng **Antigravity**.

```markdown
# YÊU CẦU TIẾP QUẢN & TRIỂN KHAI TIẾP DỰ ÁN `smart_home_web`

Bạn (Dot) đang tiếp quản điều phối dự án **Smart Home IoT Management Website** tại workspace:
`d:\anhc_ws\SmartHome_Ws\smart_home_web` (OS: Windows / PowerShell 5.1 — lưu ý không dùng `&&`, dùng `;` và kiểm tra `$LASTEXITCODE`).

## 1. Cách thức thực thi bắt buộc: Sử dụng Antigravity với Model hợp lý
Hãy sử dụng **Antigravity** để trực tiếp đọc mã nguồn, lập kế hoạch, triển khai code, cấu hình và chạy kiểm thử trong workspace, đồng thời **chọn Model hợp lý theo độ phức tạp của từng loại công việc** để tối ưu chất lượng và chi phí/tốc độ:
- **Model mạnh / suy luận sâu (High-reasoning / Pro / flagship):** Dùng cho các bước thiết kế kiến trúc Phase 4 (`PHASE_4_PLAN.md`), phân tích giao thức `MQTT_PROTOCOL.md`, thiết kế bảo mật Mosquitto ACL + xác thực Gateway (`ADR-010`), xử lý cạnh tranh/trạng thái lệnh (`ADR-016`/`ADR-017`), và rà soát Gate 4.
- **Model cân bằng (Medium / Standard):** Dùng cho triển khai code chính (IoT Gateway Cloud Bridge, tích hợp RTDB ↔ MQTT, viết bộ test integration/E2E, xử lý bug).
- **Model nhanh / nhẹ (Fast / Lite):** Dùng cho các tác vụ đơn giản hoặc lặp lại (cập nhật `CHANGELOG.md`, chuẩn hóa tài liệu/báo cáo markdown, kiểm tra lint/format, chạy lại regression suite và tổng hợp log).

## 2. Tài liệu bắt buộc phải đọc trước khi hành động
Yêu cầu Antigravity đọc theo thứ tự ưu tiên sau (nếu xung đột, tài liệu cấp cao hơn quyết định):
1. `AGENTS.md` (luật làm việc bắt buộc — tuyệt đối tuân thủ)
2. `docs/MASTER_SPEC.md` (hợp đồng tổng thể, ADR, Roadmap §12, Open Issues)
3. `docs/SECURITY_SPEC.md`
4. `docs/MQTT_PROTOCOL.md`, `docs/API_CONTRACT.md`, `docs/DATABASE_SCHEMA.md`
5. `docs/SYSTEM_ARCHITECTURE.md`, `docs/WEBSITE_SPEC.md`, `docs/TEST_PLAN.md`
6. `reports/phase-3/GATE_3_REPORT.md`, `reports/phase-3/IMPLEMENTATION_REPORT.md`, `reports/phase-3/TEST_REPORT.md`, `reports/phase-3/DEFECT_REPORT.md`

## 3. Trạng thái hiện tại của dự án (Baseline)
- Nhánh `main` đang ở commit `0335b93` (đã merge PR #7 của Phase 3 `V0.4-dev`).
- **Phase 0 (`V0.1.1-dev`)**, **Phase 1 (`V0.2-dev`)**, **Phase 2 / 2.2 (`V0.3.3-dev`)**: đã hoàn thành & qua gate.
- **Phase 3 (`V0.4-dev` — Firebase Backend trên Local Emulator Suite)**: đã hoàn tất 100% kỹ thuật (`13/13` tiêu chí Gate 3 PASS, 49/49 Vitest, 6/6 RTDB Rules, 8/8 Integration, 3/3 Emulator E2E, 9/9 Demo E2E, root `npm audit` 0 vuln).
- **Trạng thái Gate 3:** Đang ở `PENDING APPROVAL` (chưa ghi nhận closure, chưa gắn tag `V0.4-dev`, chưa tạo `CHANGELOG.md`).
- **Defect mở duy nhất:** `DEF-P3-002` (S3 Moderate — 9 transitive advisories trong `functions/package.json`, chưa deploy cloud).

## 4. Các nguyên tắc bất biến (Hard Guardrails — KHÔNG ĐƯỢC VI PHẠM)
- **Giao tiếp bằng tiếng Việt**; source code, tên biến, kiến trúc dùng tiếng Anh chuẩn.
- **Chỉ làm WEBSITE + Backend/Gateway trong repo `smart_home_web`**. KHÔNG viết code Android/iOS (`ANDROID_SPEC.md` là DEFERRED).
- **KHÔNG sửa/xóa repo ngoài** `D:\anhc_ws\SmartHome_Ws\FaceEdge_WS\face-edge\`.
- **KHÔNG bật Firebase Blaze billing / KHÔNG deploy cloud thật** nếu chưa có sự đồng ý rõ ràng của tôi (`ADR-002`).
- **KHÔNG có tính năng mở khóa cửa từ xa (Remote Door Unlock)** ở API, UI, Automation hay MQTT.
- **Biometric Privacy:** Tuyệt đối không upload/lưu/truyền ảnh khuôn mặt, embedding, vector, template lên Firebase, MQTT, logs hay notifications.
- **State Honesty:** Luôn tách `desiredState` và `reportedState`; chỉ báo `SUCCESS` khi có ACK hợp lệ từ thiết bị/gateway; tôn trọng TTL `15s` / `ackDeadline` `10s` (`ADR-016`) và offline fail-fast (`ADR-017`).
- **UI Design Freeze:** Không phá vỡ thiết kế UI đã chốt ở Phase 2.2 (font `Be Vietnam Pro`, palette `#1A4D43`/`#587A75`/`#F3F5F7`, layout Overview Bento Grid, `SlidePowerSwitch`).
- **Không bịa kết quả test/metrics:** Mọi bài kiểm thử chưa chạy phải ghi `NOT RUN`, kiểm thử thiếu phần cứng thật phải ghi `BLOCKED`.
- **Làm từng Phase một:** Lập kế hoạch → chờ tôi duyệt → thực thi trên nhánh `phase-4/<topic>` → chạy test có bằng chứng trong `reports/phase-4/` → báo cáo tiếng Việt → **DỪNG ở Gate 4 chờ duyệt**.

## 5. Công việc tiếp theo cần thực hiện (theo đúng thứ tự)

### Bước 1: Đóng Gate 3 (`V0.4-dev`) — thực hiện ngay sau khi tôi xác nhận duyệt Gate 3
- Cho Antigravity kiểm tra nhanh trạng thái repo (`git status`, các file báo cáo Phase 3).
- Hỏi tôi xác nhận chính thức:
  1. Phê duyệt đóng **Gate 3 (`V0.4-dev`)** để cập nhật `reports/phase-3/GATE_3_REPORT.md`, `docs/MASTER_SPEC.md`, `AGENTS.md`, tạo `CHANGELOG.md` và gắn tag `V0.4-dev`.
  2. Phê duyệt các ADR cần thiết cho **Phase 4 (`V0.5-dev`)**: `ADR-007` (Mosquitto LAN-only trên Pi), `ADR-008` (Pi 3B resource budget), `ADR-009` (IoT Gateway Python service), `ADR-010` (Gateway auth bằng custom token vs local emulator), `ADR-018` (ESP32 boot OFF + website hiển thị UNKNOWN tới khi có reportedState).
  3. Xác nhận tình trạng phần cứng hiện có của tôi (đã có sẵn **Raspberry Pi + Mosquitto + ESP32-C3 thật** để test thực tế chưa, hay Phase 4 sẽ chạy trên **Mosquitto local + ESP32 MQTT simulator** trước rồi đánh dấu các test phần cứng thật là `BLOCKED` cho tới khi cắm mạch).

### Bước 2: Lập kế hoạch chi tiết Phase 4 (`docs/PHASE_4_PLAN.md`) và chờ tôi duyệt
Sau khi có câu trả lời ở Bước 1, dùng Antigravity (model suy luận sâu) lập `docs/PHASE_4_PLAN.md` bao gồm:
- Kiến trúc & cấu trúc mã nguồn **IoT Gateway Cloud Bridge** (thay thế `tools/mock-gateway` bằng bridge thật kết nối Firebase RTDB ↔ Mosquitto MQTT theo đúng `docs/MQTT_PROTOCOL.md` và `contracts/schemas/`).
- Cấu hình **Mosquitto Broker hardening** (LAN-only, không expose public, auth + ACL chặt theo topic/deviceId, cấu hình LWT cho trạng thái `ONLINE`/`OFFLINE`).
- Kịch bản kiểm thử **Phase 4** đầy đủ:
  - Round-trip điều khiển thiết bị (`lamp`, `fan`, `ac`): Website → Cloud Functions → RTDB → Gateway Bridge → MQTT → ESP32 (hoặc ESP32 MQTT simulator) → ACK → RTDB → Website.
  - Telemetry cảm biến (`temperature`, `humidity`, `gas`, `light`) qua MQTT → Gateway → RTDB → Website.
  - LWT mất kết nối đột ngột → `OFFLINE` → fail-fast command (`ADR-017`).
  - Xử lý lệnh trùng (`idempotency`), lệnh hết hạn (`15s TTL`), lệnh trễ (`late ack`), thiết bị khởi động lại (`ADR-018`).
  - Kiểm tra bảo mật broker (ACL chặn truy cập trái phép, chặn topic cửa trái phép, chặn payload sinh trắc học) và đo độ trễ end-to-end thực tế.
- Kế hoạch xử lý hoặc đánh giá lại `DEF-P3-002` (`functions/` moderate advisories).
- Bộ tiêu chí chấp nhận **Gate 4 (`G4-AC-001`...)** rõ ràng.

### Bước 3: Triển khai & Nghiệm thu Phase 4 (`V0.5-dev`) (chỉ sau khi tôi duyệt `PHASE_4_PLAN.md`)
- Tạo nhánh `phase-4/esp32-mqtt-integration` từ `main`.
- Triển khai bằng Antigravity theo từng milestone (phân bổ model phù hợp từng bước), giữ toàn bộ regression test của Phase 1–3 (`Vitest`, `Rules`, `Integration`, `Playwright`) đều PASS.
- Ghi đầy đủ bằng chứng vào `reports/phase-4/` (`IMPLEMENTATION_REPORT.md`, `TEST_REPORT.md`, `DEFECT_REPORT.md`, `TRACEABILITY_MATRIX.md`, `GATE_4_REPORT.md` với trạng thái `PENDING APPROVAL`, và log/metrics đo thật trong `reports/phase-4/evidence/`).
- Báo cáo tổng kết bằng tiếng Việt và **DỪNG lại chờ tôi duyệt Gate 4**.

---
**Hành động đầu tiên của bạn ngay bây giờ:** Dùng Antigravity đọc các tài liệu ở Mục 2, xác nhận ngắn gọn đã nắm rõ trạng thái hiện tại, nêu rõ kế hoạch chọn Model cho từng giai đoạn, và đặt câu hỏi xác nhận ở **Bước 1** để tôi phê duyệt trước khi chỉnh sửa bất kỳ file nào.
```
