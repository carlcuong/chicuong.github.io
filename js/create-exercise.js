"use strict";
/* create-exercise.js – giảng viên giao bài tập mới và quản lý các bài đã giao */
(function () {
  const user = Auth.require("teacher");
  if (!user) return;
  const { h, db, save, uid, setMsg } = LH;
  const root = document.getElementById("exercise-root");
  const t = new Date();
  const today = t.getFullYear() + "-" + String(t.getMonth() + 1).padStart(2, "0") + "-" + String(t.getDate()).padStart(2, "0");

  const course = h("select", { "aria-label": "Khóa học" }, db.courses.map(c => h("option", { value: c.id }, c.title)));
  const title = h("input", { maxlength: 100 }), due = h("input", { type: "date", min: today });
  const desc = h("textarea", { maxlength: 1000, rows: 4 }), msg = h("p", { class: "msg", role: "alert" });
  const listBox = h("div");

  function renderList() {
    listBox.replaceChildren(h("h2", {}, "Bài tập đã giao"));
    if (!db.exercises.length) listBox.append(h("p", { class: "muted" }, "Chưa có bài tập nào."));
    db.exercises.forEach(x => listBox.append(h("div", { class: "card" }, h("div", { class: "row between" },
      h("div", {}, h("b", {}, x.title), h("div", { class: "muted" }, ((db.courses.find(c => c.id === x.courseId) || {}).title || "") + " · hạn " + x.due + " · " + x.subs.length + " bài nộp")),
      h("button", { class: "btn danger sm", type: "button", onclick: () => { if (confirm("Xóa bài tập này cùng các bài nộp?")) { db.exercises = db.exercises.filter(e => e.id !== x.id); save(); renderList(); } } }, "Xóa")))));
  }

  root.append(
    h("form", { class: "card", novalidate: true, onsubmit: e => {
      e.preventDefault();
      if (title.value.trim().length < 3) return setMsg(msg, "Tiêu đề cần ít nhất 3 ký tự.");
      if (desc.value.trim().length < 5) return setMsg(msg, "Hãy mô tả yêu cầu bài tập (ít nhất 5 ký tự).");
      if (!due.value || due.value < today) return setMsg(msg, "Hạn nộp phải từ hôm nay trở đi.");
      db.exercises.unshift({ id: uid(), courseId: course.value, title: title.value.trim(), desc: desc.value.trim(), due: due.value, subs: [] });
      save(); e.target.reset(); setMsg(msg, "Đã giao bài tập.", true); renderList();
    } }, h("h1", {}, "Giao bài tập mới"), h("label", {}, "Khóa học", course), h("label", {}, "Tiêu đề", title), h("label", {}, "Hạn nộp", due), h("label", {}, "Nội dung yêu cầu", desc), msg,
      h("div", { class: "row" }, h("button", { class: "btn", type: "submit" }, "Giao bài"), h("a", { class: "btn ghost", href: "teacher.html#exercises" }, "Về trang giảng viên"))),
    listBox);
  renderList();
})();
