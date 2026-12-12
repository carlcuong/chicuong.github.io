"use strict";
/* dashboard.js – bảng điều khiển học sinh: tiến độ khóa học, nộp bài tập, kết quả kiểm tra */
(function () {
  const user = Auth.require("student");
  if (!user) return;
  const { h, db, save, setMsg, stat, evalAttempt, fmtDT } = LH;
  const root = document.getElementById("dash-root");

  const done = c => ((db.progress[user.id] || {})[c.id] || []);
  const pct = c => Math.round((done(c).length / c.chapters.length) * 100);
  const attemptOf = id => db.attempts.find(a => a.examId === id && a.userId === user.id);
  const overdue = x => new Date(x.due + "T23:59:59") < new Date();
  const courseTitle = id => (db.courses.find(c => c.id === id) || { title: "" }).title;

  function exerciseCard(x) {
    const sub = x.subs.find(s => s.userId === user.id);
    const status = sub ? (sub.score != null ? h("span", { class: "badge ok" }, "Đã chấm: " + sub.score + "/10") : h("span", { class: "badge warn" }, "Đã nộp – chờ chấm"))
      : overdue(x) ? h("span", { class: "badge danger" }, "Quá hạn") : h("span", { class: "badge" }, "Chưa nộp");
    const card = h("div", { class: "card" },
      h("div", { class: "row between" }, h("b", {}, x.title), status),
      h("p", { class: "muted" }, courseTitle(x.courseId) + " · hạn nộp " + x.due),
      h("p", { class: "prewrap" }, x.desc));
    if (sub && sub.score != null) { card.append(h("p", {}, h("b", {}, "Nhận xét của giảng viên: "), sub.comment || "(không có)")); return card; }
    if (overdue(x) && !sub) return card;
    const text = h("textarea", { maxlength: 2000, rows: 4, placeholder: "Nhập bài làm của em…" }, sub ? sub.text : "");
    const msg = h("p", { class: "msg", role: "alert" });
    card.append(h("form", { novalidate: true, onsubmit: e => {
      e.preventDefault();
      if (text.value.trim().length < 5) return setMsg(msg, "Bài làm cần ít nhất 5 ký tự.");
      if (sub) { sub.text = text.value.trim(); sub.at = Date.now(); }
      else x.subs.push({ userId: user.id, text: text.value.trim(), at: Date.now(), score: null, comment: "" });
      save(); render();
    } }, text, msg, h("button", { class: "btn", type: "submit" }, sub ? "Cập nhật bài nộp" : "Nộp bài")));
    return card;
  }

  function render() {
    const finals = db.exams.map(e => { const at = attemptOf(e.id); return at ? evalAttempt(e, at).final : null; }).filter(v => v != null);
    const avg = finals.length ? (finals.reduce((a, b) => a + b, 0) / finals.length).toFixed(1) : "–";
    const todo = db.exercises.filter(x => !x.subs.some(s => s.userId === user.id) && !overdue(x)).length;
    const examsLeft = db.exams.filter(e => !attemptOf(e.id)).length;

    const courses = h("div", { class: "grid" }, db.courses.map(c => {
      const next = Math.min(c.chapters.findIndex(ch => !done(c).includes(ch.id)) === -1 ? c.chapters.length - 1 : c.chapters.findIndex(ch => !done(c).includes(ch.id)), c.chapters.length - 1);
      return h("div", { class: "card", style: "margin:0" }, h("b", {}, c.icon + " " + c.title),
        h("div", { class: "progress", style: "margin:10px 0 6px", role: "progressbar", "aria-valuenow": pct(c), "aria-valuemin": 0, "aria-valuemax": 100, "aria-label": "Tiến độ " + c.title }, h("div", { style: "width:" + pct(c) + "%" })),
        h("p", { class: "muted" }, done(c).length + "/" + c.chapters.length + " chương (" + pct(c) + "%)"),
        h("a", { class: "btn sm", href: "chapter.html?course=" + encodeURIComponent(c.id) + "&ch=" + (next + 1) }, pct(c) === 100 ? "Ôn lại" : "Tiếp tục học"));
    }));

    const tbody = h("tbody");
    db.exams.forEach(e => {
      const at = attemptOf(e.id), ev = at ? evalAttempt(e, at) : null;
      tbody.append(h("tr", {}, h("td", {}, e.title), h("td", {}, courseTitle(e.courseId)),
        h("td", {}, at ? (ev.final != null ? ev.final + "/10" : "Chờ chấm tự luận") : "Chưa làm"),
        h("td", {}, at ? fmtDT(at.at) : "–"),
        h("td", {}, h("a", { class: "btn ghost sm", href: "exam.html?id=" + encodeURIComponent(e.id) }, at ? "Xem" : "Làm bài"))));
    });

    root.replaceChildren(
      h("p", { class: "muted" }, "Xin chào, " + user.name + "!"),
      h("div", { class: "grid" }, stat("Bài tập cần nộp", todo), stat("Bài kiểm tra chưa làm", examsLeft), stat("Điểm kiểm tra trung bình", avg), stat("Khóa học đang học", db.courses.filter(c => done(c).length > 0).length)),
      h("h2", {}, "Khóa học của tôi"), courses,
      h("section", { id: "exercises" }, h("h2", {}, "Bài tập"), db.exercises.length ? db.exercises.map(exerciseCard) : h("p", { class: "muted" }, "Chưa có bài tập nào.")),
      h("section", { id: "results" }, h("h2", {}, "Kết quả kiểm tra"),
        h("div", { class: "card table-wrap" }, h("table", {}, h("thead", {}, h("tr", {}, ["Bài kiểm tra", "Khóa học", "Điểm", "Thời gian nộp", ""].map(t => h("th", {}, t)))), tbody))));
  }
  render();
})();
