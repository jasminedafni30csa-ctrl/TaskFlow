// Demo data. Dates are relative to today so the demo never looks stale.
// Bump SEED_VERSION to wipe the browser's saved data and load this again.
const SEED_VERSION = "2";
const DEMO_MANAGER = { name: "Priya Raman", username: "priya", email: "priya@example.com", phone: "90000 00001", dob: "1990-04-12", gender: "Female", category: "manager", role: "Manager", bio: "Project lead for Annual Tech Fest", pic: "assets/manager.svg" };

(() => {
  if (localStorage.getItem("app_seed_version") === SEED_VERSION) return;
  Object.keys(localStorage).filter((k) => k.startsWith("app_") && k !== "app_settings").forEach((k) => localStorage.removeItem(k));
  const put = (k, v) => localStorage.setItem("app_" + k, JSON.stringify(v));
  const date = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d; };
  const iso = (n) => date(n).toLocaleDateString("en-CA");
  const nice = (n) => date(n).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  const stamp = (n, t) => `${nice(n)}, ${t}`;

  const person = (id, name, category, pic) => ({ id, name, username: name.toLowerCase(), email: `${name.toLowerCase()}@example.com`, phone: `90000 000${id.slice(1).padStart(2, "0")}`, dob: "", gender: "", category, role: category[0].toUpperCase() + category.slice(1), bio: "", pic: pic || `assets/${category}.svg` });
  const people = [
    person("S1", "Arun", "student"), person("S2", "Divya", "staff"), person("S3", "Karthik", "coordinator", "assets/karthik.png"), person("S4", "Meera", "follower", "assets/meena.png"),
    person("S5", "Sanjay", "student"), person("S6", "Lakshmi", "staff"), person("S7", "Farhan", "coordinator"), person("S8", "Nisha", "follower")
  ];
  const nameOf = (id) => people.find((p) => p.id === id).name;

  const file = (id, name, type, text) => ({ id, name, type, size: (new Blob([text]).size / 1024).toFixed(1) + " KB", dataUrl: `data:${type};charset=utf-8,${encodeURIComponent(text)}`, demo: true });
  const files = [
    file("F1", "event-plan.md", "text/markdown", "# Tech Fest plan\n- Venue: Main auditorium\n- Tracks: coding, design, quiz\n- Volunteers: 12"),
    file("F2", "budget.json", "application/json", JSON.stringify({ venue: 15000, printing: 4000, prizes: 10000, food: 8000 }, null, 2)),
    file("F3", "poster-draft.svg", "image/svg+xml", '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="240"><rect width="400" height="240" fill="#4f46e5"/><text x="200" y="125" font-size="36" fill="#fff" text-anchor="middle">TECH FEST</text></svg>'),
    file("F4", "guest-list.txt", "text/plain", "1. Dr. Kumar (Chief guest)\n2. Ms. Anita (Judge)\n3. Mr. Joseph (Sponsor)"),
    file("F5", "safety-checklist.txt", "text/plain", "Fire exits clear\nFirst aid kit at desk\nCables taped down"),
    file("F6", "feedback-questions.md", "text/markdown", "1. What did you enjoy?\n2. What should change?\n3. Rate the event out of 5.")
  ];
  put("drive_files", files.map(({ dataUrl, ...f }, i) => ({ ...f, dataUrl, uploadedBy: i % 2 ? "Divya" : DEMO_MANAGER.name, savedAt: stamp(-i - 1, "10:30") })));

  const teams = [
    { id: "TM1", name: "Design Team", members: ["S1", "S4", "S8"] },
    { id: "TM2", name: "Operations Team", members: ["S2", "S3", "S6"] },
    { id: "TM3", name: "Tech Team", members: ["S1", "S5", "S7"] }
  ];

  const task = (id, title, desc, priority, due, assignedTo, steps, extra = {}) => ({ id: "T" + id, title, desc, priority, dueDate: iso(due), dueTime: "18:00", points: 100, assignedTo, teamId: "", checklist: steps.map((text) => ({ text, assignedTo: "all" })), files: [], attachedQuizId: "", attachedPollId: "", sequential: false, ...extra });
  const tasks = [
    task(1, "Design the fest poster", "Create an A3 poster with date, venue and registration link.", "High", 1, ["S1", "S4", "S8"], ["Pick colour theme", "Draft layout", "Get approval"], { teamId: "TM1", files: [files[2]] }),
    task(2, "Book the auditorium", "Confirm the hall, projector and sound system.", "High", -2, ["S2", "S3", "S6"], ["Submit request letter", "Confirm slot"], { teamId: "TM2" }),
    task(3, "Build registration page", "Simple sign-up page with name, department and event choice.", "High", 4, ["S1", "S5", "S7"], ["Form fields", "Validation", "Test on mobile"], { teamId: "TM3" }),
    task(4, "Prepare budget sheet", "List expected costs and sponsor amounts.", "Medium", 2, ["S2", "S6"], ["Collect quotes", "Total the costs"], { files: [files[1]] }),
    task(5, "Invite the guests", "Send invitations and record replies.", "Medium", -4, ["S3", "S7"], ["Draft invite", "Send", "Follow up"], { files: [files[3]], sequential: true }),
    task(6, "Complete safety briefing", "Read the safety checklist and take the quiz.", "High", 3, "all", ["Read checklist", "Take quiz"], { attachedQuizId: "QZ2", files: [files[4]] }),
    task(7, "Vote for the fest theme", "Cast your vote and add a one-line reason.", "Low", 1, "all", [], { attachedPollId: "P1" }),
    task(8, "Volunteer duty roster", "Fill the shift plan for both days.", "Medium", 6, ["S3", "S4", "S8"], ["Day 1 shifts", "Day 2 shifts"]),
    task(9, "Social media countdown", "Schedule five countdown posts.", "Low", -1, ["S1", "S4"], ["Write captions", "Schedule posts"]),
    task(10, "Post-event feedback form", "Prepare the questions to send after the fest.", "Low", 10, ["S5", "S6", "S8"], [], { files: [files[5]] })
  ];
  put("students", people); put("teams", teams); put("tasks", tasks); put("profile_leader", DEMO_MANAGER);

  const sub = (n, tid, sid, status, day, note, mark = null, remarkType = "None", remark = "") => {
    const t = tasks.find((x) => x.id === "T" + tid);
    return { id: "SUB" + n, taskId: t.id, taskTitle: t.title, studentId: sid, studentName: nameOf(sid), note, files: [], submittedAt: nice(day), completedAtTime: "16:15", completedAtISO: iso(day), completedAtTs: date(day).getTime(), status, mark, remarkType, remark: remark || (remarkType === "None" ? "" : remarkType) };
  };
  put("submissions", [
    sub(1, 2, "S2", "Verified", -3, "Hall confirmed for both days.", 92, "Excellent"),
    sub(2, 2, "S3", "Verified", -3, "Projector and speakers reserved.", 85, "Good"),
    sub(3, 5, "S3", "Verified", -5, "All invitations sent.", 88, "Better"),
    sub(4, 5, "S7", "Returned", -4, "Two replies still missing.", null, "Text", "Please follow up with the sponsor."),
    sub(5, 7, "S1", "Pending", 0, "I prefer the space theme."),
    sub(6, 9, "S4", "Pending", -1, "Posts are scheduled."),
    sub(7, 4, "S2", "Pending", 0, "Quotes attached in the repository."),
    sub(8, 6, "S5", "Verified", -1, "Read and completed the quiz.", 100, "Excellent"),
    { ...sub(9, 1, "S8", "Returned", -1, "Colour theme chosen.", null, "Text", "Finish the layout."), checked: ["Pick colour theme"] }
  ]);

  const q = (id, question, a, b, c, d, answer) => ({ id, question, options: { A: a, B: b, C: c, D: d }, answer, compulsory: true });
  const quiz = (id, title, due, questions) => ({ id, title, dueDate: iso(due), dueTime: "18:00", questions });
  const quizzes = [
    quiz("QZ1", "Web Basics", 5, [q("Q11", "What does HTML describe?", "Page structure", "Database tables", "Network cables", "Battery use", "A"), q("Q12", "Which language styles a page?", "SQL", "CSS", "Python", "Bash", "B"), q("Q13", "Which status code means Not Found?", "200", "301", "404", "500", "C")]),
    quiz("QZ2", "Event Safety", 3, [q("Q21", "Where must the first aid kit be?", "Locked away", "At the help desk", "In a car", "At home", "B"), q("Q22", "Fire exits should be", "Kept clear", "Used for storage", "Locked", "Hidden", "A")]),
    quiz("QZ3", "Teamwork", 7, [q("Q31", "What should you do if you will miss a deadline?", "Stay silent", "Tell your lead early", "Delete the task", "Wait", "B"), q("Q32", "A good status update is", "Vague", "Clear and short", "Skipped", "Secret", "B")]),
    quiz("QZ4", "General Knowledge", 9, [q("Q41", "What is the capital of Tamil Nadu?", "Madurai", "Coimbatore", "Chennai", "Salem", "C"), q("Q42", "How many bits are in a byte?", "4", "8", "16", "32", "B")])
  ];
  put("quizzes_v2", quizzes);
  const attempts = {};
  [["QZ1", ["S2", "S3", "S5"]], ["QZ2", ["S4", "S5", "S6"]], ["QZ3", ["S1", "S7"]]].forEach(([qid, ids]) => {
    const qz = quizzes.find((x) => x.id === qid);
    attempts[qid] = Object.fromEntries(ids.map((sid, i) => {
      const answers = Object.fromEntries(qz.questions.map((item, j) => [item.id, j === 0 && i % 2 ? "D" : item.answer]));
      const score = qz.questions.filter((item) => answers[item.id] === item.answer).length, total = qz.questions.length;
      return [sid, { score, total, pct: Math.round((score / total) * 100), answers, at: stamp(-1, "17:00") }];
    }));
  });
  put("quiz_attempts", attempts);

  const poll = (id, question, options, due, votes) => ({ id, question, options, dueDate: iso(due), dueTime: "18:00", votes: Object.fromEntries(votes.map((v, i) => [people[i + 1].id, v])), voteTimestamps: {} });
  put("polls", [
    poll("P1", "Which theme for the Tech Fest?", ["Space", "Green Earth", "Retro Arcade", "AI Future"], 2, [0, 3, 0, 2, 0, 3]),
    poll("P2", "Best time for the weekly meeting?", ["10:00 AM", "1:00 PM", "4:00 PM"], 4, [2, 0, 2, 2, 1]),
    poll("P3", "Volunteer T-shirt colour?", ["Black", "Navy", "White"], 6, [1, 1, 0, 2]),
    poll("P4", "Lunch for event day?", ["Veg meals", "Biryani", "Sandwiches"], 8, [1, 1, 0, 1, 2, 1]),
    poll("P5", "Which day for the rehearsal?", ["Friday", "Saturday"], -1, [1, 1, 0, 1, 1])
  ]);

  const meeting = (id, title, oneLine, day, time, notes) => ({ id, title, oneLine, date: iso(day), time, notes });
  put("meetings", [
    meeting("M1", "Kick-off meeting", "Goals and roles", -7, "10:00", "Assign team leads."),
    meeting("M2", "Sponsor call", "Funding update", -3, "15:00", "Share the budget."),
    meeting("M3", "Daily stand-up", "Blockers and progress", 0, "09:30", "15 minutes only."),
    meeting("M4", "Design review", "Poster and banners", 1, "11:00", "Bring two drafts."),
    meeting("M5", "Tech check", "Registration page demo", 3, "14:00", "Test on mobile."),
    meeting("M6", "Volunteer briefing", "Duties and safety", 6, "16:00", "Attendance is compulsory."),
    meeting("M7", "Rehearsal", "Full run-through", 9, "10:00", "Main auditorium.")
  ]);

  const ann = (id, title, text, day) => ({ id, title, text, by: DEMO_MANAGER.name, at: stamp(day, "09:00"), updatedAt: stamp(day, "09:00"), updatedTs: date(day).getTime() });
  put("announcements", [
    ann("A1", "Registrations open soon", "The sign-up page goes live this week.", 0),
    ann("A2", "Auditorium confirmed", "We have the main hall for both days.", -1),
    ann("A3", "Submit expense bills", "Hand bills to Lakshmi before Friday.", -2),
    ann("A4", "Safety briefing", "Everyone must finish the Event Safety quiz.", -3),
    ann("A5", "New volunteers", "Welcome Nisha and Farhan to the team.", -5),
    ann("A6", "Weekly review", "Reviews happen every Monday.", -6)
  ]);

  const chat = (rows) => rows.map(([sender, text], i) => ({ sender, text, at: `${String(9 + Math.floor(i / 4)).padStart(2, "0")}:${String((i % 4) * 12 + 5).padStart(2, "0")}` }));
  put("group_chat", chat([[DEMO_MANAGER.name, "Good morning! Please update your tasks today."], ["Arun", "Poster draft is in progress."], ["Divya", "Hall is booked for both days."], ["Karthik", "Guest invites are sent."], ["Meera", "Countdown posts are scheduled."], ["Sanjay", "Registration form is half done."], ["Lakshmi", "I need two more quotes for the budget."], [DEMO_MANAGER.name, "Great work. Stand-up is at 9:30."], ["Farhan", "Following up with the sponsor now."], ["Nisha", "I can take the Day 2 shift."]]));
  put("team_chat_TM1", chat([["Arun", "Shall we use the space theme?"], ["Meera", "Yes, dark blue looks good."], ["Nisha", "I will find the icons."], ["Arun", "Draft by evening."], ["Meera", "Add the QR code too."]]));
  put("team_chat_TM2", chat([["Divya", "Projector is confirmed."], ["Karthik", "I will check the microphones."], ["Lakshmi", "Please keep the receipts."], ["Divya", "Sure."], ["Karthik", "Chairs arrive the day before."]]));
  put("team_chat_TM3", chat([["Sanjay", "Form validation is pending."], ["Farhan", "I can test it on my phone."], ["Arun", "Share the link when ready."], ["Sanjay", "Tonight."], ["Farhan", "Great."]]));

  localStorage.setItem("app_seed_version", SEED_VERSION);
})();
