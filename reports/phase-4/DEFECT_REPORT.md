# Phase 4: defect và việc cần theo dõi

| ID | Trạng thái | Quan sát / điều kiện đóng |
| --- | --- | --- |
| DEF-P3-002 | OPEN | Audit local ngày 17/12: Functions 8 moderate, 0 high/critical; root 0. Tiếp tục xử lý trước cloud staging. |
| DEF-P4-001 | TRACKED | Build emulator dùng cấu hình demo/loopback, E2E Phase 3 chạy lại 3/3 trong phiên đã chạy nóng. Ca ADMIN đăng nhập đúng sau lần nhập sai từng timeout ở lượt cũ; chưa xác nhận lại cold start. |
| DEF-P4-002 | TRACKED | Một ca Auth/RBAC hồi quy ban đầu vượt giới hạn 30 giây trên máy Windows. Chạy lại đạt 9/9 với timeout của bộ test 60 giây; timeout nghiệp vụ không đổi. |
| DEF-P4-003 | TRACKED | Cấu hình ACL topic không chứng minh cấm MQTT RETAIN tại broker. Bridge và simulator đều có lớp bảo vệ ở ứng dụng; chưa tuyên bố broker cưỡng chế retention theo topic. |
| TEST-P4-PY-001 | VERIFIED FIX | Khôi phục đăng ký module simulator trước exec_module. unittest và pytest đều 12/12. |
| TEST-P4-DEMO-001 | VERIFIED FIX | Cập nhật bộ chọn nút English; vẫn kiểm tra kết quả sau reload. Playwright demo 13/13. |
| HW-P4-001 | BLOCKED | ESP32/Pi thật, port isolation LAN, số đo boot/tải, ngân sách tài nguyên, soak chưa chạy trong scope mô phỏng. Không waiver ngầm. |
| DOC-VER-12 | KNOWN | Check Phase 0 cấm thư mục production, không còn thích hợp cho repo sau Phase 3. Không dùng để thay kết quả kiểm thử Phase 4. |
