"use strict";
/* ============================================================
   main.js – nạp ĐẦU TIÊN trên mọi trang.
   Chứa: kho dữ liệu (LocalStorage) + dữ liệu mẫu, các hàm tiện ích
   dùng chung (LH.*) và phần header/footer của site.
   ============================================================ */
const LH = (() => {
  const KEY = "lhp_db_v1";
  const dtFmt = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" });
  const dFmt = new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium" });

  // ---------- Tiện ích ----------
  const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
  const param = name => new URLSearchParams(location.search).get(name);
  const norm = s => String(s).normalize("NFD").toLowerCase().replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/\s+/g, " ").trim();
  const fmtDT = ts => dtFmt.format(new Date(ts));
  const fmtD = ts => dFmt.format(new Date(ts));
  function shuffle(arr) {                                   // Fisher–Yates
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  // Tạo phần tử DOM. Chuỗi con luôn là text (không dùng innerHTML => chống XSS)
  function h(tag, props, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (k === "class") e.className = v;
      else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
      else if (v === true) e.setAttribute(k, "");
      else if (v !== false && v != null) e.setAttribute(k, v);
    }
    kids.flat().forEach(c => { if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(String(c))); });
    return e;
  }
  const setMsg = (el, text, ok) => { el.className = "msg " + (ok ? "ok" : "err"); el.textContent = text; };
  const stat = (label, value) => h("div", { class: "stat" }, h("b", {}, String(value)), h("span", { class: "muted" }, label));
  const roleName = r => (r === "teacher" ? "Giảng viên" : "Học sinh");

  function csvCell(v) {
    let s = String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;               // chống chèn công thức khi mở bằng Excel
    return '"' + s.replace(/"/g, '""') + '"';
  }
  function downloadCsv(filename, rows) {
    const blob = new Blob(["\ufeff" + rows.map(r => r.map(csvCell).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" });
    const a = h("a", { href: URL.createObjectURL(blob), download: filename });
    document.body.append(a); a.click(); a.remove();
  }

  // ---------- Danh mục nội dung (khóa học, đề kiểm tra, bài tập, game mẫu) ----------
  const CATALOG_VERSION = 3;       // tăng số này khi đổi nội dung mẫu để dữ liệu đã lưu được cập nhật
  function baseCatalog(t, day) {
    const R = String.raw;           // giữ nguyên dấu \ trong đoạn mã minh họa
    return {
      courses: [
        { id: "java", title: "Lập trình Java cơ bản", level: "Cơ bản", icon: "☕", image: "images/java-course.jpg", teacherId: "gv1",
          desc: "Làm quen với Java từ con số 0: cú pháp, kiểu dữ liệu, điều kiện, vòng lặp, mảng, phương thức và lập trình hướng đối tượng.",
          overview: {
            audience: "Người mới bắt đầu, sinh viên năm nhất ngành công nghệ thông tin hoặc người muốn học lập trình hướng đối tượng.",
            prereq: "Không yêu cầu kiến thức lập trình trước đó; biết sử dụng máy tính cơ bản.",
            goals: ["Viết và chạy được chương trình Java bằng JDK và một IDE", "Nắm vững biến, kiểu dữ liệu, điều kiện, vòng lặp, mảng và chuỗi", "Chia chương trình thành các phương thức, dùng đệ quy đơn giản", "Hiểu và áp dụng bốn trụ cột của lập trình hướng đối tượng", "Xử lý ngoại lệ và dùng ArrayList, HashMap"],
            outcome: "Tự viết được các chương trình quản lý nhỏ (danh sách sinh viên, máy tính bỏ túi, trò chơi đoán số) theo hướng đối tượng."
          },
          chapters: [
            { id: "j1", title: "Giới thiệu Java và môi trường lập trình", minutes: 20,
              body: ["Java là ngôn ngữ lập trình hướng đối tượng, đa nền tảng. Mã nguồn (.java) được trình biên dịch javac dịch thành bytecode (.class), sau đó máy ảo JVM thực thi. Nhờ vậy một chương trình có thể chạy trên Windows, macOS hay Linux (“viết một lần, chạy mọi nơi”).",
                     "Cần phân biệt ba khái niệm: JDK (bộ công cụ phát triển, gồm trình biên dịch), JRE (môi trường chạy) và JVM (máy ảo thực thi bytecode). Người học chỉ cần cài JDK.",
                     "Mỗi chương trình Java bắt đầu từ phương thức main nằm trong một lớp. Tên file phải trùng với tên lớp public và Java phân biệt chữ hoa, chữ thường."],
              code: [{ label: "Chương trình đầu tiên", code: R`public class HelloWorld {
    public static void main(String[] args) {
        System.out.println("Xin chào Java!");
    }
}` }, { label: "Biên dịch và chạy trong dòng lệnh", code: R`javac HelloWorld.java   // tạo HelloWorld.class (bytecode)
java HelloWorld         // JVM chạy chương trình` }],
              points: ["Java biên dịch ra bytecode rồi chạy trên JVM", "Tên file .java trùng tên lớp public", "Mỗi lệnh kết thúc bằng dấu chấm phẩy ;"],
              practice: ["Cài JDK và chạy chương trình in ra họ tên của bạn.", "Bỏ dấu chấm phẩy ở cuối một lệnh, biên dịch lại và đọc thông báo lỗi."] },
            { id: "j2", title: "Biến, kiểu dữ liệu và toán tử", minutes: 25,
              body: ["Java là ngôn ngữ kiểu tĩnh: mỗi biến phải khai báo kiểu trước khi dùng. Các kiểu nguyên thủy gồm byte, short, int, long, float, double, char và boolean. String không phải kiểu nguyên thủy mà là một lớp.",
                     "Phép chia hai số nguyên cho kết quả nguyên (5 / 2 = 2). Muốn kết quả thực, hãy dùng ít nhất một toán hạng kiểu double hoặc ép kiểu. Toán tử gồm số học, so sánh, logic (&&, ||, !) và gán.",
                     "Lớp Scanner dùng để nhập dữ liệu từ bàn phím. Khi so sánh chuỗi, luôn dùng equals() thay vì ==."],
              code: [{ label: "Biến và ép kiểu", code: R`int tuoi = 18;
double diem = 8.5;
boolean dauBai = true;
char xepLoai = 'A';
String ten = "An";

System.out.println(5 / 2);     // 2   (chia nguyên)
System.out.println(5 / 2.0);   // 2.5
int a = (int) 3.9;             // ép kiểu: a = 3` }, { label: "Nhập dữ liệu với Scanner", code: R`import java.util.Scanner;

public class Nhap {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        System.out.print("Nhập hai số: ");
        int a = sc.nextInt();
        int b = sc.nextInt();
        System.out.println("Tổng = " + (a + b));
    }
}` }],
              points: ["Chia hai số nguyên cho kết quả nguyên", "So sánh chuỗi dùng equals(), không dùng ==", "Ép kiểu thu hẹp có thể mất dữ liệu"],
              practice: ["Nhập hai số, in tổng, hiệu, tích và thương (kiểu double).", "Đổi nhiệt độ từ độ C sang độ F."] },
            { id: "j3", title: "Câu lệnh điều kiện và vòng lặp", minutes: 30,
              body: ["Dùng if – else if – else để rẽ nhánh, switch khi có nhiều giá trị cụ thể. Điều kiện luôn là biểu thức boolean.",
                     "Vòng lặp for dùng khi biết trước số lần lặp, while khi lặp theo điều kiện, do-while thực hiện thân vòng lặp ít nhất một lần. break thoát khỏi vòng lặp, continue bỏ qua lượt hiện tại."],
              code: [{ code: R`int diem = 8;
if (diem >= 8) {
    System.out.println("Giỏi");
} else if (diem >= 5) {
    System.out.println("Đạt");
} else {
    System.out.println("Chưa đạt");
}

for (int i = 1; i <= 5; i++) {
    if (i == 3) continue;       // bỏ qua i = 3
    System.out.println(i);
}

int n = 0;
while (n < 3) { n++; }` }],
              points: ["Dùng dấu ngoặc nhọn { } kể cả khi chỉ có một lệnh", "Cẩn thận vòng lặp vô hạn khi quên cập nhật biến điều kiện", "Phân biệt = (gán) và == (so sánh)"],
              practice: ["In bảng cửu chương của một số nhập từ bàn phím.", "Kiểm tra một số có phải số nguyên tố hay không.", "Tính tổng các số chẵn từ 1 đến n."] },
            { id: "j4", title: "Mảng và chuỗi", minutes: 30,
              body: ["Mảng lưu nhiều giá trị cùng kiểu, kích thước cố định, chỉ số bắt đầu từ 0 và thuộc tính length cho biết số phần tử. Truy cập ngoài phạm vi gây ArrayIndexOutOfBoundsException. Có thể duyệt mảng bằng for thường hoặc for-each, và có mảng hai chiều cho ma trận.",
                     "String là chuỗi bất biến (immutable): các phương thức như toUpperCase, substring luôn trả về chuỗi mới. Khi cần nối chuỗi nhiều lần trong vòng lặp, hãy dùng StringBuilder để hiệu quả hơn."],
              code: [{ code: R`int[] diem = {7, 9, 5, 8};
int tong = 0;
for (int d : diem) tong += d;
System.out.println("TB = " + (double) tong / diem.length);

String s = "Xin chào";
System.out.println(s.length());           // 8
System.out.println(s.toUpperCase());      // XIN CHÀO
System.out.println(s.substring(0, 3));    // Xin
System.out.println(s.equals("Xin chào")); // true

StringBuilder sb = new StringBuilder();
sb.append("a").append("b");               // "ab"` }],
              points: ["Chỉ số mảng từ 0 đến length - 1", "String bất biến, StringBuilder cho phép sửa", "Dùng Arrays.sort(), Arrays.toString() trong java.util.Arrays"],
              practice: ["Tìm giá trị lớn nhất và nhỏ nhất trong mảng.", "Đảo ngược một chuỗi.", "Đếm số nguyên âm trong chuỗi."] },
            { id: "j5", title: "Phương thức và đệ quy", minutes: 30,
              body: ["Phương thức gom một đoạn mã để dùng lại. Khai báo gồm kiểu trả về, tên, danh sách tham số và thân phương thức; dùng void nếu không trả về giá trị. Java truyền tham số theo giá trị: với kiểu nguyên thủy phương thức nhận bản sao, với đối tượng nhận bản sao của tham chiếu.",
                     "Nạp chồng (overloading) cho phép nhiều phương thức cùng tên nhưng khác danh sách tham số. Đệ quy là phương thức tự gọi chính nó và bắt buộc có điều kiện dừng."],
              code: [{ code: R`static int tong(int a, int b) { return a + b; }
static double tong(double a, double b) { return a + b; }   // nạp chồng

static long giaiThua(int n) {
    if (n <= 1) return 1;            // điều kiện dừng
    return n * giaiThua(n - 1);
}` }],
              points: ["Mỗi phương thức nên làm một việc rõ ràng", "Đệ quy phải có điều kiện dừng, nếu không sẽ gây StackOverflowError", "Biến cục bộ chỉ tồn tại trong phương thức khai báo nó"],
              practice: ["Viết phương thức isPrime(int n).", "Viết phương thức đệ quy tính số Fibonacci thứ n.", "Viết phương thức tìm ước chung lớn nhất của hai số."] },
            { id: "j6", title: "Lớp và đối tượng", minutes: 35,
              body: ["Lớp (class) là bản thiết kế, đối tượng (object) là một thể hiện cụ thể tạo bằng từ khóa new. Lớp gồm thuộc tính (dữ liệu) và phương thức (hành vi). Constructor là phương thức đặc biệt chạy khi tạo đối tượng; this trỏ đến chính đối tượng hiện tại.",
                     "Đóng gói (encapsulation): khai báo thuộc tính private và cho truy cập qua getter, setter để kiểm tra dữ liệu hợp lệ. Thành viên static thuộc về lớp chứ không thuộc từng đối tượng."],
              code: [{ code: R`public class SinhVien {
    private String ten;
    private double diem;

    public SinhVien(String ten, double diem) {
        this.ten = ten;
        setDiem(diem);
    }
    public String getTen() { return ten; }
    public double getDiem() { return diem; }
    public void setDiem(double diem) {
        if (diem < 0 || diem > 10) throw new IllegalArgumentException("Điểm phải từ 0 đến 10");
        this.diem = diem;
    }
}
// SinhVien sv = new SinhVien("An", 8.5);` }],
              points: ["Thuộc tính nên để private, truy cập qua getter/setter", "Constructor trùng tên lớp, không có kiểu trả về", "Nhiều đối tượng cùng lớp có dữ liệu riêng"],
              practice: ["Viết lớp HinhChuNhat có phương thức tính chu vi và diện tích.", "Viết lớp TaiKhoan với phương thức nạp và rút tiền, không cho số dư âm."] },
            { id: "j7", title: "Kế thừa, đa hình, lớp trừu tượng và interface", minutes: 40,
              body: ["Kế thừa (extends) cho phép lớp con dùng lại thuộc tính và phương thức của lớp cha, super gọi tới lớp cha. Ghi đè (@Override) cho phép lớp con thay đổi hành vi kế thừa.",
                     "Đa hình: một biến kiểu lớp cha có thể trỏ đến đối tượng lớp con, và phương thức được gọi là phiên bản của lớp con. Lớp trừu tượng (abstract) không tạo được đối tượng và có thể chứa phương thức chưa cài đặt. Interface mô tả một “hợp đồng” mà các lớp phải thực hiện; một lớp chỉ kế thừa được một lớp nhưng cài đặt được nhiều interface."],
              code: [{ code: R`abstract class DongVat {
    protected String ten;
    DongVat(String ten) { this.ten = ten; }
    abstract void keu();
}
class Cho extends DongVat {
    Cho(String ten) { super(ten); }
    @Override void keu() { System.out.println(ten + ": Gâu gâu"); }
}
class Meo extends DongVat {
    Meo(String ten) { super(ten); }
    @Override void keu() { System.out.println(ten + ": Meo meo"); }
}
interface BoiDuoc { void boi(); }

// DongVat[] ds = { new Cho("Mực"), new Meo("Tom") };
// for (DongVat d : ds) d.keu();    // đa hình` }],
              points: ["Kế thừa mô tả quan hệ “là một” (Chó là một Động vật)", "Luôn dùng @Override để trình biên dịch kiểm tra giúp", "Interface giúp các lớp khác nhau có chung khả năng"],
              practice: ["Tạo lớp cha Hinh và các lớp con HinhTron, HinhVuong có phương thức dienTich().", "Tạo interface DiChuyen và cho hai lớp khác nhau cài đặt."] },
            { id: "j8", title: "Xử lý ngoại lệ và Collections", minutes: 40,
              body: ["Ngoại lệ (exception) là sự cố xảy ra khi chương trình chạy. Dùng try – catch để bắt lỗi, finally để thực hiện đoạn mã luôn chạy, throw để tự ném ngoại lệ. Ngoại lệ checked bắt buộc xử lý hoặc khai báo throws, còn unchecked (như ArithmeticException) thì không.",
                     "Collections framework cung cấp cấu trúc dữ liệu linh hoạt hơn mảng: ArrayList (danh sách co giãn), HashMap (cặp khóa – giá trị), HashSet (tập không trùng lặp). Chúng dùng generics, ví dụ ArrayList<String>."],
              code: [{ code: R`try {
    int kq = 10 / Integer.parseInt("0");
} catch (ArithmeticException e) {
    System.out.println("Không chia được cho 0");
} catch (NumberFormatException e) {
    System.out.println("Chuỗi không phải số");
} finally {
    System.out.println("Luôn chạy");
}

ArrayList<String> ds = new ArrayList<>();
ds.add("An"); ds.add("Bình");
HashMap<String, Integer> diem = new HashMap<>();
diem.put("An", 9);
for (String ten : ds) System.out.println(ten + ": " + diem.getOrDefault(ten, 0));` }],
              points: ["Bắt ngoại lệ cụ thể trước, tổng quát sau", "Không bỏ trống khối catch", "Cần import java.util.* để dùng Collections"],
              practice: ["Viết chương trình nhập số nguyên, báo lỗi thân thiện nếu người dùng nhập chữ.", "Dùng HashMap đếm số lần xuất hiện của từng từ trong một câu."] }
          ] },
        { id: "cpp", title: "Lập trình C/C++ cơ bản", level: "Cơ bản", icon: "⚙️", teacherId: "gv1",
          desc: "Nền tảng của lập trình hệ thống: từ cú pháp C, con trỏ, quản lý bộ nhớ đến lập trình hướng đối tượng và STL trong C++.",
          overview: {
            audience: "Sinh viên công nghệ thông tin, người muốn hiểu cách máy tính xử lý bộ nhớ hoặc chuẩn bị học lập trình nhúng, game, hệ điều hành.",
            prereq: "Không yêu cầu kiến thức lập trình; nên có tư duy logic cơ bản và biết dùng dòng lệnh ở mức đơn giản.",
            goals: ["Biên dịch và chạy chương trình C/C++ bằng gcc/g++", "Dùng thành thạo biến, điều kiện, vòng lặp, mảng và chuỗi", "Hiểu địa chỉ bộ nhớ, con trỏ và truyền tham số bằng con trỏ", "Cấp phát và giải phóng bộ nhớ động đúng cách", "Làm quen lớp, đối tượng và thư viện chuẩn STL trong C++"],
            outcome: "Viết được chương trình quản lý dữ liệu bằng mảng, struct hoặc lớp, đồng thời nhận biết và tránh được các lỗi bộ nhớ phổ biến."
          },
          chapters: [
            { id: "c1", title: "Giới thiệu C/C++ và chương trình đầu tiên", minutes: 20,
              body: ["C ra đời năm 1972 (Dennis Ritchie), là ngôn ngữ thủ tục gần với phần cứng. C++ (Bjarne Stroustrup, thập niên 1980) mở rộng C với lập trình hướng đối tượng, template và thư viện chuẩn STL. Hầu hết mã C hợp lệ cũng chạy được trong C++.",
                     "Khác với Java hay Python, chương trình C/C++ được biên dịch thẳng thành mã máy nên chạy nhanh nhưng người lập trình phải tự quản lý bộ nhớ. Quy trình gồm tiền xử lý (#include, #define), biên dịch và liên kết.",
                     "Mọi chương trình bắt đầu từ hàm main. Giá trị trả về 0 báo chương trình kết thúc thành công."],
              code: [{ label: "C", code: R`#include <stdio.h>

int main(void) {
    printf("Xin chao C!\n");
    return 0;
}` }, { label: "C++", code: R`#include <iostream>

int main() {
    std::cout << "Xin chao C++!" << std::endl;
    return 0;
}` }, { label: "Biên dịch và chạy", code: R`gcc hello.c -o hello       # C
g++ hello.cpp -o hello     # C++
./hello` }],
              points: ["C/C++ biên dịch trực tiếp thành mã máy", "Mỗi chương trình có đúng một hàm main", "Phân biệt chữ hoa và chữ thường"],
              practice: ["Cài gcc/g++ (hoặc dùng trình biên dịch trực tuyến) và in ra họ tên của bạn.", "Cố ý viết sai một lệnh và đọc thông báo lỗi của trình biên dịch."] },
            { id: "c2", title: "Biến, kiểu dữ liệu và nhập xuất", minutes: 25,
              body: ["Các kiểu cơ bản gồm int, float, double, char (và bool trong C++ hoặc stdbool.h của C). Kích thước kiểu phụ thuộc hệ thống, dùng sizeof để kiểm tra. Biến cục bộ chưa khởi tạo chứa giá trị rác, vì vậy luôn gán giá trị ban đầu.",
                     "Trong C dùng printf/scanf với ký hiệu định dạng (%d cho int, %f cho float, %lf cho double, %c cho char, %s cho chuỗi); scanf cần dấu & trước tên biến. Trong C++ dùng cin >> và cout <<."],
              code: [{ label: "C", code: R`int a, b;
printf("Nhap hai so: ");
scanf("%d %d", &a, &b);          // bắt buộc có & trước tên biến
printf("Tong = %d\n", a + b);
printf("Kich thuoc int: %zu byte\n", sizeof(int));` }, { label: "C++", code: R`#include <iostream>
using namespace std;

int main() {
    int a, b;
    cout << "Nhap hai so: ";
    cin >> a >> b;
    cout << "Tong = " << a + b << endl;
}` }],
              points: ["Luôn khởi tạo biến trước khi dùng", "Quên & trong scanf là lỗi rất phổ biến", "Số nguyên có thể bị tràn khi vượt giới hạn kiểu"],
              practice: ["Nhập chiều dài, chiều rộng và in diện tích hình chữ nhật.", "In kích thước của các kiểu int, double, char bằng sizeof."] },
            { id: "c3", title: "Toán tử và câu lệnh điều kiện", minutes: 25,
              body: ["Toán tử số học gồm + - * / %, trong đó % chỉ dùng cho số nguyên và 5 / 2 cho kết quả 2. Toán tử so sánh trả về 1 (đúng) hoặc 0 (sai) trong C. Toán tử logic gồm &&, || và !.",
                     "Dùng if – else if – else để rẽ nhánh và switch khi so sánh với nhiều hằng số (nhớ break ở mỗi case). Toán tử ba ngôi ?: viết gọn phép chọn hai giá trị. Lỗi kinh điển: viết if (a = 5) (gán) thay vì if (a == 5) (so sánh)."],
              code: [{ code: R`int diem = 7;
if (diem >= 8) printf("Gioi\n");
else if (diem >= 5) printf("Dat\n");
else printf("Truot\n");

int chan = (diem % 2 == 0) ? 1 : 0;      // toán tử ba ngôi

switch (diem) {
    case 10: printf("Xuat sac\n"); break;
    default: printf("Binh thuong\n");
}` }],
              points: ["Phân biệt = (gán) và == (so sánh)", "Mỗi case trong switch cần break để không chạy tiếp xuống case sau", "Chia cho 0 là hành vi không xác định"],
              practice: ["Giải phương trình bậc nhất ax + b = 0.", "Nhập một năm và kiểm tra năm nhuận."] },
            { id: "c4", title: "Vòng lặp", minutes: 25,
              body: ["for dùng khi biết số lần lặp, while kiểm tra điều kiện trước khi lặp, do-while thực hiện thân vòng lặp ít nhất một lần. break thoát vòng lặp, continue bỏ qua lượt hiện tại.",
                     "Vòng lặp lồng nhau thường dùng để in hình hoặc duyệt ma trận: vòng ngoài điều khiển hàng, vòng trong điều khiển cột."],
              code: [{ code: R`for (int i = 1; i <= 5; i++) {
    for (int j = 1; j <= i; j++) printf("*");
    printf("\n");
}

int n = 5, tong = 0;
while (n > 0) { tong += n; n--; }
printf("Tong = %d\n", tong);` }],
              points: ["Chú ý điều kiện dừng để tránh vòng lặp vô hạn", "Lỗi lệch một đơn vị (off-by-one) hay gặp ở < và <=", "Khai báo biến trong for yêu cầu chuẩn C99 trở lên"],
              practice: ["In hình tam giác cân bằng dấu *.", "Tính tổng các chữ số của một số nguyên dương.", "Tìm tất cả số nguyên tố nhỏ hơn 100."] },
            { id: "c5", title: "Mảng và chuỗi", minutes: 30,
              body: ["Mảng lưu các phần tử cùng kiểu trong vùng nhớ liên tiếp, chỉ số bắt đầu từ 0. C/C++ không kiểm tra biên mảng: truy cập ngoài phạm vi gây hành vi không xác định và là nguyên nhân của nhiều lỗ hổng bảo mật (tràn bộ đệm).",
                     "Trong C, chuỗi là mảng char kết thúc bằng ký tự '\\0', được xử lý bằng các hàm trong string.h như strlen, strcpy, strcmp. C++ cung cấp std::string và std::vector an toàn, tiện lợi hơn."],
              code: [{ label: "C", code: R`#include <string.h>

int diem[5] = {7, 9, 5, 8, 6};
int max = diem[0];
for (int i = 1; i < 5; i++)
    if (diem[i] > max) max = diem[i];

char ten[20] = "An";                 // 'A', 'n', '\0'
printf("%zu\n", strlen(ten));        // 2` }, { label: "C++", code: R`#include <vector>
#include <string>

std::vector<int> v = {3, 1, 2};
v.push_back(4);
std::string s = "Xin chao";
s += "!";` }],
              points: ["Không có kiểm tra biên mảng, hãy tự kiểm soát chỉ số", "Mảng ký tự phải đủ chỗ cho ký tự kết thúc '\\0'", "Ưu tiên std::vector và std::string trong C++"],
              practice: ["Sắp xếp mảng số nguyên tăng dần bằng thuật toán nổi bọt.", "Đếm số từ trong một chuỗi.", "Kiểm tra chuỗi có đối xứng (palindrome) hay không."] },
            { id: "c6", title: "Hàm và con trỏ", minutes: 40,
              body: ["Hàm chia chương trình thành các phần nhỏ, dùng lại được. Mặc định C truyền tham số theo giá trị, nghĩa là hàm chỉ nhận bản sao nên không thay đổi được biến gốc.",
                     "Con trỏ là biến lưu địa chỉ bộ nhớ. Toán tử & lấy địa chỉ của biến, toán tử * truy cập giá trị tại địa chỉ đó. Truyền con trỏ vào hàm cho phép hàm sửa biến gốc (ví dụ hàm hoán vị). Tên mảng chính là địa chỉ phần tử đầu tiên. C++ bổ sung tham chiếu (&) để làm việc này gọn hơn."],
              code: [{ label: "C: con trỏ", code: R`void hoanVi(int *a, int *b) {
    int t = *a; *a = *b; *b = t;
}

int x = 1, y = 2;
hoanVi(&x, &y);              // x = 2, y = 1
int *p = &x;                 // p giữ địa chỉ của x
printf("%d\n", *p);          // 2` }, { label: "C++: tham chiếu", code: R`void hoanVi(int &a, int &b) {
    int t = a; a = b; b = t;
}` }],
              points: ["& lấy địa chỉ, * truy cập giá trị tại địa chỉ", "Con trỏ chưa khởi tạo hoặc NULL không được dùng để truy cập", "Tham chiếu C++ phải gắn với một biến ngay khi khai báo"],
              practice: ["Viết hàm tìm giá trị lớn nhất của mảng nhận tham số là con trỏ và kích thước.", "Viết hàm trả về đồng thời thương và số dư bằng con trỏ."] },
            { id: "c7", title: "Cấp phát động, struct và quản lý bộ nhớ", minutes: 40,
              body: ["Khi kích thước dữ liệu chỉ biết lúc chạy, ta cấp phát bộ nhớ động trên heap: malloc/free trong C, new/delete trong C++. Mọi vùng nhớ cấp phát phải được giải phóng đúng một lần; quên giải phóng gây rò rỉ bộ nhớ, giải phóng rồi vẫn dùng gây con trỏ treo (dangling pointer).",
                     "struct gom nhiều trường dữ liệu khác nhau thành một kiểu mới. Trong C++ hiện đại nên ưu tiên con trỏ thông minh như std::unique_ptr để tự động giải phóng."],
              code: [{ label: "C", code: R`#include <stdlib.h>

int n = 5;
int *a = (int *) malloc(n * sizeof(int));
if (a == NULL) return 1;             // kiểm tra cấp phát thành công
for (int i = 0; i < n; i++) a[i] = i * i;
free(a);                             // luôn giải phóng
a = NULL;

struct SinhVien { char ten[30]; float diem; };` }, { label: "C++", code: R`int *p = new int(5);
delete p;
int *arr = new int[10];
delete[] arr;                        // mảng dùng delete[]

// Hiện đại hơn: #include <memory>
// std::unique_ptr<int> q = std::make_unique<int>(5);` }],
              points: ["Mỗi malloc phải có một free tương ứng, mỗi new có một delete", "Gán con trỏ về NULL/nullptr sau khi giải phóng", "Công cụ valgrind hoặc AddressSanitizer giúp phát hiện lỗi bộ nhớ"],
              practice: ["Nhập n rồi cấp phát mảng động n số nguyên và tính tổng.", "Tạo mảng struct SinhVien động và in danh sách sinh viên có điểm cao nhất."] },
            { id: "c8", title: "Từ C sang C++: lớp và STL", minutes: 40,
              body: ["C++ cho phép gói dữ liệu và hành vi vào lớp (class) với phạm vi truy cập private, protected, public. Constructor khởi tạo đối tượng, destructor dọn dẹp khi đối tượng bị hủy. Kế thừa cho phép lớp con dùng lại lớp cha.",
                     "Thư viện chuẩn STL cung cấp sẵn vector (mảng động), map (cặp khóa – giá trị), set và các thuật toán như sort, find. Vòng lặp range-based for giúp duyệt gọn: for (int x : v)."],
              code: [{ code: R`#include <iostream>
#include <vector>
#include <algorithm>

class HinhChuNhat {
private:
    double dai, rong;
public:
    HinhChuNhat(double d, double r) : dai(d), rong(r) {}
    double dienTich() const { return dai * rong; }
};

int main() {
    HinhChuNhat h(3, 4);
    std::cout << h.dienTich() << std::endl;   // 12

    std::vector<int> v = {5, 2, 8};
    std::sort(v.begin(), v.end());
    for (int x : v) std::cout << x << " ";    // 2 5 8
}` }],
              points: ["Thuộc tính nên để private và truy cập qua phương thức", "Dùng danh sách khởi tạo trong constructor", "Ưu tiên STL thay vì tự viết mảng động bằng new/delete"],
              practice: ["Viết lớp SinhVien và dùng vector để lưu danh sách, sắp xếp theo điểm giảm dần.", "Dùng std::map đếm số lần xuất hiện của từng từ trong một câu."] }
          ] },
        { id: "python", title: "Lập trình Python cơ bản", level: "Cơ bản", icon: "🐍", teacherId: "gv1",
          desc: "Ngôn ngữ dễ học nhất hiện nay: cú pháp ngắn gọn, cấu trúc dữ liệu mạnh mẽ, hàm, xử lý tệp và lập trình hướng đối tượng.",
          overview: {
            audience: "Người mới học lập trình ở mọi độ tuổi, học sinh, sinh viên các ngành và người muốn tự động hóa công việc hoặc làm quen với dữ liệu, AI.",
            prereq: "Không yêu cầu kiến thức lập trình trước đó.",
            goals: ["Cài đặt Python và chạy chương trình bằng terminal hoặc IDE", "Viết chương trình với biến, điều kiện, vòng lặp và hàm", "Làm việc với list, tuple, dict, set và chuỗi", "Đọc ghi tệp văn bản, JSON và xử lý lỗi bằng try/except", "Xây dựng lớp, kế thừa và dùng module, thư viện ngoài"],
            outcome: "Tự viết được các script tiện ích (đếm từ, quản lý danh bạ, thống kê điểm) và sẵn sàng học tiếp các hướng như web, dữ liệu hoặc AI."
          },
          chapters: [
            { id: "p1", title: "Giới thiệu Python và môi trường", minutes: 20,
              body: ["Python là ngôn ngữ thông dịch, cú pháp gần với ngôn ngữ tự nhiên và dùng thụt lề để chia khối mã. Python phù hợp cho web, tự động hóa, phân tích dữ liệu và trí tuệ nhân tạo.",
                     "Cài đặt từ python.org rồi chạy ở chế độ tương tác (REPL) để thử từng lệnh, hoặc lưu thành file .py và chạy bằng lệnh python. Ghi chú dùng dấu #."],
              code: [{ code: R`print("Xin chào Python!")

# Chạy file:   python hello.py
# Chế độ REPL: gõ python rồi thử   >>> 2 + 3   (kết quả 5)` }],
              points: ["Python dùng thụt lề thay cho dấu ngoặc nhọn", "Có thể thử lệnh nhanh trong REPL", "Python phân biệt chữ hoa và chữ thường"],
              practice: ["Cài Python và in ra họ tên của bạn.", "Dùng REPL tính (12 + 8) * 3."] },
            { id: "p2", title: "Biến, kiểu dữ liệu và nhập xuất", minutes: 25,
              body: ["Python có kiểu động: không cần khai báo kiểu, kiểu gắn với giá trị. Các kiểu cơ bản gồm int, float, str, bool. Phép chia / luôn cho số thực, // chia lấy phần nguyên, % chia lấy dư, ** lũy thừa.",
                     "Hàm input() luôn trả về chuỗi, vì vậy cần ép kiểu bằng int() hoặc float() trước khi tính toán. f-string (f\"...{biến}...\") là cách định dạng chuỗi gọn nhất."],
              code: [{ code: R`ten = "An"
tuoi = 18
diem = 8.5
dau = True
print(type(tuoi))                      # <class 'int'>
print(7 / 2, 7 // 2, 7 % 2, 2 ** 3)    # 3.5 3 1 8

nam = int(input("Nhập năm sinh: "))    # input() trả về chuỗi
print(f"{ten} năm nay {2026 - nam} tuổi")` }],
              points: ["input() luôn trả về chuỗi", "Dùng type() để kiểm tra kiểu của giá trị", "Tên biến nên đặt theo kiểu chữ_thường_nối_gạch_dưới"],
              practice: ["Nhập hai số và in tổng, hiệu, tích, thương.", "Tính chỉ số BMI từ cân nặng và chiều cao nhập vào."] },
            { id: "p3", title: "Điều kiện và vòng lặp", minutes: 30,
              body: ["Cấu trúc if – elif – else rẽ nhánh theo điều kiện, mỗi khối được xác định bằng thụt lề (thường 4 dấu cách). Toán tử in kiểm tra một phần tử có thuộc dãy hay không.",
                     "for duyệt qua một dãy, thường kết hợp range(bắt_đầu, kết_thúc, bước) với kết thúc không bao gồm. while lặp khi điều kiện còn đúng; break và continue điều khiển vòng lặp."],
              code: [{ code: R`diem = 7
if diem >= 8:
    print("Giỏi")
elif diem >= 5:
    print("Đạt")
else:
    print("Chưa đạt")

for i in range(1, 6):          # 1, 2, 3, 4, 5
    if i == 3:
        continue
    print(i)

n = 3
while n > 0:
    print(n)
    n -= 1` }],
              points: ["Thụt lề sai sẽ gây IndentationError", "range(1, 6) chạy từ 1 đến 5", "Không có do-while, dùng while True kết hợp break"],
              practice: ["In bảng cửu chương của một số nhập vào.", "Đoán số: máy chọn ngẫu nhiên 1–100, người chơi đoán đến khi đúng."] },
            { id: "p4", title: "Cấu trúc dữ liệu: list, tuple, dict, set", minutes: 35,
              body: ["list là dãy có thứ tự và thay đổi được, tuple là dãy không thay đổi, dict lưu cặp khóa – giá trị, set là tập hợp không trùng lặp. Cắt lát (slicing) ds[a:b] lấy phần tử từ a đến b - 1 và chỉ số âm đếm từ cuối.",
                     "List comprehension cho phép tạo list mới từ list cũ chỉ bằng một dòng, có thể kèm điều kiện lọc."],
              code: [{ code: R`ds = [7, 9, 5]
ds.append(8)
print(ds[0], ds[-1], ds[1:3])                  # 7 8 [9, 5]
binh_phuong = [x * x for x in ds if x > 5]     # list comprehension

toa_do = (3, 4)                                # tuple
hs = {"ten": "An", "diem": 9}                  # dict
hs["lop"] = "10A1"
for k, v in hs.items():
    print(k, v)

so_la = set([1, 2, 2, 3])                      # {1, 2, 3}` }],
              points: ["list thay đổi được, tuple thì không", "Khóa của dict phải là kiểu không thay đổi (str, số, tuple)", "set loại bỏ phần tử trùng lặp"],
              practice: ["Loại bỏ phần tử trùng trong một list số.", "Dùng dict đếm số lần xuất hiện của từng ký tự trong chuỗi."] },
            { id: "p5", title: "Hàm", minutes: 30,
              body: ["Hàm được định nghĩa bằng def, có thể có tham số mặc định và trả về nhiều giá trị (dạng tuple). *args nhận số lượng tham số tùy ý, **kwargs nhận tham số có tên. Biến tạo trong hàm là biến cục bộ.",
                     "Docstring (chuỗi ba dấu nháy ngay dưới dòng def) mô tả hàm. lambda tạo hàm nặc danh ngắn gọn, hay dùng với sorted, map, filter."],
              code: [{ code: R`def chao(ten, loi="Xin chào"):
    """Trả về lời chào."""
    return f"{loi}, {ten}!"

def thong_ke(*so):
    return min(so), max(so), sum(so) / len(so)

print(chao("An"))
lo, hi, tb = thong_ke(7, 9, 5)
binh_phuong = lambda x: x * x
print(sorted(["b", "a", "c"], key=lambda s: s))` }],
              points: ["Hàm không có return sẽ trả về None", "Đừng dùng list hoặc dict làm giá trị mặc định của tham số", "Mỗi hàm nên làm một việc rõ ràng"],
              practice: ["Viết hàm kiểm tra số nguyên tố.", "Viết hàm nhận danh sách điểm và trả về điểm trung bình, cao nhất, thấp nhất."] },
            { id: "p6", title: "Chuỗi và tệp", minutes: 30,
              body: ["Chuỗi có nhiều phương thức tiện dụng: strip (bỏ khoảng trắng hai đầu), split (tách chuỗi), join (nối), replace, upper, lower. Chuỗi trong Python là bất biến.",
                     "Dùng with open(...) để đọc, ghi tệp: tệp được tự động đóng khi ra khỏi khối with. Luôn chỉ định encoding=\"utf-8\" khi làm việc với tiếng Việt. Module json giúp đọc ghi dữ liệu dạng JSON."],
              code: [{ code: R`s = "  Xin chào Python  "
print(s.strip().upper())               # XIN CHÀO PYTHON
print("a,b,c".split(","))              # ['a', 'b', 'c']
print("-".join(["a", "b"]))            # a-b

with open("ghi_chu.txt", "w", encoding="utf-8") as f:
    f.write("Dòng 1\nDòng 2\n")
with open("ghi_chu.txt", encoding="utf-8") as f:
    for dong in f:
        print(dong.strip())

import json
print(json.dumps({"ten": "An"}, ensure_ascii=False))` }],
              points: ["Dùng with để tệp luôn được đóng", "Chỉ định encoding=\"utf-8\" cho tiếng Việt", "Chuỗi bất biến: các phương thức trả về chuỗi mới"],
              practice: ["Đếm số dòng và số từ của một tệp văn bản.", "Đọc tệp điểm của lớp và in ra học sinh có điểm cao nhất."] },
            { id: "p7", title: "Lập trình hướng đối tượng", minutes: 35,
              body: ["Lớp được khai báo bằng class. Phương thức __init__ là hàm khởi tạo, tham số đầu tiên self đại diện cho đối tượng hiện tại. Phương thức __str__ định nghĩa cách in đối tượng.",
                     "Kế thừa viết bằng cách đặt tên lớp cha trong ngoặc: class Con(Cha). Lớp con có thể ghi đè phương thức hoặc gọi lớp cha bằng super()."],
              code: [{ code: R`class SinhVien:
    def __init__(self, ten, diem):
        self.ten = ten
        self.diem = diem

    def xep_loai(self):
        return "Giỏi" if self.diem >= 8 else "Khá"

    def __str__(self):
        return f"{self.ten} ({self.diem})"

class SinhVienGioi(SinhVien):
    def xep_loai(self):
        return "Xuất sắc"

sv = SinhVien("An", 8.5)
print(sv, sv.xep_loai())` }],
              points: ["self luôn là tham số đầu tiên của phương thức đối tượng", "Python không có private thật sự, quy ước dùng dấu _ đầu tên", "Kế thừa dùng khi quan hệ “là một”"],
              practice: ["Viết lớp TaiKhoan có nạp và rút tiền, không cho rút quá số dư.", "Viết lớp Hinh và hai lớp con HinhTron, HinhChuNhat có phương thức dien_tich()."] },
            { id: "p8", title: "Xử lý lỗi, module và thư viện", minutes: 35,
              body: ["try – except bắt lỗi khi chạy; finally luôn thực hiện; raise ném lỗi do mình tạo ra. Nên bắt đúng loại lỗi cụ thể như ValueError, ZeroDivisionError thay vì bắt chung.",
                     "Module là một file .py chứa mã dùng lại, được nạp bằng import. Thư viện chuẩn có sẵn math, random, datetime, json. Thư viện bên ngoài cài bằng pip, và môi trường ảo (venv) giúp tách biệt thư viện giữa các dự án."],
              code: [{ code: R`try:
    so = int(input("Nhập số: "))
    print(10 / so)
except ValueError:
    print("Không phải số")
except ZeroDivisionError:
    print("Không chia được cho 0")
finally:
    print("Kết thúc")

import math, random
print(math.sqrt(16), random.randint(1, 6))` }, { label: "Dòng lệnh", code: R`pip install requests         # cài thư viện ngoài
python -m venv .venv         # tạo môi trường ảo` }],
              points: ["Bắt lỗi cụ thể, tránh except: trống", "Mỗi dự án nên có môi trường ảo riêng", "Đặt tên module tránh trùng tên thư viện chuẩn"],
              practice: ["Viết chương trình đọc số từ người dùng, lặp lại cho đến khi nhập đúng.", "Dùng random viết trò chơi oẳn tù tì với máy."] }
          ] },
        { id: "web", title: "HTML và CSS nền tảng", level: "Cơ bản", icon: "🎨", teacherId: "gv1",
          desc: "Xây dựng trang web đầu tiên với HTML, trình bày bằng CSS và làm bố cục hiện đại với Flexbox, Grid.",
          chapters: [
            { id: "w1", title: "Cấu trúc trang HTML", minutes: 20,
              body: ["Mọi trang HTML đều có doctype, thẻ html, head chứa thông tin mô tả và body chứa nội dung hiển thị."],
              code: '<!DOCTYPE html>\n<html lang="vi">\n<head><title>Trang của tôi</title></head>\n<body><h1>Xin chào</h1></body>\n</html>' },
            { id: "w2", title: "Định dạng với CSS", minutes: 25,
              body: ["CSS gồm bộ chọn và các khai báo. Có thể áp dụng một kiểu cho nhiều phần tử bằng class hoặc nhóm bộ chọn."],
              code: '.card {\n  padding: 16px;\n  border-radius: 8px;\n  background: #fff;\n}' },
            { id: "w3", title: "Bố cục Flexbox và Grid", minutes: 30,
              body: ["Flexbox sắp xếp phần tử theo một chiều, Grid sắp xếp theo hai chiều (hàng và cột). Hai công cụ này thường được dùng kết hợp."],
              code: '.grid {\n  display: grid;\n  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));\n  gap: 16px;\n}' },
            { id: "w4", title: "Thiết kế responsive", minutes: 25,
              body: ["Dùng thẻ meta viewport và media query để giao diện co giãn theo kích thước màn hình."],
              code: '@media (max-width: 600px) {\n  .menu { flex-direction: column; }\n}' }
          ] },
        { id: "js", title: "JavaScript căn bản", level: "Trung bình", icon: "⚡", teacherId: "gv1",
          desc: "Từ biến, hàm, mảng đến thao tác DOM, xử lý sự kiện và gọi API bất đồng bộ.",
          chapters: [
            { id: "s1", title: "Biến và kiểu dữ liệu", minutes: 20,
              body: ["Dùng let cho biến cần gán lại và const cho giá trị không đổi. JavaScript có 7 kiểu nguyên thủy và kiểu object."],
              code: 'const ten = "An";\nlet tuoi = 18;\ntuoi = tuoi + 1;' },
            { id: "s2", title: "Hàm và mảng", minutes: 30,
              body: ["Hàm mũi tên giúp viết gọn. Mảng có các phương thức map, filter, reduce để xử lý dữ liệu."],
              code: 'const diem = [7, 9, 5];\nconst dau = diem.filter(d => d >= 5);\nconsole.log(dau);' },
            { id: "s3", title: "DOM và sự kiện", minutes: 30,
              body: ["DOM biểu diễn trang HTML dưới dạng cây. Dùng addEventListener để phản hồi hành động của người dùng."],
              code: 'document.querySelector("#btn")\n  .addEventListener("click", () => alert("Xin chào"));' },
            { id: "s4", title: "Bất đồng bộ: Promise và fetch", minutes: 35,
              body: ["JavaScript đơn luồng nhưng xử lý tác vụ chờ nhờ event loop. fetch trả về Promise, dùng async/await để viết mã dễ đọc."],
              code: 'async function lay() {\n  const res = await fetch("/api/khoa-hoc");\n  return res.json();\n}' }
          ] }
      ],
      exams: [
        { id: "e1", courseId: "java", title: "Kiểm tra Java cơ bản", minutes: 10, authorId: "gv1", questions: [
          { id: "q1", type: "mcq", text: "Thành phần nào giúp chương trình Java chạy được trên nhiều hệ điều hành?", options: ["JVM", "JDK", "IDE", "Compiler gốc"], answer: 0 },
          { id: "q2", type: "mcq", text: "Kiểu dữ liệu nào lưu số nguyên trong Java?", options: ["double", "int", "boolean", "String"], answer: 1 },
          { id: "q3", type: "mcq", text: "Vòng lặp nào thường dùng khi biết trước số lần lặp?", options: ["for", "if", "switch", "class"], answer: 0 },
          { id: "q4", type: "mcq", text: "Phương thức main trong Java có kiểu trả về là gì?", options: ["int", "String", "void", "boolean"], answer: 2 },
          { id: "q5", type: "essay", text: "Nêu 3 đặc điểm của lập trình hướng đối tượng và cho ví dụ ngắn." }
        ] },
        { id: "e2", courseId: "web", title: "Kiểm tra HTML và CSS", minutes: 8, authorId: "gv1", questions: [
          { id: "q1", type: "mcq", text: "Thẻ nào tạo tiêu đề lớn nhất?", options: ["<h6>", "<h1>", "<p>", "<title>"], answer: 1 },
          { id: "q2", type: "mcq", text: "Thuộc tính CSS nào đổi màu nền?", options: ["background-color", "color", "border", "margin"], answer: 0 },
          { id: "q3", type: "mcq", text: "Khai báo nào bật Flexbox?", options: ["display: flex", "flex: display", "position: flex", "float: flex"], answer: 0 },
          { id: "q4", type: "mcq", text: "Media query dùng để làm gì?", options: ["Chèn ảnh", "Thiết kế responsive", "Tạo biến", "Kết nối CSDL"], answer: 1 }
        ] },
        { id: "e3", courseId: "cpp", title: "Kiểm tra C/C++ cơ bản", minutes: 10, authorId: "gv1", questions: [
          { id: "q1", type: "mcq", text: "Hàm nào dùng để nhập dữ liệu từ bàn phím trong C?", options: ["printf", "scanf", "sizeof", "malloc"], answer: 1 },
          { id: "q2", type: "mcq", text: "Toán tử nào dùng để lấy địa chỉ của một biến?", options: ["*", "&", "->", "%"], answer: 1 },
          { id: "q3", type: "mcq", text: "Chuỗi ký tự trong C kết thúc bằng ký tự nào?", options: ["'\\n'", "' '", "'\\0'", "'\\t'"], answer: 2 },
          { id: "q4", type: "mcq", text: "Cặp lệnh nào cấp phát và giải phóng bộ nhớ động trong C++?", options: ["new / delete", "malloc / delete", "new / free", "alloc / free"], answer: 0 },
          { id: "q5", type: "essay", text: "Phân biệt con trỏ và tham chiếu trong C++, cho ví dụ ngắn." }
        ] },
        { id: "e4", courseId: "python", title: "Kiểm tra Python cơ bản", minutes: 8, authorId: "gv1", questions: [
          { id: "q1", type: "mcq", text: "Kết quả của biểu thức 7 // 2 trong Python là gì?", options: ["3.5", "3", "4", "2"], answer: 1 },
          { id: "q2", type: "mcq", text: "Kiểu dữ liệu nào KHÔNG thể thay đổi sau khi tạo (immutable)?", options: ["list", "dict", "tuple", "set"], answer: 2 },
          { id: "q3", type: "mcq", text: "Hàm nào trả về số phần tử của một list?", options: ["size()", "count()", "len()", "length()"], answer: 2 },
          { id: "q4", type: "mcq", text: "Cú pháp nào định nghĩa hàm đúng trong Python?", options: ["function f():", "def f():", "func f():", "define f():"], answer: 1 },
          { id: "q5", type: "essay", text: "Giải thích sự khác nhau giữa list và tuple, cho ví dụ." }
        ] }
      ],
      exercises: [
        { id: "x1", courseId: "java", title: "Tính tổng từ 1 đến n", desc: "Viết chương trình Java nhập số n và in ra tổng các số từ 1 đến n. Dán mã nguồn vào ô nộp bài.", due: "2026-12-31",
          subs: [{ userId: "hs1", text: "int sum = 0; for (int i = 1; i <= n; i++) sum += i; System.out.println(sum);", at: t - day, score: 9, comment: "Đúng, nên xử lý thêm trường hợp n âm." }] },
        { id: "x2", courseId: "web", title: "Trang giới thiệu bản thân", desc: "Tạo trang HTML giới thiệu bản thân gồm tiêu đề, danh sách sở thích và một liên kết.", due: "2026-12-25",
          subs: [{ userId: "hs2", text: "Em đã tạo trang với h1, ul và thẻ a.", at: t - 3600000, score: null, comment: "" }] },
        { id: "x3", courseId: "cpp", title: "Tính giai thừa bằng hàm", desc: "Viết hàm long long giaiThua(int n) bằng C hoặc C++, nhập n từ bàn phím và in kết quả. Xử lý trường hợp n âm và dán mã nguồn vào ô nộp bài.", due: "2027-01-15", subs: [] },
        { id: "x4", courseId: "python", title: "Đếm tần suất từ", desc: "Viết chương trình Python nhập một câu, đếm số lần xuất hiện của mỗi từ bằng dict và in kết quả theo thứ tự giảm dần.", due: "2027-01-20", subs: [] }
      ],
      games: [
        { id: "g1", type: "memory", title: "Ghép từ khóa Java", authorId: "gv1", items: [{ a: "class", b: "Lớp" }, { a: "int", b: "Số nguyên" }, { a: "String", b: "Chuỗi" }, { a: "boolean", b: "Đúng / sai" }] },
        { id: "g2", type: "quiz", title: "Đố vui HTML và CSS", authorId: "gv1", items: [
          { q: "Thuộc tính nào tạo khoảng cách bên ngoài phần tử?", correct: "margin", wrong: ["padding", "border", "outline"] },
          { q: "Giá trị nào đặt phần tử thành lưới?", correct: "display: grid", wrong: ["display: table", "display: inline", "display: list"] },
          { q: "Bộ chọn nào chọn theo class?", correct: ".ten-class", wrong: ["#ten-class", "ten-class", "*ten-class"] }
        ] },
        { id: "g3", type: "memory", title: "C/C++: ký hiệu và ý nghĩa", authorId: "gv1", items: [{ a: "&", b: "Lấy địa chỉ biến" }, { a: "*", b: "Truy cập giá trị qua con trỏ" }, { a: "new", b: "Cấp phát bộ nhớ động (C++)" }, { a: "cout", b: "Xuất dữ liệu (C++)" }] },
        { id: "g4", type: "quiz", title: "Đố vui Python", authorId: "gv1", items: [
          { q: "Hàm nào in dữ liệu ra màn hình?", correct: "print", wrong: ["echo", "printf", "write"] },
          { q: "Cấu trúc nào lưu cặp khóa – giá trị?", correct: "dict", wrong: ["list", "tuple", "set"] },
          { q: "Phần mở rộng của tệp mã nguồn Python là gì?", correct: ".py", wrong: [".pt", ".python", ".pyt"] }
        ] }
      ]
    };
  }

  // ---------- Nội dung bổ sung cho các khóa C/C++, Java, Python ----------
  // Gồm: hướng dẫn cài đặt, cách đánh giá, lộ trình, hỏi đáp, thuật ngữ; "lỗi thường gặp" cho từng chương;
  // và các chương nâng cao ghép thêm vào cuối khóa.
  const COURSE_EXTRA = {
  "cpp": {
    "image": "images/cpp-course.jpg",
    "detail": {
      "setup": [
        "Windows: cài MSYS2 hoặc MinGW-w64 để có trình biên dịch g++; macOS: chạy xcode-select --install; Linux: sudo apt install build-essential.",
        "Kiểm tra cài đặt bằng lệnh g++ --version.",
        "Cài VS Code kèm tiện ích C/C++ (hoặc dùng Code::Blocks cho gọn).",
        "Tạo tệp hello.cpp, biên dịch bằng g++ hello.cpp -o hello rồi chạy ./hello (Windows: hello.exe)."
      ],
      "assessment": "Gợi ý cơ cấu điểm: bài tập thực hành 30%, bài kiểm tra trên hệ thống (trắc nghiệm và tự luận có giới hạn thời gian) 40%, dự án quản lý sinh viên cuối khóa 30%. Giảng viên có thể điều chỉnh tỉ lệ theo lớp.",
      "roadmap": "Sau khóa này bạn có thể học cấu trúc dữ liệu và giải thuật (danh sách liên kết, cây, đồ thị), luyện lập trình thi đấu trên Codeforces hoặc VNOI, tìm hiểu hệ điều hành và hệ thống nhúng (Arduino), hoặc làm game với SDL/SFML.",
      "faq": [
        {
          "q": "C và C++ nên học cái nào trước?",
          "a": "Nếu muốn hiểu máy tính hoạt động ra sao, học C trước giúp nắm chắc con trỏ và bộ nhớ. Nếu muốn viết ứng dụng nhanh với OOP và STL, có thể học thẳng C++. Khóa này giới thiệu phần cốt lõi của C rồi chuyển sang C++."
        },
        {
          "q": "Vì sao chương trình báo lỗi segmentation fault?",
          "a": "Thường do truy cập vùng nhớ không hợp lệ: chỉ số mảng vượt biên, dùng con trỏ chưa khởi tạo hoặc đã giải phóng. Hãy kiểm tra chỉ số, kiểm tra con trỏ nullptr, và thử biên dịch với cờ -fsanitize=address hoặc dùng gdb."
        },
        {
          "q": "Dùng using namespace std có sao không?",
          "a": "Với bài học và chương trình nhỏ thì tiện lợi. Với dự án lớn nên viết rõ std:: để tránh trùng tên giữa các thư viện."
        }
      ],
      "glossary": [
        {
          "term": "Compiler",
          "def": "Trình biên dịch, chuyển mã nguồn thành mã máy."
        },
        {
          "term": "Linker",
          "def": "Trình liên kết, ghép các tệp đối tượng và thư viện thành chương trình chạy được."
        },
        {
          "term": "Pointer",
          "def": "Con trỏ, biến lưu địa chỉ bộ nhớ của một biến khác."
        },
        {
          "term": "Reference",
          "def": "Tham chiếu, một tên khác (bí danh) cho một biến đã có."
        },
        {
          "term": "Stack",
          "def": "Vùng nhớ ngăn xếp chứa biến cục bộ, tự giải phóng khi hàm kết thúc."
        },
        {
          "term": "Heap",
          "def": "Vùng nhớ động, cấp phát bằng new/malloc và phải tự giải phóng."
        },
        {
          "term": "Memory leak",
          "def": "Rò rỉ bộ nhớ: cấp phát nhưng không giải phóng."
        },
        {
          "term": "RAII",
          "def": "Kỹ thuật gắn vòng đời tài nguyên với vòng đời đối tượng để tự dọn dẹp."
        },
        {
          "term": "STL",
          "def": "Thư viện chuẩn gồm container, iterator và thuật toán."
        },
        {
          "term": "Header file",
          "def": "Tệp .h chứa khai báo để dùng chung giữa nhiều tệp nguồn."
        }
      ]
    },
    "mistakes": {
      "c1": [
        "Quên #include <iostream> hoặc dòng using namespace std nên cout báo chưa khai báo.",
        "Quên dấu chấm phẩy cuối câu lệnh; lỗi biên dịch thường được báo ở dòng kế tiếp.",
        "Sửa mã nhưng không biên dịch lại nên vẫn chạy bản cũ; hãy biên dịch lại sau mỗi lần sửa."
      ],
      "c2": [
        "Dùng biến chưa khởi tạo nên nhận giá trị rác; hãy gán giá trị ngay khi khai báo.",
        "Chia hai số nguyên mà mong ra số thực (5 / 2 cho 2); dùng 5 / 2.0 hoặc ép kiểu.",
        "Trong C, viết scanf(\"%d\", x) thiếu dấu & trước biến; phải là scanf(\"%d\", &x)."
      ],
      "c3": [
        "Viết = thay cho == trong điều kiện if nên thành phép gán chứ không phải so sánh.",
        "Quên break trong switch khiến chương trình chạy tràn xuống các case sau.",
        "So sánh số thực bằng ==; do sai số làm tròn, hãy so sánh theo sai lệch nhỏ, ví dụ fabs(a - b) < 1e-9."
      ],
      "c4": [
        "Lệch một đơn vị: dùng <= thay vì < khi duyệt mảng nên vượt biên.",
        "Không thay đổi biến điều khiển trong while nên vòng lặp chạy vô hạn.",
        "Khai báo biến trong thân vòng lặp rồi dùng bên ngoài; biến không còn tồn tại, hãy khai báo ở phạm vi rộng hơn."
      ],
      "c5": [
        "Truy cập chỉ số ngoài phạm vi: không báo lỗi biên dịch nhưng gây hành vi không xác định.",
        "Quên ký tự kết thúc '\\0' khi tự tạo chuỗi kiểu C nên in ra ký tự rác; dùng std::string cho an toàn.",
        "So sánh hai chuỗi kiểu C bằng == thay vì strcmp; phép == chỉ so sánh địa chỉ, không so sánh nội dung."
      ],
      "c6": [
        "Trả về địa chỉ của biến cục bộ gây con trỏ treo vì biến bị hủy khi hàm kết thúc.",
        "Dùng con trỏ chưa khởi tạo hoặc nullptr dẫn đến lỗi segmentation fault.",
        "Nhầm * và &: * dùng khi khai báo con trỏ và giải tham chiếu, còn & lấy địa chỉ (hoặc khai báo tham chiếu)."
      ],
      "c7": [
        "Quên delete sau new gây rò rỉ bộ nhớ.",
        "Giải phóng hai lần cùng một vùng nhớ (double free); hãy gán nullptr sau khi delete.",
        "Dùng delete thay cho delete[] với mảng cấp bằng new[], dẫn đến hành vi không xác định."
      ],
      "c8": [
        "Quên khai báo destructor virtual ở lớp cha khi dùng đa hình nên lớp con không được hủy đúng.",
        "Truyền đối tượng lớn theo giá trị làm sao chép tốn kém; hãy dùng const T&.",
        "Giữ con trỏ hoặc tham chiếu tới phần tử vector rồi push_back; vector có thể cấp phát lại và làm chúng mất hiệu lực."
      ]
    },
    "extraChapters": [
      {
        "id": "c9",
        "title": "Template, con trỏ thông minh và STL nâng cao",
        "minutes": 45,
        "body": [
          "Template cho phép viết một hàm hoặc lớp dùng chung cho nhiều kiểu dữ liệu: trình biên dịch sinh mã cụ thể cho từng kiểu khi bạn sử dụng. Ví dụ template <typename T> T lonNhat(T a, T b) dùng được cho int, double hay string. Template chính là nền tảng của STL.",
          "STL gồm container (vector, list, map, set, unordered_map), iterator và thuật toán (sort, find, count_if, accumulate). Hãy chọn container theo thao tác chính: vector truy cập nhanh theo chỉ số; map sắp xếp theo khóa với độ phức tạp O(log n); unordered_map tra cứu trung bình O(1); set loại bỏ phần tử trùng. Kết hợp với lambda (C++11) để viết điều kiện ngắn gọn ngay tại chỗ.",
          "Con trỏ thông minh quản lý bộ nhớ tự động theo nguyên tắc RAII: unique_ptr sở hữu duy nhất một đối tượng, shared_ptr đếm số nơi cùng sở hữu. Dùng make_unique và make_shared thay cho new/delete thủ công để tránh rò rỉ và giải phóng hai lần."
        ],
        "code": [
          {
            "label": "Template, lambda và thuật toán STL",
            "code": "#include <iostream>\n#include <vector>\n#include <algorithm>\n#include <numeric>\nusing namespace std;\n\ntemplate <typename T>\nT lonNhat(T a, T b) { return a > b ? a : b; }\n\nint main() {\n    cout << lonNhat(3, 7) << \" \" << lonNhat(2.5, 1.5) << endl;      // 7 2.5\n\n    vector<int> diem = {7, 9, 5, 8, 10};\n    int dat = count_if(diem.begin(), diem.end(), [](int d) { return d >= 8; });\n    double tb = accumulate(diem.begin(), diem.end(), 0.0) / diem.size();\n    cout << \"So diem >= 8: \" << dat << \", trung binh: \" << tb << endl;  // 3, 7.8\n}"
          },
          {
            "label": "unique_ptr tự giải phóng bộ nhớ",
            "code": "#include <iostream>\n#include <memory>\n#include <string>\nusing namespace std;\n\nstruct SinhVien {\n    string ten;\n    SinhVien(string t) : ten(t) { cout << \"Tao \" << ten << endl; }\n    ~SinhVien() { cout << \"Huy \" << ten << endl; }\n};\n\nint main() {\n    unique_ptr<SinhVien> sv = make_unique<SinhVien>(\"An\");\n    cout << \"Xin chao \" << sv->ten << endl;\n}   // sv tự giải phóng ở đây, không cần delete\n// Kết quả: Tao An / Xin chao An / Huy An"
          }
        ],
        "points": [
          "Template được sinh mã lúc biên dịch nên không làm chậm chương trình khi chạy",
          "Dùng unique_ptr làm mặc định, chỉ dùng shared_ptr khi thật sự cần chia sẻ quyền sở hữu",
          "Ưu tiên thuật toán của STL thay cho vòng lặp tự viết"
        ],
        "practice": [
          "Viết template hàm hoanDoi(T&, T&) và kiểm tra với int và string",
          "Dùng sort kèm lambda để sắp xếp danh sách sinh viên giảm dần theo điểm",
          "Dùng unordered_map đếm số lần xuất hiện của từng từ trong một đoạn văn"
        ]
      },
      {
        "id": "c10",
        "title": "Ngoại lệ, đọc ghi tệp và dự án tổng kết",
        "minutes": 50,
        "body": [
          "C++ xử lý lỗi bằng ngoại lệ: throw ném lỗi, try bao đoạn mã có thể lỗi và catch xử lý. Thư viện <stdexcept> có sẵn các lớp như invalid_argument, out_of_range, runtime_error. Ngoại lệ dành cho tình huống bất thường; việc kiểm tra dữ liệu đầu vào thông thường vẫn dùng if. Nhờ RAII, tài nguyên được dọn đúng khi ngoại lệ bay qua.",
          "Đọc ghi tệp dùng ifstream và ofstream; đọc từng dòng bằng getline và tách trường dữ liệu bằng stringstream. Định dạng CSV (các trường cách nhau bởi dấu phẩy) là cách đơn giản để lưu danh sách.",
          "Dự án tổng kết là chương trình quản lý sinh viên bằng dòng lệnh: lớp SinhVien (mã, tên, điểm), lớp QuanLy chứa vector<SinhVien>, và menu thêm, xem, tìm kiếm, sắp xếp, lưu ra tệp, nạp từ tệp. Hãy tách thành SinhVien.h, QuanLy.h/.cpp và main.cpp rồi biên dịch nhiều tệp cùng lúc bằng g++."
        ],
        "code": [
          {
            "label": "Ném và bắt ngoại lệ",
            "code": "#include <iostream>\n#include <stdexcept>\nusing namespace std;\n\ndouble chia(double a, double b) {\n    if (b == 0) throw invalid_argument(\"Khong the chia cho 0\");\n    return a / b;\n}\n\nint main() {\n    try {\n        cout << chia(10, 4) << endl;     // 2.5\n        cout << chia(1, 0) << endl;      // ném ngoại lệ\n    } catch (const exception& e) {\n        cout << \"Loi: \" << e.what() << endl;\n    }\n}"
          },
          {
            "label": "Đọc tệp CSV (mỗi dòng: ten,diem)",
            "code": "#include <iostream>\n#include <fstream>\n#include <sstream>\n#include <string>\n#include <vector>\nusing namespace std;\n\nstruct SV { string ten; double diem; };\n\nint main() {\n    ifstream in(\"sv.csv\");\n    if (!in.is_open()) { cout << \"Khong mo duoc tep\" << endl; return 1; }\n    vector<SV> ds;\n    string dong;\n    while (getline(in, dong)) {\n        stringstream ss(dong);\n        string ten, diem;\n        getline(ss, ten, ',');\n        getline(ss, diem, ',');\n        ds.push_back({ten, stod(diem)});\n    }\n    for (auto& s : ds) cout << s.ten << \": \" << s.diem << endl;\n}"
          }
        ],
        "points": [
          "Bắt ngoại lệ theo tham chiếu hằng: catch (const exception& e)",
          "Luôn kiểm tra tệp đã mở thành công trước khi đọc",
          "Chia dự án thành nhiều tệp để dễ bảo trì và tái sử dụng"
        ],
        "practice": [
          "Hoàn thành dự án quản lý sinh viên có menu, lưu và nạp tệp CSV",
          "Bổ sung kiểm tra dữ liệu: điểm phải từ 0 đến 10, báo lỗi bằng ngoại lệ",
          "Thêm chức năng thống kê điểm trung bình, cao nhất và thấp nhất"
        ]
      }
    ]
  },
  "java": {
    "detail": {
      "setup": [
        "Tải JDK 17 trở lên (Temurin/OpenJDK hoặc Oracle JDK) và cài đặt.",
        "Nếu trình cài đặt chưa làm, hãy thêm biến môi trường JAVA_HOME trỏ tới thư mục JDK.",
        "Kiểm tra bằng java -version và javac -version; cả hai phải hiện cùng phiên bản.",
        "Cài IntelliJ IDEA Community hoặc VS Code với Extension Pack for Java.",
        "Tạo HelloWorld.java, chạy javac HelloWorld.java rồi java HelloWorld."
      ],
      "assessment": "Gợi ý cơ cấu điểm: bài tập thực hành 30%, bài kiểm tra trên hệ thống (trắc nghiệm và tự luận có giới hạn thời gian) 40%, dự án quản lý sinh viên cuối khóa 30%. Giảng viên có thể điều chỉnh tỉ lệ theo lớp.",
      "roadmap": "Tiếp theo bạn có thể học JDBC và SQL để làm việc với cơ sở dữ liệu, Spring Boot để xây dựng web và REST API, JavaFX cho ứng dụng desktop, hoặc phát triển Android; song song nên học cấu trúc dữ liệu giải thuật và kiểm thử với JUnit.",
      "faq": [
        {
          "q": "Vì sao so sánh chuỗi bằng == cho kết quả sai?",
          "a": "Phép == so sánh tham chiếu (hai biến có trỏ cùng một đối tượng không) chứ không so sánh nội dung. Hãy dùng equals() để so sánh nội dung chuỗi."
        },
        {
          "q": "Nên chọn ArrayList hay LinkedList?",
          "a": "Trong hầu hết trường hợp hãy dùng ArrayList: truy cập theo chỉ số nhanh và tiết kiệm bộ nhớ. LinkedList chỉ hợp khi thường xuyên chèn hoặc xóa ở đầu danh sách."
        },
        {
          "q": "Java có con trỏ không?",
          "a": "Java không cho thao tác trực tiếp với địa chỉ bộ nhớ. Biến kiểu đối tượng thực chất là tham chiếu, và bộ thu gom rác (garbage collector) tự giải phóng bộ nhớ khi không còn tham chiếu."
        }
      ],
      "glossary": [
        {
          "term": "JVM",
          "def": "Máy ảo Java, thực thi bytecode trên mọi hệ điều hành."
        },
        {
          "term": "Bytecode",
          "def": "Mã trung gian trong tệp .class do javac sinh ra."
        },
        {
          "term": "Garbage Collector",
          "def": "Bộ thu gom rác, tự giải phóng bộ nhớ của đối tượng không còn được dùng."
        },
        {
          "term": "Package",
          "def": "Gói, cách nhóm các lớp liên quan và tránh trùng tên."
        },
        {
          "term": "Interface",
          "def": "Hợp đồng định nghĩa các phương thức mà lớp phải cài đặt."
        },
        {
          "term": "Exception",
          "def": "Ngoại lệ, sự cố xảy ra khi chương trình đang chạy."
        },
        {
          "term": "Generic",
          "def": "Kiểu tổng quát, tham số hóa kiểu dữ liệu, ví dụ List<String>."
        },
        {
          "term": "Lambda",
          "def": "Biểu thức hàm ngắn gọn dùng với functional interface."
        },
        {
          "term": "Immutable",
          "def": "Bất biến: đối tượng không đổi sau khi tạo, như String."
        },
        {
          "term": "Stream",
          "def": "Chuỗi thao tác xử lý dữ liệu theo dòng chảy: filter, map, collect."
        }
      ]
    },
    "mistakes": {
      "j1": [
        "Đặt tên tệp khác tên lớp public nên báo lỗi biên dịch; hãy đặt tên tệp trùng tên lớp (HelloWorld.java).",
        "Gõ sai chữ hoa, chữ thường của main hoặc System nên chương trình không chạy; Java phân biệt hoa thường.",
        "Mới cài JRE mà chưa có JDK nên lệnh javac báo không tìm thấy; hãy cài JDK và kiểm tra bằng javac -version."
      ],
      "j2": [
        "Dùng == để so sánh chuỗi dẫn đến kết quả sai; hãy dùng equals().",
        "Chia hai số nguyên rồi gán cho double (double x = 7 / 2 cho 3.0); hãy viết 7 / 2.0.",
        "Gọi nextInt() rồi nextLine() liền nhau khiến nextLine() đọc dòng trống; thêm một lệnh nextLine() để bỏ ký tự xuống dòng còn sót."
      ],
      "j3": [
        "Đặt dấu chấm phẩy sau if hoặc for (if (x > 0);) nên khối lệnh luôn chạy; hãy bỏ dấu ; thừa.",
        "Quên break trong switch kiểu cũ khiến chương trình chạy tràn xuống nhánh sau.",
        "Điều kiện vòng lặp không bao giờ sai nên chạy vô hạn; kiểm tra biến điều khiển có được cập nhật."
      ],
      "j4": [
        "Truy cập a[a.length] gây ArrayIndexOutOfBoundsException; chỉ số hợp lệ là 0 đến length - 1.",
        "Gán b = a rồi tưởng đã sao chép mảng; thực tế hai biến cùng trỏ một mảng, hãy dùng Arrays.copyOf.",
        "Nối chuỗi bằng + trong vòng lặp lớn rất chậm; hãy dùng StringBuilder."
      ],
      "j5": [
        "Đệ quy thiếu điều kiện dừng gây StackOverflowError.",
        "Quên return trong phương thức có kiểu trả về nên báo lỗi missing return statement.",
        "Tưởng sửa tham số int trong phương thức sẽ đổi biến gốc; Java truyền tham số theo giá trị nên biến gốc không đổi."
      ],
      "j6": [
        "Gọi phương thức trên đối tượng chưa khởi tạo (null) gây NullPointerException; luôn tạo bằng new.",
        "Để thuộc tính public rồi sửa tùy ý làm mất kiểm soát dữ liệu; hãy dùng private với getter/setter.",
        "Quên this khi tên tham số trùng tên thuộc tính (ten = ten) nên phép gán không có tác dụng."
      ],
      "j7": [
        "Ghi đè sai chữ ký mà không có @Override thì thực chất tạo phương thức mới; luôn thêm @Override.",
        "Ép kiểu đối tượng sai (Dog) animal khi animal là Cat gây ClassCastException; kiểm tra bằng instanceof.",
        "Cố tạo đối tượng từ lớp trừu tượng hoặc interface bằng new; hãy tạo từ lớp con cụ thể."
      ],
      "j8": [
        "Bắt Exception chung chung rồi để trống khối catch che giấu lỗi; ít nhất hãy ghi log.",
        "Sửa ArrayList trong lúc duyệt bằng for-each gây ConcurrentModificationException; dùng Iterator hoặc removeIf.",
        "Dùng đối tượng làm khóa HashMap mà không cài equals và hashCode nên tra cứu không ra kết quả."
      ]
    },
    "extraChapters": [
      {
        "id": "j9",
        "title": "Generics, lambda và Stream API",
        "minutes": 45,
        "body": [
          "Generics cho phép tham số hóa kiểu: List<String> đảm bảo danh sách chỉ chứa String, bỏ được việc ép kiểu và bắt lỗi ngay lúc biên dịch. Bạn có thể tự viết lớp hoặc phương thức generic, ví dụ class Hop<T> hay <T extends Comparable<T>> T lonNhat(List<T> ds). Dấu ? (wildcard) giúp tham số linh hoạt hơn.",
          "Lambda (Java 8) là cách viết ngắn gọn cho interface chỉ có một phương thức trừu tượng, gọi là functional interface, như Runnable, Comparator, Function, Predicate. Cú pháp (a, b) -> a + b, và tham chiếu phương thức như String::length.",
          "Stream API xử lý tập dữ liệu theo dòng chảy: filter, map, sorted, collect, reduce. Stream không thay đổi nguồn dữ liệu và chỉ thực sự chạy khi gặp thao tác kết thúc như collect hay forEach. Optional giúp biểu diễn giá trị có thể vắng mặt và tránh NullPointerException."
        ],
        "code": [
          {
            "label": "Stream và Comparator (cần Java 16 trở lên vì dùng record)",
            "code": "import java.util.*;\nimport java.util.stream.*;\n\npublic class StreamDemo {\n    record SinhVien(String ten, double diem) {}\n\n    public static void main(String[] args) {\n        List<SinhVien> ds = List.of(new SinhVien(\"An\", 8.5), new SinhVien(\"Binh\", 6.0),\n                                    new SinhVien(\"Chi\", 9.0), new SinhVien(\"Dung\", 7.5));\n        List<String> kha = ds.stream()\n                .filter(s -> s.diem() >= 7.5)\n                .sorted(Comparator.comparingDouble(SinhVien::diem).reversed())\n                .map(SinhVien::ten)\n                .collect(Collectors.toList());\n        System.out.println(kha);                                  // [Chi, An, Dung]\n\n        double tb = ds.stream().mapToDouble(SinhVien::diem).average().orElse(0);\n        System.out.println(tb);                                   // 7.75\n    }\n}"
          },
          {
            "label": "Phương thức generic",
            "code": "static <T extends Comparable<T>> T lonNhat(List<T> ds) {\n    T max = ds.get(0);\n    for (T x : ds) if (x.compareTo(max) > 0) max = x;\n    return max;\n}\n// lonNhat(List.of(3, 9, 4))        -> 9\n// lonNhat(List.of(\"an\", \"binh\"))   -> \"binh\""
          }
        ],
        "points": [
          "Generics chỉ tồn tại lúc biên dịch (type erasure)",
          "Lambda chỉ dùng được với functional interface",
          "Stream không sửa dữ liệu nguồn và chỉ chạy khi có thao tác kết thúc"
        ],
        "practice": [
          "Dùng Stream lọc các sinh viên có điểm từ 8 trở lên và in tên theo thứ tự bảng chữ cái",
          "Viết phương thức generic đếm số lần một phần tử xuất hiện trong List<T>",
          "Dùng Optional để tìm sinh viên theo tên và in thông báo khi không tìm thấy"
        ]
      },
      {
        "id": "j10",
        "title": "Đọc ghi tệp, đa luồng cơ bản và dự án tổng kết",
        "minutes": 50,
        "body": [
          "Đọc ghi tệp dùng java.nio.file: Files.readAllLines, Files.write, Path.of cho tệp nhỏ; BufferedReader cho tệp lớn đọc từng dòng. Tài nguyên mở phải được đóng nên hãy dùng try-with-resources. Khi đọc dữ liệu từ tệp, luôn xử lý IOException và kiểm tra dữ liệu (NumberFormatException khi chuyển chuỗi sang số).",
          "Đa luồng cho phép nhiều tác vụ chạy đồng thời. Thay vì tự tạo Thread, hãy dùng ExecutorService để quản lý một nhóm luồng. Khi nhiều luồng cùng sửa một biến sẽ xảy ra tranh chấp dữ liệu (race condition); dùng AtomicInteger, synchronized hoặc các collection an toàn luồng. Nhớ gọi shutdown() khi dùng xong.",
          "Dự án tổng kết là chương trình quản lý sinh viên: lớp SinhVien (dữ liệu), QuanLy (nghiệp vụ với ArrayList hoặc HashMap) và lớp giao diện dòng lệnh; có lưu, nạp tệp CSV, tìm kiếm, sắp xếp bằng Stream và xử lý ngoại lệ. Từ đây bạn có thể mở rộng sang cơ sở dữ liệu với JDBC hoặc ứng dụng web với Spring Boot."
        ],
        "code": [
          {
            "label": "Đa luồng với ExecutorService",
            "code": "import java.util.concurrent.*;\nimport java.util.concurrent.atomic.AtomicInteger;\n\npublic class DaLuong {\n    public static void main(String[] args) throws Exception {\n        AtomicInteger dem = new AtomicInteger();\n        ExecutorService pool = Executors.newFixedThreadPool(4);\n        for (int i = 0; i < 1000; i++) pool.submit(dem::incrementAndGet);\n        pool.shutdown();\n        pool.awaitTermination(5, TimeUnit.SECONDS);\n        System.out.println(dem.get());      // luôn là 1000\n    }\n}"
          },
          {
            "label": "Đọc tệp CSV và xử lý lỗi",
            "code": "import java.io.IOException;\nimport java.nio.file.*;\nimport java.util.*;\n\npublic class DocCsv {\n    public static void main(String[] args) {\n        try {\n            List<String> dong = Files.readAllLines(Path.of(\"sv.csv\"));\n            double tong = 0;\n            for (String d : dong) tong += Double.parseDouble(d.split(\",\")[1]);\n            System.out.println(\"Trung binh: \" + tong / dong.size());\n        } catch (IOException | NumberFormatException e) {\n            System.out.println(\"Loi: \" + e.getMessage());\n        }\n    }\n}"
          }
        ],
        "points": [
          "Dùng AtomicInteger hoặc synchronized khi nhiều luồng cùng sửa dữ liệu",
          "Luôn gọi shutdown() cho ExecutorService",
          "Tách dự án thành lớp dữ liệu, lớp nghiệp vụ và lớp giao diện"
        ],
        "practice": [
          "Hoàn thành dự án quản lý sinh viên, lưu và nạp dữ liệu từ tệp CSV",
          "Dùng ExecutorService chạy 3 tác vụ tính tổng song song rồi gộp kết quả",
          "Thêm chức năng xuất báo cáo xếp loại học lực ra tệp văn bản"
        ]
      }
    ]
  },
  "python": {
    "image": "images/python-course.jpg",
    "detail": {
      "setup": [
        "Tải Python 3.10 trở lên tại python.org (Windows: nhớ chọn “Add Python to PATH” khi cài).",
        "Kiểm tra bằng python --version (macOS/Linux có thể là python3 --version).",
        "Cài VS Code với tiện ích Python, hoặc PyCharm Community.",
        "Tạo hello.py rồi chạy python hello.py.",
        "Tạo môi trường ảo cho mỗi dự án: python -m venv .venv."
      ],
      "assessment": "Gợi ý cơ cấu điểm: bài tập thực hành 30%, bài kiểm tra trên hệ thống (trắc nghiệm và tự luận có giới hạn thời gian) 40%, dự án sổ điểm cuối khóa 30%. Giảng viên có thể điều chỉnh tỉ lệ theo lớp.",
      "roadmap": "Tiếp theo bạn có thể học lập trình web với Flask hoặc Django, phân tích dữ liệu với pandas và matplotlib, tự động hóa công việc (xử lý tệp, trình duyệt, email), kiểm thử với pytest, hoặc học máy với scikit-learn.",
      "faq": [
        {
          "q": "Vì sao gặp lỗi IndentationError?",
          "a": "Python dùng thụt lề để xác định khối lệnh nên mọi dòng trong cùng khối phải thụt lề bằng nhau. Hãy dùng 4 dấu cách và không trộn Tab với dấu cách."
        },
        {
          "q": "Khi nào dùng list, khi nào dùng tuple?",
          "a": "Dùng list cho tập dữ liệu cần thay đổi (thêm, xóa, sửa). Dùng tuple cho bộ giá trị cố định như tọa độ (x, y); tuple cũng dùng được làm khóa của dict."
        },
        {
          "q": "Python chậm hơn C/C++ và Java có sao không?",
          "a": "Với đa số ứng dụng (web, dữ liệu, tự động hóa) tốc độ Python là đủ, và phần tính toán nặng thường do thư viện viết bằng C đảm nhiệm (như NumPy). Bù lại bạn viết ít mã và làm nhanh hơn."
        }
      ],
      "glossary": [
        {
          "term": "Interpreter",
          "def": "Trình thông dịch, đọc và chạy mã nguồn từng phần."
        },
        {
          "term": "Indentation",
          "def": "Thụt lề, cách Python xác định khối lệnh."
        },
        {
          "term": "Module",
          "def": "Một tệp .py chứa hàm, lớp hoặc biến để import và dùng lại."
        },
        {
          "term": "Package",
          "def": "Thư mục chứa nhiều module."
        },
        {
          "term": "PEP 8",
          "def": "Chuẩn quy ước viết mã Python được cộng đồng áp dụng."
        },
        {
          "term": "Virtual environment",
          "def": "Môi trường ảo, tách thư viện riêng cho từng dự án."
        },
        {
          "term": "Mutable",
          "def": "Khả biến: có thể sửa tại chỗ, như list và dict."
        },
        {
          "term": "Comprehension",
          "def": "Cú pháp ngắn gọn để tạo list, dict hoặc set từ một dãy."
        },
        {
          "term": "Generator",
          "def": "Hàm dùng yield để sinh giá trị từng phần, tiết kiệm bộ nhớ."
        },
        {
          "term": "Decorator",
          "def": "Hàm bọc một hàm khác để bổ sung chức năng mà không sửa hàm gốc."
        }
      ]
    },
    "mistakes": {
      "p1": [
        "Trộn dấu cách và Tab khi thụt lề gây TabError hoặc IndentationError; hãy dùng 4 dấu cách.",
        "Đặt tên tệp trùng tên module chuẩn (random.py, math.py) nên import nhầm; hãy đặt tên khác.",
        "Chưa thêm Python vào PATH hoặc chưa kích hoạt môi trường ảo nên lệnh python không được nhận."
      ],
      "p2": [
        "Quên ép kiểu kết quả input(): '5' + '3' ra '53'; hãy dùng int() hoặc float().",
        "Nhầm / với //: 7 / 2 bằng 3.5 còn 7 // 2 bằng 3.",
        "Đặt tên biến trùng hàm có sẵn (list, sum, input) làm mất hàm đó trong chương trình."
      ],
      "p3": [
        "Quên dấu hai chấm sau if, for, while gây SyntaxError.",
        "Dùng = thay cho == khi so sánh trong điều kiện nên báo SyntaxError.",
        "range(1, 5) không gồm 5; muốn đến 5 phải viết range(1, 6)."
      ],
      "p4": [
        "Sửa list trong lúc đang duyệt chính nó nên bỏ sót phần tử; hãy duyệt trên bản sao ds[:].",
        "Gán b = a rồi tưởng đã sao chép list; thực tế hai biến cùng trỏ một list, hãy dùng a.copy().",
        "Truy cập khóa không tồn tại của dict gây KeyError; hãy dùng .get() hoặc kiểm tra bằng in."
      ],
      "p5": [
        "Dùng list rỗng làm giá trị mặc định (def f(x, ds=[])) khiến list bị dùng chung giữa các lần gọi; hãy dùng None rồi tạo list mới trong hàm.",
        "Quên return nên hàm trả về None.",
        "Sửa biến toàn cục trong hàm mà quên khai báo global nên báo UnboundLocalError."
      ],
      "p6": [
        "Mở tệp không chỉ định encoding nên lỗi tiếng Việt trên một số hệ điều hành; hãy dùng encoding=\"utf-8\".",
        "Mở tệp bằng chế độ \"w\" làm mất nội dung cũ; dùng \"a\" để ghi nối thêm.",
        "Quên đóng tệp; hãy dùng with open để tệp tự được đóng."
      ],
      "p7": [
        "Quên tham số self trong phương thức nên báo TypeError khi gọi.",
        "Khai báo thuộc tính ngoài __init__ khiến một số đối tượng thiếu thuộc tính; hãy khởi tạo mọi thuộc tính trong __init__.",
        "Quên gọi super().__init__() ở lớp con nên thuộc tính của lớp cha không được tạo."
      ],
      "p8": [
        "Dùng except: trống bắt mọi lỗi (kể cả Ctrl+C); hãy bắt đúng loại lỗi.",
        "Import vòng tròn giữa hai module gây ImportError; hãy tách phần dùng chung ra module thứ ba.",
        "Cài thư viện bằng pip vào Python hệ thống thay vì venv nên dễ xung đột phiên bản giữa các dự án."
      ]
    },
    "extraChapters": [
      {
        "id": "p9",
        "title": "Lập trình hàm: comprehension, generator và decorator",
        "minutes": 45,
        "body": [
          "Comprehension tạo list, dict hoặc set chỉ trong một dòng, ví dụ [x * x for x in range(10) if x % 2 == 0] hay {k: v for k, v in ...}. Vì hàm là đối tượng hạng nhất (first-class), bạn có thể truyền hàm làm tham số: map, filter và sorted(key=...) đều nhận hàm; lambda là hàm ẩn danh viết gọn.",
          "Generator dùng yield để sinh giá trị từng phần thay vì tạo cả danh sách trong bộ nhớ, rất phù hợp khi xử lý dữ liệu lớn hoặc dãy vô hạn. Biểu thức generator có dạng (x * x for x in dãy). Lưu ý generator chỉ duyệt được một lần.",
          "Decorator là hàm nhận vào một hàm và trả về hàm mới, dùng để thêm chức năng như ghi log, đo thời gian hay kiểm tra quyền mà không sửa hàm gốc; cú pháp @ten_decorator đặt ngay trên dòng def. Dùng functools.wraps để giữ nguyên tên và docstring của hàm gốc."
        ],
        "code": [
          {
            "label": "Comprehension và generator",
            "code": "diem = {\"An\": 8.5, \"Binh\": 6.0, \"Chi\": 9.0}\ngioi = {ten: d for ten, d in diem.items() if d >= 8}\nprint(gioi)                                          # {'An': 8.5, 'Chi': 9.0}\nprint(sorted(diem, key=diem.get, reverse=True))      # ['Chi', 'An', 'Binh']\n\ndef chan(n):\n    for i in range(0, n + 1, 2):\n        yield i\n\nprint(list(chan(10)))                                # [0, 2, 4, 6, 8, 10]"
          },
          {
            "label": "Decorator đo thời gian",
            "code": "import time\nfrom functools import wraps\n\ndef do_thoi_gian(ham):\n    @wraps(ham)\n    def boc(*args, **kwargs):\n        bat_dau = time.perf_counter()\n        kq = ham(*args, **kwargs)\n        print(f\"{ham.__name__} chay {time.perf_counter() - bat_dau:.4f}s\")\n        return kq\n    return boc\n\n@do_thoi_gian\ndef tong(n):\n    return sum(range(n))\n\nprint(tong(1_000_000))      # in thời gian chạy, sau đó in 499999500000"
          }
        ],
        "points": [
          "Comprehension ngắn gọn nhưng đừng lồng quá sâu kẻo khó đọc",
          "Generator chỉ duyệt được một lần",
          "Dùng functools.wraps khi viết decorator"
        ],
        "practice": [
          "Viết generator sinh dãy Fibonacci vô hạn rồi lấy 10 số đầu bằng itertools.islice",
          "Viết decorator ghi log mỗi lần một hàm được gọi cùng tham số",
          "Dùng list comprehension lọc các số nguyên tố nhỏ hơn 100"
        ]
      },
      {
        "id": "p10",
        "title": "Làm việc với dữ liệu, môi trường ảo và dự án tổng kết",
        "minutes": 50,
        "body": [
          "Môi trường ảo (venv) tách thư viện riêng cho từng dự án: tạo bằng python -m venv .venv, kích hoạt rồi cài thư viện bằng pip install; lệnh pip freeze > requirements.txt ghi lại danh sách phiên bản để người khác cài lại đúng. Mỗi dự án nên có môi trường ảo riêng để tránh xung đột phiên bản.",
          "Thư viện chuẩn có sẵn csv và json để đọc ghi dữ liệu có cấu trúc, statistics để tính toán thống kê. Gọi API dùng thư viện requests (nhớ đặt timeout và kiểm tra mã trạng thái), còn pandas giúp đọc CSV, lọc, nhóm và thống kê dữ liệu rất nhanh; matplotlib dùng để vẽ biểu đồ.",
          "Dự án tổng kết là chương trình sổ điểm dòng lệnh: nhập điểm, lưu ra tệp JSON hoặc CSV, thống kê (trung bình, cao nhất, thấp nhất), có thể vẽ biểu đồ phân bố bằng matplotlib. Từ đây bạn có thể đi tiếp sang web (Flask, Django), khoa học dữ liệu hoặc tự động hóa."
        ],
        "code": [
          {
            "label": "Tạo môi trường ảo và cài thư viện (gõ trong terminal)",
            "code": "python -m venv .venv\n.venv\\Scripts\\activate          # Windows\nsource .venv/bin/activate       # macOS / Linux\npip install requests\npip freeze > requirements.txt"
          },
          {
            "label": "Đọc CSV và thống kê (diem.csv: dòng đầu là ten,diem)",
            "code": "import csv, statistics\n\nwith open(\"diem.csv\", newline=\"\", encoding=\"utf-8\") as f:\n    ds = [(r[\"ten\"], float(r[\"diem\"])) for r in csv.DictReader(f)]\n\ndiem = [d for _, d in ds]\nprint(\"Trung binh:\", round(statistics.mean(diem), 2))\nprint(\"Cao nhat:\", max(ds, key=lambda x: x[1]))"
          }
        ],
        "points": [
          "Luôn dùng venv cho mỗi dự án",
          "Đặt timeout khi gọi mạng bằng requests",
          "Ghi lại thư viện bằng requirements.txt để cài lại được"
        ],
        "practice": [
          "Hoàn thành chương trình sổ điểm có lưu, nạp CSV và thống kê",
          "Đọc dữ liệu từ một API công khai và in ra 5 bản ghi đầu tiên",
          "Dùng matplotlib vẽ biểu đồ cột điểm của từng học sinh"
        ]
      }
    ]
  }
};

  function enrichCourses(courses) {
    courses.forEach(c => {
      const x = COURSE_EXTRA[c.id];
      if (!x) return;
      if (x.image && !c.image) c.image = x.image;
      c.detail = x.detail;
      c.chapters.forEach(ch => { if (x.mistakes[ch.id]) ch.mistakes = x.mistakes[ch.id]; });
      x.extraChapters.forEach(ec => { if (!c.chapters.some(ch => ch.id === ec.id)) c.chapters.push(JSON.parse(JSON.stringify(ec))); });
    });
    return courses;
  }
  function catalog(t, day) {
    const c = baseCatalog(t, day);
    enrichCourses(c.courses);
    return c;
  }

  // Gộp nội dung mới vào dữ liệu đã lưu: khóa học cập nhật theo mã nguồn, các mục khác chỉ thêm nếu chưa có
  // (không ghi đè tài khoản, bài làm, bài đăng của người dùng)
  function mergeCatalog(d) {
    const c = catalog(Date.now(), 86400000);
    c.courses.forEach(sc => { const k = d.courses.findIndex(x => x.id === sc.id); if (k >= 0) d.courses[k] = sc; else d.courses.push(sc); });
    ["exams", "exercises", "games"].forEach(key => { d[key] = d[key] || []; c[key].forEach(x => { if (!d[key].some(y => y.id === x.id)) d[key].push(x); }); });
    d.progress = d.progress || {};
    d.attempts = d.attempts || [];
    d.catalogVersion = CATALOG_VERSION;
    return d;
  }

  // ---------- Dữ liệu mẫu ----------
  // Mật khẩu của 3 tài khoản demo: Demo@1234 (lưu dưới dạng salt + mã băm PBKDF2)
  function seed() {
    const t = Date.now(), day = 86400000;
    const C = catalog(t, day);
    return {
      users: [
        { id: "gv1", name: "Cô Lan", email: "lan@lophocplus.vn", role: "teacher", salt: "nrlAmhaxBQq1TlA78OgDMg==", hash: "dVUbR9u60PXyWX+65eIJb+RjxHADuOV2dV2uuNfPqp4=" },
        { id: "hs1", name: "Nguyễn An", email: "an@lophocplus.vn", role: "student", salt: "VYaaw00EK/d/DjV/CCN+Ng==", hash: "EiLPu+zcFWMStXqC2kQ0lw5JfshQkqwTDeCsxmFUXUg=" },
        { id: "hs2", name: "Trần Bình", email: "binh@lophocplus.vn", role: "student", salt: "3YucdgSYSUzHRZU7/AzbNg==", hash: "F95BPwfat5d9y76leOJzCqF/z1JwgsodXAZFKhnVdiE=" }
      ],
      courses: C.courses,
      progress: { hs1: { java: ["j1", "j2", "j3"], web: ["w1"] }, hs2: { java: ["j1"] } },
      exams: C.exams,
      attempts: [
        { id: "at1", examId: "e1", userId: "hs1", answers: { q1: 0, q2: 1, q3: 0, q4: 2, q5: "Đóng gói, kế thừa, đa hình. Ví dụ lớp Dog kế thừa lớp Animal." }, essayScores: { q5: 8 }, at: t - day, seconds: 420 },
        { id: "at2", examId: "e1", userId: "hs2", answers: { q1: 0, q2: 0, q3: 0, q4: 2, q5: "Có tính kế thừa và đóng gói." }, essayScores: {}, at: t - 7200000, seconds: 500 },
        { id: "at3", examId: "e2", userId: "hs1", answers: { q1: 1, q2: 0, q3: 0, q4: 0 }, essayScores: {}, at: t - 2 * day, seconds: 300 }
      ],
      exercises: C.exercises,
      posts: [
        { id: "p1", authorId: "gv1", category: "Thông báo", title: "Chào mừng các em đến với LopHocPlus", body: "Đây là nơi cả lớp chia sẻ và thảo luận. Các em hãy đặt câu hỏi, giúp đỡ nhau và giữ thái độ lịch sự nhé!", at: t - 3 * day, pinned: true, likes: ["hs1"], comments: [] },
        { id: "p2", authorId: "hs1", category: "Hỏi đáp", title: "Khác nhau giữa int và Integer trong Java?", body: "Mình thấy cả hai đều lưu số nguyên nhưng không hiểu khi nào dùng cái nào.", at: t - day, pinned: false, likes: [],
          comments: [{ id: "c1", authorId: "gv1", text: "int là kiểu nguyên thủy, Integer là lớp bao (wrapper) và có thể nhận giá trị null. Dùng Integer khi cần đưa vào các collection.", at: t - day + 3600000 }] },
        { id: "p3", authorId: "hs2", category: "Chia sẻ", title: "Mẹo căn giữa bằng Flexbox", body: "display: flex kèm justify-content: center và align-items: center trên phần tử cha là căn giữa được cả hai chiều.", at: t - 5 * 3600000, pinned: false, likes: ["hs1", "gv1"], comments: [] }
      ],
      games: C.games,
      catalogVersion: CATALOG_VERSION
    };
  }

  function load() {
    try {
      const d = JSON.parse(localStorage.getItem(KEY));
      if (d && Array.isArray(d.users) && Array.isArray(d.courses) && Array.isArray(d.exams)) {
        if (d.catalogVersion !== CATALOG_VERSION) { mergeCatalog(d); try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* bỏ qua */ } }
        return d;
      }
    } catch { /* dữ liệu hỏng => tạo lại từ dữ liệu mẫu */ }
    const s = seed();
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* bỏ qua */ }
    return s;
  }
  const db = load();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* bỏ qua */ } };
  const userName = id => (db.users.find(u => u.id === id) || { name: "(đã xóa)" }).name;
  function resetDemo() { try { localStorage.removeItem(KEY); } catch { /* bỏ qua */ } location.reload(); }

  // ---------- Chấm điểm một bài làm (thang 10) ----------
  function evalAttempt(exam, att) {
    const mcq = exam.questions.filter(q => q.type === "mcq");
    const essays = exam.questions.filter(q => q.type === "essay");
    const mcqCorrect = mcq.filter(q => att.answers[q.id] === q.answer).length;
    const pending = essays.filter(q => typeof (att.essayScores || {})[q.id] !== "number").length;
    let final = null;
    if (pending === 0 && exam.questions.length) {
      const earned = mcqCorrect + essays.reduce((s, q) => s + att.essayScores[q.id] / 10, 0);
      final = Math.round((earned / exam.questions.length) * 100) / 10;
    }
    return { mcqCorrect, mcqTotal: mcq.length, pending, final };
  }

  // ---------- Header / footer ----------
  const NAV = [["index", "index.html", "Trang chủ"], ["features", "features.html", "Tính năng"], ["courses", "courses.html", "Khóa học"], ["forum", "forum.html", "Diễn đàn"], ["minigame", "minigame.html", "Mini-game"]];
  function renderLayout() {
    const page = document.body.dataset.page;
    const user = typeof Auth !== "undefined" ? Auth.current() : null;
    const header = document.getElementById("site-header");
    if (header) {
      header.replaceChildren(
        h("div", { class: "notice", role: "note" }, "Bản demo học tập: dữ liệu lưu trong trình duyệt (LocalStorage), không phải hệ thống thật."),
        h("div", { class: "nav-in" },
          h("a", { class: "logo", href: "index.html" }, h("img", { src: "images/logo.png", alt: "", width: 32, height: 32 }), "LopHocPlus"),
          h("nav", { "aria-label": "Menu chính" }, NAV.map(([key, href, label]) => h("a", { href, class: page === key ? "on" : "", "aria-current": page === key ? "page" : false }, label))),
          h("div", { class: "nav-user" }, user
            ? [h("a", { href: user.role === "teacher" ? "teacher.html" : "dashboard.html" }, user.name + " (" + roleName(user.role) + ")"),
               h("button", { class: "btn ghost sm", type: "button", onclick: () => Auth.logout() }, "Đăng xuất")]
            : h("a", { class: "btn sm", href: "login.html" }, "Đăng nhập"))));
    }
    const footer = document.getElementById("site-footer");
    if (footer) footer.replaceChildren(h("div", { class: "wrap" }, "© LopHocPlus – trang web hỗ trợ giảng dạy, kiểm tra đánh giá và tương tác học đường. ", h("a", { href: "admin.html" }, "Quản trị"), " ",
      h("button", { class: "btn ghost sm", type: "button", onclick: () => { if (confirm("Đặt lại toàn bộ dữ liệu demo?")) resetDemo(); } }, "Đặt lại dữ liệu demo")));
  }
  document.addEventListener("DOMContentLoaded", renderLayout);

  return { db, save, uid, param, norm, fmtDT, fmtD, shuffle, h, setMsg, stat, roleName, userName, evalAttempt, downloadCsv, resetDemo };
})();
