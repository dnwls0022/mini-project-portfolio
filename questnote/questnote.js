const STORAGE_KEY = "questnote-state-v1";
const templates = {
  project: [
    ["핵심 사용자와 문제 정의하기", 1, 20],
    ["첫 화면 와이어프레임 만들기", 1, 40],
    ["데이터 구조 설계하기", 2, 40],
    ["MVP 기능 3개 구현하기", 3, 90],
    ["사용 흐름 점검하고 다듬기", 2, 60],
  ],
  study: [
    ["전체 범위 훑고 목차 만들기", 1, 40],
    ["핵심 개념 5개 정리하기", 2, 60],
    ["예제 문제 풀고 오답 기록하기", 2, 60],
    ["약한 파트 하나 다시 설명해보기", 3, 40],
    ["내일 복습할 질문 3개 남기기", 1, 20],
  ],
  writing: [
    ["독자와 메시지 한 문장으로 정리하기", 1, 20],
    ["글의 구조 5단락으로 잡기", 1, 40],
    ["초안 작성하기", 3, 90],
    ["제목 후보 5개 만들기", 1, 20],
    ["문장 줄이고 발행본으로 다듬기", 2, 60],
  ],
};
const state = loadState();
let pendingReflectionQuestId = null;
const els = {
  goals: byId("goals"),
  activeGoalTitle: byId("activeGoalTitle"),
  activeGoalDescription: byId("activeGoalDescription"),
  completedCount: byId("completedCount"),
  doingCount: byId("doingCount"),
  todayXp: byId("todayXp"),
  completionRate: byId("completionRate"),
  levelLabel: byId("levelLabel"),
  titleLabel: byId("titleLabel"),
  xpFill: byId("xpFill"),
  xpLabel: byId("xpLabel"),
  todoList: byId("todoList"),
  doingList: byId("doingList"),
  doneList: byId("doneList"),
  reflections: byId("reflections"),
  reflectionCount: byId("reflectionCount"),
  goalModal: byId("goalModal"),
  questModal: byId("questModal"),
  reflectionModal: byId("reflectionModal"),
  reflectionQuestTitle: byId("reflectionQuestTitle"),
};
byId("newGoalButton").addEventListener("click", openGoalModal);
byId("openGoalModal").addEventListener("click", openGoalModal);
byId("addQuestButton").addEventListener("click", () => {
  if (!state.activeGoalId) {
    openGoalModal();
    return;
  }
  byId("questForm").reset();
  els.questModal.showModal();
});
byId("goalForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const title = byId("goalTitleInput").value.trim();
  const description = byId("goalDescriptionInput").value.trim();
  const template = byId("templateInput").value;
  if (!title) return;
  const goalId = crypto.randomUUID();
  const quests = templates[template].map(([questTitle, difficulty, minutes]) =>
    createQuest(goalId, questTitle, difficulty, minutes),
  );
  state.goals.unshift({
    id: goalId,
    title,
    description: description || "작은 퀘스트를 완료하며 목표를 전진시키세요.",
    createdAt: new Date().toISOString(),
  });
  state.quests.unshift(...quests);
  state.activeGoalId = goalId;
  saveAndRender();
  els.goalModal.close();
  event.currentTarget.reset();
});
byId("questForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const title = byId("questTitleInput").value.trim();
  if (!title || !state.activeGoalId) return;
  state.quests.unshift(
    createQuest(
      state.activeGoalId,
      title,
      Number(byId("difficultyInput").value),
      Number(byId("timeInput").value),
    ),
  );
  saveAndRender();
  els.questModal.close();
  event.currentTarget.reset();
});
byId("reflectionForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const learned = byId("learnedInput").value.trim();
  const nextAction = byId("nextActionInput").value.trim();
  if (pendingReflectionQuestId && (learned || nextAction)) {
    state.reflections.unshift({
      id: crypto.randomUUID(),
      questId: pendingReflectionQuestId,
      learned,
      nextAction,
      createdAt: new Date().toISOString(),
    });
  }
  pendingReflectionQuestId = null;
  saveAndRender();
  els.reflectionModal.close();
  event.currentTarget.reset();
});
document.addEventListener("click", (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  const closeTarget = target.dataset.close;
  if (closeTarget) {
    if (closeTarget === "reflectionModal") pendingReflectionQuestId = null;
    byId(closeTarget).close();
    return;
  }
  const action = target.dataset.action;
  const id = target.dataset.id;
  if (!action || !id) return;
  if (action === "select-goal") {
    state.activeGoalId = id;
  }
  if (action === "delete-quest") {
    state.quests = state.quests.filter((quest) => quest.id !== id);
    state.reflections = state.reflections.filter((reflection) => reflection.questId !== id);
  }
  if (action === "move") {
    const quest = state.quests.find((item) => item.id === id);
    const nextStatus = target.dataset.status;
    if (!quest || !nextStatus) return;
    const wasDone = quest.status === "done";
    quest.status = nextStatus;
    if (nextStatus === "done" && !wasDone) {
      quest.completedAt = new Date().toISOString();
      if (!quest.xpAwarded) {
        state.totalXp += quest.xp;
        quest.xpAwarded = true;
      }
      openReflection(quest);
    }
    if (nextStatus !== "done") {
      quest.completedAt = null;
    }
  }
  saveAndRender();
});
function createQuest(goalId, title, difficulty, minutes) {
  return {
    id: crypto.randomUUID(),
    goalId,
    title,
    difficulty,
    minutes,
    xp: difficulty * 20 + Math.round(minutes / 10) * 5,
    status: "todo",
    createdAt: new Date().toISOString(),
    completedAt: null,
    xpAwarded: false,
  };
}
function openGoalModal() {
  byId("goalForm").reset();
  els.goalModal.showModal();
}
function openReflection(quest) {
  pendingReflectionQuestId = quest.id;
  els.reflectionQuestTitle.textContent = quest.title;
  byId("reflectionForm").reset();
  els.reflectionModal.showModal();
}
function loadState() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) return JSON.parse(saved);
  return {
    activeGoalId: null,
    totalXp: 0,
    goals: [],
    quests: [],
    reflections: [],
  };
}
function saveAndRender() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  render();
}
function render() {
  renderGoals();
  renderLevel();
  renderBoard();
  renderStats();
  renderReflections();
}
function renderGoals() {
  els.goals.innerHTML = "";
  if (!state.goals.length) {
    els.goals.innerHTML = `<div class="empty">첫 목표를 만들면 자동 퀘스트가 생깁니다.</div>`;
    return;
  }
  state.goals.forEach((goal) => {
    const complete = state.quests.filter((quest) => quest.goalId === goal.id && quest.status === "done").length;
    const total = state.quests.filter((quest) => quest.goalId === goal.id).length;
    const button = document.createElement("button");
    button.className = `goal-item${goal.id === state.activeGoalId ? " active" : ""}`;
    button.dataset.action = "select-goal";
    button.dataset.id = goal.id;
    button.innerHTML = `<strong>${escapeHtml(goal.title)}</strong><p>${complete}/${total} 완료</p>`;
    els.goals.append(button);
  });
}
function renderLevel() {
  const level = Math.floor(state.totalXp / 120) + 1;
  const xpIntoLevel = state.totalXp % 120;
  const titles = ["First Stepper", "Steady Builder", "Quest Maker", "Deep Worker", "Momentum Keeper"];
  els.levelLabel.textContent = `Lv. ${level}`;
  els.titleLabel.textContent = titles[Math.min(level - 1, titles.length - 1)];
  els.xpFill.style.width = `${(xpIntoLevel / 120) * 100}%`;
  els.xpLabel.textContent = `${xpIntoLevel} / 120 XP`;
}
function getActiveGoal() {
  return state.goals.find((goal) => goal.id === state.activeGoalId) || null;
}
function getActiveQuests() {
  return state.quests.filter((quest) => quest.goalId === state.activeGoalId);
}
function renderBoard() {
  const goal = getActiveGoal();
  if (!goal) {
    els.activeGoalTitle.textContent = "목표를 선택하거나 만들어보세요";
    els.activeGoalDescription.textContent = "막연한 계획을 오늘 끝낼 수 있는 실행 단위로 나눕니다.";
  } else {
    els.activeGoalTitle.textContent = goal.title;
    els.activeGoalDescription.textContent = goal.description;
  }
  const lists = {
    todo: els.todoList,
    doing: els.doingList,
    done: els.doneList,
  };
  Object.values(lists).forEach((list) => {
    list.innerHTML = "";
  });
  ["todo", "doing", "done"].forEach((status) => {
    const quests = getActiveQuests().filter((quest) => quest.status === status);
    if (!quests.length) {
      lists[status].innerHTML = `<div class="empty">${emptyCopy(status)}</div>`;
      return;
    }
    quests.forEach((quest) => lists[status].append(renderQuestCard(quest)));
  });
}
function renderQuestCard(quest) {
  const card = document.createElement("article");
  card.className = "quest-card";
  card.innerHTML = `
    <h4>${escapeHtml(quest.title)}</h4>
    <div class="quest-meta">
      <span class="pill">${difficultyLabel(quest.difficulty)}</span>
      <span class="pill">${quest.minutes}분</span>
      <span class="pill">${quest.xp} XP</span>
    </div>
    <div class="quest-actions">
      ${quest.status !== "todo" ? actionButton("할 일", quest.id, "todo") : ""}
      ${quest.status !== "doing" ? actionButton("진행", quest.id, "doing") : ""}
      ${quest.status !== "done" ? actionButton("완료", quest.id, "done", "finish") : ""}
      <button class="delete" data-action="delete-quest" data-id="${quest.id}">삭제</button>
    </div>
  `;
  return card;
}
function actionButton(label, id, status, className = "") {
  return `<button class="${className}" data-action="move" data-id="${id}" data-status="${status}">${label}</button>`;
}
function renderStats() {
  const quests = getActiveQuests();
  const done = quests.filter((quest) => quest.status === "done");
  const doing = quests.filter((quest) => quest.status === "doing");
  const today = new Date().toDateString();
  const todayXp = done
    .filter((quest) => quest.completedAt && new Date(quest.completedAt).toDateString() === today)
    .reduce((sum, quest) => sum + quest.xp, 0);
  els.completedCount.textContent = String(done.length);
  els.doingCount.textContent = String(doing.length);
  els.todayXp.textContent = String(todayXp);
  els.completionRate.textContent = quests.length ? `${Math.round((done.length / quests.length) * 100)}%` : "0%";
}
function renderReflections() {
  const activeQuestIds = new Set(getActiveQuests().map((quest) => quest.id));
  const reflections = state.reflections.filter((reflection) => activeQuestIds.has(reflection.questId));
  els.reflectionCount.textContent = `${reflections.length} notes`;
  els.reflections.innerHTML = "";
  if (!reflections.length) {
    els.reflections.innerHTML = `<div class="empty">완료한 퀘스트에 회고를 남기면 여기에 쌓입니다.</div>`;
    return;
  }
  reflections.forEach((reflection) => {
    const quest = state.quests.find((item) => item.id === reflection.questId);
    const item = document.createElement("article");
    item.className = "reflection-item";
    item.innerHTML = `
      <strong>${escapeHtml(quest?.title || "완료한 퀘스트")}</strong>
      ${reflection.learned ? `<p>${escapeHtml(reflection.learned)}</p>` : ""}
      ${reflection.nextAction ? `<p>다음: ${escapeHtml(reflection.nextAction)}</p>` : ""}
    `;
    els.reflections.append(item);
  });
}
function difficultyLabel(value) {
  return ["", "쉬움", "보통", "어려움"][value] || "보통";
}
function emptyCopy(status) {
  return {
    todo: "새 퀘스트를 추가해보세요.",
    doing: "진행을 누르면 이곳으로 이동합니다.",
    done: "완료한 퀘스트가 쌓입니다.",
  }[status];
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => {
    return {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;",
    }[char];
  });
}
function byId(id) {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing element: #${id}`);
  return element;
}
render();
