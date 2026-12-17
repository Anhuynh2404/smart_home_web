# Phase 4: báo cáo triển khai (mô phỏng)

- Phạm vi: website và Firebase Local Emulator Suite, Python Cloud Bridge, Mosquitto loopback, simulator ESP32-C3. Không có thay đổi trên main, không push/tag Phase 4, không deploy cloud, không cấu hình router, không nạp hoặc điều khiển PCB và không sửa FaceEdge.
- Nhánh phase-4/esp32-mqtt-integration tạo từ main và fast-forward commit Gate 3 072ac07 chỉ trên nhánh mới. An đã duyệt PHASE_4_PLAN.md.
- Antigravity Gemini 4 Neon Medium triển khai bridge, simulator, provisioning, rules và test; rà lại bằng kiểm thử cục bộ. Backend gateway-only yêu cầu xác nhận runtime Emulator, project demo và Auth/RTDB loopback. Bridge chặn chuyển hướng HTTP và không dùng proxy hệ thống.
- Cloud Bridge có tách PUBACK/ACK, theo dõi state version, out-of-order ACK, mô phỏng reboot OFF, presence heartbeat/LWT, telemetry DHT/PIR, SQLite cho hàng đợi sự kiện. Không cấp quyền MQTT cửa hoặc Face. Chỉ payload hợp đồng hợp lệ mới đi qua. Thử tổng hợp được báo riêng; hành vi phần cứng chưa được đánh giá.
- Công cụ chuẩn bị Mosquitto và ACL demo trong deploy/mosquitto. 7-Zip được giải nén từ bộ MSI, Mosquitto 2.1.4 trích từ bộ đóng gói chính thức vào thư mục tạm, không cài Windows Service. CPython nhúng 3.13.17 và thư viện Python được dùng trong môi trường tạm (Python MSYS 3.14 thiếu wheel rpds-py).
- Bài thử browser ngắt toàn bộ đường HTTP không phải loopback và dùng tài khoản Auth Emulator giả; provisioning code, token, mật khẩu MQTT không nằm trong hồ sơ.
- DEF-P3-002: đánh giá lại vẫn 9 moderate ở Functions, root 0; không nâng cưỡng bức và không đưa lên staging.
