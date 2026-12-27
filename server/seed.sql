PRAGMA foreign_keys = ON;

-- Sample users
-- Passwords are placeholders; use bcrypt hashes for actual login.

INSERT OR IGNORE INTO users (id, name, email, password)
VALUES
(1001, 'Demo Owner', 'owner@example.com', 'demo-password'),
(1002, 'Demo Member', 'member@example.com', 'demo-password');

-- Sample board
INSERT OR IGNORE INTO boards
(id, name, user_id, description, owner_id)
VALUES
(1001, 'Demo TaskBoard', 1001, 'Sample board for testing', 1001);

-- Board membership
INSERT OR IGNORE INTO board_members (board_id, user_id, role)
VALUES
(1001, 1001, 'owner'),
(1001, 1002, 'member');

-- Default columns
INSERT OR IGNORE INTO "columns" (id, board_id, name, position)
VALUES
(1001, 1001, 'To Do', 0),
(1002, 1001, 'In Progress', 1),
(1003, 1001, 'Done', 2);

-- Sample tasks
INSERT OR IGNORE INTO tasks
(id, title, description, status, priority, board_id, user_id,
 column_id, assignee_id, created_by, position)
VALUES
(1001, 'Design the dashboard', 'Create a clean dashboard layout',
 'To Do', 'High', 1001, 1001, 1001, 1002, 1001, 1),

(1002, 'Build task management', 'Add, edit and delete tasks',
 'In Progress', 'Medium', 1001, 1001, 1002, 1001, 1001, 2),

(1003, 'Test the application', 'Check all major features',
 'Completed', 'Low', 1001, 1001, 1003, 1002, 1001, 3);

-- Sample activity
INSERT INTO activity_logs
(board_id, user_id, action, details)
VALUES
(1001, 1001, 'created', 'Created the demo board');
