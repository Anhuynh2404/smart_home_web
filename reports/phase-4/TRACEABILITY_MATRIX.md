# Phase 4: truy vết tiêu chí nghiệm thu

| ID | Trạng thái | Phạm vi xác minh và bằng chứng |
| --- | --- | --- |
| G4-AC-001 | PARTIAL | Môi trường demo ghim loopback, broker thật; smoke và kiểm tra cấu hình. |
| G4-AC-002 | PASS (UI); PASS (MQTT) | Lượt mô phỏng 14:06–14:15: API 4/4 đúng ACK, browser 100/100 và smoke MQTT 4 ACK. |
| G4-AC-003 | PARTIAL | Đã thấy DHT22 hợp lệ qua MQTT thật đến harness; log test Python kiểm tra validator. Chưa coi toàn bộ kịch bản DHT INVALID/PIR → UI là PASS. |
| G4-AC-004 | PARTIAL | Có code và kiểm tra logic presence/auth; toàn bộ LWT/offline/fail-fast qua stack thật chưa nghiệm thu. |
| G4-AC-005 | PARTIAL | Kiểm thử Python lifecycle/expiry/dedup và legacy backend; chưa coi các tình huống này đã chạy end-to-end mới. |
| G4-AC-006 | PARTIAL | Boot OFF quan sát qua MQTT simulator; UI UNKNOWN thời điểm khởi động và việc đo chân MOSFET chưa xác minh đầy đủ. |
| G4-AC-007 | PARTIAL | Smoke xác thực/ACL cơ bản và Python validation; chưa xác nhận ACL broker cưỡng chế cấm retain cmd. |
| G4-AC-008 | PASS | Auth integration: cấp code, đổi custom token, refresh/revoke và phép ghi đúng quyền; Rules PASS. |
| G4-AC-009 | PASS | Lượt 14:06–14:15: browser 100/100, p95 357 ms, max 577 ms, 0 timeout; Windows local + simulator, không đại diện cho phần cứng. |
| G4-AC-010 | PARTIAL | Xác nhận cuối: Python 12/12 trên cả hai runner, demo 13/13. Lượt trước: build/lint/typecheck, Vitest 49/49, Rules 9/9, integration 9/9, Emulator E2E 3/3 trong phiên đã chạy nóng. Cold start chưa tái xác nhận; DEF-P3-002 vẫn mở. |
| G4-AC-011 | BLOCKED | Pi/ESP32, tải thật, LAN và soak chưa được kiểm thử (scope mô phỏng). |
| G4-AC-012 | PARTIAL | Không deploy/cloud/Blaze/firmware/FaceEdge, không thay đổi UI; còn các phần test chưa đủ bằng chứng. |

PARTIAL là nhãn tổng hợp tiêu chí nhiều bước; từng test theo repo chỉ dùng PASS, FAIL, NOT RUN, BLOCKED.
