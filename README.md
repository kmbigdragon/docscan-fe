# DocScan · ứng dụng quét tài liệu

Ứng dụng web quét tài liệu kiểu CamScanner, **chạy hoàn toàn trên trình duyệt** (không có backend),
dùng thư viện [`docscan`](../docscan) v1.1.0 (C++/OpenCV → WebAssembly) để nhận diện viền, nắn phối cảnh và lọc ảnh,
cùng gói `docscan-ml` (mô hình phân đoạn trang nhỏ chạy bằng ncnn → WebAssembly) để nhận diện trang trong ảnh khó.

React 19 · Vite 8 · TypeScript · Mantine 9 · Tailwind CSS 4 · font Google Sans (tự host, OFL) · màu chủ đạo teal

## Tính năng

- **Chụp bằng camera** với khung viền nhận diện theo thời gian thực, **tự động chụp** khi tài liệu được giữ yên,
  đèn flash (nếu thiết bị hỗ trợ), đổi camera, chụp liên tiếp nhiều trang.
- **Nhận diện nâng cao**: với ảnh khó (bàn bừa bộn, giấy trắng trên nền sáng, mép giấy bị che), mô hình
  phân đoạn trang của `docscan-ml` giúp tìm đúng viền. Nó chỉ chạy khi cách nhận diện thường không chắc chắn
  (khoảng 1/4 số ảnh), tải thêm khoảng 0,5 MB một lần, và tắt được trong Cài đặt. Khung có độ tin cậy thấp
  được đánh dấu để người dùng kiểm tra lại.
- **Nhập ảnh**: chọn file, kéo thả vào trang, hoặc dán (Ctrl+V). Ảnh HEIC/PNG/WEBP… được chuẩn hoá về JPEG,
  áp dụng hướng EXIF.
- **Chỉnh khung**: kéo 4 góc hoặc 4 cạnh, kính lúp phóng to khi kéo góc, phím mũi tên để chỉnh tinh,
  tự sắp lại góc khi kéo chéo nhau, nút "Tự động nhận diện" / "Lấy toàn ảnh".
- **Nắn trang cong**: với sách có gáy hoặc giấy bị uốn, khung viền cong theo mép giấy và trang được trải phẳng.
  Ba mức: Tự động (chỉ khi mép cong rõ), Luôn nắn, Tắt. Kéo một góc thì chỉ các cạnh kề góc đó được dò lại.
- **Tỉ lệ trang**: tự động, A4, Letter, thẻ ID (CCCD, thẻ ngân hàng).
- **Bộ lọc**: Màu nét (magic), Gốc, Xám, Đen trắng (có ảnh xem trước từng bộ lọc), xoay trang, áp dụng cho tất cả.
- **Thư viện tài liệu**: tìm kiếm (không phân biệt dấu), sắp xếp, đổi tên, xoá; nhiều trang mỗi tài liệu,
  kéo thả để sắp xếp trang, xem toàn màn hình (vuốt / phím mũi tên), sửa lại khung và bộ lọc của trang đã lưu.
- **Xuất**: PDF nhiều trang (theo ảnh / A4 / Letter), ảnh JPG hoặc ZIP, chia sẻ PDF qua Web Share trên điện thoại.
- Giao diện sáng/tối, responsive (điện thoại → desktop), tiếng Việt.

## Chạy

Cần Node ≥ 22 và pnpm. `docscan` và `docscan-ml` được cài từ tarball của bản phát hành
[v1.1.0 trên GitHub](https://github.com/kmbigdragon/bigdragon-docscan/releases/tag/v1.1.0), nên không cần build
thư viện:

```bash
pnpm install
pnpm dev          # http://localhost:5173
pnpm build        # kiểm tra kiểu + build vào dist/
pnpm preview      # chạy thử bản build
pnpm lint
```

**Nâng cấp docscan**: cài cả hai tarball của bản mới, luôn cùng số phiên bản:

```bash
pnpm add https://github.com/kmbigdragon/bigdragon-docscan/releases/download/vX.Y.Z/docscan-X.Y.Z.tgz \
         https://github.com/kmbigdragon/bigdragon-docscan/releases/download/vX.Y.Z/docscan-ml-X.Y.Z.tgz
```

**Sửa thư viện và app cùng lúc**: liên kết thẳng tới thư mục `../docscan`, đã build sẵn
(`npm run build && npm run build:ml` trong docscan):
`pnpm add link:../docscan link:../docscan/packages/docscan-ml`. Mỗi lần build lại thư viện, app dùng ngay bản mới;
`vite.config.ts` đã cho dev server đọc `../docscan`. Nhớ cài lại tarball của bản phát hành trước khi commit.

### Thử camera trên điện thoại

Trình duyệt chỉ cho dùng camera trên **HTTPS** hoặc `localhost`. Mở `pnpm dev --host` qua địa chỉ LAN (http)
thì màn hình camera sẽ báo lỗi và đề xuất **"Chụp bằng ứng dụng camera"** (input file với `capture`), vẫn quét được.
Để có khung nhận diện trực tiếp trên điện thoại, hãy phục vụ qua HTTPS: deploy bản `dist/` lên một host tĩnh
(Netlify, Vercel, GitHub Pages…), dùng tunnel HTTPS, hoặc thêm `@vitejs/plugin-basic-ssl`.

## Kiến trúc

```
src/
├── scanner/            docscan + docscan-ml chạy trong Web Worker
│   ├── scanner.worker.ts   giải mã ảnh, detect (+ docscan-ml)/warp/enhance, mã hoá JPEG (OffscreenCanvas)
│   ├── protocol.ts         kiểu dữ liệu của các lệnh worker
│   └── client.ts           RPC dạng Promise phía giao diện + trạng thái tải WASM và mô hình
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
`warp` (hoặc `dewarp`) → `enhance` → xoay → JPEG. Camera gửi khung hình ~480 px cho `detect` mỗi ~90 ms; khung viền được nội suy
mượt ở 60 fps.

**Trang cong.** Sau `detect`, worker gọi `traceOutline` để lần theo mép giấy. Nếu mép cong, góc và bốn mép đó được lưu cùng
thông số quét (`RenderParams.outline`) và dùng lại khi xem trước, lưu, sửa về sau, không dò lại. Người dùng kéo góc thì mép cũ bị bỏ,
`traceOutline` chạy lại với góc cố định, và các cạnh có hai góc không đổi được giữ nguyên. Trang đã lưu từ phiên bản trước không có
`dewarp` nên vẫn được cắt phẳng như cũ. Camera trực tiếp vẫn vẽ tứ giác thẳng để giữ tốc độ.
Nếp gập ở góc giấy có thể bị hiểu nhầm là mép cong; khi đó chọn Tắt ở mục "Nắn trang cong".

**Mô hình nhận diện trang (docscan-ml).** Worker tải `docscan-ml` bằng `import()` động: Vite tách nó thành chunk
riêng (~6 KB JS và `docscan-ml.wasm` ~1,1 MB, ~0,5 MB khi nén), nên lần mở app đầu tiên vẫn nhanh như trước. Sau khi
lõi `docscan` sẵn sàng, mô hình được tải nền nếu "Nhận diện nâng cao" đang bật. `detect` chạy bộ nhận diện cổ điển trước, và chỉ
chạy mô hình khi độ tin cậy dưới 0.7 (cascade của docscan). Khi nhập ảnh, worker chờ mô hình tải xong. Với camera,
worker chỉ dùng mô hình khi nó đã sẵn sàng, không chờ, để khung viền hiện ngay. Nếu không tải được mô hình (mất
mạng…), ảnh vẫn được nhận diện theo cách thường, và ảnh nhập sau sẽ thử tải lại.

**Dữ liệu cá nhân.** Mọi thứ nằm trên thiết bị:

| Nơi lưu | Nội dung |
| --- | --- |
| IndexedDB `docscan-app` | Tài liệu, trang: ảnh nguồn (để sửa lại khung/bộ lọc sau), ảnh đã quét, thumbnail, thông số quét |
| localStorage `docscan-app:settings` | Cài đặt (bộ lọc/tỉ lệ mặc định, nắn trang cong, tự động chụp, nhận diện nâng cao, chất lượng, khổ PDF) |
| localStorage `docscan-app:sort` | Kiểu sắp xếp thư viện |
| localStorage `mantine-color-scheme-value` | Giao diện sáng/tối |

Ảnh không lưu vào localStorage vì giới hạn ~5 MB; IndexedDB lưu được `Blob` trực tiếp và có hạn mức lớn hơn nhiều.
Lần lưu đầu tiên app xin `navigator.storage.persist()` để trình duyệt không tự xoá dữ liệu khi thiếu dung lượng.
Ảnh đang chỉnh dở (chưa lưu) chỉ nằm trong bộ nhớ và mất khi tải lại trang.
