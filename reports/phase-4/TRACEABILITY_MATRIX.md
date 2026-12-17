# Phase 4: truy vết tiêu chí nghiệm thu

| ID | Trạng thái | Phạm vi xác minh và bằng chứng |
| --- | --- | --- |
| G4-AC-001 | PARTIAL | Môi trường demo ghim loopback, broker thật; smoke và kiểm tra cấu hình. |
| G4-AC-002 | PASS (UI); PASS (MQTT) | API toàn tuyến: PASS (4/4); browser: Thành công 100/100 lệnh đã thử, mục tiêu 100; p95=1543 ms. Smoke MQTT riêng ghi 4 ACK mô phỏng đèn/quạt. |
| G4-AC-003 | PARTIAL | Đã thấy DHT22 hợp lệ qua MQTT thật đến harness; log test Python kiểm tra validator. Chưa coi toàn bộ kịch bản DHT INVALID/PIR → UI là PASS. |
| G4-AC-004 | PARTIAL | Có code và kiểm tra logic presence/auth; toàn bộ LWT/offline/fail-fast qua stack thật chưa nghiệm thu. |
| G4-AC-005 | PARTIAL | Kiểm thử Python lifecycle/expiry/dedup và legacy backend; chưa coi các tình huống này đã chạy end-to-end mới. |
| G4-AC-006 | PARTIAL | Boot OFF quan sát qua MQTT simulator; UI UNKNOWN thời điểm khởi động và việc đo chân MOSFET chưa xác minh đầy đủ. |
| G4-AC-007 | PARTIAL | Smoke xác thực/ACL cơ bản và Python validation; chưa xác nhận ACL broker cưỡng chế cấm retain cmd. |
| G4-AC-008 | PASS | Auth integration: cấp code, đổi custom token, refresh/revoke và phép ghi đúng quyền; Rules PASS. |
| G4-AC-009 | PASS | Thành công 100/100 lệnh đã thử, mục tiêu 100; p95=1543 ms. Chỉ là Windows local + simulator, không đại diện cho phần cứng. |
| G4-AC-010 | PARTIAL | Vitest PASS, demo E2E PASS, Emulator E2E FAIL, Rules PASS, Integration PASS; DEF-P3-002 vẫn mở. |
| G4-AC-011 | BLOCKED | Pi/ESP32, tải thật, LAN và soak chưa được kiểm thử (scope mô phỏng). |
| G4-AC-012 | PARTIAL | Không deploy/cloud/Blaze/firmware/FaceEdge, không thay đổi UI; còn các phần test chưa đủ bằng chứng. |

PARTIAL là nhãn tổng hợp tiêu chí nhiều bước; từng test theo repo chỉ dùng PASS, FAIL, NOT RUN, BLOCKED.
