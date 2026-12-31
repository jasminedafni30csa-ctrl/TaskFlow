const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const load = (k, d = []) => JSON.parse(localStorage.getItem("app_" + k)) ?? d;
const save = (k, v) => {
  try {
    localStorage.setItem("app_" + k, JSON.stringify(v));
  } catch (err) {
    toast("Could not save: browser storage is full.");
    throw err;
  }
  if (!/^(seen_|tmp_)/.test(k)) scheduleSync();
};

const CATEGORY_AVATARS = {
  manager: "assets/manager.svg",
  staff: "assets/staff.svg",
  student: "assets/student.svg",
  coordinator: "assets/coordinator.svg",
  follower: "assets/follower.svg",
};

const avatarSrc = (p, isManager = false) => p?.pic || (isManager ? CATEGORY_AVATARS.manager : CATEGORY_AVATARS[p?.category] || CATEGORY_AVATARS.follower);
const avatarImg = (p, lg = false, isManager = false) =>
  `<img class="avatar ${lg ? "lg" : ""} ${isManager ? "manager-ring" : ""}" src="${avatarSrc(p, isManager)}" alt="${esc(p?.name || "Avatar")}">`;

const today = () => new Date().toLocaleDateString("en-CA");
const nowTime = () => new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
const addDays = (base, n) => { const d = new Date(base + "T00:00"); d.setDate(d.getDate() + n); return d.toLocaleDateString("en-CA"); };
const tomorrow = () => addDays(today(), 1);
const nice = (d) => d ? new Date(d + "T00:00").toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "Not set";
const niceDateTime = (d, tm) => d ? (tm ? `${nice(d)}, ${tm}` : nice(d)) : "Not set";
const isFor = (t, id) => t.assignedTo === "all" || (Array.isArray(t.assignedTo) && t.assignedTo.includes(id));
const badge = (status, text = status) => `<span class="status-badge" data-status="${status.toLowerCase()}">${esc(text)}</span>`;
const prio = (t) => badge(t.priority || "Medium");
const empty = (text) => `<div class="submission-card empty">${text}</div>`;
const getSettings = () => load("settings", { sequential: false, mode: null, agencyMarks: false });
const saveSettings = (s) => save("settings", s);
const getPersonDue = (t, id) => (t.memberDueDates && t.memberDueDates[id]) || t.dueDate || "";
const getPersonDueTime = (t, id) => (t.memberDueTimes && t.memberDueTimes[id]) || t.dueTime || "";

function marksEnabled() {
  const m = getSettings().mode;
  if (m?.type === "professional" && m?.subType === "Schools / Colleges") return true;
  if (m?.type === "professional" && m?.subType === "Creative Agencies") return !!getSettings().agencyMarks;
  return !m || m.type === "demo";
}

function completionPercent(t, subs, people) {
  const checks = t.checklist || [];
  const assigned = t.assignedTo === "all" ? people : people.filter((p) => isFor(t, p.id));
  if (!assigned.length) return 0;
  if (checks.length) {
    let doneSteps = 0;
    assigned.forEach((p) => {
      const sub = subs.find((s) => s.taskId === t.id && s.studentId === p.id);
      doneSteps += sub && sub.status !== "Returned" && !sub.checked ? checks.length : Math.min(checks.length, (sub?.checked || []).length);
    });
    return Math.round((doneSteps / (assigned.length * checks.length)) * 100);
  }
  const done = assigned.filter((p) => subs.some((s) => s.taskId === t.id && s.studentId === p.id && s.status !== "Returned")).length;
  return Math.round((done / assigned.length) * 100);
}
const progressBar = (pct) => `<div class="progress-wrap"><div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div><span class="progress-label">${pct}%</span></div>`;

document.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.matches("[tabindex]")) e.target.click(); });
function toast(message) {
  const t = $("#toast"); t.textContent = message; t.hidePopover?.(); t.showPopover?.();
  clearTimeout(toast.timer); toast.timer = setTimeout(() => t.hidePopover?.(), 2800);
}

function modal(title, body, actions = "", cls = "") {
  const d = document.createElement("dialog");
  d.className = "modal-box " + cls;
  d.innerHTML = `<div class="modal-header"><h3>${esc(title)}</h3></div>
    <div class="modal-body">${body}</div><div class="modal-actions">${actions}<button class="btn secondary-btn" data-close>Close</button></div>`;
  document.body.append(d);
  $$("[data-close]", d).forEach((b) => (b.onclick = () => d.close()));
  d.addEventListener("close", () => d.remove());
  d.showModal();
  return d;
}

function applyModeUI(currentRole) {
  const s = getSettings();
  const isDemo = !s.mode || s.mode.type === "demo";
  const badgeEl = $("#modeBadge");
  if (badgeEl) badgeEl.remove();
  const sw = $("#roleSwitch");
  if (sw) sw.classList.toggle("hidden", !isDemo);
  if (s.mode && !isDemo && s.mode.lockedRole && s.mode.lockedRole !== currentRole) {
    location.href = `../${s.mode.lockedRole}/index.html`;
  }
}

function openSetupOverlay(currentRole, onDone) {
  const overlay = $("#setupOverlay");
  overlay.classList.remove("hidden");
  let step = "root", pickedType = "";
  const draw = () => {
    if (step === "root") {
      overlay.innerHTML = `<div class="setup-card">
        <h2>Choose how you want to use Task Flow</h2>
        <div class="choice-grid">
          <button class="choice-btn" data-pick="personal">Personal<small>Name, age &amp; role</small></button>
          <button class="choice-btn" data-pick="professional">Professional<small>Schools, Offices, Agencies, Events</small></button>
        </div>
        ${getSettings().mode ? '<button class="btn secondary-btn" data-close-setup style="align-self:flex-start">Close</button>' : ""}
      </div>`;
      $("[data-pick='personal']", overlay).onclick = () => { step = "personal"; draw(); };
      $("[data-pick='professional']", overlay).onclick = () => { step = "professional"; draw(); };
      $("[data-close-setup]", overlay)?.addEventListener("click", () => overlay.classList.add("hidden"));
    } else if (step === "personal") {
      overlay.innerHTML = `<div class="setup-card">
        <h2>Personal setup</h2>
        <div class="choice-grid">
          <button class="choice-btn" data-p="custom">My Personal Profile</button>
          <button class="choice-btn" data-p="demo">Demo Mode</button>
        </div>
        <form id="personalForm" class="hidden">
          <div class="form-grid">
            <div class="form-row"><label>Name<input name="name" required></label></div>
            <div class="form-row"><label>Age<input type="number" name="age" min="5" max="120" required></label></div>
          </div>
          <div class="form-row"><label>Role for task<input name="role" required></label></div>
          <div class="form-row"><label>Locked view<select name="lockedRole"><option value="leader">Leader</option><option value="follower">Follower</option></select></label></div>
          <div class="tags"><button type="submit" class="btn primary-btn">Start</button><button type="button" class="btn secondary-btn" data-back>Back</button></div>
        </form>
        <button class="btn secondary-btn" data-back style="align-self:flex-start">Back</button>
      </div>`;
      $$("[data-back]", overlay).forEach((b) => (b.onclick = () => { step = "root"; draw(); }));
      $("[data-p='demo']", overlay).onclick = () => { saveSettings({ ...getSettings(), mode: { type: "demo" } }); overlay.classList.add("hidden"); applyModeUI(currentRole); onDone?.(); };
      $("[data-p='custom']", overlay).onclick = () => $("#personalForm", overlay).classList.remove("hidden");
      $("#personalForm", overlay).onsubmit = (e) => {
        e.preventDefault(); const fd = new FormData(e.target); const lockedRole = fd.get("lockedRole");
        saveSettings({ ...getSettings(), mode: { type: "personal", name: fd.get("name").trim(), age: fd.get("age"), role: fd.get("role").trim(), lockedRole } });
        overlay.classList.add("hidden");
        if (lockedRole !== currentRole) location.href = `../${lockedRole}/index.html`;
        else { applyModeUI(currentRole); onDone?.(); }
      };
    } else {
      const opts = ["Schools / Colleges", "Office / Companies", "Creative Agencies", "Events", "Demo"];
      overlay.innerHTML = `<div class="setup-card">
        <h2>Professional setup</h2>
        <div class="choice-grid cols-3">${opts.map((o) => `<button class="choice-btn" data-pro="${esc(o)}">${esc(o)}</button>`).join("")}</div>
        <div class="hidden" id="proExtra">
          <label class="inline-check" id="agencyMarkRow" style="margin-bottom:8px"><input type="checkbox" id="agencyMarksChk"> Enable marks for Creative Agencies (optional)</label>
          <div class="form-row"><label>Locked role<select id="proLockedRole"><option value="leader">Leader / Manager</option><option value="follower">Follower / Member</option></select></label></div>
          <button class="btn primary-btn" id="proConfirm" style="align-self:flex-start">Continue</button>
        </div>
        <button class="btn secondary-btn" data-back style="align-self:flex-start">Back</button>
      </div>`;
      $$("[data-back]", overlay).forEach((b) => (b.onclick = () => { step = "root"; draw(); }));
      $$("[data-pro]", overlay).forEach((b) => (b.onclick = () => {
        pickedType = b.dataset.pro;
        if (pickedType === "Demo") { saveSettings({ ...getSettings(), mode: { type: "demo" } }); overlay.classList.add("hidden"); applyModeUI(currentRole); onDone?.(); }
        else {
          $$("[data-pro]", overlay).forEach((x) => x.classList.toggle("selected", x === b));
          $("#agencyMarkRow", overlay).classList.toggle("hidden", pickedType !== "Creative Agencies");
          $("#proExtra", overlay).classList.remove("hidden");
        }
      }));
      $("#proConfirm", overlay).onclick = () => {
        const lockedRole = $("#proLockedRole", overlay).value;
        const agencyMarks = !!$("#agencyMarksChk", overlay)?.checked;
        saveSettings({ ...getSettings(), agencyMarks, mode: { type: "professional", subType: pickedType, lockedRole } });
        overlay.classList.add("hidden");
        if (lockedRole !== currentRole) location.href = `../${lockedRole}/index.html`;
        else { applyModeUI(currentRole); onDone?.(); }
      };
    }
  };
  draw();
}

function renamePerson(oldName, newName, id) {
  if (!oldName || oldName === newName) return;
  if (id) save("submissions", load("submissions").map((s) => s.studentId === id ? { ...s, studentName: newName } : s));
  // Chats and posts store only a name, so skip them if someone else has the same one.
  const others = [load("profile_leader", DEMO_MANAGER), ...load("students")].filter((p) => p.name === oldName);
  if (others.length > 1) return;
  const swap = (key, field) => save(key, load(key).map((x) => x[field] === oldName ? { ...x, [field]: newName } : x));
  swap("group_chat", "sender");
  load("teams").forEach((t) => swap("team_chat_" + t.id, "sender"));
  swap("announcements", "by");
  swap("drive_files", "uploadedBy");
}

function openOwnProfileModal(key, fallbackName, isManager, onSaved) {
  const cur = load(key, { name: fallbackName, username: "", email: "", phone: "", dob: "", gender: "", category: isManager ? "manager" : "follower", bio: "", pic: avatarSrc(null, isManager) });
  let picData = avatarSrc(cur, isManager);
  const d = modal(isManager ? "Manager profile" : "Edit my profile", `<form id="myProfForm">
    <div class="profile-head" style="margin-bottom:14px">
      <div id="picPreview">${avatarImg({ ...cur, pic: picData }, true, isManager)}</div>
      <div>
        <input type="file" accept="image/*" id="picInput" hidden>
        <button type="button" class="btn secondary-btn small-btn" id="changePicBtn">Change photo</button>
        <div class="item-meta">Click photo or button to update</div>
      </div>
    </div>
    <div class="form-grid">
      <div class="form-row"><label>Full Name<input name="name" required value="${esc(cur.name)}"></label></div>
      <div class="form-row"><label>Username<input name="username" value="${esc(cur.username || "")}"></label></div>
    </div>
    <div class="form-grid">
      <div class="form-row"><label>Email Address<input type="email" name="email" value="${esc(cur.email || "")}"></label></div>
      <div class="form-row"><label>Phone Number<input type="tel" name="phone" value="${esc(cur.phone || "")}"></label></div>
    </div>
    <div class="form-grid cols-3">
      <div class="form-row"><label>Date of Birth<input type="date" name="dob" value="${esc(cur.dob || "")}"></label></div>
      <div class="form-row"><label>Gender<select name="gender"><option value="">Select</option>${["Male", "Female", "Other", "Prefer not to say"].map((g) => `<option ${cur.gender === g ? "selected" : ""}>${g}</option>`).join("")}</select></label></div>
      <div class="form-row"><label>Category<select name="category">${["manager", "staff", "student", "coordinator", "follower"].map((c) => `<option value="${c}" ${cur.category === c ? "selected" : ""}>${c}</option>`).join("")}</select></label></div>
    </div>
    <div class="form-row"><label>Role / Details<textarea name="bio" rows="2">${esc(cur.bio || "")}</textarea></label></div>
  </form>`, `<button class="btn primary-btn" form="myProfForm">Save profile</button>`);
  const triggerPic = () => $("#picInput", d).click();
  $("#changePicBtn", d).onclick = triggerPic; $("#picPreview", d).onclick = triggerPic;
  $("#picInput", d).onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const img = await createImageBitmap(f), side = Math.min(img.width, img.height);
      const canvas = document.createElement("canvas"); canvas.width = canvas.height = 256;
      canvas.getContext("2d").drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 256, 256);
      picData = canvas.toDataURL("image/jpeg", 0.85);
      $("#picPreview", d).innerHTML = avatarImg({ name: cur.name, pic: picData }, true, isManager);
    } catch { toast("This image format is not supported. Try JPG or PNG."); }
  };
  $("#myProfForm", d).onsubmit = (e) => {
    e.preventDefault(); const fd = new FormData(e.target);
    const updated = { name: fd.get("name").trim(), username: fd.get("username").trim(), email: fd.get("email").trim(), phone: fd.get("phone").trim(), dob: fd.get("dob"), gender: fd.get("gender"), category: fd.get("category"), role: fd.get("category"), bio: fd.get("bio").trim(), pic: picData };
    if (isManager) renamePerson(cur.name, updated.name);
    save(key, updated); d.close(); toast("Profile saved."); onSaved?.(updated);
  };
}

const db = new Promise((res, rej) => {
  const r = indexedDB.open("taskapp_drive", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("drive_files");
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
});
async function idb(mode, run) {
  const tx = (await db).transaction("drive_files", mode);
  const req = run(tx.objectStore("drive_files"));
  return new Promise((res, rej) => { tx.oncomplete = () => res(req.result); tx.onerror = tx.onabort = () => rej(tx.error); });
}
const size = (n) => n < 1048576 ? (n / 1024).toFixed(1) + " KB" : (n / 1048576).toFixed(1) + " MB";

async function storeFiles(list, uploadedBy = "User") {
  for (const f of list) {
    if (!f.blob) continue;
    const blob = f.blob;
    await idb("readwrite", (s) => s.put(blob, f.id));
    delete f.blob;
    const record = { id: f.id, name: f.name, type: f.type || "", size: f.size, uploadedBy, savedAt: niceDateTime(today(), nowTime()) };
    save("drive_files", [record, ...load("drive_files").filter((x) => x.id !== f.id)]);
  }
  return list;
}
const getBlob = async (f) => f.blob || (f.dataUrl ? (await fetch(f.dataUrl)).blob() : idb("readonly", (s) => s.get(f.id)));

function showFiles(ul, files, onRemove) {
  ul.innerHTML = files.length ? "" : (onRemove ? "" : "<li>No attachments.</li>");
  files.forEach((f, i) => {
    const li = document.createElement("li");
    li.innerHTML = `<span>${esc(f.name)} <span class="item-meta">(${esc(f.size)})</span></span><span class="tags">
      <button type="button" class="btn secondary-btn small-btn" data-prev>Preview</button>
      <button type="button" class="btn primary-btn small-btn" data-dl>Download</button>
      ${onRemove ? '<button type="button" class="btn secondary-btn small-btn" data-rm>Remove</button>' : ""}</span>`;
    $("[data-prev]", li).onclick = () => previewFile(f);
    $("[data-dl]", li).onclick = () => downloadFile(f);
    if (onRemove) $("[data-rm]", li).onclick = () => onRemove(i);
    ul.append(li);
  });
}

async function downloadFile(file) {
  const blob = await getBlob(file);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function previewFile(file) {
  const d = modal(`Preview: ${file.name}`, "<p>Loading…</p>");
  const body = $(".modal-body", d);
  try {
    const blob = await getBlob(file);
    const ext = file.name.split(".").pop().toLowerCase();
    const url = URL.createObjectURL(ext === "pdf" ? new Blob([blob], { type: "application/pdf" }) : blob);
    d.addEventListener("close", () => URL.revokeObjectURL(url));
    if (/^(png|jpe?g|gif|webp|bmp|svg)$/.test(ext)) body.innerHTML = `<img src="${url}" style="max-width:100%;display:block;margin:auto">`;
    else if (ext === "pdf") body.innerHTML = `<iframe src="${url}" style="width:100%;height:420px;border:0"></iframe>`;
    else if (/^(txt|md|json|log)$/.test(ext)) body.innerHTML = `<pre class="text-preview">${esc(await blob.text())}</pre>`;
    else body.innerHTML = "<p>Preview not available inline for this format. Use Download in the repository.</p>";
  } catch { body.innerHTML = "<p>Could not preview file.</p>"; }
}

function dropzone(root, files) {
  root.innerHTML = `<div class="file-dropzone" tabindex="0"><input type="file" multiple hidden><div class="file-dropzone-text"><strong>Choose files</strong> (any format, multiple allowed) or drop here</div></div><ul class="file-list"></ul>`;
  const zone = $(".file-dropzone", root), input = $("input", root);
  const draw = () => showFiles($("ul", root), files, (i) => { files.splice(i, 1); draw(); });
  const add = (list) => { for (const blob of list) files.push({ id: crypto.randomUUID(), name: blob.name, type: blob.type, size: size(blob.size), blob }); draw(); };
  zone.onclick = (e) => { if (e.target !== input) input.click(); };
  input.onchange = () => { add(input.files); input.value = ""; };
  zone.ondragover = (e) => e.preventDefault();
  zone.ondrop = (e) => { e.preventDefault(); add(e.dataTransfer.files); };
  draw();
}

function downloadJSON(filename, data) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
  const a = document.createElement("a"); a.href = url; a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

let calYear = new Date().getFullYear(), calMonth = new Date().getMonth(), selectedCalDate = today();

function initMonthSelector() {
  const sel = $("#monthSelect"); if (!sel) return;
  const names = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  sel.innerHTML = names.map((n, i) => `<option value="${i}" ${i === calMonth ? "selected" : ""}>${n} ${calYear}</option>`).join("");
  sel.onchange = () => { calMonth = Number(sel.value); renderSharedSections(lastActor); };
  if ($("#prevMonthBtn")) $("#prevMonthBtn").onclick = () => { calMonth--; if (calMonth < 0) { calMonth = 11; calYear--; } initMonthSelector(); renderSharedSections(lastActor); };
  if ($("#nextMonthBtn")) $("#nextMonthBtn").onclick = () => { calMonth++; if (calMonth > 11) { calMonth = 0; calYear++; } initMonthSelector(); renderSharedSections(lastActor); };
}

function openMeetingPopup(mt) {
  modal(mt.title, `<div class="detail-box">
    <p><strong>Date &amp; Time:</strong> ${niceDateTime(mt.date, mt.time)}</p>
    <p><strong>Details:</strong> ${esc(mt.notes || "No extra notes.")}</p>
  </div>`);
}

let lastActor;
function renderSharedSections(senderNameGetter) {
  lastActor = senderNameGetter;
  const senderName = typeof senderNameGetter === "function" ? senderNameGetter()?.name || senderNameGetter() : senderNameGetter;
  const list = load("drive_files", []);
  const repo = $("#repoList");
  if (repo) {
    repo.innerHTML = list.map((f) => `<div class="submission-card"><div><strong>${esc(f.name)}</strong><div class="item-meta">${esc(f.size)} · ${esc(f.uploadedBy || "User")} · ${esc(f.savedAt)}</div></div>
      
      <div class="tags"><button class="btn secondary-btn small-btn" data-prev="${f.id}">Preview</button><button class="btn primary-btn small-btn" data-dl="${f.id}">Download</button></div></div>`).join("") || empty("No files uploaded yet.");
    $$("[data-prev]", repo).forEach((b) => (b.onclick = () => { const f = list.find((x) => x.id === b.dataset.prev); if (f) previewFile(f); }));
    $$("[data-dl]", repo).forEach((b) => (b.onclick = () => { const f = list.find((x) => x.id === b.dataset.dl); if (f) downloadFile(f); }));
  }

  const meetings = load("meetings", []);
  const cal = $("#meetingCal"), title = $("#calMonthTitle");
  if (cal && title) {
    const monthPrefix = `${calYear}-${String(calMonth + 1).padStart(2, "0")}`;
    title.textContent = new Date(calYear, calMonth, 1).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
    const firstDay = new Date(calYear, calMonth, 1).getDay();
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    let html = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => `<div class="cal-head">${d}</div>`).join("");
    for (let i = 0; i < firstDay; i++) html += `<div></div>`;
    for (let day = 1; day <= daysInMonth; day++) {
      const iso = `${monthPrefix}-${String(day).padStart(2, "0")}`;
      const hits = meetings.filter((mt) => mt.date === iso);
      html += `<div class="cal-day ${selectedCalDate === iso ? "selected" : ""}" data-date="${iso}">${day}${hits.map((h) => `<div class="cal-event-line" data-mid="${h.id}">${esc(h.title)}</div>`).join("")}</div>`;
    }
    cal.innerHTML = html;
    $$("[data-date]", cal).forEach((el) => (el.onclick = () => {
      selectedCalDate = el.dataset.date;
      renderSharedSections(senderNameGetter);
    }));
    $$("[data-mid]", cal).forEach((el) => (el.onclick = (e) => {
      e.stopPropagation();
      const mt = meetings.find((x) => x.id === el.dataset.mid);
      if (mt) openMeetingPopup(mt);
    }));
  }

  const ml = $("#meetingsList");
  if (ml) {
    const dayMeetings = selectedCalDate ? meetings.filter((m) => m.date === selectedCalDate) : meetings;
    const header = `<div class="item-meta" style="margin-bottom:4px"><strong>Meetings on ${nice(selectedCalDate)}:</strong></div>`;
    ml.innerHTML = header + (dayMeetings.map((m) => `<div class="submission-card" data-mlist="${m.id}">
      <div class="one-line"><strong>${esc(m.title)}</strong> · <span class="item-meta">${niceDateTime(m.date, m.time)}</span></div>
    </div>`).join("") || empty(`No meetings scheduled on ${nice(selectedCalDate)}.`));
    $$("[data-mlist]", ml).forEach((el) => (el.onclick = () => {
      const mt = meetings.find((x) => x.id === el.dataset.mlist);
      if (mt) openMeetingPopup(mt);
    }));
  }

  const anns = [...load("announcements", [])].sort((a, b) => (b.updatedTs || 0) - (a.updatedTs || 0));
  const al = $("#annList");
  if (al) {
    al.innerHTML = anns.map((a) => `<div class="submission-card" data-aid="${a.id}">
      <div class="one-line"><strong>${esc(a.title)}</strong> — <span class="item-meta">${esc(a.text)}</span></div>
      <div class="tags"><span class="item-meta">Updated: ${esc(a.updatedAt || a.at)}</span><button type="button" class="btn secondary-btn small-btn" data-editann="${a.id}">Edit</button></div>
    </div>`).join("") || empty("No announcements yet.");
    $$("[data-aid]", al).forEach((el) => (el.onclick = (e) => {
      if (e.target.closest("[data-editann]")) return;
      const a = anns.find((x) => x.id === el.dataset.aid);
      if (a) modal(a.title, `<div class="detail-box"><p>${esc(a.text)}</p><p class="item-meta">By ${esc(a.by)} · Updated: ${esc(a.updatedAt || a.at)}</p></div>`);
    }));
    $$("[data-editann]", al).forEach((b) => (b.onclick = (e) => {
      e.stopPropagation();
      const a = anns.find((x) => x.id === b.dataset.editann); if (!a) return;
      const d = modal("Edit announcement", `<form id="editAnnForm">
        <div class="form-row"><label>Title<input name="title" required value="${esc(a.title)}"></label></div>
        <div class="form-row"><label>Message<textarea name="text" rows="3" required>${esc(a.text)}</textarea></label></div>
      </form>`, `<button class="btn primary-btn" form="editAnnForm">Save changes</button>`);
      $("#editAnnForm", d).onsubmit = (ev) => {
        ev.preventDefault(); const fd = new FormData(ev.target);
        const stamp = niceDateTime(today(), nowTime());
        save("announcements", load("announcements").map((x) => x.id !== a.id ? x : { ...x, title: fd.get("title").trim(), text: fd.get("text").trim(), updatedAt: stamp, updatedTs: Date.now() }));
        d.close(); renderSharedSections(senderNameGetter); toast("Announcement updated.");
      };
    }));
  }

  const gMsgs = load("group_chat", []);
  const gm = $("#groupChatMsgs");
  if (gm) {
    gm.innerHTML = gMsgs.map((c) => `<div class="chat-msg ${c.sender === senderName ? "mine" : ""}"><div class="chat-msg-meta">${esc(c.sender)} · ${esc(c.at)}</div><div>${esc(c.text)}</div></div>`).join("") || `<div class="item-meta">Start the group conversation...</div>`;
    gm.scrollTop = gm.scrollHeight;
  }
}

function bindSharedButtons(senderNameGetter, render) {
  $("#exportFilesBtn")?.addEventListener("click", () => {
    downloadJSON("file_repository.json", load("drive_files"));
    toast("Exported file list as JSON.");
  });
  $("#uploadFilesBtn")?.addEventListener("click", () => { $("#repoUpload").click(); });
  $("#repoUpload")?.addEventListener("change", async (e) => {
    const picked = [...e.target.files].map((blob) => ({ id: crypto.randomUUID(), name: blob.name, type: blob.type, size: size(blob.size), blob }));
    e.target.value = "";
    const actor = senderNameGetter();
    await storeFiles(picked, actor.name);
    render(); toast("Files saved.");
  });
  $("#addAnnBtn")?.addEventListener("click", () => {
    const senderName = typeof senderNameGetter === "function" ? senderNameGetter()?.name || senderNameGetter() : senderNameGetter;
    const d = modal("Post announcement", `<form id="annForm">
      <div class="form-row"><label>Title<input name="title" required></label></div>
      <div class="form-row"><label>Message<textarea name="text" rows="3" required></textarea></label></div>
    </form>`, `<button class="btn primary-btn" form="annForm">Post</button>`);
    $("#annForm", d).onsubmit = (e) => {
      e.preventDefault(); const fd = new FormData(e.target); const stamp = niceDateTime(today(), nowTime());
      save("announcements", [{ id: "A" + Date.now(), title: fd.get("title").trim(), text: fd.get("text").trim(), by: senderName, at: stamp, updatedAt: stamp, updatedTs: Date.now() }, ...load("announcements")]);
      d.close(); render(); toast("Announcement posted.");
    };
  });
  $("#groupChatForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const senderName = typeof senderNameGetter === "function" ? senderNameGetter()?.name || senderNameGetter() : senderNameGetter;
    const txt = e.target.elements.msg.value.trim(); if (!txt) return;
    save("group_chat", [...load("group_chat"), { sender: senderName, text: txt, at: nowTime() }]);
    e.target.reset(); render();
  });
  $("#logoutBtn")?.addEventListener("click", () => {
    if (!confirm("Logout and return to role selection?")) return;
    saveSettings({ ...getSettings(), mode: null });
    openSetupOverlay(location.pathname.includes("leader") ? "leader" : "follower", render);
  });
}

function setupPages(render) {
  initMonthSelector();
  $$(".nav-btn[data-page]").forEach((b) => (b.onclick = () => {
    $$(".nav-btn[data-page]").forEach((x) => x.classList.toggle("active", x === b));
    $$(".page").forEach((p) => p.classList.toggle("active", p.id === b.dataset.page));
    $("#pageTitle").textContent = b.childNodes[0].textContent.trim();
  }));
  window.addEventListener("storage", render);
  render();
  if (localStorage.getItem("app_sync_pending")) scheduleSync();
}

const snapshot = () => ({
  leader: load("profile_leader", DEMO_MANAGER),
  students: load("students"), teams: load("teams"), tasks: load("tasks"), submissions: load("submissions"),
  quizzes: load("quizzes_v2"), quiz_attempts: load("quiz_attempts", {}), polls: load("polls"),
  meetings: load("meetings"), announcements: load("announcements"), group_chat: load("group_chat"),
  team_chats: Object.fromEntries(load("teams").map((t) => [t.id, load("team_chat_" + t.id)])),
  drive_files: load("drive_files").map(({ dataUrl, ...f }) => f)
});

var syncTimer;
function scheduleSync() {
  localStorage.setItem("app_sync_pending", "1");
  clearTimeout(syncTimer);
  syncTimer = setTimeout(async () => {
    try {
      const res = await fetch("/api/sync-data", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(snapshot()) });
      if (res.ok) localStorage.removeItem("app_sync_pending");
    } catch { /* static preview: data stays in the browser */ }
  }, 600);
}

function initHamburgerMenu() {
  const btn = $("#menuToggle");
  const sidebar = $(".sidebar");
  const backdrop = $("#sidebarBackdrop");
  if (!btn || !sidebar) return;
  const closeMenu = () => { sidebar.classList.remove("open"); backdrop?.classList.remove("open"); };
  btn.onclick = () => {
    const isOpen = sidebar.classList.toggle("open");
    backdrop?.classList.toggle("open", isOpen);
  };
  backdrop?.addEventListener("click", closeMenu);
  $$(".nav-btn").forEach((b) => b.addEventListener("click", closeMenu));
}
initHamburgerMenu();

