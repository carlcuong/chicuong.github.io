"use strict";
/* create-exam.js – giảng viên tạo bài kiểm tra: trắc nghiệm + tự luận, có giới hạn thời gian */
(function () {
  const user = Auth.require("teacher");
  if (!user) return;
  const { h, db, save, uid, setMsg } = LH;
  const root = document.getElementById("builder-root");

  const course = h("select", { "aria-label": "Khóa học" }, db.courses.map(c => h("option", { value: c.id }, c.title)));
  const title = h("input", { maxlength: 120 });
  const minutes = h("input", { type: "number", min: 1, max: 180, value: 15 });
  const list = h("div"), msg = h("p", { class: "msg", role: "alert" });
  const blocks = [];

  function addBlock(type) {
    const text = h("textarea", { maxlength: 500, rows: 2, placeholder: "Nội dung câu hỏi" });
    const block = { type, text, opts: [], radio: "r" + uid() };
    const box = h("fieldset", { class: "q" }, h("legend", {}, type === "mcq" ? "Câu trắc nghiệm" : "Câu tự luận"), text);
    if (type === "mcq") {
      for (let i = 0; i < 4; i++) {
        const inp = h("input", { maxlength: 150, placeholder: "Đáp án " + "ABCD"[i], "aria-label": "Đáp án " + "ABCD"[i] });
        block.opts.push(inp);
        box.append(h("label", { class: "opt" }, h("input", { type: "radio", name: block.radio, value: i, checked: i === 0, "aria-label": "Chọn đáp án " + "ABCD"[i] + " là đúng" }), inp));
      }
      box.append(h("p", { class: "muted" }, "Chọn nút tròn ở đáp án đúng."));
    }
    box.append(h("button", { class: "btn danger sm", type: "button", onclick: () => { blocks.splice(blocks.indexOf(block), 1); box.remove(); } }, "Xóa câu"));
    block.box = box; blocks.push(block); list.append(box);
  }
  addBlock("mcq");

  root.append(h("form", { class: "card", novalidate: true, onsubmit: e => {
    e.preventDefault();
    const m = Number(minutes.value);
    if (title.value.trim().length < 3) return setMsg(msg, "Tiêu đề cần ít nhất 3 ký tự.");
    if (!Number.isInteger(m) || m < 1 || m > 180) return setMsg(msg, "Thời gian phải là số nguyên từ 1 đến 180 phút.");
    if (!blocks.length) return setMsg(msg, "Cần có ít nhất 1 câu hỏi.");
    const questions = [];
    for (const b of blocks) {
      const q = { id: "q" + uid(), type: b.type, text: b.text.value.trim() };
      if (q.text.length < 5) return setMsg(msg, "Mỗi câu hỏi cần ít nhất 5 ký tự.");
      if (b.type === "mcq") {
        q.options = b.opts.map(o => o.value.trim());
        if (q.options.some(o => !o)) return setMsg(msg, "Câu trắc nghiệm cần điền đủ 4 đáp án.");
        q.answer = Number(b.box.querySelector('input[type="radio"]:checked').value);
      }
      questions.push(q);
    }
    db.exams.unshift({ id: uid(), courseId: course.value, title: title.value.trim(), minutes: m, authorId: user.id, questions });
    save();
    location.href = "teacher.html#exams";
  } },
    h("h1", {}, "Tạo bài kiểm tra"),
    h("label", {}, "Khóa học", course), h("label", {}, "Tiêu đề", title), h("label", {}, "Thời gian làm bài (phút)", minutes), list,
    h("div", { class: "row", style: "margin-top:12px" },
      h("button", { class: "btn ghost", type: "button", onclick: () => addBlock("mcq") }, "+ Trắc nghiệm"),
      h("button", { class: "btn ghost", type: "button", onclick: () => addBlock("essay") }, "+ Tự luận")),
    msg,
    h("div", { class: "row" }, h("button", { class: "btn", type: "submit" }, "Lưu bài kiểm tra"), h("a", { class: "btn ghost", href: "teacher.html#exams" }, "Hủy"))));
})();
