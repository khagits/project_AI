/* Local Website • 5 modules
   - Simple hash router
   - Notes + Tasks + Contact stored in localStorage
*/

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const store = {
    get(key, fallback) {
        try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
        catch { return fallback; }
    },
    set(key, value) { localStorage.setItem(key, JSON.stringify(value)); }
};

const KEYS = {
    notes: "lw_notes_v1",
    tasks: "lw_tasks_v1",
    inbox: "lw_contact_inbox_v1"
};

function uid() {
    return Math.random().toString(16).slice(2) + Date.now().toString(16);
}
function nowISO() { return new Date().toISOString(); }
function fmtDate(iso) {
    try { return new Date(iso).toLocaleString(); } catch { return iso; }
}

const view = $("#view");

/* ---------------- Router ---------------- */
const routes = {
    dashboard: renderDashboard,
    notes: renderNotes,
    tasks: renderTasks,
    gallery: renderGallery,
    contact: renderContact
};

function getRoute() {
    const hash = location.hash || "#/dashboard";
    const m = hash.match(/^#\/([a-zA-Z0-9_-]+)/);
    return (m?.[1] || "dashboard").toLowerCase();
}

function setActiveNav(route) {
    $$(".nav a").forEach(a => {
        a.classList.toggle("active", a.dataset.route === route);
    });
}

function navigate() {
    const route = getRoute();
    setActiveNav(route);
    (routes[route] || renderDashboard)();
}

window.addEventListener("hashchange", navigate);
window.addEventListener("DOMContentLoaded", () => {
    if (!location.hash) location.hash = "#/dashboard";
    wireModal();
    seedIfEmpty();
    navigate();
});

/* ---------------- Seed ---------------- */
function seedIfEmpty() {
    const notes = store.get(KEYS.notes, null);
    if (!notes) {
        store.set(KEYS.notes, [
            { id: uid(), title: "Welcome note", body: "This note is saved in LocalStorage. Edit or delete it anytime.", createdAt: nowISO() },
            { id: uid(), title: "Offline ready", body: "No server needed. Everything runs locally.", createdAt: nowISO() }
        ]);
    }
    const tasks = store.get(KEYS.tasks, null);
    if (!tasks) {
        store.set(KEYS.tasks, [
            { id: uid(), text: "Try adding a new task", done: false, createdAt: nowISO() },
            { id: uid(), text: "Mark tasks complete", done: true, createdAt: nowISO() }
        ]);
    }
    const inbox = store.get(KEYS.inbox, null);
    if (!inbox) store.set(KEYS.inbox, []);
}

/* ---------------- Module 1: Dashboard ---------------- */
function renderDashboard() {
    const notes = store.get(KEYS.notes, []);
    const tasks = store.get(KEYS.tasks, []);
    const inbox = store.get(KEYS.inbox, []);

    const done = tasks.filter(t => t.done).length;
    const open = tasks.length - done;

    view.innerHTML = `
    <h1>Dashboard</h1>
    <p class="muted">A local, offline website with 5 modules. Data is saved in your browser (LocalStorage).</p>

    <div class="grid" style="margin-top:12px;">
      <div class="panel col-6">
        <div class="row">
          <div class="pill">📝 Notes</div>
          <div class="spacer"></div>
          <span class="badge warn">${notes.length} total</span>
        </div>
        <hr/>
        <div class="muted">Latest note</div>
        <div style="margin-top:8px;">
          ${notes[0] ? `
            <div class="item">
              <div class="item-title">${escapeHtml(notes[0].title)}</div>
              <div class="item-meta">${fmtDate(notes[0].createdAt)}</div>
            </div>
          ` : `<div class="muted">No notes yet.</div>`}
        </div>
        <div class="row" style="margin-top:12px;">
          <a class="btn primary" href="#/notes">Open Notes</a>
        </div>
      </div>

      <div class="panel col-6">
        <div class="row">
          <div class="pill">✅ Tasks</div>
          <div class="spacer"></div>
          <span class="badge good">${done} done</span>
          <span class="badge warn">${open} open</span>
        </div>
        <hr/>
        <div class="muted">Quick actions</div>
        <div class="row" style="margin-top:10px;">
          <button class="btn" id="dashAddTask">+ Add sample task</button>
          <button class="btn bad" id="dashClearDone">Clear done</button>
        </div>
      </div>

      <div class="panel col-12">
        <div class="row">
          <div class="pill">📨 Contact Inbox</div>
          <div class="spacer"></div>
          <span class="badge warn">${inbox.length} messages</span>
        </div>
        <hr/>
        <div class="muted">Last message</div>
        <div style="margin-top:8px;">
          ${inbox[0] ? `
            <div class="item">
              <div class="item-title">${escapeHtml(inbox[0].name)} <span class="muted">(${escapeHtml(inbox[0].email)})</span></div>
              <div class="item-meta">${fmtDate(inbox[0].createdAt)}</div>
              <div style="margin-top:8px;">${escapeHtml(inbox[0].message).slice(0,160)}${inbox[0].message.length>160?'…':''}</div>
            </div>
          ` : `<div class="muted">No messages yet. Try the Contact module.</div>`}
        </div>
        <div class="row" style="margin-top:12px;">
          <a class="btn primary" href="#/contact">Open Contact</a>
        </div>
      </div>
    </div>
  `;

    $("#dashAddTask").addEventListener("click", () => {
        const tasks = store.get(KEYS.tasks, []);
        tasks.unshift({ id: uid(), text: "Sample task created from Dashboard", done: false, createdAt: nowISO() });
        store.set(KEYS.tasks, tasks);
        navigate();
    });

    $("#dashClearDone").addEventListener("click", () => {
        const tasks = store.get(KEYS.tasks, []);
        store.set(KEYS.tasks, tasks.filter(t => !t.done));
        navigate();
    });
}

/* ---------------- Module 2: Notes ---------------- */
function renderNotes() {
    const notes = store.get(KEYS.notes, []);

    view.innerHTML = `
    <div class="row">
      <h1 style="margin:0;">Notes</h1>
      <div class="spacer"></div>
      <span class="pill">CRUD • Saved locally</span>
    </div>
    <p class="muted">Create, edit, and delete notes. Stored in LocalStorage.</p>

    <div class="grid">
      <div class="panel col-6">
        <h2>New note</h2>
        <label class="muted">Title</label>
        <input id="noteTitle" placeholder="e.g., Shopping list" />
        <div style="height:10px;"></div>
        <label class="muted">Body</label>
        <textarea id="noteBody" placeholder="Write your note..."></textarea>
        <div class="row" style="margin-top:10px;">
          <button class="btn primary" id="addNote">Add Note</button>
          <button class="btn" id="clearNoteForm">Clear</button>
        </div>
      </div>

      <div class="panel col-6">
        <div class="row">
          <h2 style="margin:0;">Your notes</h2>
          <div class="spacer"></div>
          <span class="badge warn">${notes.length} total</span>
        </div>

        <div class="row" style="margin-top:10px;">
          <input id="noteSearch" placeholder="Search notes..." />
        </div>

        <div class="list" id="notesList" aria-label="Notes list"></div>
      </div>
    </div>
  `;

    const renderList = (filter = "") => {
        const list = $("#notesList");
        const q = filter.trim().toLowerCase();
        const filtered = notes.filter(n =>
            n.title.toLowerCase().includes(q) || n.body.toLowerCase().includes(q)
        );

        list.innerHTML = filtered.length ? filtered.map(n => `
      <div class="item" data-id="${n.id}">
        <div class="row">
          <div>
            <div class="item-title">${escapeHtml(n.title)}</div>
            <div class="item-meta">${fmtDate(n.createdAt)}</div>
          </div>
          <div class="spacer"></div>
          <button class="btn" data-action="edit">Edit</button>
          <button class="btn bad" data-action="delete">Delete</button>
        </div>
        <div style="margin-top:10px; white-space:pre-wrap;">${escapeHtml(n.body)}</div>
      </div>
    `).join("") : `<div class="muted">No matching notes.</div>`;
    };

    renderList();

    $("#noteSearch").addEventListener("input", (e) => renderList(e.target.value));

    $("#addNote").addEventListener("click", () => {
        const title = $("#noteTitle").value.trim();
        const body = $("#noteBody").value.trim();
        if (!title || !body) {
            alert("Please enter both title and body.");
            return;
        }
        notes.unshift({ id: uid(), title, body, createdAt: nowISO() });
        store.set(KEYS.notes, notes);
        $("#noteTitle").value = "";
        $("#noteBody").value = "";
        renderList($("#noteSearch").value);
    });

    $("#clearNoteForm").addEventListener("click", () => {
        $("#noteTitle").value = "";
        $("#noteBody").value = "";
    });

    $("#notesList").addEventListener("click", (e) => {
        const btn = e.target.closest("button");
        if (!btn) return;
        const item = e.target.closest(".item");
        const id = item?.dataset.id;
        const action = btn.dataset.action;
        const idx = notes.findIndex(n => n.id === id);
        if (idx < 0) return;

        if (action === "delete") {
            if (!confirm("Delete this note?")) return;
            notes.splice(idx, 1);
            store.set(KEYS.notes, notes);
            renderList($("#noteSearch").value);
        }

        if (action === "edit") {
            const current = notes[idx];
            const newTitle = prompt("Edit title:", current.title);
            if (newTitle === null) return;
            const newBody = prompt("Edit body:", current.body);
            if (newBody === null) return;
            notes[idx] = { ...current, title: newTitle.trim() || current.title, body: newBody.trim() || current.body };
            store.set(KEYS.notes, notes);
            renderList($("#noteSearch").value);
        }
    });
}

/* ---------------- Module 3: Tasks ---------------- */
function renderTasks() {
    const tasks = store.get(KEYS.tasks, []);
    let filter = "all"; // all | open | done

    view.innerHTML = `
    <div class="row">
      <h1 style="margin:0;">Tasks</h1>
      <div class="spacer"></div>
      <span class="pill">To-do • Filters • Saved locally</span>
    </div>
    <p class="muted">Add tasks, mark done, filter, and clear completed.</p>

    <div class="panel">
      <div class="grid">
        <div class="col-6">
          <label class="muted">New task</label>
          <input id="taskText" placeholder="e.g., Finish homework" />
        </div>
        <div class="col-6">
          <label class="muted">Filter</label>
          <select id="taskFilter">
            <option value="all">All</option>
            <option value="open">Open</option>
            <option value="done">Done</option>
          </select>
        </div>
        <div class="col-12 row">
          <button class="btn primary" id="addTask">Add</button>
          <button class="btn bad" id="clearDone">Clear done</button>
          <div class="spacer"></div>
          <span class="badge warn" id="taskCount"></span>
        </div>
      </div>
    </div>

    <div class="list" id="tasksList" style="margin-top:12px;"></div>
  `;

    const listEl = $("#tasksList");
    const countEl = $("#taskCount");

    const applyFilter = () => {
        const shown = tasks.filter(t => {
            if (filter === "open") return !t.done;
            if (filter === "done") return t.done;
            return true;
        });

        const doneCount = tasks.filter(t => t.done).length;
        countEl.textContent = `${tasks.length} total • ${doneCount} done`;

        listEl.innerHTML = shown.length ? shown.map(t => `
      <div class="item" data-id="${t.id}">
        <div class="row">
          <div class="item-title">${escapeHtml(t.text)}</div>
          <div class="spacer"></div>
          <span class="badge ${t.done ? 'good' : 'warn'}">${t.done ? 'Done' : 'Open'}</span>
          <button class="btn" data-action="toggle">${t.done ? 'Undo' : 'Done'}</button>
          <button class="btn bad" data-action="delete">Delete</button>
        </div>
        <div class="item-meta">Created: ${fmtDate(t.createdAt)}</div>
      </div>
    `).join("") : `<div class="muted">No tasks in this view.</div>`;
    };

    applyFilter();

    $("#taskFilter").addEventListener("change", (e) => {
        filter = e.target.value;
        applyFilter();
    });

    $("#addTask").addEventListener("click", () => {
        const text = $("#taskText").value.trim();
        if (!text) return alert("Type a task first.");
        tasks.unshift({ id: uid(), text, done: false, createdAt: nowISO() });
        store.set(KEYS.tasks, tasks);
        $("#taskText").value = "";
        applyFilter();
    });

    $("#clearDone").addEventListener("click", () => {
        store.set(KEYS.tasks, tasks.filter(t => !t.done));
        renderTasks();
    });

    listEl.addEventListener("click", (e) => {
        const btn = e.target.closest("button");
        if (!btn) return;
        const item = e.target.closest(".item");
        const id = item?.dataset.id;
        const idx = tasks.findIndex(t => t.id === id);
        if (idx < 0) return;

        const action = btn.dataset.action;
        if (action === "toggle") {
            tasks[idx].done = !tasks[idx].done;
            store.set(KEYS.tasks, tasks);
            applyFilter();
        }
        if (action === "delete") {
            if (!confirm("Delete this task?")) return;
            tasks.splice(idx, 1);
            store.set(KEYS.tasks, tasks);
            applyFilter();
        }
    });
}

/* ---------------- Module 4: Gallery ---------------- */
function renderGallery() {
    // Using inline SVG data URLs for fully offline images.
    const images = [
        { title: "Nebula", url: svgDataUrl("Nebula", "A calm purple space vibe") },
        { title: "Mountains", url: svgDataUrl("Mountains", "Sharp peaks, soft sky") },
        { title: "City", url: svgDataUrl("City", "Night lights and blocks") },
        { title: "Ocean", url: svgDataUrl("Ocean", "Waves and horizon") },
        { title: "Desert", url: svgDataUrl("Desert", "Dunes and sun") },
        { title: "Forest", url: svgDataUrl("Forest", "Layers of green") },
        { title: "Aurora", url: svgDataUrl("Aurora", "Glowing ribbons") },
        { title: "Abstract", url: svgDataUrl("Abstract", "Shapes and gradients") }
    ];

    view.innerHTML = `
    <div class="row">
      <h1 style="margin:0;">Gallery</h1>
      <div class="spacer"></div>
      <span class="pill">Offline images • Click to view</span>
    </div>
    <p class="muted">All images are generated as inline SVG (so they work completely offline).</p>

    <div class="gallery" id="galleryGrid"></div>
  `;

    const grid = $("#galleryGrid");
    grid.innerHTML = images.map((img, i) => `
    <div class="thumb" data-i="${i}">
      <img src="${img.url}" alt="${escapeAttr(img.title)}"/>
      <div class="cap">${escapeHtml(img.title)}</div>
    </div>
  `).join("");

    grid.addEventListener("click", (e) => {
        const thumb = e.target.closest(".thumb");
        if (!thumb) return;
        const i = Number(thumb.dataset.i);
        openModal(images[i].url, images[i].title);
    });
}

/* ---------------- Module 5: Contact ---------------- */
function renderContact() {
    const inbox = store.get(KEYS.inbox, []);

    view.innerHTML = `
    <div class="row">
      <h1 style="margin:0;">Contact</h1>
      <div class="spacer"></div>
      <span class="pill">Validation • Saved locally</span>
    </div>
    <p class="muted">This form does not send emails (offline), but it stores messages in a local inbox.</p>

    <div class="grid">
      <div class="panel col-6">
        <h2>Send a message</h2>
        <label class="muted">Name</label>
        <input id="cName" placeholder="Your name" />
        <div style="height:10px;"></div>

        <label class="muted">Email</label>
        <input id="cEmail" placeholder="you@example.com" />
        <div style="height:10px;"></div>

        <label class="muted">Message</label>
        <textarea id="cMsg" placeholder="Write something..."></textarea>

        <div class="row" style="margin-top:10px;">
          <button class="btn primary" id="cSend">Send</button>
          <button class="btn" id="cClear">Clear</button>
        </div>

        <div id="cStatus" class="muted" style="margin-top:10px;"></div>
      </div>

      <div class="panel col-6">
        <div class="row">
          <h2 style="margin:0;">Inbox</h2>
          <div class="spacer"></div>
          <span class="badge warn">${inbox.length} saved</span>
        </div>

        <div class="row" style="margin-top:10px;">
          <button class="btn bad" id="inboxClear">Clear inbox</button>
        </div>

        <div class="list" id="inboxList"></div>
      </div>
    </div>
  `;

    const status = $("#cStatus");

    const renderInbox = () => {
        const inbox = store.get(KEYS.inbox, []);
        const list = $("#inboxList");
        list.innerHTML = inbox.length ? inbox.map(m => `
      <div class="item">
        <div class="row">
          <div class="item-title">${escapeHtml(m.name)} <span class="muted">(${escapeHtml(m.email)})</span></div>
          <div class="spacer"></div>
          <span class="badge warn">${fmtDate(m.createdAt)}</span>
        </div>
        <div style="margin-top:10px; white-space:pre-wrap;">${escapeHtml(m.message)}</div>
      </div>
    `).join("") : `<div class="muted">No messages yet.</div>`;
    };

    renderInbox();

    $("#cSend").addEventListener("click", () => {
        const name = $("#cName").value.trim();
        const email = $("#cEmail").value.trim();
        const message = $("#cMsg").value.trim();

        const errors = [];
        if (name.length < 2) errors.push("Name must be at least 2 characters.");
        if (!isValidEmail(email)) errors.push("Please enter a valid email.");
        if (message.length < 5) errors.push("Message must be at least 5 characters.");

        if (errors.length) {
            status.innerHTML = `<span style="color:var(--bad); font-weight:800;">${errors.join(" ")}</span>`;
            return;
        }

        const inbox = store.get(KEYS.inbox, []);
        inbox.unshift({ id: uid(), name, email, message, createdAt: nowISO() });
        store.set(KEYS.inbox, inbox);

        $("#cName").value = "";
        $("#cEmail").value = "";
        $("#cMsg").value = "";
        status.innerHTML = `<span style="color:var(--good); font-weight:800;">Saved locally ✔</span>`;
        renderInbox();
    });

    $("#cClear").addEventListener("click", () => {
        $("#cName").value = "";
        $("#cEmail").value = "";
        $("#cMsg").value = "";
        status.textContent = "";
    });

    $("#inboxClear").addEventListener("click", () => {
        if (!confirm("Clear all inbox messages?")) return;
        store.set(KEYS.inbox, []);
        renderContact();
    });
}

/* ---------------- Modal ---------------- */
function wireModal() {
    const modal = $("#modal");
    $("#modalClose").addEventListener("click", closeModal);
    modal.addEventListener("click", (e) => {
        if (e.target?.dataset?.close === "true") closeModal();
    });
    window.addEventListener("keydown", (e) => {
        if (e.key === "Escape") closeModal();
    });
}

function openModal(url, caption) {
    const modal = $("#modal");
    $("#modalImg").src = url;
    $("#modalCaption").textContent = caption || "";
    modal.classList.add("show");
    modal.setAttribute("aria-hidden", "false");
}

function closeModal() {
    const modal = $("#modal");
    if (!modal.classList.contains("show")) return;
    modal.classList.remove("show");
    modal.setAttribute("aria-hidden", "true");
}

/* ---------------- Helpers ---------------- */
function isValidEmail(email) {
    // Simple practical validator
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function escapeHtml(str) {
    return String(str)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}
function escapeAttr(str){ return escapeHtml(str).replaceAll('"', "&quot;"); }

function svgDataUrl(title, subtitle) {
    const t = escapeHtml(title);
    const s = escapeHtml(subtitle);

    const svg = `
  <svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="rgba(106,168,255,0.55)"/>
        <stop offset="55%" stop-color="rgba(61,220,151,0.32)"/>
        <stop offset="100%" stop-color="rgba(255,106,140,0.35)"/>
      </linearGradient>
      <radialGradient id="r" cx="35%" cy="25%" r="75%">
        <stop offset="0%" stop-color="rgba(255,255,255,0.22)"/>
        <stop offset="100%" stop-color="rgba(0,0,0,0)"/>
      </radialGradient>
    </defs>

    <rect width="100%" height="100%" fill="rgba(18,26,51,1)"/>
    <rect width="100%" height="100%" fill="url(#g)" opacity="0.95"/>
    <rect width="100%" height="100%" fill="url(#r)"/>

    <g opacity="0.35">
      <circle cx="180" cy="140" r="90" fill="rgba(255,255,255,0.20)"/>
      <circle cx="980" cy="220" r="140" fill="rgba(0,0,0,0.10)"/>
      <circle cx="720" cy="620" r="180" fill="rgba(255,255,255,0.12)"/>
      <rect x="80" y="520" width="340" height="180" rx="24" fill="rgba(0,0,0,0.10)"/>
      <rect x="860" y="520" width="260" height="160" rx="24" fill="rgba(255,255,255,0.10)"/>
    </g>

    <g font-family="ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Arial" fill="white">
      <text x="70" y="110" font-size="68" font-weight="800" opacity="0.92">${t}</text>
      <text x="72" y="170" font-size="28" font-weight="650" opacity="0.85">${s}</text>
      <text x="70" y="740" font-size="18" font-weight="700" opacity="0.75">Offline SVG • Local Website Gallery</text>
    </g>
  </svg>`.trim();

    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}