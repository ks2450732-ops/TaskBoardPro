
const Database = require("better-sqlite3");
const path = require("path");

// ==========================================
// DATABASE CONNECTION
// ==========================================

const dbPath = path.join(__dirname, "..", "taskboardpro.db");
const db = new Database(dbPath);

// Enable foreign keys
db.pragma("foreign_keys = ON");

// ==========================================
// DATABASE HELPER FUNCTIONS
// ==========================================

// Check whether a column already exists
function hasColumn(tableName, columnName) {
  return db.prepare(`PRAGMA table_info("${tableName}")`)
    .all()
    .some(column => column.name === columnName);
}

// Add a column only if it does not already exist
function addColumn(tableName, columnName, definition) {
  if (!hasColumn(tableName, columnName)) {
    db.exec(
      `ALTER TABLE "${tableName}" ADD COLUMN "${columnName}" ${definition}`
    );
  }
}

// ==========================================
// CREATE ORIGINAL TABLES
// ==========================================

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS boards (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    user_id INTEGER NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    description TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'To Do'
      CHECK (status IN ('To Do', 'In Progress', 'Completed')),
    priority TEXT NOT NULL DEFAULT 'Medium'
      CHECK (priority IN ('Low', 'Medium', 'High')),
    due_date TEXT,
    board_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (board_id) REFERENCES boards(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
`);

// ==========================================
// DATABASE MIGRATIONS
// ==========================================

const migrateDatabase = db.transaction(() => {

  // ----------------------------------------
  // BOARD INFORMATION
  // ----------------------------------------

  addColumn("boards", "description", "TEXT NOT NULL DEFAULT ''");
  addColumn("boards", "owner_id", "INTEGER REFERENCES users(id)");

  // ----------------------------------------
  // TASK INFORMATION
  // ----------------------------------------

  addColumn("tasks", "column_id", 'INTEGER REFERENCES "columns"(id)');
  addColumn("tasks", "assignee_id", "INTEGER REFERENCES users(id)");
  addColumn("tasks", "created_by", "INTEGER REFERENCES users(id)");
  addColumn("tasks", "position", "INTEGER NOT NULL DEFAULT 0");
  addColumn("tasks", "updated_at", "DATETIME");

  // ----------------------------------------
  // BOARD MEMBERS
  // ----------------------------------------

  db.exec(`
    CREATE TABLE IF NOT EXISTS board_members (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      board_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      role TEXT NOT NULL DEFAULT 'member'
        CHECK (role IN ('owner', 'member')),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(board_id, user_id),
      FOREIGN KEY (board_id) REFERENCES boards(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  // ----------------------------------------
  // BOARD COLUMNS
  // ----------------------------------------

  db.exec(`
    CREATE TABLE IF NOT EXISTS "columns" (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      board_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      position INTEGER NOT NULL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (board_id) REFERENCES boards(id) ON DELETE CASCADE
    );
  `);

  // ----------------------------------------
  // TASK COMMENTS
  // ----------------------------------------

  db.exec(`
    CREATE TABLE IF NOT EXISTS comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      task_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      content TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  // ----------------------------------------
  // TASK LABELS
  // ----------------------------------------

  db.exec(`
    CREATE TABLE IF NOT EXISTS task_labels (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      task_id INTEGER NOT NULL,
      label TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(task_id, label),
      FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
    );
  `);

  // ----------------------------------------
  // TASK CHECKLIST ITEMS
  // ----------------------------------------

  db.exec(`
    CREATE TABLE IF NOT EXISTS task_checklist_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      task_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      is_completed INTEGER NOT NULL DEFAULT 0
        CHECK (is_completed IN (0, 1)),
      position INTEGER NOT NULL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
    );
  `);

  // ----------------------------------------
  // ACTIVITY LOGS - NEW FEATURE
  // ----------------------------------------

  db.exec(`
    CREATE TABLE IF NOT EXISTS activity_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      board_id INTEGER NOT NULL,
      user_id INTEGER,
      action TEXT NOT NULL,
      details TEXT NOT NULL DEFAULT '',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (board_id) REFERENCES boards(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    );
  `);

  // ----------------------------------------
  // PRESERVE EXISTING BOARD OWNERS
  // ----------------------------------------

  db.exec(`
    UPDATE boards
    SET owner_id = user_id
    WHERE owner_id IS NULL;
  `);

  // ----------------------------------------
  // ADD EXISTING OWNERS TO BOARD MEMBERSHIP
  // ----------------------------------------

  db.exec(`
    INSERT OR IGNORE INTO board_members (board_id, user_id, role)
    SELECT id, user_id, 'owner'
    FROM boards;
  `);

  // ----------------------------------------
  // CREATE DEFAULT COLUMNS FOR EXISTING BOARDS
  // ----------------------------------------

  const existingBoards = db.prepare(
    "SELECT id FROM boards"
  ).all();

  const countColumns = db.prepare(
    'SELECT COUNT(*) AS total FROM "columns" WHERE board_id = ?'
  );

  const insertColumn = db.prepare(`
    INSERT INTO "columns" (board_id, name, position)
    VALUES (?, ?, ?)
  `);

  for (const board of existingBoards) {
    if (countColumns.get(board.id).total === 0) {
      insertColumn.run(board.id, "To Do", 0);
      insertColumn.run(board.id, "In Progress", 1);
      insertColumn.run(board.id, "Done", 2);
    }
  }

  // ----------------------------------------
  // CONNECT EXISTING TASKS TO THEIR COLUMNS
  // ----------------------------------------

  db.exec(`
    UPDATE tasks
    SET column_id = (
      SELECT c.id
      FROM "columns" c
      WHERE c.board_id = tasks.board_id
        AND c.name = CASE
          WHEN tasks.status = 'Completed' THEN 'Done'
          ELSE tasks.status
        END
      LIMIT 1
    )
    WHERE column_id IS NULL;

    UPDATE tasks
    SET created_by = user_id
    WHERE created_by IS NULL;

    UPDATE tasks
    SET updated_at = created_at
    WHERE updated_at IS NULL;

    UPDATE tasks
    SET position = id
    WHERE position = 0;
  `);

  // ----------------------------------------
  // DATABASE INDEXES
  // ----------------------------------------

  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_boards_owner
    ON boards(owner_id);

    CREATE INDEX IF NOT EXISTS idx_members_board
    ON board_members(board_id);

    CREATE INDEX IF NOT EXISTS idx_members_user
    ON board_members(user_id);

    CREATE INDEX IF NOT EXISTS idx_columns_board
    ON "columns"(board_id);

    CREATE INDEX IF NOT EXISTS idx_tasks_board
    ON tasks(board_id);

    CREATE INDEX IF NOT EXISTS idx_tasks_column
    ON tasks(column_id);

    CREATE INDEX IF NOT EXISTS idx_comments_task
    ON comments(task_id);

    CREATE INDEX IF NOT EXISTS idx_task_labels_task
    ON task_labels(task_id);

    CREATE INDEX IF NOT EXISTS idx_task_labels_label
    ON task_labels(label);

    CREATE INDEX IF NOT EXISTS idx_checklist_task
    ON task_checklist_items(task_id);

    CREATE INDEX IF NOT EXISTS idx_activity_board
    ON activity_logs(board_id);
  `);

});

// ==========================================
// RUN DATABASE MIGRATIONS
// ==========================================

migrateDatabase();

// ==========================================
// SUCCESS MESSAGES
// ==========================================

console.log("Database connected successfully!");
console.log("Database migration completed!");
console.log("Board members, columns, tasks, comments, labels, checklists and activity logs are ready!");

// ==========================================
// EXPORT DATABASE
// ==========================================

module.exports = db;
