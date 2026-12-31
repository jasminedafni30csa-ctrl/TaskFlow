const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const load = (k, d = []) => JSON.parse(localStorage.getItem("app_" + k)) ?? d;
const save = (k, v) => localStorage.setItem("app_" + k, JSON.stringify(v));

const CATEGORY_AVATARS = {
  manager: "assets/manager.svg",
  staff: "assets/staff.svg",
  student: "assets/student.svg",
  coordinator: "assets/coordinator.svg",
  follower: "assets/follower.svg",
};

if (!localStorage.getItem("app_students")) {
  save("students", [
    { id: "S1", name: "Arun", username: "arun", email: "arun@example.com", phone: "", dob: "", gender: "", category: "student", role: "Student", bio: "", pic: CATEGORY_AVATARS.student },
    { id: "S2", name: "Divya", username: "divya", email: "divya@example.com", phone: "", dob: "", gender: "", category: "staff", role: "Staff", bio: "", pic: CATEGORY_AVATARS.staff },
    { id: "S3", name: "Karthik", username: "karthik", email: "karthik@example.com", phone: "", dob: "", gender: "", category: "coordinator", role: "Coordinator", bio: "", pic: "assets/karthik.png" },
    { id: "S4", name: "Meera", username: "meera", email: "meera@example.com", phone: "", dob: "", gender: "", category: "follower", role: "Follower", bio: "", pic: "assets/meena.png" },
  ]);
}

// Ensure Karthik & Meena have their updated default avatars if still using old SVG placeholders
if (localStorage.getItem("app_students")) {
  const _existingStudents = load("students", []);
  let _changed = false;
  const _migrated = _existingStudents.map((s) => {
    const nm = (s.name || "").toLowerCase();
    if ((s.id === "S3" || nm === "karthik") && (!s.pic || s.pic === CATEGORY_AVATARS.coordinator)) {
      _changed = true;
      return { ...s, pic: "assets/karthik.png" };
    }
    if ((s.id === "S4" || nm === "meera" || nm === "meena") && (!s.pic || s.pic === CATEGORY_AVATARS.follower)) {
      _changed = true;
      return { ...s, pic: "assets/meena.png" };
    }
    return s;
  });
  if (_changed) save("students", _migrated);
}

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
      doneSteps += sub && sub.status !== "Returned" ? checks.length : Math.min(checks.length, (sub?.checked || []).length);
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
  $("#picInput", d).onchange = (e) => { const f = e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { picData = r.result; $("#picPreview", d).innerHTML = avatarImg({ name: cur.name, pic: picData }, true, isManager); }; r.readAsDataURL(f); };
  $("#myProfForm", d).onsubmit = (e) => {
    e.preventDefault(); const fd = new FormData(e.target);
    const updated = { name: fd.get("name").trim(), username: fd.get("username").trim(), email: fd.get("email").trim(), phone: fd.get("phone").trim(), dob: fd.get("dob"), gender: fd.get("gender"), category: fd.get("category"), role: fd.get("category"), bio: fd.get("bio").trim(), pic: picData };
    save(key, updated); d.close(); toast("Profile saved."); onSaved?.(updated);
  };
}

const DRIVE_ROOT_FOLDER_ID = "1OMQKSq82f7a5qY1sjoWF_TfT6Z5eayc-";
const DRIVE_ROOT_FOLDER_URL = "https://drive.google.com/drive/folders/1OMQKSq82f7a5qY1sjoWF_TfT6Z5eayc-?usp=sharing";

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

const blobToBase64 = (blob) => new Promise((res) => {
  const r = new FileReader();
  r.onload = () => res(String(r.result || "").split(",")[1] || "");
  r.readAsDataURL(blob);
});

async function uploadToDriveServer(fileObj, blob, uploadedBy) {
  try {
    const base64 = await blobToBase64(blob);
    await fetch("/api/upload-drive", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        folderId: DRIVE_ROOT_FOLDER_ID,
        fileId: fileObj.id,
        name: fileObj.name,
        mimeType: fileObj.type || "application/octet-stream",
        size: fileObj.size,
        uploadedBy,
        contentBase64: base64
      })
    });
  } catch (err) {
    // Runs silently when offline / static preview
  }
}

async function storeFiles(list, uploadedBy = "User") {
  const idx = load("drive_files", []);
  for (const f of list) {
    if (f.blob) {
      const rawBlob = f.blob;
      await idb("readwrite", (s) => s.put(rawBlob, f.id));
      await uploadToDriveServer(f, rawBlob, uploadedBy);
      delete f.blob;
      if (!idx.some((x) => x.id === f.id)) {
        idx.unshift({
          id: f.id,
          name: f.name,
          type: f.type || "",
          size: f.size,
          uploadedBy,
          savedAt: niceDateTime(today(), nowTime()),
          driveUrl: DRIVE_ROOT_FOLDER_URL
        });
      }
    }
  }
  save("drive_files", idx);
  syncExcelToServer();
  return list;
}
const getBlob = async (f) => f.blob || (f.dataUrl ? (await fetch(f.dataUrl)).blob() : idb("readonly", (s) => s.get(f.id)));

function showFiles(ul, files, onRemove) {
  ul.innerHTML = files.length ? "" : (onRemove ? "" : "<li>No Drive attachments.</li>");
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

function downloadCSV(filename, rows) {
  const csv = rows.map((r) => r.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
  const a = document.createElement("a"); a.href = url; a.download = filename; a.click(); URL.revokeObjectURL(url);
}

function exportPeopleToExcelCSV() {
  const mgr = load("profile_leader", { name: "Manager", username: "", email: "", phone: "", dob: "", gender: "", role: "Manager", category: "manager" });
  const people = load("students");
  downloadCSV("task_flow_people.csv", [
    ["ID", "Full Name", "Username", "Email", "Phone", "DOB", "Gender", "Category", "Role"],
    ["MGR", mgr.name, mgr.username || "", mgr.email || "", mgr.phone || "", mgr.dob || "", mgr.gender || "", "manager", mgr.role || "Manager"],
    ...people.map((p) => [p.id, p.name, p.username || "", p.email || "", p.phone || "", p.dob || "", p.gender || "", p.category || "follower", p.role || ""])
  ]);
  toast("Exported people data (Excel CSV).");
}

let calYear = new Date().getFullYear(), calMonth = new Date().getMonth(), selectedCalDate = today();

function initMonthSelector() {
  const sel = $("#monthSelect"); if (!sel) return;
  const names = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  sel.innerHTML = names.map((n, i) => `<option value="${i}" ${i === calMonth ? "selected" : ""}>${n} ${calYear}</option>`).join("");
  sel.onchange = () => { calMonth = Number(sel.value); renderSharedSections(); };
  $("#prevMonthBtn")?.addEventListener("click", () => { calMonth--; if (calMonth < 0) { calMonth = 11; calYear--; } initMonthSelector(); renderSharedSections(); });
  $("#nextMonthBtn")?.addEventListener("click", () => { calMonth++; if (calMonth > 11) { calMonth = 0; calYear++; } initMonthSelector(); renderSharedSections(); });
}

function openMeetingPopup(mt) {
  modal(mt.title, `<div class="detail-box">
    <p><strong>Date &amp; Time:</strong> ${niceDateTime(mt.date, mt.time)}</p>
    <p><strong>Details:</strong> ${esc(mt.notes || "No extra notes.")}</p>
  </div>`);
}

function renderSharedSections(senderNameGetter) {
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
    const list = load("drive_files", []);
    downloadCSV("file_repository_report.csv", [["File ID", "File Name", "Size", "Uploaded By", "Saved At"], ...list.map((f) => [f.id, f.name, f.size, f.uploadedBy || "", f.savedAt || ""])]);
    toast("Exported file repository report.");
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
}

async function syncExcelToServer() {
  try {
    const payload = {
      leader: load("profile_leader", { name: "Manager", role: "Manager", category: "manager" }),
      students: load("students", []),
      tasks: load("tasks", []),
      submissions: load("submissions", []),
      quizzes: load("quizzes_v2", []),
      quiz_attempts: load("quiz_attempts", {}),
      drive_files: load("drive_files", []),
      meetings: load("meetings", []),
      announcements: load("announcements", []),
      polls: load("polls", []),
      drive_folder_url: DRIVE_ROOT_FOLDER_URL
    };
    await fetch("/api/sync-excel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
  } catch (err) {
    // Runs silently when offline / static preview
  }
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

let me = load("students")[0]?.id, filter = "all";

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
    <form id="submitForm">
      <div class="form-row"><label>Note<textarea name="note" rows="2">${esc(old?.note || "")}</textarea></label></div>
      <div class="form-row"><label>Drive files (any format)</label><div data-drop></div></div>
    </form>`, `<button class="btn primary-btn" form="submitForm">${old ? "Update my work" : "Submit work"}</button>`);
  dropzone($("[data-drop]", d), files);
  $("#submitForm", d).onsubmit = async (e) => {
    e.preventDefault(); await storeFiles(files, person?.name || "Follower");
    const sub = { id: old?.id || "SUB" + Date.now(), taskId: id, taskTitle: t.title, studentId: me, studentName: person.name,
      note: e.target.elements.note.value.trim(), files, submittedAt: nice(today()), completedAtTime: nowTime(), completedAtISO: today(), completedAtTs: Date.now(), status: "Pending" };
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
  const people = load("students"), allSubs = load("submissions"), subs = allSubs.filter((s) => s.studentId === me);
  if (!people.some((p) => p.id === me)) me = people[0]?.id;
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
    return `<div class="detail-box"><strong>${esc(pl.question)}</strong> <span class="item-meta">· Total votes: ${total}</span>
      <div style="margin-top:8px">${pl.options.map((o, i) => {
        const cnt = entries.filter(([, v]) => v === i).length; const pct = total ? Math.round((cnt / total) * 100) : 0;
        return `<div class="poll-option-box ${pl.votes?.[me] === i ? "voted" : ""}" data-pid="${pl.id}" data-oi="${i}"><div class="poll-option-top"><span>${esc(o)}</span><span>${cnt} (${pct}%)</span></div><div class="poll-bar-bg"><div class="poll-bar-fill" style="width:${pct}%"></div></div></div>`;
      }).join("")}</div></div>`;
  }).join("") || empty("No polls.");
  $$("[data-pid]").forEach((el) => (el.onclick = () => {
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

$("#who").onchange = (e) => { me = e.target.value; render(); };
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
    save("students", load("students").map((x) => x.id === me ? { ...x, ...upd } : x));
    render();
  });
}
$("#myAvatar").onclick = openCurrentFollowerProfile;
$("#editMyProfileBtn")?.addEventListener("click", openCurrentFollowerProfile);
$("#myProfileNavBtn")?.addEventListener("click", openCurrentFollowerProfile);
$("#changeModeBtn").onclick = () => openSetupOverlay("follower", render);
const fActor = () => { const p = load("students").find((x) => x.id === me); return { id: me, name: p?.name || "Follower", role: "follower" }; };
bindSharedButtons(fActor, render);
if (!getSettings().mode) openSetupOverlay("follower", render);
setupPages(render);
