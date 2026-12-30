const START_HOUR = 7;
const END_HOUR = 20;
const SLOT_MINUTES = 60;
const ROW_HEIGHT = 56;
const GUEST_STORAGE_KEY = "uniplan_guest_courses_v1";
const THEME_STORAGE_KEY = "uniplan_theme_v1";

const themeToggle = document.getElementById("theme-toggle");
const themeLabel = document.getElementById("theme-label");

const modal = document.getElementById("course-modal");
const openModalBtn = document.getElementById("open-course-modal");
const closeModalBtn = document.getElementById("close-course-modal");
const form = document.getElementById("course-form");
const formError = document.getElementById("form-error");
const searchInput = document.getElementById("course-search");
const courseList = document.getElementById("course-list");
const clearScheduleBtn = document.getElementById("clear-schedule");
const scheduleGrid = document.getElementById("schedule-grid");

const authModal = document.getElementById("auth-modal");
const closeAuthModalBtn = document.getElementById("close-auth-modal");
const authForm = document.getElementById("auth-form");
const authError = document.getElementById("auth-error");
const authTitle = authModal ? authModal.querySelector("h2") : null;
const authSubmitBtn = authForm ? authForm.querySelector('button[type="submit"]') : null;
const authToggleBtn = document.getElementById("auth-toggle-mode");
const authUserLabel = document.getElementById("auth-user-label");
const authLogoutBtn = document.getElementById("auth-logout-btn");
const authEmailRow = document.getElementById("auth-email-row");
const authConfirmRow = document.getElementById("auth-confirm-row");
const authEmailInput = authForm ? authForm.elements.email : null;
const authPasswordInput = authForm ? authForm.elements.password : null;
const authConfirmInput = authForm ? authForm.elements.password_confirm : null;
const openAuthBtn =
  document.getElementById("open-auth-modal") ||
  document.getElementById("account-btn");

let courses = [];
let editingCourseId = null;
let currentUser = null;
let authMode = "login";

const modalTitle = modal ? modal.querySelector("h2") : null;
const modalEyebrow = modal ? modal.querySelector(".eyebrow") : null;
const submitBtn = form ? form.querySelector('button[type="submit"]') : null;

function applyTheme(theme) {
  const normalized = theme === "light" ? "light" : "dark";
  document.documentElement.dataset.theme = normalized;
  if (themeToggle) {
    themeToggle.checked = normalized === "light";
  }
  if (themeLabel) {
    themeLabel.textContent = normalized === "light" ? "Világos" : "Sötét";
  }
}

function initTheme() {
  let saved = null;
  try {
    saved = localStorage.getItem(THEME_STORAGE_KEY);
  } catch {
    saved = null;
  }
  if (!saved && window.matchMedia) {
    saved = window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
  }
  applyTheme(saved || "dark");
}

initTheme();

if (themeToggle) {
  themeToggle.addEventListener("change", () => {
    const next = themeToggle.checked ? "light" : "dark";
    applyTheme(next);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // storage tiltva
    }
  });
}

function getCookie(name) {
  const value = `; ${document.cookie}`;
  const parts = value.split(`; ${name}=`);
  if (parts.length === 2) {
    return decodeURIComponent(parts.pop().split(";").shift());
  }
  return "";
}

async function apiRequest(url, options = {}) {
  const headers = { ...(options.headers || {}) };
  const method = (options.method || "GET").toUpperCase();

  if (method !== "GET" && method !== "HEAD") {
    headers["X-CSRFToken"] = getCookie("csrftoken");
  }
  if (options.body && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(url, {
    credentials: "same-origin",
    ...options,
    headers,
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(payload.error || `HTTP ${response.status}`);
    err.status = response.status;
    throw err;
  }
  return payload;
}

function toMinutes(hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

function readGuestCourses() {
  try {
    const raw = localStorage.getItem(GUEST_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeGuestCourses(list) {
  localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(list));
}

function filterCourses(list, query = "") {
  const q = query.trim().toLowerCase();
  if (!q) return list;
  return list.filter(
    (c) =>
      String(c.name || "").toLowerCase().includes(q) ||
      String(c.code || "").toLowerCase().includes(q) ||
      String(c.room || "").toLowerCase().includes(q)
  );
}

function hasGuestOverlap(day, start, end, excludeId = null) {
  const s = toMinutes(start);
  const e = toMinutes(end);
  return readGuestCourses().some((c) => {
    if (excludeId !== null && c.id === excludeId) return false;
    if (Number(c.day) !== Number(day)) return false;
    return toMinutes(c.start) < e && toMinutes(c.end) > s;
  });
}

function updateAuthUI() {
  if (authUserLabel) {
    authUserLabel.textContent = currentUser ? currentUser.username : "";
    authUserLabel.hidden = !currentUser;
  }
  if (openAuthBtn) {
    openAuthBtn.hidden = false;
    if (currentUser) {
      openAuthBtn.classList.add("icon-button");
      openAuthBtn.classList.remove("auth-login-button");
      openAuthBtn.textContent = currentUser.username.slice(0, 2).toUpperCase();
      openAuthBtn.setAttribute("aria-label", "Profil / Fiók");
    } else {
      openAuthBtn.classList.remove("icon-button");
      openAuthBtn.classList.add("auth-login-button");
      openAuthBtn.textContent = "Bejelentkezés";
      openAuthBtn.setAttribute("aria-label", "Bejelentkezés / Regisztráció");
    }
  }
  if (authLogoutBtn) {
    authLogoutBtn.hidden = !currentUser;
  }
}

function openAuthModal(mode = "login") {
  authMode = mode;
  if (authError) authError.textContent = "";
  if (authForm) authForm.reset();

  const isRegister = mode === "register";

  if (authTitle) {
    authTitle.textContent = isRegister ? "Regisztráció" : "Bejelentkezés";
  }
  if (authSubmitBtn) {
    authSubmitBtn.textContent = isRegister ? "Fiók létrehozása" : "Belépés";
  }
  if (authToggleBtn) {
    authToggleBtn.textContent = isRegister
      ? "Már van fiókod? Jelentkezz be"
      : "Nincs még fiókod? Regisztrálj";
  }

  if (authEmailRow) authEmailRow.hidden = !isRegister;
  if (authConfirmRow) authConfirmRow.hidden = !isRegister;

  if (authPasswordInput) {
    authPasswordInput.setAttribute(
      "autocomplete",
      isRegister ? "new-password" : "current-password"
    );
  }
  if (authConfirmInput) {
    authConfirmInput.required = isRegister;
  }

  if (authModal && !authModal.open) {
    authModal.showModal();
  }
}

function openCourseModal(course = null) {
  formError.textContent = "";
  form.reset();

  if (course) {
    editingCourseId = course.id;
    if (modalEyebrow) modalEyebrow.textContent = "Szerkesztés";
    if (modalTitle) modalTitle.textContent = "Kurzus módosítása";
    if (submitBtn) submitBtn.textContent = "Változtatások mentése";

    if (form.elements.name) form.elements.name.value = course.name;
    if (form.elements.code) form.elements.code.value = course.code;
    if (form.elements.day) form.elements.day.value = String(course.day);
    if (form.elements.color) form.elements.color.value = course.color;
    if (form.elements.start) form.elements.start.value = course.start;
    if (form.elements.end) form.elements.end.value = course.end;
    if (form.elements.room) form.elements.room.value = course.room || "";
  } else {
    editingCourseId = null;
    if (modalEyebrow) modalEyebrow.textContent = "Új kurzus";
    if (modalTitle) modalTitle.textContent = "Kurzus hozzáadása";
    if (submitBtn) submitBtn.textContent = "Kurzus hozzáadása";
  }

  modal.showModal();
}

function renderCourseList() {
  courseList.innerHTML = "";
  if (courses.length === 0) {
    courseList.innerHTML = '<p class="empty-state">Még nincs felvett kurzus.</p>';
    return;
  }

  for (const course of courses) {
    const item = document.createElement("div");
    item.className = `course-item color-${course.color}`;
    item.dataset.courseId = String(course.id);
    item.style.cursor = "pointer";

    const info = document.createElement("div");
    info.innerHTML = `<strong>${course.code}</strong> · ${course.name}<br><small>${course.start}–${course.end}${course.room ? ` · ${course.room}` : ""}</small>`;

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "delete-course";
    delBtn.setAttribute("aria-label", `${course.name} törlése`);
    delBtn.textContent = "×";
    delBtn.addEventListener("click", async () => {
      try {
        if (currentUser) {
          await apiRequest(`/api/courses/${course.id}/`, { method: "DELETE" });
        } else {
          const next = readGuestCourses().filter((c) => c.id !== course.id);
          writeGuestCourses(next);
        }
        await loadCourses(searchInput.value);
      } catch (err) {
        alert(err.message);
      }
    });

    item.append(info, delBtn);
    courseList.appendChild(item);
  }
}

function renderGrid() {
  scheduleGrid.querySelectorAll(".time-slot, .course-block").forEach((el) => el.remove());

  const totalHours = END_HOUR - START_HOUR;
  scheduleGrid.style.gridTemplateRows = `48px repeat(${totalHours}, ${ROW_HEIGHT}px)`;

  for (let hour = START_HOUR; hour < END_HOUR; hour += 1) {
    const rowIndex = hour - START_HOUR + 2;

    const label = document.createElement("div");
    label.className = "time-slot time-label";
    label.style.gridColumn = "1";
    label.style.gridRow = `${rowIndex}`;
    label.textContent = `${String(hour).padStart(2, "0")}:00`;
    scheduleGrid.appendChild(label);

    for (let day = 1; day <= 5; day += 1) {
      const cell = document.createElement("div");
      cell.className = "time-slot";
      cell.style.gridColumn = `${day + 1}`;
      cell.style.gridRow = `${rowIndex}`;
      scheduleGrid.appendChild(cell);
    }
  }

  for (const course of courses) {
    const startMin = toMinutes(course.start);
    const endMin = toMinutes(course.end);
    const baseMin = START_HOUR * 60;

    const topPx = ((startMin - baseMin) / SLOT_MINUTES) * ROW_HEIGHT;
    const heightPx = Math.max(24, ((endMin - startMin) / SLOT_MINUTES) * ROW_HEIGHT);

    const block = document.createElement("div");
    block.className = `course-block color-${course.color}`;
    block.dataset.courseId = String(course.id);
    block.style.gridColumn = `${course.day + 1}`;
    block.style.gridRow = `2 / span ${totalHours}`;
    block.style.marginTop = `${topPx}px`;
    block.style.height = `${heightPx}px`;
    block.style.position = "relative";
    block.style.zIndex = "2";
    block.style.pointerEvents = "auto";
    block.style.cursor = "pointer";
    block.innerHTML = `<strong>${course.code}</strong><span>${course.name}</span><small>${course.start}–${course.end}${course.room ? ` · ${course.room}` : ""}</small>`;

    scheduleGrid.appendChild(block);
  }
}

async function loadCourses(query = "") {
  if (!currentUser) {
    courses = filterCourses(readGuestCourses(), query);
    renderCourseList();
    renderGrid();
    return;
  }

  const qs = query.trim() ? `?q=${encodeURIComponent(query.trim())}` : "";
  const data = await apiRequest(`/api/courses/${qs}`);
  courses = data.courses || [];
  renderCourseList();
  renderGrid();
}

async function syncGuestCoursesToAccount() {
  const guestCourses = readGuestCourses();
  if (guestCourses.length === 0) return;

  for (const c of guestCourses) {
    try {
      await apiRequest("/api/courses/", {
        method: "POST",
        body: JSON.stringify({
          name: c.name,
          code: c.code,
          day: Number(c.day),
          color: c.color || "blue",
          start: c.start,
          end: c.end,
          room: c.room || "",
        }),
      });
    } catch {
      // Ütköző vagy érvénytelen vendég-kurzust átugorjuk
    }
  }
  localStorage.removeItem(GUEST_STORAGE_KEY);
}

async function initSession() {
  try {
    const me = await apiRequest("/api/auth/me/");
    currentUser = me.authenticated ? me.user : null;
  } catch {
    currentUser = null;
  }
  updateAuthUI();
  await loadCourses(searchInput ? searchInput.value : "");
}

if (openAuthBtn) {
  openAuthBtn.style.cursor = "pointer";
  openAuthBtn.addEventListener("click", () => {
    openAuthModal("login");
  });
}

if (closeAuthModalBtn && authModal) {
  closeAuthModalBtn.addEventListener("click", () => authModal.close());
}

if (authToggleBtn) {
  authToggleBtn.addEventListener("click", () => {
    openAuthModal(authMode === "login" ? "register" : "login");
  });
}

if (authForm) {
  authForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (authError) authError.textContent = "";

    const fd = new FormData(authForm);
    const username = String(fd.get("username") || "").trim();
    const password = String(fd.get("password") || "");
    const email = String(fd.get("email") || "").trim();
    const passwordConfirm = String(fd.get("password_confirm") || "");

    if (authMode === "register" && password !== passwordConfirm) {
      if (authError) authError.textContent = "A két jelszó nem egyezik.";
      return;
    }

    const payload =
      authMode === "register"
        ? { username, email, password, password_confirm: passwordConfirm }
        : { username, password };

    const endpoint =
      authMode === "login" ? "/api/auth/login/" : "/api/auth/register/";

    try {
      const res = await apiRequest(endpoint, {
        method: "POST",
        body: JSON.stringify(payload),
      });
      currentUser = res.user;
      updateAuthUI();
      if (authModal && authModal.open) authModal.close();
      await syncGuestCoursesToAccount();
      await loadCourses(searchInput ? searchInput.value : "");
    } catch (err) {
      if (authError) authError.textContent = err.message;
    }
  });
}

if (authLogoutBtn) {
  authLogoutBtn.addEventListener("click", async () => {
    try {
      await apiRequest("/api/auth/logout/", { method: "POST" });
      currentUser = null;
      updateAuthUI();
      await loadCourses(searchInput ? searchInput.value : "");
    } catch (err) {
      alert(err.message);
    }
  });
}

courseList.addEventListener("click", (event) => {
  if (event.target.closest(".delete-course")) return;
  const item = event.target.closest(".course-item");
  if (!item) return;
  const courseId = Number(item.dataset.courseId);
  const course = courses.find((c) => c.id === courseId);
  if (course) openCourseModal(course);
});

scheduleGrid.addEventListener("click", (event) => {
  const block = event.target.closest(".course-block");
  if (!block) return;
  const courseId = Number(block.dataset.courseId);
  const course = courses.find((c) => c.id === courseId);
  if (course) openCourseModal(course);
});

openModalBtn.addEventListener("click", () => openCourseModal(null));

closeModalBtn.addEventListener("click", () => {
  editingCourseId = null;
  modal.close();
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  formError.textContent = "";

  const fd = new FormData(form);
  const payload = {
    name: String(fd.get("name") || "").trim(),
    code: String(fd.get("code") || "").trim(),
    day: Number(fd.get("day")),
    color: String(fd.get("color") || "blue"),
    start: String(fd.get("start") || ""),
    end: String(fd.get("end") || ""),
    room: String(fd.get("room") || "").trim(),
  };

  if (toMinutes(payload.end) <= toMinutes(payload.start)) {
    formError.textContent = "A befejezésnek a kezdés után kell lennie.";
    return;
  }

  const isEditing = editingCourseId !== null;

  try {
    if (currentUser) {
      const url = isEditing ? `/api/courses/${editingCourseId}/` : "/api/courses/";
      const method = isEditing ? "PATCH" : "POST";
      await apiRequest(url, { method, body: JSON.stringify(payload) });
    } else {
      if (hasGuestOverlap(payload.day, payload.start, payload.end, editingCourseId)) {
        formError.textContent = "Ezen a napon már van kurzus az átfedő időszakban.";
        return;
      }
      const list = readGuestCourses();
      if (isEditing) {
        const idx = list.findIndex((c) => c.id === editingCourseId);
        if (idx !== -1) list[idx] = { ...list[idx], ...payload };
      } else {
        const nextId = list.reduce((m, c) => Math.max(m, Number(c.id) || 0), 0) + 1;
        list.push({ id: nextId, ...payload });
      }
      writeGuestCourses(list);
    }

    editingCourseId = null;
    modal.close();
    await loadCourses(searchInput.value);
  } catch (err) {
    formError.textContent = err.message;
  }
});

clearScheduleBtn.addEventListener("click", async () => {
  try {
    if (currentUser) {
      await apiRequest("/api/courses/", { method: "DELETE" });
    } else {
      writeGuestCourses([]);
    }
    await loadCourses(searchInput.value);
  } catch (err) {
    alert(err.message);
  }
});

searchInput.addEventListener("input", () => {
  loadCourses(searchInput.value).catch((err) => {
    formError.textContent = err.message;
  });
});

document.addEventListener("DOMContentLoaded", () => {
  initSession().catch((err) => {
    courseList.innerHTML = `<p class="form-error">${err.message}</p>`;
  });
});