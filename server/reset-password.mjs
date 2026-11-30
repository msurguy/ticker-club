// Run on the home server when someone is locked out:
//   npm run reset-password -- parent@example.com
// It sets a one-time password and prints it. Sign in with it, then choose a
// new one from the profile menu.
import { DatabaseSync } from "node:sqlite";
import { randomBytes, randomInt, scryptSync } from "node:crypto";
import { join } from "node:path";
const who = String(process.argv[2] || "")
  .trim()
  .toLowerCase();
if (!who) {
  console.error("Usage: npm run reset-password -- <email or username>");
  process.exit(1);
}
const db = new DatabaseSync(join(process.env.DATA_DIR || "data", "club.sqlite"));
db.exec("PRAGMA busy_timeout=5000");
const account = db
  .prepare("SELECT id,name FROM users WHERE email=? OR username=?")
  .get(who, who);
if (!account) {
  console.error("No account signs in as " + who + ".");
  process.exit(1);
}
const words = ["maple", "river", "comet", "tiger", "lemon", "cloud", "piano", "robin"],
  temporary =
    words[randomInt(words.length)] +
    "-" +
    words[randomInt(words.length)] +
    "-" +
    randomInt(1000, 10000),
  salt = randomBytes(16).toString("hex");
db.prepare("UPDATE users SET hash=? WHERE id=?").run(
  salt + "." + scryptSync(temporary, salt, 64).toString("hex"),
  account.id,
);
db.prepare("DELETE FROM sessions WHERE uid=?").run(account.id);
db.close();
console.log(
  account.name + " can now sign in as " + who + " with: " + temporary +
    "\nChoose a new one afterwards from the profile menu.",
);
