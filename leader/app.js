const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const load = (k, d = []) => JSON.parse(localStorage.getItem("app_" + k)) ?? d;
const save = (k, v) => localStorage.setItem("app_" + k, JSON.stringify(v));

if (!localStorage.getItem("app_students")) {
  save("students", ["Arun", "Divya", "Karthik", "Meera"].map((name, i) => ({
    id: "S" + (i + 1), name, age: "", role: "Member", bio: "", pic: ""
  })));
}

const today = () => new Date().toLocaleDateString("en-CA");
const nowTime = () => new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
const addDays = (base, n) => {
  const d = new Date(base + "T00:00");
  d.setDate(d.getDate() + n);
  return d.toLocaleDateString("en-CA");
};
const tomorrow = () => addDays(today(), 1);
const daysBetween = (a, b) => Math.round((new Date(b + "T00:00") - new Date(a + "T00:00")) / 86400000);
const nice = (d) => d ? new Date(d + "T00:00").toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "Not set";
const niceDateTime = (d, tm) => {
  if (!d) return "Not set";
  return tm ? `${nice(d)}, ${tm}` : nice(d);
};
const dueTimestamp = (t) => {
  if (!t?.dueDate) return null;
  const tm = t.dueTime || "23:59";
  return new Date(`${t.dueDate}T${tm}`).getTime();
};
const isFor = (t, id) => {
  if (t.assignedTo === "none") return false;
  if (t.assignedTo === "all") return true;
  if (Array.isArray(t.assignedTo) && t.assignedTo.includes(id)) return true;
  return false;
};
const badge = (status, text = status) => `<span class="status-badge" data-status="${status.toLowerCase()}">${esc(text)}</span>`;
const prio = (t) => badge(t.priority || "Medium");
const row = (attrs, title, meta, right = "", cls = "") =>
  `<div class="submission-card ${cls}" tabindex="0" ${attrs}><div><strong>${esc(title)}</strong><div class="item-meta">${esc(meta)}</div></div><div class="tags">${right}</div></div>`;
const empty = (text) => `<div class="submission-card empty">${text}</div>`;
const initials = (name) => (name || "?").trim().split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
const avatarHtml = (p, lg = false) => p?.pic
  ? `<img class="avatar ${lg ? "lg" : ""}" src="${p.pic}" alt="${esc(p.name)}">`
  : `<span class="avatar ${lg ? "lg" : ""}">${esc(initials(p?.name))}</span>`;
const getSettings = () => load("settings", { sequential: false, mode: null });
const saveSettings = (s) => save("settings", s);
const getDueLabel = (sub, taskDue) => {
  const doneDate = sub.completedAtISO || today();
  const due = sub.dueDate || taskDue;
  if (!due) return "";
  return doneDate <= due ? "Before due" : "After due";
};
const getPersonDue = (t, personId) => (t.memberDueDates && t.memberDueDates[personId]) || t.dueDate || "";
const getPersonDueTime = (t, personId) => (t.memberDueTimes && t.memberDueTimes[personId]) || t.dueTime || "";

function completionPercent(t, subs, people) {
  const checks = t.checklist || [];
  if (checks.length) {
    const assigned = t.assignedTo === "all" ? people : people.filter((p) => isFor(t, p.id));
    if (!assigned.length) return 0;
    const totalSteps = assigned.length * checks.length;
    let doneSteps = 0;
    assigned.forEach((p) => {
      const sub = subs.find((s) => s.taskId === t.id && s.studentId === p.id);
      if (sub && sub.status !== "Returned") {
        doneSteps += Math.min(checks.length, Math.max((sub.checked || []).length, checks.length));
      } else if (sub?.checked?.length) {
        doneSteps += Math.min(checks.length, sub.checked.length);
      }
    });
    return Math.round((doneSteps / totalSteps) * 100);
  }
  const assigned = people.filter((p) => isFor(t, p.id));
  if (!assigned.length) return 0;
  const done = assigned.filter((p) => subs.some((s) => s.taskId === t.id && s.studentId === p.id && s.status !== "Returned")).length;
  return Math.round((done / assigned.length) * 100);
}

const progressBar = (pct) => `<div class="progress-wrap" title="${pct}% complete">
  <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
  <span class="progress-label">${pct}%</span>
</div>`;

document.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.matches("[tabindex]")) e.target.click(); });

function toast(message) {
  const t = $("#toast");
  t.textContent = message;
  t.hidePopover?.(); t.showPopover?.();
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.hidePopover?.(), 2800);
}

function modal(title, body, actions = "", cls = "") {
  const d = document.createElement("dialog");
  d.className = "modal-box " + cls;
  d.innerHTML = `<div class="modal-header"><h3>${esc(title)}</h3><button class="close-btn" data-close aria-label="Close">&times;</button></div>
    <div class="modal-body">${body}</div><div class="modal-actions">${actions}<button class="btn secondary-btn" data-close>Close</button></div>`;
  document.body.append(d);
  $$("[data-close]", d).forEach((b) => (b.onclick = () => d.close()));
  d.addEventListener("close", () => d.remove());
  d.showModal();
  return d;
}

/* Role / Mode selection overlay */
function applyModeUI(currentRole) {
  const s = getSettings();
  const isDemo = !s.mode || s.mode.type === "demo";
  const badgeEl = $("#modeBadge");
  if (badgeEl) {
    badgeEl.textContent = !s.mode ? "Setup Needed"
      : s.mode.type === "demo" ? "Demo Mode (Switchable)"
      : s.mode.type === "personal" ? `Personal · ${s.mode.role || "Member"}`
      : `Professional · ${s.mode.subType || "Org"}`;
  }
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
        <div><h2>Choose how you want to use Task Manager</h2><p class="item-meta">Only Demo mode allows switching between Leader and Follower roles.</p></div>
        <div class="choice-grid">
          <button class="choice-btn" data-pick="personal">Personal<small>Track personal tasks with your name, age &amp; role</small></button>
          <button class="choice-btn" data-pick="professional">Professional<small>Schools, Offices, Creative Agencies, Events</small></button>
        </div>
        <button class="btn secondary-btn" data-close-setup style="align-self:flex-start">Cancel</button>
      </div>`;
      $("[data-pick='personal']", overlay).onclick = () => { step = "personal"; draw(); };
      $("[data-pick='professional']", overlay).onclick = () => { step = "professional"; draw(); };
      const cancelBtn = $("[data-close-setup]", overlay);
      if (!getSettings().mode) cancelBtn.classList.add("hidden");
      else cancelBtn.onclick = () => overlay.classList.add("hidden");
    } else if (step === "personal") {
      overlay.innerHTML = `<div class="setup-card">
        <h2>Personal setup</h2>
        <div class="choice-grid">
          <button class="choice-btn" data-p="custom">My Personal Profile<small>Enter name, age &amp; task role</small></button>
          <button class="choice-btn" data-p="demo">Demo Mode<small>Switch freely between Leader &amp; Follower</small></button>
        </div>
        <form id="personalForm" class="hidden">
          <div class="form-grid">
            <div class="form-row"><label>Name<input name="name" required></label></div>
            <div class="form-row"><label>Age<input type="number" name="age" min="5" max="120" required></label></div>
          </div>
          <div class="form-row"><label>Your role for doing this task<input name="role" placeholder="e.g. Designer, Student, Planner" required></label></div>
          <div class="form-row"><label>Locked view<select name="lockedRole"><option value="leader">Leader</option><option value="follower">Follower</option></select></label></div>
          <div class="tags"><button type="submit" class="btn primary-btn">Start</button><button type="button" class="btn secondary-btn" data-back>Back</button></div>
        </form>
        <div id="personalBack"><button class="btn secondary-btn" data-back>Back</button></div>
      </div>`;
      $$("[data-back]", overlay).forEach((b) => (b.onclick = () => { step = "root"; draw(); }));
      $("[data-p='demo']", overlay).onclick = () => {
        saveSettings({ ...getSettings(), mode: { type: "demo", category: "personal" } });
        overlay.classList.add("hidden"); applyModeUI(currentRole); onDone?.();
      };
      $("[data-p='custom']", overlay).onclick = () => {
        $("#personalForm", overlay).classList.remove("hidden");
        $("#personalBack", overlay).classList.add("hidden");
      };
      $("#personalForm", overlay).onsubmit = (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const lockedRole = fd.get("lockedRole");
        const mode = { type: "personal", name: fd.get("name").trim(), age: fd.get("age"), role: fd.get("role").trim(), lockedRole };
        saveSettings({ ...getSettings(), mode });
        save("profile_" + lockedRole, { ...load("profile_" + lockedRole, {}), name: mode.name, age: mode.age, role: mode.role });
        overlay.classList.add("hidden");
        if (lockedRole !== currentRole) location.href = `../${lockedRole}/index.html`;
        else { applyModeUI(currentRole); onDone?.(); }
      };
    } else if (step === "professional") {
      const opts = ["Schools / Colleges", "Office / Companies", "Creative Agencies", "Events", "Demo"];
      overlay.innerHTML = `<div class="setup-card">
        <h2>Professional setup</h2>
        <p class="item-meta">Select your organization type. Only Demo lets you switch Leader/Follower.</p>
        <div class="choice-grid cols-3">${opts.map((o) => `<button class="choice-btn" data-pro="${esc(o)}">${esc(o)}</button>`).join("")}</div>
        <div class="form-row hidden" id="proRoleRow">
          <label>Select your assigned role (locked after setup)
            <select id="proLockedRole"><option value="leader">Leader / Manager</option><option value="follower">Follower / Member</option></select>
          </label>
          <button class="btn primary-btn" id="proConfirm" style="margin-top:8px;align-self:flex-start">Continue</button>
        </div>
        <button class="btn secondary-btn" data-back style="align-self:flex-start">Back</button>
      </div>`;
      $("[data-back]", overlay).onclick = () => { step = "root"; draw(); };
      $$("[data-pro]", overlay).forEach((b) => (b.onclick = () => {
        pickedType = b.dataset.pro;
        if (pickedType === "Demo") {
          saveSettings({ ...getSettings(), mode: { type: "demo", category: "professional" } });
          overlay.classList.add("hidden"); applyModeUI(currentRole); onDone?.();
        } else {
          $$("[data-pro]", overlay).forEach((x) => x.classList.toggle("selected", x === b));
          $("#proRoleRow", overlay).classList.remove("hidden");
        }
      }));
      $("#proConfirm", overlay).onclick = () => {
        const lockedRole = $("#proLockedRole", overlay).value;
        saveSettings({ ...getSettings(), mode: { type: "professional", subType: pickedType, lockedRole } });
        overlay.classList.add("hidden");
        if (lockedRole !== currentRole) location.href = `../${lockedRole}/index.html`;
        else { applyModeUI(currentRole); onDone?.(); }
      };
    }
  };
  draw();
}

/* Editable individual profile modal (picture, name, age, role/details) */
function openOwnProfileModal(key, fallbackName, onSaved) {
  const cur = load(key, { name: fallbackName, age: "", role: "", bio: "", pic: "" });
  let picData = cur.pic || "";
  const d = modal("Edit my profile", `<form id="myProfForm">
    <div class="profile-head" style="margin-bottom:16px">
      <div id="picPreview">${avatarHtml({ ...cur, pic: picData }, true)}</div>
      <div class="form-row" style="margin:0;flex:1"><label>Profile picture<input type="file" accept="image/*" id="picInput"></label></div>
    </div>
    <div class="form-grid">
      <div class="form-row"><label>Name<input name="name" required value="${esc(cur.name)}"></label></div>
      <div class="form-row"><label>Age<input type="number" name="age" min="5" max="120" value="${esc(cur.age)}"></label></div>
    </div>
    <div class="form-row"><label>Role<input name="role" value="${esc(cur.role)}" placeholder="e.g. Manager, Student, Developer"></label></div>
    <div class="form-row"><label>Details / Bio<textarea name="bio" rows="3">${esc(cur.bio)}</textarea></label></div>
  </form>`, `<button class="btn primary-btn" form="myProfForm">Save profile</button>`);
  $("#picInput", d).onchange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => { picData = reader.result; $("#picPreview", d).innerHTML = avatarHtml({ name: cur.name, pic: picData }, true); };
    reader.readAsDataURL(file);
  };
  $("#myProfForm", d).onsubmit = (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const updated = { name: fd.get("name").trim(), age: fd.get("age"), role: fd.get("role").trim(), bio: fd.get("bio").trim(), pic: picData };
    save(key, updated);
    d.close();
    toast("Profile updated.");
    onSaved?.(updated);
  };
}

/* Attachments in IndexedDB */
const db = new Promise((res, rej) => {
  const r = indexedDB.open("taskapp", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("files");
  r.onsuccess = () => res(r.result);
  r.onerror = () => rej(r.error);
});
async function idb(mode, run) {
  const tx = (await db).transaction("files", mode);
  const req = run(tx.objectStore("files"));
  return new Promise((res, rej) => { tx.oncomplete = () => res(req.result); tx.onerror = tx.onabort = () => rej(tx.error); });
}
const size = (n) => n < 1048576 ? (n / 1024).toFixed(1) + " KB" : (n / 1048576).toFixed(1) + " MB";
async function storeFiles(list) {
  for (const f of list) if (f.blob) { await idb("readwrite", (s) => s.put(f.blob, f.id)); delete f.blob; }
  return list;
}
const getBlob = async (f) => f.blob || (f.dataUrl ? (await fetch(f.dataUrl)).blob() : idb("readonly", (s) => s.get(f.id)));

function showFiles(ul, files, onRemove) {
  ul.innerHTML = files.length ? "" : (onRemove ? "" : "<li>No attachments.</li>");
  files.forEach((f, i) => {
    const li = document.createElement("li");
    li.innerHTML = `<span>${esc(f.name)} <span class="item-meta">${esc(f.size)}</span></span><span class="tags">
      <button type="button" class="btn secondary-btn small-btn">Preview</button>
      ${onRemove ? '<button type="button" class="btn secondary-btn small-btn">Remove</button>' : ""}</span>`;
    const [view, remove] = $$("button", li);
    view.onclick = () => preview(f);
    if (remove) remove.onclick = () => onRemove(i);
    ul.append(li);
  });
}

function dropzone(root, files) {
  root.innerHTML = `<div class="file-dropzone" tabindex="0"><input type="file" multiple hidden><div class="file-dropzone-text"><strong>Choose files</strong> or drop them here</div></div><ul class="file-list"></ul>`;
  const zone = $(".file-dropzone", root), input = $("input", root);
  const draw = () => showFiles($("ul", root), files, (i) => { files.splice(i, 1); draw(); });
  const add = (list) => {
    for (const blob of list) files.push({ id: crypto.randomUUID(), name: blob.name, type: blob.type, size: size(blob.size), blob });
    draw();
  };
  zone.onclick = (e) => { if (e.target !== input) input.click(); };
  zone.onkeydown = (e) => { if (e.key === "Enter") input.click(); };
  input.onchange = () => { add(input.files); input.value = ""; };
  zone.ondragover = (e) => { e.preventDefault(); zone.classList.add("dragover"); };
  zone.ondragleave = () => zone.classList.remove("dragover");
  zone.ondrop = (e) => { e.preventDefault(); zone.classList.remove("dragover"); add(e.dataTransfer.files); };
  draw();
}

async function officeText(blob, ext) {
  const buf = await blob.arrayBuffer(), v = new DataView(buf), parts = {};
  let end = buf.byteLength - 22;
  while (end >= 0 && v.getUint32(end, true) !== 0x06054b50) end--;
  let p = v.getUint32(end + 16, true);
  for (let n = v.getUint16(end + 10, true); n > 0; n--) {
    const len = v.getUint16(p + 28, true), local = v.getUint32(p + 42, true);
    const name = new TextDecoder().decode(new Uint8Array(buf, p + 46, len));
    const start = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
    parts[name] = { method: v.getUint16(p + 10, true), data: buf.slice(start, start + v.getUint32(p + 20, true)) };
    p += 46 + len + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  const xml = async (name) => {
    const e = parts[name];
    const stream = new Blob([e.data]).stream();
    const text = await new Response(e.method ? stream.pipeThrough(new DecompressionStream("deflate-raw")) : stream).text();
    return new DOMParser().parseFromString(text, "application/xml");
  };
  const all = (node, tag) => [...node.getElementsByTagNameNS("*", tag)];
  const join = (node) => all(node, "t").map((t) => t.textContent).join("");
  if (ext === "docx") return all(await xml("word/document.xml"), "p").map(join).join("\n");
  const pick = (re) => Object.keys(parts).filter((n) => re.test(n)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const out = [];
  if (ext === "pptx") {
    for (const [i, n] of pick(/slides\/slide\d+\.xml$/).entries()) out.push(`Slide ${i + 1}\n` + all(await xml(n), "p").map(join).join("\n"));
  } else {
    const shared = parts["xl/sharedStrings.xml"] ? all(await xml("xl/sharedStrings.xml"), "si").map(join) : [];
    for (const [i, n] of pick(/worksheets\/sheet\d+\.xml$/).entries()) {
      const lines = all(await xml(n), "row").map((r) => all(r, "c").map((c) => {
        const val = all(c, "v")[0]?.textContent ?? join(c);
        return c.getAttribute("t") === "s" ? shared[val] : val;
      }).join("  |  "));
      out.push(`Sheet ${i + 1}\n` + lines.join("\n"));
    }
  }
  return out.join("\n\n");
}

async function preview(file) {
  const d = modal(file.name, "<p>Loading…</p>", '<a class="btn primary-btn" data-dl>Download</a>', "preview-box");
  const body = $(".modal-body", d);
  try {
    const blob = await getBlob(file);
    const ext = file.name.split(".").pop().toLowerCase();
    const url = URL.createObjectURL(ext === "pdf" ? new Blob([blob], { type: "application/pdf" }) : blob);
    d.addEventListener("close", () => URL.revokeObjectURL(url));
    Object.assign($("[data-dl]", d), { href: url, download: file.name });
    if (/^(png|jpe?g|gif|webp|bmp|svg)$/.test(ext)) body.innerHTML = `<img src="${url}" alt="${esc(file.name)}">`;
    else if (ext === "pdf") body.innerHTML = `<iframe src="${url}" title="${esc(file.name)}"></iframe>`;
    else if (/^(mp4|webm|mov)$/.test(ext)) body.innerHTML = `<video src="${url}" controls></video>`;
    else if (/^(mp3|wav|ogg|m4a)$/.test(ext)) body.innerHTML = `<audio src="${url}" controls></audio>`;
    else {
      let text = null;
      if (/^(docx|xlsx|pptx)$/.test(ext)) text = await officeText(blob, ext);
      else if (/^(txt|csv|md|json|log|html|css|js|py|java|c|cpp|xml)$/.test(ext)) text = await blob.text();
      if (text === null) body.innerHTML = "<p>No preview for this file type. Use Download to open it.</p>";
      else { body.innerHTML = "<pre></pre>"; $("pre", body).textContent = text.slice(0, 100000) || "This file has no text."; }
    }
  } catch {
    body.innerHTML = "<p>This file could not be previewed.</p>";
  }
}

function viewImage(src, title = "Image preview") {
  modal(title, `<img src="${src}" alt="${esc(title)}" style="max-width:100%;display:block;margin:auto;border-radius:8px;">`);
}

function setupPages(render) {
  $$(".nav-btn").forEach((b) => (b.onclick = () => {
    $$(".nav-btn").forEach((x) => x.classList.toggle("active", x === b));
    $$(".page").forEach((p) => p.classList.toggle("active", p.id === b.dataset.page));
    const titleEl = b.childNodes[0].textContent.trim();
    $("#pageTitle").textContent = titleEl;
  }));
  window.addEventListener("storage", render);
  render();
}

/* ===== leader ===== */
function taskForm(task, preselectedId = null, preselectedTeam = null) {
  const people = load("students");
  const teams = load("teams");
  const defaultAssign = preselectedId ? [preselectedId]
    : preselectedTeam ? [...(teams.find((tm) => tm.id === preselectedTeam)?.members || [])]
    : "all";
  const t = task || {
    priority: "Medium", assignedTo: defaultAssign, checklist: [], files: [],
    minChecklist: 0, dueChangeCount: 0, sequential: false, dueTime: "18:00", instructions: "",
    memberDueDates: {}, memberDueTimes: {}, memberDueChanges: {}
  };
  const files = [...(t.files || [])];
  const checks = (t.checklist || []).map((c) => typeof c === "string" ? { text: c, assignedTo: "all", pic: "" } : { ...c });
  const options = people.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join("");
  const assignModeVal = t.assignedTo === "all" ? "all" : (t.assignedTo === "none" ? "none" : "selected");

  const d = modal(task ? `Edit task: ${t.title}` : "Create task", `<form id="taskForm">
    <div class="form-row"><label>Title<input name="title" required value="${esc(t.title)}"></label></div>
    <div class="form-grid cols-3">
      <div class="form-row"><label>Due date<input type="date" name="dueDate" required value="${t.dueDate || ""}"></label></div>
      <div class="form-row"><label>Due time<input type="time" name="dueTime" value="${t.dueTime || "18:00"}"></label></div>
      <div class="form-row"><label>Priority<select name="priority">${["High", "Medium", "Low"].map((p) => `<option ${p === (t.priority || "Medium") ? "selected" : ""}>${p}</option>`).join("")}</select></label></div>
    </div>
    <div class="form-row"><label>Description<textarea name="desc" rows="2" required>${esc(t.desc)}</textarea></label></div>
    <div class="form-row"><label>Instructions / Remarks to employee<textarea name="instructions" rows="2" placeholder="Optional guidance or remarks for followers">${esc(t.instructions || "")}</textarea></label></div>
    <div class="form-row">
      <label>Assign overall task to</label>
      <div class="assign-options">
        <label><input type="radio" name="assignMode" value="all" ${assignModeVal === "all" ? "checked" : ""}> All followers</label>
        <label><input type="radio" name="assignMode" value="selected" ${assignModeVal === "selected" ? "checked" : ""}> Selected followers</label>
        <label><input type="radio" name="assignMode" value="none" ${assignModeVal === "none" ? "checked" : ""}> None</label>
      </div>
      <select name="who" multiple size="4" id="whoSelect" class="${assignModeVal === "selected" ? "" : "hidden"}">${options}</select>
    </div>
    <div class="form-row">
      <label>Dependency</label>
      <div class="assign-options">
        <label><input type="radio" name="depMode" value="parallel" ${!t.sequential ? "checked" : ""}> All at a time (Parallel)</label>
        <label><input type="radio" name="depMode" value="sequential" ${t.sequential ? "checked" : ""}> One at a time (Sequential)</label>
      </div>
    </div>
    <div class="form-row"><label>Checklist (with optional picture)</label>
      <div class="checklist-input-row">
        <input type="text" data-text placeholder="Checklist item">
        <select data-for><option value="all">All</option>${options}</select>
        <input type="file" accept="image/*" data-check-pic style="max-width:170px;font-size:12px">
        <button type="button" class="btn secondary-btn" data-add>Add</button>
      </div>
      <ul class="checklist-preview"></ul>
    </div>
    <div class="form-row"><label>Minimum items to tick<input type="number" name="min" min="0" value="${t.minChecklist || 0}"></label></div>
    <div class="form-row"><label>Attachments (any files)</label><div data-files></div></div></form>`,
    `<button class="btn primary-btn" form="taskForm">${task ? "Update existing task" : "Send task"}</button>`);

  const form = $("form", d), who = form.elements.who;
  $$("input[name='assignMode']", d).forEach((r) => (r.onchange = () => {
    who.classList.toggle("hidden", !(r.value === "selected" && r.checked));
  }));
  if (Array.isArray(t.assignedTo)) {
    [...who.options].forEach((o) => (o.selected = t.assignedTo.includes(o.value)));
  }

  let pendingCheckPic = "";
  $("[data-check-pic]", d).onchange = (e) => {
    const file = e.target.files[0];
    if (!file) { pendingCheckPic = ""; return; }
    const reader = new FileReader();
    reader.onload = () => { pendingCheckPic = reader.result; };
    reader.readAsDataURL(file);
  };

  const drawChecks = () => {
    $(".checklist-preview", d).innerHTML = checks.map((c, i) => `<li>
      <span class="tags">${c.pic ? `<img src="${c.pic}" class="check-thumb" data-img="${i}" alt="pic">` : ""}
      <span>${esc(c.text)} <span class="item-meta">(${esc(people.find((p) => p.id === c.assignedTo)?.name || "All")})</span></span></span>
      <button type="button" class="btn secondary-btn small-btn" data-i="${i}">Remove</button></li>`).join("");
    $$("[data-i]", d).forEach((b) => (b.onclick = () => { checks.splice(b.dataset.i, 1); drawChecks(); }));
    $$("[data-img]", d).forEach((img) => (img.onclick = () => viewImage(checks[img.dataset.img].pic, checks[img.dataset.img].text)));
  };
  const addCheck = () => {
    const input = $("[data-text]", d);
    if (input.value.trim()) {
      checks.push({ text: input.value.trim(), assignedTo: $("[data-for]", d).value, pic: pendingCheckPic });
      input.value = ""; pendingCheckPic = ""; $("[data-check-pic]", d).value = "";
      drawChecks();
    }
  };
  $("[data-add]", d).onclick = addCheck;
  $("[data-text]", d).onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); addCheck(); } };
  drawChecks();
  dropzone($("[data-files]", d), files);

  form.onsubmit = async (e) => {
    e.preventDefault();
    const mode = form.elements.assignMode.value;
    const ids = mode === "all" ? "all" : (mode === "none" ? "none" : [...who.selectedOptions].map((o) => o.value));
    if (mode === "selected" && !ids.length) return toast("Select at least one follower.");
    try { await storeFiles(files); } catch { return toast("Could not save the files. Check free space."); }
    const newDue = form.elements.dueDate.value;
    const newTime = form.elements.dueTime.value;
    const dueChanged = task && (task.dueDate !== newDue || (task.dueTime || "") !== (newTime || ""));
    const dueChangeCount = (t.dueChangeCount || 0) + (dueChanged ? 1 : 0);
    const data = {
      ...t, id: t.id || "T" + Date.now(), title: form.elements.title.value.trim(),
      desc: form.elements.desc.value.trim(), instructions: form.elements.instructions.value.trim(),
      dueDate: newDue, dueTime: newTime, priority: form.elements.priority.value,
      assignedTo: ids, checklist: checks, minChecklist: Number(form.elements.min.value),
      files, sequential: form.elements.depMode.value === "sequential", dueChangeCount,
      createdAt: t.createdAt || today()
    };
    const tasks = load("tasks"), i = tasks.findIndex((x) => x.id === data.id);
    i < 0 ? tasks.unshift(data) : (tasks[i] = data);
    save("tasks", tasks);
    save("submissions", load("submissions").map((s) => s.taskId === data.id ? { ...s, taskTitle: data.title } : s));
    d.close(); render(); toast(task ? "Task updated." : "Task sent.");
  };
}

function taskDetail(id) {
  const t = load("tasks").find((x) => x.id === id);
  if (!t) return;
  const people = load("students"), subs = load("submissions");
  const pct = completionPercent(t, subs, people);
  const names = t.assignedTo === "all" ? "All followers"
    : t.assignedTo === "none" ? "None"
    : people.filter((p) => isFor(t, p.id)).map((p) => p.name).join(", ") || "None";
  const dueMeta = t.dueChangeCount ? ` · Changed ${t.dueChangeCount} time${t.dueChangeCount > 1 ? "s" : ""}` : " · Not changed";
  const d = modal(t.title, `<div class="detail-box">
    <p>${esc(t.desc)}</p>
    <p><strong>Assigned to:</strong> ${esc(names)}</p>
    <p><strong>Due:</strong> ${niceDateTime(t.dueDate, t.dueTime)}${dueMeta}</p>
    <p><strong>Completion:</strong> ${pct}%</p>
    <p><strong>Dependency:</strong> ${t.sequential ? "One at a time (Sequential)" : "All at a time (Parallel)"}</p>
    <p>${prio(t)}</p>
    ${t.instructions ? `<div class="instruction-box"><strong>Instructions / Remarks:</strong> ${esc(t.instructions)}</div>` : ""}
    </div>
    <div class="detail-box"><strong>Checklist</strong>
      <ul class="checklist-preview" style="margin-top:8px">${t.checklist.map((c, i) => `<li><span class="tags">${c.pic ? `<img src="${c.pic}" class="check-thumb" data-cimg="${i}" alt="pic">` : ""}${esc(c.text ?? c)}</span></li>`).join("") || "<li>No items.</li>"}</ul>
    </div>
    <div class="form-row"><label>Attachments</label><ul class="file-list"></ul></div>`,
    '<button class="btn danger-btn" data-del>Delete</button><button class="btn primary-btn" data-edit>Edit existing task</button>');
  showFiles($(".file-list", d), t.files || []);
  $$("[data-cimg]", d).forEach((img) => (img.onclick = () => viewImage(t.checklist[img.dataset.cimg].pic, t.checklist[img.dataset.cimg].text)));
  $("[data-edit]", d).onclick = () => { d.close(); taskForm(t); };
  $("[data-del]", d).onclick = () => {
    if (!confirm(`Delete "${t.title}" and its submissions?`)) return;
    save("tasks", load("tasks").filter((x) => x.id !== id));
    save("submissions", load("submissions").filter((s) => s.taskId !== id));
    d.close(); render(); toast("Task deleted.");
  };
}

function review(id) {
  const s = load("submissions").find((x) => x.id === id);
  const task = load("tasks").find((t) => t.id === s.taskId);
  const dueStatus = getDueLabel(s, task?.dueDate);
  const completedStamp = s.completedAtTime ? `${s.submittedAt}, ${s.completedAtTime}` : s.submittedAt;
  const d = modal("Review submission", `<div class="detail-box">
    <p><strong>Employee:</strong> ${esc(s.studentName)}</p>
    <p><strong>Task:</strong> ${esc(s.taskTitle)}</p>
    <p><strong>Completed:</strong> ${esc(completedStamp)} ${dueStatus ? badge(dueStatus) : ""}</p>
    <p><strong>Note:</strong> ${esc(s.note || "-")}</p>
    ${s.checked?.length ? `<p><strong>Ticked:</strong> ${esc(s.checked.join(", "))}</p>` : ""}</div>
    <div class="form-row"><label>Submitted files</label><ul class="file-list"></ul></div>
    <div class="form-grid"><div class="form-row"><label>Mark (0–100)<input type="number" data-mark min="0" max="100" value="${s.mark ?? ""}"></label></div>
    <div class="form-row"><label>Instruction / Remark to employee<input data-remark value="${esc(s.remark)}"></label></div></div>`,
    '<button class="btn secondary-btn" data-return>Return for changes</button><button class="btn primary-btn" data-verify>Verify</button>');
  showFiles($(".file-list", d), s.files || []);
  const finish = (status) => {
    const input = $("[data-mark]", d), remark = $("[data-remark]", d).value.trim();
    if (status === "Verified" && (input.value === "" || !input.checkValidity())) return toast("Enter a mark from 0 to 100.");
    if (status === "Returned" && !remark) return toast("Add a remark saying what to change.");
    save("submissions", load("submissions").map((x) => x.id === id ? { ...x, status, remark, mark: status === "Verified" ? Number(input.value) : null, verifiedBy: "Leader" } : x));
    d.close(); render(); toast(status === "Verified" ? "Submission verified." : "Returned to follower.");
  };
  $("[data-verify]", d).onclick = () => finish("Verified");
  $("[data-return]", d).onclick = () => finish("Returned");
}

function profile(id) {
  const person = load("students").find((p) => p.id === id);
  if (!person) return;
  const tasks = load("tasks").filter((t) => isFor(t, id)).sort((a, b) => (getPersonDue(a, id) || "9").localeCompare(getPersonDue(b, id) || "9"));
  const subs = load("submissions").filter((s) => s.studentId === id);
  const done = tasks.filter((t) => subs.some((s) => s.taskId === t.id && s.status !== "Returned")).length;

  const cards = tasks.map((t, idx) => {
    const s = subs.find((x) => x.taskId === t.id);
    const isCompleted = s && s.status !== "Returned";
    const statusLabel = isCompleted ? "Completed" : "In Progress";
    const personDue = getPersonDue(t, id);
    const personTime = getPersonDueTime(t, id);
    const pChanges = (t.memberDueChanges && t.memberDueChanges[id]) || 0;
    const changedText = pChanges ? badge("changed", `Personal due changed (${pChanges}×)`) : badge("to do", "Personal due unchanged");
    const overdueTag = (!isCompleted && personDue && dueTimestamp({ dueDate: personDue, dueTime: personTime }) < Date.now()) ? badge("missed", "Overdue") : "";

    return `<div class="profile-task-card" data-id="${t.id}">
      <div class="profile-task-header">
        <strong>Task ${idx + 1}: ${esc(t.title)}</strong>
        <div class="tags">${prio(t)}${badge(statusLabel)}${changedText}${overdueTag}</div>
      </div>
      <div class="item-meta">Personal due for ${esc(person.name)}: ${niceDateTime(personDue, personTime)} (Overall task due: ${niceDateTime(t.dueDate, t.dueTime)})</div>
      <div class="inline-edit-row">
        <div class="field"><label>Personal due date</label><input type="date" data-due value="${personDue}"></div>
        <div class="field"><label>Personal due time</label><input type="time" data-time value="${personTime || "18:00"}"></div>
        <div class="field"><label>Task name</label><input data-title value="${esc(t.title)}"></div>
        <button class="btn primary-btn" data-save>Update for ${esc(person.name)}</button>
      </div>
    </div>`;
  }).join("") || empty("No tasks assigned.");

  const d = modal(`${person.name} (${id})`, `
    <div class="detail-box profile-head" style="justify-content:space-between;flex-wrap:wrap">
      <div class="profile-head">
        ${avatarHtml(person, true)}
        <div>
          <p><strong>${esc(person.name)}</strong> ${person.age ? `· Age ${esc(person.age)}` : ""} ${person.role ? `· ${esc(person.role)}` : ""}</p>
          <p class="item-meta">${done} of ${tasks.length} tasks completed · ${tasks.length - done} pending</p>
          ${person.bio ? `<p class="item-meta">${esc(person.bio)}</p>` : ""}
        </div>
      </div>
      <button class="btn primary-btn small-btn" data-new-for>+ Create new task</button>
    </div>${cards}`, '<button class="btn danger-btn" data-remove>Remove follower</button>');

  $("[data-new-for]", d).onclick = () => { d.close(); taskForm(null, id); };

  $$(".profile-task-card", d).forEach((card) => ($("[data-save]", card).onclick = () => {
    const tid = card.dataset.id;
    const newTitle = $("[data-title]", card).value.trim();
    const newDue = $("[data-due]", card).value;
    const newTime = $("[data-time]", card).value;
    save("tasks", load("tasks").map((t) => {
      if (t.id !== tid) return t;
      const oldDue = getPersonDue(t, id);
      const oldTime = getPersonDueTime(t, id);
      const changed = (oldDue && oldDue !== newDue) || ((oldTime || "") !== (newTime || ""));
      const memberDueDates = { ...(t.memberDueDates || {}), [id]: newDue };
      const memberDueTimes = { ...(t.memberDueTimes || {}), [id]: newTime };
      const memberDueChanges = { ...(t.memberDueChanges || {}), [id]: ((t.memberDueChanges && t.memberDueChanges[id]) || 0) + (changed ? 1 : 0) };
      return { ...t, title: newTitle || t.title, memberDueDates, memberDueTimes, memberDueChanges };
    }));
    save("submissions", load("submissions").map((s) => (s.taskId === tid && s.studentId === id) ? { ...s, taskTitle: newTitle || s.taskTitle, dueDate: newDue } : s));
    d.close(); render(); profile(id); toast(`Updated deadline for ${person.name}.`);
  }));

  $("[data-remove]", d).onclick = () => {
    if (!confirm(`Remove ${person.name} and their submissions?`)) return;
    save("students", load("students").filter((p) => p.id !== id));
    save("submissions", load("submissions").filter((s) => s.studentId !== id));
    save("tasks", load("tasks").map((t) => Array.isArray(t.assignedTo) ? { ...t, assignedTo: t.assignedTo.filter((x) => x !== id) } : t));
    d.close(); render(); toast("Follower removed.");
  };
}

function teamForm() {
  const people = load("students");
  const d = modal("Create team / group", `<form id="teamForm">
    <div class="form-row"><label>Team / Group name<input name="name" required placeholder="e.g. Design Team, Batch A"></label></div>
    <div class="form-row"><label>Select members</label>
      <div style="display:flex;flex-direction:column;gap:6px;margin-top:4px">
        ${people.map((p) => `<label class="inline-check"><input type="checkbox" name="members" value="${p.id}"> ${esc(p.name)}</label>`).join("") || "<span class='item-meta'>No followers yet.</span>"}
      </div>
    </div>
  </form>`, `<button class="btn primary-btn" form="teamForm">Create team</button>`);
  $("#teamForm", d).onsubmit = (e) => {
    e.preventDefault();
    const name = e.target.elements.name.value.trim();
    const members = $$("input[name='members']:checked", d).map((c) => c.value);
    if (!name || !members.length) return toast("Enter a name and select at least one member.");
    save("teams", [...load("teams"), { id: "TM" + Date.now(), name, members }]);
    d.close(); render(); toast("Team created.");
  };
}

function renderTeams() {
  const teams = load("teams"), people = load("students");
  const grid = $("#teamsGrid");
  grid.innerHTML = teams.map((tm) => {
    const names = tm.members.map((id) => people.find((p) => p.id === id)?.name).filter(Boolean).join(", ");
    return `<div class="team-card">
      <div class="profile-task-header"><strong>${esc(tm.name)}</strong><span class="status-badge" data-status="medium">${tm.members.length} members</span></div>
      <div class="item-meta">${esc(names || "No members")}</div>
      <div class="tags" style="margin-top:4px">
        <button class="btn primary-btn small-btn" data-team-task="${tm.id}">Assign task</button>
        <button class="btn secondary-btn small-btn" data-team-del="${tm.id}">Remove</button>
      </div>
    </div>`;
  }).join("") || `<div class="item-meta" style="padding:8px 16px">No teams yet. Click "Create team / group" to organize followers.</div>`;
  $$("[data-team-task]", grid).forEach((b) => (b.onclick = () => taskForm(null, null, b.dataset.teamTask)));
  $$("[data-team-del]", grid).forEach((b) => (b.onclick = () => {
    save("teams", load("teams").filter((tm) => tm.id !== b.dataset.teamDel));
    render(); toast("Team removed.");
  }));
}

function getReminders(tasks, subs, people) {
  const now = Date.now(), tmr = tomorrow();
  const list = [];
  tasks.forEach((t) => {
    const assigned = people.filter((p) => isFor(t, p.id));
    if (!assigned.length) return;
    const done = assigned.filter((p) => subs.some((s) => s.taskId === t.id && s.studentId === p.id && s.status !== "Returned")).length;
    if (done >= assigned.length) return;

    const ts = dueTimestamp(t);
    const hrsLeft = ts ? (ts - now) / 3600000 : null;
    if (hrsLeft !== null && hrsLeft > 0 && hrsLeft <= 1) list.push({ t, label: "1h left", msg: `Less than 1 hour left! ${done}/${assigned.length} completed. Take action.` });
    else if (hrsLeft !== null && hrsLeft > 1 && hrsLeft <= 2) list.push({ t, label: "2h left", msg: `Less than 2 hours left! ${done}/${assigned.length} completed. Take action.` });
    else if (hrsLeft !== null && hrsLeft > 2 && hrsLeft <= 4) list.push({ t, label: "4h left", msg: `Less than 4 hours left! ${done}/${assigned.length} completed. Take action.` });
    else if (hrsLeft !== null && hrsLeft > 4 && hrsLeft <= 6) list.push({ t, label: "6h left", msg: `Less than 6 hours left! ${done}/${assigned.length} completed. Take action.` });
    else if (t.dueDate === tmr) list.push({ t, label: "Due tomorrow", msg: `Due tomorrow and not completed yet today (${done}/${assigned.length}). Take action.` });
  });
  return list;
}

function renderReminders(tasks, subs, people) {
  const list = getReminders(tasks, subs, people);
  const cnt = $("#remCount");
  cnt.textContent = list.length;
  cnt.classList.toggle("hidden", list.length === 0);

  $("#remindersList").innerHTML = list.map((r) =>
    row(`data-task="${r.t.id}"`, r.t.title, `Due ${niceDateTime(r.t.dueDate, r.t.dueTime)} · ${r.msg}`, prio(r.t) + badge(r.label))
  ).join("") || empty("All deadlines are currently under control.");
}

function renderWorkload(tasks, subs, people) {
  const grid = $("#workloadGrid");
  const rows = people.map((p) => {
    const assigned = tasks.filter((t) => isFor(t, p.id));
    const pending = assigned.filter((t) => !subs.some((s) => s.taskId === t.id && s.studentId === p.id && s.status !== "Returned"));
    const earliest = pending.map((t) => getPersonDue(t, p.id)).filter(Boolean).sort()[0];
    const daysLeft = earliest ? Math.max(0, daysBetween(today(), earliest)) : null;
    let status = "On Track", cls = "";
    if (pending.length > 0 && daysLeft !== null) {
      if (daysLeft === 0 || pending.length > daysLeft + 1) { status = "Overloaded"; cls = "overloaded"; }
      else if (pending.length >= daysLeft) { status = "Tight"; cls = "tight"; }
    }
    return { p, pending, count: pending.length, completed: assigned.length - pending.length, earliest, daysLeft, status, cls };
  }).sort((a, b) => b.count - a.count);

  const maxCount = Math.max(1, ...rows.map((r) => r.count));
  grid.innerHTML = rows.map((r) => {
    const pendingPreview = r.pending.slice(0, 3).map((t) =>
      `<div class="item-meta">• ${esc(t.title)} (Due ${esc(niceDateTime(getPersonDue(t, r.p.id), getPersonDueTime(t, r.p.id)))})</div>`
    ).join("");
    return `<div class="workload-card ${r.cls}" tabindex="0" data-worker="${r.p.id}">
      <div class="profile-task-header">
        <div class="profile-head">${avatarHtml(r.p)}<strong>${esc(r.p.name)}</strong></div>
        ${badge(r.status)}
      </div>
      <div class="item-meta"><strong>${r.count}</strong> pending · <strong>${r.completed}</strong> completed</div>
      <div class="workload-bar"><div style="width:${Math.round((r.count / maxCount) * 100)}%"></div></div>
      ${pendingPreview || `<div class="item-meta">No pending tasks</div>`}
      <div class="item-meta" style="color:var(--primary);font-weight:600">Open worker tasks &rarr;</div>
    </div>`;
  }).join("") || empty("No followers yet.");

  $$("[data-worker]", grid).forEach((card) => (card.onclick = () => profile(card.dataset.worker)));
}

function render() {
  applyModeUI("leader");
  const tasks = load("tasks"), subs = load("submissions"), people = load("students");

  renderReminders(tasks, subs, people);
  renderTeams();

  const stats = [tasks.length, subs.length, subs.filter((s) => s.status === "Verified").length, people.length];
  $$(".stat-value").forEach((el, i) => (el.textContent = stats[i]));

  const q = $("#search").value.toLowerCase(), p = $("#priority").value;
  const shown = tasks.filter((t) => t.title.toLowerCase().includes(q) && (!p || (t.priority || "Medium") === p))
    .sort((a, b) => (a.dueDate || "9").localeCompare(b.dueDate || "9"));

  const html = (list) => list.map((t) => {
    const total = people.filter((x) => isFor(t, x.id)).length;
    const done = subs.filter((s) => s.taskId === t.id && s.status !== "Returned").length;
    const pct = completionPercent(t, subs, people);
    const late = t.dueDate && dueTimestamp(t) < Date.now() && done < total;
    const dep = t.sequential ? badge("to do", "One at a time") : badge("to do", "Parallel");
    const checkCount = (t.checklist || []).length;
    return `<div class="submission-card" tabindex="0" data-task="${t.id}">
      <div style="flex:1;min-width:220px">
        <strong>${esc(t.title)}</strong>
        <div class="item-meta">Due ${esc(niceDateTime(t.dueDate, t.dueTime))} · ${checkCount} checklist item(s) · ${done}/${total} submitted</div>
        <div style="margin-top:6px">${progressBar(pct)}</div>
      </div>
      <div class="tags">
        ${prio(t)}${dep}${late ? badge("missed", "Overdue") : ""}
        <button type="button" class="btn secondary-btn small-btn" data-edit-task="${t.id}">Edit</button>
      </div>
    </div>`;
  }).join("");

  $("#recent").innerHTML = html(shown) || empty("No matching tasks.");
  $("#board").innerHTML = html(tasks) || empty("No tasks yet.");

  // Task history ordered newest first: Person -> Task -> Completed status -> Attached files -> Mark -> Instruction/Remark
  const history = [...subs].sort((a, b) => (b.completedAtTs || 0) - (a.completedAtTs || 0));
  $("#subs").innerHTML = history.map((s) => {
    const task = tasks.find((t) => t.id === s.taskId);
    const isDone = s.status !== "Returned";
    const stamp = s.completedAtTime ? `${s.submittedAt}, ${s.completedAtTime}` : s.submittedAt;
    const filesHtml = (s.files || []).length
      ? s.files.map((f) => `<span class="file-chip">${esc(f.name)}</span>`).join("")
      : `<span class="item-meta">No files</span>`;
    const remarkText = s.remark || task?.instructions || "-";
    return `<div class="history-card" tabindex="0" data-sub="${s.id}">
      <div><div class="history-col-label">Employee</div><strong>${esc(s.studentName)}</strong></div>
      <div><div class="history-col-label">Task</div><strong>${esc(s.taskTitle)}</strong><div class="item-meta">${esc(stamp)}</div></div>
      <div><div class="history-col-label">Status</div>${badge(isDone ? "Completed" : "Not completed", isDone ? "Completed" : "Not completed")}</div>
      <div><div class="history-col-label">Attached files</div><div class="history-files">${filesHtml}</div></div>
      <div><div class="history-col-label">Mark</div><strong>${s.mark !== null && s.mark !== undefined ? `${s.mark}/100` : "-"}</strong></div>
      <div><div class="history-col-label">Instruction / Remark</div><span class="item-meta">${esc(remarkText)}</span></div>
    </div>`;
  }).join("") || empty("No task history yet.");

  $("#people").innerHTML = people.map((x) =>
    `<div class="student-card" tabindex="0" data-person="${x.id}">${avatarHtml(x)}<div><strong>${esc(x.name)}</strong><div class="student-id">${esc(x.role || x.id)}</div></div></div>`
  ).join("") || empty("No followers yet.");

  renderWorkload(tasks, subs, people);

  $$("[data-task]").forEach((el) => (el.onclick = (e) => {
    if (e.target.closest("[data-edit-task]")) return;
    taskDetail(el.dataset.task);
  }));
  $$("[data-edit-task]").forEach((btn) => (btn.onclick = (e) => {
    e.stopPropagation();
    const t = load("tasks").find((x) => x.id === btn.dataset.editTask);
    if (t) taskForm(t);
  }));
  $$("[data-sub]").forEach((el) => (el.onclick = () => review(el.dataset.sub)));
  $$("[data-person]").forEach((el) => (el.onclick = () => profile(el.dataset.person)));
}

$("#create").onclick = () => taskForm();
$("#createTeamBtn").onclick = () => teamForm();
$("#search").oninput = $("#priority").onchange = render;
$("#addPerson").onclick = () => {
  const name = prompt("Follower name")?.trim();
  if (!name) return;
  save("students", [...load("students"), { id: "S" + Date.now().toString().slice(-6), name, age: "", role: "Member", bio: "", pic: "" }]);
  render(); toast("Follower added.");
};
$("#editMyProfile").onclick = () => openOwnProfileModal("profile_leader", "Leader", () => toast("Leader profile saved."));
$("#changeModeBtn").onclick = () => openSetupOverlay("leader", render);

if (!getSettings().mode) openSetupOverlay("leader", render);
setupPages(render);
