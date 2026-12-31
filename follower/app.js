let me = load("tmp_me", null) || load("students")[0]?.id, filter = "all";

const pollClosed = (pl) => !!pl.dueDate && new Date(`${pl.dueDate}T${pl.dueTime || "23:59"}`).getTime() < Date.now();

function taskState(t, sub) {
  if (sub?.status === "Verified" || (sub && sub.status !== "Returned")) return "completed";
  const due = getPersonDue(t, me), tm = getPersonDueTime(t, me);
  if (due && new Date(`${due}T${tm || "23:59"}`).getTime() < Date.now()) return "missed";
  return "pending";
}

function openTask(id) {
  const t = load("tasks").find((x) => x.id === id); if (!t) return;
  const person = load("students").find((p) => p.id === me);
  const old = load("submissions").find((s) => s.taskId === id && s.studentId === me);
  const files = [...(old?.files || [])];
  const d = modal(t.title, `<div class="detail-box"><p>${esc(t.desc)}</p><p><strong>Due:</strong> ${niceDateTime(getPersonDue(t, me), getPersonDueTime(t, me))}</p>${old?.remark ? `<p><strong>Leader remark:</strong> ${esc(old.remark)}</p>` : ""}</div>
    <div class="tags">${load("quizzes_v2").some((q) => q.id === t.attachedQuizId) ? '<button type="button" class="btn secondary-btn small-btn" data-quiz>Open attached quiz</button>' : ""}</div>
    ${load("polls").filter((p) => p.id === t.attachedPollId).map((p) => `<div class="item-meta">Attached poll: ${esc(p.question)} (vote on the Poll page)</div>`).join("")}
    <ul class="file-list" data-taskfiles></ul>
    <form id="submitForm">
      <div class="assign-options">${(t.checklist || []).map((c) => c.text || c).map((c) => `<label><input type="checkbox" name="step" value="${esc(c)}" ${old && (old.checked ? old.checked.includes(c) : old.status !== "Returned") ? "checked" : ""}> ${esc(c)}</label>`).join("")}</div>
      <div class="form-row"><label>Note<textarea name="note" rows="2">${esc(old?.note || "")}</textarea></label></div>
      <div class="form-row"><label>Files (any format)</label><div data-drop></div></div>
    </form>`, `<button class="btn primary-btn" form="submitForm">${old ? "Update my work" : "Submit work"}</button>`);
  dropzone($("[data-drop]", d), files);
  showFiles($("[data-taskfiles]", d), t.files || []);
  $("[data-quiz]", d)?.addEventListener("click", () => {
    const qz = load("quizzes_v2").find((q) => q.id === t.attachedQuizId);
    if (load("quiz_attempts", {})[qz.id]?.[me]) return toast("You already took this quiz.");
    d.close(); openQuizRunner(qz);
  });
  $("#submitForm", d).onsubmit = async (e) => {
    e.preventDefault();
    const sendBtn = $("[form='submitForm']", d); sendBtn.disabled = true; sendBtn.textContent = "Saving…";
    await storeFiles(files, person?.name || "Follower");
    const sub = { id: old?.id || "SUB" + Date.now(), taskId: id, taskTitle: t.title, studentId: me, studentName: person.name,
      note: e.target.elements.note.value.trim(), files, submittedAt: nice(today()), completedAtTime: nowTime(), completedAtISO: today(), completedAtTs: Date.now(), status: "Pending" };
    if (t.checklist?.length) sub.checked = new FormData(e.target).getAll("step");
    save("submissions", [sub, ...load("submissions").filter((s) => s.id !== sub.id)]);
    d.close(); render(); toast(old ? "Work updated." : "Work submitted.");
  };
}

function openQuizRunner(qz) {
  let idx = 0; const answers = {};
  const d = modal(qz.title, `<div id="qrRoot"></div>`, `<button class="btn primary-btn" id="qrSubmit">Submit Quiz</button>`);
  const root = $("#qrRoot", d);
  const drawQ = () => {
    const q = qz.questions[idx], picked = answers[q.id];
    root.innerHTML = `<div class="quiz-layout">
      <div>
        <div class="detail-box">
          <strong>Question ${idx + 1} of ${qz.questions.length} ${q.compulsory ? '<span class="req-star">*</span>' : ''}</strong>
          <p style="margin:10px 0">${esc(q.question)}</p>
          ${Object.keys(q.options).map((k) => `<label class="poll-option-box ${picked === k ? "voted" : ""}" style="flex-direction:row;gap:10px"><input type="radio" name="qrOpt" value="${k}" ${picked === k ? "checked" : ""}><span><strong>${k}:</strong> ${esc(q.options[k])}</span></label>`).join("")}
        </div>
        <div class="tags" style="justify-content:space-between">
          <button type="button" class="btn secondary-btn" id="qrPrev" ${idx === 0 ? "disabled" : ""}>Previous</button>
          <button type="button" class="btn secondary-btn" id="qrSkip">Skip / Next</button>
          <button type="button" class="btn primary-btn" id="qrNext" ${idx === qz.questions.length - 1 ? "disabled" : ""}>Next</button>
        </div>
      </div>
      <div class="q-nav"><strong>Questions</strong><div class="q-nav-grid">${qz.questions.map((item, i) => `<button type="button" class="q-num ${answers[item.id] ? "answered" : "unattended"} ${i === idx ? "current" : ""}" data-jump="${i}">${i + 1}</button>`).join("")}</div></div>
    </div>`;
    $$("input[name='qrOpt']", root).forEach((r) => (r.onchange = () => { answers[q.id] = r.value; drawQ(); }));
    $("#qrPrev", root).onclick = () => { if (idx > 0) { idx--; drawQ(); } };
    $("#qrNext", root).onclick = () => { if (idx < qz.questions.length - 1) { idx++; drawQ(); } };
    $("#qrSkip", root).onclick = () => { if (idx < qz.questions.length - 1) { idx++; drawQ(); } };
    $$("[data-jump]", root).forEach((b) => (b.onclick = () => { idx = Number(b.dataset.jump); drawQ(); }));
  };
  drawQ();
  $("#qrSubmit", d).onclick = () => {
    const missing = qz.questions.findIndex((q) => q.compulsory && !answers[q.id]);
    if (missing >= 0) { idx = missing; drawQ(); return toast(`Answer compulsory Q${missing + 1}.`); }
    let score = 0; qz.questions.forEach((q) => { if (answers[q.id] === q.answer) score++; });
    const total = qz.questions.length, pct = Math.round((score / total) * 100);
    const all = load("quiz_attempts", {});
    all[qz.id] = { ...(all[qz.id] || {}), [me]: { score, total, pct, answers, at: niceDateTime(today(), nowTime()) } };
    save("quiz_attempts", all); d.close(); render(); toast(`Submitted! Grade: ${score}/${total} (${pct}%)`);
  };
}

function render() {
  applyModeUI("follower");
  const people = load("students"), allSubs = load("submissions");
  if (!people.some((p) => p.id === me)) me = people[0]?.id;
  const subs = allSubs.filter((s) => s.studentId === me);
  const cur = people.find((p) => p.id === me);
  const curName = cur?.name || "Follower";
  $("#who").innerHTML = people.map((p) => `<option value="${p.id}" ${p.id === me ? "selected" : ""}>${esc(p.name)}</option>`).join("");
  $("#myAvatar").src = avatarSrc(cur, false);

  const seen = load("seen_" + me, { polls: 0, quizzes: 0, anns: 0, meetings: 0 });
  const polls = load("polls"), quizzes = load("quizzes_v2", []), anns = load("announcements", []), meetings = load("meetings", []);
  const updates = [];
  if (polls.length > seen.polls) updates.push(`${polls.length - seen.polls} new poll(s)`);
  if (quizzes.length > seen.quizzes) updates.push(`${quizzes.length - seen.quizzes} new quiz(zes)`);
  if (anns.length > seen.anns) updates.push(`${anns.length - seen.anns} announcement(s)`);
  if (meetings.length > seen.meetings) updates.push(`${meetings.length - seen.meetings} meeting(s)`);
  const nb = $("#notifyBanner");
  if (updates.length) {
    nb.classList.remove("hidden");
    nb.innerHTML = `<span><strong>Updates:</strong> ${updates.join(" · ")}</span><button class="btn primary-btn small-btn" id="markSeenBtn">Dismiss</button>`;
    $("#markSeenBtn", nb).onclick = () => { save("seen_" + me, { polls: polls.length, quizzes: quizzes.length, anns: anns.length, meetings: meetings.length }); render(); };
  } else nb.classList.add("hidden");

  const mineAll = load("tasks").filter((t) => me && isFor(t, me)).map((t) => ({ t, st: taskState(t, subs.find((s) => s.taskId === t.id)) }));
  [mineAll.length, mineAll.filter((x) => x.st === "completed").length, mineAll.filter((x) => x.st === "pending").length, mineAll.filter((x) => x.st === "missed").length].forEach((n, i) => ($$(".stat-value")[i].textContent = n));

  const html = (list) => list.map(({ t, st }) => {
    const label = st === "completed" ? "Completed" : (st === "missed" ? "Missed" : "Pending");
    return `<div class="submission-card" data-task="${t.id}">
      <div style="flex:1;min-width:200px"><strong>${esc(t.title)}</strong><div class="item-meta">Due ${esc(niceDateTime(getPersonDue(t, me), getPersonDueTime(t, me)))}</div><div style="margin-top:6px">${progressBar(completionPercent(t, allSubs, people))}</div></div>
      <div class="tags">${prio(t)}${badge(st, label)}<button type="button" class="btn primary-btn small-btn">Update my work</button></div>
    </div>`;
  }).join("") || empty("No matching tasks.");
  $("#recent").innerHTML = html(mineAll);
  const q = ($("#search")?.value || "").toLowerCase();
  $("#mine").innerHTML = html(mineAll.filter((x) => (filter === "all" || x.st === filter) && x.t.title.toLowerCase().includes(q)));
  $$("[data-task]").forEach((el) => (el.onclick = () => openTask(el.dataset.task)));

  $("#pollsList").innerHTML = polls.map((pl) => {
    const entries = Object.entries(pl.votes || {}); const total = entries.length;
    return `<div class="detail-box"><strong>${esc(pl.question)}</strong> <span class="item-meta">· Total votes: ${total}${pl.dueDate ? (pollClosed(pl) ? " · Closed" : " · Closes " + niceDateTime(pl.dueDate, pl.dueTime)) : ""}</span>
      <div style="margin-top:8px">${pl.options.map((o, i) => {
        const cnt = entries.filter(([, v]) => v === i).length; const pct = total ? Math.round((cnt / total) * 100) : 0;
        return `<div class="poll-option-box ${pl.votes?.[me] === i ? "voted" : ""}" data-pid="${pl.id}" data-oi="${i}"><div class="poll-option-top"><span>${esc(o)}</span><span>${cnt} (${pct}%)</span></div><div class="poll-bar-bg"><div class="poll-bar-fill" style="width:${pct}%"></div></div></div>`;
      }).join("")}</div></div>`;
  }).join("") || empty("No polls.");
  $$("[data-pid]").forEach((el) => (el.onclick = () => {
    if (pollClosed(load("polls").find((p) => p.id === el.dataset.pid))) return toast("This poll is closed.");
    const ts = niceDateTime(today(), nowTime());
    save("polls", load("polls").map((pl) => pl.id !== el.dataset.pid ? pl : {
      ...pl, votes: { ...(pl.votes || {}), [me]: Number(el.dataset.oi) }, voteTimestamps: { ...(pl.voteTimestamps || {}), [me]: ts }
    }));
    render(); toast("Vote recorded.");
  }));

  const attempts = load("quiz_attempts", {});
  $("#quizList").innerHTML = quizzes.map((qz) => {
    const myAtt = attempts[qz.id]?.[me];
    const reviewHtml = myAtt ? `<div style="margin-top:8px">${badge("completed", `Grade: ${myAtt.score}/${myAtt.total} (${myAtt.pct}%)`)}
      <div class="item-meta" style="margin-top:4px">Submitted on ${esc(myAtt.at || "")}</div></div>` : `<button class="btn primary-btn small-btn" data-takeqz="${qz.id}">Start Quiz</button>`;
    return `<div class="detail-box"><div class="profile-task-header"><strong>${esc(qz.title)}</strong></div><div class="item-meta">Due: ${niceDateTime(qz.dueDate, qz.dueTime)}</div>${reviewHtml}</div>`;
  }).join("") || empty("No quizzes.");
  $$("[data-takeqz]").forEach((b) => (b.onclick = () => { const qz = quizzes.find((x) => x.id === b.dataset.takeqz); if (qz) openQuizRunner(qz); }));

  const myTeams = load("teams", []).filter((tm) => tm.members.includes(me));
  const tSel = $("#teamChatSelect");
  if (tSel) {
    const prevVal = tSel.value;
    tSel.innerHTML = myTeams.map((tm) => `<option value="${tm.id}">${esc(tm.name)}</option>`).join("") || `<option value="">No teams</option>`;
    if (myTeams.some((tm) => tm.id === prevVal)) tSel.value = prevVal;
    const tid = tSel.value;
    const tMsgs = load("team_chat_" + tid, []);
    const tmBox = $("#teamChatMsgs");
    tmBox.innerHTML = tid ? (tMsgs.map((c) => `<div class="chat-msg ${c.sender === curName ? "mine" : ""}"><div class="chat-msg-meta">${esc(c.sender)} · ${esc(c.at)}</div><div>${esc(c.text)}</div></div>`).join("") || `<div class="item-meta">Start team chat...</div>`) : `<div class="item-meta">Not in a team.</div>`;
    tmBox.scrollTop = tmBox.scrollHeight;
  }

  renderSharedSections(fActor);
}

$("#who").onchange = (e) => { me = e.target.value; save("tmp_me", me); render(); };
$("#search").oninput = render;
$$(".tab-btn").forEach((b) => (b.onclick = () => { filter = b.dataset.filter; $$(".tab-btn").forEach((x) => x.classList.toggle("active", x === b)); render(); }));
$("#teamChatSelect")?.addEventListener("change", render);
$("#teamChatForm")?.addEventListener("submit", (e) => {
  e.preventDefault(); const tid = $("#teamChatSelect")?.value; if (!tid) return toast("Join a team first.");
  const txt = e.target.elements.msg.value.trim(); if (!txt) return;
  const curName = load("students").find((p) => p.id === me)?.name || "Follower";
  save("team_chat_" + tid, [...load("team_chat_" + tid, []), { sender: curName, text: txt, at: nowTime() }]);
  e.target.reset(); render();
});
function openCurrentFollowerProfile() {
  const p = load("students").find((x) => x.id === me);
  if (!p) return;
  const profKey = "tmp_prof_" + me;
  save(profKey, { ...p });
  openOwnProfileModal(profKey, p.name, false, (upd) => {
    renamePerson(p.name, upd.name, me);
    save("students", load("students").map((x) => x.id === me ? { ...x, ...upd } : x));
    render();
  });
}
$("#myAvatar").onclick = openCurrentFollowerProfile;
const fActor = () => { const p = load("students").find((x) => x.id === me); return { id: me, name: p?.name || "Follower", role: "follower" }; };
bindSharedButtons(fActor, render);
if (!getSettings().mode) openSetupOverlay("follower", render);
setupPages(render);
