async function loadExam(code, scriptUrl) {
  const [response, { prepareExam }] = await Promise.all([
    fetch("./data/" + code + ".json"),
    import(new URL("./exam/prepare-exam.js", scriptUrl).href)
  ]);
  if (!response.ok) throw new Error("HTTP " + response.status + " loading " + code);
  const data = prepareExam(await response.json(), code);
  const entryUrl = new URL("./exam/main.js", scriptUrl).href;
  const { initExam } = await import(entryUrl);
  initExam(data);
}

// Pure-JS SHA-256 fallback for non-secure contexts (e.g. LAN HTTP) where crypto.subtle is unavailable.
function sha256Fallback(bytes) {
  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];
  let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
  let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
  const bitLen = bytes.length * 8;
  const total = Math.ceil((bytes.length + 9) / 64) * 64;
  const msg = new Uint8Array(total);
  msg.set(bytes);
  msg[bytes.length] = 0x80;
  const view = new DataView(msg.buffer);
  view.setUint32(total - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(total - 4, bitLen >>> 0, false);
  const w = new Int32Array(64);
  const rotr = (x, n) => (x >>> n) | (x << (32 - n));
  for (let offset = 0; offset < total; offset += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getInt32(offset + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
    }
    let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + K[i] + w[i]) | 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0;
      d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    h0 = (h0 + a) | 0; h1 = (h1 + b) | 0; h2 = (h2 + c) | 0; h3 = (h3 + d) | 0;
    h4 = (h4 + e) | 0; h5 = (h5 + f) | 0; h6 = (h6 + g) | 0; h7 = (h7 + h) | 0;
  }
  return [h0, h1, h2, h3, h4, h5, h6, h7].map(v => (v >>> 0).toString(16).padStart(8, "0")).join("");
}

async function sha256Hex(text) {
  const bytes = new TextEncoder().encode(text);
  if (globalThis.crypto?.subtle) {
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
  }
  return sha256Fallback(bytes);
}

function readLang() {
  try {
    return localStorage.getItem("examtrainer.lang") === "en" ? "en" : "vi";
  } catch {
    return "vi";
  }
}

function showLoadError(code, error) {
  console.error(error);
  const text = location.protocol === "file:"
    ? "Hãy mở trang bằng Live Server hoặc GitHub Pages để tải bộ đề " + code + "."
    : "Không tải được bộ đề " + code + ". Vui lòng kiểm tra tệp dữ liệu và tải lại trang.";
  const boot = document.getElementById("appBoot");
  if (boot) {
    boot.className = "app-boot is-error";
    boot.setAttribute("role", "alert");
    boot.textContent = text;
  } else {
    const message = document.createElement("p");
    message.setAttribute("role", "alert");
    message.textContent = text;
    document.body.prepend(message);
  }
}

function mountPasswordGate(code, expectedHash, onUnlock) {
  const en = readLang() === "en";
  let host = document.getElementById("appBoot");
  if (!host) {
    host = document.createElement("div");
    host.id = "appBoot";
    document.body.prepend(host);
  }
  host.className = "app-gate";
  host.removeAttribute("role");
  host.removeAttribute("aria-live");

  const card = document.createElement("form");
  card.className = "app-gate-card";
  card.noValidate = true;

  const head = document.createElement("div");
  head.className = "app-gate-head";
  head.innerHTML = `<span class="app-gate-icon" aria-hidden="true">
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <rect x="4" y="11" width="16" height="10" rx="2"/>
      <path d="M8 11V7a4 4 0 0 1 8 0v4"/>
    </svg>
  </span>`;
  const titleWrap = document.createElement("div");
  const title = document.createElement("h1");
  title.className = "app-gate-title";
  title.textContent = code;
  const lead = document.createElement("p");
  lead.className = "app-gate-lead";
  lead.textContent = en
    ? "Enter password to access this exam."
    : "Nhập mật khẩu để truy cập bộ đề " + code + ".";
  titleWrap.append(title, lead);
  head.append(titleWrap);

  const field = document.createElement("div");
  field.className = "app-gate-field";
  const input = document.createElement("input");
  input.type = "password";
  input.className = "app-gate-input";
  input.autocomplete = "current-password";
  input.placeholder = en ? "Password" : "Mật khẩu";
  input.setAttribute("aria-label", en ? "Password" : "Mật khẩu");

  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "app-gate-eye";
  toggle.setAttribute("aria-pressed", "false");
  const eyeShow = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>`;
  const eyeHide = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.9 4.2A10.7 10.7 0 0 1 12 4c6.4 0 10 8 10 8a18.5 18.5 0 0 1-2.2 3.2M6.6 6.6A18.3 18.3 0 0 0 2 12s3.6 8 10 8a9.9 9.9 0 0 0 5.4-1.6M14.1 14.1a3 3 0 0 1-4.2-4.2M2 2l20 20"/></svg>`;
  toggle.innerHTML = eyeShow;
  toggle.setAttribute("aria-label", en ? "Show password" : "Hiện mật khẩu");
  toggle.addEventListener("click", () => {
    const show = input.type === "password";
    input.type = show ? "text" : "password";
    toggle.setAttribute("aria-pressed", String(show));
    toggle.setAttribute("aria-label", show ? (en ? "Hide password" : "Ẩn mật khẩu") : (en ? "Show password" : "Hiện mật khẩu"));
    toggle.innerHTML = show ? eyeHide : eyeShow;
    input.focus();
  });
  field.append(input, toggle);

  const err = document.createElement("p");
  err.className = "app-gate-err";
  err.setAttribute("role", "alert");
  err.hidden = true;

  const actions = document.createElement("div");
  actions.className = "app-gate-act";
  const back = document.createElement("a");
  back.className = "app-gate-back";
  back.href = "./index.html";
  back.textContent = en ? "← Home" : "← Trang chủ";
  const submit = document.createElement("button");
  submit.type = "submit";
  submit.className = "app-gate-btn";
  submit.textContent = en ? "Unlock" : "Mở khóa";
  actions.append(back, submit);

  input.addEventListener("input", () => {
    err.hidden = true;
    field.classList.remove("is-invalid");
  });

  card.addEventListener("submit", async event => {
    event.preventDefault();
    const val = input.value;
    if (!val) {
      err.textContent = en ? "Please enter the password." : "Vui lòng nhập mật khẩu.";
      err.hidden = false;
      field.classList.add("is-invalid");
      input.focus();
      return;
    }
    submit.disabled = true;
    try {
      const digest = await sha256Hex(val);
      if (digest !== expectedHash) {
        err.textContent = en ? "Incorrect password." : "Mật khẩu không đúng.";
        err.hidden = false;
        field.classList.add("is-invalid");
        submit.disabled = false;
        input.focus();
        input.select();
        return;
      }
      try { sessionStorage.setItem("examtrainer.auth." + code, expectedHash); } catch { /* Session storage blocked. */ }
      host.className = "app-boot";
      host.setAttribute("role", "status");
      host.setAttribute("aria-live", "polite");
      host.innerHTML = `<span class="app-boot-spinner" aria-hidden="true"></span><span></span>`;
      host.lastElementChild.textContent = en ? "Loading " + code + "…" : "Đang tải bộ đề " + code + "…";
      onUnlock();
    } catch (e) {
      submit.disabled = false;
      showLoadError(code, e);
    }
  });

  card.append(head, field, err, actions);
  host.replaceChildren(card);
  input.focus();
}

// Keep this browser entry point classic so currentScript provides data-exam.
{
  const script = document.currentScript;
  const code = script.dataset.exam;
  const passHash = (script.dataset.passHash || "").trim().toLowerCase();
  const scriptUrl = script.src || document.baseURI;
  const start = () => loadExam(code, scriptUrl).catch(error => showLoadError(code, error));

  let unlocked = !passHash;
  if (passHash) {
    try { unlocked = sessionStorage.getItem("examtrainer.auth." + code) === passHash; } catch { unlocked = false; }
  }
  if (unlocked) start();
  else mountPasswordGate(code, passHash, start);
}
