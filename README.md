# ANEST Practice Exams (`anest.dev`)

Nền tảng web tĩnh luyện đề và thi thử cho các chứng chỉ kỹ thuật AI / Agentic AI (Anthropic & Microsoft), triển khai trên GitHub Pages với tên miền `anest.dev` (`CNAME`).

- **Kiến trúc thuần client**: Vanilla HTML, CSS, ES Modules, Canvas 2D & WebGL — không cần bundler hay backend.
- **Đa chế độ học**: Ôn tập (Danh sách & Tập trung, hỗ trợ Case Study dạng popup chia đôi), Thi thử (đếm ngược, trộn đề, khóa quyền sở hữu bài thi theo tab), và Thống kê / Lịch sử làm bài.
- **Đa dạng câu hỏi**: `single_choice`, `multiple_choice`, `yes_no` (ma trận), `dropdown` (`standard` / `inline` / `code`), và `drag_drop` (`matching` / `sequence` / `code`).
- **Lưu trữ tiến độ an toàn (`v4`)**: Lưu cục bộ trong `localStorage`, đồng bộ đa tab qua Web Locks API + kiểm tra snapshot CAS, hỗ trợ Export / Import (Hợp nhất hoặc Thay thế kèm bản sao lưu khôi phục).
- **Song ngữ & giao diện**: Hỗ trợ giao diện Tiếng Việt / Tiếng Anh và Dark / Light theme.

---

## 1. Danh sách bộ đề hiện có (`data/`)

| Mã đề | Hãng | Chứng chỉ | Số câu | Trang HTML | Trạng thái trên trang chủ |
| :--- | :--- | :--- | :---: | :--- | :--- |
| **CCAR-F** | Anthropic | Claude Certified Architect – Foundations | 338 | `CCAR-F.html` | Đang hiển thị |
| **CCDV-P** | Anthropic | Claude Certified Developer – Professional | 172 | `CCDV-P.html` | Đang hiển thị |
| **AB-100** | Microsoft | Agentic AI Business Solutions Architect Expert | 123 | `AB-100.html` | Truy cập trực tiếp (chưa đưa vào `catalog.js`) |
| **AB-620** | Microsoft | Designing and Building Integrated AI Agent Solutions in Copilot Studio | 111 | `AB-620.html` | Đang hiển thị |
| **AB-731** | Microsoft | AI Transformation Leader | 110 | `__AB-731.html` | Đang tạm ẩn (`disabled: true`) |
| **GH-600** | Microsoft | Developing in Agentic AI Systems | 98 | `GH-600.html` | Đang hiển thị |

---

## 2. Cấu trúc thư mục chính

```text
.
├── index.html                        # Trang chủ bản đồ sao / quỹ đạo 3D
├── <CODE>.html / __<CODE>.html       # Shell nạp từng bộ đề (published / draft)
├── CNAME                             # Tên miền GitHub Pages (anest.dev)
├── package.json                      # Các lệnh sync, validate và test
├── data/
│   ├── exam.schema.json              # JSON Schema Draft 2020-12 cho ngân hàng đề
│   └── <CODE>.json                   # Dữ liệu câu hỏi, kịch bản, giải thích và tài sản ảnh
├── assets/
│   ├── css/                          # palette.css, home.css & exam/*.css
│   ├── images/                       # Ảnh minh hoạ câu hỏi & texture hành tinh
│   └── js/
│       ├── data-loader.js            # Nạp data/<CODE>.json và khởi động trang đề
│       ├── languages.js              # i18n VI/EN & mẹo ôn thi (EXAM_TIPS)
│       ├── statistics.js             # Chấm điểm, tính ngưỡng đạt & màn hình thống kê
│       ├── home/                     # Bản đồ sao 3D trang chủ
│       │   ├── catalog.js            # Danh mục đề (EXAM_CATALOG) & hành tinh trang trí
│       │   ├── exam-counts.js        # Số câu hỏi sinh tự động bởi `npm run sync`
│       │   ├── field-plot.js         # Canvas 2D + điều phối quỹ đạo / occlusion 3D
│       │   ├── controls.js           # Bảng điều khiển tốc độ, nhãn, sao/hành tinh, theme
│       │   ├── backdrops.js          # Nền vũ trụ procedural & thiên hà
│       │   ├── webgl-utils.js        # Helper tạo fullscreen quad shader WebGL
│       │   └── planets/              # Shader hành tinh (core, ringed, ice-moon, cosmic)
│       └── exam/                     # Ứng dụng luyện đề & thi thử
│           ├── main.js               # Khởi tạo, sự kiện & phím tắt
│           ├── prepare-exam.js       # Chuyển dữ liệu đề sang view model cho trình duyệt và CLI
│           ├── state.js              # Trạng thái phiên & khung giao diện
│           ├── study.js              # Chế độ Ôn tập, bộ lọc, bảng câu, Case Study modal
│           ├── mock-exam.js          # Thiết lập, đếm ngược, chấm bài & xem lại lịch sử
│           ├── question.js           # Render câu hỏi, đáp án & khối giải thích
│           ├── drag-drop.js          # Tương tác kéo thả & bàn phím cho câu drag_drop
│           ├── storage.js            # Đọc/ghi tiến độ, kiểm tra xung đột đa tab, import/export
│           ├── progress-store.js     # Lớp lưu trữ Web Locks + CAS snapshot
│           ├── progress-dialog.js    # Hộp thoại `<dialog>` xem trước khi import/khôi phục
│           └── utils.js              # Tiện ích DOM, escape, dialog, toast, zoom ảnh
└── tools/
    ├── validate-data.js              # Kiểm tra JSON Schema, tham chiếu, catalog/HTML & --sync
    ├── progress.test.mjs             # Unit test đồng bộ đa tab, thi thử & import/merge tiến độ
    └── catalog-validation.test.mjs   # Unit test tự động đếm câu & đối chiếu catalog/HTML
```

---

## 3. Chạy Local & Các lệnh CLI

### Cài đặt công cụ kiểm tra
Dùng Node.js 24 như CI. Dự án chỉ dùng 1 `devDependency` là `ajv` để kiểm tra JSON Schema:

```bash
npm ci
```

### Chạy trang web trên máy local
> **Lưu ý:** Không mở trực tiếp tệp `.html` qua giao thức `file://`, vì trình duyệt sẽ chặn ES Modules và lệnh `fetch("./data/<CODE>.json")`. Hãy mở bằng **VS Code Live Server** hoặc bất kỳ HTTP server cục bộ nào (ví dụ `npx serve .` hoặc `python -m http.server`).

### Các lệnh `npm` chính
| Lệnh | Tác dụng |
| :--- | :--- |
| `npm run sync` | Chạy `node tools/validate-data.js --sync`: kiểm tra toàn bộ `data/*.json`, **tự động cập nhật** số câu hỏi vào `assets/js/home/exam-counts.js`, rồi chạy đối chiếu chéo toàn dự án. |
| `npm run validate` | Chạy `node tools/validate-data.js`: kiểm tra JSON Schema, toàn vẹn ID/ảnh/đáp án và đối chiếu chéo `exam-counts.js` ↔ `catalog.js` ↔ `data/*.json` ↔ `*.html`. |
| `npm test` | Chạy `validate-data.js` cùng toàn bộ unit tests (`tools/progress.test.mjs` và `tools/catalog-validation.test.mjs`). |
| `node tools/validate-data.js <file.json>` | Kiểm tra riêng lẻ một file ngân hàng câu hỏi (hữu ích khi kiểm tra nhanh 1 bộ đề trong `data/` hoặc bản nháp ngoài `data/`). |

### CI và GitHub Pages

Workflow [CI and GitHub Pages](.github/workflows/ci-pages.yml) chạy `npm ci` và `npm test` trên các lần push lên nhánh và trên pull request. Chỉ lần push hoặc chạy thủ công trên nhánh mặc định mới được deploy, và chỉ khi kiểm tra đã đạt.

Để dùng cổng kiểm tra này, đặt **Settings → Pages → Build and deployment → Source** thành **GitHub Actions** thay vì **Deploy from a branch**. Giữ `anest.dev` trong mục **Custom domain**: GitHub Pages không đọc `CNAME` khi deploy qua workflow tùy chỉnh.

---

## 4. Quy trình & Ghi chú vận hành bộ đề

### Khi thêm, bớt hoặc sửa câu hỏi trong bộ đề sẵn có
1. Chỉ chỉnh sửa tệp `data/<CODE>.json`.
2. Chạy `npm run sync` để cập nhật tự động `assets/js/home/exam-counts.js` và xác thực toàn bộ dữ liệu.
3. **Không** điền tay trường `questions` vào `EXAM_CATALOG` trong `assets/js/home/catalog.js` — trình kiểm tra sẽ báo lỗi nếu phát hiện `questions` bị hardcode.

### Khi thêm một bộ đề mới (`<CODE>`)
1. **Tạo ngân hàng câu hỏi** `data/<CODE>.json` tuân theo `data/exam.schema.json`:
   - `schema_version` phải là `1`, `meta.code` phải trùng chính xác với tên file `<CODE>`.
   - Mọi ảnh khai báo trong `assets` phải tồn tại thực tế trong `./assets/images/`.
2. **Tạo trang HTML** `<CODE>.html` (hoặc `__<CODE>.html` nếu muốn giữ ở trạng thái ẩn/nháp) bằng cách sao chép một trang đề sẵn có và kiểm tra **3 vị trí bắt buộc khớp `<CODE>`**:
   - Thẻ `<title><CODE> · Tên chứng chỉ</title>`
   - Khóa đọc theme fallback `localStorage.getItem("examtrainer.<CODE>")`
   - Thẻ `<script defer src="./assets/js/data-loader.js" data-exam="<CODE>"></script>`
   - *Lưu ý:* Không để tồn tại đồng thời cả `<CODE>.html` và `__<CODE>.html`.
3. **Đăng ký lên trang chủ (nếu muốn hiện trên bản đồ sao)**:
   - Thêm mục mới vào `EXAM_CATALOG` trong `assets/js/home/catalog.js` (không thêm trường `questions`).
   - `vendor` và `level` phải khớp chính xác với `meta.vendor` và `meta.level` trong `data/<CODE>.json`.
   - Ảnh `planetSrc` và `orbitPlanetSrc` phải tồn tại thực tế trong `assets/images/`.
   - Nếu trang HTML đang đặt tên `__<CODE>.html`, mục trong `EXAM_CATALOG` bắt buộc phải có `disabled: true`.
4. **(Tuỳ chọn)** Bổ sung chiến lược & mẹo làm bài vào `EXAM_TIPS` trong `assets/js/languages.js`.
5. **Đồng bộ và kiểm thử**:
   ```bash
   npm run sync
   npm test
   ```

### Khi tạm ẩn hoặc mở lại bộ đề trên trang chủ
- **Tạm ẩn nhưng vẫn giữ ngôi sao/hành tinh tĩnh trên quỹ đạo** (như `AB-731`):
  - Đổi tên `<CODE>.html` → `__<CODE>.html` và thêm `disabled: true` vào mục tương ứng trong `EXAM_CATALOG` (`assets/js/home/catalog.js`).
- **Mở lại bộ đề đã ẩn**:
  - Đổi tên `__<CODE>.html` → `<CODE>.html` và xóa `disabled: true` khỏi `EXAM_CATALOG`.
- **Cho phép truy cập qua đường dẫn trực tiếp nhưng không hiện trên bản đồ trang chủ** (như `AB-100`):
  - Giữ `<CODE>.html` và `data/<CODE>.json`, không thêm vào `EXAM_CATALOG`. Chạy `npm run sync` vẫn sẽ tự động ghi nhận số câu vào `exam-counts.js` và kiểm tra tính hợp lệ của HTML/JSON.

---

## 5. Ghi chú kỹ thuật & Hạng mục cần cải tiến (Review Notes)

Các điểm đã ghi nhận qua đợt rà soát dự án để theo dõi và xử lý dần:

### Trạng thái nội dung & Điều hướng
- [ ] **Trang chủ — `AB-100` & `AB-731`**: `AB-100` đã có đủ `AB-100.html` và `data/AB-100.json` nhưng chưa thêm vào `EXAM_CATALOG` (`catalog.js`); `AB-731` đang tạm ẩn (`__AB-731.html` + `disabled: true`).
- [ ] **SEO & mở tab mới ở trang chủ**: `index.html` dựng vệ tinh bằng `<button>` động dùng chung 1 thẻ `<a id="destLink">`, chưa có danh sách liên kết tĩnh / `<noscript>`, nên bot tìm kiếm khó thu thập link và người dùng chưa `Ctrl+Click` trực tiếp lên ngôi sao để mở tab mới được.

### Bảo mật DOM & Hiển thị ký tự đặc biệt
- [x] **Escape HTML cho phương án trả lời**: Đã bổ sung `decodeEntities()`, `safeHTML()` và nâng cấp `esc()`, `strip()` trong `assets/js/exam/utils.js`, đồng thời áp dụng đồng bộ cho `tx()` (`languages.js`), `question.js` (`dropdownHTML`, `stampHTML`, `answerText`, `bodyHTML`, `revealHTML`) và `drag-drop.js` (`dragBoardHTML`) — giữ nguyên thẻ định dạng hợp lệ & HTML entity sẵn có mà không double-escape, đồng thời escape triệt để thẻ lạ (`<tool_use>`, `List<String>`) và payload XSS.
- [x] **Hàm `zoom(src)`** (`assets/js/exam/utils.js`): Đã chuyển sang tạo phần tử `<img>` bằng DOM API và gán `.src` trực tiếp bên trong `<dialog class="modal-dialog zoom-dialog">`.

### Hiệu năng
- [ ] **Gộp WebGL context trên trang chủ**: `createFullscreenQuadProgram()` (`assets/js/home/webgl-utils.js`) đang tạo riêng mỗi WebGL context cho từng hành tinh (`core`, `ringed`, `ice-moon`, và 4 hành tinh trong `cosmic.js` = tối đa **7 active contexts**, chưa có xử lý `webglcontextlost`), sát ngưỡng giới hạn 8 contexts trên iOS/mobile. Nên gộp về 1 shared offscreen WebGL context.
- [ ] **Tối ưu khởi tạo nền vũ trụ**: `bakeGrandSpiralGalaxy()` trong `assets/js/home/backdrops.js` chạy đồng bộ trên CPU lúc tải trang (3 thiên hà ~205.000 pixel nhiều tầng `fbm`). Có thể chuyển sang bake bằng GPU shader trong cùng WebGL pass của `backdrops.js` trước khi gọi `loseContext()`.
- [x] **Tối ưu tải tài nguyên (CSS `@import` & ảnh tải thừa)**:
  - Đã xóa `src="./assets/images/planet-ccdv.jpg"` mặc định trên `#planetImg` ẩn trong `index.html`, bỏ preload mù quáng mọi ảnh trong `assets/js/home/main.js`, và chỉ tải ảnh 2D khi thực sự cần hiển thị (`field-plot.js`, `controls.js`).
  - Đã thay `assets/css/exam.css` (`@import` nối tiếp) bằng 4 thẻ `<link rel="stylesheet">` trực tiếp trong toàn bộ trang đề `*.html` và thêm kiểm tra chặn trong `tools/validate-data.js`.
- [ ] **Tối ưu DOM lớn ở `List View`**: Cân nhắc render theo lô hoặc trì hoãn dựng `<details>` giải thích cho các bộ đề lớn (như `CCAR-F` với 338 câu).

### UX, Accessibility & Đa ngôn ngữ
- [x] **Đồng nhất thẻ `<dialog>`**: Đã chuyển toàn bộ modal (`dialog`, `helpDialog`, `examTipDialog`, `zoom` trong `assets/js/exam/utils.js` và `#caseModal` trong `assets/js/exam/study.js`) sang thẻ `<dialog>` chuẩn dùng `.showModal()`, cập nhật CSS tương ứng và xử lý phím tắt tương thích với Top Layer.
- [x] **Hoàn thiện i18n cho nhãn phần giải thích**: Các nhãn `MẸO NHỚ`, `ĐỀ HỎI GÌ`, `KIẾN THỨC LIÊN QUAN` và `Khuyến nghị:` đã được chuyển sang `languages.js` (`secTip`, `secAsk`, `secRelated`, `recLabel`) để đổi theo ngôn ngữ `VI`/`EN`.
- [ ] **Bỏ hardcode theo mã đề & phím tắt**: `useLetters = DATA.meta.code === "CCDV-P"` trong `assets/js/exam/question.js` nên chuyển sang cấu hình tổng quát; điều kiện phím tắt `/^[a-fA-F]$/` kèm `!== "f"` trong `assets/js/exam/main.js` đang dư chữ `F` và chưa hỗ trợ chọn đáp án từ phương án thứ 6 trở lên.

### Quy trình Dev, CI & Vệ sinh Repo
- [x] **GitHub Actions CI**: Tự động chạy `npm ci && npm test` trên push/PR; job deploy GitHub Pages yêu cầu job kiểm tra thành công.
- [x] **Cảnh báo ESM của Node**: Đã khai báo `"type": "module"` và chuyển trình kiểm tra dữ liệu sang ESM, giữ nguyên các lệnh CLI.
- [ ] **Dọn tài nguyên cũ khỏi nhánh deploy**: Khi không còn cần đối chiếu, cân nhắc dọn thư mục `BK/` (~3.7 MB), các file trang chủ nháp (`__home.html`, `__index.html`) và 4 file ảnh không còn được tham chiếu trong `assets/images/` (`deep-space.jpg`, `galaxy-disk.jpg`, `planet-aegis.jpg`, `planet-ccdv.png`).
