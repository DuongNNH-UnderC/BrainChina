# Ngữ cảnh dự án

## Mục tiêu

Xây dựng một website cá nhân hỗ trợ học và ghi nhớ từ vựng tiếng Trung. Người dùng tự thêm từ mới vào từ điển, luyện tập với các từ đã lưu và theo dõi tiến độ học.

## Người dùng và phạm vi

- Đối tượng ban đầu: chính người tạo dự án, dùng để học tiếng Trung.
- Ưu tiên máy tính; chạy local trước, có thể triển khai lên server sau.
- Hỗ trợ nhiều tài khoản trên cùng hệ thống local.
- Giao diện tối giản, tiếng Việt, có công tắc sáng/tối.

## Cách dùng file này

- Mục **"Đã chốt"** là quyết định cuối. Không tự đổi; muốn đổi phải hỏi người dùng.
- Mục **"Đề xuất mặc định"** là lựa chọn tạm do người soạn đề xuất. Ở Giai đoạn 0, agent trình bày lại danh sách này và **chờ người dùng duyệt trước khi cài đặt**. Sau khi duyệt, chuyển mục đó sang "Đã chốt".
- Mục **"Câu hỏi mở"** là việc cần hỏi người dùng, không tự quyết.

## Đã chốt (sản phẩm)

- Bản đầu chạy local trên máy tính, sau này có thể triển khai lên server.
- Có đăng nhập và nhiều tài khoản; dữ liệu của mỗi tài khoản hoàn toàn tách biệt.
- Đăng ký tài khoản tự do ở bản đầu. Xem chi tiết lượt luyện cũ để sau MVP.
- Số câu mỗi lượt luyện: 5, 10, 15 hoặc 20.
- Bốn kiểu luyện: trắc nghiệm Trung → Việt, trắc nghiệm Việt → Trung, tự nhập Trung → Việt, tự nhập Việt → Trung.
- Câu tự nhập luôn hiển thị đáp án và **người dùng tự quyết đúng/sai**.
- Từ điển: bắt buộc chữ Hán, pinyin, nghĩa tiếng Việt; tùy chọn loại từ, câu ví dụ, ghi chú. Không có trường nghĩa tiếng Trung.
- Nhập chữ Hán bằng IME của thiết bị; không tự xây bàn phím pinyin.
- "Đã nhớ" chỉ được tính từ dữ liệu luyện tập thực tế, không cho người dùng tự đánh dấu.

## Đã chốt (công nghệ)

- TypeScript cho client và server; monorepo npm workspaces gồm `client/` và `server/`.
- Frontend: Vite, React, React Router, Tailwind CSS, Recharts.
- Backend: Express; kiểm tra đầu vào bằng Zod.
- Database: MySQL 8 qua Prisma ORM 7.10.1 và `@prisma/adapter-mariadb`, có migration.
- Xác thực: bcrypt; cookie phiên `httpOnly`, `SameSite=Lax`.
- Kiểm thử: Vitest, Supertest; Playwright chỉ thêm cho smoke test khi cần. ESLint và Prettier để lint/định dạng.
- MySQL cài trực tiếp trên máy; không cần Docker Compose. Dùng `.env.example`; seed chỉ chạy theo yêu cầu.
- Các dependency được pin trong npm manifests/lockfile; phiên bản `effect` được override lên bản đã vá để loại cảnh báo audit từ Prisma config.

## Đã chốt (quy tắc luyện tập)

- Trắc nghiệm có 4 đáp án (1 đúng, 3 nhiễu). Đáp án nhiễu lấy từ các từ khác của cùng tài khoản; ưu tiên cùng loại từ nếu có. Cần tối thiểu 4 từ để luyện trắc nghiệm; tự nhập chỉ cần 1 từ.
- Nếu nghĩa tiếng Việt có nhiều nghĩa (phân tách bằng dấu `;`), hiển thị nguyên chuỗi, không tách.
- Chấm gợi ý cho câu tự nhập (chỉ là gợi ý, người dùng vẫn quyết định cuối):
  - Chữ Hán: khớp chính xác sau khi cắt khoảng trắng.
  - Pinyin: bỏ qua hoa/thường và khoảng trắng; coi dấu thanh (mā) và số thanh (ma1) là tương đương; khi nhập không dấu thanh, hiển thị là "khớp phần âm, chưa kiểm tra thanh điệu".
  - Nghĩa tiếng Việt: không tự chấm, chỉ hiện đáp án.
- Nguồn từ: "Ưu tiên đến hạn" (mặc định) hoặc "Ngẫu nhiên toàn bộ". Cả hai có trong MVP.
- Từ đến hạn được xếp theo thời gian quá hạn lâu nhất, rồi cấp thấp. Nếu thiếu số từ đến hạn thì bù bằng từ chưa đến hạn có `due_at` gần nhất. Nếu tổng số từ vẫn thiếu, chỉ tạo số câu tối đa có thể và báo rõ; không lặp từ trong một lượt.
- Thoát giữa chừng: câu đã trả lời được lưu và cập nhật lịch ôn; lượt đánh dấu chưa hoàn thành.
- Mọi câu trả lời, kể cả trong chế độ ngẫu nhiên, đều cập nhật lịch ôn.

## Đã chốt (lịch ôn Leitner rút gọn)

| Cấp | 0 (mới) | 1 | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|---|---|
| Khoảng cách đến lần ôn tiếp | ngay | 1 ngày | 2 ngày | 4 ngày | 7 ngày | 15 ngày | 30 ngày |

- Từ mới thêm: cấp 0, `due_at` = thời điểm tạo (đến hạn ngay).
- Trả lời đúng: lên 1 cấp (tối đa 6), `due_at` = bây giờ + khoảng cách của cấp mới.
- Trả lời sai: về cấp 1, `due_at` = bây giờ + 1 ngày.
- Từ đến hạn khi `due_at <= bây giờ`.

## Đã chốt (Dashboard và dữ liệu)

- Tổng số từ: số từ chưa xóa của tài khoản; từ đến hạn: số từ có `due_at <= bây giờ`.
- Đã nhớ: từ có cấp >= 4 **và** câu trả lời gần nhất là đúng.
- Độ chính xác: toàn thời gian và 7 ngày gần nhất (đúng / tổng số câu đã trả lời). Chưa có dữ liệu thì hiện "—", không hiện 0%.
- Ngày học liên tiếp: ngày có ít nhất 1 câu trả lời, theo múi giờ tài khoản (mặc định `Asia/Ho_Chi_Minh`). Chuỗi vẫn giữ nếu hôm nay chưa học nhưng hôm qua đã học.
- Biểu đồ tiến độ: số câu trả lời và số câu đúng theo ngày, 30 ngày gần nhất.
- Mô hình dữ liệu tối thiểu:
  - `users`: id, username (duy nhất), password_hash, timezone, created_at.
  - `words`: id, user_id, hanzi, pinyin, meaning_vi, part_of_speech, example, note, level, due_at, last_reviewed_at, last_correct (nullable), created_at, updated_at, deleted_at.
  - `practice_sessions`: id, user_id, direction (`zh_vi` | `vi_zh`), mode (`choice` | `typed`), source (`due` | `random`), requested_count, started_at, finished_at (nullable).
  - `practice_answers`: id, session_id, user_id, word_id, is_correct, user_answer (nullable), answered_at.
- Xóa từ là **xóa mềm** (`deleted_at`); từ đã xóa không xuất hiện trong từ điển, luyện tập hoặc tổng số, nhưng lịch sử vẫn giữ.
- Không cho hai từ đang hoạt động của cùng tài khoản trùng cả chữ Hán lẫn pinyin; cùng chữ Hán nhưng khác pinyin thì cho phép.
- Mọi truy vấn và endpoint phải lọc theo `user_id` của phiên đăng nhập.

## Câu hỏi mở

Không còn câu hỏi sản phẩm/phạm vi đang chờ duyệt. Database local, database shadow và migration `users` đã được thiết lập. Giữ thông tin đăng nhập trong `.env`; không dùng/chia sẻ mật khẩu `root`.

## Quy ước khi viết code

- Tên biến, hàm, bảng, comment, thông điệp commit: tiếng Anh. Giao diện và thông báo hiển thị cho người dùng: tiếng Việt.
- Commit nhỏ theo từng chức năng, thông điệp rõ ràng; không commit `.env` hay dữ liệu cá nhân.
- Không cài thêm thư viện ngoài danh sách đã duyệt nếu chưa hỏi.
- Không xóa, ghi đè hoặc reset dữ liệu trong DB đã có khi chạy migration/seed; seed chỉ chạy khi người dùng yêu cầu.
- Phía server luôn kiểm tra đầu vào và quyền sở hữu; không tin dữ liệu từ client.
- Không hiển thị hay log mật khẩu, hash hoặc token.

## Nguyên tắc khi phát triển

- Trao đổi với người dùng trước khi chốt các lựa chọn ảnh hưởng đáng kể đến sản phẩm.
- Ưu tiên MVP nhỏ, hoàn chỉnh và dùng được; chưa xây tính năng nâng cao nếu chưa cần.
- Giữ dữ liệu từ vựng rõ ràng, dễ sửa đổi và có đường nâng cấp về sau.
- Xử lý câu trả lời linh hoạt nhưng minh bạch; không âm thầm coi câu trả lời sai là đúng.
- Khi bắt đầu viết code, tìm hiểu cấu trúc và quy ước hiện có trước; thay đổi gọn, kiểm thử phần bị ảnh hưởng.
- Mỗi chức năng phải có kiểm thử phù hợp với hành vi mới/sửa đổi, chạy kiểm thử liên quan và xác nhận tiêu chí chấp nhận trước khi xem là hoàn tất.
- Mỗi giai đoạn phải chạy bộ kiểm thử phù hợp trên toàn bộ phần đã làm trong giai đoạn đó; đồng thời chạy build/type-check/lint nếu dự án có cấu hình tương ứng.
- Không bỏ qua kiểm thử lỗi, dữ liệu rỗng, biên đầu vào và quyền truy cập giữa các tài khoản khi các trường hợp đó có liên quan.
- Nếu một bước cần kiểm tra thủ công (ví dụ nhập tiếng Trung qua IME), ghi rõ thao tác và kết quả; không báo đã xác minh nếu chưa thực hiện.
- Khi báo hoàn thành, nêu ngắn gọn các lệnh kiểm thử đã chạy và kết quả; nêu rõ phần chưa kiểm thử hoặc bị chặn.
- Cập nhật tài liệu (README, file này, `plans.md`) khi chức năng hoặc quyết định sản phẩm thay đổi.
- Sau mỗi giai đoạn, cập nhật checkbox tiến độ trong `plans.md` và dừng lại báo cáo trước khi sang giai đoạn kế tiếp.

## Ngoài phạm vi MVP

Chưa bao gồm đồng bộ đám mây, nhận diện giọng nói, phát âm tự động, dữ liệu từ điển bên ngoài, ứng dụng di động, nhập/xuất dữ liệu. Chỉ bổ sung khi người dùng yêu cầu hoặc sau khi thống nhất phạm vi.
