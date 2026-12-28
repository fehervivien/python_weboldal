const START_HOUR = 7;
const END_HOUR = 20;
const SLOT_MINUTES = 60;
const ROW_HEIGHT = 56;

const modal = document.getElementById("course-modal");
const openModalBtn = document.getElementById("open-course-modal");
const closeModalBtn = document.getElementById("close-course-modal");
const form = document.getElementById("course-form");
const formError = document.getElementById("form-error");
const searchInput = document.getElementById("course-search");
const courseList = document.getElementById("course-list");
const clearScheduleBtn = document.getElementById("clear-schedule");
const scheduleGrid = document.getElementById("schedule-grid");

let courses = [];
let editingCourseId = null;

const modalTitle = modal ? modal.querySelector("h2") : null;
const modalEyebrow = modal ? modal.querySelector(".eyebrow") : null;
const submitBtn = form ? form.querySelector('button[type="submit"]') : null;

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
    throw new Error(payload.error || `HTTP ${response.status}`);
  }
  return payload;
}

function toMinutes(hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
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
        await apiRequest(`/api/courses/${course.id}/`, { method: "DELETE" });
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
  const qs = query.trim() ? `?q=${encodeURIComponent(query.trim())}` : "";
  const data = await apiRequest(`/api/courses/${qs}`);
  courses = data.courses || [];
  renderCourseList();
  renderGrid();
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
  const body = JSON.stringify({
    name: fd.get("name"),
    code: fd.get("code"),
    day: Number(fd.get("day")),
    color: fd.get("color"),
    start: fd.get("start"),
    end: fd.get("end"),
    room: fd.get("room") || "",
  });

  const isEditing = editingCourseId !== null;
  const url = isEditing ? `/api/courses/${editingCourseId}/` : "/api/courses/";
  const method = isEditing ? "PATCH" : "POST";

  try {
    await apiRequest(url, { method, body });
    editingCourseId = null;
    modal.close();
    await loadCourses(searchInput.value);
  } catch (err) {
    formError.textContent = err.message;
  }
});

clearScheduleBtn.addEventListener("click", async () => {
  try {
    await apiRequest("/api/courses/", { method: "DELETE" });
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
  loadCourses().catch((err) => {
    courseList.innerHTML = `<p class="form-error">${err.message}</p>`;
  });
});