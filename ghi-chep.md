# Ngày 36 — Express

## Bài 1: Năm chỗ sửa

| Vị trí trong bản gốc | Lý do |
| --- | --- |
| `server/routes/product-routes.js:8–9` | Đặt `/count` trước `/:id` để Express không hiểu `count` là ID. |
| `server/app.js:12–15` | Đặt `express.json()` trước các router để `req.body` có dữ liệu và lỗi cú pháp JSON đi vào middleware lỗi. |
| `server/middlewares/error-handler.js:5` | Khai báo đủ `(err, req, res, next)` để Express nhận đây là middleware xử lý lỗi. |
| `server/middlewares/require-token.js:6–8` | `return` sau 401 để không chạy `next()` và không chạm tới controller. |
| `server/routes/order-routes.js:10` | Router đã mount tại `/orders`, nên route con chỉ cần `/:id`. |

Các dòng trên là vị trí đọc từ mã nguồn, không phải quan sát tại breakpoint. Không chạy debugger; không viết thay phần dự đoán của học viên.

## Bài 2: Trả lời

- **Morgan `dev`:** Ghi method, URL, status (có màu), `response-time` tính bằng ms và header `Content-Length` của response (hoặc `-` nếu không có). Dòng log mặc định xuất khi response kết thúc; `response-time` đo từ lúc request vào Morgan tới lúc response ghi headers, không phải thời gian gửi hết body. Ví dụ từ log: `POST /products/000000000000000000000003/image 200 13.250 ms - 144`.
- **Multipart và JSON:** `application/json` là văn bản JSON do `express.json()` đọc. `multipart/form-data` dùng boundary để phân tách từng phần; một phần có thể chứa byte nhị phân và metadata tên/loại tệp. `FormData` để client đặt `Content-Type` kèm boundary. Multer đọc trường `image`; kiểm tra đuôi và MIME khai báo, không xác minh nội dung ảnh.
- **Lỗi và dọn dẹp:** Token được kiểm tra trước khi Multer ghi đĩa. Multer báo `LIMIT_FILE_SIZE` khi vượt giới hạn, `LIMIT_UNEXPECTED_FILE` cho trường tệp sai/thừa; các lỗi này và yêu cầu không có ảnh đạt bộ lọc trả JSON 400. Multer dọn tệp đang ghi khi lỗi trong quá trình upload. Khi repository không tìm thấy sản phẩm, controller chờ xóa tệp đã ghi rồi trả JSON 404.
- **Static và MIME:** `express.static` mount tại `/uploads`, ánh xạ phần đường dẫn sau prefix tới thư mục `server/uploads`; không yêu cầu token. Tên tệp ngẫu nhiên giữ đuôi gốc để middleware static suy ra `Content-Type`, ví dụ `.png` thành `image/png`.
- **CORS:** Trình duyệt thực thi CORS; đây không phải xác thực hay chặn client ngoài trình duyệt gửi HTTP. Với yêu cầu có `Authorization`, trình duyệt gửi `OPTIONS` preflight để kiểm tra origin, method và headers được phép. `origin: 'http://localhost:5173'` đặt giá trị ACAO cố định, kể cả khi origin gửi lên khác (trình duyệt vẫn không cho đọc vì không khớp). `origin: ['http://localhost:5173']` chỉ phản hồi ACAO cho origin khớp. Middleware CORS chạy trước router và trả 204 cho preflight được phép.

## Bằng chứng kiểm tra

Node `v22.23.4`, npm `12.2.1`; `mongodb-memory-server@11.4.0` chạy MongoDB `8.2.6` thật tại loopback, DB ngẫu nhiên mới mỗi lượt. Hai HTTP listener dùng cổng loopback cấp tự động; không tạo `.env`. Các lệnh `node run.cjs baseline`, `node run.cjs bai1`, `node run.cjs final` chạy từ thư mục scratch cha; harness và log không thuộc bài nộp.

| Lượt | Grader | Kết quả | Log |
| --- | --- | --- | --- |
| Gốc | `node kiem-tra.js` | Grader in 9 PASS, 9 FAIL, exit 1. Trong đó 1 ca DELETE không token bị harness chặn trước khi gửi: thực tế 9 PASS, 8 FAIL, 1 không chạy. | `baseline-kiem-tra.js.log` |
| Sau 5 sửa | `node kiem-tra.js` | 18 PASS, 0 FAIL, exit 0 | `bai1-kiem-tra.js.log` |
| Sau 5 sửa | `node so-sanh.js` | 16 giống, 0 khác, exit 0 | `bai1-so-sanh.js.log` |
| Cuối | `node kiem-tra-btvn.js` | 9 PASS, 0 FAIL, exit 0 | `final-kiem-tra-btvn.js.log` |
| Cuối | `node kiem-tra.js` | 18 PASS, 0 FAIL, exit 0 | `final-kiem-tra.js.log` |
| Cuối | `node so-sanh.js` | 16 giống, 0 khác, exit 0 | `final-so-sanh.js.log` |

Grader BTVN xác nhận URL lưu trong MongoDB, PNG trả cùng byte/MIME, từ chối ảnh quá lớn hoặc tệp text, 401 không token, 404 không để lại tệp, ACAO và preflight. Không chạy CORS qua trình duyệt thật; kiểm tra qua HTTP. Grader không bao phủ riêng JPG, GIF, WebP hoặc đúng ngưỡng 1 MiB.
