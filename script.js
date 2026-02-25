// ===================== CONFIG =====================
const SUPABASE_URL = "PASTE_YOUR_SUPABASE_URL";
const SUPABASE_ANON_KEY = "PASTE_YOUR_SUPABASE_ANON_KEY";

const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ===================== HELPERS =====================
const $ = (s, r=document) => r.querySelector(s);
const $$ = (s, r=document) => [...r.querySelectorAll(s)];
const esc = (v) => String(v ?? "")
    .replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;")
    .replaceAll('"',"&quot;").replaceAll("'","&#039;");

function setActive(route){
    $$(".nav a").forEach(a => a.classList.toggle("active", a.dataset.route === route));
}

function route(){
    const m = (location.hash || "#/bugs").match(/^#\/(\w+)/);
    return (m?.[1] || "bugs").toLowerCase();
}

function mustAuthUI(){
    $("#authView").style.display = "block";
    $("#appView").style.display = "none";
}

function showAppUI(){
    $("#authView").style.display = "none";
    $("#appView").style.display = "block";
}

// ===================== AUTH UI =====================
function renderAuth(){
    mustAuthUI();
    $("#authView").innerHTML = `
    <h1>Sign in</h1>
    <p class="muted">Multi-user app: each user sees only their own data.</p>
    <div class="grid">
      <div class="panel col-6">
        <h2>Login</h2>
        <label class="muted">Email</label>
        <input id="liEmail" placeholder="you@company.com" />
        <div style="height:10px"></div>
        <label class="muted">Password</label>
        <input id="liPass" type="password" placeholder="••••••••" />
        <div class="row" style="margin-top:10px">
          <button class="btn primary" id="loginBtn">Login</button>
        </div>
        <div class="muted" id="authMsg" style="margin-top:10px"></div>
      </div>

      <div class="panel col-6">
        <h2>Create account</h2>
        <label class="muted">Email</label>
        <input id="suEmail" placeholder="you@company.com" />
        <div style="height:10px"></div>
        <label class="muted">Password</label>
        <input id="suPass" type="password" placeholder="At least 6 characters" />
        <div class="row" style="margin-top:10px">
          <button class="btn good" id="signupBtn">Sign up</button>
        </div>
        <div class="muted" style="margin-top:10px">
          Note: depending on your Supabase auth settings, you may need email confirmation.
        </div>
      </div>
    </div>
  `;

    $("#loginBtn").onclick = async () => {
        const email = $("#liEmail").value.trim();
        const password = $("#liPass").value.trim();
        $("#authMsg").textContent = "Signing in...";
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        $("#authMsg").textContent = error ? error.message : "Signed in.";
        if (!error) boot();
    };

    $("#signupBtn").onclick = async () => {
        const email = $("#suEmail").value.trim();
        const password = $("#suPass").value.trim();
        $("#authMsg").textContent = "Creating account...";
        const { error } = await supabase.auth.signUp({ email, password });
        $("#authMsg").textContent = error ? error.message : "Account created. You can log in now.";
    };
}

async function setWho(){
    const { data: { user } } = await supabase.auth.getUser();
    $("#who").textContent = user ? user.email : "";
    $("#logoutBtn").style.display = user ? "inline-block" : "none";
}

$("#logoutBtn").onclick = async () => {
    await supabase.auth.signOut();
    location.hash = "#/bugs";
    renderAuth();
    setWho();
};

// ===================== DATA ACCESS =====================
async function uid(){
    const { data: { user } } = await supabase.auth.getUser();
    return user?.id;
}

async function requireUser(){
    const { data: { user } } = await supabase.auth.getUser();
    return user;
}

// ===================== MODULE RENDERERS =====================
const appView = () => $("#appView");

function shell(title, subtitle){
    appView().innerHTML = `
    <div class="row">
      <h1 style="margin:0">${esc(title)}</h1>
      <div class="spacer"></div>
      <span class="muted">${esc(subtitle || "")}</span>
    </div>
    <hr/>
    <div id="content"></div>
  `;
    return $("#content");
}

// ---------- 1) Bug Tracker ----------
async function renderBugs(){
    const c = shell("Bug Tracker", "Create, triage, and track bugs");
    c.innerHTML = `
    <div class="grid">
      <div class="panel col-6">
        <h2>New bug</h2>
        <label class="muted">Title</label>
        <input id="bTitle" placeholder="e.g., Login button not clickable" />
        <div style="height:10px"></div>

        <label class="muted">Description</label>
        <textarea id="bDesc" placeholder="Steps to reproduce..."></textarea>

        <div class="grid" style="margin-top:10px">
          <div class="col-6">
            <label class="muted">Severity</label>
            <select id="bSev">
              <option>Low</option><option selected>Medium</option><option>High</option><option>Critical</option>
            </select>
          </div>
          <div class="col-6">
            <label class="muted">Status</label>
            <select id="bStatus">
              <option selected>Open</option><option>In Progress</option><option>Blocked</option><option>Done</option>
            </select>
          </div>
          <div class="col-12">
            <label class="muted">Tags (comma separated)</label>
            <input id="bTags" placeholder="ui, regression, api" />
          </div>
        </div>

        <div class="row" style="margin-top:10px">
          <button class="btn primary" id="bAdd">Add bug</button>
        </div>
        <div class="muted" id="bMsg" style="margin-top:10px"></div>
      </div>

      <div class="panel col-6">
        <div class="row">
          <h2 style="margin:0">Bugs</h2>
          <div class="spacer"></div>
          <input id="bSearch" placeholder="Search..." style="max-width:260px" />
        </div>
        <div class="list" id="bList"></div>
      </div>
    </div>
  `;

    const load = async () => {
        const q = ($("#bSearch").value || "").trim().toLowerCase();
        const { data, error } = await supabase
            .from("bugs")
            .select("*")
            .order("created_at", { ascending:false });

        if (error) return $("#bList").innerHTML = `<div class="muted">${esc(error.message)}</div>`;
        const filtered = (data || []).filter(b =>
            !q || (b.title?.toLowerCase().includes(q) || b.description?.toLowerCase().includes(q))
        );

        $("#bList").innerHTML = filtered.length ? filtered.map(b => `
      <div class="item" data-id="${b.id}">
        <div class="row">
          <div style="font-weight:900">${esc(b.title)}</div>
          <div class="spacer"></div>
          <span class="badge ${b.status === "Done" ? "good" : ""}">${esc(b.status)}</span>
          <span class="badge">${esc(b.severity)}</span>
        </div>
        <div class="muted" style="margin-top:6px">${esc((b.tags||[]).join(", "))}</div>
        <div style="margin-top:8px; white-space:pre-wrap">${esc(b.description || "")}</div>
        <div class="row" style="margin-top:10px">
          <button class="btn" data-act="edit">Edit</button>
          <button class="btn bad" data-act="del">Delete</button>
        </div>
      </div>
    `).join("") : `<div class="muted">No bugs yet.</div>`;
    };

    $("#bSearch").oninput = load;

    $("#bAdd").onclick = async () => {
        const user = await requireUser();
        const title = $("#bTitle").value.trim();
        if (!title) return alert("Title required.");

        const tags = $("#bTags").value.split(",").map(s=>s.trim()).filter(Boolean);
        $("#bMsg").textContent = "Saving...";
        const { error } = await supabase.from("bugs").insert([{
            user_id: user.id,
            title,
            description: $("#bDesc").value.trim(),
            severity: $("#bSev").value,
            status: $("#bStatus").value,
            tags
        }]);
        $("#bMsg").textContent = error ? error.message : "Saved ✔";
        if (!error){
            $("#bTitle").value = ""; $("#bDesc").value = ""; $("#bTags").value = "";
            $("#bSev").value = "Medium"; $("#bStatus").value = "Open";
            load();
        }
    };

    $("#bList").onclick = async (e) => {
        const btn = e.target.closest("button");
        if (!btn) return;
        const item = e.target.closest(".item");
        const id = item?.dataset.id;
        const act = btn.dataset.act;

        if (act === "del"){
            if (!confirm("Delete this bug?")) return;
            await supabase.from("bugs").delete().eq("id", id);
            load();
        }
        if (act === "edit"){
            const newTitle = prompt("Title:", item.querySelector("div[style*='font-weight']")?.textContent || "");
            if (newTitle === null) return;
            const newStatus = prompt("Status (Open/In Progress/Blocked/Done):", item.querySelector(".badge")?.textContent || "Open");
            if (newStatus === null) return;
            await supabase.from("bugs").update({ title: newTitle.trim() || "Untitled", status: newStatus.trim() || "Open" }).eq("id", id);
            load();
        }
    };

    load();
}

// ---------- 2) Test Case Manager ----------
async function renderCases(){
    const c = shell("Test Case Manager", "Create, update, and manage test cases");
    c.innerHTML = `
    <div class="grid">
      <div class="panel col-6">
        <h2>New test case</h2>
        <label class="muted">Title</label>
        <input id="tcTitle" placeholder="e.g., User can reset password" />
        <div style="height:10px"></div>

        <label class="muted">Preconditions</label>
        <textarea id="tcPre" placeholder="User exists, email verified..."></textarea>

        <label class="muted">Steps</label>
        <textarea id="tcSteps" placeholder="1) Go to...&#10;2) Click..."></textarea>

        <label class="muted">Expected result</label>
        <textarea id="tcExp" placeholder="User receives reset email..."></textarea>

        <div class="row" style="margin-top:10px">
          <div style="min-width:180px">
            <label class="muted">Priority</label>
            <select id="tcPri">
              <option>P0</option><option>P1</option><option selected>P2</option><option>P3</option>
            </select>
          </div>
          <div class="spacer"></div>
          <button class="btn primary" id="tcAdd">Add test case</button>
        </div>
        <div class="muted" id="tcMsg" style="margin-top:10px"></div>
      </div>

      <div class="panel col-6">
        <div class="row">
          <h2 style="margin:0">Test cases</h2>
          <div class="spacer"></div>
          <input id="tcSearch" placeholder="Search..." style="max-width:260px" />
        </div>
        <div class="list" id="tcList"></div>
      </div>
    </div>
  `;

    const load = async () => {
        const q = ($("#tcSearch").value || "").trim().toLowerCase();
        const { data, error } = await supabase.from("test_cases").select("*").order("created_at", { ascending:false });
        if (error) return $("#tcList").innerHTML = `<div class="muted">${esc(error.message)}</div>`;
        const filtered = (data || []).filter(t =>
            !q || t.title?.toLowerCase().includes(q) || t.steps?.toLowerCase().includes(q)
        );
        $("#tcList").innerHTML = filtered.length ? filtered.map(t => `
      <div class="item" data-id="${t.id}">
        <div class="row">
          <div style="font-weight:900">${esc(t.title)}</div>
          <div class="spacer"></div>
          <span class="badge">${esc(t.priority)}</span>
        </div>
        <div class="muted" style="margin-top:6px">Created: ${esc(new Date(t.created_at).toLocaleString())}</div>
        <details style="margin-top:8px">
          <summary class="muted" style="cursor:pointer">View details</summary>
          <div style="margin-top:8px"><b>Preconditions</b><div style="white-space:pre-wrap">${esc(t.preconditions||"")}</div></div>
          <div style="margin-top:8px"><b>Steps</b><div style="white-space:pre-wrap">${esc(t.steps||"")}</div></div>
          <div style="margin-top:8px"><b>Expected</b><div style="white-space:pre-wrap">${esc(t.expected_result||"")}</div></div>
        </details>
        <div class="row" style="margin-top:10px">
          <button class="btn" data-act="edit">Edit</button>
          <button class="btn bad" data-act="del">Delete</button>
        </div>
      </div>
    `).join("") : `<div class="muted">No test cases yet.</div>`;
    };

    $("#tcSearch").oninput = load;

    $("#tcAdd").onclick = async () => {
        const user = await requireUser();
        const title = $("#tcTitle").value.trim();
        if (!title) return alert("Title required.");
        $("#tcMsg").textContent = "Saving...";
        const { error } = await supabase.from("test_cases").insert([{
            user_id: user.id,
            title,
            preconditions: $("#tcPre").value.trim(),
            steps: $("#tcSteps").value.trim(),
            expected_result: $("#tcExp").value.trim(),
            priority: $("#tcPri").value
        }]);
        $("#tcMsg").textContent = error ? error.message : "Saved ✔";
        if (!error){
            $("#tcTitle").value = ""; $("#tcPre").value=""; $("#tcSteps").value=""; $("#tcExp").value=""; $("#tcPri").value="P2";
            load();
        }
    };

    $("#tcList").onclick = async (e) => {
        const btn = e.target.closest("button");
        if (!btn) return;
        const item = e.target.closest(".item");
        const id = item?.dataset.id;
        const act = btn.dataset.act;

        if (act === "del"){
            if (!confirm("Delete this test case?")) return;
            await supabase.from("test_cases").delete().eq("id", id);
            load();
        }
        if (act === "edit"){
            const newTitle = prompt("Title:", item.querySelector("div[style*='font-weight']")?.textContent || "");
            if (newTitle === null) return;
            await supabase.from("test_cases").update({ title: newTitle.trim() || "Untitled" }).eq("id", id);
            load();
        }
    };

    load();
}

// ---------- 3) Test Run Checklist ----------
async function renderRuns(){
    const c = shell("Test Run Checklist", "Create runs and track checklist results (Pass/Fail/Blocked)");
    c.innerHTML = `
    <div class="grid">
      <div class="panel col-6">
        <h2>Create test run</h2>
        <label class="muted">Run name</label>
        <input id="trName" placeholder="e.g., Regression v1.8" />
        <div style="height:10px"></div>
        <div class="grid">
          <div class="col-6">
            <label class="muted">Build</label>
            <input id="trBuild" placeholder="1.8.0+123" />
          </div>
          <div class="col-6">
            <label class="muted">Environment</label>
            <input id="trEnv" placeholder="Staging" />
          </div>
          <div class="col-12 row" style="margin-top:10px">
            <button class="btn primary" id="trAdd">Create run</button>
          </div>
        </div>
        <div class="muted" id="trMsg" style="margin-top:10px"></div>
      </div>

      <div class="panel col-6">
        <div class="row">
          <h2 style="margin:0">Runs</h2>
          <div class="spacer"></div>
          <button class="btn" id="trRefresh">Refresh</button>
        </div>
        <div class="list" id="trList"></div>
      </div>
    </div>

    <div class="panel" style="margin-top:12px">
      <h2>Selected run checklist</h2>
      <div class="muted" id="selRunMeta">Select a run to manage its checklist.</div>
      <div class="row" style="margin-top:10px">
        <input id="itemLabel" placeholder="Checklist item (e.g., Smoke: Login)" style="flex:1; min-width:260px" />
        <button class="btn primary" id="itemAdd">Add item</button>
        <button class="btn bad" id="itemClear">Clear run</button>
      </div>
      <div class="list" id="itemList"></div>
    </div>
  `;

    let selectedRunId = null;

    const loadRuns = async () => {
        const { data, error } = await supabase.from("test_runs").select("*").order("created_at", { ascending:false });
        if (error) return $("#trList").innerHTML = `<div class="muted">${esc(error.message)}</div>`;
        $("#trList").innerHTML = (data || []).length ? data.map(r => `
      <div class="item" data-id="${r.id}">
        <div class="row">
          <div style="font-weight:900">${esc(r.name)}</div>
          <div class="spacer"></div>
          <span class="badge">${esc(r.status)}</span>
        </div>
        <div class="muted" style="margin-top:6px">Build: ${esc(r.build||"-")} • Env: ${esc(r.environment||"-")}</div>
        <div class="row" style="margin-top:10px">
          <button class="btn" data-act="select">Select</button>
          <button class="btn" data-act="complete">Mark completed</button>
          <button class="btn bad" data-act="del">Delete</button>
        </div>
      </div>
    `).join("") : `<div class="muted">No runs yet.</div>`;
    };

    const loadItems = async () => {
        if (!selectedRunId){
            $("#itemList").innerHTML = "";
            return;
        }
        const { data, error } = await supabase
            .from("test_run_items")
            .select("*")
            .eq("test_run_id", selectedRunId)
            .order("created_at", { ascending:true });

        if (error) return $("#itemList").innerHTML = `<div class="muted">${esc(error.message)}</div>`;
        $("#itemList").innerHTML = (data || []).length ? data.map(i => `
      <div class="item" data-id="${i.id}">
        <div class="row">
          <div style="font-weight:900">${esc(i.label)}</div>
          <div class="spacer"></div>
          <span class="badge ${i.result==="Pass"?"good": i.result==="Fail"?"bad":""}">${esc(i.result)}</span>
        </div>
        <div class="row" style="margin-top:10px">
          <select data-act="setResult" style="max-width:200px">
            ${["Not Run","Pass","Fail","Blocked"].map(v => `<option ${v===i.result?"selected":""}>${v}</option>`).join("")}
          </select>
          <input data-act="notes" placeholder="Notes..." value="${esc(i.notes||"")}" style="flex:1; min-width:220px" />
          <button class="btn bad" data-act="del">Delete</button>
        </div>
      </div>
    `).join("") : `<div class="muted">No checklist items yet.</div>`;
    };

    $("#trAdd").onclick = async () => {
        const user = await requireUser();
        const name = $("#trName").value.trim();
        if (!name) return alert("Run name required.");
        $("#trMsg").textContent = "Creating...";
        const { error } = await supabase.from("test_runs").insert([{
            user_id: user.id,
            name,
            build: $("#trBuild").value.trim(),
            environment: $("#trEnv").value.trim()
        }]);
        $("#trMsg").textContent = error ? error.message : "Created ✔";
        if (!error){
            $("#trName").value=""; $("#trBuild").value=""; $("#trEnv").value="";
            loadRuns();
        }
    };

    $("#trRefresh").onclick = loadRuns;

    $("#trList").onclick = async (e) => {
        const btn = e.target.closest("button");
        if (!btn) return;
        const item = e.target.closest(".item");
        const id = item?.dataset.id;
        const act = btn.dataset.act;

        if (act === "select"){
            selectedRunId = id;
            $("#selRunMeta").textContent = `Selected run: ${item.querySelector("div[style*='font-weight']")?.textContent || ""}`;
            loadItems();
        }
        if (act === "complete"){
            await supabase.from("test_runs").update({ status: "Completed" }).eq("id", id);
            loadRuns();
        }
        if (act === "del"){
            if (!confirm("Delete this run and its checklist?")) return;
            await supabase.from("test_runs").delete().eq("id", id);
            if (selectedRunId === id){ selectedRunId = null; $("#selRunMeta").textContent = "Select a run to manage its checklist."; $("#itemList").innerHTML=""; }
            loadRuns();
        }
    };

    $("#itemAdd").onclick = async () => {
        if (!selectedRunId) return alert("Select a run first.");
        const user = await requireUser();
        const label = $("#itemLabel").value.trim();
        if (!label) return alert("Checklist label required.");
        await supabase.from("test_run_items").insert([{ user_id: user.id, test_run_id: selectedRunId, label }]);
        $("#itemLabel").value = "";
        loadItems();
    };

    $("#itemClear").onclick = async () => {
        if (!selectedRunId) return alert("Select a run first.");
        if (!confirm("Delete ALL checklist items in this run?")) return;
        await supabase.from("test_run_items").delete().eq("test_run_id", selectedRunId);
        loadItems();
    };

    $("#itemList").onchange = async (e) => {
        const sel = e.target.closest("select[data-act='setResult']");
        if (!sel) return;
        const item = e.target.closest(".item");
        await supabase.from("test_run_items").update({ result: sel.value }).eq("id", item.dataset.id);
        loadItems();
    };

    $("#itemList").oninput = async (e) => {
        const inp = e.target.closest("input[data-act='notes']");
        if (!inp) return;
        const item = e.target.closest(".item");
        await supabase.from("test_run_items").update({ notes: inp.value }).eq("id", item.dataset.id);
    };

    $("#itemList").onclick = async (e) => {
        const btn = e.target.closest("button[data-act='del']");
        if (!btn) return;
        const item = e.target.closest(".item");
        if (!confirm("Delete this checklist item?")) return;
        await supabase.from("test_run_items").delete().eq("id", item.dataset.id);
        loadItems();
    };

    loadRuns();
}

// ---------- 4) Requirements ↔ Tests Mapper ----------
async function renderMap(){
    const c = shell("Requirements ↔ Tests Mapper", "Create requirements and link them to test cases");
    c.innerHTML = `
    <div class="grid">
      <div class="panel col-6">
        <h2>New requirement</h2>
        <label class="muted">Requirement key</label>
        <input id="rqKey" placeholder="REQ-12" />
        <div style="height:10px"></div>
        <label class="muted">Title</label>
        <input id="rqTitle" placeholder="e.g., Password reset must expire in 10 min" />
        <div style="height:10px"></div>
        <label class="muted">Description</label>
        <textarea id="rqDesc"></textarea>
        <div class="row" style="margin-top:10px">
          <button class="btn primary" id="rqAdd">Add requirement</button>
        </div>
        <div class="muted" id="rqMsg" style="margin-top:10px"></div>
      </div>

      <div class="panel col-6">
        <h2>Link requirement → test case</h2>
        <label class="muted">Requirement</label>
        <select id="rqSelect"></select>
        <div style="height:10px"></div>
        <label class="muted">Test case</label>
        <select id="tcSelect"></select>
        <div class="row" style="margin-top:10px">
          <button class="btn good" id="linkAdd">Create link</button>
        </div>
        <div class="muted" id="linkMsg" style="margin-top:10px"></div>
      </div>
    </div>

    <div class="panel" style="margin-top:12px">
      <div class="row">
        <h2 style="margin:0">Links</h2>
        <div class="spacer"></div>
        <button class="btn" id="linkRefresh">Refresh</button>
      </div>
      <div class="list" id="linkList"></div>
    </div>
  `;

    const loadDropdowns = async () => {
        const reqs = await supabase.from("requirements").select("*").order("created_at", {ascending:false});
        const cases = await supabase.from("test_cases").select("*").order("created_at", {ascending:false});

        if (reqs.error) $("#rqSelect").innerHTML = `<option>${esc(reqs.error.message)}</option>`;
        else $("#rqSelect").innerHTML = (reqs.data||[]).map(r => `<option value="${r.id}">${esc(r.key)} — ${esc(r.title)}</option>`).join("");

        if (cases.error) $("#tcSelect").innerHTML = `<option>${esc(cases.error.message)}</option>`;
        else $("#tcSelect").innerHTML = (cases.data||[]).map(t => `<option value="${t.id}">${esc(t.title)} (${esc(t.priority)})</option>`).join("");
    };

    const loadLinks = async () => {
        // join via multiple queries (simple + reliable in vanilla JS)
        const [linksRes, reqsRes, casesRes] = await Promise.all([
            supabase.from("requirement_test_links").select("*").order("created_at", {ascending:false}),
            supabase.from("requirements").select("id,key,title"),
            supabase.from("test_cases").select("id,title,priority")
        ]);

        if (linksRes.error) return $("#linkList").innerHTML = `<div class="muted">${esc(linksRes.error.message)}</div>`;

        const reqById = new Map((reqsRes.data||[]).map(r => [r.id, r]));
        const tcById = new Map((casesRes.data||[]).map(t => [t.id, t]));

        const rows = (linksRes.data||[]).map(l => ({
            ...l,
            req: reqById.get(l.requirement_id),
            tc: tcById.get(l.test_case_id)
        }));

        $("#linkList").innerHTML = rows.length ? rows.map(r => `
      <div class="item" data-id="${r.id}">
        <div class="row">
          <div style="font-weight:900">${esc(r.req?.key || "REQ")} — ${esc(r.req?.title || "")}</div>
          <div class="spacer"></div>
          <button class="btn bad" data-act="del">Remove</button>
        </div>
        <div class="muted" style="margin-top:6px">Linked test: ${esc(r.tc?.title || "")} (${esc(r.tc?.priority || "")})</div>
      </div>
    `).join("") : `<div class="muted">No links yet.</div>`;
    };

    $("#rqAdd").onclick = async () => {
        const user = await requireUser();
        const key = $("#rqKey").value.trim();
        const title = $("#rqTitle").value.trim();
        if (!key || !title) return alert("Key and title required.");
        $("#rqMsg").textContent = "Saving...";
        const { error } = await supabase.from("requirements").insert([{
            user_id: user.id, key, title, description: $("#rqDesc").value.trim()
        }]);
        $("#rqMsg").textContent = error ? error.message : "Saved ✔";
        if (!error){
            $("#rqKey").value=""; $("#rqTitle").value=""; $("#rqDesc").value="";
            await loadDropdowns();
            loadLinks();
        }
    };

    $("#linkAdd").onclick = async () => {
        const user = await requireUser();
        const requirement_id = $("#rqSelect").value;
        const test_case_id = $("#tcSelect").value;
        if (!requirement_id || !test_case_id) return alert("Pick both.");
        $("#linkMsg").textContent = "Linking...";
        const { error } = await supabase.from("requirement_test_links").insert([{
            user_id: user.id, requirement_id, test_case_id
        }]);
        $("#linkMsg").textContent = error ? error.message : "Linked ✔";
        if (!error) loadLinks();
    };

    $("#linkRefresh").onclick = async () => { await loadDropdowns(); loadLinks(); };

    $("#linkList").onclick = async (e) => {
        const btn = e.target.closest("button[data-act='del']");
        if (!btn) return;
        const id = e.target.closest(".item")?.dataset.id;
        if (!confirm("Remove this link?")) return;
        await supabase.from("requirement_test_links").delete().eq("id", id);
        loadLinks();
    };

    await loadDropdowns();
    loadLinks();
}

// ---------- 5) AI Prompt Lab ----------
async function renderPrompts(){
    const c = shell("AI Prompt Lab", "Store prompt templates + variables + outputs (optional API call)");
    c.innerHTML = `
    <div class="grid">
      <div class="panel col-6">
        <h2>New prompt</h2>
        <label class="muted">Title</label>
        <input id="pTitle" placeholder="e.g., Write test cases from requirements" />
        <div style="height:10px"></div>
        <label class="muted">Variables (JSON)</label>
        <textarea id="pVars" placeholder='{"feature":"Login","platform":"Web"}'></textarea>
        <label class="muted">Prompt template (use {{var}})</label>
        <textarea id="pBody" placeholder="Create test cases for {{feature}} on {{platform}}..."></textarea>

        <div class="row" style="margin-top:10px">
          <button class="btn primary" id="pSave">Save</button>
          <button class="btn" id="pRender">Render preview</button>
        </div>

        <div class="panel" style="margin-top:10px">
          <div class="muted">Rendered preview</div>
          <div id="pPreview" style="margin-top:8px; white-space:pre-wrap"></div>
        </div>

        <div class="muted" style="margin-top:10px">
          Optional: You can later connect an LLM API call if you have a key. This demo stores prompts + outputs safely.
        </div>
      </div>

      <div class="panel col-6">
        <div class="row">
          <h2 style="margin:0">Saved prompts</h2>
          <div class="spacer"></div>
          <button class="btn" id="pRefresh">Refresh</button>
        </div>
        <div class="list" id="pList"></div>
      </div>
    </div>
  `;

    const renderTemplate = (tpl, vars) => {
        return String(tpl || "").replace(/\{\{(\w+)\}\}/g, (_, k) => (vars?.[k] ?? `{{${k}}}`));
    };

    const load = async () => {
        const { data, error } = await supabase.from("prompts").select("*").order("created_at", {ascending:false});
        if (error) return $("#pList").innerHTML = `<div class="muted">${esc(error.message)}</div>`;
        $("#pList").innerHTML = (data||[]).length ? data.map(p => `
      <div class="item" data-id="${p.id}">
        <div class="row">
          <div style="font-weight:900">${esc(p.title)}</div>
          <div class="spacer"></div>
          <button class="btn" data-act="use">Use</button>
          <button class="btn bad" data-act="del">Delete</button>
        </div>
        <details style="margin-top:8px">
          <summary class="muted" style="cursor:pointer">View</summary>
          <div style="margin-top:8px"><b>Prompt</b><div style="white-space:pre-wrap">${esc(p.prompt)}</div></div>
          <div style="margin-top:8px"><b>Variables</b><div style="white-space:pre-wrap">${esc(JSON.stringify(p.variables||{}, null, 2))}</div></div>
          ${p.last_output ? `<div style="margin-top:8px"><b>Last output</b><div style="white-space:pre-wrap">${esc(p.last_output)}</div></div>` : ""}
        </details>
      </div>
    `).join("") : `<div class="muted">No prompts yet.</div>`;
    };

    $("#pRender").onclick = () => {
        let vars = {};
        try { vars = JSON.parse($("#pVars").value || "{}"); }
        catch { return alert("Variables must be valid JSON."); }
        $("#pPreview").textContent = renderTemplate($("#pBody").value, vars);
    };

    $("#pSave").onclick = async () => {
        const user = await requireUser();
        const title = $("#pTitle").value.trim();
        const prompt = $("#pBody").value.trim();
        if (!title || !prompt) return alert("Title and prompt required.");
        let variables = {};
        try { variables = JSON.parse($("#pVars").value || "{}"); }
        catch { return alert("Variables must be valid JSON."); }

        const { error } = await supabase.from("prompts").insert([{ user_id: user.id, title, prompt, variables }]);
        if (error) return alert(error.message);
        $("#pTitle").value=""; $("#pBody").value=""; $("#pVars").value="{}"; $("#pPreview").textContent="";
        load();
    };

    $("#pRefresh").onclick = load;

    $("#pList").onclick = async (e) => {
        const btn = e.target.closest("button");
        if (!btn) return;
        const item = e.target.closest(".item");
        const id = item?.dataset.id;
        const act = btn.dataset.act;

        if (act === "del"){
            if (!confirm("Delete this prompt?")) return;
            await supabase.from("prompts").delete().eq("id", id);
            load();
        }
        if (act === "use"){
            // pull prompt content from details text safely by re-fetching
            const { data } = await supabase.from("prompts").select("*").eq("id", id).single();
            if (!data) return;
            $("#pTitle").value = data.title || "";
            $("#pBody").value = data.prompt || "";
            $("#pVars").value = JSON.stringify(data.variables || {}, null, 2);
            $("#pPreview").textContent = renderTemplate(data.prompt, data.variables);
            window.scrollTo({ top: 0, behavior: "smooth" });
        }
    };

    load();
}

// ===================== APP BOOT =====================
async function render(){
    const r = route();
    setActive(r);

    const user = await requireUser();
    if (!user) return renderAuth();

    showAppUI();
    await setWho();

    if (r === "bugs") return renderBugs();
    if (r === "cases") return renderCases();
    if (r === "runs") return renderRuns();
    if (r === "map") return renderMap();
    if (r === "prompts") return renderPrompts();

    location.hash = "#/bugs";
}

async function boot(){
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) renderAuth();
    else {
        showAppUI();
        await setWho();
        await render();
    }
}

// Route events
window.addEventListener("hashchange", render);
window.addEventListener("DOMContentLoaded", boot);