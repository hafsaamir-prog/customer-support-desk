const express = require("express");
const cors = require("cors");
const db = require("./database");

const app = express();
app.use(cors());
app.use(express.json());

function validateTicketData(body) {
  const errors = [];
  const { name, email, title, description, priority } = body;

  if (!name || !name.trim()) errors.push("Customer name is required.");
  if (!email || !email.trim()) {
    errors.push("Customer email is required.");
  } else {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) errors.push("Email must be in a valid format.");
  }
  if (!title || !title.trim()) errors.push("Subject is required.");
  if (!description || description.trim().length < 10) {
    errors.push("Description must contain at least 10 characters.");
  }
  if (!["Low", "Medium", "High"].includes(priority)) {
    errors.push("Priority must be Low, Medium, or High.");
  }
  return errors;
}

app.get("/api/dashboard", (req, res) => {
  db.all("SELECT status, isUrgent FROM tickets", [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });

    const stats = { total: rows.length, open: 0, inProgress: 0, resolved: 0, urgent: 0 };
    rows.forEach(row => {
      if (row.status === "Open") stats.open++;
      if (row.status === "In Progress") stats.inProgress++;
      if (row.status === "Resolved") stats.resolved++;
      if (row.isUrgent === 1) stats.urgent++;
    });
    res.json(stats);
  });
});

app.get("/api/tickets", (req, res) => {
  const { search, priority, status } = req.query;
  let query = "SELECT * FROM tickets WHERE 1=1";
  let params = [];

  if (search) {
    query += " AND (name LIKE ? OR email LIKE ? OR title LIKE ?)";
    const match = `%${search}%`;
    params.push(match, match, match);
  }
  if (priority) {
    query += " AND priority = ?";
    params.push(priority);
  }
  if (status) {
    query += " AND status = ?";
    params.push(status);
  }

  query += " ORDER BY datetime(createdAt) DESC";

  db.all(query, params, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.get("/api/tickets/:id", (req, res) => {
  db.get("SELECT * FROM tickets WHERE id = ?", [req.params.id], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(404).json({ error: "Ticket not found." });
    res.json(row);
  });
});

app.post("/api/tickets", (req, res) => {
  const errors = validateTicketData(req.body);
  if (errors.length > 0) return res.status(400).json({ errors });

  const { name, email, title, description, priority } = req.body;
  const hasUrgentText = description.toLowerCase().includes("urgent") || title.toLowerCase().includes("urgent");
  const isUrgent = (priority === "High" || hasUrgentText) ? 1 : 0;
  const now = new Date().toISOString();

  const query = `INSERT INTO tickets (name, email, title, description, priority, status, isUrgent, createdAt, updatedAt) 
                 VALUES (?, ?, ?, ?, ?, 'Open', ?, ?, ?)`;
  
  db.run(query, [name.trim(), email.trim(), title.trim(), description.trim(), priority, isUrgent, now, now], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    res.status(201).json({ id: this.lastID, name, email, title, description, priority, status: "Open", isUrgent });
  });
});

app.patch("/api/tickets/:id", (req, res) => {
  const { status } = req.body;
  if (!status || !["Open", "In Progress", "Resolved"].includes(status)) {
    return res.status(400).json({ error: "Invalid status value." });
  }

  const now = new Date().toISOString();
  db.run("UPDATE tickets SET status = ?, updatedAt = ? WHERE id = ?", [status, now, req.params.id], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    if (this.changes === 0) return res.status(404).json({ error: "Ticket not found." });
    res.json({ id: Number(req.params.id), status, updatedAt: now });
  });
});

if (process.env.NODE_ENV !== 'test') {
  app.listen(4000, () => console.log("SupportDesk System listening on port 4000"));
}

module.exports = app;