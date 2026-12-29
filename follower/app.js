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

/* ===== follower ===== */
let me = load("students")[0]?.id, filter = "all";

function state(t, s) {
  if (s?.status === "Verified") return ["Verified", "completed"];
  if (s && s.status !== "Returned") return ["Completed", "completed"];
  const due = getPersonDue(t, me), tm = getPersonDueTime(t, me);
  const late = due && dueTimestamp({ dueDate: due, dueTime: tm }) < Date.now();
  if (s) return ["Returned", "pending"];
  return late ? ["Missed", "missed"] : ["To do", "pending"];
}

function getOrderedMine() {
  const subs = load("submissions").filter((s) => s.studentId === me);
  const list = load("tasks").filter((t) => me && isFor(t, me))
    .sort((a, b) => (getPersonDue(a, me) || "9").localeCompare(getPersonDue(b, me) || "9"));
  return list.map((t, idx) => {
    const sub = subs.find((s) => s.taskId === t.id);
    const st = state(t, sub);
    const prev = idx > 0 ? list[idx - 1] : null;
    const prevDone = !prev || subs.some((s) => s.taskId === prev.id && s.status !== "Returned");
    const locked = !!t.sequential && !prevDone && st[1] !== "completed";
    return { t, sub, st, locked, prevTitle: prev?.title };
  });
}

function openTask(id) {
  const item = getOrderedMine().find((x) => x.t.id === id);
  if (!item) return;
  if (item.locked) return toast(`Complete "${item.prevTitle}" first.`);

  const { t, sub: old, st } = item;
  const person = load("students").find((p) => p.id === me);
  const people = load("students"), subs = load("submissions");
  const pct = completionPercent(t, subs, people);
  const open = !old || old.status === "Returned";
  const checks = (t.checklist || []).filter((c) => !c.assignedTo || c.assignedTo === "all" || c.assignedTo === me);
  const myDue = getPersonDue(t, me), myTime = getPersonDueTime(t, me);

  const d = modal(t.title, `<div class="detail-box">
    <p>${esc(t.desc)}</p>
    <p><strong>Due:</strong> ${niceDateTime(myDue, myTime)}</p>
    <p><strong>Completion:</strong> ${pct}%</p>
    <p>${prio(t)} ${badge(st[0])}</p>
    ${t.instructions ? `<div class="instruction-box"><strong>Manager instructions:</strong> ${esc(t.instructions)}</div>` : ""}
    </div>
    <div class="form-row"><label>Task attachments</label><ul class="file-list" data-task-files></ul></div>
    ${old ? `<div class="detail-box"><p><strong>Submitted:</strong> ${esc(old.submittedAt)}${old.completedAtTime ? ", " + esc(old.completedAtTime) : ""}</p><p><strong>Mark:</strong> ${old.mark ?? "-"}</p><p><strong>Manager remark:</strong> ${esc(old.remark || "None")}</p><p><strong>Your note:</strong> ${esc(old.note || "-")}</p></div><div class="form-row"><label>Your files</label><ul class="file-list" data-my-files></ul></div>` : ""}
    <form id="submitForm">
    <div class="form-row"><label>Checklist${t.minChecklist ? ` (tick at least ${Math.min(t.minChecklist, checks.length)})` : ""}</label>
      <ul class="checklist-preview">${checks.map((c, i) => {
        const txt = c.text ?? c;
        return `<li><label><input type="checkbox" value="${esc(txt)}" ${old?.checked?.includes(txt) ? "checked" : ""} ${open ? "" : "disabled"}>
          ${c.pic ? `<img src="${c.pic}" class="check-thumb" data-cimg="${i}" alt="pic">` : ""}${esc(txt)}</label></li>`;
      }).join("") || "<li>No items.</li>"}</ul>
    </div>
    ${open ? `<div class="form-row"><label>Note<textarea name="note" rows="3">${esc(old?.note)}</textarea></label></div><div class="form-row"><label>Your attachments</label><div data-drop></div></div>` : ""}</form>`,
    open ? `<button class="btn primary-btn" form="submitForm">${old ? "Resubmit" : "Submit work"}</button>` : "");

  showFiles($("[data-task-files]", d), t.files || []);
  if (old) showFiles($("[data-my-files]", d), old.files || []);
  $$("[data-cimg]", d).forEach((img) => (img.onclick = (e) => {
    e.preventDefault();
    viewImage(checks[img.dataset.cimg].pic, checks[img.dataset.cimg].text);
  }));
  if (!open) return;

  const files = [...(old?.files || [])];
  dropzone($("[data-drop]", d), files);
  $("form", d).onsubmit = async (e) => {
    e.preventDefault();
    const checked = $$("input[type=checkbox]:checked", d).map((c) => c.value);
    const need = Math.min(t.minChecklist || 0, checks.length);
    if (checked.length < need) return toast(`Tick at least ${need} checklist item(s).`);
    try { await storeFiles(files); } catch { return toast("Could not save the files. Check free space."); }
    const iso = today(), tm = nowTime();
    const sub = {
      id: old?.id || "SUB" + Date.now(), taskId: id, taskTitle: t.title, studentId: me, studentName: person.name,
      note: e.target.elements.note.value.trim(), files, checked,
      submittedAt: nice(iso), completedAtTime: tm, completedAtISO: iso, completedAtTs: Date.now(), dueDate: myDue,
      status: "Pending", mark: null, remark: ""
    };
    save("submissions", [sub, ...load("submissions").filter((s) => s.id !== sub.id)]);
    d.close(); render(); toast("Work sent to the leader.");
  };
}

function render() {
  applyModeUI("follower");
  const people = load("students"), subs = load("submissions");
  if (!people.some((p) => p.id === me)) me = people[0]?.id;
  const curPerson = people.find((p) => p.id === me);
  $("#who").innerHTML = people.map((p) => `<option value="${p.id}" ${p.id === me ? "selected" : ""}>${esc(p.name)}</option>`).join("");
  $("#myAvatar").innerHTML = curPerson?.pic
    ? `<img src="${curPerson.pic}" alt="${esc(curPerson.name)}" class="avatar">`
    : esc(initials(curPerson?.name));

  const mine = getOrderedMine();
  const count = (g) => mine.filter((x) => x.st[1] === g).length;
  [mine.length, count("completed"), count("pending"), count("missed")].forEach((n, i) => ($$(".stat-value")[i].textContent = n));

  const html = (list) => list.map(({ t, st, locked }) => {
    const pct = completionPercent(t, subs, people);
    const myDue = getPersonDue(t, me), myTime = getPersonDueTime(t, me);
    return `<div class="submission-card ${locked ? "locked-card" : ""}" tabindex="0" data-task="${t.id}">
      <div style="flex:1;min-width:200px">
        <strong>${esc(t.title)}</strong>
        <div class="item-meta">Due ${esc(niceDateTime(myDue, myTime))} · ${(t.checklist || []).length} checklist item(s)${locked ? " · Locked until previous task is done" : ""}</div>
        <div style="margin-top:6px">${progressBar(pct)}</div>
      </div>
      <div class="tags">${prio(t)}${locked ? badge("locked", "Locked") : badge(st[0])}</div>
    </div>`;
  }).join("");

  $("#recent").innerHTML = html(mine) || empty("No tasks assigned yet.");
  const q = $("#search").value.toLowerCase();
  $("#mine").innerHTML = html(mine.filter((x) => (filter === "all" || x.st[1] === filter) && x.t.title.toLowerCase().includes(q))) || empty("No matching tasks.");
  $$("[data-task]").forEach((el) => (el.onclick = () => openTask(el.dataset.task)));
}

$("#who").onchange = (e) => { me = e.target.value; render(); };
$("#search").oninput = render;
$$(".tab-btn").forEach((b) => (b.onclick = () => {
  filter = b.dataset.filter;
  $$(".tab-btn").forEach((x) => x.classList.toggle("active", x === b));
  render();
}));
$("#editMyProfile").onclick = () => {
  const person = load("students").find((p) => p.id === me);
  if (!person) return;
  openOwnProfileModal("tmp_prof_" + me, person.name, (updated) => {
    save("students", load("students").map((p) => p.id === me ? { ...p, ...updated } : p));
    render();
  });
};
$("#changeModeBtn").onclick = () => openSetupOverlay("follower", render);

if (!getSettings().mode) openSetupOverlay("follower", render);
setupPages(render);
