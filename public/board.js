(() => {
  "use strict";

  // ==========================================
  // TASKBOARDPRO - COMPLETE BOARD JAVASCRIPT
  // ==========================================

  const API = "/api";
  const params = new URLSearchParams(window.location.search);
  const boardId = params.get("id");
  const token = localStorage.getItem("token");

  // ==========================================
  // SOCKET.IO - REAL-TIME BOARD UPDATES
  // ==========================================

  let socket = null;
  let liveUpdateTimer = null;
  let isLiveRefreshing = false;
  let liveRefreshPending = false;

  function initializeLiveUpdates() {
    if (typeof io !== "function") {
      console.error("Socket.IO client is not loaded.");
      return;
    }

    if (!token || !boardId) return;

    socket = io({
      auth: { token }
    });

    socket.on("connect", () => {
      console.log("TaskBoardPro live connection established.");
      socket.emit("join-board", Number(boardId));
    });

    socket.on("connect_error", error => {
      console.error("Socket connection error:", error.message);
    });

    socket.on("board-updated", handleLiveBoardUpdate);

    socket.on("disconnect", () => {
      console.log("TaskBoardPro live connection disconnected.");
    });
  }

  function handleLiveBoardUpdate() {
    clearTimeout(liveUpdateTimer);

    liveUpdateTimer = setTimeout(async () => {
      if (isLiveRefreshing) {
        liveRefreshPending = true;
        return;
      }

      isLiveRefreshing = true;

      try {
        await loadBoardData();
        console.log("Board updated with the latest changes.");
      } catch (error) {
        console.error("Live board refresh failed:", error);
      } finally {
        isLiveRefreshing = false;

        if (liveRefreshPending) {
          liveRefreshPending = false;
          handleLiveBoardUpdate();
        }
      }
    }, 250);
  }

  let currentUser = null;
  let board = null;
  let columns = [];
  let tasks = [];
  let members = [];
  let currentTaskId = null;
  let draggedTaskId = null;
  let draggedColumnId = null;
  let selectedColumnId = null;

  const $ = id => document.getElementById(id);

  // ==========================================
  // HELPERS
  // ==========================================

  function escapeHTML(value = "") {
    return String(value).replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    })[char]);
  }

  function showToast(message) {
    let toast = $("boardToast");

    if (!toast) {
      toast = document.createElement("div");
      toast.id = "boardToast";
      toast.className = "board-toast";
      document.body.appendChild(toast);
    }

    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(showToast.timer);

    showToast.timer = setTimeout(() => {
      toast.classList.remove("show");
    }, 3000);
  }

  async function apiRequest(endpoint, options = {}) {
    const response = await fetch(`${API}${endpoint}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {})
      }
    });

    const data = await response.json().catch(() => ({}));

    if (response.status === 401 || response.status === 403) {
      if (response.status === 401) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        window.location.href = "login.html";
      }

      throw new Error(
        data.message || "You do not have permission to perform this action."
      );
    }

    if (!response.ok) {
      throw new Error(
        data.message ||
        data.error ||
        `Request failed (${response.status}).`
      );
    }

    return data;
  }

  function openDialog(id) {
    const dialog = $(id);

    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  }

  function closeDialog(id) {
    const dialog = $(id);

    if (dialog && dialog.open) {
      dialog.close();
    }
  }

  function setMessage(id, message, isError = false) {
    const element = $(id);

    if (!element) return;

    element.textContent = message;
    element.style.color = isError ? "#d64d5b" : "#26966f";
  }

  function initials(name = "") {
    return String(name)
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map(part => part.charAt(0).toUpperCase())
      .join("") || "U";
  }

  function formatDate(value) {
    if (!value) return "";

    const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);

    if (Number.isNaN(date.getTime())) {
      return String(value);
    }

    return date.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric"
    });
  }

  function formatDateTime(value) {
    if (!value) return "";

    const text = String(value);
    const date = new Date(
      text.replace(" ", "T") +
      (text.includes("Z") ? "" : "Z")
    );

    if (Number.isNaN(date.getTime())) {
      return String(value);
    }

    return date.toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit"
    });
  }

  function memberId(member) {
    return member.id ?? member.user_id;
  }

  function getMemberName(id) {
    if (id === null || id === undefined || id === "") {
      return "Unassigned";
    }

    const member = members.find(
      item => String(memberId(item)) === String(id)
    );

    return member
      ? (member.name || member.email || "Member")
      : "Unassigned";
  }

  function isOwner() {
    return Boolean(
      board &&
      (
        board.role === "owner" ||
        Number(board.owner_id) === Number(currentUser?.id)
      )
    );
  }

  function labelsToArray(labels) {
    if (Array.isArray(labels)) {
      return labels;
    }

    if (typeof labels === "string") {
      return labels
        .split(",")
        .map(label => label.trim())
        .filter(Boolean);
    }

    return [];
  }

  function getTodayString() {
    const today = new Date();

    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const day = String(today.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
  }

  function isTaskCompleted(task) {
    const column = columns.find(
      item => Number(item.id) === Number(task.column_id)
    );

    return Boolean(
      column && /done|complete/i.test(column.name)
    );
  }

  function isTaskOverdue(task) {
    if (!task.due_date || isTaskCompleted(task)) {
      return false;
    }

    const dueDate = String(task.due_date).slice(0, 10);

    return dueDate < getTodayString();
  }

  function getTaskAssigneeName(task) {
    return (
      task.assignee_name ||
      getMemberName(task.assignee_id)
    );
  }

  // ==========================================
  // INITIAL LOAD
  // ==========================================

  async function initializeBoard() {
    if (!token) {
      window.location.href = "login.html";
      return;
    }

    if (!boardId || !Number.isInteger(Number(boardId)) || Number(boardId) <= 0) {
      showToast("Board ID is missing. Open a board from My Boards.");
      return;
    }

    try {
      await loadCurrentUser();
      await loadBoardData();
      attachEventListeners();

      initializeLiveUpdates();

    } catch (error) {
      console.error("Board initialization error:", error);
      showToast(error.message || "Could not load this board.");
    }
  }

  // ==========================================
  // LOAD CURRENT USER
  // ==========================================

  async function loadCurrentUser() {
    const data = await apiRequest("/auth/me");

    currentUser = data.user || data;

    const name = currentUser.name || currentUser.email || "User";

    if ($("userName")) {
      $("userName").textContent = name;
    }

    if ($("userEmail")) {
      $("userEmail").textContent = currentUser.email || "";
    }

    if ($("userAvatar")) {
      $("userAvatar").textContent = initials(name);
    }
  }

  // ==========================================
  // LOAD BOARD DATA
  // ==========================================

  async function loadBoardData() {
    const [boardData, columnData, taskData, memberData] =
      await Promise.all([
        apiRequest(`/boards/${boardId}`),
        apiRequest(`/boards/${boardId}/columns`),
        apiRequest(`/boards/${boardId}/tasks`),
        apiRequest(`/boards/${boardId}/members`)
      ]);

    board = boardData.board || boardData;
    columns = columnData.columns || [];
    tasks = taskData.tasks || [];
    members = memberData.members || [];

    renderBoard();
    renderMembers();
    populateAssigneeFilters();
    updateStatistics();

    const owner = isOwner();

    ["addColumnButton", "editBoardButton"].forEach(id => {
      if ($(id)) {
        $(id).hidden = !owner;
      }
    });

    if ($("addMemberForm")) {
      $("addMemberForm").hidden = !owner;
    }

    if ($("clearActivityButton")) {
      $("clearActivityButton").hidden = !owner;
    }
  }
    // ==========================================
  // BOARD RENDERING
  // ==========================================

  function renderBoard() {
    if (!board) return;

    if ($("boardName")) {
      $("boardName").textContent = board.name || "My Board";
    }

    if ($("boardDescription")) {
      $("boardDescription").textContent =
        board.description ||
        "Organise your team's work in one place.";
    }

    renderColumns();
  }

  function renderColumns() {
    const container = $("kanbanBoard");

    if (!container) return;

    container.innerHTML = "";

    if (!columns.length) {
      container.innerHTML = `
        <div class="empty-board-message">
          <h3>No columns yet</h3>
          <p>Add a column to organise your tasks.</p>
        </div>
      `;
      return;
    }

    const filteredTasks = getFilteredTasks();

    columns.forEach(column => {
      const columnTasks = filteredTasks.filter(
        task => Number(task.column_id) === Number(column.id)
      );

      const section = document.createElement("section");

      section.className = "kanban-column";
      section.dataset.columnId = column.id;

      section.innerHTML = `
        <div
          class="column-header"
          ${isOwner()
            ? `draggable="true"
               data-column-drag="${column.id}"
               title="Drag to reorder columns"
               style="cursor:grab;user-select:none;"`
            : ""}
        >
          <div class="column-heading">
            <span class="column-status-dot"></span>
            <h2>${escapeHTML(column.name)}</h2>
            <span class="column-count">${columnTasks.length}</span>
          </div>

          ${
            isOwner()
              ? `
                <button
                  type="button"
                  class="column-menu-button"
                  data-column-menu="${column.id}"
                  aria-label="Column options"
                >•••</button>
              `
              : ""
          }
        </div>

        <div
          class="column-tasks"
          data-drop-column="${column.id}"
        ></div>

        <button
          type="button"
          class="quick-add-task"
          data-add-task="${column.id}"
        >
          + Add a task
        </button>
      `;

      const taskContainer = section.querySelector(".column-tasks");

      if (columnTasks.length) {
        columnTasks.forEach(task => {
          taskContainer.appendChild(createTaskCard(task));
        });
      } else {
        taskContainer.innerHTML = `
          <div class="empty-column-message">
            No tasks yet
          </div>
        `;
      }

      container.appendChild(section);
    });
  }

  // ==========================================
  // CREATE TASK CARD
  // ==========================================

  function createTaskCard(task) {
    const card = document.createElement("article");

    const priority = String(task.priority || "Medium").toLowerCase();
    const labels = labelsToArray(task.labels);
    const overdue = isTaskOverdue(task);
    const assigneeName = getTaskAssigneeName(task);

    card.className = overdue
      ? "task-card overdue-task"
      : "task-card";

    card.draggable = true;
    card.dataset.taskId = task.id;

    const moveOptions = columns.map(column => `
      <option
        value="${column.id}"
        ${Number(column.id) === Number(task.column_id) ? "selected" : ""}
      >
        ${escapeHTML(column.name)}
      </option>
    `).join("");

    card.innerHTML = `
      <div class="task-card-top">
        <span class="task-priority ${escapeHTML(priority)}">
          ${escapeHTML(task.priority || "Medium")}
        </span>

        ${
          overdue
            ? `<span class="task-overdue-badge">Overdue</span>`
            : ""
        }
      </div>

      <h3 class="task-card-title">
        ${escapeHTML(task.title)}
      </h3>

      ${
        task.description
          ? `
            <p class="task-card-description">
              ${escapeHTML(task.description)}
            </p>
          `
          : ""
      }

      ${
        labels.length
          ? `
            <div class="task-labels">
              ${labels.map(label => `
                <span class="task-label">
                  ${escapeHTML(label)}
                </span>
              `).join("")}
            </div>
          `
          : ""
      }

      <div class="task-card-meta">
        ${
          task.due_date
            ? `
              <span class="task-due-date ${overdue ? "overdue" : ""}">
                📅 ${escapeHTML(formatDate(task.due_date))}
              </span>
            `
            : ""
        }

        <span class="task-assignee">
          <span class="task-assignee-avatar">
            ${escapeHTML(initials(assigneeName))}
          </span>

          <span class="task-assignee-name">
            ${escapeHTML(assigneeName)}
          </span>
        </span>
      </div>

      <div class="task-card-move">
        <label for="move-task-${task.id}">Move to:</label>

        <select
          id="move-task-${task.id}"
          class="task-move-select"
          data-move-task="${task.id}"
          aria-label="Move task to another column"
        >
          ${moveOptions}
        </select>
      </div>

      <div class="task-card-actions">
        <button
          type="button"
          class="task-edit-button"
          data-edit-task="${task.id}"
        >
          Edit
        </button>

        ${
          isOwner()
            ? `
              <button
                type="button"
                class="task-delete-button"
                data-delete-task="${task.id}"
              >
                Delete
              </button>
            `
            : ""
        }
      </div>
    `;

    return card;
  }

  // ==========================================
  // SEARCH AND FILTER TASKS
  // ==========================================

  function getFilteredTasks() {
    const search = ($("taskSearch")?.value || "")
      .trim()
      .toLowerCase();

    const priority = $("priorityFilter")?.value || "";
    const assignee = $("assigneeFilter")?.value || "";
    const label = $("labelFilter")?.value || "";

    return tasks.filter(task => {
      const text = `
        ${task.title || ""}
        ${task.description || ""}
      `.toLowerCase();

      const labels = labelsToArray(task.labels);

      let assigneeMatches = true;

      if (assignee === "__mine__") {
        assigneeMatches =
          Number(task.assignee_id) === Number(currentUser?.id);
      } else if (assignee) {
        assigneeMatches =
          String(task.assignee_id || "") === String(assignee);
      }

      return (
        text.includes(search) &&
        (!priority || task.priority === priority) &&
        assigneeMatches &&
        (!label || labels.includes(label))
      );
    });
  }

  function renderTaskFilters() {
    renderColumns();
    updateStatistics();
  }

  // ==========================================
  // BOARD STATISTICS
  // ==========================================

  function updateStatistics() {
    const total = tasks.length;

    const doneColumns = columns.filter(column =>
      /done|complete/i.test(column.name)
    );

    const progressColumns = columns.filter(column =>
      /progress/i.test(column.name)
    );

    const completed = tasks.filter(task =>
      doneColumns.some(
        column => Number(column.id) === Number(task.column_id)
      )
    ).length;

    const inProgress = tasks.filter(task =>
      progressColumns.some(
        column => Number(column.id) === Number(task.column_id)
      )
    ).length;

    const overdue = tasks.filter(isTaskOverdue).length;

    if ($("statTotalTasks")) {
      $("statTotalTasks").textContent = total;
    }

    if ($("statCompletedTasks")) {
      $("statCompletedTasks").textContent = completed;
    }

    if ($("statInProgressTasks")) {
      $("statInProgressTasks").textContent = inProgress;
    }

    if ($("statOverdueTasks")) {
      $("statOverdueTasks").textContent = overdue;
    }

    const stats = $("columnStats");

    if (stats) {
      stats.innerHTML = columns.map(column => {
        const count = tasks.filter(
          task => Number(task.column_id) === Number(column.id)
        ).length;

        return `
          <div class="column-stat-row">
            <span>${escapeHTML(column.name)}</span>
            <strong>${count}</strong>
          </div>
        `;
      }).join("") || "<p>No columns available.</p>";
    }
  }

  // ==========================================
  // ASSIGNEE OPTIONS
  // ==========================================

  function populateAssigneeOptions(selectedId = "") {
    const select = $("taskAssignee");

    if (!select) return;

    select.innerHTML = `
      <option value="">Unassigned</option>
    `;

    members.forEach(member => {
      const option = document.createElement("option");

      option.value = memberId(member);
      option.textContent = member.name || member.email || "Member";
      option.selected =
        String(memberId(member)) === String(selectedId);

      select.appendChild(option);
    });
  }

  // ==========================================
  // OPEN CREATE TASK DIALOG
  // ==========================================

  function openCreateTaskDialog(columnId) {
    selectedColumnId = columnId || columns[0]?.id || null;

    const form = $("taskForm");

    if (!form) return;

    form.reset();

    currentTaskId = null;

    $("taskId").value = "";
    $("taskModalTitle").textContent = "Create New Task";
    $("saveTaskButton").textContent = "Create Task";

    $("taskChecklistSection").style.display = "none";
    $("taskCommentsSection").style.display = "none";

    $("checklistInput").value = "";
    $("commentInput").value = "";

    $("taskChecklist").innerHTML = "";
    $("taskComments").innerHTML = "";

    setMessage("taskMessage", "");

    populateAssigneeOptions();

    openDialog("taskDialog");
  }

  function openCreateTaskDialogForColumn(columnId) {
    openCreateTaskDialog(columnId);
  }

  function findCreateColumnId() {
    if (
      selectedColumnId &&
      columns.some(
        column => Number(column.id) === Number(selectedColumnId)
      )
    ) {
      return selectedColumnId;
    }

    return columns[0]?.id || null;
  }

  // ==========================================
  // OPEN EDIT TASK DIALOG
  // ==========================================

  async function openEditTaskDialog(taskId) {
    const task = tasks.find(
      item => Number(item.id) === Number(taskId)
    );

    if (!task) return;

    currentTaskId = task.id;
    selectedColumnId = task.column_id;

    $("taskForm").reset();

    $("taskId").value = task.id;
    $("taskTitle").value = task.title || "";
    $("taskDescription").value = task.description || "";
    $("taskPriority").value = task.priority || "Medium";

    $("taskDueDate").value = task.due_date
      ? String(task.due_date).slice(0, 10)
      : "";

    $("taskLabels").value = labelsToArray(task.labels).join(", ");

    $("taskModalTitle").textContent = "Edit Task";
    $("saveTaskButton").textContent = "Save Changes";

    $("checklistInput").value = "";
    $("commentInput").value = "";

    $("taskChecklistSection").style.display = "block";
    $("taskCommentsSection").style.display = "block";

    setMessage("taskMessage", "");

    populateAssigneeOptions(task.assignee_id || "");

    openDialog("taskDialog");

    await Promise.all([
      loadChecklist(task.id),
      loadComments(task.id)
    ]);
  }

  // ==========================================
  // CREATE AND UPDATE TASK
  // ==========================================

  async function handleTaskSubmit(event) {
    event.preventDefault();

    const button = $("saveTaskButton");
    const taskId = $("taskId").value;

    const formData = {
      title: $("taskTitle").value.trim(),
      description: $("taskDescription").value.trim(),
      priority: $("taskPriority").value,
      due_date: $("taskDueDate").value || null,
      assignee_id: $("taskAssignee").value || null,
      labels: $("taskLabels").value
        .split(",")
        .map(value => value.trim())
        .filter(Boolean)
    };

    if (!formData.title) {
      setMessage("taskMessage", "Please enter a task title.", true);
      return;
    }

    const originalText = button.textContent;

    button.disabled = true;
    button.textContent = "Saving...";

    try {
      if (taskId) {
        await apiRequest(`/tasks/${taskId}`, {
          method: "PUT",
          body: JSON.stringify(formData)
        });

        showToast("Task updated successfully!");
      } else {
        const columnId = findCreateColumnId();

        if (!columnId) {
          throw new Error(
            "No column found. Please add a column first."
          );
        }

        await apiRequest(`/boards/${boardId}/tasks`, {
          method: "POST",
          body: JSON.stringify({
            ...formData,
            column_id: columnId
          })
        });

        showToast("Task created successfully!");
      }

      closeDialog("taskDialog");

      currentTaskId = null;
      selectedColumnId = null;

      await loadBoardData();

    } catch (error) {
      console.error("Save task error:", error);
      setMessage("taskMessage", error.message || "Could not save task.", true);
    } finally {
      button.disabled = false;
      button.textContent = taskId ? "Save Changes" : originalText;
    }
  }

  // ==========================================
  // DELETE TASK - OWNER ONLY
  // ==========================================

  async function deleteTask(taskId) {
    if (!isOwner()) {
      return showToast("Only the board owner can delete tasks.");
    }

    if (!window.confirm("Are you sure you want to delete this task?")) {
      return;
    }

    try {
      await apiRequest(`/tasks/${taskId}`, {
        method: "DELETE"
      });

      showToast("Task deleted successfully!");
      await loadBoardData();

    } catch (error) {
      console.error("Delete task error:", error);
      showToast(error.message);
    }
  }

  // ==========================================
  // REORDER COLUMNS - OWNER ONLY
  // ==========================================

  async function reorderColumns(draggedId, targetId, insertAfter) {
    if (!isOwner()) return;

    if (Number(draggedId) === Number(targetId)) return;

    const previousColumns = [...columns];
    const updatedColumns = [...columns];

    const fromIndex = updatedColumns.findIndex(
      column => Number(column.id) === Number(draggedId)
    );

    if (fromIndex < 0) return;

    const [movedColumn] = updatedColumns.splice(fromIndex, 1);

    let targetIndex = updatedColumns.findIndex(
      column => Number(column.id) === Number(targetId)
    );

    if (targetIndex < 0) return;

    if (insertAfter) {
      targetIndex++;
    }

    updatedColumns.splice(targetIndex, 0, movedColumn);

    columns = updatedColumns.map((column, index) => ({
      ...column,
      position: index
    }));

    renderColumns();
    updateStatistics();

    try {
      await apiRequest(`/boards/${boardId}/columns/reorder`, {
        method: "PATCH",
        body: JSON.stringify({
          columnIds: columns.map(column => Number(column.id))
        })
      });

      showToast("Columns reordered successfully!");

    } catch (error) {
      columns = previousColumns;

      renderColumns();
      updateStatistics();

      showToast(error.message || "Could not reorder columns.");
    }
  }

  // ==========================================
  // MOVE TASK
  // ==========================================

  async function moveTask(taskId, columnId) {
    const task = tasks.find(
      item => Number(item.id) === Number(taskId)
    );

    if (!task) return;

    if (Number(task.column_id) === Number(columnId)) {
      return;
    }

    try {
      await apiRequest(`/tasks/${taskId}/move`, {
        method: "PATCH",
        body: JSON.stringify({
          column_id: Number(columnId)
        })
      });

      showToast("Task moved successfully!");
      await loadBoardData();

    } catch (error) {
      showToast(error.message);
      await loadBoardData();
    }
  }

    // ==========================================
  // ADD COLUMN
  // ==========================================

  async function addColumn(event) {
    event.preventDefault();

    const name = $("columnName").value.trim();

    if (!name) {
      return setMessage("columnMessage", "Enter a column name.", true);
    }

    try {
      await apiRequest(`/boards/${boardId}/columns`, {
        method: "POST",
        body: JSON.stringify({ name })
      });

      $("columnForm").reset();
      closeDialog("columnDialog");

      await loadBoardData();
      showToast("Column created!");

    } catch (error) {
      setMessage("columnMessage", error.message, true);
    }
  }

  // ==========================================
  // RENAME COLUMN
  // ==========================================

  async function renameColumn(columnId) {
    const column = columns.find(
      item => Number(item.id) === Number(columnId)
    );

    if (!column) return;

    const name = window.prompt(
      "Enter the new column name:",
      column.name
    );

    if (name === null || !name.trim()) return;

    try {
      await apiRequest(`/columns/${columnId}`, {
        method: "PUT",
        body: JSON.stringify({ name: name.trim() })
      });

      await loadBoardData();
      showToast("Column renamed!");

    } catch (error) {
      showToast(error.message);
    }
  }

  // ==========================================
  // DELETE COLUMN
  // ==========================================

  async function deleteColumn(columnId) {
    if (!window.confirm(
      "Delete this column? Tasks in it will be moved if the server allows it."
    )) {
      return;
    }

    try {
      await apiRequest(`/columns/${columnId}`, {
        method: "DELETE"
      });

      await loadBoardData();
      showToast("Column deleted!");

    } catch (error) {
      showToast(error.message);
    }
  }

  // ==========================================
  // COLUMN MENU
  // ==========================================

  function showColumnMenu(columnId) {
    const choice = window.prompt(
      "Type R to rename this column or D to delete it."
    );

    if (!choice) return;

    if (choice.toLowerCase() === "r") {
      renameColumn(columnId);
    }

    if (choice.toLowerCase() === "d") {
      deleteColumn(columnId);
    }
  }

  // ==========================================
  // RENDER MEMBERS
  // ==========================================

  function renderMembers() {
    const container = $("membersList");

    if (!container) return;

    container.innerHTML = "";

    if (!members.length) {
      container.innerHTML = `
        <p class="empty-state">No members found.</p>
      `;
      return;
    }

    members.forEach(member => {
      const row = document.createElement("div");

      row.className = "member-row";

      const name = member.name || member.email || "Member";

      row.innerHTML = `
        <div class="member-avatar">
          ${escapeHTML(initials(name))}
        </div>

        <div class="member-details">
          <strong>${escapeHTML(name)}</strong>
          <span>${escapeHTML(member.email || "")}</span>
        </div>

        <span class="member-role">
          ${escapeHTML(member.role || "member")}
        </span>

        ${
          isOwner() && member.role !== "owner"
            ? `
              <button
                type="button"
                class="remove-member-button"
                data-remove-member="${memberId(member)}"
              >
                Remove
              </button>
            `
            : ""
        }
      `;

      container.appendChild(row);
    });
  }

  // ==========================================
  // ADD MEMBER
  // ==========================================

  async function addMember(event) {
    event.preventDefault();

    const email = $("memberEmail").value.trim();

    if (!email) {
      return setMessage("memberMessage", "Enter a member email.", true);
    }

    try {
      await apiRequest(`/boards/${boardId}/members`, {
        method: "POST",
        body: JSON.stringify({ email })
      });

      $("addMemberForm").reset();

      setMessage("memberMessage", "Member added successfully!");

      await loadBoardData();
      showToast("Member added!");

    } catch (error) {
      setMessage("memberMessage", error.message, true);
    }
  }

  // ==========================================
  // REMOVE MEMBER
  // ==========================================

  async function removeMember(userId) {
    if (!window.confirm("Remove this member from the board?")) {
      return;
    }

    try {
      await apiRequest(
        `/boards/${boardId}/members/${userId}`,
        { method: "DELETE" }
      );

      await loadBoardData();
      showToast("Member removed!");

    } catch (error) {
      showToast(error.message);
    }
  }

  // ==========================================
  // POPULATE FILTERS
  // ==========================================

  function populateAssigneeFilters() {
    const select = $("assigneeFilter");

    if (select) {
      const previous = select.value;

      select.innerHTML = `
        <option value="">All Assignees</option>
        <option value="__mine__">My Tasks</option>
      `;

      members.forEach(member => {
        const option = document.createElement("option");

        option.value = memberId(member);
        option.textContent = member.name || member.email || "Member";

        select.appendChild(option);
      });

      select.value = [...select.options].some(
        option => option.value === previous
      ) ? previous : "";
    }

    const labelSelect = $("labelFilter");

    if (labelSelect) {
      const oldLabel = labelSelect.value;

      const allLabels = [
        ...new Set(
          tasks.flatMap(task => labelsToArray(task.labels))
        )
      ].sort();

      labelSelect.innerHTML = `
        <option value="">All Labels</option>
      `;

      allLabels.forEach(label => {
        const option = document.createElement("option");

        option.value = label;
        option.textContent = label;

        labelSelect.appendChild(option);
      });

      labelSelect.value = [...labelSelect.options].some(
        option => option.value === oldLabel
      ) ? oldLabel : "";
    }
  }

  // ==========================================
  // CHECKLIST - LOAD
  // ==========================================

  async function loadChecklist(taskId) {
    try {
      const data = await apiRequest(`/tasks/${taskId}/checklist`);
      renderChecklist(data.checklist || []);

    } catch (error) {
      console.error("Checklist load error:", error);
      renderChecklist([]);
    }
  }

  // ==========================================
  // CHECKLIST - RENDER
  // ==========================================

  function renderChecklist(items) {
    const container = $("taskChecklist");

    if (!container) return;

    container.innerHTML = "";

    let completed = 0;

    if (!items.length) {
      container.innerHTML = `
        <p class="empty-checklist">
          No checklist items yet.
        </p>
      `;
    }

    items.forEach(item => {
      const checked =
        Number(item.is_completed) === 1 ||
        item.is_completed === true;

      if (checked) completed++;

      const row = document.createElement("div");
      row.className = "checklist-item";

      row.innerHTML = `
        <label>
          <input
            type="checkbox"
            data-checklist-toggle="${item.id}"
            ${checked ? "checked" : ""}
          >
          <span>${escapeHTML(item.title)}</span>
        </label>

        <button
          type="button"
          data-checklist-delete="${item.id}"
          aria-label="Delete checklist item"
        >
          ×
        </button>
      `;

      container.appendChild(row);
    });

    if ($("checklistProgressText")) {
      $("checklistProgressText").textContent =
        `${completed}/${items.length} completed`;
    }

    if ($("checklistProgressFill")) {
      $("checklistProgressFill").style.width =
        items.length ? `${completed / items.length * 100}%` : "0%";
    }
  }

  // ==========================================
  // CHECKLIST - ADD ITEM
  // ==========================================

  async function addChecklistItem() {
    const input = $("checklistInput");
    const title = input.value.trim();

    if (!title || !currentTaskId) return;

    try {
      await apiRequest(`/tasks/${currentTaskId}/checklist`, {
        method: "POST",
        body: JSON.stringify({ title })
      });

      input.value = "";
      await loadChecklist(currentTaskId);

    } catch (error) {
      showToast(error.message);
    }
  }

  // ==========================================
  // CHECKLIST - TOGGLE ITEM
  // ==========================================

  async function toggleChecklistItem(id, checked) {
    try {
      await apiRequest(`/checklist/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_completed: checked })
      });

      await loadChecklist(currentTaskId);

    } catch (error) {
      showToast(error.message);
    }
  }

  // ==========================================
  // CHECKLIST - DELETE ITEM
  // ==========================================

  async function deleteChecklistItem(id) {
    try {
      await apiRequest(`/checklist/${id}`, {
        method: "DELETE"
      });

      await loadChecklist(currentTaskId);

    } catch (error) {
      showToast(error.message);
    }
  }

  // ==========================================
  // COMMENTS - LOAD
  // ==========================================

  async function loadComments(taskId) {
    try {
      const data = await apiRequest(`/tasks/${taskId}/comments`);
      renderComments(data.comments || []);

    } catch (error) {
      console.error("Comments load error:", error);
      renderComments([]);
    }
  }

  // ==========================================
  // COMMENTS - RENDER
  // ==========================================

  function renderComments(comments) {
    const container = $("taskComments");

    if (!container) return;

    container.innerHTML = "";

    if (!comments.length) {
      container.innerHTML = `
        <p class="empty-comments">
          No comments yet.
        </p>
      `;
      return;
    }

    comments.forEach(comment => {
      const row = document.createElement("div");
      row.className = "comment-item";

      row.innerHTML = `
        <div class="comment-avatar">
          ${escapeHTML(initials(comment.user_name || "Member"))}
        </div>

        <div class="comment-content">
          <div class="comment-meta">
            <strong>
              ${escapeHTML(comment.user_name || "Member")}
            </strong>

            <span>
              ${escapeHTML(formatDateTime(comment.created_at))}
            </span>
          </div>

          <p>${escapeHTML(comment.content)}</p>

          ${
            (
              Number(comment.user_id) === Number(currentUser?.id) ||
              isOwner()
            )
              ? `
                <button
                  type="button"
                  data-delete-comment="${comment.id}"
                >
                  Delete
                </button>
              `
              : ""
          }
        </div>
      `;

      container.appendChild(row);
    });
  }

  // ==========================================
  // COMMENTS - ADD
  // ==========================================

  async function addComment(event) {
    event.preventDefault();

    const input = $("commentInput");
    const content = input.value.trim();

    if (!content || !currentTaskId) return;

    try {
      await apiRequest(`/tasks/${currentTaskId}/comments`, {
        method: "POST",
        body: JSON.stringify({ content })
      });

      input.value = "";
      await loadComments(currentTaskId);

    } catch (error) {
      showToast(error.message);
    }
  }

  // ==========================================
  // COMMENTS - DELETE
  // ==========================================

  async function deleteComment(commentId) {
    if (!window.confirm("Delete this comment?")) return;

    try {
      await apiRequest(`/comments/${commentId}`, {
        method: "DELETE"
      });

      await loadComments(currentTaskId);

    } catch (error) {
      showToast(error.message);
    }
  }

  // ==========================================
  // ACTIVITY - LOAD
  // ==========================================

  async function loadActivity() {
    const container = $("activityList");

    if (!container) return;

    container.innerHTML = `<p>Loading activity...</p>`;

    try {
      const data = await apiRequest(`/boards/${boardId}/activities`);
      const activities = data.activities || [];

      if (!activities.length) {
        container.innerHTML = `
          <p class="empty-state">No activity yet.</p>
        `;
        return;
      }

      container.innerHTML = activities.map(item => `
        <div class="activity-item">
          <span class="activity-icon" aria-hidden="true">↻</span>

          <div class="activity-content">
            <strong>
              ${escapeHTML(item.user_name || "A member")}
            </strong>

            <p>
              ${escapeHTML(
                item.details ||
                item.action ||
                "Updated the board"
              )}
            </p>

            <span>
              ${escapeHTML(formatDateTime(item.created_at))}
            </span>
          </div>
        </div>
      `).join("");

    } catch (error) {
      container.innerHTML = `<p>${escapeHTML(error.message)}</p>`;
    }
  }

  // ==========================================
  // ACTIVITY - CLEAR
  // ==========================================

  async function clearActivity() {
    if (!window.confirm(
      "Clear all activity history for this board?"
    )) {
      return;
    }

    try {
      await apiRequest(`/boards/${boardId}/activities`, {
        method: "DELETE"
      });

      await loadActivity();
      showToast("Activity history cleared.");

    } catch (error) {
      showToast(error.message);
    }
  }

  // ==========================================
  // EDIT BOARD
  // ==========================================

  function openEditBoard() {
    if (!isOwner()) {
      return showToast(
        "Only the board owner can edit board details."
      );
    }

    $("editBoardName").value = board.name || "";
    $("editBoardDescription").value = board.description || "";

    setMessage("editBoardMessage", "");
    openDialog("editBoardDialog");
  }

  // ==========================================
  // SAVE BOARD
  // ==========================================

  async function saveBoard(event) {
    event.preventDefault();

    const name = $("editBoardName").value.trim();
    const description = $("editBoardDescription").value.trim();

    if (!name) {
      return setMessage("editBoardMessage", "Enter a board name.", true);
    }

    try {
      await apiRequest(`/boards/${boardId}`, {
        method: "PUT",
        body: JSON.stringify({ name, description })
      });

      closeDialog("editBoardDialog");

      await loadBoardData();
      showToast("Board updated successfully!");

    } catch (error) {
      setMessage("editBoardMessage", error.message, true);
    }
  }

  // ==========================================
  // THEME
  // ==========================================

  function toggleTheme() {
    document.body.classList.toggle("dark-theme");

    const dark = document.body.classList.contains("dark-theme");

    localStorage.setItem(
      "taskboardpro-theme",
      dark ? "dark" : "light"
    );

    if ($("themeToggle")) {
      $("themeToggle").textContent = dark ? "☀" : "☾";
    }
  }

  function applySavedTheme() {
    const dark =
      localStorage.getItem("taskboardpro-theme") === "dark";

    document.body.classList.toggle("dark-theme", dark);

    if ($("themeToggle")) {
      $("themeToggle").textContent = dark ? "☀" : "☾";
    }
  }

  // ==========================================
  // MOBILE SIDEBAR
  // ==========================================

  function toggleSidebar() {
    $("boardSidebar")?.classList.toggle("open");
    $("boardSidebarOverlay")?.classList.toggle("show");

    const isOpen =
      $("boardSidebar")?.classList.contains("open");

    $("boardMobileMenu")?.setAttribute(
      "aria-expanded",
      String(Boolean(isOpen))
    );
  }

  function closeSidebar() {
    $("boardSidebar")?.classList.remove("open");
    $("boardSidebarOverlay")?.classList.remove("show");

    $("boardMobileMenu")?.setAttribute(
      "aria-expanded",
      "false"
    );
  }
    // ==========================================
  // EVENT LISTENERS
  // ==========================================

  function attachEventListeners() {

    // Forms
    $("taskForm")?.addEventListener("submit", handleTaskSubmit);
    $("editBoardForm")?.addEventListener("submit", saveBoard);
    $("columnForm")?.addEventListener("submit", addColumn);
    $("addMemberForm")?.addEventListener("submit", addMember);
    $("commentForm")?.addEventListener("submit", addComment);

    // Add column
    $("addColumnButton")?.addEventListener("click", () => {
      $("columnForm")?.reset();
      setMessage("columnMessage", "");
      openDialog("columnDialog");
    });

    // Open members
    $("membersButton")?.addEventListener("click", () => {
      openDialog("membersDialog");
    });

    // Open activity
    $("activityButton")?.addEventListener("click", async () => {
      openDialog("activityDialog");
      await loadActivity();
    });

    // Edit board
    $("editBoardButton")?.addEventListener("click", openEditBoard);

    // Clear activity
    $("clearActivityButton")?.addEventListener(
      "click",
      clearActivity
    );

    // Theme
    $("themeToggle")?.addEventListener("click", toggleTheme);

    // Mobile menu
    $("boardMobileMenu")?.addEventListener(
      "click",
      toggleSidebar
    );

    $("boardSidebarOverlay")?.addEventListener(
      "click",
      closeSidebar
    );

    // Dashboard navigation
    $("backToDashboard")?.addEventListener("click", () => {
      window.location.href = "dashboard.html";
    });

    // Logout
    $("logoutButton")?.addEventListener("click", () => {
      localStorage.removeItem("token");
      localStorage.removeItem("user");

      if (socket) {
        socket.disconnect();
      }

      window.location.href = "login.html";
    });

    // Search and filters
    $("taskSearch")?.addEventListener("input", renderTaskFilters);
    $("priorityFilter")?.addEventListener("change", renderTaskFilters);
    $("assigneeFilter")?.addEventListener("change", renderTaskFilters);
    $("labelFilter")?.addEventListener("change", renderTaskFilters);

    // Close dialogs
    $("closeEditBoard")?.addEventListener(
      "click",
      () => closeDialog("editBoardDialog")
    );

    $("cancelEditBoard")?.addEventListener(
      "click",
      () => closeDialog("editBoardDialog")
    );

    $("closeTaskModal")?.addEventListener(
      "click",
      () => closeDialog("taskDialog")
    );

    $("cancelTask")?.addEventListener("click", () => {
      selectedColumnId = null;
      currentTaskId = null;
      closeDialog("taskDialog");
    });

    $("closeMembers")?.addEventListener(
      "click",
      () => closeDialog("membersDialog")
    );

    $("closeActivity")?.addEventListener(
      "click",
      () => closeDialog("activityDialog")
    );

    $("closeColumnModal")?.addEventListener(
      "click",
      () => closeDialog("columnDialog")
    );

    $("cancelColumn")?.addEventListener(
      "click",
      () => closeDialog("columnDialog")
    );

    // Checklist
    $("addChecklistItem")?.addEventListener(
      "click",
      addChecklistItem
    );

    $("checklistInput")?.addEventListener("keydown", event => {
      if (event.key === "Enter") {
        event.preventDefault();
        addChecklistItem();
      }
    });

    // ======================================
    // KANBAN BOARD ACTIONS
    // ======================================

    $("kanbanBoard")?.addEventListener("click", event => {

      const addButton = event.target.closest("[data-add-task]");

      if (addButton) {
        return openCreateTaskDialogForColumn(
          addButton.dataset.addTask
        );
      }

      const editButton = event.target.closest("[data-edit-task]");

      if (editButton) {
        return openEditTaskDialog(
          editButton.dataset.editTask
        );
      }

      const deleteButton = event.target.closest("[data-delete-task]");

      if (deleteButton) {
        return deleteTask(
          deleteButton.dataset.deleteTask
        );
      }

      const columnButton = event.target.closest("[data-column-menu]");

      if (columnButton) {
        return showColumnMenu(
          columnButton.dataset.columnMenu
        );
      }
    });

    // Move task using dropdown
    $("kanbanBoard")?.addEventListener("change", event => {
      const moveSelect = event.target.closest("[data-move-task]");

      if (!moveSelect) return;

      moveTask(
        moveSelect.dataset.moveTask,
        moveSelect.value
      );
    });

    // Prevent dropdown interaction from dragging the card
    $("kanbanBoard")?.addEventListener("pointerdown", event => {
      if (event.target.closest(".task-move-select")) {
        event.stopPropagation();
      }
    });

    // Remove member
    $("membersList")?.addEventListener("click", event => {
      const button = event.target.closest("[data-remove-member]");

      if (button) {
        removeMember(button.dataset.removeMember);
      }
    });

    // Checklist checkbox
    $("taskChecklist")?.addEventListener("change", event => {
      const checkbox = event.target.closest(
        "[data-checklist-toggle]"
      );

      if (checkbox) {
        toggleChecklistItem(
          checkbox.dataset.checklistToggle,
          checkbox.checked
        );
      }
    });

    // Delete checklist item
    $("taskChecklist")?.addEventListener("click", event => {
      const button = event.target.closest(
        "[data-checklist-delete]"
      );

      if (button) {
        deleteChecklistItem(button.dataset.checklistDelete);
      }
    });

    // Delete comment
    $("taskComments")?.addEventListener("click", event => {
      const button = event.target.closest("[data-delete-comment]");

      if (button) {
        deleteComment(button.dataset.deleteComment);
      }
    });

    // ======================================
    // DRAG AND DROP - TASKS AND COLUMNS
    // ======================================

    $("kanbanBoard")?.addEventListener("dragstart", event => {

      // First check whether a column header is being dragged.
      const columnHeader = event.target.closest("[data-column-drag]");

      if (columnHeader && isOwner()) {

        // Do not start dragging when clicking the column menu.
        if (event.target.closest("button, select, input")) {
          event.preventDefault();
          return;
        }

        draggedColumnId = columnHeader.dataset.columnDrag;

        columnHeader.style.opacity = "0.5";
        columnHeader.style.cursor = "grabbing";

        event.dataTransfer.effectAllowed = "move";

        event.dataTransfer.setData(
          "text/plain",
          `column:${draggedColumnId}`
        );

        return;
      }

      // Otherwise handle normal task dragging.
      const card = event.target.closest("[data-task-id]");

      if (!card || event.target.closest("button, select, input")) {
        event.preventDefault();
        return;
      }

      draggedTaskId = card.dataset.taskId;

      card.classList.add("dragging");

      event.dataTransfer.effectAllowed = "move";

      event.dataTransfer.setData(
        "text/plain",
        `task:${draggedTaskId}`
      );
    });

    // Drag over a column or task destination
    $("kanbanBoard")?.addEventListener("dragover", event => {

      if (draggedColumnId) {
        const targetColumn = event.target.closest(
          ".kanban-column[data-column-id]"
        );

        if (!targetColumn) return;

        event.preventDefault();
        event.dataTransfer.dropEffect = "move";

        targetColumn.style.outline = "2px dashed #8b5cf6";
        targetColumn.style.outlineOffset = "4px";

        return;
      }

      const target = event.target.closest("[data-drop-column]");

      if (target && draggedTaskId) {
        event.preventDefault();

        event.dataTransfer.dropEffect = "move";
        target.classList.add("drag-over");
      }
    });

    // Drag leave
    $("kanbanBoard")?.addEventListener("dragleave", event => {

      if (draggedColumnId) {
        const targetColumn = event.target.closest(
          ".kanban-column[data-column-id]"
        );

        if (
          targetColumn &&
          !targetColumn.contains(event.relatedTarget)
        ) {
          targetColumn.style.outline = "";
          targetColumn.style.outlineOffset = "";
        }

        return;
      }

      const target = event.target.closest("[data-drop-column]");

      if (
        target &&
        !target.contains(event.relatedTarget)
      ) {
        target.classList.remove("drag-over");
      }
    });

    // Drop column or task
    $("kanbanBoard")?.addEventListener("drop", event => {

      // COLUMN REORDERING
      if (draggedColumnId) {
        const targetColumn = event.target.closest(
          ".kanban-column[data-column-id]"
        );

        event.preventDefault();

        if (!targetColumn) {
          draggedColumnId = null;
          return;
        }

        const targetId = targetColumn.dataset.columnId;

        const rect = targetColumn.getBoundingClientRect();

        const insertAfter =
          event.clientX > rect.left + rect.width / 2;

        targetColumn.style.outline = "";
        targetColumn.style.outlineOffset = "";

        reorderColumns(
          draggedColumnId,
          targetId,
          insertAfter
        );

        draggedColumnId = null;

        return;
      }

      // NORMAL TASK MOVING
      const target = event.target.closest("[data-drop-column]");

      if (!target) return;

      event.preventDefault();

      const taskId = draggedTaskId;

      target.classList.remove("drag-over");

      if (taskId) {
        moveTask(
          taskId,
          target.dataset.dropColumn
        );
      }

      draggedTaskId = null;
    });

    // Drag end cleanup
    $("kanbanBoard")?.addEventListener("dragend", event => {

      const card = event.target.closest("[data-task-id]");
      const header = event.target.closest("[data-column-drag]");

      card?.classList.remove("dragging");

      if (header) {
        header.style.opacity = "";
        header.style.cursor = "grab";
      }

      $("kanbanBoard")
        ?.querySelectorAll(".drag-over")
        .forEach(item => {
          item.classList.remove("drag-over");
        });

      $("kanbanBoard")
        ?.querySelectorAll(".kanban-column")
        .forEach(item => {
          item.style.outline = "";
          item.style.outlineOffset = "";
        });

      draggedTaskId = null;
      draggedColumnId = null;
    });

    // Apply saved theme
    applySavedTheme();
  }

  // ==========================================
  // CLEAN UP SOCKET CONNECTION
  // ==========================================

  window.addEventListener("beforeunload", () => {
    clearTimeout(liveUpdateTimer);

    if (socket) {
      socket.disconnect();
    }
  });

  // ==========================================
  // START APPLICATION
  // ==========================================

  document.addEventListener(
    "DOMContentLoaded",
    initializeBoard
  );

})();
