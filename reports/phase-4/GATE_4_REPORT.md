# Gate 4 — V0.5-dev: AUTHORIZED WITH WAIVER (Simulation-Only)

**Phê duyệt của An:** Đã duyệt ngày **2026-12-17** theo trạng thái **`AUTHORIZED WITH WAIVER`** cho phần mô phỏng đã xác minh trên nhánh `phase-4/esp32-mqtt-integration` (Windows, Firebase Local Emulator Suite và Mosquitto chỉ nghe `127.0.0.1`). **Không phải nghiệm thu phần cứng và không cấp phép deploy cloud/Blaze hay push remote.** Lượt xác nhận cuối 17/12/2026 xác minh các bản sửa test trên nền `d8b5a21`, không thay đổi runtime so với lượt mô phỏng trước.

| Hạng mục | Kết quả | Bằng chứng |
| --- | --- | --- |
| Python, xác nhận cuối | PASS: unittest 12/12, pytest 12/12; không skip. 16 schema hợp lệ được kiểm tra bằng subtest, không tính thành 16 test độc lập. | [unittest](evidence/final-unittest.log), [pytest](evidence/final-pytest.log) |
| Build demo và Playwright demo, xác nhận cuối | PASS: 13/13, Phase 1 4/4 + Phase 2.1 9/9. Ca VI/EN kiểm tra cả đổi ngôn ngữ và giữ sau reload. | [build](evidence/final-build-demo.log), [Playwright](evidence/final-demo.log) |
| Hồi quy và Firebase Local Emulator, lượt 14:06–14:15 | Typecheck, lint và Functions build PASS; Vitest 49/49, RTDB Rules 9/9, integration/gateway auth 9/9, Playwright Emulator 3/3. | [build/Vitest](evidence/recheck-static.log), [Rules](evidence/recheck-rules.log), [integration](evidence/recheck-integration.log), [E2E](evidence/recheck-emulator-ui.log) |
| Luồng đèn/quạt, lượt 14:06–14:15 (không đo lại ở lượt cuối) | API 4/4 đúng ACK; trình duyệt 100/100 (50 đèn + 50 quạt), p50 274 ms, p95 357 ms, max 577 ms và không timeout, đạt ngưỡng p95 ≤ 3 s. | [API](evidence/recheck-api-roundtrip-metrics.json), [Browser](evidence/recheck-browser-roundtrip-metrics.json) |
| Pi 3B, ESP32-C3, tải thật, boot OFF vật lý, điều kiện LAN và soak | **BLOCKED**. Không có bằng chứng thiết bị thật và không có waiver. | HW-P4-001 / G4-AC-011 |

**Giới hạn khi duyệt:** Hai lỗi kiểm thử đã sửa đều xác nhận PASS. Ca đăng nhập Emulator từng timeout ở lượt cũ, đã PASS ở phiên đã chạy nóng; cold start chưa tái xác nhận. Còn các tiêu chí mô phỏng PARTIAL trong [ma trận](TRACEABILITY_MATRIX.md), gồm sensor/presence và các tình huống lỗi toàn tuyến chưa kiểm đủ, cũng như việc broker chặn RETAIN theo topic chưa chứng minh. DEF-P3-002 còn mở: audit mới nhất ghi Functions 8 moderate, 0 high/critical; không dùng hồ sơ này để duyệt cloud deployment.

**Phạm vi Waiver đã ghi nhận (2026-12-17):**
- **Phần cứng thật (`G4-AC-011` / `HW-P4-001`):** Giữ nguyên trạng thái **`BLOCKED`** (Pi 3B, ESP32-C3, tải thật, boot OFF vật lý, LAN-only thật và soak 1h/24h); không coi kết quả mô phỏng là bằng chứng phần cứng.
- **Các mục mô phỏng `PARTIAL` trong [ma trận](TRACEABILITY_MATRIX.md):** Một số kịch bản sensor/presence & lỗi toàn tuyến qua broker thật, chứng minh broker chặn `RETAIN` theo từng topic, và tái xác nhận cold start của ca đăng nhập Emulator được theo dõi tiếp ở bước bench/Phase kế tiếp.
- **`DEF-P3-002` vẫn mở:** Audit mới nhất ghi `functions/` 8 moderate, 0 high/critical; không dùng hồ sơ này để duyệt cloud/Blaze deployment.
- **Kiểm soát phát hành:** Chưa merge `main`, chưa `git push`, chưa deploy cloud, chưa bắt đầu triển khai phần cứng hay Phase 5 cho đến khi An chọn và duyệt kế hoạch bước tiếp theo. Xem [kết quả test](TEST_REPORT.md), [defects](DEFECT_REPORT.md), [triển khai](IMPLEMENTATION_REPORT.md), [truy vết](TRACEABILITY_MATRIX.md) và [snapshot lượt cuối](evidence/final-verification-summary.json).
