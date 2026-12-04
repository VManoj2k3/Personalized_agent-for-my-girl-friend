// Checks that everything Varsha tells the chat is actually saved (uses the real AI, costs a few cents).
// Usage: start the app with ANTHROPIC_API_KEY set, then:
//   node scripts/check-chat.mjs http://localhost:3000 <APP_PASSWORD> [path/to/a/real/photo.jpg]
// It clears the chat history first and adds test data (expense, event, budget, workout, skincare,
// next date, memory) - run it on a test copy, or delete the test entries afterwards.
import fs from "fs";
const [U = "http://localhost:3000", PASSWORD = "test", PHOTO] = process.argv.slice(2);
let cookie = "";
async function call(method, path, body, isForm) {
  const headers = { cookie };
  if (body && !isForm) headers["content-type"] = "application/json";
  const r = await fetch(U + path, { method, headers, body: isForm ? body : body ? JSON.stringify(body) : undefined });
  const sc = r.headers.get("set-cookie");
  if (sc) cookie = sc.split(";")[0];
  const t = await r.text();
  try { return { status: r.status, json: JSON.parse(t) }; } catch { return { status: r.status, json: t }; }
}
async function say(text, image) {
  const fd = new FormData();
  fd.append("text", text);
  if (image) fd.append("image", image, "photo.png");
  const r = await call("POST", "/api/chat", fd, true);
  if (r.status !== 200) throw new Error(`chat failed ${r.status}: ${JSON.stringify(r.json).slice(0, 200)}`);
  return r.json.text;
}
const tomorrow = new Date(Date.now() + 86400000).toLocaleDateString("en-CA", { timeZone: "Europe/Berlin" });
let pass = 0, total = 0;
async function check(name, message, verify) {
  total++;
  const t0 = Date.now();
  try {
    const reply = await say(message);
    const ok = await verify();
    if (!ok) throw new Error("not saved");
    pass++;
    console.log(`✅ ${name} (${((Date.now() - t0) / 1000).toFixed(1)}s) - "${reply.slice(0, 90).replace(/\n/g, " ")}"`);
  } catch (e) {
    console.log(`❌ ${name} (${((Date.now() - t0) / 1000).toFixed(1)}s) - ${e.message}`);
  }
}

await call("POST", "/api/login", { password: PASSWORD });
await call("DELETE", "/api/chat");

await check("Expense", "spent 7.80 euro on bubble tea", async () => (await call("GET", "/api/expenses")).json.items.some((i) => Math.abs(i.amount - 7.8) < 0.01));
await check("Expense in rupees", "paid 500 rupees for a gift for amma", async () => (await call("GET", "/api/expenses")).json.items.some((i) => i.currency === "INR" && i.amount === 500));
await check("Calendar event", "add dentist appointment tomorrow at 11am", async () => (await call("GET", `/api/events?from=${tomorrow}&to=${tomorrow}`)).json.some((e) => /dentist/i.test(e.title) && e.start.endsWith("11:00")));
await check("Work shift", "my shift is tomorrow from 14 to 20", async () => (await call("GET", `/api/events?from=${tomorrow}&to=${tomorrow}`)).json.some((e) => e.start.endsWith("14:00") && (e.category === "work" || /shift/i.test(e.title))));
await check("Exam / deadline", "I have my data mining exam tomorrow at 9", async () => (await call("GET", `/api/events?from=${tomorrow}&to=${tomorrow}`)).json.some((e) => /exam|mining/i.test(e.title) && ["exam", "deadline"].includes(e.category)));
await check("Delete event", "cancel the dentist appointment tomorrow", async () => !(await call("GET", `/api/events?from=${tomorrow}&to=${tomorrow}`)).json.some((e) => /dentist/i.test(e.title)));
await check("Budget", "set my shopping budget to 50 euro a month", async () => (await call("GET", "/api/budgets")).json.some((b) => b.category === "shopping" && b.monthly === 50));
await check("Workout", "did 40 minutes of leg day at mcfit today", async () => (await call("GET", "/api/wellness")).json.gym.some((g) => g.minutes === 40));
await check("Skincare", "did dr pen tonight with 0.5mm and hyaluronic serum", async () => (await call("GET", "/api/wellness")).json.skincare.some((s) => s.treatment === "dr_pen" && s.needle_mm === 0.5));
// A date that doesn't clash with the shift added above (otherwise the AI rightly asks first).
await check("Next date", "our next date is next Wednesday at 7pm, christmas market - set the countdown please", async () => !!(await call("GET", "/api/next-date")).json?.when);

// Memory needs a photo in the same message.
total++;
try {
  // A real photo: with a blank image the AI rightly says the upload looks broken and asks again.
  if (!PHOTO) throw new Error("pass a real photo path as the 3rd argument");
  const png = new Blob([fs.readFileSync(PHOTO)], { type: "image/jpeg" });
  await say("save this to our memory jar: our first snow together", png);
  const m = (await call("GET", "/api/memories")).json;
  if (!m.some((x) => /snow/i.test(x.caption || ""))) throw new Error("not saved");
  pass++;
  console.log("✅ Memory jar");
} catch (e) {
  console.log(`❌ Memory jar - ${e.message}`);
}

console.log(`\n${pass}/${total} chat actions saved correctly`);
