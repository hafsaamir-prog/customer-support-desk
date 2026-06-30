const request = require("supertest");
const app = require("./server");
const db = require("./database");

beforeAll((done) => {
  db.serialize(() => {
    db.run("DELETE FROM tickets", done);
  });
});

describe("SupportDesk Test Suite Matrix", () => {
  
  test("Requirement 2: Should reject invalid email layout on submission", async () => {
    const res = await request(app)
      .post("/api/tickets")
      .send({
        name: "Hafsa",
        email: "malformed-email-string",
        title: "Test Issue",
        description: "Valid detailed engineering description log line",
        priority: "Medium"
      });
    expect(res.statusCode).toBe(400);
    expect(res.body.errors).toContain("Email must be in a valid format.");
  });

  test("Requirement 5: Should reject unknown status values on update", async () => {
    const res = await request(app)
      .patch("/api/tickets/1")
      .send({ status: "MaliciousStatusValue" });
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toBe("Invalid status value.");
  });

  test("Requirement 6: Should auto-flag text containing 'urgent' case-insensitively", async () => {
    const res = await request(app)
      .post("/api/tickets")
      .send({
        name: "Test Client",
        email: "client@test.com",
        title: "URGENT server issue detected",
        description: "Short line text explaining database configuration issues",
        priority: "Low"
      });
    expect(res.statusCode).toBe(201);
    expect(res.body.isUrgent).toBe(1);
  });
});

afterAll((done) => {
  db.close(done);
});