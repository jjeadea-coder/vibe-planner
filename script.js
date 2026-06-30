const STORAGE_KEY = "summerStudyPlannerData";

const defaultData = {
  dailyGoal: "",
  notes: [],
  codeNotes: [],
  markdownNotes: [],
  galleryImages: [],
  pomodoroStats: {
    completedSessions: 0,
    totalFocusMinutes: 0
  }
};

let appData = loadData();
let timerInterval = null;
let isRunning = false;
let mode = "focus";
let currentRound = 1;
let remainingSeconds = 25 * 60;
let selectedImageData = "";

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => document.querySelectorAll(selector);

const todayText = $("#todayText");
const dailyGoalInput = $("#dailyGoalInput");
const timerDisplay = $("#timerDisplay");
const timerModeBadge = $("#timerModeBadge");
const roundInfo = $("#roundInfo");
const completedSessions = $("#completedSessions");
const totalFocusMinutes = $("#totalFocusMinutes");

function loadData() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? { ...defaultData, ...JSON.parse(saved) } : structuredClone(defaultData);
  } catch (error) {
    console.error(error);
    return structuredClone(defaultData);
  }
}

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(appData));
}

function makeId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function formatDate(date = new Date()) {
  return new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "long"
  }).format(date);
}

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60).toString().padStart(2, "0");
  const secs = (seconds % 60).toString().padStart(2, "0");
  return `${minutes}:${secs}`;
}

function getTimerSettings() {
  return {
    focus: Math.max(1, Number($("#focusInput").value || 25)),
    shortBreak: Math.max(1, Number($("#shortBreakInput").value || 5)),
    longBreak: Math.max(1, Number($("#longBreakInput").value || 15)),
    rounds: Math.max(1, Number($("#roundInput").value || 4))
  };
}

function getModeSeconds(targetMode = mode) {
  const settings = getTimerSettings();
  if (targetMode === "focus") return settings.focus * 60;
  if (targetMode === "longBreak") return settings.longBreak * 60;
  return settings.shortBreak * 60;
}

function updateTimerUI() {
  timerDisplay.textContent = formatTime(remainingSeconds);

  const modeLabel = mode === "focus" ? "집중" : mode === "shortBreak" ? "짧은 휴식" : "긴 휴식";
  timerModeBadge.textContent = modeLabel;
  timerModeBadge.style.background = mode === "focus" ? "var(--leaf-green)" : "var(--ocean-blue)";

  const settings = getTimerSettings();
  roundInfo.textContent = `포모도로 ${currentRound} / ${settings.rounds}회차`;
}

function startTimer() {
  if (isRunning) return;
  isRunning = true;

  timerInterval = setInterval(() => {
    if (remainingSeconds > 0) {
      remainingSeconds -= 1;
      updateTimerUI();
      return;
    }

    completeCurrentMode();
  }, 1000);
}

function pauseTimer() {
  isRunning = false;
  clearInterval(timerInterval);
}

function resetTimer() {
  pauseTimer();
  mode = "focus";
  currentRound = 1;
  remainingSeconds = getModeSeconds("focus");
  updateTimerUI();
}

function completeCurrentMode() {
  pauseTimer();
  const settings = getTimerSettings();

  if (mode === "focus") {
    appData.pomodoroStats.completedSessions += 1;
    appData.pomodoroStats.totalFocusMinutes += settings.focus;
    saveData();
    renderStats();

    if (currentRound >= settings.rounds) {
      mode = "longBreak";
      showToast("집중 완료! 긴 휴식 시간입니다. 🏖️");
    } else {
      mode = "shortBreak";
      showToast("집중 완료! 짧은 휴식 시간입니다. 🌊");
    }
  } else {
    if (mode === "longBreak") {
      currentRound = 1;
      showToast("긴 휴식 완료! 새 포모도로를 시작해보세요. 🌴");
    } else {
      currentRound += 1;
      showToast("휴식 완료! 다시 집중할 시간입니다. 🍉");
    }
    mode = "focus";
  }

  remainingSeconds = getModeSeconds(mode);
  updateTimerUI();
}

function renderStats() {
  completedSessions.textContent = `${appData.pomodoroStats.completedSessions}회`;
  totalFocusMinutes.textContent = `${appData.pomodoroStats.totalFocusMinutes}분`;
}

function switchTab(tabName) {
  $$(".tab-btn").forEach((button) => {
    button.classList.toggle("active", button.dataset.tab === tabName);
  });

  $$(".tab-content").forEach((content) => content.classList.remove("active"));
  $(`#${tabName}Tab`).classList.add("active");
}

function escapeHTML(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function markdownToHTML(markdown) {
  let html = escapeHTML(markdown);

  html = html
    .replace(/^### (.*$)/gim, "<h3>$1</h3>")
    .replace(/^## (.*$)/gim, "<h2>$1</h2>")
    .replace(/^# (.*$)/gim, "<h1>$1</h1>")
    .replace(/\*\*(.*?)\*\*/gim, "<strong>$1</strong>")
    .replace(/`([^`]+)`/gim, "<code>$1</code>")
    .replace(/^\- (.*$)/gim, "<li>$1</li>")
    .replace(/\n/gim, "<br>");

  html = html.replace(/(<li>.*?<\/li>)/gims, "<ul>$1</ul>");
  return html || "<p>마크다운 미리보기가 여기에 표시됩니다.</p>";
}

function renderNotes() {
  const list = $("#noteList");
  list.innerHTML = appData.notes.map((note) => `
    <article class="saved-item">
      <h3>${escapeHTML(note.title)}</h3>
      <small>${escapeHTML(note.createdAt)}</small>
      <p>${escapeHTML(note.content).replaceAll("\n", "<br>")}</p>
      <div class="item-actions">
        <button onclick="editNote('${note.id}')">수정</button>
        <button onclick="deleteItem('notes', '${note.id}')">삭제</button>
      </div>
    </article>
  `).join("");
}

function renderCodeNotes() {
  const list = $("#codeList");
  list.innerHTML = appData.codeNotes.map((note) => `
    <article class="saved-item">
      <h3>${escapeHTML(note.title)}</h3>
      <small>${escapeHTML(note.language)} · ${escapeHTML(note.createdAt)}</small>
      <pre><code>${escapeHTML(note.code)}</code></pre>
      <div class="item-actions">
        <button onclick="editCodeNote('${note.id}')">수정</button>
        <button onclick="copySavedCode('${note.id}')">복사</button>
        <button onclick="deleteItem('codeNotes', '${note.id}')">삭제</button>
      </div>
    </article>
  `).join("");
}

function renderMarkdownNotes() {
  const list = $("#markdownList");
  list.innerHTML = appData.markdownNotes.map((note) => `
    <article class="saved-item">
      <h3>${escapeHTML(note.title)}</h3>
      <small>${escapeHTML(note.createdAt)}</small>
      <div class="markdown-preview">${markdownToHTML(note.markdown)}</div>
      <div class="item-actions">
        <button onclick="editMarkdownNote('${note.id}')">수정</button>
        <button onclick="deleteItem('markdownNotes', '${note.id}')">삭제</button>
      </div>
    </article>
  `).join("");
}

function renderGallery() {
  const list = $("#galleryList");
  list.innerHTML = appData.galleryImages.map((image) => `
    <article class="gallery-item">
      <img src="${image.imageData}" alt="${escapeHTML(image.title)}" />
      <h3>${escapeHTML(image.title)}</h3>
      <button onclick="deleteItem('galleryImages', '${image.id}')">삭제</button>
    </article>
  `).join("");
}

function deleteItem(collectionName, id) {
  appData[collectionName] = appData[collectionName].filter((item) => item.id !== id);
  saveData();
  renderAll();
  showToast("삭제되었습니다.");
}

function editNote(id) {
  const note = appData.notes.find((item) => item.id === id);
  if (!note) return;
  $("#noteTitle").value = note.title;
  $("#noteContent").value = note.content;
  deleteItem("notes", id);
}

function editCodeNote(id) {
  const note = appData.codeNotes.find((item) => item.id === id);
  if (!note) return;
  $("#codeTitle").value = note.title;
  $("#codeLanguage").value = note.language;
  $("#codeContent").value = note.code;
  deleteItem("codeNotes", id);
}

function editMarkdownNote(id) {
  const note = appData.markdownNotes.find((item) => item.id === id);
  if (!note) return;
  $("#markdownTitle").value = note.title;
  $("#markdownInput").value = note.markdown;
  $("#markdownPreview").innerHTML = markdownToHTML(note.markdown);
  deleteItem("markdownNotes", id);
}

async function copySavedCode(id) {
  const note = appData.codeNotes.find((item) => item.id === id);
  if (!note) return;
  await navigator.clipboard.writeText(note.code);
  showToast("코드가 복사되었습니다.");
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 2200);
}

function renderAll() {
  renderStats();
  renderNotes();
  renderCodeNotes();
  renderMarkdownNotes();
  renderGallery();
}

function initEvents() {
  dailyGoalInput.addEventListener("input", () => {
    appData.dailyGoal = dailyGoalInput.value;
    saveData();
  });

  $("#startBtn").addEventListener("click", startTimer);
  $("#pauseBtn").addEventListener("click", pauseTimer);
  $("#resetBtn").addEventListener("click", resetTimer);
  $("#applyTimerBtn").addEventListener("click", () => {
    resetTimer();
    showToast("타이머 설정이 적용되었습니다.");
  });

  $("#clearStatsBtn").addEventListener("click", () => {
    appData.pomodoroStats = { completedSessions: 0, totalFocusMinutes: 0 };
    saveData();
    renderStats();
    showToast("학습 기록이 초기화되었습니다.");
  });

  $$(".tab-btn").forEach((button) => {
    button.addEventListener("click", () => switchTab(button.dataset.tab));
  });

  $("#saveNoteBtn").addEventListener("click", () => {
    const title = $("#noteTitle").value.trim();
    const content = $("#noteContent").value.trim();
    if (!title || !content) return showToast("메모 제목과 내용을 입력하세요.");

    appData.notes.unshift({ id: makeId(), title, content, createdAt: formatDate() });
    saveData();
    $("#noteTitle").value = "";
    $("#noteContent").value = "";
    renderNotes();
    showToast("메모가 저장되었습니다.");
  });

  $("#saveCodeBtn").addEventListener("click", () => {
    const title = $("#codeTitle").value.trim();
    const language = $("#codeLanguage").value;
    const code = $("#codeContent").value.trim();
    if (!title || !code) return showToast("코드 제목과 내용을 입력하세요.");

    appData.codeNotes.unshift({ id: makeId(), title, language, code, createdAt: formatDate() });
    saveData();
    $("#codeTitle").value = "";
    $("#codeContent").value = "";
    renderCodeNotes();
    showToast("코드 노트가 저장되었습니다.");
  });

  $("#copyCodeBtn").addEventListener("click", async () => {
    const code = $("#codeContent").value;
    if (!code.trim()) return showToast("복사할 코드가 없습니다.");
    await navigator.clipboard.writeText(code);
    showToast("현재 코드가 복사되었습니다.");
  });

  $("#markdownInput").addEventListener("input", (event) => {
    $("#markdownPreview").innerHTML = markdownToHTML(event.target.value);
  });

  $("#saveMarkdownBtn").addEventListener("click", () => {
    const title = $("#markdownTitle").value.trim();
    const markdown = $("#markdownInput").value.trim();
    if (!title || !markdown) return showToast("마크다운 제목과 내용을 입력하세요.");

    appData.markdownNotes.unshift({ id: makeId(), title, markdown, createdAt: formatDate() });
    saveData();
    $("#markdownTitle").value = "";
    $("#markdownInput").value = "";
    $("#markdownPreview").innerHTML = markdownToHTML("");
    renderMarkdownNotes();
    showToast("마크다운 노트가 저장되었습니다.");
  });

  $("#imageInput").addEventListener("change", (event) => {
    const file = event.target.files[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      showToast("이미지 파일만 선택할 수 있습니다.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      selectedImageData = reader.result;
      $("#imagePreviewBox").innerHTML = `<img src="${selectedImageData}" alt="이미지 미리보기" />`;
    };
    reader.readAsDataURL(file);
  });

  $("#saveImageBtn").addEventListener("click", () => {
    const title = $("#imageTitle").value.trim();
    if (!title || !selectedImageData) return showToast("이미지 제목과 파일을 선택하세요.");

    appData.galleryImages.unshift({ id: makeId(), title, imageData: selectedImageData, createdAt: formatDate() });
    saveData();
    selectedImageData = "";
    $("#imageTitle").value = "";
    $("#imageInput").value = "";
    $("#imagePreviewBox").textContent = "미리보기";
    renderGallery();
    showToast("이미지가 갤러리에 저장되었습니다.");
  });
}

function init() {
  todayText.textContent = formatDate();
  dailyGoalInput.value = appData.dailyGoal || "";
  remainingSeconds = getModeSeconds("focus");
  updateTimerUI();
  renderAll();
  initEvents();
}

init();
