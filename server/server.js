
// ==========================================
// TASKBOARDPRO - SERVER.JS
// WITH SOCKET.IO REAL-TIME UPDATES
// ==========================================

const path = require("path");

require("dotenv").config({
  path: path.join(__dirname, "..", ".env")
});

const express = require("express");
const cors = require("cors");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const http = require("http");
const { Server } = require("socket.io");
const db = require("./database");

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"]
  }
});

const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET) {
  throw new Error("JWT_SECRET is missing. Check your .env file.");
}

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "..", "public")));

// ==========================================
// AUTHENTICATION AND ACCESS HELPERS
// ==========================================

function authenticateToken(req, res, next) {
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.split(" ")[1];

  if (!token) {
    return res.status(401).json({
      message: "Please log in first."
    });
  }

  jwt.verify(token, JWT_SECRET, (error, user) => {
    if (error) {
      return res.status(403).json({
        message: "Invalid or expired session. Please log in again."
      });
    }

    req.user = user;
    next();
  });
}

function getBoard(boardId, userId) {
  return db.prepare(`
    SELECT b.*, bm.role
    FROM boards b
    JOIN board_members bm ON bm.board_id = b.id
    WHERE b.id = ? AND bm.user_id = ?
  `).get(boardId, userId);
}

function requireBoard(req, res, next) {
  const boardId = Number(req.params.id || req.params.boardId);

  if (!Number.isInteger(boardId) || boardId <= 0) {
    return res.status(400).json({
      message: "Invalid board ID."
    });
  }

  const board = getBoard(boardId, req.user.userId);

  if (!board) {
    return res.status(404).json({
      message: "Board not found."
    });
  }

  req.board = board;
  req.boardId = boardId;

  next();
}

function requireOwner(req, res, next) {
  if (req.board.role !== "owner") {
    return res.status(403).json({
      message: "Only the board owner can perform this action."
    });
  }

  next();
}

function validId(value) {
  const id = Number(value);

  return Number.isInteger(id) && id > 0 ? id : null;
}

// ==========================================
// SOCKET.IO REAL-TIME UPDATES
// ==========================================

io.use((socket, next) => {
  const token = socket.handshake.auth?.token;

  if (!token) {
    return next(new Error("Authentication required."));
  }

  jwt.verify(token, JWT_SECRET, (error, user) => {
    if (error) {
      return next(new Error("Invalid or expired token."));
    }

    socket.user = user;
    next();
  });
});

io.on("connection", socket => {
  console.log("User connected:", socket.user.userId);

  socket.on("join-board", boardIdValue => {
    const boardId = validId(boardIdValue);

    if (!boardId) return;

    const board = getBoard(boardId, socket.user.userId);

    if (!board) return;

    socket.join(`board-${boardId}`);

    console.log(`User joined board ${boardId}`);
  });

  socket.on("disconnect", () => {
    console.log("User disconnected:", socket.user.userId);
  });
});

function notifyBoard(boardId, type, details = {}) {
  io.to(`board-${boardId}`).emit("board-updated", {
    type,
    boardId: Number(boardId),
    ...details
  });
}

// ==========================================
// TASK ACCESS
// ==========================================

function getTaskAccess(taskId, userId) {
  return db.prepare(`
    SELECT t.*, bm.role
    FROM tasks t
    JOIN board_members bm ON bm.board_id = t.board_id
    WHERE t.id = ? AND bm.user_id = ?
  `).get(taskId, userId);
}

function resolveTaskStatus(columnName) {
  if (columnName === "Done" || columnName === "Completed") {
    return "Completed";
  }

  if (columnName === "In Progress") {
    return "In Progress";
  }

  return "To Do";
}

// ==========================================
// ACTIVITY LOG HELPER
// ==========================================

function logActivity(boardId, userId, action, details = "") {
  db.prepare(`
    INSERT INTO activity_logs (board_id, user_id, action, details)
    VALUES (?, ?, ?, ?)
  `).run(boardId, userId, action, details);
}

// ==========================================
// TASK LABEL HELPERS
// ==========================================

function normalizeLabels(labels) {
  if (!Array.isArray(labels) || labels.length > 10) {
    return null;
  }

  const cleaned = [];
  const seen = new Set();

  for (const item of labels) {
    if (typeof item !== "string") return null;

    const label = item.trim();

    if (!label || label.length > 24) return null;

    const key = label.toLowerCase();

    if (!seen.has(key)) {
      seen.add(key);
      cleaned.push(label);
    }
  }

  return cleaned;
}

function attachTaskLabels(tasks) {
  if (!tasks.length) return tasks;

  const taskIds = tasks.map(task => task.id);
  const placeholders = taskIds.map(() => "?").join(",");

  const rows = db.prepare(`
    SELECT task_id, label
    FROM task_labels
    WHERE task_id IN (${placeholders})
    ORDER BY label COLLATE NOCASE
  `).all(...taskIds);

  const labelMap = new Map();

  for (const row of rows) {
    if (!labelMap.has(row.task_id)) {
      labelMap.set(row.task_id, []);
    }

    labelMap.get(row.task_id).push(row.label);
  }

  return tasks.map(task => ({
    ...task,
    labels: labelMap.get(task.id) || []
  }));
}

function getTaskLabels(taskId) {
  return db.prepare(`
    SELECT label
    FROM task_labels
    WHERE task_id = ?
    ORDER BY label COLLATE NOCASE
  `).all(taskId).map(row => row.label);
}

function saveTaskLabels(taskId, labels) {
  db.prepare(`
    DELETE FROM task_labels WHERE task_id = ?
  `).run(taskId);

  const insertLabel = db.prepare(`
    INSERT INTO task_labels (task_id, label)
    VALUES (?, ?)
  `);

  for (const label of labels) {
    insertLabel.run(taskId, label);
  }
}

// ==========================================
// HEALTH CHECK
// ==========================================

app.get("/api/health", (req, res) => {
  res.json({
    message: "TaskBoardPro server is running!",
    database: "Connected"
  });
});

// ==========================================
// USER REGISTRATION
// ==========================================

app.post("/api/register", async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (
      typeof name !== "string" ||
      !name.trim() ||
      typeof email !== "string" ||
      !email.trim() ||
      typeof password !== "string" ||
      password.length < 6
    ) {
      return res.status(400).json({
        message: "Enter valid registration details. Password must be at least 6 characters."
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = db.prepare(`
      SELECT id FROM users WHERE email = ?
    `).get(normalizedEmail);

    if (existingUser) {
      return res.status(409).json({
        message: "Email is already registered."
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const result = db.prepare(`
      INSERT INTO users (name, email, password)
      VALUES (?, ?, ?)
    `).run(name.trim(), normalizedEmail, hashedPassword);

    const userId = Number(result.lastInsertRowid);

    const token = jwt.sign(
      {
        userId,
        email: normalizedEmail
      },
      JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.status(201).json({
      message: "Registration successful!",
      token,
      user: {
        id: userId,
        userId,
        name: name.trim(),
        email: normalizedEmail
      }
    });

  } catch (error) {
    console.error("Registration error:", error);

    res.status(500).json({
      message: "Could not register user."
    });
  }
});

// ==========================================
// USER LOGIN
// ==========================================

app.post("/api/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        message: "Enter email and password."
      });
    }

    const user = db.prepare(`
      SELECT * FROM users WHERE email = ?
    `).get(email.trim().toLowerCase());

    if (!user) {
      return res.status(401).json({
        message: "Invalid email or password."
      });
    }

    const passwordMatch = await bcrypt.compare(
      password,
      user.password
    );

    if (!passwordMatch) {
      return res.status(401).json({
        message: "Invalid email or password."
      });
    }

    const token = jwt.sign(
      {
        userId: user.id,
        email: user.email
      },
      JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.json({
      message: "Login successful!",
      token,
      user: {
        id: user.id,
        userId: user.id,
        name: user.name,
        email: user.email
      }
    });

  } catch (error) {
    console.error("Login error:", error);

    res.status(500).json({
      message: "Could not log in."
    });
  }
});

// ==========================================
// GET CURRENT USER
// ==========================================

app.get(
  ["/api/me", "/api/auth/me"],
  authenticateToken,
  (req, res) => {
    try {
      const user = db.prepare(`
        SELECT id, name, email
        FROM users
        WHERE id = ?
      `).get(req.user.userId);

      if (!user) {
        return res.status(404).json({
          message: "User not found."
        });
      }

      res.json({
        user: {
          ...user,
          userId: user.id
        }
      });

    } catch (error) {
      console.error("Get current user error:", error);

      res.status(500).json({
        message: "Could not load user."
      });
    }
  }
);

// ==========================================
// GET ALL USER BOARDS
// ==========================================

app.get(
  "/api/boards",
  authenticateToken,
  (req, res) => {
    try {
      const boards = db.prepare(`
        SELECT
          b.*,
          bm.role,
          (
            SELECT COUNT(*)
            FROM tasks t
            WHERE t.board_id = b.id
          ) AS task_count,
          (
            SELECT COUNT(*)
            FROM board_members members
            WHERE members.board_id = b.id
          ) AS member_count
        FROM boards b
        JOIN board_members bm
          ON bm.board_id = b.id
        WHERE bm.user_id = ?
        ORDER BY b.created_at DESC, b.id DESC
      `).all(req.user.userId);

      res.json({ boards });

    } catch (error) {
      console.error("Get boards error:", error);

      res.status(500).json({
        message: "Could not load boards."
      });
    }
  }
);

// ==========================================
// CREATE BOARD
// ==========================================

app.post(
  "/api/boards",
  authenticateToken,
  (req, res) => {
    try {
      const { name, description = "" } = req.body;

      if (
        typeof name !== "string" ||
        !name.trim() ||
        name.trim().length > 100
      ) {
        return res.status(400).json({
          message: "Enter a valid board name."
        });
      }

      if (
        typeof description !== "string" ||
        description.length > 500
      ) {
        return res.status(400).json({
          message: "Board description is too long."
        });
      }

      const createBoard = db.transaction(() => {
        const result = db.prepare(`
          INSERT INTO boards (name, description, user_id)
          VALUES (?, ?, ?)
        `).run(
          name.trim(),
          description.trim(),
          req.user.userId
        );

        const boardId = Number(result.lastInsertRowid);

        db.prepare(`
          INSERT INTO board_members (board_id, user_id, role)
          VALUES (?, ?, 'owner')
        `).run(boardId, req.user.userId);

        const insertColumn = db.prepare(`
          INSERT INTO "columns" (board_id, name, position)
          VALUES (?, ?, ?)
        `);

        insertColumn.run(boardId, "To Do", 0);
        insertColumn.run(boardId, "In Progress", 1);
        insertColumn.run(boardId, "Done", 2);

        logActivity(
          boardId,
          req.user.userId,
          "board_created",
          `Created board "${name.trim()}"`
        );

        return boardId;
      });

      const boardId = createBoard();

      const board = db.prepare(`
        SELECT b.*, bm.role
        FROM boards b
        JOIN board_members bm ON bm.board_id = b.id
        WHERE b.id = ? AND bm.user_id = ?
      `).get(boardId, req.user.userId);

      res.status(201).json({
        message: "Board created successfully!",
        board
      });

    } catch (error) {
      console.error("Create board error:", error);

      res.status(500).json({
        message: "Could not create board."
      });
    }
  }
);

// ==========================================
// GET ONE BOARD
// ==========================================

app.get(
  "/api/boards/:id",
  authenticateToken,
  requireBoard,
  (req, res) => {
    res.json({ board: req.board });
  }
);

// ==========================================
// GET BOARD ACTIVITY LOGS
// ==========================================

app.get(
  "/api/boards/:id/activities",
  authenticateToken,
  requireBoard,
  (req, res) => {
    try {
      const activities = db.prepare(`
        SELECT
          a.id,
          a.board_id,
          a.user_id,
          a.action,
          a.details,
          a.created_at,
          u.name AS user_name
        FROM activity_logs a
        LEFT JOIN users u ON u.id = a.user_id
        WHERE a.board_id = ?
        ORDER BY a.id DESC
        LIMIT 100
      `).all(req.boardId);

      res.json({ activities });

    } catch (error) {
      console.error("Get activities error:", error);

      res.status(500).json({
        message: "Could not load activity history."
      });
    }
  }
);

// ==========================================
// CLEAR BOARD ACTIVITY HISTORY
// ==========================================

app.delete(
  "/api/boards/:id/activities",
  authenticateToken,
  requireBoard,
  requireOwner,
  (req, res) => {
    try {
      const result = db.prepare(`
        DELETE FROM activity_logs
        WHERE board_id = ?
      `).run(req.boardId);

      notifyBoard(req.boardId, "activity-cleared", {
        deletedCount: result.changes
      });

      res.json({
        message: "Activity history cleared successfully!",
        deletedCount: result.changes
      });

    } catch (error) {
      console.error("Clear activities error:", error);

      res.status(500).json({
        message: "Could not clear activity history."
      });
    }
  }
);

// ==========================================
// UPDATE BOARD
// ==========================================

app.put(
  "/api/boards/:id",
  authenticateToken,
  requireBoard,
  requireOwner,
  (req, res) => {
    const { name, description = "" } = req.body;

    if (
      typeof name !== "string" ||
      !name.trim() ||
      name.trim().length > 80 ||
      typeof description !== "string" ||
      description.length > 500
    ) {
      return res.status(400).json({
        message: "Enter a valid board name and description."
      });
    }

    db.prepare(`
      UPDATE boards
      SET name = ?, description = ?
      WHERE id = ?
    `).run(name.trim(), description.trim(), req.boardId);

    const board = db.prepare(
      "SELECT * FROM boards WHERE id = ?"
    ).get(req.boardId);

    notifyBoard(req.boardId, "board-updated", {
      boardId: req.boardId
    });

    res.json({ message: "Board updated!", board });
  }
);

// ==========================================
// DELETE BOARD
// ==========================================

app.delete(
  "/api/boards/:id",
  authenticateToken,
  requireBoard,
  requireOwner,
  (req, res) => {
    try {
      notifyBoard(req.boardId, "board-deleted", {
        boardId: req.boardId
      });

      db.prepare(
        "DELETE FROM boards WHERE id = ?"
      ).run(req.boardId);

      res.json({
        message: "Board deleted successfully!"
      });

    } catch (error) {
      console.error("Delete board error:", error);

      res.status(500).json({
        message: "Could not delete board."
      });
    }
  }
);

// ==========================================
// BOARD MEMBERS
// ==========================================

app.get(
  "/api/boards/:id/members",
  authenticateToken,
  requireBoard,
  (req, res) => {
    const members = db.prepare(`
      SELECT u.id, u.name, u.email, bm.role, bm.created_at
      FROM board_members bm
      JOIN users u ON u.id = bm.user_id
      WHERE bm.board_id = ?
      ORDER BY bm.role DESC, u.name
    `).all(req.boardId);

    res.json({ members });
  }
);

app.post(
  "/api/boards/:id/members",
  authenticateToken,
  requireBoard,
  requireOwner,
  (req, res) => {
    const { email } = req.body;

    if (typeof email !== "string" || !email.trim()) {
      return res.status(400).json({
        message: "Enter the member's email."
      });
    }

    const user = db.prepare(`
      SELECT id, name, email
      FROM users
      WHERE email = ?
    `).get(email.trim().toLowerCase());

    if (!user) {
      return res.status(404).json({
        message: "No registered user found with this email."
      });
    }

    try {
      db.prepare(`
        INSERT INTO board_members (board_id, user_id, role)
        VALUES (?, ?, 'member')
      `).run(req.boardId, user.id);

      logActivity(
        req.boardId,
        req.user.userId,
        "member_added",
        `Added ${user.name} to the board`
      );

      notifyBoard(req.boardId, "member-added", {
        userId: user.id
      });

      res.status(201).json({
        message: "Member added successfully!",
        member: user
      });

    } catch (error) {
      if (error.code === "SQLITE_CONSTRAINT_UNIQUE") {
        return res.status(409).json({
          message: "This user is already a board member."
        });
      }

      console.error("Add member error:", error);

      res.status(500).json({
        message: "Could not add member."
      });
    }
  }
);

app.delete(
  "/api/boards/:id/members/:userId",
  authenticateToken,
  requireBoard,
  requireOwner,
  (req, res) => {
    const memberId = validId(req.params.userId);

    if (!memberId || memberId === req.board.owner_id) {
      return res.status(400).json({
        message: "Invalid member or owner cannot be removed."
      });
    }

    const member = db.prepare(`
      SELECT u.name
      FROM board_members bm
      JOIN users u ON u.id = bm.user_id
      WHERE bm.board_id = ?
        AND bm.user_id = ?
        AND bm.role = 'member'
    `).get(req.boardId, memberId);

    if (!member) {
      return res.status(404).json({
        message: "Member not found."
      });
    }

    const result = db.prepare(`
      DELETE FROM board_members
      WHERE board_id = ?
        AND user_id = ?
        AND role = 'member'
    `).run(req.boardId, memberId);

    if (!result.changes) {
      return res.status(404).json({
        message: "Member not found."
      });
    }

    logActivity(
      req.boardId,
      req.user.userId,
      "member_removed",
      `Removed ${member.name} from the board`
    );

    notifyBoard(req.boardId, "member-removed", {
      userId: memberId
    });

    res.json({
      message: "Member removed successfully!"
    });
  }
);

// ==========================================
// COLUMNS
// ==========================================

app.get(
  "/api/boards/:id/columns",
  authenticateToken,
  requireBoard,
  (req, res) => {
    const columns = db.prepare(`
      SELECT * FROM "columns"
      WHERE board_id = ?
      ORDER BY position, id
    `).all(req.boardId);

    res.json({ columns });
  }
);

// CREATE COLUMN

app.post(
  "/api/boards/:id/columns",
  authenticateToken,
  requireBoard,
  requireOwner,
  (req, res) => {
    const { name } = req.body;

    if (
      typeof name !== "string" ||
      !name.trim() ||
      name.trim().length > 50
    ) {
      return res.status(400).json({
        message: "Enter a valid column name (maximum 50 characters)."
      });
    }

    const position = db.prepare(`
      SELECT COALESCE(MAX(position), -1) + 1 AS nextPosition
      FROM "columns"
      WHERE board_id = ?
    `).get(req.boardId).nextPosition;

    const result = db.prepare(`
      INSERT INTO "columns" (board_id, name, position)
      VALUES (?, ?, ?)
    `).run(req.boardId, name.trim(), position);

    const column = db.prepare(
      'SELECT * FROM "columns" WHERE id = ?'
    ).get(result.lastInsertRowid);

    notifyBoard(req.boardId, "column-created", {
      columnId: column.id
    });

    res.status(201).json({
      message: "Column created!",
      column
    });
  }
);

// RENAME COLUMN

app.put(
  "/api/columns/:id",
  authenticateToken,
  (req, res) => {
    const columnId = validId(req.params.id);
    const { name } = req.body;

    if (
      !columnId ||
      typeof name !== "string" ||
      !name.trim() ||
      name.trim().length > 50
    ) {
      return res.status(400).json({
        message: "Invalid column details."
      });
    }

    const column = db.prepare(`
      SELECT c.*, bm.role
      FROM "columns" c
      JOIN board_members bm ON bm.board_id = c.board_id
      WHERE c.id = ? AND bm.user_id = ?
    `).get(columnId, req.user.userId);

    if (!column) {
      return res.status(404).json({
        message: "Column not found."
      });
    }

    if (column.role !== "owner") {
      return res.status(403).json({
        message: "Only the owner can rename columns."
      });
    }

    db.prepare(
      'UPDATE "columns" SET name = ? WHERE id = ?'
    ).run(name.trim(), columnId);

    notifyBoard(column.board_id, "column-renamed", {
      columnId
    });

    res.json({
      message: "Column renamed successfully!"
    });
  }
);

// ==========================================
// DELETE COLUMN AND MOVE ITS TASKS
// ==========================================

app.delete(
  "/api/columns/:id",
  authenticateToken,
  (req, res) => {
    const columnId = validId(req.params.id);

    if (!columnId) {
      return res.status(400).json({
        message: "Invalid column ID."
      });
    }

    const column = db.prepare(`
      SELECT c.*, bm.role
      FROM "columns" c
      JOIN board_members bm ON bm.board_id = c.board_id
      WHERE c.id = ? AND bm.user_id = ?
    `).get(columnId, req.user.userId);

    if (!column) {
      return res.status(404).json({
        message: "Column not found."
      });
    }

    if (column.role !== "owner") {
      return res.status(403).json({
        message: "Only the owner can delete columns."
      });
    }

    try {
      const deleteColumnTransaction = db.transaction(() => {
        const targetColumn = db.prepare(`
          SELECT *
          FROM "columns"
          WHERE board_id = ? AND id != ?
          ORDER BY position, id
          LIMIT 1
        `).get(column.board_id, columnId);

        if (!targetColumn) {
          throw new Error(
            "This is the last column. Create another column before deleting it."
          );
        }

        const tasks = db.prepare(`
          SELECT id
          FROM tasks
          WHERE column_id = ?
          ORDER BY position, id
        `).all(columnId);

        const targetTasks = db.prepare(`
          SELECT id
          FROM tasks
          WHERE column_id = ?
          ORDER BY position, id
        `).all(targetColumn.id);

        const updateTask = db.prepare(`
          UPDATE tasks
          SET column_id = ?,
              position = ?,
              status = ?,
              updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `);

        const targetStatus = resolveTaskStatus(targetColumn.name);

        tasks.forEach((task, index) => {
          updateTask.run(
            targetColumn.id,
            targetTasks.length + index,
            targetStatus,
            task.id
          );
        });

        db.prepare(`
          DELETE FROM "columns"
          WHERE id = ?
        `).run(columnId);

        const remainingColumns = db.prepare(`
          SELECT id
          FROM "columns"
          WHERE board_id = ?
          ORDER BY position, id
        `).all(column.board_id);

        const updateColumnPosition = db.prepare(`
          UPDATE "columns"
          SET position = ?
          WHERE id = ?
        `);

        remainingColumns.forEach((item, index) => {
          updateColumnPosition.run(index, item.id);
        });
      });

      deleteColumnTransaction();

      logActivity(
        column.board_id,
        req.user.userId,
        "column_deleted",
        `Deleted column "${column.name}"`
      );

      notifyBoard(column.board_id, "column-deleted", {
        columnId
      });

      res.json({
        message: "Column deleted and its tasks were moved successfully."
      });

    } catch (error) {
      console.error("Delete column error:", error);

      res.status(400).json({
        message: error.message || "Could not delete column."
      });
    }
  }
);

// ==========================================
// REORDER COLUMNS
// ==========================================

app.patch(
  "/api/boards/:id/columns/reorder",
  authenticateToken,
  requireBoard,
  requireOwner,
  (req, res) => {
    const { columnIds } = req.body;

    if (
      !Array.isArray(columnIds) ||
      columnIds.length === 0 ||
      !columnIds.every(id => Number.isInteger(Number(id)) && Number(id) > 0)
    ) {
      return res.status(400).json({
        message: "Invalid column order."
      });
    }

    const actualColumns = db.prepare(`
      SELECT id
      FROM "columns"
      WHERE board_id = ?
      ORDER BY position, id
    `).all(req.boardId).map(column => column.id);

    const requestedColumns = columnIds.map(Number);

    if (
      requestedColumns.length !== actualColumns.length ||
      [...requestedColumns].sort((a, b) => a - b).join(",") !==
      [...actualColumns].sort((a, b) => a - b).join(",")
    ) {
      return res.status(400).json({
        message: "Column order does not match this board."
      });
    }

    const reorderColumns = db.transaction(() => {
      const updatePosition = db.prepare(`
        UPDATE "columns"
        SET position = ?
        WHERE id = ? AND board_id = ?
      `);

      requestedColumns.forEach((id, index) => {
        updatePosition.run(index, id, req.boardId);
      });
    });

    reorderColumns();

    notifyBoard(req.boardId, "columns-reordered");

    res.json({
      message: "Columns reordered successfully!"
    });
  }
);

// ==========================================
// TASK ROUTES
// ==========================================

// GET SINGLE TASK

app.get(
  "/api/tasks/:id",
  authenticateToken,
  (req, res) => {
    try {
      const taskId = validId(req.params.id);

      if (!taskId) {
        return res.status(400).json({
          message: "Invalid task ID."
        });
      }

      const task = db.prepare(`
        SELECT
          t.*,
          u.name AS assignee_name,
          creator.name AS creator_name,
          c.name AS column_name
        FROM tasks t
        LEFT JOIN users u ON u.id = t.assignee_id
        LEFT JOIN users creator ON creator.id = t.created_by
        LEFT JOIN "columns" c ON c.id = t.column_id
        JOIN board_members bm ON bm.board_id = t.board_id
        WHERE t.id = ? AND bm.user_id = ?
      `).get(taskId, req.user.userId);

      if (!task) {
        return res.status(404).json({
          message: "Task not found."
        });
      }

      res.json({
        task: {
          ...task,
          labels: getTaskLabels(taskId)
        }
      });

    } catch (error) {
      console.error("Get single task error:", error);

      res.status(500).json({
        message: "Could not load task."
      });
    }
  }
);

// GET ALL TASKS

app.get(
  "/api/boards/:id/tasks",
  authenticateToken,
  requireBoard,
  (req, res) => {
    try {
      const tasks = db.prepare(`
        SELECT
          t.*,
          u.name AS assignee_name,
          c.name AS column_name
        FROM tasks t
        LEFT JOIN users u ON u.id = t.assignee_id
        LEFT JOIN "columns" c ON c.id = t.column_id
        WHERE t.board_id = ?
        ORDER BY t.column_id, t.position, t.id
      `).all(req.boardId);

      res.json({
        tasks: attachTaskLabels(tasks)
      });

    } catch (error) {
      console.error("Get tasks error:", error);

      res.status(500).json({
        message: "Could not load tasks."
      });
    }
  }
);

// CREATE TASK

app.post(
  "/api/boards/:id/tasks",
  authenticateToken,
  requireBoard,
  (req, res) => {
    try {
      const {
        title,
        description = "",
        priority = "Medium",
        due_date = null,
        assignee_id = null,
        column_id,
        labels = []
      } = req.body;

      if (
        typeof title !== "string" ||
        !title.trim() ||
        title.trim().length > 150
      ) {
        return res.status(400).json({
          message: "Enter a valid task title."
        });
      }

      if (typeof description !== "string" || description.length > 2000) {
        return res.status(400).json({
          message: "Description must be 2000 characters or fewer."
        });
      }

      if (!["Low", "Medium", "High"].includes(priority)) {
        return res.status(400).json({
          message: "Invalid task priority."
        });
      }

      const cleanLabels = normalizeLabels(labels);

      if (!cleanLabels) {
        return res.status(400).json({
          message: "Invalid task labels."
        });
      }

      const columnId = validId(column_id);

      if (!columnId) {
        return res.status(400).json({
          message: "Select a valid task column."
        });
      }

      const column = db.prepare(`
        SELECT id, name
        FROM "columns"
        WHERE id = ? AND board_id = ?
      `).get(columnId, req.boardId);

      if (!column) {
        return res.status(404).json({
          message: "Column not found."
        });
      }

      if (assignee_id !== null && assignee_id !== "") {
        const assignee = db.prepare(`
          SELECT user_id
          FROM board_members
          WHERE board_id = ? AND user_id = ?
        `).get(req.boardId, validId(assignee_id));

        if (!assignee) {
          return res.status(400).json({
            message: "Assignee must be a board member."
          });
        }
      }

      const position = db.prepare(`
        SELECT COALESCE(MAX(position), -1) + 1 AS nextPosition
        FROM tasks
        WHERE column_id = ?
      `).get(columnId).nextPosition;

      const status = resolveTaskStatus(column.name);

      const result = db.prepare(`
        INSERT INTO tasks (
          board_id, column_id, title, description,
          priority, due_date, assignee_id, status, position,
          user_id, created_by
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        req.boardId,
        columnId,
        title.trim(),
        description.trim(),
        priority,
        due_date || null,
        assignee_id ? validId(assignee_id) : null,
        status,
        position,
        req.user.userId,
        req.user.userId
      );

      const taskId = Number(result.lastInsertRowid);

      saveTaskLabels(taskId, cleanLabels);

      logActivity(
        req.boardId,
        req.user.userId,
        "task_created",
        `Created task "${title.trim()}"`
      );

      const task = db.prepare(`
        SELECT * FROM tasks WHERE id = ?
      `).get(taskId);

      notifyBoard(req.boardId, "task-created", {
        taskId
      });

      res.status(201).json({
        message: "Task created successfully!",
        task: {
          ...task,
          labels: getTaskLabels(taskId)
        }
      });

    } catch (error) {
      console.error("Create task error:", error);

      res.status(500).json({
        message: "Could not create task."
      });
    }
  }
);

// UPDATE TASK

app.put(
  "/api/tasks/:id",
  authenticateToken,
  (req, res) => {
    try {
      const taskId = validId(req.params.id);

      if (!taskId) {
        return res.status(400).json({
          message: "Invalid task ID."
        });
      }

      const task = getTaskAccess(taskId, req.user.userId);

      if (!task) {
        return res.status(404).json({
          message: "Task not found."
        });
      }

      const {
        title,
        description = "",
        priority = "Medium",
        due_date = null,
        assignee_id = null,
        labels
      } = req.body;

      if (
        typeof title !== "string" ||
        !title.trim() ||
        title.trim().length > 150 ||
        typeof description !== "string" ||
        description.length > 2000 ||
        !["Low", "Medium", "High"].includes(priority)
      ) {
        return res.status(400).json({
          message: "Enter valid task details."
        });
      }

      if (assignee_id !== null && assignee_id !== "") {
        const assignee = db.prepare(`
          SELECT user_id
          FROM board_members
          WHERE board_id = ? AND user_id = ?
        `).get(task.board_id, validId(assignee_id));

        if (!assignee) {
          return res.status(400).json({
            message: "Assignee must be a board member."
          });
        }
      }

      let cleanLabels = getTaskLabels(taskId);

      if (labels !== undefined) {
        cleanLabels = normalizeLabels(labels);

        if (!cleanLabels) {
          return res.status(400).json({
            message: "Invalid task labels."
          });
        }
      }

      db.prepare(`
        UPDATE tasks
        SET title = ?,
            description = ?,
            priority = ?,
            due_date = ?,
            assignee_id = ?,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(
        title.trim(),
        description.trim(),
        priority,
        due_date || null,
        assignee_id ? validId(assignee_id) : null,
        taskId
      );

      saveTaskLabels(taskId, cleanLabels);

      logActivity(
        task.board_id,
        req.user.userId,
        "task_updated",
        `Updated task "${title.trim()}"`
      );

      const updatedTask = db.prepare(`
        SELECT * FROM tasks WHERE id = ?
      `).get(taskId);

      notifyBoard(task.board_id, "task-updated", {
        taskId
      });

      res.json({
        message: "Task updated successfully!",
        task: {
          ...updatedTask,
          labels: getTaskLabels(taskId)
        }
      });

    } catch (error) {
      console.error("Update task error:", error);

      res.status(500).json({
        message: "Could not update task."
      });
    }
  }
);

// DELETE TASK

app.delete(
  "/api/tasks/:id",
  authenticateToken,
  (req, res) => {
    try {
      const taskId = validId(req.params.id);

      if (!taskId) {
        return res.status(400).json({
          message: "Invalid task ID."
        });
      }

      const task = getTaskAccess(taskId, req.user.userId);

      if (!task) {
        return res.status(404).json({
          message: "Task not found."
        });
      }

      if (task.role !== "owner") {
        return res.status(403).json({
          message: "Only the board owner can delete tasks."
        });
      }

      db.prepare("DELETE FROM tasks WHERE id = ?").run(taskId);

      logActivity(
        task.board_id,
        req.user.userId,
        "task_deleted",
        `Deleted task "${task.title}"`
      );

      notifyBoard(task.board_id, "task-deleted", {
        taskId
      });

      res.json({
        message: "Task deleted successfully!"
      });

    } catch (error) {
      console.error("Delete task error:", error);

      res.status(500).json({
        message: "Could not delete task."
      });
    }
  }
);

// MOVE TASK

app.patch(
  "/api/tasks/:id/move",
  authenticateToken,
  (req, res) => {
    try {
      const body = req.body || {};
      const taskId = validId(req.params.id);
      const columnId = validId(body.column_id ?? body.columnId);

      if (!taskId || !columnId) {
        return res.status(400).json({
          message: "Invalid task or column ID."
        });
      }

      const task = getTaskAccess(taskId, req.user.userId);

      if (!task) {
        return res.status(404).json({
          message: "Task not found."
        });
      }

      const column = db.prepare(`
        SELECT id, name
        FROM "columns"
        WHERE id = ? AND board_id = ?
      `).get(columnId, task.board_id);

      if (!column) {
        return res.status(404).json({
          message: "Column not found."
        });
      }

      const requestedPosition = Number(body.position);

      const hasPosition =
        body.position !== undefined &&
        Number.isInteger(requestedPosition) &&
        requestedPosition >= 0;

      const status = resolveTaskStatus(column.name);

      const moveTaskTransaction = db.transaction(() => {
        const sourceColumnId = task.column_id;

        const sourceTasks = db.prepare(`
          SELECT id
          FROM tasks
          WHERE column_id = ? AND id != ?
          ORDER BY position ASC, id ASC
        `).all(sourceColumnId, taskId);

        const destinationTasks =
          sourceColumnId === columnId
            ? sourceTasks
            : db.prepare(`
                SELECT id
                FROM tasks
                WHERE column_id = ? AND id != ?
                ORDER BY position ASC, id ASC
              `).all(columnId, taskId);

        const destinationIds = destinationTasks.map(item => item.id);

        const targetPosition = hasPosition
          ? Math.min(requestedPosition, destinationIds.length)
          : destinationIds.length;

        destinationIds.splice(targetPosition, 0, taskId);

        const updatePosition = db.prepare(`
          UPDATE tasks
          SET position = ?
          WHERE id = ?
        `);

        if (sourceColumnId !== columnId) {
          sourceTasks.forEach((item, index) => {
            updatePosition.run(index, item.id);
          });
        }

        destinationIds.forEach((id, index) => {
          if (id === taskId) {
            db.prepare(`
              UPDATE tasks
              SET column_id = ?,
                  position = ?,
                  status = ?,
                  updated_at = CURRENT_TIMESTAMP
              WHERE id = ?
            `).run(columnId, index, status, taskId);
          } else {
            updatePosition.run(index, id);
          }
        });
      });

      moveTaskTransaction();

      logActivity(
        task.board_id,
        req.user.userId,
        "task_moved",
        `Moved "${task.title}" to "${column.name}"`
      );

      notifyBoard(task.board_id, "task-moved", {
        taskId,
        columnId
      });

      res.json({
        message: "Task moved successfully!"
      });

    } catch (error) {
      console.error("Move task error:", error);

      res.status(500).json({
        message: "Could not move task."
      });
    }
  }
);

// ==========================================
// TASK CHECKLIST
// ==========================================

app.get(
  "/api/tasks/:id/checklist",
  authenticateToken,
  (req, res) => {
    const taskId = validId(req.params.id);

    if (!taskId || !getTaskAccess(taskId, req.user.userId)) {
      return res.status(404).json({
        message: "Task not found."
      });
    }

    const checklist = db.prepare(`
      SELECT *
      FROM task_checklist_items
      WHERE task_id = ?
      ORDER BY position, id
    `).all(taskId);

    res.json({ checklist });
  }
);

app.post(
  "/api/tasks/:id/checklist",
  authenticateToken,
  (req, res) => {
    const taskId = validId(req.params.id);

    const task = taskId
      ? getTaskAccess(taskId, req.user.userId)
      : null;

    if (!task) {
      return res.status(404).json({
        message: "Task not found."
      });
    }

    const { title } = req.body || {};

    if (
      typeof title !== "string" ||
      !title.trim() ||
      title.trim().length > 200
    ) {
      return res.status(400).json({
        message: "Enter a valid checklist item."
      });
    }

    const position = db.prepare(`
      SELECT COALESCE(MAX(position), -1) + 1 AS nextPosition
      FROM task_checklist_items
      WHERE task_id = ?
    `).get(taskId).nextPosition;

    const result = db.prepare(`
      INSERT INTO task_checklist_items (task_id, title, position)
      VALUES (?, ?, ?)
    `).run(taskId, title.trim(), position);

    const item = db.prepare(`
      SELECT * FROM task_checklist_items WHERE id = ?
    `).get(result.lastInsertRowid);

    notifyBoard(task.board_id, "checklist-added", {
      taskId,
      itemId: item.id
    });

    res.status(201).json({
      message: "Checklist item added!",
      item
    });
  }
);

app.patch(
  "/api/checklist/:id",
  authenticateToken,
  (req, res) => {
    const itemId = validId(req.params.id);

    const item = itemId
      ? db.prepare(`
          SELECT ci.*, t.board_id
          FROM task_checklist_items ci
          JOIN tasks t ON t.id = ci.task_id
          JOIN board_members bm ON bm.board_id = t.board_id
          WHERE ci.id = ? AND bm.user_id = ?
        `).get(itemId, req.user.userId)
      : null;

    if (!item) {
      return res.status(404).json({
        message: "Checklist item not found."
      });
    }

    const body = req.body || {};

    const completedValue = body.is_completed !== undefined
      ? body.is_completed
      : body.completed;

    const hasCompleted = completedValue !== undefined;
    const hasTitle = body.title !== undefined;

    if (!hasCompleted && !hasTitle) {
      return res.status(400).json({
        message: "Provide is_completed or title to update."
      });
    }

    if (hasCompleted && typeof completedValue !== "boolean") {
      return res.status(400).json({
        message: "Completed must be true or false."
      });
    }

    if (
      hasTitle &&
      (
        typeof body.title !== "string" ||
        !body.title.trim() ||
        body.title.trim().length > 200
      )
    ) {
      return res.status(400).json({
        message: "Enter a valid checklist item."
      });
    }

    const nextCompleted = hasCompleted
      ? (completedValue ? 1 : 0)
      : item.is_completed;

    const nextTitle = hasTitle
      ? body.title.trim()
      : item.title;

    db.prepare(`
      UPDATE task_checklist_items
      SET is_completed = ?,
          title = ?
      WHERE id = ?
    `).run(nextCompleted, nextTitle, itemId);

    notifyBoard(item.board_id, "checklist-updated", {
      taskId: item.task_id,
      itemId
    });

    res.json({
      message: "Checklist updated successfully!"
    });
  }
);

app.delete(
  "/api/checklist/:id",
  authenticateToken,
  (req, res) => {
    const itemId = validId(req.params.id);

    const item = itemId
      ? db.prepare(`
          SELECT ci.id, ci.task_id, t.board_id
          FROM task_checklist_items ci
          JOIN tasks t ON t.id = ci.task_id
          JOIN board_members bm ON bm.board_id = t.board_id
          WHERE ci.id = ? AND bm.user_id = ?
        `).get(itemId, req.user.userId)
      : null;

    if (!item) {
      return res.status(404).json({
        message: "Checklist item not found."
      });
    }

    db.prepare(`
      DELETE FROM task_checklist_items WHERE id = ?
    `).run(itemId);

    notifyBoard(item.board_id, "checklist-deleted", {
      taskId: item.task_id,
      itemId
    });

    res.json({
      message: "Checklist item deleted!"
    });
  }
);

// ==========================================
// TASK COMMENTS
// ==========================================

app.get(
  "/api/tasks/:id/comments",
  authenticateToken,
  (req, res) => {
    const taskId = validId(req.params.id);

    if (!taskId || !getTaskAccess(taskId, req.user.userId)) {
      return res.status(404).json({
        message: "Task not found."
      });
    }

    const comments = db.prepare(`
      SELECT
        c.*,
        u.name AS user_name
      FROM comments c
      JOIN users u ON u.id = c.user_id
      WHERE c.task_id = ?
      ORDER BY c.id ASC
    `).all(taskId);

    res.json({ comments });
  }
);

app.post(
  "/api/tasks/:id/comments",
  authenticateToken,
  (req, res) => {
    const taskId = validId(req.params.id);

    const task = taskId
      ? getTaskAccess(taskId, req.user.userId)
      : null;

    if (!task) {
      return res.status(404).json({
        message: "Task not found."
      });
    }

    const { content } = req.body;

    if (
      typeof content !== "string" ||
      !content.trim() ||
      content.trim().length > 2000
    ) {
      return res.status(400).json({
        message: "Enter a comment (maximum 2000 characters)."
      });
    }

    const result = db.prepare(`
      INSERT INTO comments (task_id, user_id, content)
      VALUES (?, ?, ?)
    `).run(taskId, req.user.userId, content.trim());

    logActivity(
      task.board_id,
      req.user.userId,
      "comment_added",
      `Commented on "${task.title}"`
    );

    const comment = db.prepare(`
      SELECT
        c.*,
        u.name AS user_name
      FROM comments c
      JOIN users u ON u.id = c.user_id
      WHERE c.id = ?
    `).get(result.lastInsertRowid);

    notifyBoard(task.board_id, "comment-added", {
      taskId,
      commentId: comment.id
    });

    res.status(201).json({
      message: "Comment added!",
      comment
    });
  }
);

app.delete(
  "/api/comments/:id",
  authenticateToken,
  (req, res) => {
    const commentId = validId(req.params.id);

    const comment = commentId
      ? db.prepare(`
          SELECT c.*, t.board_id
          FROM comments c
          JOIN tasks t ON t.id = c.task_id
          JOIN board_members bm ON bm.board_id = t.board_id
          WHERE c.id = ? AND bm.user_id = ?
        `).get(commentId, req.user.userId)
      : null;

    if (!comment) {
      return res.status(404).json({
        message: "Comment not found."
      });
    }

    if (
      comment.user_id !== req.user.userId &&
      getBoard(comment.board_id, req.user.userId)?.role !== "owner"
    ) {
      return res.status(403).json({
        message: "You cannot delete this comment."
      });
    }

    db.prepare(`
      DELETE FROM comments WHERE id = ?
    `).run(commentId);

    notifyBoard(comment.board_id, "comment-deleted", {
      taskId: comment.task_id,
      commentId
    });

    res.json({
      message: "Comment deleted successfully!"
    });
  }
);

// ==========================================
// DASHBOARD STATISTICS
// ==========================================

app.get("/api/dashboard/stats", authenticateToken, (req, res) => {
  try {
    const userId = req.user.userId;

    const totalBoards = db.prepare(`
      SELECT COUNT(*) AS count
      FROM board_members
      WHERE user_id = ?
    `).get(userId).count;

    const totalTasks = db.prepare(`
      SELECT COUNT(*) AS count
      FROM tasks t
      JOIN board_members bm ON bm.board_id = t.board_id
      WHERE bm.user_id = ?
    `).get(userId).count;

    const inProgressTasks = db.prepare(`
      SELECT COUNT(*) AS count
      FROM tasks t
      JOIN board_members bm ON bm.board_id = t.board_id
      WHERE bm.user_id = ?
        AND t.status = 'In Progress'
    `).get(userId).count;

    const completedTasks = db.prepare(`
      SELECT COUNT(*) AS count
      FROM tasks t
      JOIN board_members bm ON bm.board_id = t.board_id
      WHERE bm.user_id = ?
        AND t.status = 'Completed'
    `).get(userId).count;

    res.json({
      totalBoards,
      totalTasks,
      inProgressTasks,
      completedTasks
    });

  } catch (error) {
    console.error("Dashboard stats error:", error);

    res.status(500).json({
      message: "Could not load dashboard statistics."
    });
  }
});

// ==========================================
// INDIVIDUAL BOARD STATISTICS
// ==========================================

app.get(
  "/api/boards/:id/stats",
  authenticateToken,
  requireBoard,
  (req, res) => {
    try {
      const boardId = req.boardId;

      const stats = db.prepare(`
        SELECT
          COUNT(*) AS totalTasks,
          SUM(CASE
            WHEN t.status = 'Completed' THEN 1
            ELSE 0
          END) AS completedTasks,
          SUM(CASE
            WHEN t.status = 'In Progress' THEN 1
            ELSE 0
          END) AS inProgressTasks,
          SUM(CASE
            WHEN t.due_date IS NOT NULL
              AND date(t.due_date) < date('now', 'localtime')
              AND t.status != 'Completed'
              AND c.name NOT IN ('Done', 'Completed')
            THEN 1
            ELSE 0
          END) AS overdueTasks
        FROM tasks t
        LEFT JOIN "columns" c ON c.id = t.column_id
        WHERE t.board_id = ?
      `).get(boardId);

      const columnStats = db.prepare(`
        SELECT
          c.id,
          c.name,
          COUNT(t.id) AS taskCount
        FROM "columns" c
        LEFT JOIN tasks t ON t.column_id = c.id
        WHERE c.board_id = ?
        GROUP BY c.id, c.name, c.position
        ORDER BY c.position, c.id
      `).all(boardId);

      res.json({
        totalTasks: stats.totalTasks || 0,
        completedTasks: stats.completedTasks || 0,
        inProgressTasks: stats.inProgressTasks || 0,
        overdueTasks: stats.overdueTasks || 0,
        columns: columnStats
      });

    } catch (error) {
      console.error("Board statistics error:", error);

      res.status(500).json({
        message: "Could not load board statistics."
      });
    }
  }
);

// ==========================================
// START SERVER
// ==========================================

if (require.main === module) {
  server.listen(PORT, "0.0.0.0", () => {
    console.log("----------------------------------");
    console.log("TaskBoardPro Server Started!");
    console.log(`Local: http://localhost:${PORT}`);
    console.log(`Network: http://10.70.131.125:${PORT}`);
    console.log("----------------------------------");
  });
}

// ==========================================
// EXPORT APP FOR API TESTING
// ==========================================

module.exports = { app, server };
