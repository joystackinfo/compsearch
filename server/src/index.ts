import "dotenv/config";
import path from "path";
import express from "express";
import type { Request, Response, NextFunction } from "express";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { Competition } from "./models/Competition";
import { User } from "./models/User";
import { Report } from "./models/Report";

const app = express();
app.set("trust proxy", 1);
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        ...helmet.contentSecurityPolicy.getDefaultDirectives(),
        "upgrade-insecure-requests": null,
      },
    },
  })
);
app.use(express.json({ limit: "20kb" }));

const jwtSecret: string = process.env.JWT_SECRET ?? "";
if (!jwtSecret) throw new Error("JWT_SECRET is missing in .env");

function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  try {
    const data = jwt.verify(token, jwtSecret) as { role?: string };
    if (data.role !== "admin") throw new Error("not admin");
    next();
  } catch {
    res.status(401).json({ error: "Admin only" });
  }
}
function requireUser(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  try {
    const data = jwt.verify(token, jwtSecret) as { id?: string };
    if (!data.id) throw new Error("no id");
    res.locals.userId = data.id;
    next();
  } catch {
    res.status(401).json({ error: "Please log in" });
  }
}



const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many tries. Wait 15 minutes." },
});
const reportLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many reports. Try again later." },
});

const signupLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many sign-ups. Try again later." },
});

const emailOk = (e: unknown): e is string =>
  typeof e === "string" && e.length <= 100 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

function cleanProfile(b: Record<string, unknown>) {
  const grade = Number(b.grade);
  const birthYear = Number(b.birthYear);
  const birthMonth = Number(b.birthMonth);
  const state = typeof b.state === "string" ? b.state.trim() : "";
  const thisYear = new Date().getFullYear();
  if (!Number.isInteger(grade) || grade < 7 || grade > 12) return null;
  if (!Number.isInteger(birthYear) || birthYear < 1990 || birthYear > thisYear - 8) return null;
  if (!Number.isInteger(birthMonth) || birthMonth < 1 || birthMonth > 12) return null;
  if (state.length < 2 || state.length > 40) return null;
  return { grade, birthYear, birthMonth, state };
}

type Checks = { dates?: boolean; eligibility?: boolean; theme?: boolean; cost?: boolean } | undefined;
const fullyChecked = (k: Checks) =>
  !!k && k.dates === true && k.eligibility === true && k.theme === true && k.cost === true;
const checksOk = (status: unknown, k: Checks) =>
  showUnchecked || (status === "next-year" ? !!k && k.dates === true : fullyChecked(k));
const verified: Record<string, boolean> = {
  "checked.dates": true,
  "checked.eligibility": true,
  "checked.theme": true,
  "checked.cost": true,
};
const showUnchecked = process.env.SHOW_UNCHECKED === "true";
const publicFilter = (): Record<string, unknown> => (showUnchecked ? {} : { ...verified });
const today = () => new Date().toISOString().slice(0, 10);

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, db: mongoose.connection.readyState === 1 });
});

app.get("/api/config", (_req, res) => {
  res.json({ demo: showUnchecked });
});

app.get("/api/competitions", async (req, res) => {
  const { type, open, sort } = req.query;
  const filter: Record<string, unknown> = { ...publicFilter(), status: { $ne: "next-year" } };
  if (typeof type === "string") filter.type = type;
  if (open === "true") filter.deadline = { $gte: today() };
  const order: Record<string, 1 | -1> = sort === "deadline" ? { deadline: 1 } : {};
  const list = await Competition.find(filter).sort(order);
  res.json(list);
});

app.get("/api/competitions/:id", async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(404).json({ error: "Competition not found" });
    return;
  }
  const filter: Record<string, unknown> = { _id: req.params.id, ...publicFilter() };
  const one = await Competition.findOne(filter);
  if (!one) {
    res.status(404).json({ error: "Competition not found" });
    return;
  }
  res.json(one);
});

app.get("/api/next-year", async (_req, res) => {
  const filter: Record<string, unknown> = { status: "next-year" };
  if (!showUnchecked) filter["checked.dates"] = true;
  const list = await Competition.find(filter).sort({ name: 1 });
  res.json(list);
});

app.post("/api/reports", reportLimiter, async (req, res) => {
  const { competitionId, text } = req.body ?? {};
  if (typeof competitionId !== "string" || !mongoose.isValidObjectId(competitionId)) {
    res.status(400).json({ error: "Unknown competition" });
    return;
  }
  const clean = typeof text === "string" ? text.trim() : "";
  if (clean.length < 3 || clean.length > 500) {
    res.status(400).json({ error: "Please write 3 to 500 characters" });
    return;
  }
  const exists = await Competition.exists({ _id: competitionId });
  if (!exists) {
    res.status(404).json({ error: "Competition not found" });
    return;
  }
  await Report.create({ competition: competitionId, text: clean });
  res.status(201).json({ ok: true });
});

app.post("/api/auth/login", loginLimiter, async (req, res) => {
  const { email, password } = req.body ?? {};
  if (typeof email !== "string" || typeof password !== "string") {
    res.status(400).json({ error: "Email and password are required" });
    return;
  }
  const user = await User.findOne({ email: email.toLowerCase().trim() });
  const ok = user ? await bcrypt.compare(password, user.passwordHash) : false;
  if (!user || !ok) {
    res.status(401).json({ error: "Wrong email or password" });
    return;
  }
  const token = jwt.sign({ id: user.id, role: user.role }, jwtSecret, { expiresIn: "7d" });
  res.json({ token, role: user.role });
});

app.post("/api/auth/signup", signupLimiter, async (req, res) => {
  const body: Record<string, unknown> = req.body ?? {};
  const { email, password } = body;
  if (!emailOk(email)) {
    res.status(400).json({ error: "Enter a real email address" });
    return;
  }
  if (typeof password !== "string" || password.length < 8 || password.length > 72) {
    res.status(400).json({ error: "Password must be 8 to 72 characters" });
    return;
  }
  const profile = cleanProfile(body);
  if (!profile) {
    res.status(400).json({ error: "Please fill in your class, birth year, birth month and state" });
    return;
  }
  const addr = email.toLowerCase().trim();
  if (await User.exists({ email: addr })) {
    res.status(409).json({ error: "That email already has an account" });
    return;
  }
  try {
    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({ email: addr, passwordHash, role: "student", ...profile });
    const token = jwt.sign({ id: user.id, role: user.role }, jwtSecret, { expiresIn: "7d" });
    res.status(201).json({ token, role: user.role });
  } catch {
    res.status(409).json({ error: "That email already has an account" });
  }
});

const ids = (a?: mongoose.Types.ObjectId[]) => (a ?? []).map((x) => x.toString());

app.get("/api/me", requireUser, async (_req, res) => {
  const u = await User.findById(res.locals.userId);
  if (!u) {
    res.status(401).json({ error: "Please log in" });
    return;
  }
  res.json({
    email: u.email,
    role: u.role,
    grade: u.grade,
    birthYear: u.birthYear,
    birthMonth: u.birthMonth,
    state: u.state,
    saved: ids(u.saved),
    applied: ids(u.applied),
    hidden: ids(u.hidden),
  });
});

app.put("/api/me", requireUser, async (req, res) => {
  const profile = cleanProfile(req.body ?? {});
  if (!profile) {
    res.status(400).json({ error: "Please check your class, birth year, birth month and state" });
    return;
  }
  const u = await User.findByIdAndUpdate(res.locals.userId, profile, { new: true });
  if (!u) {
    res.status(401).json({ error: "Please log in" });
    return;
  }
  res.json({ ok: true });
});

const LISTS = ["saved", "applied", "hidden"] as const;
type ListName = (typeof LISTS)[number];
const isList = (s: string): s is ListName => (LISTS as readonly string[]).includes(s);


app.put("/api/me/:list/:id", requireUser, async (req, res) => {
  const { list, id } = req.params;
  if (
    typeof list !== "string" ||
    !isList(list) ||
    typeof id !== "string" ||
    !mongoose.isValidObjectId(id)
  ) {
    res.status(400).json({ error: "Bad request" });
    return;
  }
  const on = req.body?.on === true;
  if (on && !(await Competition.exists({ _id: id }))) {
    res.status(404).json({ error: "Competition not found" });
    return;
  }
  const u = await User.findById(res.locals.userId);
  if (!u) {
    res.status(401).json({ error: "Please log in" });
    return;
  }
  const set = new Set(ids(u[list]));
  if (on) set.add(id);
  else set.delete(id);
  if (set.size > 300) {
    res.status(400).json({ error: "That list is full" });
    return;
  }
  u[list] = Array.from(set).map((x) => new mongoose.Types.ObjectId(x));
  await u.save();
  res.json({ ok: true });
});

app.delete("/api/me", loginLimiter, requireUser, async (req, res) => {
  const u = await User.findById(res.locals.userId);
  if (!u) {
    res.status(401).json({ error: "Please log in" });
    return;
  }
  if (u.role === "admin") {
    res.status(400).json({ error: "The admin account cannot be deleted here" });
    return;
  }
  const password: unknown = req.body?.password;
  if (typeof password !== "string" || !(await bcrypt.compare(password, u.passwordHash))) {
    res.status(401).json({ error: "Wrong password" });
    return;
  }
  await User.findByIdAndDelete(u.id);
  res.json({ ok: true });
});


app.delete("/api/me/hidden", requireUser, async (_req, res) => {
  const u = await User.findById(res.locals.userId);
  if (!u) {
    res.status(401).json({ error: "Please log in" });
    return;
  }
  u.hidden = [];
  await u.save();
  res.json({ ok: true });
});

app.get("/api/admin/check", requireAdmin, (_req, res) => {
  res.json({ ok: true });
});

app.get("/api/admin/competitions", requireAdmin, async (_req, res) => {
  const all = await Competition.find().sort({ status: 1, deadline: 1 });
  res.json(all);
});

app.post("/api/admin/competitions", requireAdmin, async (req, res) => {
  if (!checksOk(req.body?.status, req.body?.checked)) {
    res.status(400).json({ error: "Tick all the checked boxes before saving" });
    return;
  }
  try {
    const created = await Competition.create({ ...req.body, lastChecked: today() });
    res.status(201).json(created);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : "Could not save" });
  }
});

app.put("/api/admin/competitions/:id", requireAdmin, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(404).json({ error: "Competition not found" });
    return;
  }
  if (!checksOk(req.body?.status, req.body?.checked)) {
    res.status(400).json({ error: "Tick all the checked boxes before saving" });
    return;
  }
  try {
    const updated = await Competition.findByIdAndUpdate(
      req.params.id,
      { ...req.body, lastChecked: today() },
      { new: true, runValidators: true }
    );
    if (!updated) {
      res.status(404).json({ error: "Competition not found" });
      return;
    }
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : "Could not save" });
  }
});

app.delete("/api/admin/competitions/:id", requireAdmin, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(404).json({ error: "Competition not found" });
    return;
  }
  const gone = await Competition.findByIdAndDelete(req.params.id);
  if (!gone) {
    res.status(404).json({ error: "Competition not found" });
    return;
  }
  res.json({ ok: true });
});

type Reminder = { _id: string; name: string; reason: string; due: string };

app.get("/api/admin/reminders", requireAdmin, async (_req, res) => {
  const all = await Competition.find();
  const t = today();
  const old = new Date(Date.now() - 14 * 86_400_000).toISOString().slice(0, 10);
  const out: Reminder[] = [];
  for (const c of all) {
    if (c.status === "next-year") {
      if (!c.checkOn) out.push({ _id: c.id, name: c.name, reason: "No check date set", due: "" });
      else if (c.checkOn <= t) {
        out.push({ _id: c.id, name: c.name, reason: "Time to look for the new edition", due: c.checkOn });
      }
    } else if (!fullyChecked(c.checked)) {
      out.push({ _id: c.id, name: c.name, reason: "Not verified yet", due: "" });
    } else if (c.deadline && c.deadline >= t && c.lastChecked < old) {
      out.push({ _id: c.id, name: c.name, reason: "Not re-checked in 14 days", due: c.lastChecked });
    }
  }
  out.sort((a, b) => (a.due < b.due ? -1 : 1));
  res.json(out);
});

app.get("/api/admin/reports", requireAdmin, async (_req, res) => {
  const list = await Report.find().sort({ createdAt: -1 }).populate("competition", "name");
  res.json(list);
});

app.put("/api/admin/reports/:id/resolve", requireAdmin, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(404).json({ error: "Report not found" });
    return;
  }
  const r = await Report.findById(req.params.id);
  if (!r) {
    res.status(404).json({ error: "Report not found" });
    return;
  }
  r.resolved = !r.resolved;
  await r.save();
  res.json({ ok: true, resolved: r.resolved });
});

app.delete("/api/admin/reports/:id", requireAdmin, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(404).json({ error: "Report not found" });
    return;
  }
  await Report.findByIdAndDelete(req.params.id);
  res.json({ ok: true });
});

const clientDist = path.join(__dirname, "../../client/dist");
app.use(express.static(clientDist));
app.use((req, res, next) => {
  if (req.method !== "GET" || req.path.startsWith("/api")) return next();
  res.sendFile(path.join(clientDist, "index.html"));
});

async function start() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is missing in .env");
  await mongoose.connect(uri);
  console.log("Database connected");
  const port = Number(process.env.PORT) || 5000;
  app.listen(port, () => console.log(`Server on http://localhost:${port}`));
}

start().catch((err) => {
  console.error(err);
  process.exit(1);
});