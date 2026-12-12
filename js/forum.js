"use strict";
/* forum.js – diễn đàn: đăng bài, bình luận, thích, ghim/xóa (giảng viên), lọc theo chủ đề */
(function () {
  const user = Auth.require();                  // cần đăng nhập, mọi vai trò đều vào được
  if (!user) return;
  const { h, db, save, uid, setMsg, norm, fmtDT, userName, roleName } = LH;
  const root = document.getElementById("forum-root");
  const isT = user.role === "teacher";
  const CATS = ["Tất cả", "Thông báo", "Hỏi đáp", "Chia sẻ"];
  const state = { cat: "Tất cả" };

  // ----- Form đăng bài (giữ nguyên, không vẽ lại khi lọc để không mất nội dung đang gõ) -----
  const title = h("input", { maxlength: 120 }), body = h("textarea", { maxlength: 2000, rows: 3 });
  const cat = h("select", { "aria-label": "Chủ đề" }, ["Hỏi đáp", "Chia sẻ", ...(isT ? ["Thông báo"] : [])].map(c => h("option", { value: c }, c)));
  const msg = h("p", { class: "msg", role: "alert" });
  const form = h("form", { class: "card", novalidate: true, onsubmit: e => {
    e.preventDefault();
    if (title.value.trim().length < 3) return setMsg(msg, "Tiêu đề cần ít nhất 3 ký tự.");
    if (body.value.trim().length < 5) return setMsg(msg, "Nội dung cần ít nhất 5 ký tự.");
    if (cat.value === "Thông báo" && !isT) return setMsg(msg, "Chỉ giảng viên được đăng thông báo.");   // kiểm tra lại dù giao diện đã ẩn
    db.posts.unshift({ id: uid(), authorId: user.id, category: cat.value, title: title.value.trim(), body: body.value.trim(), at: Date.now(), pinned: false, likes: [], comments: [] });
    save(); form.reset(); setMsg(msg, "Đã đăng bài.", true); renderPosts();
  } }, h("h2", {}, "Đăng bài mới"), h("label", {}, "Chủ đề", cat), h("label", {}, "Tiêu đề", title), h("label", {}, "Nội dung", body), msg, h("button", { class: "btn", type: "submit" }, "Đăng bài"));

  // ----- Bộ lọc -----
  const chips = h("div", { class: "chips", role: "group", "aria-label": "Lọc theo chủ đề" });
  const search = h("input", { type: "search", maxlength: 100, placeholder: "Tìm bài đăng…", "aria-label": "Tìm bài đăng" });
  search.addEventListener("input", renderPosts);
  function renderChips() {
    chips.replaceChildren(...CATS.map(c => {
      const b = h("button", { class: "chip", type: "button", "aria-pressed": String(c === state.cat) }, c);
      b.addEventListener("click", () => { state.cat = c; renderChips(); renderPosts(); });
      return b;
    }));
  }

  const postsBox = h("div");
  function renderPosts() {
    const q = norm(search.value);
    const posts = db.posts
      .filter(p => (state.cat === "Tất cả" || p.category === state.cat) && (!q || norm(p.title + " " + p.body).includes(q)))
      .sort((a, b) => (b.pinned - a.pinned) || (b.at - a.at));
    postsBox.replaceChildren();
    if (!posts.length) postsBox.append(h("p", { class: "muted" }, "Không có bài đăng nào."));
    posts.forEach(p => postsBox.append(postCard(p)));
  }

  function postCard(p) {
    const liked = p.likes.includes(user.id);
    const author = db.users.find(u => u.id === p.authorId);
    const cInp = h("input", { maxlength: 300, placeholder: "Viết bình luận…", "aria-label": "Bình luận" }), cMsg = h("p", { class: "msg", role: "alert" });
    const card = h("article", { class: "card post" + (p.pinned ? " pinned" : "") },
      h("div", { class: "row between" }, h("b", {}, p.title), h("div", { class: "row" }, h("span", { class: "badge" }, p.category), p.pinned ? h("span", { class: "badge warn" }, "Đã ghim") : null)),
      h("div", { class: "muted" }, userName(p.authorId) + " (" + (author ? roleName(author.role) : "") + ") · " + fmtDT(p.at)),
      h("p", { class: "prewrap" }, p.body),
      h("div", { class: "row" },
        h("button", { class: "btn sm " + (liked ? "" : "ghost"), type: "button", onclick: () => { p.likes = liked ? p.likes.filter(x => x !== user.id) : [...p.likes, user.id]; save(); renderPosts(); } }, "👍 " + p.likes.length),
        isT ? h("button", { class: "btn ghost sm", type: "button", onclick: () => { p.pinned = !p.pinned; save(); renderPosts(); } }, p.pinned ? "Bỏ ghim" : "Ghim") : null,
        (isT || p.authorId === user.id) ? h("button", { class: "btn danger sm", type: "button", onclick: () => { if (confirm("Xóa bài đăng?")) { db.posts = db.posts.filter(x => x.id !== p.id); save(); renderPosts(); } } }, "Xóa") : null));
    p.comments.forEach(c => card.append(h("div", { class: "comment" }, h("b", {}, userName(c.authorId)), " · ", h("span", { class: "muted" }, fmtDT(c.at)), " ", c.text,
      (isT || c.authorId === user.id) ? h("button", { class: "btn danger sm", type: "button", style: "margin-left:8px", onclick: () => { p.comments = p.comments.filter(x => x.id !== c.id); save(); renderPosts(); } }, "Xóa") : null)));
    card.append(h("form", { class: "row", style: "margin-top:8px", novalidate: true, onsubmit: e => {
      e.preventDefault();
      if (cInp.value.trim().length < 2) return setMsg(cMsg, "Bình luận quá ngắn.");
      p.comments.push({ id: uid(), authorId: user.id, text: cInp.value.trim(), at: Date.now() }); save(); renderPosts();
    } }, h("div", { style: "flex:1 1 200px" }, cInp), h("button", { class: "btn sm", type: "submit" }, "Gửi")), cMsg);
    return card;
  }

  root.append(form, chips, h("div", { style: "margin-bottom:12px" }, search), postsBox);
  renderChips(); renderPosts();
})();
