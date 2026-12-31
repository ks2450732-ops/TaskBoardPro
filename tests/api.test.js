const request = require("supertest");
const { app } = require("../server/server");

describe("TaskBoardPro API", () => {
  test("GET /api/health returns server status", async () => {
    const response = await request(app).get("/api/health");

    expect(response.statusCode).toBe(200);
    expect(response.body).toEqual({
      message: "TaskBoardPro server is running!",
      database: "Connected"
    });
  });
});
