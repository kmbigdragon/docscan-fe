# DocScan · ứng dụng quét tài liệu

Ứng dụng web quét tài liệu kiểu CamScanner, **chạy hoàn toàn trên trình duyệt** (không có backend),
dùng thư viện [`docscan`](../docscan) (C++/OpenCV → WebAssembly) để nhận diện viền, nắn phối cảnh và lọc ảnh.

React 19 · Vite 8 · TypeScript · Mantine 9 · Tailwind CSS 4

## Tính năng

- **Chụp bằng camera** với khung viền nhận diện theo thời gian thực, **tự động chụp** khi tài liệu được giữ yên,
  đèn flash (nếu thiết bị hỗ trợ), đổi camera, chụp liên tiếp nhiều trang.
- **Nhập ảnh**: chọn file, kéo thả vào trang, hoặc dán (Ctrl+V). Ảnh HEIC/PNG/WEBP… được chuẩn hoá về JPEG,
  áp dụng hướng EXIF.
- **Chỉnh khung**: kéo 4 góc hoặc 4 cạnh, kính lúp phóng to khi kéo góc, phím mũi tên để chỉnh tinh,
  tự sắp lại góc khi kéo chéo nhau, nút "Tự động nhận diện" / "Lấy toàn ảnh".
- **Tỉ lệ trang**: tự động, A4, Letter, thẻ ID (CCCD, thẻ ngân hàng).
- **Bộ lọc**: Màu nét (magic), Gốc, Xám, Đen trắng (có ảnh xem trước từng bộ lọc), xoay trang, áp dụng cho tất cả.
- **Thư viện tài liệu**: tìm kiếm (không phân biệt dấu), sắp xếp, đổi tên, xoá; nhiều trang mỗi tài liệu,
  kéo thả để sắp xếp trang, xem toàn màn hình (vuốt / phím mũi tên), sửa lại khung và bộ lọc của trang đã lưu.
- **Xuất**: PDF nhiều trang (theo ảnh / A4 / Letter), ảnh JPG hoặc ZIP, chia sẻ PDF qua Web Share trên điện thoại.
- Giao diện sáng/tối, responsive (điện thoại → desktop), tiếng Việt.

## Chạy

Cần Node ≥ 22 và pnpm. Thư viện `docscan` phải được build trước (thư mục `../docscan/dist`):

```bash
cd ../docscan && npm install && npm run build   # một lần, xem README của docscan
cd ../docscan-app
pnpm install
pnpm dev          # http://localhost:5173
pnpm build        # kiểm tra kiểu + build vào dist/
pnpm preview      # chạy thử bản build
pnpm lint
```

`docscan` được liên kết bằng `link:../docscan`, nên sửa và build lại thư viện là app dùng ngay bản mới.

### Thử camera trên điện thoại

Trình duyệt chỉ cho dùng camera trên **HTTPS** hoặc `localhost`. Mở `pnpm dev --host` qua địa chỉ LAN (http)
thì màn hình camera sẽ báo lỗi và đề xuất **"Chụp bằng ứng dụng camera"** (input file với `capture`), vẫn quét được.
Để có khung nhận diện trực tiếp trên điện thoại, hãy phục vụ qua HTTPS: deploy bản `dist/` lên một host tĩnh
(Netlify, Vercel, GitHub Pages…), dùng tunnel HTTPS, hoặc thêm `@vitejs/plugin-basic-ssl`.

## Kiến trúc

```
src/
├── scanner/            docscan chạy trong Web Worker
│   ├── scanner.worker.ts   giải mã ảnh, detect/warp/enhance, mã hoá JPEG (OffscreenCanvas)
│   ├── protocol.ts         kiểu dữ liệu của các lệnh worker
│   └── client.ts           RPC dạng Promise phía giao diện + trạng thái tải WASM
├── storage/            IndexedDB (idb): tài liệu, trang, thông báo thay đổi giữa các tab
├── state/              zustand: phiên quét (ảnh chưa lưu), cài đặt (localStorage), router (hash), actions
├── lib/                hình học tứ giác, ghi PDF, ghi ZIP, định dạng, tải file
├── components/         header, cài đặt, hộp thoại, overlay kéo thả/tiến trình
└── features/
    ├── library/        trang chủ: danh sách tài liệu
    ├── camera/         chụp với nhận diện trực tiếp
    ├── editor/         chỉnh khung + bộ lọc cho từng ảnh
    └── document/       các trang của một tài liệu, xem, sắp xếp, xuất
```

**Luồng xử lý.** Giao diện chỉ trao đổi `Blob` với worker. Khi nhập ảnh, worker giải mã (áp dụng EXIF), thu nhỏ về
"Độ phân giải ảnh gốc tối đa", mã hoá lại thành JPEG nguồn và chạy `detect`. Góc được lưu **chuẩn hoá về [0, 1]**,
nên cùng một khung dùng được cho ảnh xem trước (~1600 px) và bản lưu (độ phân giải gốc). Khi lưu, worker chạy
`warp` → `enhance` → xoay → JPEG. Camera gửi khung hình ~480 px cho `detect` mỗi ~90 ms; khung viền được nội suy
mượt ở 60 fps.

**Dữ liệu cá nhân.** Mọi thứ nằm trên thiết bị:

| Nơi lưu | Nội dung |
| --- | --- |
| IndexedDB `docscan-app` | Tài liệu, trang: ảnh nguồn (để sửa lại khung/bộ lọc sau), ảnh đã quét, thumbnail, thông số quét |
| localStorage `docscan-app:settings` | Cài đặt (bộ lọc/tỉ lệ mặc định, tự động chụp, chất lượng, khổ PDF) |
| localStorage `docscan-app:sort` | Kiểu sắp xếp thư viện |
| localStorage `mantine-color-scheme-value` | Giao diện sáng/tối |

Ảnh không lưu vào localStorage vì giới hạn ~5 MB; IndexedDB lưu được `Blob` trực tiếp và có hạn mức lớn hơn nhiều.
Lần lưu đầu tiên app xin `navigator.storage.persist()` để trình duyệt không tự xoá dữ liệu khi thiếu dung lượng.
Ảnh đang chỉnh dở (chưa lưu) chỉ nằm trong bộ nhớ và mất khi tải lại trang.
