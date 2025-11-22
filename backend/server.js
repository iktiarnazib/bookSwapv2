const express = require("express");
const path = require("path");
const sqlite3 = require("sqlite3").verbose();
const cors = require("cors");

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(cors());

// Serve the frontend (index.html, etc.)
app.use(express.static(path.join(__dirname, "../frontend")));

// ----------------- DATABASE SETUP -----------------
const dbPath = path.join(__dirname, "database.db");

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error("Error opening database:", err.message);
  } else {
    console.log("SQLite DB connected:", dbPath);
  }
});

db.serialize(() => {
  //serialize makes sure the SQL commands run in sequence -Iktiar
  
  // Users table
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL
    )
  `);

  // Swaps table (includes phone + email)
  db.run(`
    CREATE TABLE IF NOT EXISTS swaps (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL,
      giveBook TEXT NOT NULL,
      receiveBook TEXT NOT NULL,
      address TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT NOT NULL,
      createdAt TEXT NOT NULL
    )
  `);

  // Messages table for Contact & Support
  db.run(`
    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      message TEXT NOT NULL,
      createdAt TEXT NOT NULL
    )
  `);
});

// ----------------- API ROUTES -----------------

// Register
app.post("/api/register", (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.json({ success: false, message: "Username and password required" });
  }

  const sql = "INSERT INTO users (username, password) VALUES (?, ?)";
  db.run(sql, [username, password], function (err) {
    if (err) {
      //Meaning if the user already exists ->> this error -Iktiar
      if (err.code === "SQLITE_CONSTRAINT") {
        return res.json({ success: false, message: "Username already exists" });
      }
      console.error(err);
      return res.json({ success: false, message: "Database error" });
    }
    res.json({ success: true });
  });
});

// Login
app.post("/api/login", (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.json({ success: false, message: "Username and password required" });
  }

  const sql = "SELECT * FROM users WHERE username = ? AND password = ?";
  db.get(sql, [username, password], (err, row) => {
    if (err) {
      console.error(err);
      return res.json({ success: false, message: "Database error" });
    }
    if (!row) {
      return res.json({ success: false, message: "Invalid credentials" });
    }
    res.json({ success: true, username: row.username });
  });
});

// Create swap
app.post("/api/swap", (req, res) => {
  const { username, yourBook, websiteBook, address, phone, email } = req.body;

  if (!username || !yourBook || !websiteBook || !address || !phone || !email) {
    return res.json({ success: false, message: "All fields are required" });
  }

  const createdAt = new Date().toLocaleString();
  const sql = `
    INSERT INTO swaps (username, giveBook, receiveBook, address, phone, email, createdAt)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `;

  db.run(sql, [username, yourBook, websiteBook, address, phone, email, createdAt], function (err) {
    if (err) {
      console.error(err);
      return res.json({ success: false, message: "Database error" });
    }
    res.json({ success: true, id: this.lastID });
  });
});

// Get swap history for a user
app.get("/api/swaps/:username", (req, res) => {
  const { username } = req.params;

  const sql = `
    SELECT * FROM swaps
    WHERE username = ?
    ORDER BY id DESC
  `;

  db.all(sql, [username], (err, rows) => {
    if (err) {
      console.error(err);
      return res.json({ success: false, message: "Database error" });
    }
    res.json({ success: true, swaps: rows });
  });
});

// Save contact / support message
app.post("/api/contact", (req, res) => {
  const { name, email, message } = req.body;

  if (!name || !email || !message) {
    return res.json({ success: false, message: "Name, email and message are required" });
  }

  const createdAt = new Date().toLocaleString();
  const sql = `
    INSERT INTO messages (name, email, message, createdAt)
    VALUES (?, ?, ?, ?)
  `;

  db.run(sql, [name, email, message, createdAt], function (err) {
    if (err) {
      console.error(err);
      return res.json({ success: false, message: "Database error" });
    }
    res.json({ success: true, id: this.lastID });
  });
});

// Fallback: always serve the SPA
app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "../frontend/index.html"));
});

// ----------------- START SERVER -----------------
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
