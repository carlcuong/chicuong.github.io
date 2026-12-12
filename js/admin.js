"use strict";
/* ============================================================
   admin.js – trang quản trị hệ thống (admin.html)
   - Tài khoản quản trị tách riêng khỏi tài khoản giảng viên/học sinh.
   - Mật khẩu KHÔNG lưu dạng thô: lưu salt + mã băm PBKDF2-SHA256 (210.000 vòng).
   - Khóa tạm thời khi đăng nhập sai nhiều lần (đếm được lưu bền, tải lại trang không xóa).
   - Phiên đăng nhập tự hết hạn sau 15 phút không thao tác.
   LƯU Ý: bản demo chạy ở trình duyệt nên vẫn có thể bị can thiệp bằng DevTools.
   Hệ thống thật phải xác thực và phân quyền ở máy chủ.
   ============================================================ */
(function () {
  const { h, db, save, uid, setMsg, stat, fmtDT, roleName, resetDemo, norm } = LH;
  const root = document.getElementById("admin-root");

  const AKEY = "lhp_admin_v1", SKEY = "lhp_admin_session";
  const IDLE_MS = 15 * 60 * 1000;
  // Tài khoản quản trị mặc định: chỉ lưu salt + mã băm, không có mật khẩu thô trong mã nguồn
  const DEFAULT_CRED = { username: "admin", salt: "V3ErdmPKZzXr/zLEwlf9cQ==", hash: "CLIqm2KZ+psygl7T76ggN0QNr81kl1d9CXw6sKjHuwA=" };

  // ---------- Kho dữ liệu quản trị (tách khỏi dữ liệu lớp học) ----------
  let store = loadStore();
  function loadStore() {
    try {
      const d = JSON.parse(localStorage.getItem(AKEY));
      if (d && d.cred && typeof d.cred.hash === "string" && Array.isArray(d.log)) return d;
    } catch { /* hỏng => dùng mặc định */ }
    return { cred: { ...DEFAULT_CRED }, log: [], fails: 0, lockedUntil: 0 };
  }
  const persist = () => { try { localStorage.setItem(AKEY, JSON.stringify(store)); } catch { /* bỏ qua */ } };
  function log(event, detail) {                      // nhật ký hoạt động (giữ 200 mục gần nhất)
    store.log.unshift({ at: Date.now(), event, detail: detail || "" });
    store.log.length = Math.min(store.log.length, 200);
    persist();
  }

  // ---------- Phiên đăng nhập ----------
  function readSession() {
    try { const s = JSON.parse(sessionStorage.getItem(SKEY)); if (s && typeof s.t === "string" && Date.now() - s.last < IDLE_MS) return s; } catch { /* bỏ qua */ }
    return null;
  }
  function startSession() {
    const t = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, "0")).join("");
    sessionStorage.setItem(SKEY, JSON.stringify({ t, last: Date.now() }));
  }
  let lastTouch = 0;
  function touch() {                                  // ghi nhận có thao tác (tối đa 5 giây/lần)
    if (Date.now() - lastTouch < 5000) return;
    const s = readSession();
    if (s) { s.last = lastTouch = Date.now(); sessionStorage.setItem(SKEY, JSON.stringify(s)); }
  }
  document.addEventListener("click", touch);
  document.addEventListener("keydown", touch);

  // Interval kiểm tra hết hạn: tạo tối đa một cái, luôn dọn khi đăng xuất / rời trang
  let idleId = null;
  const stopIdle = () => { if (idleId !== null) { clearInterval(idleId); idleId = null; } };
  function startIdle() {
    if (idleId !== null) return;
    idleId = setInterval(() => { if (!readSession()) { stopIdle(); sessionStorage.removeItem(SKEY); render("Phiên đăng nhập đã hết hạn do không hoạt động."); } }, 10000);
  }
  window.addEventListener("pagehide", stopIdle);

  function logout() { log("Đăng xuất"); sessionStorage.removeItem(SKEY); stopIdle(); render(); }

  // ---------- Đăng nhập ----------
  async function tryLogin(username, password) {
    const now = Date.now();
    if (now < store.lockedUntil) return { error: "Đang bị khóa tạm thời. Thử lại sau " + Math.ceil((store.lockedUntil - now) / 1000) + " giây." };
    if (!window.crypto || !crypto.subtle) return { error: "Trình duyệt không hỗ trợ băm mật khẩu. Hãy mở bằng HTTPS hoặc localhost." };
    // Luôn băm mật khẩu dù tên đăng nhập sai để thời gian phản hồi không tiết lộ thông tin
    const hash = await Auth.hash(password, Auth.unb64(store.cred.salt));
    const userOk = Auth.safeEqual(username.trim().toLowerCase(), store.cred.username);
    const pwOk = Auth.safeEqual(hash, store.cred.hash);
    if (userOk && pwOk) { store.fails = 0; store.lockedUntil = 0; persist(); log("Đăng nhập thành công"); startSession(); return { ok: true }; }
    store.fails++;
    log("Đăng nhập thất bại", "lần sai thứ " + store.fails);
    if (store.fails % 5 === 0) {                                          // mỗi 5 lần sai: khóa 30s, 60s, 120s… tối đa 15 phút
      const ms = Math.min(30000 * 2 ** (store.fails / 5 - 1), IDLE_MS);
      store.lockedUntil = Date.now() + ms; persist();
      return { error: "Sai quá nhiều lần. Đã khóa " + Math.round(ms / 1000) + " giây." };
    }
    persist();
    return { error: "Tên đăng nhập hoặc mật khẩu không đúng." };            // không nói rõ cái nào sai
  }

  function renderLogin(note) {
    const user = h("input", { id: "a-user", maxlength: 50, autocomplete: "username" });
    const pw = h("input", { id: "a-pass", type: "password", maxlength: 128, autocomplete: "current-password" });
    const msg = h("p", { class: "msg", role: "alert" });
    if (note) setMsg(msg, note);
    root.replaceChildren(h("div", { class: "auth-box" }, h("h1", { class: "page-title" }, "Quản trị hệ thống"),
      h("form", { class: "card", novalidate: true, onsubmit: async e => {
        e.preventDefault();
        const btn = e.target.querySelector("button[type=submit]"); btn.disabled = true;
        try {
          const r = await tryLogin(user.value, pw.value);
          if (r.ok) render(); else { setMsg(msg, r.error); pw.value = ""; }
        } finally { btn.disabled = false; }
      } }, h("label", { for: "a-user" }, "Tên đăng nhập"), user, h("label", { for: "a-pass" }, "Mật khẩu"), pw, msg, h("button", { class: "btn", type: "submit" }, "Đăng nhập")),
      h("p", { class: "muted" }, "Khu vực dành cho quản trị viên. Mọi lần đăng nhập đều được ghi nhật ký.")));
  }

  // ---------- Khung trang quản trị ----------
  const TABS = [["overview", "Tổng quan"], ["users", "Người dùng"], ["log", "Nhật ký"], ["account", "Tài khoản quản trị"]];
  let resetting = null;                              // id người dùng đang được đặt lại mật khẩu
  let userFilter = "";

  function render(note) {
    if (!readSession()) { stopIdle(); return renderLogin(note); }
    startIdle();
    const tab = TABS.some(t => t[0] === location.hash.slice(1)) ? location.hash.slice(1) : "overview";
    const views = { overview: viewOverview, users: viewUsers, log: viewLog, account: viewAccount };
    root.replaceChildren(
      h("div", { class: "row between" }, h("h1", { class: "page-title" }, "Quản trị hệ thống"), h("button", { class: "btn ghost sm", type: "button", onclick: logout }, "Đăng xuất")),
      h("nav", { class: "tabs", "aria-label": "Mục quản trị" }, TABS.map(([k, t]) => h("a", { href: "#" + k, class: k === tab ? "on" : "", "aria-current": k === tab ? "page" : false }, t))),
      views[tab]());
  }
  window.addEventListener("hashchange", render);

  // ---------- Tổng quan ----------
  function viewOverview() {
    const u = db.users;
    const backup = () => {
      // Bản sao lưu KHÔNG chứa salt/mã băm mật khẩu
      const data = { ...db, users: db.users.map(({ salt, hash, ...rest }) => rest) };
      const a = h("a", { href: URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" })), download: "lophocplus-backup.json" });
      document.body.append(a); a.click(); a.remove(); log("Tải bản sao lưu dữ liệu");
    };
    return h("div", {},
      h("div", { class: "grid" }, stat("Tổng tài khoản", u.length), stat("Giảng viên", u.filter(x => x.role === "teacher").length), stat("Học sinh", u.filter(x => x.role === "student").length),
        stat("Tài khoản bị khóa", u.filter(x => x.locked).length), stat("Khóa học", db.courses.length), stat("Bài kiểm tra", db.exams.length), stat("Bài làm đã nộp", db.attempts.length), stat("Bài đăng diễn đàn", db.posts.length)),
      h("div", { class: "card" }, h("h3", {}, "Dữ liệu"), h("div", { class: "row" },
        h("button", { class: "btn ghost", type: "button", onclick: backup }, "Tải bản sao lưu (JSON)"),
        h("button", { class: "btn danger", type: "button", onclick: () => { if (confirm("Đặt lại toàn bộ dữ liệu lớp học về dữ liệu mẫu? Không thể hoàn tác.")) { log("Đặt lại dữ liệu demo"); resetDemo(); } } }, "Đặt lại dữ liệu demo")),
        h("p", { class: "muted" }, "Bản sao lưu không chứa mật khẩu. Việc đặt lại không ảnh hưởng đến tài khoản quản trị.")));
  }

  // ---------- Người dùng ----------
  function viewUsers() {
    const name = h("input", { maxlength: 50 }), email = h("input", { type: "email", maxlength: 254 }), pw = h("input", { type: "password", maxlength: 128, autocomplete: "new-password" });
    const msg = h("p", { class: "msg", role: "alert" });
    const create = h("form", { class: "card", novalidate: true, onsubmit: async e => {
      e.preventDefault();
      const n = name.value.replace(/\s+/g, " ").trim(), em = email.value.trim().toLowerCase();
      if (n.length < 2 || n.length > 50 || !Auth.NAME_RE.test(n)) return setMsg(msg, "Họ tên 2–50 ký tự, chỉ gồm chữ cái, khoảng trắng và dấu . ' -");
      if (!Auth.EMAIL_RE.test(em) || em.length > 254) return setMsg(msg, "Email không hợp lệ.");
      const pe = Auth.passwordError(pw.value); if (pe) return setMsg(msg, pe);
      if (db.users.some(u => u.email === em)) return setMsg(msg, "Email này đã tồn tại.");
      const salt = crypto.getRandomValues(new Uint8Array(16));
      db.users.push({ id: uid(), name: n, email: em, role: "teacher", salt: Auth.b64(salt), hash: await Auth.hash(pw.value, salt) });
      save(); log("Tạo tài khoản giảng viên", em); render();
    } }, h("h3", {}, "Tạo tài khoản giảng viên"), h("div", { class: "grid two", style: "margin:0" }, h("label", {}, "Họ và tên", name), h("label", {}, "Email", email)),
      h("label", {}, "Mật khẩu (từ 8 ký tự, có chữ hoa, chữ thường và số)", pw), msg, h("button", { class: "btn", type: "submit" }, "Tạo tài khoản"));

    const search = h("input", { type: "search", maxlength: 100, placeholder: "Lọc theo tên hoặc email…", "aria-label": "Lọc người dùng", value: userFilter });
    search.addEventListener("input", () => { userFilter = search.value; render(); const s = document.querySelector('input[type=search]'); if (s) { s.focus(); s.setSelectionRange(s.value.length, s.value.length); } });
    const q = norm(userFilter);
    const tbody = h("tbody");
    db.users.filter(u => !q || norm(u.name + " " + u.email).includes(q)).forEach(u => {
      tbody.append(h("tr", {}, h("td", {}, h("b", {}, u.name), h("div", { class: "muted" }, u.email)), h("td", {}, roleName(u.role)),
        h("td", {}, u.locked ? h("span", { class: "badge danger" }, "Đã khóa") : h("span", { class: "badge ok" }, "Hoạt động")),
        h("td", {}, h("div", { class: "row" },
          h("button", { class: "btn ghost sm", type: "button", onclick: () => { u.locked = !u.locked; save(); log(u.locked ? "Khóa tài khoản" : "Mở khóa tài khoản", u.email); render(); } }, u.locked ? "Mở khóa" : "Khóa"),
          h("button", { class: "btn ghost sm", type: "button", onclick: () => { resetting = resetting === u.id ? null : u.id; render(); } }, "Đặt lại mật khẩu"),
          h("button", { class: "btn danger sm", type: "button", onclick: () => {
            if (!confirm("Xóa tài khoản " + u.email + " cùng bài làm, tiến độ và bài nộp của họ?")) return;
            db.users = db.users.filter(x => x.id !== u.id);
            db.attempts = db.attempts.filter(a => a.userId !== u.id);
            delete db.progress[u.id];
            db.exercises.forEach(x => { x.subs = x.subs.filter(s => s.userId !== u.id); });
            save(); log("Xóa tài khoản", u.email); render();
          } }, "Xóa")))));
      if (resetting === u.id) {
        const np = h("input", { type: "password", maxlength: 128, autocomplete: "new-password", "aria-label": "Mật khẩu mới" }), rm = h("p", { class: "msg", role: "alert" });
        tbody.append(h("tr", {}, h("td", { colspan: 4 }, h("form", { novalidate: true, onsubmit: async e => {
          e.preventDefault();
          const pe = Auth.passwordError(np.value); if (pe) return setMsg(rm, pe);
          const salt = crypto.getRandomValues(new Uint8Array(16));
          u.salt = Auth.b64(salt); u.hash = await Auth.hash(np.value, salt);
          save(); log("Đặt lại mật khẩu", u.email); resetting = null; render();
        } }, h("div", { class: "row" }, h("span", {}, "Mật khẩu mới cho " + u.name + ":"), h("div", { style: "flex:1 1 220px" }, np), h("button", { class: "btn sm", type: "submit" }, "Lưu"),
          h("button", { class: "btn ghost sm", type: "button", onclick: () => { resetting = null; render(); } }, "Hủy")), rm))));
      }
    });
    return h("div", {}, create, h("div", { style: "margin-bottom:12px" }, search),
      h("div", { class: "card table-wrap" }, h("table", {}, h("thead", {}, h("tr", {}, ["Người dùng", "Vai trò", "Trạng thái", "Thao tác"].map(t => h("th", {}, t)))), tbody)));
  }

  // ---------- Nhật ký ----------
  function viewLog() {
    const tbody = h("tbody");
    store.log.forEach(r => tbody.append(h("tr", {}, h("td", {}, fmtDT(r.at)), h("td", {}, r.event), h("td", {}, r.detail))));
    return h("div", {}, h("div", { class: "row between" }, h("h2", {}, "Nhật ký hoạt động"),
      h("button", { class: "btn danger sm", type: "button", onclick: () => { if (confirm("Xóa toàn bộ nhật ký?")) { store.log = []; log("Đã xóa nhật ký"); render(); } } }, "Xóa nhật ký")),
      store.log.length ? h("div", { class: "card table-wrap" }, h("table", {}, h("thead", {}, h("tr", {}, ["Thời gian", "Sự kiện", "Chi tiết"].map(t => h("th", {}, t)))), tbody)) : h("p", { class: "muted" }, "Chưa có hoạt động nào."));
  }

  // ---------- Đổi mật khẩu quản trị ----------
  function viewAccount() {
    const cur = h("input", { type: "password", maxlength: 128, autocomplete: "current-password" });
    const nw = h("input", { type: "password", maxlength: 128, autocomplete: "new-password" });
    const cf = h("input", { type: "password", maxlength: 128, autocomplete: "new-password" });
    const msg = h("p", { class: "msg", role: "alert" });
    return h("div", { class: "auth-box" }, h("p", { class: "muted" }, "Tên đăng nhập: " + store.cred.username),
      h("form", { class: "card", novalidate: true, onsubmit: async e => {
        e.preventDefault();
        const btn = e.target.querySelector("button[type=submit]"); btn.disabled = true;
        try {
          const ok = Auth.safeEqual(await Auth.hash(cur.value, Auth.unb64(store.cred.salt)), store.cred.hash);
          if (!ok) { log("Đổi mật khẩu thất bại", "sai mật khẩu hiện tại"); return setMsg(msg, "Mật khẩu hiện tại không đúng."); }
          const pe = Auth.passwordError(nw.value, 10); if (pe) return setMsg(msg, pe);
          if (nw.value !== cf.value) return setMsg(msg, "Xác nhận mật khẩu không khớp.");
          const salt = crypto.getRandomValues(new Uint8Array(16));       // salt mới mỗi lần đổi
          store.cred.salt = Auth.b64(salt); store.cred.hash = await Auth.hash(nw.value, salt); persist();
          log("Đổi mật khẩu quản trị"); e.target.reset(); setMsg(msg, "Đã đổi mật khẩu.", true);
        } finally { btn.disabled = false; }
      } }, h("h3", {}, "Đổi mật khẩu"), h("label", {}, "Mật khẩu hiện tại", cur), h("label", {}, "Mật khẩu mới (từ 10 ký tự, có chữ hoa, chữ thường và số)", nw), h("label", {}, "Nhập lại mật khẩu mới", cf), msg,
        h("button", { class: "btn", type: "submit" }, "Đổi mật khẩu")));
  }

  render();
})();
