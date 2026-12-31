PRAGMA foreign_keys = ON;

-- ==========================================
-- TASKBOARDPRO - DEMO SEED DATA
-- ==========================================

-- 1. Demo users
INSERT OR IGNORE INTO users (name, email, password)
VALUES
('Demo Owner', 'owner@example.com', '$2b$12$Zsb80q/D6C.S2WaogjOQs.c.qH9wKaIdzFvD3txVv68MGureEw4zG'),
('Demo Member', 'member@example.com', '$2b$12$Zsb80q/D6C.S2WaogjOQs.c.qH9wKaIdzFvD3txVv68MGureEw4zG');

-- 2. Demo board
INSERT INTO boards (name, user_id, description, owner_id)
SELECT 'Demo TaskBoard', id, 'Sample board for testing', id
FROM users
WHERE email = 'owner@example.com'
AND NOT EXISTS (
    SELECT 1 FROM boards
    WHERE name = 'Demo TaskBoard'
    AND owner_id = users.id
);

-- 3. Board members
INSERT OR IGNORE INTO board_members (board_id, user_id, role)
SELECT b.id, u.id, 'owner'
FROM boards b
JOIN users u ON u.id = b.owner_id
WHERE b.name = 'Demo TaskBoard'
AND u.email = 'owner@example.com';

INSERT OR IGNORE INTO board_members (board_id, user_id, role)
SELECT b.id, u.id, 'member'
FROM boards b
JOIN users owner ON owner.id = b.owner_id
JOIN users u ON u.email = 'member@example.com'
WHERE b.name = 'Demo TaskBoard'
AND owner.email = 'owner@example.com';

-- 4. Default columns
INSERT INTO "columns" (board_id, name, position)
SELECT b.id, c.name, c.position
FROM boards b
JOIN users u ON u.id = b.owner_id
CROSS JOIN (
    SELECT 'To Do' AS name, 0 AS position
    UNION ALL SELECT 'In Progress', 1
    UNION ALL SELECT 'Done', 2
) c
WHERE b.name = 'Demo TaskBoard'
AND u.email = 'owner@example.com'
AND NOT EXISTS (
    SELECT 1 FROM "columns" existing
    WHERE existing.board_id = b.id
    AND existing.name = c.name
);

-- 5. Sample tasks
INSERT INTO tasks
(title, description, status, priority, board_id, user_id,
 column_id, assignee_id, created_by, position)

SELECT
    sample.title,
    sample.description,
    sample.status,
    sample.priority,
    b.id,
    owner.id,
    c.id,
    CASE WHEN sample.position % 2 = 1 THEN owner.id ELSE member.id END,
    owner.id,
    sample.position
FROM boards b
JOIN users owner ON owner.id = b.owner_id
JOIN users member ON member.email = 'member@example.com'
JOIN (
    SELECT 'Design dashboard' AS title, 'Create dashboard layout' AS description, 'To Do' AS status, 'High' AS priority, 1 AS position
    UNION ALL SELECT 'Create login page', 'Build user login interface', 'To Do', 'Medium', 2
    UNION ALL SELECT 'Develop registration', 'Implement user registration', 'To Do', 'High', 3
    UNION ALL SELECT 'Build task management', 'Add and edit tasks', 'In Progress', 'High', 4
    UNION ALL SELECT 'Create board API', 'Develop board endpoints', 'In Progress', 'Medium', 5
    UNION ALL SELECT 'Test application', 'Test application features', 'In Progress', 'Low', 6
    UNION ALL SELECT 'Design database', 'Create database tables', 'Completed', 'Medium', 7
    UNION ALL SELECT 'Prepare documentation', 'Write project documentation', 'Completed', 'Low', 8
) sample
JOIN "columns" c ON c.board_id = b.id
    AND c.name = CASE
        WHEN sample.status = 'Completed' THEN 'Done'
        ELSE sample.status
    END
WHERE b.name = 'Demo TaskBoard'
AND owner.email = 'owner@example.com'
AND NOT EXISTS (
    SELECT 1 FROM tasks existing
    WHERE existing.board_id = b.id
    AND existing.title = sample.title
);

-- Demo login:
-- owner@example.com / Demo@12345
-- member@example.com / Demo@12345
