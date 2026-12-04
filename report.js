// The wording of the form, and the code that draws the finished report.
// Coordinates are the pixel positions on the original paper form (751 wide).

const OFFENSES = ["First Offense", "Second Offense", "Third Offense", "Fourth Offense", "Fifth Offense"];

const RULES = [
  { title: "Keep bus clean and free of damage", items: [
    "Littering — Eating — Drinking",
    "Writing on bus equipment",
    "Cutting of seats — Breakage of glass",
    "Smoking — lighting matches" ] },
  { title: "Keep your feet, hands, and objects to yourself", items: [
    "Fighting — pushing — tripping — touching",
    "Throwing objects" ] },
  { title: "Use proper language and a quiet voice", items: [
    "Noisy — loud",
    "Improper language" ] },
  { title: "Be polite to other students and the bus driver", items: [
    "Rude, discourteous, annoying",
    "Follow other bus driver’s rules" ] },
  { title: "Stay in your assigned seat and stay inside the windows", items: [
    "Out of seat while bus is moving",
    "Changing seats without permission",
    "Standing in aisle",
    "Climbing/standing/jumping on seats",
    "Opening the window all the way",
    "Yelling/hanging out of the window" ] },
];

const REPORT_WIDTH = 751, REPORT_HEIGHT = 884, REPORT_SCALE = 2;
const RULE_LINE = 15.2;
const PAPER_RULE_LINES = 14; // the paper form had 4 rules, 14 lines in all; more than that pushes the rest down
const COMMENT_LINE = 20, COMMENT_SIZE = 17.33;

// "2026-12-02" -> "12-2-26"
function shortDate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return `${m}-${d}-${String(y).slice(-2)}`;
}

// Splits the comments into lines. The first line is indented, so it is shorter.
function wrapComments(ctx, text, firstWidth, width) {
  const lines = [];
  for (const paragraph of text.trim().split(/\r?\n/)) {
    let line = "";
    const room = () => (lines.length ? width : firstWidth);
    for (let word of paragraph.split(/\s+/).filter(Boolean)) {
      const joined = line ? line + " " + word : word;
      if (ctx.measureText(joined).width <= room()) { line = joined; continue; }
      if (line) { lines.push(line); line = ""; }
      // A single word wider than the form gets cut into pieces.
      while (ctx.measureText(word).width > room()) {
        let n = word.length;
        while (n > 1 && ctx.measureText(word.slice(0, n)).width > room()) n--;
        lines.push(word.slice(0, n));
        word = word.slice(n);
      }
      line = word;
    }
    lines.push(line);
  }
  return lines;
}

// report: { name, school, grade, date, offense, rules, comments, driver, route }
function drawReport(canvas, report) {
  const ctx = canvas.getContext("2d");
  const font = (size, bold) => { ctx.font = `${bold ? "bold " : ""}${size}px Arial, "Liberation Sans", Helvetica, Roboto, sans-serif`; };

  font(COMMENT_SIZE);
  const comments = wrapComments(ctx, report.comments, 694, 724);
  while (comments.length < 2) comments.push("");
  const ruleLines = RULES.reduce((n, rule) => n + 1 + rule.items.length, 0);
  const extraRules = Math.round((ruleLines - PAPER_RULE_LINES) * RULE_LINE);
  const extraComments = (comments.length - 2) * COMMENT_LINE; // long comments push the rest down too
  const extra = extraRules + extraComments;

  canvas.width = REPORT_WIDTH * REPORT_SCALE;
  canvas.height = (REPORT_HEIGHT + extra) * REPORT_SCALE;
  ctx.scale(REPORT_SCALE, REPORT_SCALE);
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, REPORT_WIDTH, REPORT_HEIGHT + extra);

  // Text is squeezed to fit "max" if this device's font is wider than the original.
  const text = (str, x, y, size, { bold, max, align = "left" } = {}) => {
    font(size, bold);
    ctx.fillStyle = "#000";
    ctx.textAlign = align;
    ctx.fillText(str, x, y, max);
  };
  const line = (x1, y1, x2, y2, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(x1, y1, Math.max(x2 - x1, 1), Math.max(y2 - y1, 1));
  };
  const blank = (x1, x2, y) => line(x1, y, x2, y, "#000");
  const grid = (...ys) => ys.forEach(y => line(12, y, 744, y, "#c8c8c8"));
  const gridV = (x, y1, y2) => line(x, y1, x, y2, "#c8c8c8");
  const circle = (x, y, filled) => {
    ctx.beginPath();
    ctx.arc(x, y, filled ? 4.2 : 2.6, 0, Math.PI * 2);
    if (filled) { ctx.fillStyle = "#000"; ctx.fill(); }
    else { ctx.strokeStyle = "#000"; ctx.lineWidth = 0.9; ctx.stroke(); }
  };

  // Heading
  grid(7, 27, 47, 67, 87);
  gridV(448, 27, 87);
  text("BUS CONDUCT REPORT", 379, 23, 17.33, { bold: true, align: "center", max: 400 });
  text("Student’s Name:", 40, 43, 17.33, { max: 130 });
  blank(175, 448, 45);
  text(report.name, 185, 43, 17.33, { max: 260 });
  text("Date:", 470, 43, 17.33, { max: 42 });
  blank(517, 743, 45);
  text(shortDate(report.date), 546, 43, 17.33, { max: 190 });
  text("Address:", 22, 63, 17.33, { max: 70 });
  blank(97, 448, 65);
  text("School/Grade:", 459, 63, 17.33, { max: 112 });
  blank(575, 743, 65);
  text(`${report.school} ${report.grade}`.trim(), 586, 63, 17.33, { max: 155 });
  text("Phone:", 459, 83, 17.33, { max: 56 });
  blank(519, 743, 85);

  // Note to parents
  text("PARENTS:", 13, 103, 17.33, { max: 87 });
  text("The purpose of this report is to inform you of a disciplinary incident involving your student", 104, 103, 16, { max: 637 });
  text("on the school bus. The conduct of the above student is below the standards required for the safety", 13, 122, 16, { max: 728 });
  text("and welfare of the students riding the bus. The major infractions have been checked below, followed", 13, 141, 16, { max: 728 });
  text("by an explanation of the disciplinary action taken to control the problem.", 13, 159, 16, { max: 728 });

  // Offense
  grid(180, 200, 220);
  text("DRIVER’S REPORT:", 13, 195, 13.33, { bold: true, max: 125 });
  [151, 268, 403, 524, 653].forEach((x, i) => {
    circle(x, 191, report.offense === i);
    text(OFFENSES[i], x + 7, 195, 13.33, { max: 102 });
  });

  // Rules
  text("To insure safety of all students and drivers these rules must be followed:", 13, 231, 13.33, { bold: true, max: 728 });
  let y = 246;
  RULES.forEach((rule, r) => {
    text(`${r + 1}.`, 13, y, 13.33, { bold: true });
    text(rule.title, 42, y, 13.33, { bold: true });
    rule.items.forEach((item, i) => {
      y += RULE_LINE;
      circle(72, y - 4, report.rules.includes(`${r}.${i}`));
      text(item, 80, y, 13.33);
    });
    grid(Math.round(y + 3.5));
    y += RULE_LINE;
  });

  // Comments
  ctx.translate(0, extraRules);
  grid(467, 484);
  text("Driver’s Comments:", 13, 480, 14.67, { bold: true, max: 200 });
  comments.forEach((str, i) => {
    const base = 500 + i * COMMENT_LINE;
    text(str, i ? 13 : 43, base, COMMENT_SIZE);
    blank(13, 738, base + 2);
    grid(base + 5);
  });

  // Everything below the comments
  ctx.translate(0, extraComments);
  grid(545, 560, 646, 666, 683, 703, 723, 742, 761, 779, 798, 817, 835, 855, 876);
  gridV(401, 545, 646);
  gridV(316, 723, 835);
  text("PROCEDURE FOLLOWED:", 13, 558, 14.67, { bold: true, max: 186 });
  blank(13, 199, 559);
  text("ACTION TAKEN:", 402, 558, 14.67, { bold: true, max: 114 });
  blank(402, 516, 559);
  [["Conference with student", 575], ["Written report on file", 592], ["Telephoned parent/guardian", 608],
   ["Conference with driver, principal, and/or", 625]].forEach(([s, at]) => {
    circle(17, at - 5); text(s, 26, at, 14.67, { max: 370 });
  });
  text("parent/guardian and student", 58, 642, 14.67, { max: 340 });
  [["Warning given to student", 575], ["Student denied bus-riding privileges until", 592],
   ["Incident referred to Board of Education", 625], ["Incident referred to Police Department", 642]].forEach(([s, at]) => {
    circle(406, at - 5); text(s, 415, at, 14.67, { max: 325 });
  });
  blank(402, 688, 610);
  text("RECURRING INCIDENTS MAY LEAD TO PERMANENT LOSS OF BUS-RIDING PRIVILEGES", 378, 679, 14.67, { bold: true, align: "center", max: 720 });

  // Signatures
  text("DRIVER:", 13, 738, 16, { bold: true, max: 70 });
  text(report.driver, 93, 738, 16, { max: 218 });
  text("ROUTE:", 13, 775, 16, { bold: true, max: 70 });
  text(report.route, 93, 775, 16, { max: 218 });
  text("Transportation Director", 317, 738, 16, { max: 165 });
  blank(486, 738, 740);
  text("Principal", 317, 775, 16, { max: 62 });
  blank(379, 738, 777);
  text("Date report sent to parents", 13, 831, 16, { max: 192 });
  blank(209, 308, 833);
  text("Parent/Guardian Signature", 317, 831, 16, { max: 192 });
  blank(513, 738, 833);

  // Outer edges
  ctx.translate(0, -extra);
  gridV(12, 7, 877 + extra);
  gridV(743, 7, 877 + extra);
}
