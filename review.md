Số lượng WebGL context đồng thời trên trang chủ chạm ngưỡng giới hạn di động:
    Mỗi gọi hàm createFullscreenQuadProgram() (webgl-utils.js) giữ một WebGL context riêng: 3 context lúc mở trang (liquidCore, ringedPlanet, iceMoonPlanet) + 4 context khi mở ngăn New Planets (cosmic.js) = 7 active WebGL contexts (chưa có trình xử lý webglcontextlost). Trên iOS Safari / trình duyệt di động (giới hạn thường là 8 context), context cũ nhất rất dễ bị thu hồi làm mất hình lõi trung tâm. Khuyến nghị: Dùng chung 1 offscreen WebGL context cho tất cả shader hành tinh.

Tác vụ CPU đồng bộ nặng khi khởi tạo trang chủ:
    backdrops.js chạy đồng bộ bakeGrandSpiralGalaxy() 3 lần trên luồng chính (~205.000 pixel với nhiều lớp fbm 4-octave bằng JS thuần + >1.000 gradient 2D) ngay khi mở trang. Chuyển phần vẽ thiên hà này vào cùng WebGL shader của backdrops.js (trước dòng loseContext()) sẽ giảm thời gian khởi tạo trên điện thoại xuống gần như tức thì.

Render toàn bộ DOM ở List View với bộ đề lớn:
    Với CCAR-F (338 câu, file JSON 1.53 MB), viewStudy() ở chế độ mặc định list (study.js) dựng lại toàn bộ 338 thẻ <article> kèm khối giải thích vào #view.innerHTML mỗi khi lọc hoặc đổi ngôn ngữ. Nên render theo lô (IntersectionObserver) hoặc trì hoãn dựng HTML phần <details> giải thích cho đến khi câu hỏi được chấm/mở.

Thiếu CI tự động & cảnh báo ESM của Node:
    Chưa có workflow .github/workflows/ để tự động chạy npm test kiểm tra JSON Schema và unit test trước khi deploy GitHub Pages.
    Trộn lẫn CommonJS (tools/validate-data.js, data-loader.js) với ES Modules mà chưa khai báo "type": "module" trong package.json gây cảnh báo MODULE_TYPELESS_PACKAGE_JSON khi chạy test.
