const express = require("express");
const { DatabaseSync } = require("node:sqlite"); // built into Node 22+, no install needed
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const path = require("path");

const SECRET = process.env.JWT_SECRET || "change-this-secret-in-production";
const PORT = process.env.PORT || 3000;
const WORKSPACES = ["personal", "business", "shop"];

// ---------- Database (SQLite file, created automatically) ----------
const db = new DatabaseSync(path.join(__dirname, "finova.db"));
db.exec("PRAGMA journal_mode = WAL");
db.exec(`
CREATE TABLE IF NOT EXISTS users(
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL, hash TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS transactions(
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id),
  ws TEXT NOT NULL, type TEXT NOT NULL, amount REAL NOT NULL, date TEXT NOT NULL,
  cat TEXT NOT NULL, note TEXT DEFAULT '', pay TEXT DEFAULT 'Cash');
CREATE TABLE IF NOT EXISTS budgets(
  user_id INTEGER, ws TEXT, amount REAL DEFAULT 0, PRIMARY KEY(user_id, ws));
`);

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// ---------- Helpers ----------
const sign = (u) => jwt.sign({ id: u.id }, SECRET, { expiresIn: "7d" });

function auth(req, res, next) {
  try {
    req.uid = jwt.verify((req.headers.authorization || "").slice(7), SECRET).id;
    next();
  } catch (e) {
    res.status(401).json({ error: "Please log in again." });
  }
}

function cleanTx(b) {
  const amount = Number(b.amount);
  if (!WORKSPACES.includes(b.ws)) return { error: "Invalid workspace." };
  if (!["income", "expense"].includes(b.type)) return { error: "Invalid type." };
  if (!(amount > 0)) return { error: "Amount must be greater than 0." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(b.date || "")) return { error: "Invalid date." };
  if (!b.cat) return { error: "Category is required." };
  return {
    v: [b.ws, b.type, amount, b.date, String(b.cat).slice(0, 40),
        String(b.note || "").slice(0, 80), String(b.pay || "Cash").slice(0, 20)],
  };
}

// ---------- Auth routes ----------
app.post("/api/register", (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password || password.length < 6)
    return res.status(400).json({ error: "Name, email and a password of 6+ characters are required." });
  try {
    const hash = bcrypt.hashSync(password, 10);
    const r = db.prepare("INSERT INTO users(name,email,hash) VALUES(?,?,?)")
      .run(name.trim(), email.trim().toLowerCase(), hash);
    res.json({ token: sign({ id: r.lastInsertRowid }) });
  } catch (e) {
    res.status(409).json({ error: "That email is already registered." });
  }
});

app.post("/api/login", (req, res) => {
  const { email, password } = req.body;
  const u = db.prepare("SELECT * FROM users WHERE email=?").get((email || "").trim().toLowerCase());
  if (!u || !bcrypt.compareSync(password || "", u.hash))
    return res.status(401).json({ error: "Wrong email or password." });
  res.json({ token: sign(u) });
});

// ---------- Data routes (all need login, all scoped to the user) ----------
app.get("/api/data", auth, (req, res) => {
  const u = db.prepare("SELECT name FROM users WHERE id=?").get(req.uid);
  const tx = db.prepare("SELECT id,ws,type,amount,date,cat,note,pay FROM transactions WHERE user_id=?").all(req.uid);
  const budgets = {};
  db.prepare("SELECT ws,amount FROM budgets WHERE user_id=?").all(req.uid).forEach((b) => (budgets[b.ws] = b.amount));
  res.json({ name: u.name, budgets, tx });
});

app.post("/api/tx", auth, (req, res) => {
  const { v, error } = cleanTx(req.body);
  if (error) return res.status(400).json({ error });
  const r = db.prepare("INSERT INTO transactions(user_id,ws,type,amount,date,cat,note,pay) VALUES(?,?,?,?,?,?,?,?)")
    .run(req.uid, ...v);
  res.json(db.prepare("SELECT id,ws,type,amount,date,cat,note,pay FROM transactions WHERE id=?").get(r.lastInsertRowid));
});

app.put("/api/tx/:id", auth, (req, res) => {
  const { v, error } = cleanTx(req.body);
  if (error) return res.status(400).json({ error });
  const r = db.prepare("UPDATE transactions SET ws=?,type=?,amount=?,date=?,cat=?,note=?,pay=? WHERE id=? AND user_id=?")
    .run(...v, req.params.id, req.uid);
  if (!r.changes) return res.status(404).json({ error: "Transaction not found." });
  res.json(db.prepare("SELECT id,ws,type,amount,date,cat,note,pay FROM transactions WHERE id=?").get(req.params.id));
});

app.delete("/api/tx/:id", auth, (req, res) => {
  db.prepare("DELETE FROM transactions WHERE id=? AND user_id=?").run(req.params.id, req.uid);
  res.json({ ok: true });
});

app.put("/api/budget", auth, (req, res) => {
  const { ws, amount } = req.body;
  if (!WORKSPACES.includes(ws) || !(Number(amount) >= 0)) return res.status(400).json({ error: "Invalid budget." });
  db.prepare("INSERT INTO budgets(user_id,ws,amount) VALUES(?,?,?) ON CONFLICT(user_id,ws) DO UPDATE SET amount=excluded.amount")
    .run(req.uid, ws, Number(amount));
  res.json({ ok: true });
});

app.listen(PORT, () => console.log(`Finova running at http://localhost:${PORT}`));
