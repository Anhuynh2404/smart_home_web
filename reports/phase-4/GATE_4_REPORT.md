# Gate 4 — V0.5-dev: PENDING APPROVAL

**Phạm vi nghiệm thu hiện tại:** mô phỏng trên Windows + Firebase Local Emulator Suite + Mosquitto loopback. Không đánh dấu Gate 4 PASS. Quyết định hardware waiver nếu cần phải được An phê duyệt riêng.

- Python 27 test: PASS. RTDB Rules 9 test: PASS. Integration 9 test: PASS.
- Mosquitto cơ bản: PASS. 4 ACK qua simulator thật kết nối broker local: PASS.
- Luồng API toàn tuyến đèn/quạt: PASS (4/4 lệnh có ACK đúng và SUCCESS).
- 100 lệnh qua trình duyệt: PASS. Thành công 100/100 lệnh đã thử, mục tiêu 100; p95=1543 ms.
- Playwright Emulator hồi quy: FAIL (2/3 đạt; ca login hồi quy chưa đạt). DEF-P3-002: OPEN (9 moderate Functions, 0 high/critical; root 0).
- Pi/ESP32 thật, tải, LAN và tài nguyên: BLOCKED. Face/door integration ngoài phạm vi.

Hồ sơ: IMPLEMENTATION_REPORT.md, TEST_REPORT.md, DEFECT_REPORT.md, TRACEABILITY_MATRIX.md và evidence/. Dừng trước đóng Gate 4, không tự push/deploy hoặc mở Phase 5.
