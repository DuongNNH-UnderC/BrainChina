# BrainChina

Website học từ vựng tiếng Trung. Giai đoạn đầu chạy local với React, Express và MySQL.

## Chức năng hiện có

- Từ điển hỗ trợ thêm, sửa, xóa mềm, tìm kiếm và lọc từ đến hạn.
- Luyện tập có trắc nghiệm và tự nhập theo hai chiều Trung–Việt/Việt–Trung; câu trả lời cập nhật lịch ôn Leitner.
- Dashboard theo dõi số từ, từ đến hạn, từ đã nhớ, độ chính xác, chuỗi ngày học và biểu đồ 30 ngày.

## Yêu cầu

- Node.js 26 LTS và npm.
- MySQL 8 đang chạy trên máy.

## Thiết lập local

1. Tạo database và tài khoản riêng cho ứng dụng trong MySQL. Không dùng tài khoản `root` cho ứng dụng:

   ```sql
   CREATE DATABASE chinese_learning
     CHARACTER SET utf8mb4
     COLLATE utf8mb4_unicode_ci;
   CREATE DATABASE chinese_learning_shadow
     CHARACTER SET utf8mb4
     COLLATE utf8mb4_unicode_ci;
   CREATE USER 'chinese_app'@'127.0.0.1' IDENTIFIED BY 'REPLACE_WITH_A_LOCAL_PASSWORD';
   GRANT ALL PRIVILEGES ON chinese_learning.* TO 'chinese_app'@'127.0.0.1';
   GRANT ALL PRIVILEGES ON chinese_learning_shadow.* TO 'chinese_app'@'127.0.0.1';
   ```

   Mở MySQL client bằng PowerShell để được hỏi mật khẩu; không đặt mật khẩu trong câu lệnh:

   ```powershell
   & 'C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe' -u root -p
   ```

2. Sao chép `.env.example` thành `.env`, rồi thay `DATABASE_URL` và `SHADOW_DATABASE_URL` bằng thông tin tài khoản local vừa tạo. Hai URL dùng cùng tài khoản nhưng trỏ tới hai database riêng. Prisma có thể xóa/tạo lại bảng trong shadow database khi tạo migration; không trỏ shadow URL vào database chính hoặc database có dữ liệu cần giữ.
3. Tạo `SESSION_SECRET` ngẫu nhiên bằng lệnh `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` và chỉ lưu giá trị đó trong `.env`. Không commit/chia sẻ nội dung file này.
4. Cài dependencies:

   ```powershell
   npm install
   ```

5. Tạo Prisma Client và áp dụng migration:

   ```powershell
   npm run db:generate
   npm run db:migrate
   ```

   `db:migrate` dùng Prisma Migrate ở chế độ phát triển và cần quyền trên database shadow riêng.

6. Chạy client và server ở hai terminal riêng:

   ```powershell
   npm run dev:client
   npm run dev:server
   ```

Đăng ký và đăng nhập khả dụng tại giao diện web. Phiên đăng nhập được lưu phía server trong MySQL; cookie trình duyệt là `httpOnly`, `SameSite=Lax`. Database local và database shadow phải là hai schema riêng.

## Dữ liệu mẫu (tùy chọn)

Sau khi đã đăng ký tài khoản, có thể yêu cầu thêm 20 từ mẫu vào tài khoản đó bằng lệnh (thay `your_username` bằng tên đăng nhập đã đăng ký):

```powershell
npm run db:seed --workspace server -- your_username
```

Lệnh chỉ thêm các cặp chữ Hán và pinyin chưa có; từ hiện có không bị sửa hoặc xóa. Seed không tự chạy khi khởi động ứng dụng.

## Kiểm tra

```powershell
npm test
npm run typecheck
npm run lint
npm run build
npm run format:check
```

Server khởi động sau khi kết nối được database. Các migrations không tự xóa hoặc reset dữ liệu.
