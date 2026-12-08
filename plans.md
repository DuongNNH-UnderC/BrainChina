# Kế hoạch phát triển

## Mục tiêu MVP

Tạo một ứng dụng cá nhân có thể quản lý từ vựng, luyện tập trên chính kho từ đó, lưu kết quả và giúp người dùng biết từ nào cần ôn.

Chi tiết quyết định sản phẩm, quy tắc luyện tập, lịch ôn, chỉ số và mô hình dữ liệu nằm trong `agents.md`. File này chỉ theo dõi thứ tự và tiêu chí hoàn tất.

## Quy ước kế hoạch

- Thực hiện tuần tự theo giai đoạn; không xây tính năng của giai đoạn sau khi chưa xong giai đoạn trước.
- Trước mỗi giai đoạn, rà lại yêu cầu và cấu trúc dự án hiện tại.
- Với từng chức năng, viết/chỉnh kiểm thử khi triển khai, chạy kiểm thử đó và xác nhận tiêu chí chấp nhận trước khi chuyển sang chức năng tiếp theo.
- Chỉ đánh dấu `[x]` giai đoạn hoàn tất sau khi các kiểm thử của giai đoạn đạt. Ghi rõ lệnh đã chạy, kết quả và kiểm tra thủ công chưa thực hiện ngay dưới giai đoạn đó (mục "Nhật ký").
- Kết thúc mỗi giai đoạn, dừng lại báo cáo cho người dùng rồi mới sang giai đoạn sau.
- Kiểm tra IME được hoãn theo yêu cầu người dùng tới giai đoạn chạy thử thủ công cuối; ghi nhận riêng, không dùng làm điều kiện chặn các giai đoạn chức năng.

## Giai đoạn 0 — Chốt nền tảng và khởi tạo — [x]

- [x] Rà môi trường máy local: Node.js 26.13.1 (PATH cấp máy đã có; terminal hiện tại cần khởi động lại để nhận PATH), MySQL 8.0.46 đang chạy; dùng MySQL cài trực tiếp, không dùng Docker.
- [x] Trình bày và được duyệt các mặc định kỹ thuật, quy tắc sản phẩm và câu hỏi mở.
- [x] Cập nhật `agents.md`: chuyển các mục đã duyệt sang "Đã chốt".
- [x] Khởi tạo monorepo (`client/`, `server/`), TypeScript, ESLint/Prettier, Vitest/Supertest.
- [x] Tạo Prisma schema/client và migration đầu tiên cho `users`; kiểm tra schema và SQL migration.
- [x] Tạo database shadow riêng, cấp quyền cho tài khoản MySQL ứng dụng, cấu hình `SHADOW_DATABASE_URL`, kết nối server và áp dụng migration.
- [x] Tạo `.env.example`, `.gitignore`, README hướng dẫn chạy local.

**Hoàn tất khi:** client và server khởi động được bằng lệnh ghi trong README, server kết nối được DB, migration `users` được áp dụng và các lệnh build/lint/test chạy thành công.

**Nhật ký:**
- Đạt: `npm test` (2 test files, 2 tests), `npm run typecheck`, `npm run build`, `npm run lint`, `npm run format:check`, `npm audit --audit-level=high` (0 vulnerability), `npm run db:generate`, `prisma validate`, `prisma migrate diff` (SQL khớp migration đầu tiên).
- Đạt: `npm run db:migrate`; `prisma migrate status` báo schema up to date; database có `users` và `_prisma_migrations`.
- Đạt: client và API chạy local; `GET /api/health` trả HTTP 200 trong khi API kết nối MySQL.
- Lưu ý: `SESSION_SECRET` đã được xác nhận đủ độ dài, giá trị chỉ lưu local; ứng dụng dùng tài khoản MySQL riêng, không dùng tài khoản `root`.

## Giai đoạn 1 — Khung ứng dụng và xác thực — [x]

- [x] Cấu trúc ứng dụng và điều hướng chính.
- [x] Các trang: Dashboard, Từ điển, Luyện tập (nội dung tạm thời).
- [x] Giao diện ưu tiên desktop, công tắc sáng/tối (nhớ lựa chọn), trạng thái tải/rỗng/lỗi dùng chung.
- [x] Đăng ký, đăng nhập, đăng xuất; băm mật khẩu; phiên bằng cookie httpOnly.
- [x] Bảo vệ route phía client và toàn bộ API phía server; trả 401 khi chưa đăng nhập.

**Hoàn tất khi:** người dùng đăng ký/đăng nhập được, chỉ vào được các trang chính khi đã đăng nhập, và điều hướng giữa các trang hoạt động.

**Kiểm thử trước khi hoàn tất:**
- Kiểm thử API: đăng ký (trùng username, mật khẩu quá ngắn, thiếu trường), đăng nhập sai/đúng, đăng xuất, truy cập API khi chưa đăng nhập.
- Xác nhận mật khẩu không bao giờ được lưu hay trả về dạng thô.
- Kiểm tra ứng dụng khởi động, các trang mở/điều hướng đúng, trạng thái tải/rỗng/lỗi cơ bản, công tắc sáng/tối hoạt động.
- Chạy test tự động, build, type-check, lint.

**Nhật ký:**
- Đạt: `npm test` (2 test files, 9 tests), `npm run typecheck`, `npm run build`, `npm run lint`, `npm run format:check`, `npm audit --audit-level=high` (0 vulnerability), `prisma migrate status` (2 migrations, schema up to date).
- Đạt: kiểm thử API với Supertest cho thiếu/sai dữ liệu, đăng ký, trùng username, đăng nhập sai/đúng, cookie httpOnly/SameSite, bảo vệ Dashboard/Từ điển/Luyện tập khi chưa đăng nhập, đăng xuất và chặn Origin không tin cậy.
- Đạt: smoke test qua API đang chạy và MySQL thật; xác minh bcrypt hash, vòng đời phiên và thu hồi phiên. Đã xóa tài khoản tạm sau kiểm thử.
- Đạt thủ công trên trình duyệt desktop: form đăng ký, Dashboard, điều hướng Từ điển/Luyện tập, công tắc theme được lưu sau tải lại, đăng xuất quay về trang đăng nhập.
- Không để lại tài khoản thử nghiệm hoặc tiến trình dev server chạy nền.

## Giai đoạn 2 — Từ điển — [x]

- [x] Migration bảng `words` (gồm các trường lịch ôn: level, due_at, last_reviewed_at, last_correct).
- [x] Thêm, xem, sửa, xóa mềm từ; trường bắt buộc: chữ Hán, pinyin, nghĩa tiếng Việt; tùy chọn: loại từ, ví dụ, ghi chú.
- [x] Chặn trùng (cùng tài khoản, cùng chữ Hán và pinyin); thông báo lỗi rõ ràng.
- [x] Tìm kiếm (chữ Hán, pinyin, nghĩa) và lọc cơ bản; trạng thái danh sách rỗng.
- [ ] Kiểm tra nhập chữ Hán bằng IME thật trong các ô nhập (hoãn tới đợt chạy thử cuối theo yêu cầu).
- [x] Script seed 20–30 từ mẫu (chỉ chạy khi người dùng yêu cầu).

**Hoàn tất khi:** người dùng quản lý được kho từ và dữ liệu còn nguyên sau khi tải lại ứng dụng (lưu trong MySQL).

**Kiểm thử trước khi hoàn tất:**
- Kiểm thử tạo, đọc, sửa, xóa từ; xác thực trường bắt buộc/tùy chọn, độ dài tối đa, khoảng trắng đầu/cuối.
- Dữ liệu còn sau khi tải lại; một tài khoản không đọc/sửa/xóa được từ của tài khoản khác (trả 404 hoặc 403).
- Kiểm tra tìm kiếm, danh sách rỗng, từ trùng, lỗi lưu/đầu vào không hợp lệ.
- Từ đã xóa mềm không xuất hiện trong danh sách và tìm kiếm.
- **Thủ công:** nhập chữ Hán bằng IME trên trình duyệt mục tiêu; ghi rõ trình duyệt, bộ gõ và kết quả.

**Nhật ký:**
- Đạt: `npm.cmd test` (4 test files, 21 tests), `npm.cmd run typecheck`, `npm.cmd run build`, `npm.cmd run lint`, `npm.cmd run format:check`, `npm.cmd audit --audit-level=high` (0 vulnerability), `npm.cmd exec prisma -- migrate status` (3 migrations, schema up to date).
- Đạt: smoke test trên trình duyệt với MySQL thật: tạo/sửa/xóa từ, tìm kiếm bằng chữ Hán và pinyin sau khi xác nhận truy vấn không khớp trả danh sách rỗng, lọc từ đến hạn, và xác nhận từ đang hoạt động vẫn còn sau khi tải lại trang. Tài khoản cùng dữ liệu thử đã được xóa.
- Đạt: thêm từ với các trường tùy chọn để trống; đã sửa API để chấp nhận `null` do client gửi và thêm test hồi quy.
- Hoãn theo yêu cầu: kiểm tra IME thật; sẽ thử trên trình duyệt mục tiêu ở giai đoạn hoàn thiện trước khi bắt đầu sử dụng thực tế. Automation hiện chỉ nhập Unicode trực tiếp, không mô phỏng bộ gõ.
- Đạt: thêm lệnh seed 20 từ, bắt buộc chỉ rõ username, chỉ thêm từ chưa có; test bằng repository giả đạt. Kiểm tra lệnh thiếu username bị từ chối, không chạy seed và không thêm dữ liệu vào database.

## Giai đoạn 3 — Luyện tập — [x]

- [x] Migration `practice_sessions`, `practice_answers` và dữ liệu snapshot câu hỏi/lựa chọn.
- [x] Chọn kiểu luyện (4 kiểu), số câu (5/10/15/20) và nguồn từ (ưu tiên đến hạn / ngẫu nhiên toàn bộ).
- [x] Sinh câu hỏi: trắc nghiệm 4 đáp án (nhiễu lấy từ kho của chính tài khoản), tự nhập.
- [x] Câu tự nhập: hiển thị đáp án, gợi ý chấm (chữ Hán / pinyin), người dùng bấm đúng/sai.
- [x] Ghi từng câu trả lời ngay khi trả lời; cập nhật lịch Leitner trong cùng transaction; kết thúc lượt và màn hình kết quả.
- [x] Trạng thái không đủ từ (dưới 4 từ cho trắc nghiệm, 0 từ cho mọi kiểu) và thông báo khi số câu thực tế ít hơn số đã chọn.
- [x] Thoát giữa chừng: giữ các câu đã trả lời, lượt chưa hoàn thành.

**Hoàn tất khi:** người dùng hoàn thành được một lượt luyện ở từng kiểu và xem lại kết quả.

**Kiểm thử trước khi hoàn tất:**
- Cả bốn kiểu luyện; số lượng 5/10/15/20; số câu thực tế không vượt số từ đủ điều kiện và không lặp từ trong một lượt.
- Ưu tiên từ đến hạn; bù từ chưa đến hạn khi thiếu; chế độ ngẫu nhiên; trạng thái không đủ từ.
- Trắc nghiệm: đúng 1 đáp án đúng, không trùng đáp án, nhiễu không chứa từ đã xóa hoặc của tài khoản khác.
- Hàm chấm gợi ý pinyin: hoa/thường, khoảng trắng, dấu thanh vs số thanh, không dấu; chữ Hán sai/đúng.
- Kết quả lượt luyện và lịch sử lưu đúng tài khoản; không thể gửi đáp án vào lượt luyện của tài khoản khác.
- **Thủ công:** chạy thử trên trình duyệt các luồng trắc nghiệm, tự nhập, kết quả và thoát giữa chừng. Việc nhập bằng IME thật được hoãn tới Giai đoạn 5.

**Nhật ký:**
- Đạt: `npm test` (client: 2 test files, 2 tests; server: 5 test files, 29 tests), `npm run typecheck`, `npm run build`, `npm run lint`, `npm run format:check`.
- Đạt: `prisma migrate status` (4 migrations, schema up to date); smoke test API với MySQL thật xác minh lựa chọn, cách ly tài khoản, gợi ý pinyin, lưu câu trả lời và cập nhật Leitner.
- Đạt: smoke test trình duyệt với MySQL thật và dữ liệu Unicode hợp lệ: hoàn tất đủ bốn kiểu luyện, mỗi kiểu 5 câu, xem kết quả; thoát giữa chừng sau khi lưu câu trả lời và quay lại thiết lập.
- Đã xóa tài khoản và dữ liệu tạm dùng cho smoke test.
- Hoãn theo yêu cầu: kiểm tra IME thật; sẽ thử trên trình duyệt mục tiêu ở Giai đoạn 5. Smoke test trình duyệt hiện nhập trực tiếp, không mô phỏng bộ gõ.

## Giai đoạn 4 — Ôn tập và Dashboard — [x]

- [x] Cập nhật cấp, `due_at`, `last_correct` của từ sau mỗi câu trả lời theo quy tắc Leitner trong `agents.md` (đã triển khai cùng luồng lưu đáp án ở Giai đoạn 3).
- [x] Danh sách/đếm từ đến hạn, hiển thị trong Từ điển và Dashboard.
- [x] Dashboard: tổng số từ, từ đến hạn, đã nhớ, độ chính xác (toàn thời gian và 7 ngày), ngày học liên tiếp, biểu đồ 30 ngày.
- [x] Xử lý trạng thái chưa có dữ liệu.

**Hoàn tất khi:** kết quả luyện tập cập nhật Dashboard và danh sách từ cần ôn một cách nhất quán.

**Kiểm thử trước khi hoàn tất:**
- Quy tắc lên lịch: đúng → lên cấp (và chặn ở cấp 6), sai → về cấp 1, mốc `due_at` đúng từng cấp, từ mới đến hạn ngay.
- Đối chiếu từng chỉ số Dashboard với dữ liệu luyện tập đã lưu; trường hợp chưa có dữ liệu.
- Ngày học liên tiếp: nhiều câu trong một ngày, bỏ một ngày, hôm nay chưa học nhưng hôm qua đã học, ranh giới nửa đêm theo múi giờ.
- Số liệu và lịch sử tách biệt theo tài khoản; từ xóa mềm không tính vào tổng số/đến hạn nhưng lịch sử vẫn giữ.

**Nhật ký:**
- Đạt: `npm.cmd test` (client: 4 test files, 7 tests; server: 7 test files, 35 tests), `npm.cmd run typecheck`, `npm.cmd run build`, `npm.cmd run lint`, `npm.cmd run format:check`, `npm.cmd exec prisma -- migrate status` (4 migrations, schema up to date), `git diff --check`.
- Đạt: smoke test với MySQL thật xác minh tổng từ/đến hạn/đã nhớ, độ chính xác toàn thời gian và 7 ngày, chuỗi ngày học, biểu đồ 30 ngày; từ xóa mềm không tính vào tổng nhưng lịch sử trả lời vẫn được tính.
- Đạt: smoke test trình duyệt xác minh Dashboard có dữ liệu và trạng thái rỗng, số từ đến hạn trong Từ điển và liên kết từ thẻ Dashboard tới bộ lọc từ đến hạn.
- Đã xóa tài khoản và dữ liệu tạm dùng cho smoke test.
- Lưu ý: build thành công nhưng Vite cảnh báo bundle client lớn hơn 500 kB sau minify; đây không phải lỗi build.
- Hoãn theo yêu cầu: kiểm tra IME thật; sẽ thử trên trình duyệt mục tiêu ở Giai đoạn 5.

## Giai đoạn 5 — Hoàn thiện và kiểm tra — [ ]

- [x] Rà các luồng chính, trạng thái rỗng, lỗi lưu dữ liệu, mất kết nối server.
- [x] Rà giao diện desktop và theme sáng/tối (độ tương phản, biểu đồ ở cả hai theme).
- [x] Sửa lỗi phát hiện được.
- [x] Hoàn thiện README: cài đặt, cấu hình `.env`, migrate, seed, chạy, chạy test.
- [ ] Chạy thử nhập chữ Hán bằng IME trên trình duyệt mục tiêu và sửa lỗi phát hiện nếu có.

**Hoàn tất khi:** các luồng thêm từ, luyện tập, xem kết quả và ôn từ hoạt động ổn định.

**Kiểm thử trước khi hoàn tất:**
- [x] Chạy toàn bộ test tự động và các bước build/type-check/lint.
- [x] Hồi quy các luồng: đăng nhập, từ điển, luyện tập, ôn tập, Dashboard (có thể bằng Playwright hoặc danh sách kiểm tra thủ công ghi lại kết quả).
- [ ] Thử cài mới từ đầu theo README trên một thư mục sạch để chắc hướng dẫn đúng.
- Không đánh dấu hoàn tất nếu còn lỗi chặn luồng chính.

**Nhật ký:**
- Đạt: `npm.cmd test` (client: 4 test files, 7 tests; server: 7 test files, 35 tests), `npm.cmd run typecheck`, `npm.cmd run build`, `npm.cmd run lint`, `npm.cmd run format:check`, `npm.cmd exec prisma -- migrate status` (4 migrations, schema up to date), `git diff --check`.
- Đạt: smoke test trình duyệt desktop trên tài khoản tạm: đăng ký; trạng thái rỗng Dashboard/Từ điển/Luyện tập; thêm/sửa/tìm/xóa mềm từ Unicode; hoàn thành lượt trắc nghiệm và tự nhập; dữ liệu luyện cập nhật Dashboard; logout làm phiên bị từ chối khi truy cập lại.
- Đạt: thử mất kết nối API khi lưu từ; form giữ dữ liệu và hiển thị lỗi tiếng Việt, sau khi khởi động lại API có thể lưu thành công.
- Đạt: kiểm tra theme sáng/tối, biểu đồ ở cả hai theme và lựa chọn theme vẫn giữ sau khi tải lại trang.
- Đạt: sửa lỗi gợi ý pinyin có nguyên âm đôi (ví dụ `xuéxiào` và `xue2xiao4`); đã thêm kiểm thử hồi quy.
- Đạt: rà README với scripts và bổ sung ví dụ lệnh seed dùng placeholder PowerShell có thể thay thế an toàn.
- Đã xóa tài khoản tạm và dữ liệu liên quan sau smoke test (5 từ, 2 lượt luyện, 10 câu trả lời).
- Chưa thử cài mới trong thư mục sạch; dependency manifests không đổi nên không chạy lệnh cài/khôi phục dependencies. Đã đối chiếu các lệnh README với npm scripts; database hiện up to date.
- Theo yêu cầu người dùng, hoãn kiểm tra IME thật trên bộ gõ/trình duyệt mục tiêu. Nhập Unicode tự động đã được thử nhưng không mô phỏng IME.

## Để sau MVP

- Nhập/xuất và sao lưu dữ liệu.
- Bộ lọc theo chủ đề hoặc trình độ/HSK.
- Xem lại chi tiết từng lượt luyện cũ.
- Âm thanh và luyện nghe/phát âm.
- Biểu đồ nâng cao, mục tiêu học tập và nhắc lịch.
- Thuật toán ôn tập nâng cao hơn (ví dụ SM-2).
- Đồng bộ đám mây, đa thiết bị, chia sẻ bộ từ, triển khai lên server.
