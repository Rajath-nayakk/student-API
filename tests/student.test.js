const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { createAppServer, validateStudent } = require("../server");

describe("Student API", () => {
  let server;
  let baseUrl;

  before(async () => {
    server = createAppServer();
    await new Promise((resolve) => {
      server.listen(0, "127.0.0.1", () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it("validateStudent rejects non-integer, NaN, and out-of-range years", () => {
    assert.ok(validateStudent({ name: "A", email: "a@b.com", course: "CS", year: "abc" }));
    assert.ok(validateStudent({ name: "A", email: "a@b.com", course: "CS", year: 2.5 }));
    assert.ok(validateStudent({ name: "A", email: "a@b.com", course: "CS", year: 5 }));
    assert.equal(validateStudent({ name: "Alice", email: "a@b.com", course: "CS", year: 3 }), null);
  });

  it("supports full CRUD lifecycle and generates unique IDs in tight bursts", async () => {
    const [r1, r2] = await Promise.all([
      fetch(`${baseUrl}/students`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: " Alice ", email: "ALICE@EDU.IN", course: "CSE", year: 2 }),
      }),
      fetch(`${baseUrl}/students`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Bob", email: "bob@edu.in", course: "ECE", year: 3 }),
      }),
    ]);

    assert.equal(r1.status, 201);
    assert.equal(r2.status, 201);
    const b1 = await r1.json();
    const b2 = await r2.json();
    assert.notEqual(b1.data.id, b2.data.id);
    assert.equal(b1.data.name, "Alice");
    assert.equal(b1.data.email, "alice@edu.in");

    const getOne = await fetch(`${baseUrl}/students/${b1.data.id}`);
    assert.equal(getOne.status, 200);

    const badPut = await fetch(`${baseUrl}/students/${b1.data.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Alice", email: "alice@edu.in", course: "CSE", year: "invalid" }),
    });
    assert.equal(badPut.status, 400);

    const goodPut = await fetch(`${baseUrl}/students/${b1.data.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Alice Updated", email: "alice@edu.in", course: "CSE", year: 4 }),
    });
    assert.equal(goodPut.status, 200);

    const delRes = await fetch(`${baseUrl}/students/${b1.data.id}`, { method: "DELETE" });
    assert.equal(delRes.status, 200);

    const afterDel = await fetch(`${baseUrl}/students/${b1.data.id}`);
    assert.equal(afterDel.status, 404);
  });
});
