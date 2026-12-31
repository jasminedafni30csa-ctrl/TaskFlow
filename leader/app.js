function taskForm(task, preselectedId = null, preselectedTeam = null) {
  const people = load("students"), teams = load("teams");
  const quizzes = load("quizzes_v2", []), polls = load("polls", []);
  const defaultAssign = preselectedId ? [preselectedId] : preselectedTeam ? [...(teams.find((tm) => tm.id === preselectedTeam)?.members || [])] : "all";
  const t = task || {
    priority: "Medium", assignedTo: defaultAssign, teamId: preselectedTeam || "",
    checklist: [], files: [], points: "", attachedQuizId: "", attachedPollId: "",
    minChecklist: 0, sequential: false, dueTime: "18:00", instructions: ""
  };
  const files = [...(t.files || [])];
  const checks = (t.checklist || []).map((c) => typeof c === "string" ? { text: c, assignedTo: "all" } : { ...c });
  const options = people.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join("");
  const teamOpts = teams.map((tm) => `<option value="${tm.id}" ${t.teamId === tm.id ? "selected" : ""}>${esc(tm.name)}</option>`).join("");
  const quizOpts = quizzes.map((q) => `<option value="${q.id}" ${t.attachedQuizId === q.id ? "selected" : ""}>${esc(q.title)}</option>`).join("");
  const pollOpts = polls.map((pl) => `<option value="${pl.id}" ${t.attachedPollId === pl.id ? "selected" : ""}>${esc(pl.question)}</option>`).join("");
  const assignModeVal = t.assignedTo === "all" ? "all" : (t.teamId ? "team" : "selected");

  const d = modal(task ? `Edit task: ${t.title}` : "Create task", `<form id="taskForm">
    <div class="form-row"><label>Title<input name="title" required value="${esc(t.title)}"></label></div>
    <div class="form-grid cols-3">
      <div class="form-row"><label>Due date (optional)<input type="date" name="dueDate" value="${t.dueDate || ""}"></label></div>
      <div class="form-row"><label>Due time<input type="time" name="dueTime" value="${t.dueTime || "18:00"}"></label></div>
      <div class="form-row"><label>Priority<select name="priority">${["High", "Medium", "Low"].map((p) => `<option ${p === (t.priority || "Medium") ? "selected" : ""}>${p}</option>`).join("")}</select></label></div>
    </div>
    <div class="form-row"><label>Description<textarea name="desc" rows="2" required>${esc(t.desc)}</textarea></label></div>
    <div class="form-grid cols-3">
      <div class="form-row"><label>Points (optional)<input type="number" name="points" min="0" placeholder="e.g. 100" value="${esc(t.points ?? "")}"></label></div>
      <div class="form-row"><label>Attach Quiz<select name="attachedQuizId"><option value="">None</option>${quizOpts}</select></label></div>
      <div class="form-row"><label>Attach Poll<select name="attachedPollId"><option value="">None</option>${pollOpts}</select></label></div>
    </div>
    <div class="form-row">
      <label>Checklist / Checkboxes</label>
      <div class="tags" style="margin-bottom:6px">
        <input id="newCheckTxt" placeholder="Add checklist item..." style="flex:1">
        <button type="button" class="btn secondary-btn" id="addCheckBtn">+ Add</button>
      </div>
      <ul class="checklist-preview" id="checkPreview"></ul>
    </div>
    <div class="form-row"><label>Assign to</label>
      <div class="assign-options">
        <label><input type="radio" name="assignMode" value="all" ${assignModeVal === "all" ? "checked" : ""}> All</label>
        <label><input type="radio" name="assignMode" value="team" ${assignModeVal === "team" ? "checked" : ""}> Team</label>
        <label><input type="radio" name="assignMode" value="selected" ${assignModeVal === "selected" ? "checked" : ""}> Specific person</label>
      </div>
      <select name="teamSel" class="${assignModeVal === "team" ? "" : "hidden"}">${teamOpts || '<option value="">No teams created</option>'}</select>
      <select name="who" multiple size="3" class="${assignModeVal === "selected" ? "" : "hidden"}">${options}</select>
    </div>
    <div class="form-row"><label>Dependency</label>
      <div class="assign-options">
        <label><input type="radio" name="depMode" value="all" ${!t.sequential ? "checked" : ""}> All</label>
        <label><input type="radio" name="depMode" value="sequential" ${t.sequential ? "checked" : ""}> One at a time</label>
      </div>
    </div>
    <div class="form-row"><label>Attachments</label><div data-files></div></div></form>`,
    `<button class="btn primary-btn" form="taskForm">${task ? "Update existing task" : "Send task"}</button>`);

  const form = $("form", d), who = form.elements.who, teamSel = form.elements.teamSel;
  const drawChecks = () => {
    const ul = $("#checkPreview", d);
    ul.innerHTML = checks.map((c, i) => `<li><span>&#9744; ${esc(c.text)}</span><button type="button" class="btn secondary-btn small-btn" data-rmc="${i}">Remove</button></li>`).join("");
    $$("[data-rmc]", ul).forEach((b) => (b.onclick = () => { checks.splice(Number(b.dataset.rmc), 1); drawChecks(); }));
  };
  $("#addCheckBtn", d).onclick = () => {
    const txt = $("#newCheckTxt", d).value.trim();
    if (!txt) return;
    checks.push({ text: txt, assignedTo: "all" });
    $("#newCheckTxt", d).value = "";
    drawChecks();
  };
  drawChecks();

  $$("input[name='assignMode']", d).forEach((r) => (r.onchange = () => {
    const v = form.elements.assignMode.value;
    teamSel.classList.toggle("hidden", v !== "team");
    who.classList.toggle("hidden", v !== "selected");
  }));
  if (Array.isArray(t.assignedTo)) [...who.options].forEach((o) => (o.selected = t.assignedTo.includes(o.value)));
  dropzone($("[data-files]", d), files);
  form.onsubmit = async (e) => {
    e.preventDefault();
    const mode = form.elements.assignMode.value;
    let assignedTo = "all", teamId = "";
    if (mode === "team") {
      teamId = teamSel.value; const tm = teams.find((x) => x.id === teamId);
      if (!tm) return toast("Create or choose a team.");
      assignedTo = [...tm.members];
    } else if (mode === "selected") {
      assignedTo = [...who.selectedOptions].map((o) => o.value);
      if (!assignedTo.length) return toast("Select at least one person.");
    }
    const sendBtn = $("[form='taskForm']", d); sendBtn.disabled = true; sendBtn.textContent = "Saving…";
    await storeFiles(files, "Manager");
    const data = {
      ...t, id: t.id || "T" + Date.now(), title: form.elements.title.value.trim(), desc: form.elements.desc.value.trim(),
      dueDate: form.elements.dueDate.value, dueTime: form.elements.dueTime.value, priority: form.elements.priority.value,
      points: form.elements.points.value === "" ? "" : Number(form.elements.points.value),
      attachedQuizId: form.elements.attachedQuizId.value,
      attachedPollId: form.elements.attachedPollId.value,
      assignedTo, teamId, checklist: checks, files, sequential: form.elements.depMode.value === "sequential"
    };
    const tasks = load("tasks"), idx = tasks.findIndex((x) => x.id === data.id);
    idx < 0 ? tasks.unshift(data) : (tasks[idx] = data);
    save("tasks", tasks); d.close(); render(); toast("Task saved.");
  };
}

function profile(id) {
  const person = load("students").find((p) => p.id === id); if (!person) return;
  const tasks = load("tasks").filter((t) => isFor(t, id));
  const subs = load("submissions").filter((s) => s.studentId === id);
  const cards = tasks.map((t, i) => {
    const s = subs.find((x) => x.taskId === t.id);
    return `<div class="profile-task-card">
      <div class="profile-task-header"><strong>Task ${i + 1}: ${esc(t.title)}</strong>${badge(s && s.status !== "Returned" ? "Completed" : "Pending")}</div>
      <div class="item-meta">Due: ${niceDateTime(getPersonDue(t, id), getPersonDueTime(t, id))}</div>
    </div>`;
  }).join("") || empty("No tasks.");
  const d = modal(`${person.name} (${person.category || "follower"})`, `<div class="detail-box profile-head" style="justify-content:space-between">
    <div class="profile-head">${avatarImg(person, true, false)}<div><strong>${esc(person.name)}</strong><div class="item-meta">${esc(person.role || person.category || "")}</div><div class="item-meta">${esc([person.email, person.phone, person.bio].filter(Boolean).join(" · "))}</div></div></div>
    <button class="btn primary-btn small-btn" data-new>+ Create task</button></div>${cards}`,
    '<button class="btn danger-btn" data-del>Remove</button>');
  $("[data-new]", d).onclick = () => { d.close(); taskForm(null, id); };
  $("[data-del]", d).onclick = () => { if (!confirm(`Remove ${person.name}?`)) return; save("students", load("students").filter((p) => p.id !== id)); d.close(); render(); };
}

function review(id) {
  const s = load("submissions").find((x) => x.id === id); if (!s) return;
  const showMarks = marksEnabled();
  const d = modal("Review submission", `<div class="detail-box">
    <p><strong>Person:</strong> ${esc(s.studentName)}</p>
    <p><strong>Task:</strong> ${esc(s.taskTitle)}</p>
    <p><strong>Note:</strong> ${esc(s.note || "-")}</p>
    <ul class="file-list" data-subfiles></ul>
  </div>
  ${showMarks ? `<div class="form-row"><label>Mark (0–100)<input type="number" data-mark min="0" max="100" value="${s.mark ?? ""}"></label></div>` : ""}
  <div class="form-row"><label>Remark from leader</label>
    <select data-remtype>
      ${["Good", "Better", "Excellent", "None", "Text"].map((opt) => `<option ${(s.remarkType || "None") === opt ? "selected" : ""}>${opt}</option>`).join("")}
    </select>
    <input data-remtext placeholder="Custom remark text" class="${(s.remarkType || "None") === "Text" ? "" : "hidden"}" value="${esc(s.remarkType === "Text" ? s.remark : "")}" style="margin-top:8px">
  </div>`, '<button class="btn primary-btn" data-save>Save review</button><button class="btn secondary-btn" data-return>Return for rework</button>');
  const sel = $("[data-remtype]", d), txt = $("[data-remtext]", d);
  showFiles($("[data-subfiles]", d), s.files || []);
  $("[data-return]", d).onclick = () => {
    save("submissions", load("submissions").map((x) => x.id !== id ? x : { ...x, status: "Returned", remarkType: "Text", remark: txt.value.trim() || "Please revise and resubmit.", mark: null }));
    d.close(); render(); toast("Returned for rework.");
  };
  sel.onchange = () => txt.classList.toggle("hidden", sel.value !== "Text");
  $("[data-save]", d).onclick = () => {
    const rt = sel.value;
    const remark = rt === "Text" ? txt.value.trim() : (rt === "None" ? "" : rt);
    const mark = showMarks && $("[data-mark]", d)?.value !== "" ? Number($("[data-mark]", d).value) : null;
    save("submissions", load("submissions").map((x) => x.id !== id ? x : { ...x, status: "Verified", remarkType: rt, remark, mark }));
    d.close(); render(); toast("Review saved.");
  };
}

function createPollModal() {
  const d = modal("Create poll", `<form id="pollForm">
    <div class="form-row"><label>Question<input name="q" required></label></div><div class="form-grid"><div class="form-row"><label>Poll due date (optional)<input type="date" name="dueDate"></label></div><div class="form-row"><label>Poll due time (optional)<input type="time" name="dueTime"></label></div></div>
    <div class="form-grid">
      <div class="form-row"><label>Option 1<span class="req-star">*</span><input name="o1" required></label></div>
      <div class="form-row"><label>Option 2<span class="req-star">*</span><input name="o2" required></label></div>
      <div class="form-row"><label>Option 3 (optional)<input name="o3"></label></div>
      <div class="form-row"><label>Option 4 (optional)<input name="o4"></label></div>
    </div>
  </form>`, `<button class="btn primary-btn" form="pollForm">Publish poll</button>`);
  $("#pollForm", d).onsubmit = (e) => {
    e.preventDefault(); const fd = new FormData(e.target);
    const opts = [fd.get("o1"), fd.get("o2"), fd.get("o3"), fd.get("o4")].map((x) => String(x || "").trim()).filter(Boolean);
    if (opts.length < 2) return toast("Provide at least 2 options.");
    save("polls", [{ id: "P" + Date.now(), question: fd.get("q").trim(), dueDate: fd.get("dueDate") || "", dueTime: fd.get("dueTime") || "", options: opts, votes: {}, voteTimestamps: {} }, ...load("polls")]);
    d.close(); render(); toast("Poll published.");
  };
}

function openQuizBuilder(existing = null) {
  let quiz = existing ? JSON.parse(JSON.stringify(existing)) : { id: "QZ" + Date.now(), title: "", dueDate: "", dueTime: "18:00", questions: [] };
  const d = modal(existing ? `Edit quiz: ${quiz.title}` : "Create MCQ Quiz", `<div id="qbRoot"></div>`, `<button class="btn primary-btn" id="qbSaveAll">Save Quiz</button>`);
  const root = $("#qbRoot", d);
  const drawBuilder = () => {
    root.innerHTML = `<div class="form-grid cols-3">
      <div class="form-row"><label>Quiz Title<span class="req-star">*</span><input id="qbTitle" value="${esc(quiz.title)}"></label></div>
      <div class="form-row"><label>Due Date (optional)<input type="date" id="qbDue" value="${quiz.dueDate || ""}"></label></div>
      <div class="form-row"><label>Due Time<input type="time" id="qbTime" value="${quiz.dueTime || "18:00"}"></label></div>
    </div>
    <div class="detail-box">
      <strong>Add Question #${quiz.questions.length + 1}</strong>
      <div class="form-row" style="margin-top:8px"><label>Question<input id="qbQ"></label></div>
      <div class="form-grid">
        <div class="form-row"><label>Option A<input id="qbA"></label></div>
        <div class="form-row"><label>Option B<input id="qbB"></label></div>
        <div class="form-row"><label>Option C (optional)<input id="qbC"></label></div>
        <div class="form-row"><label>Option D (optional)<input id="qbD"></label></div>
      </div>
      <div class="assign-options" style="justify-content:space-between">
        <div class="tags">
          <label>Answer: <select id="qbAns" style="width:80px"><option>A</option><option>B</option><option>C</option><option>D</option></select></label>
          <label class="inline-check"><input type="checkbox" id="qbComp" checked> Compulsory <span class="req-star">*</span></label>
        </div>
        <button type="button" class="btn secondary-btn" id="qbNextBtn">+ Next question</button>
      </div>
    </div>
    <ul class="checklist-preview">${quiz.questions.map((q, i) => `<li><span>Q${i + 1}: ${esc(q.question)}</span><button type="button" class="btn secondary-btn small-btn" data-rmq="${i}">Remove</button></li>`).join("")}</ul>`;
    $("#qbNextBtn", root).onclick = () => {
      quiz.title = $("#qbTitle", root).value.trim(); quiz.dueDate = $("#qbDue", root).value; quiz.dueTime = $("#qbTime", root).value;
      const qTxt = $("#qbQ", root).value.trim(), a = $("#qbA", root).value.trim(), b = $("#qbB", root).value.trim();
      if (!qTxt || !a || !b) return toast("Enter question and options A & B.");
      const opts = { A: a, B: b };
      if ($("#qbC", root).value.trim()) opts.C = $("#qbC", root).value.trim();
      if ($("#qbD", root).value.trim()) opts.D = $("#qbD", root).value.trim();
      quiz.questions.push({ id: "Q" + Date.now() + quiz.questions.length, question: qTxt, options: opts, answer: $("#qbAns", root).value, compulsory: $("#qbComp", root).checked });
      drawBuilder();
    };
    $$("[data-rmq]", root).forEach((btn) => (btn.onclick = () => { quiz.questions.splice(btn.dataset.rmq, 1); drawBuilder(); }));
  };
  drawBuilder();
  $("#qbSaveAll", d).onclick = () => {
    quiz.title = $("#qbTitle", root).value.trim(); quiz.dueDate = $("#qbDue", root).value; quiz.dueTime = $("#qbTime", root).value;
    if (!quiz.title || !quiz.questions.length) return toast("Enter title and at least 1 question.");
    const all = load("quizzes_v2", []), idx = all.findIndex((x) => x.id === quiz.id);
    idx < 0 ? all.unshift(quiz) : (all[idx] = quiz);
    save("quizzes_v2", all); d.close(); render(); toast("Quiz saved.");
  };
}

function render() {
  applyModeUI("leader");
  const mgr = load("profile_leader", DEMO_MANAGER);
  $("#leaderBadge").innerHTML = `${avatarImg(mgr, false, true)}<span>${esc(mgr.name)}</span>`;
  const tasks = load("tasks"), subs = load("submissions"), people = load("students");
  const showMarks = marksEnabled();
  $$(".stat-value").forEach((el, i) => (el.textContent = [tasks.length, subs.length, subs.filter((s) => s.status === "Verified").length, people.length][i]));

  const teams = load("teams");
  $("#teamsGrid").innerHTML = teams.map((tm) => `<div class="team-card"><strong>${esc(tm.name)}</strong><div class="item-meta">${tm.members.length} members</div><button class="btn primary-btn small-btn" data-tt="${tm.id}">Assign task</button></div>`).join("") || `<div class="item-meta" style="padding:8px 14px">No teams yet.</div>`;
  $$("[data-tt]").forEach((b) => (b.onclick = () => taskForm(null, null, b.dataset.tt)));

  const q = ($("#search")?.value || "").toLowerCase(), p = $("#priority")?.value || "";
  const shown = tasks.filter((t) => t.title.toLowerCase().includes(q) && (!p || (t.priority || "Medium") === p));
  const taskHtml = (list) => list.map((t) => `<div class="submission-card" data-task="${t.id}">
    <div style="flex:1;min-width:200px"><strong>${esc(t.title)}</strong><div class="item-meta">Due ${esc(niceDateTime(t.dueDate, t.dueTime))}</div><div style="margin-top:6px">${progressBar(completionPercent(t, subs, people))}</div></div>
    <div class="tags">${prio(t)}${badge(t.sequential ? "sequential" : "all", t.sequential ? "One at a time" : "All")}<button type="button" class="btn secondary-btn small-btn" data-edit="${t.id}">Edit</button></div>
  </div>`).join("") || empty("No tasks.");
  $("#recent").innerHTML = taskHtml(shown); $("#board").innerHTML = taskHtml(tasks);
  $$("[data-edit]").forEach((b) => (b.onclick = (e) => { e.stopPropagation(); const t = load("tasks").find((x) => x.id === b.dataset.edit); if (t) taskForm(t); }));

  const history = [...subs].sort((a, b) => (b.completedAtTs || 0) - (a.completedAtTs || 0));
  $("#subs").innerHTML = history.map((s) => `<div class="history-card" data-rev="${s.id}">
    <div><div class="history-col-label">Person</div><strong>${esc(s.studentName)}</strong></div>
    <div><div class="history-col-label">Task</div><strong>${esc(s.taskTitle)}</strong><div class="item-meta">${esc(s.submittedAt || "")} ${esc(s.completedAtTime || "")}</div></div>
    <div><div class="history-col-label">Status</div>${badge(s.status === "Verified" ? "Completed" : s.status === "Returned" ? "Missed" : "Pending", s.status === "Pending" ? "To review" : s.status)}</div>
    <div><div class="history-col-label">${showMarks ? "Mark" : "Review"}</div><strong>${showMarks ? (s.mark ?? "-") : "Open"}</strong></div>
    <div><div class="history-col-label">Remark</div><span class="item-meta">${esc(s.remark || "None")}</span></div>
  </div>`).join("") || empty("No task history.");
  $$("[data-rev]").forEach((el) => (el.onclick = () => review(el.dataset.rev)));

  $("#people").innerHTML = people.map((x) => `<div class="student-card" data-person="${x.id}">${avatarImg(x, false, false)}<div><strong>${esc(x.name)}</strong><div class="student-id">${esc(x.category || "follower")}</div></div></div>`).join("");
  $$("[data-person]").forEach((el) => (el.onclick = () => profile(el.dataset.person)));

  $("#workloadGrid").innerHTML = people.map((p) => {
    const assigned = tasks.filter((t) => isFor(t, p.id));
    const pending = assigned.filter((t) => !subs.some((s) => s.taskId === t.id && s.studentId === p.id && s.status !== "Returned"));
    return `<div class="workload-card" data-worker="${p.id}"><div class="profile-head">${avatarImg(p, false, false)}<strong>${esc(p.name)}</strong></div><div class="item-meta">Pending: ${pending.length} · Completed: ${assigned.length - pending.length}</div></div>`;
  }).join("");
  $$("[data-worker]").forEach((el) => (el.onclick = () => profile(el.dataset.worker)));

  const rems = tasks.filter((t) => t.dueDate === tomorrow());
  $("#remCount").textContent = rems.length; $("#remCount").classList.toggle("hidden", !rems.length);
  $("#remindersList").innerHTML = rems.map((t) => {
    const whoNames = t.assignedTo === "all" ? "All" : (Array.isArray(t.assignedTo) ? people.filter((p) => t.assignedTo.includes(p.id)).map((p) => p.name).join(", ") : "None");
    return `<div class="submission-card"><div><strong>${esc(t.title)}</strong><div class="item-meta">For: ${esc(whoNames)} · Due: ${niceDateTime(t.dueDate, t.dueTime)}</div></div>
      <button class="btn primary-btn small-btn" data-editdue="${t.id}">Edit due date</button></div>`;
  }).join("") || empty("No reminders.");
  $$("[data-editdue]").forEach((b) => (b.onclick = () => {
    const t = load("tasks").find((x) => x.id === b.dataset.editdue); if (!t) return;
    const nd = prompt("New due date (YYYY-MM-DD)", t.dueDate || today()); if (nd === null) return;
    save("tasks", load("tasks").map((x) => x.id !== t.id ? x : { ...x, dueDate: nd })); render(); toast("Due date updated.");
  }));

  $("#pollsList").innerHTML = load("polls").map((pl) => {
    const entries = Object.entries(pl.votes || {});
    const total = entries.length;
    return `<div class="detail-box"><strong>${esc(pl.question)}</strong> <span class="item-meta">· Total votes: ${total}${pl.dueDate ? " · Due: " + niceDateTime(pl.dueDate, pl.dueTime) : ""}</span>
      <div style="margin-top:8px">${pl.options.map((o, i) => {
        const cnt = entries.filter(([, v]) => v === i).length;
        const pct = total ? Math.round((cnt / total) * 100) : 0;
        return `<div class="poll-option-box"><div class="poll-option-top"><span>${esc(o)}</span><span>${cnt} votes (${pct}%)</span></div><div class="poll-bar-bg"><div class="poll-bar-fill" style="width:${pct}%"></div></div></div>`;
      }).join("")}</div></div>`;
  }).join("") || empty("No polls yet.");

  const attempts = load("quiz_attempts", {});
  $("#quizList").innerHTML = load("quizzes_v2", []).map((qz) => `<div class="detail-box">
    <div class="profile-task-header"><strong>${esc(qz.title)}</strong><button class="btn secondary-btn small-btn" data-editqz="${qz.id}">Edit / Due Date</button></div>
    <div class="item-meta">${qz.questions.length} Qs · Due: ${niceDateTime(qz.dueDate, qz.dueTime)}</div>
    <div style="margin-top:8px">${qz.questions.map((q, i) => `<div class="item-meta">Q${i + 1}: ${esc(q.question)} (Ans: <strong>${esc(q.answer)}</strong>)</div>`).join("")}</div>
  </div>`).join("") || empty("No quizzes yet.");
  $$("[data-editqz]").forEach((b) => (b.onclick = () => { const qz = load("quizzes_v2", []).find((x) => x.id === b.dataset.editqz); if (qz) openQuizBuilder(qz); }));

  const qzList = load("quizzes_v2", []);
  $("#gradesList").innerHTML = qzList.map((qz) => `<div class="submission-card" data-gradeqz="${qz.id}"><strong>${esc(qz.title)}</strong><span class="item-meta">${Object.keys(attempts[qz.id] || {}).length} attempt(s) · Click to view grades</span></div>`).join("") || empty("No quiz grades recorded yet.");
  $$("[data-gradeqz]").forEach((el) => (el.onclick = () => {
    const qz = qzList.find((x) => x.id === el.dataset.gradeqz); if (!qz) return;
    const rows = Object.entries(attempts[qz.id] || {}).map(([sid, res]) => {
      const pname = people.find((p) => p.id === sid)?.name || sid;
      return `<div class="submission-card"><strong>${esc(pname)}</strong>${badge("completed", `${res.score}/${res.total} (${res.pct}%)`)}</div>`;
    }).join("") || empty("No attempts yet.");
    modal(`Grades: ${qz.title}`, rows);
  }));

  renderSharedSections(actorObj);
}

$("#create").onclick = () => taskForm();
$("#createTeamBtn").onclick = () => {
  const d = modal("Create team", `<form id="teamForm">
    <div class="form-row"><label>Team name<input name="name" required></label></div>
    <div class="assign-options">${load("students").map((p) => `<label><input type="checkbox" name="m" value="${p.id}"> ${esc(p.name)}</label>`).join("")}</div>
  </form>`, `<button class="btn primary-btn" form="teamForm">Create</button>`);
  $("#teamForm", d).onsubmit = (e) => {
    e.preventDefault(); const fd = new FormData(e.target), members = fd.getAll("m");
    if (!members.length) return toast("Choose at least one member.");
    save("teams", [...load("teams"), { id: "TM" + Date.now(), name: fd.get("name").trim(), members }]);
    d.close(); render(); toast("Team created.");
  };
};
$("#addPerson").onclick = () => {
  const d = modal("Add person", `<form id="personForm">
    <div class="form-row"><label>Name<input name="name" required></label></div>
    <div class="form-row"><label>Category<select name="cat">${["staff", "student", "coordinator", "follower"].map((c) => `<option>${c}</option>`).join("")}</select></label></div>
  </form>`, `<button class="btn primary-btn" form="personForm">Add</button>`);
  $("#personForm", d).onsubmit = (e) => {
    e.preventDefault(); const fd = new FormData(e.target), cat = fd.get("cat");
    save("students", [...load("students"), { id: "S" + Date.now(), name: fd.get("name").trim(), category: cat, role: cat, pic: CATEGORY_AVATARS[cat] }]);
    d.close(); render(); toast("Person added.");
  };
};
$("#addMeetingBtn").onclick = () => {
  const d = modal("Create meeting", `<form id="meetForm">
    <div class="form-row"><label>Title<input name="title" required></label></div><div class="form-row"><label>One-line summary (shown on calendar &amp; list)<input name="oneLine" required></label></div>
    <div class="form-grid"><div class="form-row"><label>Date (optional)<input type="date" name="date" value="${selectedCalDate || today()}"></label></div><div class="form-row"><label>Time<input type="time" name="time" value="10:00"></label></div></div>
    <div class="form-row"><label>Notes<textarea name="notes" rows="2"></textarea></label></div>
  </form>`, `<button class="btn primary-btn" form="meetForm">Create</button>`);
  $("#meetForm", d).onsubmit = (e) => { e.preventDefault(); const fd = new FormData(e.target); save("meetings", [{ id: "M" + Date.now(), title: fd.get("title").trim(), oneLine: fd.get("oneLine").trim(), date: fd.get("date"), time: fd.get("time"), notes: fd.get("notes").trim() }, ...load("meetings")]); d.close(); render(); toast("Meeting created."); };
};
$("#leaderBadge").onclick = () => openOwnProfileModal("profile_leader", DEMO_MANAGER.name, true, render);
$("#exportDataBtn").onclick = () => { downloadJSON("task_flow_data.json", snapshot()); toast("Exported all data as JSON."); };
$("#createPollBtn").onclick = createPollModal;
$("#createQuizBtn").onclick = () => openQuizBuilder();
$("#search").oninput = $("#priority").onchange = render;

const actorObj = () => { const m = load("profile_leader", { name: "Manager" }); return { id: "LEADER", name: m.name || "Manager", role: "leader" }; };
bindSharedButtons(actorObj, render);
if (!getSettings().mode) openSetupOverlay("leader", render);
setupPages(render);
