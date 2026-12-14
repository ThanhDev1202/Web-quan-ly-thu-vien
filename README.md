# Smart Library — Hệ Thống Quản Lý Thư Viện

Ứng dụng web quản lý thư viện full-stack xây dựng với **Node.js (Express)**, **React**, **MySQL (Sequelize)** và tích hợp **Trợ lý AI Function Calling (Ollama + Bộ lọc ngôn từ/FAQ)**.

---

## Tính năng chính

- **Kho sách & Đọc trực tuyến**
  - Tra cứu, tìm kiếm sách theo tựa sách, ISBN, nhà xuất bản, thể loại.
  - Xem chi tiết sách, tình trạng bản sao vật lý tại quầy, đọc thử trực tuyến (PDF/EPUB) và tải tài liệu.
- **Quản lý thư viện (`admin`, `librarian`)**
  - Thêm/sửa/xóa đầu sách, thể loại, tác giả, cập nhật ảnh bìa và tài liệu đọc thử.
  - Nhập hàng loạt bản sao vật lý theo dải mã hoặc thủ công.
  - Quản lý yêu cầu mượn – trả sách an toàn bằng transaction/lock cơ sở dữ liệu.
- **Thông báo & Phản hồi**
  - Đăng thông báo chung (hỗ trợ đính kèm ảnh và liên kết).
  - Gửi và theo dõi góp ý / phản hồi từ độc giả.
- **Trợ lý AI Thư viện (Ollama Function Calling)**
  - Chatbot tra cứu trực tiếp CSDL bằng cơ chế **Function Calling** (chỉ đọc giới hạn trong 4 bảng `books`, `authors`, `book_authors`, `categories`) và hỗ trợ giao tiếp thông thường qua **Ollama**.
  - Tích hợp **bộ lọc xưng hô bậy bạ / ngôn từ thiếu lịch sự** và **bộ lọc câu hỏi thường gặp (FAQ)** chạy trước LLM để giảm tải cho mô hình.
  - Trang quản trị AI (`/admin/ai`) theo dõi trạng thái Ollama, tỷ lệ giảm tải LLM, bật/tắt dịch vụ và quản lý từ khóa chặn / FAQ tùy chỉnh.
- **Quản trị & Bảo mật (`admin`)**
  - Xác thực JWT và phân quyền theo vai trò (`admin`, `librarian`, `reader`).
  - Quản lý người dùng, xem thông tin cá nhân và đổi mật khẩu.
  - Nhật ký kiểm toán (Audit Logs) hỗ trợ lọc theo hành động, thời gian và tải thêm dữ liệu.
  - Tùy chỉnh giao diện hệ thống (`/admin/theme`).

---

## Cấu trúc thư mục

```text
project_web/
├─ backend/                   # Express REST API + Sequelize (MySQL)
│  ├─ data/                   # Cấu hình giao diện (theme-settings.json)
│  ├─ uploads/                # Tệp tải lên (ảnh bìa, ảnh thông báo, PDF/EPUB)
│  ├─ src/
│  │  ├─ app.js               # Khởi tạo server, phục vụ /api, /uploads và frontend/build
│  │  ├─ config/              # Cấu hình kết nối MySQL
│  │  ├─ middleware/          # Xác thực JWT & phân quyền
│  │  ├─ models/              # Sequelize models
│  │  ├─ routes/              # Định tuyến API
│  │  └─ services/            # Nghiệp vụ (books, borrow, upload, rag, audit, ...)
│  ├─ envexample              # Mẫu biến môi trường backend
│  └─ package.json
├─ frontend/                  # React SPA (Create React App)
│  ├─ public/
│  ├─ src/
│  │  ├─ api/api.js           # Axios client & hàm chuẩn hóa đường dẫn ảnh/tài liệu
│  │  ├─ setupProxy.js        # Dev proxy chuyển tiếp /api và /uploads sang backend
│  │  ├─ components/          # Navbar, AIChatBot, BorrowRequestForm
│  │  ├─ context/             # AuthContext, ThemeContext
│  │  └─ pages/               # Các trang chức năng
│  ├─ .env.example            # Mẫu biến môi trường frontend
│  └─ package.json
└─ load-test/                 # Kịch bản kiểm thử tải
```

---

## Yêu cầu hệ thống

- **Node.js** 20 trở lên
- **MySQL** 8.x (đã tạo database tương ứng với `DB_NAME` trong `.env`)
- *(Tùy chọn)* **Ollama** + **Qdrant** (Docker) nếu sử dụng tính năng Trợ lý AI RAG
- *(Tùy chọn)* **Cloudflare Tunnel (`cloudflared`)** nếu muốn chia sẻ ứng dụng ra Internet

---

## Cài đặt & Cấu hình

### 1. Backend

```bash
cd backend
npm install
```

Tạo tệp `backend/.env` dựa theo `backend/envexample`:

```env
PORT=5000
HOST=0.0.0.0
DB_HOST=localhost
DB_PORT=3306
DB_NAME=library_management
DB_USER=root
DB_PASSWORD=your_db_password
JWT_SECRET=your_jwt_secret

# Tùy chọn: Cấu hình Trợ lý AI (Ollama Function Calling)
OLLAMA_URL=http://localhost:11434
CHAT_MODEL=qwen3.5:0.8b
OLLAMA_TIMEOUT_MS=60000
```

### 2. Frontend

```bash
cd frontend
npm install
```

Tạo tệp `frontend/.env` dựa theo `frontend/.env.example`:

```env
HOST=0.0.0.0
DANGEROUSLY_DISABLE_HOST_CHECK=true
# Địa chỉ backend mà dev proxy (setupProxy.js) chuyển tiếp tới
REACT_APP_PROXY_TARGET=http://127.0.0.1:5000

# Chỉ cần đặt biến dưới đây nếu deploy frontend và backend trên 2 domain tách biệt
# REACT_APP_API_URL=https://api.example.com/api
```

---

## Chạy ứng dụng

### Cách 1: Chế độ phát triển (Development)

Mở 2 terminal:

```bash
# Terminal 1 — Backend (mặc định lắng nghe 0.0.0.0:5000)
cd backend
npm run dev

# Terminal 2 — Frontend (mặc định lắng nghe 0.0.0.0:3000)
cd frontend
npm start
```

- Trên máy chủ: mở `http://localhost:3000`
- Trên điện thoại / máy tính khác **cùng mạng LAN**: mở `http://<IP-máy-chủ>:3000`
  *(Khi backend khởi động sẽ tự in ra địa chỉ IP LAN của máy chủ trong terminal; lưu ý mở cổng `3000` trên Windows Firewall nếu cần).*

### Cách 2: Chạy chế độ Production 1 cổng duy nhất

Backend đã được cấu hình tự động phục vụ bản build của frontend (`frontend/build`) cùng với API và tệp tải lên trên cùng một cổng `5000`:

```bash
# Build frontend
cd frontend
npm run build

# Chạy backend (phục vụ cả giao diện, /api và /api/uploads)
cd ../backend
npm start
```

- Truy cập từ máy chủ: `http://localhost:5000`
- Truy cập từ thiết bị khác trong mạng LAN: `http://<IP-máy-chủ>:5000`

### Cách 3: Chia sẻ ra Internet bằng Cloudflare Tunnel

Cài đặt `cloudflared` (Windows):

```bash
winget install --id Cloudflare.cloudflared
```

Chạy tunnel (chỉ cần **1 tunnel duy nhất** cho cả giao diện, API và hình ảnh):

```bash
# Nếu đang chạy chế độ Development (cổng 3000)
cloudflared tunnel --url http://localhost:3000

# Hoặc nếu đang chạy chế độ Production 1 cổng qua backend (cổng 5000)
cloudflared tunnel --url http://localhost:5000
```

---

## Cơ chế giao tiếp đa thiết bị & truyền hình ảnh

- **API cùng origin (`/api`)**: Frontend mặc định gọi API qua đường dẫn tương đối `/api` thay vì hardcode `localhost`.
  - Ở chế độ dev, `frontend/src/setupProxy.js` chuyển tiếp toàn bộ yêu cầu `/api/*` và `/uploads/*` sang backend (`127.0.0.1:5000`).
  - Ở chế độ production 1 cổng, Express xử lý trực tiếp `/api/*`, `/api/uploads/*`, `/uploads/*` và trả về SPA `frontend/build`.
- **Truyền dữ liệu hình ảnh & tài liệu (PDF/EPUB)**:
  - Tệp tải lên được lưu trong `backend/uploads/` và phát trực tiếp dạng luồng nhị phân qua `/api/uploads/<tên-tệp>` (và `/uploads/<tên-tệp>`) kèm header `Cross-Origin-Resource-Policy: cross-origin`.
  - Hàm `getFullFileUrl()` trong `frontend/src/api/api.js` và `normalizeMediaUrl()` ở backend tự động chuẩn hóa mọi đường dẫn cũ (kể cả `http://localhost:5000/uploads/...` hoặc đường dẫn cục bộ) về `/api/uploads/<tên-tệp>` để hiển thị ổn định trên mọi thiết bị.

---

## Các nhóm API chính

| Nhóm route | Mô tả |
| --- | --- |
| `/api/auth` | Đăng nhập, thông tin người dùng hiện tại, đổi mật khẩu |
| `/api/books` | Danh mục & chi tiết sách, CRUD sách |
| `/api/categories`, `/api/authors` | Quản lý thể loại và tác giả |
| `/api/copies`, `/api/previews` | Bản sao vật lý và tài liệu đọc thử (PDF/EPUB) |
| `/api/borrow` | Tạo yêu cầu mượn, duyệt/từ chối, trả sách |
| `/api/upload` | Tải tệp (ảnh, PDF, EPUB) dạng base64 lên máy chủ |
| `/api/uploads/:filename` | Truyền trực tiếp dữ liệu tệp/hình ảnh đã tải lên |
| `/api/announcements` | Thông báo chung của thư viện |
| `/api/feedbacks` | Góp ý / phản hồi người dùng |
| `/api/chatbot` | Trợ lý AI Function Calling (`/chat`, `/status`, `/enabled`, `/config`, `/reset-stats`) |
| `/api/settings` | Lưu và tải cấu hình giao diện |
| `/api/users` | Quản lý tài khoản người dùng (`admin`) |
| `/api/audit` | Nhật ký kiểm toán hệ thống (`admin`) |
