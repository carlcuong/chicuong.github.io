"use strict";
/* courses.js – trang danh sách khóa học: tìm kiếm + hiển thị tiến độ (học sinh) */
(function () {
  const { h, db, norm, userName } = LH;
  const user = Auth.current();
  const list = document.getElementById("course-list");
  const search = document.getElementById("search");
  const count = document.getElementById("count");
  const empty = document.getElementById("empty");

  function percent(course) {
    if (!user || user.role !== "student") return null;
    const done = ((db.progress[user.id] || {})[course.id] || []).length;
    return Math.round((done / course.chapters.length) * 100);
  }

  function card(c) {
    const pct = percent(c);
    return h("article", { class: "card course" },
      h("div", { class: "cover" }, c.image ? h("img", { src: c.image, alt: "Bìa khóa học " + c.title, width: 640, height: 360, loading: "lazy" }) : c.icon),
      h("div", { class: "body" },
        h("span", { class: "badge" }, c.level),
        h("h3", {}, c.title),
        h("p", { class: "muted" }, c.desc),
        h("div", { class: "muted" }, c.chapters.length + " chương · GV: " + userName(c.teacherId)),
        pct !== null ? [
          h("div", { class: "progress", role: "progressbar", "aria-valuenow": pct, "aria-valuemin": 0, "aria-valuemax": 100, "aria-label": "Tiến độ khóa học" }, h("div", { style: "width:" + pct + "%" })),
          h("span", { class: "muted" }, "Hoàn thành " + pct + "%")
        ] : null,
        h("a", { class: "btn", href: "chapter.html?course=" + encodeURIComponent(c.id) }, "Vào học")));
  }

  function render() {
    const q = norm(search.value);
    const items = db.courses.filter(c => !q || norm(c.title).includes(q) || norm(c.desc).includes(q));
    list.replaceChildren(...items.map(card));      // textContent/DOM API: không chèn HTML thô
    if (!items.length) {
      empty.textContent = "Không tìm thấy khóa học nào khớp với “" + search.value.trim().slice(0, 50) + "”.";
      empty.hidden = false; count.textContent = "";
    } else {
      empty.hidden = true; count.textContent = "Hiển thị " + items.length + " / " + db.courses.length + " khóa học";
    }
  }
  search.addEventListener("input", render);
  render();
})();
