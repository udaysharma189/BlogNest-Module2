const API_URL = "http://localhost:5000/api";

function getToken() {
    return localStorage.getItem("token");
}

function getUser() {
    const user = localStorage.getItem("user");
    return user ? JSON.parse(user) : null;
}

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, function (char) {
        return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[char];
    });
}

function cardHTML(blog, showControls = false) {
    const image = blog.image
        ? `<img src="${escapeHTML(blog.image)}" alt="${escapeHTML(blog.title)}" onerror="this.parentElement.innerHTML='✦'">`
        : "✦";

    return `<article class="blog-card">
        <a href="blog.html?id=${encodeURIComponent(blog.id)}">
            <div class="blog-cover">${image}</div>
            <div class="blog-body">
                <span class="tag">${escapeHTML(blog.category)}</span>
                <h3>${escapeHTML(blog.title)}</h3>
                <p>${escapeHTML(blog.content)}</p>
                <div class="meta">${escapeHTML(blog.author)} · ${escapeHTML(blog.date)}</div>
            </div>
        </a>
        ${showControls ? `<div style="padding:0 20px 18px"><button class="danger" onclick="deleteBlog('${blog.id}')">Delete</button></div>` : ""}
    </article>`;
}

async function renderHome() {
    const grid = document.getElementById("blogGrid");
    if (!grid) return;
    try {
        const response = await fetch(`${API_URL}/blogs`);
        const blogs = await response.json();
        grid.innerHTML = blogs.length
            ? blogs.map(blog => cardHTML(blog)).join("")
            : `<div class="empty">No blogs published yet.</div>`;
    } catch {
        grid.innerHTML = `<div class="empty">Backend server is not running.</div>`;
    }
}

async function renderDashboard() {
    const grid = document.getElementById("dashboardGrid");
    if (!grid) return;

    const user = getUser();
    const title = document.getElementById("welcomeTitle");
    if (user && title) title.textContent = `Welcome, ${user.name.split(" ")[0]}`;

    try {
        const response = await fetch(`${API_URL}/blogs`);
        const blogs = await response.json();
        grid.innerHTML = blogs.length
            ? blogs.map(blog => cardHTML(blog, true)).join("")
            : `<div class="empty">No blogs yet.</div>`;
    } catch {
        grid.innerHTML = `<div class="empty">Unable to load blogs.</div>`;
    }
}

async function renderDetail() {
    const box = document.getElementById("blogDetail");
    if (!box) return;

    const id = new URLSearchParams(location.search).get("id");

    try {
        const response = await fetch(`${API_URL}/blogs/${id}`);
        if (!response.ok) throw new Error("Blog not found");

        const blog = await response.json();

        box.innerHTML = `
            <span class="tag">${escapeHTML(blog.category)}</span>
            <h1>${escapeHTML(blog.title)}</h1>
            <div class="detail-meta">By ${escapeHTML(blog.author)} · ${escapeHTML(blog.date)}</div>
            ${blog.image ? `<img class="detail-image" src="${escapeHTML(blog.image)}" alt="${escapeHTML(blog.title)}">` : ""}
            <div class="detail-content">${escapeHTML(blog.content)}</div>
            <div class="detail-actions">
                <a class="btn secondary" href="index.html">← Back to Blogs</a>
                <a class="btn" href="create-blog.html">Write Another</a>
            </div>`;
    } catch {
        box.innerHTML = `<div class="empty">Blog not found.</div>`;
    }
}

const registerForm = document.getElementById("registerForm");
if (registerForm) {
    registerForm.addEventListener("submit", async event => {
        event.preventDefault();

        const name = document.getElementById("registerName").value.trim();
        const email = document.getElementById("registerEmail").value.trim();
        const password = document.getElementById("registerPassword").value;

        try {
            const response = await fetch(`${API_URL}/auth/register`, {
                method: "POST",
                headers: {"Content-Type": "application/json"},
                body: JSON.stringify({name, email, password})
            });

            const data = await response.json();

            if (!response.ok) {
                alert(data.message);
                return;
            }

            alert("Registration successful! Please login.");
            window.location.href = "login.html";
        } catch {
            alert("Backend server is not running.");
        }
    });
}

const loginForm = document.getElementById("loginForm");
if (loginForm) {
    loginForm.addEventListener("submit", async event => {
        event.preventDefault();

        const email = document.getElementById("loginEmail").value.trim();
        const password = document.getElementById("loginPassword").value;

        try {
            const response = await fetch(`${API_URL}/auth/login`, {
                method: "POST",
                headers: {"Content-Type": "application/json"},
                body: JSON.stringify({email, password})
            });

            const data = await response.json();

            if (!response.ok) {
                alert(data.message);
                return;
            }

            localStorage.setItem("token", data.token);
            localStorage.setItem("user", JSON.stringify(data.user));

            alert("Login successful!");
            window.location.href = "dashboard.html";
        } catch {
            alert("Backend server is not running.");
        }
    });
}

const blogForm = document.getElementById("blogForm");
if (blogForm) {
    blogForm.addEventListener("submit", async event => {
        event.preventDefault();

        const token = getToken();

        if (!token) {
            alert("Please login first.");
            window.location.href = "login.html";
            return;
        }

        const title = document.getElementById("blogTitle").value.trim();
        const category = document.getElementById("blogCategory").value;
        const image = document.getElementById("blogImage").value.trim();
        const content = document.getElementById("blogContent").value.trim();

        try {
            const response = await fetch(`${API_URL}/blogs`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`
                },
                body: JSON.stringify({title, category, image, content})
            });

            const data = await response.json();

            if (!response.ok) {
                alert(data.message);
                return;
            }

            alert("Blog published successfully!");
            window.location.href = "dashboard.html";
        } catch {
            alert("Backend server is not running.");
        }
    });
}

async function deleteBlog(id) {
    const token = getToken();

    if (!token) {
        alert("Please login first.");
        return;
    }

    if (!confirm("Delete this blog?")) return;

    try {
        const response = await fetch(`${API_URL}/blogs/${id}`, {
            method: "DELETE",
            headers: {"Authorization": `Bearer ${token}`}
        });

        const data = await response.json();

        if (!response.ok) {
            alert(data.message);
            return;
        }

        alert("Blog deleted successfully!");
        renderDashboard();
    } catch {
        alert("Backend server is not running.");
    }
}

function updateAuthLink() {
    const link = document.getElementById("authLink");
    if (!link) return;

    const user = getUser();

    if (user) {
        link.textContent = "Logout";
        link.href = "#";
        link.onclick = event => {
            event.preventDefault();
            localStorage.removeItem("token");
            localStorage.removeItem("user");
            window.location.href = "index.html";
        };
    } else {
        link.textContent = "Login";
        link.href = "login.html";
    }
}

document.addEventListener("DOMContentLoaded", () => {
    updateAuthLink();
    renderHome();
    renderDashboard();
    renderDetail();
});
