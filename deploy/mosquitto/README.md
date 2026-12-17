# Môi trường Mosquitto Phase 4 (mô phỏng)

- Dùng bản phát hành Eclipse Mosquitto chính thức. Không chạy dịch vụ Windows, không sửa firewall, router hay cấu hình mạng. Script only binds IPv4 loopback.
- Tạo password_file tạm bằng mosquitto_passwd, hai principal: sim-gateway và sim-node. Dùng mật khẩu ngẫu nhiên riêng cho mỗi lần chạy, không đưa vào Git, báo cáo hoặc ảnh chụp.
- Chạy prepare_loopback.py với --runtime-dir trỏ tới thư mục tạm mới, --password-file ngoài repo, --home/--node/--gateway trùng fixture; tùy chọn --broker để chạy broker ở foreground.
- ACL cố định theo node: gateway ghi cmd và đọc dữ liệu node; simulator đọc cmd và ghi đúng các kênh dữ liệu. Không có quyền topic cửa/khuôn mặt, anonymous, hoặc wildcard vào home khác. Message payload cần validator của Cloud Bridge.
- Lưu ý: ACL Mosquitto theo topic không tự chứng minh đã cấm cờ retain trên cmd. Bridge phải publish retain=false, simulator phải bác bản retained, và bài kiểm tra phải xác minh hành vi trong runtime thật trước khi ghi PASS. Không thử LAN/Pi trong môi trường này.
