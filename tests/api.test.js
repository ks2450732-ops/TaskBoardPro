
const request = require("supertest");
const { app } = require("../server/server");

describe("TaskBoardPro API", () => {
  let token;
  let boardId;
  let columnId;
  let taskId;

  const testUser = {
    name: "API Test User",
    email: `apitest${Date.now()}@example.com`,
    password: "Test@12345"
  };

  afterAll(async () => {
    if (token && boardId) {
      await request(app)
        .delete(`/api/boards/${boardId}`)
        .set("Authorization", `Bearer ${token}`);
    }
  });

  test("GET /api/health returns server status", async () => {
    const response = await request(app).get("/api/health");

    expect(response.statusCode).toBe(200);
    expect(response.body.message).toBe(
      "TaskBoardPro server is running!"
    );
  });

  test("POST /api/register creates a new user", async () => {
    const response = await request(app)
      .post("/api/register")
      .send(testUser);

    expect(response.statusCode).toBe(201);
    expect(response.body.message).toBe("Registration successful!");
    expect(response.body.token).toBeDefined();
    expect(response.body.user.email).toBe(testUser.email);
  });

  test("POST /api/login authenticates the user", async () => {
    const response = await request(app)
      .post("/api/login")
      .send({
        email: testUser.email,
        password: testUser.password
      });

    expect(response.statusCode).toBe(200);
    expect(response.body.token).toBeDefined();

    token = response.body.token;
  });

  test("GET /api/me returns authenticated user", async () => {
    const response = await request(app)
      .get("/api/me")
      .set("Authorization", `Bearer ${token}`);

    expect(response.statusCode).toBe(200);
    expect(response.body.user.email).toBe(testUser.email);
  });

  test("POST /api/boards creates a new board", async () => {
    const response = await request(app)
      .post("/api/boards")
      .set("Authorization", `Bearer ${token}`)
      .send({
        name: "API Testing Board",
        description: "Board created during automated API testing"
      });

    expect(response.statusCode).toBe(201);
    expect(response.body.board.name).toBe("API Testing Board");

    boardId = response.body.board.id;
  });

  test("GET /api/boards/:id retrieves board details", async () => {
    const response = await request(app)
      .get(`/api/boards/${boardId}`)
      .set("Authorization", `Bearer ${token}`);

    expect(response.statusCode).toBe(200);
    expect(response.body.board.id).toBe(boardId);
  });

  test("GET /api/boards/:id/columns retrieves board columns", async () => {
    const response = await request(app)
      .get(`/api/boards/${boardId}/columns`)
      .set("Authorization", `Bearer ${token}`);

    expect(response.statusCode).toBe(200);
    expect(response.body.columns.length).toBe(3);

    columnId = response.body.columns[0].id;
  });

  test("POST /api/boards/:id/tasks creates a task", async () => {
    const response = await request(app)
      .post(`/api/boards/${boardId}/tasks`)
      .set("Authorization", `Bearer ${token}`)
      .send({
        title: "API Test Task",
        description: "Testing task creation",
        priority: "High",
        column_id: columnId,
        labels: ["Testing"]
      });

    expect(response.statusCode).toBe(201);
    expect(response.body.task.title).toBe("API Test Task");

    taskId = response.body.task.id;
  });

  test("GET /api/tasks/:id retrieves a single task", async () => {
    const response = await request(app)
      .get(`/api/tasks/${taskId}`)
      .set("Authorization", `Bearer ${token}`);

    expect(response.statusCode).toBe(200);
    expect(response.body.task.id).toBe(taskId);
    expect(response.body.task.title).toBe("API Test Task");
    expect(response.body.task.labels).toContain("Testing");
  });
});
