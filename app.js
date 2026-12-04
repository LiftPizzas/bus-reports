const $ = id => document.getElementById(id);

// ---------- Saved on this device only ----------
const load = (key, fallback) => JSON.parse(localStorage.getItem("busreport." + key)) ?? fallback;
const store = (key, value) => localStorage.setItem("busreport." + key, JSON.stringify(value));

let settings = load("settings", { driver: "", route: "", email: "" });
let students = load("students", []); // { id, name, school, grade }
let draft = load("draft", null) || newDraft();

function today() {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
}
function newDraft() {
  return { studentId: null, name: "", school: "", grade: "", date: today(), route: settings.route, offense: null, rules: [], comments: "" };
}
// Nothing about an incident entered yet, so today's date and the usual route still apply.
const untouched = () => !draft.name && !draft.school && !draft.grade && !draft.comments && draft.offense === null && !draft.rules.length;
const saveDraft = () => store("draft", untouched() ? null : draft);

// ---------- Screens ----------
const SCREENS = { browser: "Bus Report", form: "Bus Report", preview: "Check the report", students: "Students", settings: "Settings" };
const go = screen => { location.hash = screen; };

function showScreen() {
  let screen = location.hash.slice(1);
  if (!SCREENS[screen] || screen === "browser") screen = "form";
  if (!settings.driver) screen = "settings";
  if (screen === "preview" && !(draft.name.trim() && draft.date)) screen = "form";
  if (needsChrome()) screen = "browser";
  for (const id in SCREENS) $(id).hidden = id !== screen;
  $("heading").textContent = SCREENS[screen];
  $("toStudents").hidden = $("toSettings").hidden = screen !== "form";
  $("toForm").hidden = screen === "form" || screen === "preview" || screen === "browser" || !settings.driver;
  ({ browser: fillBrowser, form: fillForm, preview: makePreview, students: fillStudents, settings: fillSettings })[screen]();
  scrollTo(0, 0);
}
addEventListener("hashchange", showScreen);
$("toStudents").onclick = () => go("students");
$("toSettings").onclick = () => go("settings");
$("toForm").onclick = () => go("form");

// ---------- Phone or computer ----------
const isAndroid = () => /Android/i.test(navigator.userAgent);
const isPhone = () => isAndroid() || /iPhone|iPad/i.test(navigator.userAgent) || matchMedia("(pointer: coarse)").matches;
const canSharePicture = () => !!navigator.canShare?.({ files: [new File(["x"], "test.png", { type: "image/png" })] });
const usesShareMenu = () => isPhone() && canSharePicture();

// Some Android browsers can't share pictures. Say so before anything is typed in.
// The link to Chrome adds "?chrome", so this can't go round in circles.
const needsChrome = () => isAndroid() && !canSharePicture() && location.search !== "?chrome";

function fillBrowser() {
  const page = location.host + location.pathname;
  $("openChrome").href = `intent://${page}?chrome#Intent;scheme=https;package=com.android.chrome;end`;
  $("address").textContent = page;
}

// ---------- School pick lists ----------
// The choices are every school used by a student in the list, plus the one picked now.
const ADD_SCHOOL = "+";

function setSchool(id, value) {
  const names = [...new Set([...students.map(s => s.school), draft.school, value].filter(Boolean))].sort();
  $(id).replaceChildren(new Option("Pick a school", ""), ...names.map(n => new Option(n)), new Option("Add another school…", ADD_SCHOOL));
  $(id).value = $(id).picked = value;
}
// Must be set up before the report form's own "input" handlers, so they see the new school's name.
["school", "sSchool"].forEach(id => $(id).addEventListener("input", () => {
  if ($(id).value !== ADD_SCHOOL) { $(id).picked = $(id).value; return; }
  const typed = (prompt("Name of the school:") || "").trim();
  const known = [...$(id).options].find(o => o.value && same(o.value, typed));
  setSchool(id, known ? known.value : typed || $(id).picked);
}));

// ---------- Report form ----------
const FIELDS = ["name", "school", "grade", "date", "route", "comments"];

function tickButton(parent, label, isOn, toggle) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "tick";
  b.textContent = label;
  b.refresh = () => b.setAttribute("aria-pressed", isOn());
  b.onclick = () => { toggle(); saveDraft(); refreshTicks(); };
  parent.append(b);
}
const refreshTicks = () => document.querySelectorAll(".tick").forEach(b => b.refresh());

OFFENSES.forEach((label, i) => tickButton($("offenses"), label,
  () => draft.offense === i,
  () => { draft.offense = draft.offense === i ? null : i; }));
RULES.forEach((rule, r) => {
  const h = document.createElement("h3");
  h.textContent = `${r + 1}. ${rule.title}`;
  $("rules").append(h);
  rule.items.forEach((label, i) => {
    const key = `${r}.${i}`;
    tickButton($("rules"), label,
      () => draft.rules.includes(key),
      () => { draft.rules = draft.rules.includes(key) ? draft.rules.filter(k => k !== key) : [...draft.rules, key]; });
  });
});

function fillForm() {
  if (untouched()) draft = newDraft();
  setSchool("school", draft.school);
  FIELDS.forEach(f => { $(f).value = draft[f]; });
  refreshTicks();
  $("matches").hidden = true;
}
FIELDS.forEach(f => $(f).addEventListener("input", () => {
  draft[f] = $(f).value;
  if (f === "name") nameTyped();
  saveDraft();
}));
$("form").onsubmit = e => {
  e.preventDefault();
  if (!draft.name.trim()) { $("name").value = ""; $("form").reportValidity(); return; }
  go("preview");
};
// An app left open overnight should not keep yesterday's date on an empty form.
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && !$("form").hidden && untouched() && draft.date < today()) {
    draft.date = $("date").value = today();
  }
});

// ---------- Picking a student ----------
const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
const byName = (a, b) => a.name.localeCompare(b.name);
const details = s => [s.school, s.grade && "Grade " + s.grade].filter(Boolean).join(", ");

function setStudent(s) {
  draft.studentId = s ? s.id : null;
  if (s) draft.name = $("name").value = s.name;
  draft.school = s ? s.school : "";
  setSchool("school", draft.school);
  draft.grade = $("grade").value = s ? s.grade : "";
  saveDraft();
}
function nameTyped() {
  // Typing over a picked student means it's somebody else, so drop that student's school and grade.
  if (draft.studentId) setStudent(null);
  showMatches();
}
function showMatches() {
  const typed = $("name").value.trim().toLowerCase();
  const found = students.filter(s => draft.studentId || s.name.toLowerCase().includes(typed)).sort(byName);
  $("matches").replaceChildren(...found.map(s => studentButton(s, () => { setStudent(s); $("matches").hidden = true; $("name").blur(); })));
  $("matches").hidden = !found.length;
  return found;
}
function studentButton(s, onclick) {
  const b = document.createElement("button"), small = document.createElement("small");
  b.type = "button";
  small.textContent = details(s);
  b.append(s.name, small);
  b.onclick = onclick;
  return b;
}
$("name").addEventListener("focus", showMatches);
$("name").addEventListener("click", showMatches);
$("name").addEventListener("keydown", e => {
  if (e.key === "Escape") $("matches").hidden = true;
  if (e.key === "Enter") {
    e.preventDefault(); // Enter picks the student when only one is left in the list
    const found = showMatches();
    if (found.length === 1 && !draft.studentId) setStudent(found[0]);
    $("matches").hidden = true;
  }
});
$("matches").addEventListener("mousedown", e => e.preventDefault()); // keep the list open while it's being tapped
$("picker").addEventListener("focusout", e => {
  if ($("picker").contains(e.relatedTarget)) return;
  $("matches").hidden = true;
  // A known name typed out in full counts as picking that student.
  const exact = students.filter(s => same(s.name, draft.name));
  if (!draft.studentId && exact.length === 1 && !draft.school && !draft.grade) setStudent(exact[0]);
});

// Adds the report's student to the list, or updates the school and grade if they were changed.
function rememberStudent() {
  const info = { name: draft.name.trim(), school: draft.school.trim(), grade: draft.grade.trim() };
  let s = students.find(s => s.id === draft.studentId) || students.find(s => same(s.name, info.name));
  if (s) {
    s.school = info.school || s.school;
    s.grade = info.grade || s.grade;
  } else {
    s = { id: newId(), ...info };
    students.push(s);
  }
  draft.studentId = s.id;
  store("students", students);
  saveDraft();
}
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// ---------- Checking and sending ----------
let picture = null; // the finished report, as a PNG file
let sent = false;

function makePreview() {
  const canvas = document.createElement("canvas");
  drawReport(canvas, { ...draft, name: draft.name.trim(), school: draft.school.trim(), grade: draft.grade.trim(), driver: settings.driver });
  picture = null;
  setSent(false);
  $("status").textContent = "";
  $("sendTo").value = settings.email;
  $("sendToRow").hidden = $("save").hidden = usesShareMenu(); // the phone's share menu does both jobs
  $("send").disabled = $("save").disabled = true;
  canvas.toBlob(blob => {
    const who = draft.name.trim().replace(/[\\/:*?"<>|]/g, "");
    picture = new File([blob], `Bus report - ${who} - ${shortDate(draft.date)}.png`, { type: "image/png" });
    URL.revokeObjectURL($("image").src);
    $("image").src = URL.createObjectURL(picture);
    $("send").disabled = $("save").disabled = false;
  }, "image/png");
}
function setSent(value) {
  sent = value;
  $("cancel").textContent = sent ? "Done" : "Cancel";
}

$("send").onclick = async () => {
  const phone = usesShareMenu();
  if (!phone && !$("sendTo").reportValidity()) return;
  rememberStudent();
  if (phone) {
    try {
      await navigator.share({ files: [picture], title: picture.name.replace(/\.png$/, "") });
      setSent(true);
      $("status").textContent = "Handed over to the app you picked. Tap Done to start a new report.";
    } catch (e) {
      if (e.name === "AbortError") return; // backed out of the share menu
      $("save").hidden = false;
      $("status").textContent = "That didn’t work. Tap Send to try again.";
    }
    return;
  }
  settings.email = $("sendTo").value.trim();
  store("settings", settings);
  try {
    await navigator.clipboard.write([new ClipboardItem({ "image/png": picture })]);
  } catch {
    $("status").textContent = "The picture couldn’t be copied. Use Save image, then attach it to an email.";
    return;
  }
  setSent(true);
  if (settings.email) {
    $("status").textContent = "The report is copied and a new email should be opening. Click in the email and press Ctrl+V to put the report in. If no email opens, paste it into one yourself.";
    const subject = `Bus report - ${draft.name.trim()} - ${shortDate(draft.date)}`;
    const to = settings.email.split(",").map(a => encodeURIComponent(a.trim()).replace("%40", "@")).join(",");
    location.href = `mailto:${to}?subject=${encodeURIComponent(subject)}`;
  } else {
    $("status").textContent = "The report is copied. Paste it into an email or message with Ctrl+V.";
  }
};
$("save").onclick = () => {
  rememberStudent();
  const a = document.createElement("a");
  a.href = $("image").src;
  a.download = picture.name;
  a.click();
};
$("edit").onclick = () => go("form");
$("cancel").onclick = () => {
  if (!sent && !confirm("Throw away this report?")) return;
  draft = newDraft();
  store("draft", null);
  go("form");
};

// ---------- Student list ----------
let editing = null; // the student being changed, or null when adding

function fillStudents() {
  $("studentForm").hidden = true;
  $("addStudent").hidden = false;
  $("studentList").replaceChildren(...[...students].sort(byName).map(s => studentButton(s, () => editStudent(s))));
}
function editStudent(s) {
  editing = s;
  $("sName").value = s ? s.name : "";
  setSchool("sSchool", s ? s.school : "");
  $("sGrade").value = s ? s.grade : "";
  $("sRemove").hidden = !s;
  $("studentForm").hidden = false;
  $("addStudent").hidden = true;
  scrollTo(0, 0);
  $("sName").focus();
}
function studentsChanged() {
  store("students", students);
  fillStudents();
}
$("addStudent").onclick = () => editStudent(null);
$("sCancel").onclick = fillStudents;
$("sRemove").onclick = () => {
  if (!confirm(`Remove ${editing.name} from the list?`)) return;
  students = students.filter(s => s !== editing);
  if (draft.studentId === editing.id) { draft.studentId = null; saveDraft(); }
  studentsChanged();
};
$("studentForm").onsubmit = e => {
  e.preventDefault();
  const info = { name: $("sName").value.trim(), school: $("sSchool").value.trim(), grade: $("sGrade").value.trim() };
  if (!info.name) return;
  if (editing) {
    Object.assign(editing, info);
    if (draft.studentId === editing.id) { Object.assign(draft, info); saveDraft(); }
  } else {
    students.push({ id: newId(), ...info });
  }
  studentsChanged();
};

// ---------- Settings ----------
function fillSettings() {
  $("setDriver").value = settings.driver;
  $("setRoute").value = settings.route;
}
$("settings").onsubmit = e => {
  e.preventDefault();
  const driver = $("setDriver").value.trim();
  if (!driver) return;
  const oldRoute = settings.route;
  settings = { ...settings, driver, route: $("setRoute").value.trim() };
  store("settings", settings);
  if (draft.route === oldRoute) { draft.route = settings.route; saveDraft(); }
  if (location.hash === "#form") showScreen(); else go("form");
};

// ---------- Start ----------
// Show the file's name in the title when it's opened as a file, so copies can be told apart.
const fileName = decodeURIComponent(location.pathname.split("/").pop());
if (location.protocol === "file:") document.title = `Bus Report - ${fileName}`;

if (location.protocol === "https:" || location.hostname === "localhost") {
  // Lets a phone install it like an app and open it with no signal.
  const link = document.createElement("link");
  link.rel = "manifest";
  link.href = "manifest.json";
  document.head.append(link);
  navigator.serviceWorker?.register("sw.js");
}
navigator.storage?.persist?.(); // ask the browser not to clear the student list
showScreen();
