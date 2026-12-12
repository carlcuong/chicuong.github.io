"use strict";
/* chapter.js – xem nội dung từng chương của khóa học (?course=ID&ch=SỐ) và đánh dấu hoàn thành */
(function () {
  const { h, db, param, save } = LH;
  const root = document.getElementById("chapter-root");
  const user = Auth.current();
  const course = db.courses.find(c => c.id === param("course"));
  if (!course) {
    root.append(h("div", { class: "card" }, h("p", {}, "Không tìm thấy khóa học."), h("a", { class: "btn", href: "courses.html" }, "Về danh sách khóa học")));
    return;
  }
  const n = course.chapters.length;
  const idx = Math.min(Math.max(parseInt(param("ch"), 10) || 1, 1), n) - 1;   // chỉ số chương hợp lệ
  const chap = course.chapters[idx];
  const isStudent = !!user && user.role === "student";
  const doneList = () => {
    const p = db.progress[user.id] || (db.progress[user.id] = {});
    return p[course.id] || (p[course.id] = []);
  };
  const link = i => "chapter.html?course=" + encodeURIComponent(course.id) + "&ch=" + (i + 1);

  // code có thể là chuỗi hoặc danh sách { label, code }
  function codeBlocks(code) {
    const list = Array.isArray(code) ? code : [{ code }];
    return list.flatMap(c => [c.label ? h("p", { class: "muted", style: "margin:10px 0 4px" }, c.label) : null, h("pre", {}, h("code", {}, c.code))]);
  }
  function extras(chap) {
    return [
      chap.points && chap.points.length ? h("div", { class: "card", style: "background:var(--accent-soft);margin-top:14px" }, h("h3", {}, "Ghi nhớ"), h("ul", {}, chap.points.map(x => h("li", {}, x)))) : null,
      chap.mistakes && chap.mistakes.length ? h("div", { class: "card", style: "background:var(--warn-soft)" }, h("h3", {}, "Lỗi thường gặp"), h("ul", {}, chap.mistakes.map(x => h("li", {}, x)))) : null,
      chap.practice && chap.practice.length ? h("div", { class: "card" }, h("h3", {}, "Luyện tập"), h("ol", {}, chap.practice.map(x => h("li", {}, x)))) : null
    ];
  }
  // Phần chi tiết của khóa: cài đặt, đánh giá, lộ trình, hỏi đáp, thuật ngữ
  function detailBlocks() {
    const d = course.detail;
    if (!d) return [];
    return [
      h("h3", { style: "margin-top:16px" }, "Chuẩn bị môi trường"), h("ol", {}, d.setup.map(s => h("li", {}, s))),
      h("h3", { style: "margin-top:16px" }, "Cách đánh giá"), h("p", {}, d.assessment),
      h("h3", { style: "margin-top:16px" }, "Lộ trình tiếp theo"), h("p", {}, d.roadmap),
      h("h3", { style: "margin-top:16px" }, "Câu hỏi thường gặp"),
      ...d.faq.map(f => h("details", { style: "margin-bottom:6px" }, h("summary", {}, f.q), h("p", { class: "muted" }, f.a))),
      h("h3", { style: "margin-top:16px" }, "Thuật ngữ"),
      h("dl", { style: "display:grid;grid-template-columns:minmax(120px,auto) 1fr;gap:4px 14px;margin:0" },
        d.glossary.flatMap(g => [h("dt", { style: "font-weight:700" }, g.term), h("dd", { style: "margin:0" }, g.def)]))
    ];
  }
  function overviewCard() {
    const o = course.overview;
    if (!o) return null;
    const total = course.chapters.reduce((sum, c) => sum + c.minutes, 0);
    return h("details", { class: "card", open: idx === 0 },
      h("summary", {}, h("b", {}, "Giới thiệu khóa học")),
      h("p", { class: "muted", style: "margin-top:8px" }, course.chapters.length + " chương · khoảng " + Math.round(total / 60 * 10) / 10 + " giờ học"),
      h("p", {}, h("b", {}, "Đối tượng: "), o.audience), h("p", {}, h("b", {}, "Yêu cầu đầu vào: "), o.prereq),
      h("p", {}, h("b", {}, "Mục tiêu:")), h("ul", {}, o.goals.map(g => h("li", {}, g))),
      h("p", {}, h("b", {}, "Sau khóa học: "), o.outcome), ...detailBlocks());
  }

  function render() {
    const completed = isStudent ? doneList() : [];
    const pct = Math.round((completed.length / n) * 100);
    const isDone = completed.includes(chap.id);

    const side = h("aside", {},
      h("h3", {}, "Nội dung khóa học"),
      h("ul", { class: "chap-list" }, course.chapters.map((c, i) =>
        h("li", {}, h("a", { href: link(i), class: i === idx ? "on" : "", "aria-current": i === idx ? "page" : false },
          (completed.includes(c.id) ? "✓ " : "") + (i + 1) + ". " + c.title)))));
    if (isStudent) side.append(h("p", { class: "muted", style: "margin-top:12px" }, "Tiến độ: " + pct + "%"),
      h("div", { class: "progress", role: "progressbar", "aria-valuenow": pct, "aria-valuemin": 0, "aria-valuemax": 100, "aria-label": "Tiến độ" }, h("div", { style: "width:" + pct + "%" })));

    const complete = isStudent
      ? h("button", { class: "btn " + (isDone ? "ghost" : ""), type: "button", onclick: () => {
          const l = doneList();
          if (isDone) l.splice(l.indexOf(chap.id), 1); else l.push(chap.id);
          save(); render();
        } }, isDone ? "✓ Đã hoàn thành (bấm để bỏ)" : "Đánh dấu hoàn thành")
      : h("span", { class: "muted" }, user ? "Giảng viên xem ở chế độ đọc." : "Đăng nhập (học sinh) để lưu tiến độ học.");

    const article = h("article", { class: "card" },
      h("h2", {}, "Chương " + (idx + 1) + ": " + chap.title),
      h("p", { class: "muted" }, "Thời lượng khoảng " + chap.minutes + " phút"),
      chap.body.map(p => h("p", {}, p)),
      codeBlocks(chap.code),
      extras(chap),
      h("div", { class: "row between", style: "margin-top:14px" }, complete,
        h("div", { class: "row" },
          idx > 0 ? h("a", { class: "btn ghost", href: link(idx - 1) }, "← Chương trước") : null,
          idx < n - 1 ? h("a", { class: "btn", href: link(idx + 1) }, "Chương sau →") : null)));

    const exams = db.exams.filter(e => e.courseId === course.id);
    const exercises = db.exercises.filter(x => x.courseId === course.id);
    const related = h("div", { class: "card" }, h("h3", {}, "Luyện tập và kiểm tra"));
    if (!exams.length && !exercises.length) related.append(h("p", { class: "muted" }, "Khóa học này chưa có bài tập hoặc bài kiểm tra."));
    exams.forEach(e => related.append(h("p", {}, "📝 ", h("a", { href: "exam.html?id=" + encodeURIComponent(e.id) }, e.title), " (" + e.minutes + " phút)")));
    exercises.forEach(x => related.append(h("p", {}, "✏️ Bài tập: ", h("a", { href: user && user.role === "teacher" ? "teacher.html#exercises" : "dashboard.html#exercises" }, x.title), " (hạn " + x.due + ")")));

    root.replaceChildren(
      h("div", { class: "row between" }, h("h1", { class: "page-title" }, course.title), h("a", { class: "btn ghost sm", href: "courses.html" }, "← Tất cả khóa học")),
      h("div", { class: "layout" }, side, h("div", {}, overviewCard(), article, related)));
  }
  render();
})();
