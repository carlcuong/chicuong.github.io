"use strict";
/* minigame.js – chơi mini-game (ghép thẻ, đố vui) và giảng viên tự thiết kế game từ nội dung nhập vào */
(function () {
  const { h, db, save, uid, shuffle, setMsg, userName, param } = LH;
  const user = Auth.current();
  const isT = !!user && user.role === "teacher";
  const root = document.getElementById("game-root");
  const playId = param("play");
  if (playId) return showPlay(playId);
  showList();

  // ---------- Danh sách + trình tạo game ----------
  function showList() {
    root.replaceChildren(h("h2", {}, "Danh sách game"));
    if (!db.games.length) root.append(h("p", { class: "muted" }, "Chưa có game nào."));
    db.games.forEach(g => root.append(h("div", { class: "card" }, h("div", { class: "row between" },
      h("div", {}, h("b", {}, g.title), h("div", { class: "muted" }, (g.type === "memory" ? "Ghép thẻ" : "Đố vui") + " · " + g.items.length + (g.type === "memory" ? " cặp" : " câu") + " · tạo bởi " + userName(g.authorId))),
      h("div", { class: "row" }, h("a", { class: "btn sm", href: "minigame.html?play=" + encodeURIComponent(g.id) }, "Chơi"),
        isT ? h("button", { class: "btn danger sm", type: "button", onclick: () => { if (confirm("Xóa game này?")) { db.games = db.games.filter(x => x.id !== g.id); save(); showList(); } } }, "Xóa") : null)))));
    root.append(isT ? builder() : h("p", { class: "muted" }, user ? "Chỉ giảng viên mới tạo được game mới." : "Đăng nhập bằng tài khoản giảng viên để tự thiết kế game."));
  }

  function builder() {
    const type = h("select", { "aria-label": "Loại game" }, h("option", { value: "memory" }, "Ghép thẻ (thuật ngữ – giải thích)"), h("option", { value: "quiz" }, "Đố vui (câu hỏi – 4 đáp án)"));
    const title = h("input", { maxlength: 80 });
    const data = h("textarea", { rows: 7, maxlength: 3000 });
    const msg = h("p", { class: "msg", role: "alert" });
    const hint = () => { data.placeholder = type.value === "memory"
      ? "Mỗi dòng một cặp, cách nhau bởi dấu |\nVí dụ:\nHà Nội | Thủ đô của Việt Nam\nH2O | Nước"
      : "Mỗi dòng: Câu hỏi | Đáp án đúng | Sai 1 | Sai 2 | Sai 3\nVí dụ:\n2 + 2 bằng mấy? | 4 | 3 | 5 | 22"; };
    type.addEventListener("change", hint); hint();
    return h("form", { class: "card", novalidate: true, onsubmit: e => {
      e.preventDefault();
      const isMem = type.value === "memory";
      if (title.value.trim().length < 3) return setMsg(msg, "Tên game cần ít nhất 3 ký tự.");
      const lines = data.value.split("\n").map(l => l.trim()).filter(Boolean);
      const cells = lines.map(l => l.split("|").map(x => x.trim()));
      let items;
      if (isMem) {
        if (lines.length < 3 || lines.length > 8) return setMsg(msg, "Cần từ 3 đến 8 cặp (mỗi cặp một dòng).");
        if (cells.some(c => c.length !== 2 || !c[0] || !c[1] || c[0].length > 60 || c[1].length > 60)) return setMsg(msg, "Mỗi dòng phải có đúng 2 phần, mỗi phần tối đa 60 ký tự.");
        items = cells.map(c => ({ a: c[0], b: c[1] }));
      } else {
        if (lines.length < 1 || lines.length > 15) return setMsg(msg, "Cần từ 1 đến 15 câu hỏi.");
        if (cells.some(c => c.length < 3 || c.length > 5 || c.some(x => !x || x.length > 100))) return setMsg(msg, "Mỗi dòng cần câu hỏi, đáp án đúng và 1–3 đáp án sai (tối đa 100 ký tự mỗi phần).");
        items = cells.map(c => ({ q: c[0], correct: c[1], wrong: c.slice(2) }));
      }
      db.games.unshift({ id: uid(), type: type.value, title: title.value.trim(), authorId: user.id, items });
      save(); showList();
    } }, h("h2", {}, "Tự thiết kế game mới"), h("label", {}, "Loại game", type), h("label", {}, "Tên game", title), h("label", {}, "Nội dung", data), msg, h("button", { class: "btn", type: "submit" }, "Tạo game"));
  }

  // ---------- Chơi ----------
  function showPlay(id) {
    const g = db.games.find(x => x.id === id);
    if (!g) { root.append(h("div", { class: "card" }, h("p", {}, "Không tìm thấy game."), h("a", { class: "btn", href: "minigame.html" }, "Danh sách game"))); return; }
    root.replaceChildren(h("div", { class: "row between" }, h("h2", {}, g.title), h("a", { class: "btn ghost sm", href: "minigame.html" }, "← Danh sách")), g.type === "memory" ? playMemory(g) : playQuiz(g));
  }

  function playMemory(g) {
    const cards = shuffle(g.items.flatMap((it, i) => [{ pair: i, text: it.a }, { pair: i, text: it.b }]));
    let first = null, lock = false, moves = 0, matched = 0;
    const movesEl = h("b", {}, "0"), result = h("p", { class: "msg ok", role: "status" });
    const board = h("div", { class: "mem" }, cards.map(c => {
      const btn = h("button", { class: "mcard", type: "button", "aria-label": "Thẻ úp" }, h("span", { class: "in" }, h("span", { class: "face back" }, "?"), h("span", { class: "face front" }, c.text)));
      btn.addEventListener("click", () => {
        if (lock || btn.classList.contains("flip") || btn.classList.contains("done")) return;   // tối đa 2 thẻ cùng lúc
        btn.classList.add("flip");
        if (!first) { first = { btn, c }; return; }
        moves++; movesEl.textContent = moves;
        const prev = first; first = null;
        if (prev.c.pair === c.pair) {
          prev.btn.classList.add("done"); btn.classList.add("done"); matched++;
          if (matched === g.items.length) result.textContent = "Chúc mừng! Bạn hoàn thành sau " + moves + " lượt lật.";
        } else {
          lock = true;
          setTimeout(() => { prev.btn.classList.remove("flip"); btn.classList.remove("flip"); lock = false; }, 900);
        }
      });
      return btn;
    }));
    return h("div", {}, h("p", {}, "Lượt lật: ", movesEl, ". Ghép mỗi thuật ngữ với phần giải thích tương ứng."), board, result);
  }

  function playQuiz(g) {
    const items = shuffle(g.items);
    let i = 0, score = 0;
    const box = h("div", { class: "card" });
    function show() {
      box.replaceChildren();
      if (i >= items.length) {
        box.append(h("h3", {}, "Hoàn thành!"), h("p", {}, "Điểm của bạn: " + score + "/" + items.length), h("button", { class: "btn", type: "button", onclick: () => { i = 0; score = 0; show(); } }, "Chơi lại"));
        return;
      }
      const it = items[i], opts = shuffle([it.correct, ...it.wrong]);
      let answered = false;
      const next = h("button", { class: "btn", type: "button", hidden: true, onclick: () => { i++; show(); } }, i === items.length - 1 ? "Xem kết quả" : "Câu tiếp theo");
      box.append(h("p", { class: "muted" }, "Câu " + (i + 1) + "/" + items.length), h("h3", {}, it.q),
        ...opts.map(o => {
          const b = h("button", { class: "btn ghost choice", type: "button" }, o);
          b.addEventListener("click", () => {
            if (answered) return; answered = true;
            if (o === it.correct) { score++; b.classList.add("right"); }
            else { b.classList.add("wrong"); [...box.querySelectorAll(".choice")].find(x => x.textContent === it.correct).classList.add("right"); }
            next.hidden = false;
          });
          return b;
        }), next);
    }
    show();
    return box;
  }
})();
