"use strict";
/* teacher.js – trang giảng viên: tổng quan, chấm bài tập, thống kê bài kiểm tra, tiến độ học sinh */
(function () {
  const user = Auth.require("teacher");
  if (!user) return;
  const { h, db, save, setMsg, stat, evalAttempt, userName, fmtDT, downloadCsv } = LH;
  const root = document.getElementById("teacher-root");
  const TABS = [["overview", "Tổng quan"], ["exercises", "Bài tập"], ["exams", "Bài kiểm tra"], ["students", "Học sinh"]];
  const students = () => db.users.filter(u => u.role === "student");
  const courseTitle = id => (db.courses.find(c => c.id === id) || { title: "" }).title;
  let examId = null;

  function render() {
    const tab = TABS.some(t => t[0] === location.hash.slice(1)) ? location.hash.slice(1) : "overview";
    const view = { overview: viewOverview, exercises: viewExercises, exams: viewExams, students: viewStudents }[tab]();
    root.replaceChildren(h("nav", { class: "tabs", "aria-label": "Mục quản lý" }, TABS.map(([k, t]) => h("a", { href: "#" + k, class: k === tab ? "on" : "", "aria-current": k === tab ? "page" : false }, t))), view);
  }
  window.addEventListener("hashchange", render);

  // ---------- Tổng quan ----------
  function viewOverview() {
    const pendingSubs = db.exercises.reduce((n, x) => n + x.subs.filter(s => s.score == null).length, 0);
    const pendingEssays = db.attempts.filter(a => { const e = db.exams.find(x => x.id === a.examId); return e && evalAttempt(e, a).pending > 0; }).length;
    return h("div", {},
      h("div", { class: "grid" }, stat("Học sinh", students().length), stat("Khóa học", db.courses.length), stat("Bài tập đã giao", db.exercises.length), stat("Bài nộp chờ chấm", pendingSubs),
        stat("Bài kiểm tra", db.exams.length), stat("Tự luận chờ chấm", pendingEssays), stat("Bài đăng diễn đàn", db.posts.length), stat("Mini-game", db.games.length)),
      h("div", { class: "card" }, h("h3", {}, "Tác vụ nhanh"), h("div", { class: "row" },
        h("a", { class: "btn", href: "create-exercise.html" }, "+ Giao bài tập"), h("a", { class: "btn", href: "create-exam.html" }, "+ Tạo bài kiểm tra"),
        h("a", { class: "btn ghost", href: "minigame.html" }, "Thiết kế mini-game"), h("a", { class: "btn ghost", href: "forum.html" }, "Diễn đàn"))));
  }

  // ---------- Bài tập: chấm điểm ----------
  function viewExercises() {
    const wrap = h("div", {}, h("div", { class: "row between" }, h("h2", {}, "Bài tập và bài nộp"), h("a", { class: "btn", href: "create-exercise.html" }, "+ Giao bài tập")));
    if (!db.exercises.length) wrap.append(h("p", { class: "muted" }, "Chưa có bài tập nào."));
    db.exercises.forEach(x => {
      const box = h("details", { class: "card" }, h("summary", {}, h("b", {}, x.title), " ", h("span", { class: "badge" }, courseTitle(x.courseId)), " ", h("span", { class: "badge warn" }, "Hạn " + x.due), " ", h("span", { class: "badge ok" }, x.subs.length + " bài nộp")));
      box.append(h("p", { class: "prewrap" }, x.desc));
      if (!x.subs.length) box.append(h("p", { class: "muted" }, "Chưa có bài nộp."));
      x.subs.forEach(s => {
        const score = h("input", { class: "mini-in", type: "number", min: 0, max: 10, step: 0.5, value: s.score == null ? "" : s.score, "aria-label": "Điểm" });
        const cmt = h("input", { maxlength: 200, value: s.comment || "", placeholder: "Nhận xét", "aria-label": "Nhận xét", style: "flex:1 1 200px" });
        const msg = h("p", { class: "msg", role: "alert" });
        box.append(h("div", { class: "comment" }, h("b", {}, userName(s.userId)), " · ", h("span", { class: "muted" }, fmtDT(s.at)), h("p", { class: "prewrap" }, s.text),
          h("div", { class: "row" }, score, cmt, h("button", { class: "btn sm", type: "button", onclick: () => {
            const v = Number(score.value);
            if (score.value === "" || isNaN(v) || v < 0 || v > 10) return setMsg(msg, "Điểm phải từ 0 đến 10.");
            s.score = v; s.comment = cmt.value.trim(); save(); setMsg(msg, "Đã lưu điểm.", true);
          } }, "Lưu điểm")), msg));
      });
      wrap.append(box);
    });
    return wrap;
  }

  // ---------- Bài kiểm tra: thống kê + chấm tự luận ----------
  function viewExams() {
    const wrap = h("div", {}, h("div", { class: "row between" }, h("h2", {}, "Thống kê bài kiểm tra"), h("a", { class: "btn", href: "create-exam.html" }, "+ Tạo bài kiểm tra")));
    if (!db.exams.length) return (wrap.append(h("p", { class: "muted" }, "Chưa có bài kiểm tra.")), wrap);
    const exam = db.exams.find(e => e.id === examId) || db.exams[0];
    wrap.append(h("div", { class: "card row between" },
      h("select", { "aria-label": "Chọn bài kiểm tra", style: "flex:1 1 260px", onchange: ev => { examId = ev.target.value; render(); } }, db.exams.map(e => h("option", { value: e.id, selected: e.id === exam.id }, e.title))),
      h("button", { class: "btn danger sm", type: "button", onclick: () => {
        if (!confirm("Xóa bài kiểm tra này và toàn bộ bài làm?")) return;
        db.exams = db.exams.filter(e => e.id !== exam.id); db.attempts = db.attempts.filter(a => a.examId !== exam.id); examId = null; save(); render();
      } }, "Xóa bài kiểm tra")));

    const rows = db.attempts.filter(a => a.examId === exam.id).map(a => ({ a, ev: evalAttempt(exam, a) }));
    const finals = rows.map(r => r.ev.final).filter(v => v != null);
    const avg = finals.length ? (finals.reduce((x, y) => x + y, 0) / finals.length).toFixed(1) : "–";
    wrap.append(h("div", { class: "grid" }, stat("Số bài nộp", rows.length), stat("Điểm trung bình", avg), stat("Cao nhất", finals.length ? Math.max(...finals) : "–"), stat("Thấp nhất", finals.length ? Math.min(...finals) : "–"), stat("Chờ chấm tự luận", rows.filter(r => r.ev.pending > 0).length)));

    const bar = (label, n, total) => h("div", { class: "bar-row" }, h("span", {}, label), h("div", { class: "track" }, h("div", { class: "fill", style: "width:" + (total ? n / total * 100 : 0) + "%" })), h("span", {}, String(n)));
    const bins = [["Yếu (< 5)", v => v < 5], ["Trung bình (5 – <6.5)", v => v >= 5 && v < 6.5], ["Khá (6.5 – <8)", v => v >= 6.5 && v < 8], ["Giỏi (≥ 8)", v => v >= 8]];
    wrap.append(h("div", { class: "card" }, h("h3", {}, "Phân bố điểm"), h("div", { class: "bars" }, bins.map(([l, fn]) => bar(l, finals.filter(fn).length, finals.length)))));
    wrap.append(h("div", { class: "card" }, h("h3", {}, "Số học sinh trả lời đúng từng câu trắc nghiệm"),
      h("div", { class: "bars" }, exam.questions.filter(q => q.type === "mcq").map((q, i) => bar("Câu " + (i + 1), rows.filter(r => r.a.answers[q.id] === q.answer).length, rows.length)))));

    const tbody = h("tbody");
    students().forEach(s => {
      const r = rows.find(x => x.a.userId === s.id);
      tbody.append(h("tr", {}, h("td", {}, s.name), h("td", {}, r ? r.ev.mcqCorrect + "/" + r.ev.mcqTotal : "–"), h("td", {}, r ? (r.ev.pending ? "Chờ chấm" : "Đã chấm") : "–"),
        h("td", {}, r ? (r.ev.final != null ? r.ev.final : "–") : "Chưa làm"), h("td", {}, r ? Math.floor(r.a.seconds / 60) + "p" + (r.a.seconds % 60) + "s" : "–")));
    });
    wrap.append(h("div", { class: "card" }, h("div", { class: "row between" }, h("h3", {}, "Bảng điểm"), h("button", { class: "btn ghost sm", type: "button", onclick: () => {
      const lines = [["Học sinh", "Trắc nghiệm đúng", "Tổng trắc nghiệm", "Tự luận chưa chấm", "Điểm tổng", "Thời gian (giây)"]];
      students().forEach(s => { const r = rows.find(x => x.a.userId === s.id); lines.push(r ? [s.name, r.ev.mcqCorrect, r.ev.mcqTotal, r.ev.pending, r.ev.final == null ? "" : r.ev.final, r.a.seconds] : [s.name, "", "", "", "", ""]); });
      downloadCsv("diem-" + exam.id + ".csv", lines);
    } }, "Xuất CSV")),
      h("div", { class: "table-wrap" }, h("table", {}, h("thead", {}, h("tr", {}, ["Học sinh", "Trắc nghiệm", "Tự luận", "Điểm tổng", "Thời gian"].map(t => h("th", {}, t)))), tbody))));

    const essays = exam.questions.filter(q => q.type === "essay");
    if (essays.length && rows.length) {
      const grading = h("div", { class: "card" }, h("h3", {}, "Chấm câu tự luận"));
      rows.forEach(r => essays.forEach(q => {
        const cur = (r.a.essayScores || {})[q.id];
        const inp = h("input", { class: "mini-in", type: "number", min: 0, max: 10, step: 0.5, value: typeof cur === "number" ? cur : "", "aria-label": "Điểm tự luận" });
        const msg = h("p", { class: "msg", role: "alert" });
        grading.append(h("div", { class: "comment" }, h("b", {}, userName(r.a.userId)), h("p", { class: "muted" }, q.text), h("p", { class: "prewrap" }, r.a.answers[q.id] || "(bỏ trống)"),
          h("div", { class: "row" }, inp, h("span", { class: "muted" }, "/ 10"), h("button", { class: "btn sm", type: "button", onclick: () => {
            const v = Number(inp.value);
            if (inp.value === "" || isNaN(v) || v < 0 || v > 10) return setMsg(msg, "Điểm phải từ 0 đến 10.");
            r.a.essayScores = r.a.essayScores || {}; r.a.essayScores[q.id] = v; save(); render();
          } }, "Lưu điểm")), msg));
      }));
      wrap.append(grading);
    }
    return wrap;
  }

  // ---------- Học sinh ----------
  function viewStudents() {
    const tbody = h("tbody");
    students().forEach(s => {
      const prog = db.courses.map(c => { const d = ((db.progress[s.id] || {})[c.id] || []).length; return c.title + ": " + Math.round(d / c.chapters.length * 100) + "%"; }).join(" · ");
      const finals = db.attempts.filter(a => a.userId === s.id).map(a => { const e = db.exams.find(x => x.id === a.examId); return e ? evalAttempt(e, a).final : null; }).filter(v => v != null);
      tbody.append(h("tr", {}, h("td", {}, h("b", {}, s.name), h("div", { class: "muted" }, s.email)), h("td", {}, prog),
        h("td", {}, db.attempts.filter(a => a.userId === s.id).length + " bài"), h("td", {}, finals.length ? (finals.reduce((a, b) => a + b, 0) / finals.length).toFixed(1) : "–"),
        h("td", {}, db.exercises.filter(x => x.subs.some(z => z.userId === s.id)).length + "/" + db.exercises.length)));
    });
    return h("div", {}, h("h2", {}, "Học sinh và tiến độ"), h("div", { class: "card table-wrap" }, h("table", {}, h("thead", {}, h("tr", {}, ["Học sinh", "Tiến độ khóa học", "Bài kiểm tra", "Điểm TB", "Bài tập đã nộp"].map(t => h("th", {}, t)))), tbody)));
  }
  render();
})();
