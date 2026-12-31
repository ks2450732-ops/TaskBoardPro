
const Database = require("better-sqlite3");
const bcrypt = require("bcrypt");
const path = require("path");

const db = new Database(path.join(__dirname, "..", "taskboardpro.db"));

db.pragma("foreign_keys = ON");

const seed = db.transaction(() => {
    const password = bcrypt.hashSync("Demo@12345", 12);

    // Create demo users
    const createUser = db.prepare(`
        INSERT INTO users (name, email, password)
        VALUES (?, ?, ?)
        ON CONFLICT(email) DO UPDATE SET password = excluded.password
    `);

    createUser.run("Demo Owner", "owner@example.com", password);
    createUser.run("Demo Member", "member@example.com", password);

    const owner = db.prepare(
        "SELECT id FROM users WHERE email = ?"
    ).get("owner@example.com");

    const member = db.prepare(
        "SELECT id FROM users WHERE email = ?"
    ).get("member@example.com");

    // Create demo board
    let board = db.prepare(
        "SELECT id FROM boards WHERE name = ? AND owner_id = ?"
    ).get("Demo TaskBoard", owner.id);

    if (!board) {
        const result = db.prepare(`
            INSERT INTO boards (name, user_id, description, owner_id)
            VALUES (?, ?, ?, ?)
        `).run("Demo TaskBoard", owner.id, "Sample board for testing", owner.id);

        board = { id: result.lastInsertRowid };
    }

    // Add board members
    const addMember = db.prepare(`
        INSERT OR IGNORE INTO board_members (board_id, user_id, role)
        VALUES (?, ?, ?)
    `);

    addMember.run(board.id, owner.id, "owner");
    addMember.run(board.id, member.id, "member");

    // Create default columns
    const columnNames = ["To Do", "In Progress", "Done"];

    const addColumn = db.prepare(`
        INSERT OR IGNORE INTO "columns" (board_id, name, position)
        VALUES (?, ?, ?)
    `);

    columnNames.forEach((name, index) => {
        addColumn.run(board.id, name, index);
    });

    const getColumn = db.prepare(`
        SELECT id FROM "columns"
        WHERE board_id = ? AND name = ?
    `);

    const todo = getColumn.get(board.id, "To Do").id;
    const progress = getColumn.get(board.id, "In Progress").id;
    const done = getColumn.get(board.id, "Done").id;

    // Create 8 sample tasks
    const tasks = [
        ["Design dashboard", "Create dashboard layout", "To Do", "High", todo],
        ["Create login page", "Build user login interface", "To Do", "Medium", todo],
        ["Develop registration", "Implement user registration", "To Do", "High", todo],
        ["Build task management", "Add and edit tasks", "In Progress", "High", progress],
        ["Create board API", "Develop board endpoints", "In Progress", "Medium", progress],
        ["Test application", "Test application features", "In Progress", "Low", progress],
        ["Design database", "Create database tables", "Completed", "Medium", done],
        ["Prepare documentation", "Write project documentation", "Completed", "Low", done]
    ];

    const addTask = db.prepare(`
        INSERT INTO tasks
        (title, description, status, priority, board_id, user_id,
         column_id, assignee_id, created_by, position)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    tasks.forEach((task, index) => {
        const exists = db.prepare(`
            SELECT id FROM tasks WHERE board_id = ? AND title = ?
        `).get(board.id, task[0]);

        if (!exists) {
            addTask.run(
                task[0],
                task[1],
                task[2],
                task[3],
                board.id,
                owner.id,
                task[4],
                index % 2 === 0 ? owner.id : member.id,
                owner.id,
                index + 1
            );
        }
    });

    console.log("Seed data inserted successfully!");
    console.log("Demo board:", board.id);
    console.log("Demo login password: Demo@12345");
});

try {
    seed();
} catch (error) {
    console.error("Seed failed:", error.message);
} finally {
    db.close();
}
