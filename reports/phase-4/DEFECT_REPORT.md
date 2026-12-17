# Phase 4: defect và việc cần theo dõi

| ID | Trạng thái | Quan sát / điều kiện đóng |
| --- | --- | --- |
| DEF-P3-002 | OPEN | Các package Functions vẫn có 9 advisory moderate, không high/critical theo kiểm tra npm Registry trong lần này. Theo dõi và xử lý trước cloud staging. |
| DEF-P4-001 | TRACKED | Frontend build emulator cần biến môi trường mô phỏng rõ ràng. Hồi quy Playwright ban đầu thất bại 3/3 khi chỉ build bằng --mode emulator mà chưa có các biến trong .env.emulator.example. Rebuild với project demo/loopback và bộ browser Phase 4 đã đạt 100/100. Bộ hồi quy cũ sau cấu hình lại đạt 2/3; ca ADMIN login sau mật khẩu sai còn timeout, không đổi frontend hoặc nới bài test. |
| DEF-P4-002 | TRACKED | Một ca Auth/RBAC hồi quy ban đầu vượt giới hạn 30 giây trên máy Windows. Chạy lại đạt 9/9 với timeout của bộ test 60 giây; timeout nghiệp vụ không đổi. |
| DEF-P4-003 | TRACKED | Cấu hình ACL topic không chứng minh cấm MQTT RETAIN tại broker. Bridge và simulator đều có lớp bảo vệ ở ứng dụng; chưa tuyên bố broker cưỡng chế retention theo topic. |
| HW-P4-001 | BLOCKED | ESP32/Pi thật, port isolation LAN, số đo boot/tải, ngân sách tài nguyên, soak chưa chạy trong scope mô phỏng. Không waiver ngầm. |
| DOC-VER-12 | KNOWN | Check Phase 0 cấm thư mục production, không còn thích hợp cho repo sau Phase 3. Không dùng để thay kết quả kiểm thử Phase 4. |
