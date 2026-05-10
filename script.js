const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const storageKey = "monmouth-app-accounts-v1";
const sessionStorageKey = "monmouth-app-session-v1";
const oldDemoStorageKey = "monmouth-app-state";
const apiBase = location.protocol === "file:" ? "http://127.0.0.1:5173" : "";

try {
  localStorage.removeItem(oldDemoStorageKey);
} catch {
  console.warn("The Monmouth App could not clear old demo data in this browser.");
}

const emptyState = {
  currentUserId: null,
  selectedFriendId: null,
  users: [],
  messages: {},
};

let state = structuredClone(emptyState);
let serverOnline = false;

const els = {
  authScreen: document.querySelector("#authScreen"),
  appShell: document.querySelector("#appShell"),
  loginForm: document.querySelector("#loginForm"),
  signupForm: document.querySelector("#signupForm"),
  loginMessage: document.querySelector("#loginMessage"),
  signupMessage: document.querySelector("#signupMessage"),
  storageStatus: document.querySelector("#storageStatus"),
  currentUsername: document.querySelector("#currentUsername"),
  logoutButton: document.querySelector("#logoutButton"),
  navTabs: document.querySelectorAll(".nav-tab"),
  viewTitle: document.querySelector("#viewTitle"),
  views: {
    messages: document.querySelector("#messagesView"),
    "my-timetable": document.querySelector("#myTimetableView"),
    friends: document.querySelector("#friendsView"),
  },
  messageCount: document.querySelector("#messageCount"),
  lessonCount: document.querySelector("#lessonCount"),
  friendCount: document.querySelector("#friendCount"),
  todayName: document.querySelector("#todayName"),
  todayLessons: document.querySelector("#todayLessons"),
  conversationList: document.querySelector("#conversationList"),
  chatFriendName: document.querySelector("#chatFriendName"),
  chatFriendMeta: document.querySelector("#chatFriendMeta"),
  chatMessages: document.querySelector("#chatMessages"),
  messageForm: document.querySelector("#messageForm"),
  messageInput: document.querySelector("#messageInput"),
  viewFriendTimetable: document.querySelector("#viewFriendTimetable"),
  addLessonButton: document.querySelector("#addLessonButton"),
  lessonForm: document.querySelector("#lessonForm"),
  cancelLesson: document.querySelector("#cancelLesson"),
  myTimetable: document.querySelector("#myTimetable"),
  friendGrid: document.querySelector("#friendGrid"),
  timetableDialog: document.querySelector("#timetableDialog"),
  dialogFriendName: document.querySelector("#dialogFriendName"),
  friendTimetable: document.querySelector("#friendTimetable"),
  closeDialog: document.querySelector("#closeDialog"),
  newChatButton: document.querySelector("#newChatButton"),
};

async function loadState() {
  const serverState = await readServerState();
  if (serverState) {
    const session = readSavedSession();
    return {
      ...serverState,
      currentUserId: session.currentUserId,
      selectedFriendId: session.selectedFriendId,
    };
  }

  const stored = readSavedState();
  if (!stored) return structuredClone(emptyState);

  try {
    return { ...structuredClone(emptyState), ...JSON.parse(stored) };
  } catch {
    return structuredClone(emptyState);
  }
}

function saveState() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
    localStorage.setItem(
      sessionStorageKey,
      JSON.stringify({
        currentUserId: state.currentUserId,
        selectedFriendId: state.selectedFriendId,
      }),
    );
  } catch {
    console.warn("The Monmouth App could not save data in this browser.");
  }

  writeServerState();
}

function readSavedState() {
  try {
    return localStorage.getItem(storageKey);
  } catch {
    return null;
  }
}

function readSavedSession() {
  try {
    return { ...{ currentUserId: null, selectedFriendId: null }, ...JSON.parse(localStorage.getItem(sessionStorageKey)) };
  } catch {
    return { currentUserId: null, selectedFriendId: null };
  }
}

async function readServerState() {
  try {
    const response = await fetch(`${apiBase}/api/state`, { cache: "no-store" });
    if (!response.ok) return null;
    serverOnline = true;
    return { ...structuredClone(emptyState), ...(await response.json()) };
  } catch {
    serverOnline = false;
    return null;
  }
}

async function writeServerState() {
  try {
    await fetch(`${apiBase}/api/state`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        users: state.users,
        messages: state.messages,
        currentUserId: null,
        selectedFriendId: null,
      }),
    });
    serverOnline = true;
  } catch {
    serverOnline = false;
    console.warn("The Monmouth App is using browser-only storage because the server is not running.");
  }
  renderStorageStatus();
}

function currentUser() {
  return state.users.find((user) => user.id === state.currentUserId) || null;
}

function visibleUsers() {
  return state.users.filter((user) => user.id !== state.currentUserId);
}

function selectedFriend() {
  const users = visibleUsers();
  return users.find((user) => user.id === state.selectedFriendId) || users[0] || null;
}

function lesson(subject, day, time, room, teacher = "") {
  return {
    id: makeId(),
    subject,
    day,
    time,
    room,
    teacher,
  };
}

function chat(senderId, text, time) {
  return { id: `${Date.now()}-${Math.random()}`, senderId, text, time };
}

function normaliseUsername(username) {
  return username.trim().replace(/\s+/g, " ");
}

function usernameExists(username) {
  const wanted = username.toLowerCase();
  return state.users.some((user) => user.username.toLowerCase() === wanted);
}

function makeUser(username, password) {
  return {
    id: makeId(),
    username,
    password,
    timetable: [],
  };
}

function threadKey(userA, userB) {
  return [userA, userB].sort().join("__");
}

function threadWith(friendId) {
  const me = currentUser();
  if (!me || !friendId) return [];
  const key = threadKey(me.id, friendId);
  state.messages[key] = state.messages[key] || [];
  return state.messages[key];
}

function showAuth(mode) {
  els.loginMessage.textContent = "";
  els.signupMessage.textContent = "";
}

function showApp() {
  const me = currentUser();
  renderStorageStatus();
  els.authScreen.classList.toggle("hidden", Boolean(me));
  els.appShell.classList.toggle("hidden", !me);
  if (!me) return;

  els.currentUsername.textContent = me.username;
  if (!selectedFriend()) state.selectedFriendId = null;
  renderAll();
}

function renderStorageStatus() {
  if (!els.storageStatus) return;
  els.storageStatus.textContent = serverOnline
    ? "Shared mode is connected. Users, messages, and timetables are saved to db.json."
    : "Shared mode is off. Start the local server and open http://127.0.0.1:5173 so everyone appears.";
  els.storageStatus.classList.toggle("is-connected", serverOnline);
}

function switchView(viewName) {
  els.navTabs.forEach((tab) => tab.classList.toggle("active", tab.dataset.view === viewName));
  Object.entries(els.views).forEach(([name, view]) => view.classList.toggle("active", name === viewName));
  els.viewTitle.textContent =
    viewName === "my-timetable" ? "My Lessons" : viewName === "friends" ? "Friends" : "Messages";
}

function formatTime(time) {
  if (!time) return "";
  const [hour, minute] = time.split(":");
  return `${hour}:${minute}`;
}

function sortLessons(lessons) {
  return [...lessons].sort((a, b) => days.indexOf(a.day) - days.indexOf(b.day) || a.time.localeCompare(b.time));
}

function senderName(senderId) {
  if (senderId === state.currentUserId) return "Me";
  return state.users.find((user) => user.id === senderId)?.username || "Unknown";
}

function renderCounts() {
  const me = currentUser();
  const friendIds = visibleUsers().map((user) => user.id);
  const messageTotal = friendIds.reduce((total, friendId) => total + threadWith(friendId).length, 0);
  els.messageCount.textContent = messageTotal;
  els.lessonCount.textContent = me ? me.timetable.length : 0;
  els.friendCount.textContent = friendIds.length;
}

function renderToday() {
  const me = currentUser();
  const day = new Intl.DateTimeFormat("en-GB", { weekday: "long" }).format(new Date());
  const weekday = days.includes(day) ? day : "Monday";
  const lessons = sortLessons((me?.timetable || []).filter((item) => item.day === weekday));
  els.todayName.textContent = weekday;
  els.todayLessons.innerHTML =
    lessons.length === 0
      ? `<div class="empty-state">No lessons saved for ${weekday}.</div>`
      : lessons
          .map(
            (item) => `
              <div class="today-item">
                <strong>${escapeHtml(item.subject)}</strong>
                <span>${formatTime(item.time)} | ${escapeHtml(item.room)}</span>
              </div>
            `,
          )
          .join("");
}

function renderMessages() {
  const users = visibleUsers();
  const friend = selectedFriend();
  if (friend && friend.id !== state.selectedFriendId) state.selectedFriendId = friend.id;

  els.conversationList.innerHTML =
    users.length === 0
      ? `<div class="empty-state">No other users have signed up yet.</div>`
      : users
          .map((item) => {
            const thread = threadWith(item.id);
            const latest = thread[thread.length - 1];
            return `
              <button class="conversation ${item.id === state.selectedFriendId ? "active" : ""}" data-friend-id="${item.id}" type="button">
                <strong>${escapeHtml(item.username)}</strong>
                <p>${latest ? escapeHtml(latest.text) : "Start a conversation"}</p>
              </button>
            `;
          })
          .join("");

  if (!friend) {
    els.chatFriendName.textContent = "No friends yet";
    els.chatFriendMeta.textContent = "When another user signs up, they will appear here.";
    els.chatMessages.innerHTML = `<div class="empty-state">No conversations available.</div>`;
    els.viewFriendTimetable.disabled = true;
    els.messageInput.disabled = true;
    els.messageForm.querySelector("button").disabled = true;
    return;
  }

  els.viewFriendTimetable.disabled = false;
  els.messageInput.disabled = false;
  els.messageForm.querySelector("button").disabled = false;
  els.chatFriendName.textContent = friend.username;
  els.chatFriendMeta.textContent = `${friend.timetable.length} lessons shared`;
  const thread = threadWith(friend.id);
  els.chatMessages.innerHTML =
    thread.length === 0
      ? `<div class="empty-state">No messages with ${escapeHtml(friend.username)} yet.</div>`
      : thread
          .map(
            (message) => `
              <div class="message ${message.senderId === state.currentUserId ? "me" : ""}">
                ${escapeHtml(message.text)}
                <small>${escapeHtml(senderName(message.senderId))} | ${escapeHtml(message.time)}</small>
              </div>
            `,
          )
          .join("");
  els.chatMessages.scrollTop = els.chatMessages.scrollHeight;
}

function renderTimetable(target, lessons, includeActions = false) {
  target.innerHTML = days
    .map((day) => {
      const dayLessons = sortLessons(lessons.filter((item) => item.day === day));
      return `
        <section class="day-column">
          <h3>${day}</h3>
          <div class="lesson-list">
            ${
              dayLessons.length
                ? dayLessons.map((item) => renderLesson(item, includeActions)).join("")
                : `<div class="empty-state">Free</div>`
            }
          </div>
        </section>
      `;
    })
    .join("");
}

function renderLesson(item, includeActions) {
  return `
    <article class="lesson-card">
      <strong>${escapeHtml(item.subject)}</strong>
      <p>${formatTime(item.time)} | ${escapeHtml(item.room)}</p>
      <p>${escapeHtml(item.teacher || "Teacher not added")}</p>
      ${
        includeActions
          ? `<div class="lesson-actions">
              <button class="tiny-button danger" data-delete-lesson="${item.id}" type="button">Delete</button>
            </div>`
          : ""
      }
    </article>
  `;
}

function renderFriends() {
  const users = visibleUsers();
  els.friendGrid.innerHTML =
    users.length === 0
      ? `<div class="empty-state">No other users have signed up yet. Create another account to see it appear here.</div>`
      : users
          .map(
            (friend) => `
              <article class="friend-card">
                <div class="avatar-row">
                  <div class="avatar">${escapeHtml(friend.username.slice(0, 1).toUpperCase())}</div>
                  <div>
                    <strong>${escapeHtml(friend.username)}</strong>
                    <p>${friend.timetable.length} lessons shared</p>
                  </div>
                </div>
                <div class="friend-actions">
                  <button class="tiny-button" data-message-friend="${friend.id}" type="button">Message</button>
                  <button class="tiny-button" data-open-timetable="${friend.id}" type="button">Timetable</button>
                </div>
              </article>
            `,
          )
          .join("");
}

function renderAll() {
  const me = currentUser();
  if (!me) return;
  renderCounts();
  renderToday();
  renderMessages();
  renderTimetable(els.myTimetable, me.timetable, true);
  renderFriends();
}

function openFriendTimetable(friendId = state.selectedFriendId) {
  const friend = state.users.find((item) => item.id === friendId && item.id !== state.currentUserId);
  if (!friend) return;
  els.dialogFriendName.textContent = friend.username;
  renderTimetable(els.friendTimetable, friend.timetable, false);
  els.timetableDialog.showModal();
}

function addMyLesson(event) {
  event.preventDefault();
  const me = currentUser();
  if (!me) return;

  const form = event.currentTarget;
  me.timetable.push(
    lesson(
      form.querySelector("#lessonSubject").value.trim(),
      form.querySelector("#lessonDay").value,
      form.querySelector("#lessonTime").value,
      form.querySelector("#lessonRoom").value.trim(),
      form.querySelector("#lessonTeacher").value.trim(),
    ),
  );
  form.reset();
  form.classList.add("hidden");
  saveState();
  renderAll();
}

function sendMessage(event) {
  event.preventDefault();
  const friend = selectedFriend();
  const text = els.messageInput.value.trim();
  if (!friend || !text) return;

  const now = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date());

  threadWith(friend.id).push(chat(state.currentUserId, text, now));
  els.messageInput.value = "";
  saveState();
  renderAll();
}

function signUp(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const username = normaliseUsername(form.querySelector("#signupUsername").value);
  const password = form.querySelector("#signupPassword").value;

  if (usernameExists(username)) {
    els.signupMessage.textContent = "That username is already taken.";
    return;
  }

  const user = makeUser(username, password);
  state.users.push(user);
  state.currentUserId = user.id;
  state.selectedFriendId = visibleUsers()[0]?.id || null;
  saveState();
  event.currentTarget.reset();
  showApp();
}

function logIn(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const username = normaliseUsername(form.querySelector("#loginUsername").value);
  const password = form.querySelector("#loginPassword").value;
  const user = state.users.find(
    (item) => item.username.toLowerCase() === username.toLowerCase() && item.password === password,
  );

  if (!user) {
    els.loginMessage.textContent = "Username or password is incorrect.";
    return;
  }

  state.currentUserId = user.id;
  state.selectedFriendId = visibleUsers()[0]?.id || null;
  saveState();
  event.currentTarget.reset();
  showApp();
}

function logOut() {
  state.currentUserId = null;
  state.selectedFriendId = null;
  saveState();
  showAuth("login");
  showApp();
}

function makeId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

els.signupForm.addEventListener("submit", signUp);
els.loginForm.addEventListener("submit", logIn);
els.logoutButton.addEventListener("click", logOut);

els.navTabs.forEach((tab) => {
  tab.addEventListener("click", () => switchView(tab.dataset.view));
});

els.conversationList.addEventListener("click", (event) => {
  const button = event.target.closest("[data-friend-id]");
  if (!button) return;
  state.selectedFriendId = button.dataset.friendId;
  saveState();
  renderMessages();
});

els.messageForm.addEventListener("submit", sendMessage);
els.viewFriendTimetable.addEventListener("click", () => openFriendTimetable());
els.newChatButton.addEventListener("click", () => switchView("friends"));

els.addLessonButton.addEventListener("click", () => els.lessonForm.classList.remove("hidden"));
els.cancelLesson.addEventListener("click", () => els.lessonForm.classList.add("hidden"));
els.lessonForm.addEventListener("submit", addMyLesson);

els.myTimetable.addEventListener("click", (event) => {
  const button = event.target.closest("[data-delete-lesson]");
  const me = currentUser();
  if (!button || !me) return;
  me.timetable = me.timetable.filter((item) => item.id !== button.dataset.deleteLesson);
  saveState();
  renderAll();
});

els.friendGrid.addEventListener("click", (event) => {
  const messageButton = event.target.closest("[data-message-friend]");
  const timetableButton = event.target.closest("[data-open-timetable]");
  if (messageButton) {
    state.selectedFriendId = messageButton.dataset.messageFriend;
    saveState();
    renderAll();
    switchView("messages");
  }
  if (timetableButton) {
    openFriendTimetable(timetableButton.dataset.openTimetable);
  }
});

els.closeDialog.addEventListener("click", () => els.timetableDialog.close());

initialise();

async function initialise() {
  state = await loadState();
  showAuth("login");
  showApp();
}
