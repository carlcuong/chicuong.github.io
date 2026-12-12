"use strict";
/* ============================================================
   auth.js – nạp trên mọi trang (sau main.js).
   Cung cấp đối tượng Auth (phiên đăng nhập, chặn truy cập theo vai trò)
   và xử lý form trên trang login.html.
   LƯU Ý: đây là bản demo chạy hoàn toàn ở trình duyệt. Hệ thống thật
   phải xác thực và phân quyền ở máy chủ.
   ============================================================ */
const Auth = (() => {
  const SK = "lhp_session";
  const b64 = bytes => btoa(String.fromCharCode(...bytes));
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

  const current = () => {
    try { const id = sessionStorage.getItem(SK); return LH.db.users.find(u => u.id === id && !u.locked) || null;   // tài khoản bị khóa coi như chưa đăng nhập
      } catch { return null; }
  };
  const home = u => (u.role === "teacher" ? "teacher.html" : "dashboard.html");

  // Băm mật khẩu bằng PBKDF2-SHA256 (Web Crypto) – không bao giờ lưu mật khẩu thô
  async function hash(password, salt) {
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: 210000, hash: "SHA-256" }, key, 256);
    return b64(new Uint8Array(bits));
  }
  function safeEqual(a, b) {                                // so sánh thời gian không đổi
    if (a.length !== b.length) return false;
    let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return d === 0;
  }
  // Chỉ cho phép chuyển hướng tới trang .html cùng thư mục (tránh open redirect)
  const safeNext = n => (typeof n === "string" && /^[a-z0-9-]+\.html(\?[\w=&.%-]*)?$/i.test(n) ? n : null);

  let fails = 0, lockedUntil = 0;
  async function login(email, password) {
    if (Date.now() < lockedUntil) return { error: "Quá nhiều lần thử. Vui lòng đợi " + Math.ceil((lockedUntil - Date.now()) / 1000) + " giây." };
    if (!window.crypto || !crypto.subtle) return { error: "Trình duyệt không hỗ trợ băm mật khẩu. Hãy mở bằng HTTPS hoặc localhost." };
    const user = LH.db.users.find(u => u.email === email.trim().toLowerCase());
    // Luôn băm dù không tìm thấy tài khoản, để thời gian phản hồi không lộ email nào tồn tại
    const h = await hash(password, user ? unb64(user.salt) : new Uint8Array(16));
    if (user && safeEqual(h, user.hash)) {
      if (user.locked) return { error: "Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên." };
      fails = 0; sessionStorage.setItem(SK, user.id); return { user };
    }
    if (++fails >= 5) { lockedUntil = Date.now() + 30000; fails = 0; return { error: "Sai quá nhiều lần. Đã khóa 30 giây." }; }
    return { error: "Email hoặc mật khẩu không đúng." };
  }

  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const NAME_RE = /^[\p{L}\p{M}' .-]+$/u;
  async function register({ name, email, password }) {
    name = name.replace(/\s+/g, " ").trim(); email = email.trim().toLowerCase();
    if (name.length < 2 || name.length > 50 || !NAME_RE.test(name)) return { error: "Họ tên 2–50 ký tự, chỉ gồm chữ cái, khoảng trắng và dấu . ' -" };
    if (!EMAIL_RE.test(email) || email.length > 254) return { error: "Email không hợp lệ." };
    if (password.length < 8 || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password)) return { error: "Mật khẩu cần ít nhất 8 ký tự gồm chữ hoa, chữ thường và số." };
    if (LH.db.users.some(u => u.email === email)) return { error: "Email này đã được đăng ký." };
    if (!window.crypto || !crypto.subtle) return { error: "Trình duyệt không hỗ trợ băm mật khẩu." };
    const salt = crypto.getRandomValues(new Uint8Array(16));
    // Tự đăng ký luôn là học sinh; tài khoản giảng viên do quản trị tạo
    const user = { id: LH.uid(), name, email, role: "student", salt: b64(salt), hash: await hash(password, salt) };
    LH.db.users.push(user); LH.save();
    sessionStorage.setItem(SK, user.id);
    return { user };
  }

  // Quy tắc mật khẩu dùng chung (trả về chuỗi lỗi, "" nếu hợp lệ)
  function passwordError(pw, minLen = 8) {
    if (pw.length < minLen || !/[a-z]/.test(pw) || !/[A-Z]/.test(pw) || !/\d/.test(pw)) return "Mật khẩu cần ít nhất " + minLen + " ký tự gồm chữ hoa, chữ thường và số.";
    return "";
  }

  function logout() { sessionStorage.removeItem(SK); location.href = "index.html"; }

  // Chặn truy cập: chưa đăng nhập => về login.html; sai vai trò => về trang của vai trò đó
  function require(role) {
    const u = current();
    if (!u) { location.replace("login.html?next=" + encodeURIComponent(location.pathname.split("/").pop() + location.search)); return null; }
    if (role && u.role !== role) { location.replace(home(u)); return null; }
    return u;
  }
  return { current, login, register, logout, require, home, safeNext, hash, b64, unb64, safeEqual, passwordError, EMAIL_RE, NAME_RE };
})();

// ===== Trang login.html =====
(function () {
  if (document.body.dataset.page !== "login") return;
  const { setMsg } = LH;
  const loginForm = document.getElementById("login-form"), regForm = document.getElementById("register-form");
  const showLogin = document.getElementById("show-login"), showReg = document.getElementById("show-register");
  const lMsg = document.getElementById("login-msg"), rMsg = document.getElementById("reg-msg");

  const done = user => { location.href = Auth.safeNext(LH.param("next")) || Auth.home(user); };
  if (Auth.current()) return done(Auth.current());

  function tab(isLogin) {
    loginForm.hidden = !isLogin; regForm.hidden = isLogin;
    showLogin.setAttribute("aria-pressed", String(isLogin)); showReg.setAttribute("aria-pressed", String(!isLogin));
  }
  showLogin.addEventListener("click", () => tab(true));
  showReg.addEventListener("click", () => tab(false));

  loginForm.addEventListener("submit", async e => {
    e.preventDefault();
    const btn = loginForm.querySelector("button[type=submit]"); btn.disabled = true;
    try {
      const r = await Auth.login(document.getElementById("l-email").value, document.getElementById("l-pass").value);
      if (r.error) { setMsg(lMsg, r.error); document.getElementById("l-pass").value = ""; } else done(r.user);
    } finally { btn.disabled = false; }
  });

  regForm.addEventListener("submit", async e => {
    e.preventDefault();
    if (!document.getElementById("r-terms").checked) return setMsg(rMsg, "Bạn cần đồng ý với điều khoản để tiếp tục.");
    const btn = regForm.querySelector("button[type=submit]"); btn.disabled = true;
    try {
      const r = await Auth.register({ name: document.getElementById("r-name").value, email: document.getElementById("r-email").value, password: document.getElementById("r-pass").value });
      if (r.error) setMsg(rMsg, r.error); else done(r.user);
    } finally { btn.disabled = false; }
  });

  // Nút điền nhanh tài khoản demo (mật khẩu Demo@1234)
  document.querySelectorAll("[data-demo]").forEach(b => b.addEventListener("click", () => {
    tab(true);
    document.getElementById("l-email").value = b.dataset.demo;
    document.getElementById("l-pass").value = "Demo@1234";
    document.getElementById("l-email").focus();
  }));
})();
