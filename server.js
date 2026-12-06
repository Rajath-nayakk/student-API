const http = require("http");

const MAX_BODY_BYTES = 1024 * 1024; // 1 MB

// Helper: Send JSON response
function sendResponse(res, statusCode, data) {
  res.writeHead(statusCode, { "Content-Type": "application/json" });
  res.end(JSON.stringify(data));
}

// Helper: Validate student payload
function validateStudent(student) {
  if (!student || typeof student !== "object" || Array.isArray(student)) {
    return "Request body must be a JSON object";
  }

  const { name, email, course, year } = student;

  if (typeof name !== "string" || !name.trim() || typeof course !== "string" || !course.trim() || typeof email !== "string" || !email.trim()) {
    return "All fields are required";
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email.trim())) {
    return "Invalid email format";
  }

  if (typeof year === "boolean" || year === "" || year === null) {
    return "Year must be an integer between 1 and 4";
  }
  const numericYear = Number(year);
  if (!Number.isInteger(numericYear) || numericYear < 1 || numericYear > 4) {
    return "Year must be between 1 and 4";
  }

  return null;
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    let bytes = 0;

    req.on("data", (chunk) => {
      bytes += chunk.length;
      if (bytes > MAX_BODY_BYTES) {
        const err = new Error("Payload too large");
        err.statusCode = 413;
        req.destroy();
        reject(err);
        return;
      }
      body += chunk.toString("utf8");
    });

    req.on("end", () => {
      try {
        resolve(JSON.parse(body));
      } catch {
        const err = new Error("Invalid JSON");
        err.statusCode = 400;
        reject(err);
      }
    });

    req.on("error", reject);
  });
}

function createAppServer(initialStudents = []) {
  const students = [...initialStudents];
  let idCounter = 0;

  function generateId() {
    idCounter += 1;
    return `${Date.now()}-${idCounter}`;
  }

  return http.createServer(async (req, res) => {
    const parsedUrl = new URL(req.url, "http://localhost");
    const path = parsedUrl.pathname;
    const method = req.method;

    // POST /students
    if (path === "/students" && method === "POST") {
      try {
        const data = await readJsonBody(req);
        const error = validateStudent(data);
        if (error) {
          return sendResponse(res, 400, { success: false, message: error });
        }

        const newStudent = {
          id: generateId(),
          name: data.name.trim(),
          email: data.email.trim().toLowerCase(),
          course: data.course.trim(),
          year: Number(data.year),
        };

        students.push(newStudent);
        return sendResponse(res, 201, { success: true, data: newStudent });
      } catch (err) {
        return sendResponse(res, err.statusCode || 400, {
          success: false,
          message: err.message || "Invalid JSON",
        });
      }
    }

    // GET /students
    if (path === "/students" && method === "GET") {
      return sendResponse(res, 200, { success: true, data: students });
    }

    // GET /students/:id
    if (path.startsWith("/students/") && method === "GET") {
      const id = path.split("/")[2];
      const student = students.find((s) => s.id === id);
      if (!student) {
        return sendResponse(res, 404, { success: false, message: "Student not found" });
      }
      return sendResponse(res, 200, { success: true, data: student });
    }

    // PUT /students/:id
    if (path.startsWith("/students/") && method === "PUT") {
      const id = path.split("/")[2];
      try {
        const data = await readJsonBody(req);
        const error = validateStudent(data);
        if (error) {
          return sendResponse(res, 400, { success: false, message: error });
        }

        const index = students.findIndex((s) => s.id === id);
        if (index === -1) {
          return sendResponse(res, 404, { success: false, message: "Student not found" });
        }

        students[index] = {
          id,
          name: data.name.trim(),
          email: data.email.trim().toLowerCase(),
          course: data.course.trim(),
          year: Number(data.year),
        };

        return sendResponse(res, 200, { success: true, data: students[index] });
      } catch (err) {
        return sendResponse(res, err.statusCode || 400, {
          success: false,
          message: err.message || "Invalid JSON",
        });
      }
    }

    // DELETE /students/:id
    if (path.startsWith("/students/") && method === "DELETE") {
      const id = path.split("/")[2];
      const index = students.findIndex((s) => s.id === id);
      if (index === -1) {
        return sendResponse(res, 404, { success: false, message: "Student not found" });
      }
      students.splice(index, 1);
      return sendResponse(res, 200, {
        success: true,
        message: "Student deleted successfully",
      });
    }

    return sendResponse(res, 404, { success: false, message: "Route not found" });
  });
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  const server = createAppServer();
  server.listen(port, () => {
    console.log(`Server running on http://localhost:${port}`);
  });
}

module.exports = { createAppServer, validateStudent };
