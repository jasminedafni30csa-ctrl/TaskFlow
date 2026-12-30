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
    <div class="form-row"><label>Drive attachments</label><div data-files></div></div></form>`,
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
    <div class="profile-head">${avatarImg(person, true, false)}<div><strong>${esc(person.name)}</strong><div class="item-meta">${esc(person.role || person.category || "")}</div></div></div>
    <button class="btn primary-btn small-btn" data-new>+ Create task</button></div>${cards}`,
    '<button class="btn danger-btn" data-del>Remove</button>');
  $("[data-new]", d).onclick = () => { d.close(); taskForm(null, id); };
  $("[data-del]", d).onclick = () => { save("students", load("students").filter((p) => p.id !== id)); d.close(); render(); };
}

function review(id) {
  const s = load("submissions").find((x) => x.id === id); if (!s) return;
  const showMarks = marksEnabled();
  const d = modal("Review submission", `<div class="detail-box">
    <p><strong>Person:</strong> ${esc(s.studentName)}</p>
    <p><strong>Task:</strong> ${esc(s.taskTitle)}</p>
    <p><strong>Note:</strong> ${esc(s.note || "-")}</p>
  </div>
  ${showMarks ? `<div class="form-row"><label>Mark (0–100)<input type="number" data-mark min="0" max="100" value="${s.mark ?? ""}"></label></div>` : ""}
  <div class="form-row"><label>Remark from leader</label>
    <select data-remtype>
      ${["Good", "Better", "Excellent", "None", "Text"].map((opt) => `<option ${(s.remarkType || "None") === opt ? "selected" : ""}>${opt}</option>`).join("")}
    </select>
    <input data-remtext placeholder="Custom remark text" class="${(s.remarkType || "None") === "Text" ? "" : "hidden"}" value="${esc(s.remarkType === "Text" ? s.remark : "")}" style="margin-top:8px">
  </div>`, '<button class="btn primary-btn" data-save>Save review</button>');
  const sel = $("[data-remtype]", d), txt = $("[data-remtext]", d);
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
  const mgr = load("profile_leader", { name: "Manager", role: "Manager", category: "manager", pic: CATEGORY_AVATARS.manager });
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
    <div><div class="history-col-label">Status</div>${badge(s.status !== "Returned" ? "Completed" : "Pending")}</div>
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
$("#createTeamBtn").onclick = () => { const name = prompt("Team name")?.trim(); if (!name) return; save("teams", [...load("teams"), { id: "TM" + Date.now(), name, members: load("students").map((p) => p.id) }]); render(); };
$("#addPerson").onclick = () => { const name = prompt("Name")?.trim(); if (!name) return; const cat = (prompt("Category (staff/student/coordinator/follower)") || "follower").trim().toLowerCase(); save("students", [...load("students"), { id: "S" + Date.now().toString().slice(-5), name, category: cat, role: cat, pic: CATEGORY_AVATARS[cat] || CATEGORY_AVATARS.follower }]); render(); };
$("#addMeetingBtn").onclick = () => {
  const d = modal("Create meeting", `<form id="meetForm">
    <div class="form-row"><label>Title<input name="title" required></label></div><div class="form-row"><label>One-line summary (shown on calendar &amp; list)<input name="oneLine" required></label></div>
    <div class="form-grid"><div class="form-row"><label>Date (optional)<input type="date" name="date" value="${selectedCalDate || today()}"></label></div><div class="form-row"><label>Time<input type="time" name="time" value="10:00"></label></div></div>
    <div class="form-row"><label>Notes<textarea name="notes" rows="2"></textarea></label></div>
  </form>`, `<button class="btn primary-btn" form="meetForm">Create</button>`);
  $("#meetForm", d).onsubmit = (e) => { e.preventDefault(); const fd = new FormData(e.target); save("meetings", [{ id: "M" + Date.now(), title: fd.get("title").trim(), oneLine: fd.get("oneLine").trim(), date: fd.get("date"), time: fd.get("time"), notes: fd.get("notes").trim() }, ...load("meetings")]); d.close(); render(); toast("Meeting created."); };
};
$("#leaderBadge").onclick = () => openOwnProfileModal("profile_leader", "Manager", true, render);
$("#exportExcelBtn").onclick = exportPeopleToExcelCSV;
$("#createPollBtn").onclick = createPollModal;
$("#createQuizBtn").onclick = () => openQuizBuilder();
$("#changeModeBtn").onclick = () => openSetupOverlay("leader", render);
$("#search").oninput = $("#priority").onchange = render;

const actorObj = () => { const m = load("profile_leader", { name: "Manager" }); return { id: "LEADER", name: m.name || "Manager", role: "leader" }; };
bindSharedButtons(actorObj, render);
if (!getSettings().mode) openSetupOverlay("leader", render);
setupPages(render);
