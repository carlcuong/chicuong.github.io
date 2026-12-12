"use strict";
/* exam.js – học sinh làm bài kiểm tra có giới hạn thời gian (?id=ID) hoặc xem danh sách / kết quả */
(function () {
  const user = Auth.require("student");
  if (!user) return;
  const { h, db, param, save, shuffle, stat, evalAttempt, uid } = LH;
  const root = document.getElementById("exam-root");

  // --- Quản lý interval: luôn dọn khi nộp bài hoặc rời trang để tránh rò rỉ ---
  let timerId = null;
  const stopTimer = () => { if (timerId !== null) { clearInterval(timerId); timerId = null; } };
  window.addEventListener("pagehide", stopTimer);

  const attemptOf = id => db.attempts.find(a => a.examId === id && a.userId === user.id);
  const courseTitle = id => (db.courses.find(c => c.id === id) || { title: "" }).title;

  const id = param("id");
  if (!id) return showList();
  const exam = db.exams.find(e => e.id === id);
  if (!exam) {
    root.append(h("div", { class: "card" }, h("p", {}, "Không tìm thấy bài kiểm tra."), h("a", { class: "btn", href: "exam.html" }, "Danh sách bài kiểm tra")));
    return;
  }
  const att = attemptOf(id);
  if (att) showResult(exam, att); else showStart(exam);

  // ---------- Danh sách ----------
  function showList() {
    root.replaceChildren(h("h1", { class: "page-title" }, "Bài kiểm tra"));
    if (!db.exams.length) root.append(h("p", { class: "muted" }, "Chưa có bài kiểm tra nào."));
    db.exams.forEach(e => {
      const at = attemptOf(e.id), ev = at ? evalAttempt(e, at) : null;
      root.append(h("div", { class: "card" }, h("div", { class: "row between" },
        h("div", {}, h("b", {}, e.title), h("div", { class: "muted" }, courseTitle(e.courseId) + " · " + e.questions.length + " câu · " + e.minutes + " phút")),
        h("div", { class: "row" },
          at ? (ev.final != null ? h("span", { class: "badge ok" }, "Điểm: " + ev.final) : h("span", { class: "badge warn" }, "Chờ chấm tự luận")) : null,
          h("a", { class: "btn sm", href: "exam.html?id=" + encodeURIComponent(e.id) }, at ? "Xem kết quả" : "Làm bài")))));
    });
  }

  // ---------- Màn hình bắt đầu ----------
  function showStart(exam) {
    root.replaceChildren(h("div", { class: "card" },
      h("h1", {}, exam.title), h("p", { class: "muted" }, courseTitle(exam.courseId)),
      h("p", {}, exam.questions.length + " câu, thời gian " + exam.minutes + " phút. Đồng hồ bắt đầu chạy khi bạn bấm “Bắt đầu”, bài sẽ tự nộp khi hết giờ và mỗi người chỉ được làm một lần."),
      h("div", { class: "row" }, h("button", { class: "btn lg", type: "button", onclick: () => start(exam) }, "Bắt đầu làm bài"), h("a", { class: "btn ghost", href: "exam.html" }, "Quay lại"))));
  }

  // ---------- Làm bài ----------
  function start(exam) {
    const startedAt = Date.now();
    const endTime = startedAt + exam.minutes * 60000;          // dùng MỐC kết thúc, không đếm lùi từng giây
    const order = shuffle(exam.questions);                      // xáo trộn thứ tự câu hỏi
    const fields = {};
    let done = false;
    const timerEl = h("div", { class: "timer", role: "timer", "aria-live": "off" }, "");
    const form = h("form", { novalidate: true, onsubmit: e => { e.preventDefault(); if (confirm("Nộp bài ngay?")) submit(false); } });

    order.forEach((q, i) => {
      const fs = h("fieldset", { class: "q" }, h("legend", {}, "Câu " + (i + 1) + (q.type === "essay" ? " (tự luận)" : "")), h("p", {}, q.text));
      if (q.type === "mcq") q.options.forEach((o, k) => fs.append(h("label", { class: "opt" }, h("input", { type: "radio", name: q.id, value: k }), h("span", {}, "ABCD"[k] + ". " + o))));
      else { fields[q.id] = h("textarea", { maxlength: 3000, rows: 4, placeholder: "Nhập câu trả lời…" }); fs.append(fields[q.id]); }
      form.append(fs);
    });
    form.append(h("button", { class: "btn", type: "submit" }, "Nộp bài"));

    function submit(auto) {
      if (done) return;                                         // chặn nộp hai lần
      done = true; stopTimer();
      const answers = {};
      exam.questions.forEach(q => {
        if (q.type === "mcq") { const c = form.querySelector('input[name="' + q.id + '"]:checked'); if (c) answers[q.id] = Number(c.value); }
        else answers[q.id] = fields[q.id].value.trim().slice(0, 3000);
      });
      const attempt = { id: uid(), examId: exam.id, userId: user.id, answers, essayScores: {}, at: Date.now(), seconds: Math.min(exam.minutes * 60, Math.round((Date.now() - startedAt) / 1000)) };
      db.attempts.push(attempt); save();
      if (auto) alert("Đã hết giờ, bài làm của bạn được tự động nộp.");
      showResult(exam, attempt);
    }
    function tick() {
      const left = endTime - Date.now();
      if (left <= 0) { timerEl.textContent = "00:00"; submit(true); return; }
      const s = Math.ceil(left / 1000);
      timerEl.textContent = String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
      timerEl.classList.toggle("low", s <= 60);
    }
    root.replaceChildren(h("div", { class: "row between" }, h("h1", {}, exam.title), timerEl), form);
    tick();
    timerId = setInterval(tick, 250);
  }

  // ---------- Kết quả + đáp án (chỉ xem sau khi đã nộp) ----------
  function showResult(exam, att) {
    const ev = evalAttempt(exam, att);
    root.replaceChildren(
      h("div", { class: "row between" }, h("h1", { class: "page-title" }, "Kết quả: " + exam.title), h("a", { class: "btn ghost sm", href: "exam.html" }, "← Danh sách")),
      h("div", { class: "grid" },
        stat("Trắc nghiệm đúng", ev.mcqCorrect + "/" + ev.mcqTotal),
        stat("Điểm tổng (thang 10)", ev.final != null ? ev.final : "Chờ chấm"),
        stat("Thời gian làm", Math.floor(att.seconds / 60) + " phút " + (att.seconds % 60) + " giây")));
    exam.questions.forEach((q, i) => {
      const card = h("div", { class: "card" }, h("b", {}, "Câu " + (i + 1) + ". " + q.text));
      if (q.type === "mcq") {
        const mine = att.answers[q.id];
        card.append(h("p", {}, "Bạn chọn: ", mine == null ? "(bỏ trống)" : q.options[mine], " ", h("span", { class: "badge " + (mine === q.answer ? "ok" : "danger") }, mine === q.answer ? "Đúng" : "Sai")));
        if (mine !== q.answer) card.append(h("p", { class: "muted" }, "Đáp án đúng: " + q.options[q.answer]));
      } else {
        const sc = (att.essayScores || {})[q.id];
        card.append(h("p", { class: "prewrap" }, att.answers[q.id] || "(bỏ trống)"), h("span", { class: "badge " + (typeof sc === "number" ? "ok" : "warn") }, typeof sc === "number" ? "Điểm: " + sc + "/10" : "Chờ giảng viên chấm"));
      }
      root.append(card);
    });
  }
})();
