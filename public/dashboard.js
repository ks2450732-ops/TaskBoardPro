
document.addEventListener("DOMContentLoaded", () => {
    const API_URL = "/api";
    const token = localStorage.getItem("token");

    // ELEMENTS
    const sidebar = document.getElementById("sidebar");
    const sidebarOverlay = document.getElementById("sidebarOverlay");
    const mobileMenuButton = document.getElementById("mobileMenuButton");
    const logoutButton = document.getElementById("logoutButton");
    const themeToggle = document.getElementById("themeToggle");

    const userAvatar = document.getElementById("userAvatar");
    const userName = document.getElementById("userName");
    const userEmail = document.getElementById("userEmail");
    const welcomeName = document.getElementById("welcomeName");

    const totalBoards = document.getElementById("totalBoards");
    const totalTasks = document.getElementById("totalTasks");
    const inProgressTasks = document.getElementById("inProgressTasks");
    const completedTasks = document.getElementById("completedTasks");

    const createBoardButton = document.getElementById("createBoardButton");
    const emptyCreateButton = document.getElementById("emptyCreateButton");
    const emptyStateCreateButton = document.getElementById("emptyStateCreateButton");

    const createBoardDialog = document.getElementById("createBoardDialog");
    const createBoardForm = document.getElementById("createBoardForm");
    const closeCreateBoard = document.getElementById("closeCreateBoard");
    const cancelCreateBoard = document.getElementById("cancelCreateBoard");

    const boardNameInput = document.getElementById("boardName");
    const boardDescriptionInput = document.getElementById("boardDescriptionInput");
    const boardMessage = document.getElementById("boardMessage");

    const boardSearch = document.getElementById("boardSearch");
    const boardCount = document.getElementById("boardCount");
    const boardsGrid = document.getElementById("boardsGrid");
    const emptyState = document.getElementById("emptyState");

    let allBoards = [];

    // AUTHENTICATION
    if (!token) {
        window.location.href = "/login.html";
        return;
    }

    // API HELPER
    async function apiRequest(endpoint, options = {}) {
        const response = await fetch(`${API_URL}${endpoint}`, {
            ...options,
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
                ...options.headers
            }
        });

        let data = {};

        try {
            data = await response.json();
        } catch {
            data = {};
        }

        if (response.status === 401) {
            localStorage.removeItem("token");
            localStorage.removeItem("user");
            window.location.href = "/login.html";
            throw new Error("Session expired. Please login again.");
        }

        if (!response.ok) {
            throw new Error(data.message || data.error || "Something went wrong.");
        }

        return data;
    }

    // HTML ESCAPING
    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[character]);
    }

    // NOTIFICATION
    function showMessage(message, type = "error") {
        if (!boardMessage) return;

        boardMessage.textContent = message;
        boardMessage.className = `board-message ${type}`;
    }

    // USER PROFILE
    function updateUserProfile(user) {
        if (!user) return;

        const name =
            user.fullName ||
            user.full_name ||
            user.name ||
            user.username ||
            "User";

        const email = user.email || "";

        if (userName) userName.textContent = name;
        if (userEmail) userEmail.textContent = email;
        if (welcomeName) welcomeName.textContent = name.split(" ")[0];

        if (userAvatar) {
            userAvatar.textContent = name.trim().charAt(0).toUpperCase();
        }
    }

    async function loadUserProfile() {
        try {
            const data = await apiRequest("/auth/me");
            const user = data.user || data;

            localStorage.setItem("user", JSON.stringify(user));
            updateUserProfile(user);
        } catch (error) {
            console.error("Profile loading error:", error);

            try {
                const savedUser = JSON.parse(
                    localStorage.getItem("user") || "{}"
                );
                updateUserProfile(savedUser);
            } catch {
                updateUserProfile({ name: "User" });
            }
        }
    }

    // LOGOUT
    logoutButton?.addEventListener("click", () => {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        window.location.href = "/login.html";
    });

    // MOBILE SIDEBAR
    function openSidebar() {
        sidebar?.classList.add("sidebar-open");
        sidebarOverlay?.classList.add("active");
        mobileMenuButton?.setAttribute("aria-expanded", "true");
    }

    function closeSidebar() {
        sidebar?.classList.remove("sidebar-open");
        sidebarOverlay?.classList.remove("active");
        mobileMenuButton?.setAttribute("aria-expanded", "false");
    }

    mobileMenuButton?.addEventListener("click", () => {
        const isOpen = sidebar?.classList.contains("sidebar-open");

        if (isOpen) {
            closeSidebar();
        } else {
            openSidebar();
        }
    });

    sidebarOverlay?.addEventListener("click", closeSidebar);

    sidebar?.querySelectorAll(".sidebar-link").forEach(link => {
        link.addEventListener("click", closeSidebar);
    });

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            closeSidebar();
        }
    });

    // DARK MODE
    const savedTheme = localStorage.getItem("taskboardpro-theme");

    if (savedTheme === "dark") {
        document.body.classList.add("dark-mode");
    }

    function updateThemeButton() {
        if (!themeToggle) return;

        const isDark = document.body.classList.contains("dark-mode");

        themeToggle.textContent = isDark ? "☀️" : "🌙";
        themeToggle.setAttribute(
            "aria-label",
            isDark ? "Switch to light mode" : "Switch to dark mode"
        );
    }

    updateThemeButton();

    themeToggle?.addEventListener("click", () => {
        document.body.classList.toggle("dark-mode");

        const isDark = document.body.classList.contains("dark-mode");

        localStorage.setItem(
            "taskboardpro-theme",
            isDark ? "dark" : "light"
        );

        updateThemeButton();
    });

    // CREATE BOARD MODAL
    function openCreateBoardModal() {
        if (!createBoardDialog) return;

        createBoardForm?.reset();
        showMessage("");

        if (typeof createBoardDialog.showModal === "function") {
            if (!createBoardDialog.open) {
                createBoardDialog.showModal();
            }
        } else {
            createBoardDialog.setAttribute("open", "");
        }

        boardNameInput?.focus();
    }

    function closeCreateBoardModal() {
        if (!createBoardDialog) return;

        if (typeof createBoardDialog.close === "function") {
            if (createBoardDialog.open) {
                createBoardDialog.close();
            }
        } else {
            createBoardDialog.removeAttribute("open");
        }

        showMessage("");
        createBoardForm?.reset();
    }

    createBoardButton?.addEventListener("click", openCreateBoardModal);
    emptyCreateButton?.addEventListener("click", openCreateBoardModal);
    emptyStateCreateButton?.addEventListener("click", openCreateBoardModal);

    closeCreateBoard?.addEventListener("click", closeCreateBoardModal);
    cancelCreateBoard?.addEventListener("click", closeCreateBoardModal);

    createBoardDialog?.addEventListener("click", event => {
        if (event.target === createBoardDialog) {
            closeCreateBoardModal();
        }
    });

    createBoardDialog?.addEventListener("cancel", () => {
        showMessage("");
    });

    // CREATE BOARD
    createBoardForm?.addEventListener("submit", async event => {
        event.preventDefault();

        const name = boardNameInput?.value.trim();
        const description = boardDescriptionInput?.value.trim() || "";

        if (!name) {
            showMessage("Please enter a board name.");
            boardNameInput?.focus();
            return;
        }

        const submitButton = createBoardForm.querySelector(
            'button[type="submit"]'
        );

        const originalText = submitButton?.textContent;

        if (submitButton) {
            submitButton.disabled = true;
            submitButton.textContent = "Creating...";
        }

        try {
            await apiRequest("/boards", {
                method: "POST",
                body: JSON.stringify({ name, description })
            });

            closeCreateBoardModal();

            await loadBoards();
            await loadDashboardStats();

        } catch (error) {
            showMessage(error.message);
        } finally {
            if (submitButton) {
                submitButton.disabled = false;
                submitButton.textContent = originalText || "Create board →";
            }
        }
    });

    // LOAD BOARDS
    async function loadBoards() {
        if (!boardsGrid) return;

        boardsGrid.innerHTML = `
            <div class="dashboard-loading">
                <span class="loading-spinner"></span>
                <p>Loading your boards...</p>
            </div>
        `;

        try {
            const data = await apiRequest("/boards");

            allBoards = Array.isArray(data)
                ? data
                : data.boards || [];

            renderBoards(allBoards);

        } catch (error) {
            console.error("Boards loading error:", error);

            boardsGrid.hidden = false;
            boardsGrid.innerHTML = `
                <div class="dashboard-error">
                    <p>Unable to load your boards.</p>
                    <button type="button" id="retryBoardsButton">
                        Try Again
                    </button>
                </div>
            `;

            document.getElementById("retryBoardsButton")
                ?.addEventListener("click", loadBoards);
        }
    }

    // RENDER BOARDS
    function renderBoards(boards) {
        if (!boardsGrid) return;

        const hasBoards = boards.length > 0;
        const searchTerm = boardSearch?.value.trim() || "";
        const isSearching = searchTerm.length > 0;

        if (boardCount) {
            boardCount.textContent = `${boards.length} ${
                boards.length === 1 ? "board" : "boards"
            }`;
        }

        if (emptyState) {
            emptyState.hidden = hasBoards;

            const heading = emptyState.querySelector("h3");
            const description = emptyState.querySelector("p");
            const button = emptyState.querySelector("button");

            if (isSearching) {
                if (heading) heading.textContent = "No matching boards";
                if (description) {
                    description.textContent =
                        "Try searching with a different board name.";
                }
                if (button) button.hidden = true;
            } else {
                if (heading) heading.textContent = "No boards yet";
                if (description) {
                    description.textContent =
                        "Create your first board and start organising your work.";
                }
                if (button) button.hidden = false;
            }
        }

        boardsGrid.hidden = !hasBoards;

        if (!hasBoards) {
            boardsGrid.innerHTML = "";
            return;
        }

        boardsGrid.innerHTML = boards.map(board => {
            const boardId = board.id;
            const safeName = escapeHTML(board.name || "Untitled Board");
            const description = escapeHTML(
                board.description || "Keep your team's work organised."
            );

            const createdDate = board.created_at
                ? new Date(board.created_at).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short",
                    year: "numeric"
                })
                : "";

            const taskCount = Number(
                board.task_count || board.total_tasks || 0
            );

            const role = board.role || board.user_role || "";

            return `
                <article class="board-card" data-board-id="${escapeHTML(boardId)}">

                    <div class="board-card-top">
                        <div class="board-card-icon">▦</div>

                        <button
                            type="button"
                            class="board-delete-button"
                            data-delete-board="${escapeHTML(boardId)}"
                            aria-label="Delete ${safeName}"
                            title="Delete board"
                        >⋯</button>
                    </div>

                    <a class="board-card-content"
                       href="/board.html?id=${encodeURIComponent(boardId)}">

                        <h3>${safeName}</h3>
                        <p>${description}</p>
                    </a>

                    <div class="board-card-footer">
                        <span class="board-task-count">
                            ${taskCount} ${taskCount === 1 ? "task" : "tasks"}
                        </span>

                        <span class="board-created-date">
                            ${escapeHTML(createdDate)}
                        </span>
                    </div>

                    ${role
                        ? `<span class="board-role">${escapeHTML(role)}</span>`
                        : ""
                    }

                </article>
            `;
        }).join("");

        boardsGrid.querySelectorAll("[data-delete-board]").forEach(button => {
            button.addEventListener("click", async event => {
                event.preventDefault();
                event.stopPropagation();

                const boardId = button.dataset.deleteBoard;

                const board = allBoards.find(item =>
                    String(item.id) === String(boardId)
                );

                if (!board) return;

                const role = (
                    board.role || board.user_role || ""
                ).toLowerCase();

                if (role && role !== "owner") {
                    alert("Only the board owner can delete this board.");
                    return;
                }

                const confirmed = confirm(
                    `Are you sure you want to delete "${board.name}"? This action cannot be undone.`
                );

                if (confirmed) {
                    await deleteBoard(boardId);
                }
            });
        });
    }

    // DELETE BOARD
    async function deleteBoard(boardId) {
        try {
            await apiRequest(`/boards/${boardId}`, {
                method: "DELETE"
            });

            await loadBoards();
            await loadDashboardStats();

        } catch (error) {
            alert(error.message);
        }
    }

    // SEARCH BOARDS
    boardSearch?.addEventListener("input", () => {
        const searchTerm = boardSearch.value.trim().toLowerCase();

        const filteredBoards = allBoards.filter(board => {
            const name = (board.name || "").toLowerCase();
            const description = (board.description || "").toLowerCase();

            return (
                name.includes(searchTerm) ||
                description.includes(searchTerm)
            );
        });

        renderBoards(filteredBoards);
    });

    // DASHBOARD STATISTICS
    async function loadDashboardStats() {
        try {
            const data = await apiRequest("/dashboard/stats");
            const stats = data.stats || data;

            if (totalBoards) {
                totalBoards.textContent =
                    stats.totalBoards ??
                    stats.total_boards ??
                    allBoards.length;
            }

            if (totalTasks) {
                totalTasks.textContent =
                    stats.totalTasks ?? stats.total_tasks ?? 0;
            }

            if (inProgressTasks) {
                inProgressTasks.textContent =
                    stats.inProgressTasks ??
                    stats.in_progress_tasks ??
                    0;
            }

            if (completedTasks) {
                completedTasks.textContent =
                    stats.completedTasks ??
                    stats.completed_tasks ??
                    0;
            }

        } catch (error) {
            console.error("Dashboard statistics error:", error);
        }
    }

    // INITIAL LOAD
    async function initializeDashboard() {
        try {
            const savedUser = JSON.parse(
                localStorage.getItem("user") || "{}"
            );

            updateUserProfile(savedUser);

        } catch {
            updateUserProfile({ name: "User" });
        }

        await Promise.all([
            loadUserProfile(),
            loadBoards(),
            loadDashboardStats()
        ]);
    }

    initializeDashboard();
});
