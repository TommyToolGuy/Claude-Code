/**
 * Creates the first Owner admin on a new database (production or staging).
 *
 *   DATABASE_URL=... npm run admin:create-owner
 *
 * It asks for the email, name and a temporary password (the password isn't shown
 * as you type). You can also pass ADMIN_EMAIL, ADMIN_FIRST_NAME, ADMIN_LAST_NAME and
 * ADMIN_PASSWORD as environment variables, e.g. from a password manager; avoid typing
 * a real password directly on the command line, where it lands in shell history.
 *
 * Safety: it refuses to run if an Owner admin already exists (add more admins from
 * Admin > Admin team instead), and it never changes an existing account.
 * The new owner must set up two-step sign-in the first time they sign in.
 */
import "dotenv/config";
import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import { z } from "zod";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { hashPassword } from "../src/server/auth/password";
import { passwordSchema } from "../src/lib/dentist-forms";

async function ask(question: string, hidden = false): Promise<string> {
  if (!process.stdin.isTTY) throw new Error(`No terminal to ask "${question.trim()}". Set ADMIN_EMAIL, ADMIN_FIRST_NAME, ADMIN_LAST_NAME and ADMIN_PASSWORD instead.`);
  let muted = false;
  const output = new Writable({
    write(chunk, _enc, cb) {
      if (!muted) process.stdout.write(chunk);
      cb();
    },
  });
  const rl = createInterface({ input: process.stdin, output, terminal: true });
  const answer = new Promise<string>((resolve) => rl.question(question, (a) => resolve(a)));
  muted = hidden;
  const value = await answer;
  rl.close();
  if (hidden) process.stdout.write("\n");
  return value.trim();
}

async function main() {
  if (!process.env.DATABASE_URL) throw new Error("Set DATABASE_URL to the database you want to add the owner to.");
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  try {
    const owners = await db.user.count({ where: { role: "ADMIN", adminRole: "OWNER", status: "ACTIVE" } });
    if (owners > 0) {
      console.log("An Owner admin already exists. Sign in as that owner and add people from Admin > Admin team.");
      process.exitCode = 1;
      return;
    }

    const email = z
      .string()
      .trim()
      .toLowerCase()
      .email()
      .parse(process.env.ADMIN_EMAIL || (await ask("Owner email: ")));
    if (/example\.(com|org|net)$/.test(email)) throw new Error("Use a real email address, not an example address.");
    const firstName = (process.env.ADMIN_FIRST_NAME || (await ask("First name: "))).slice(0, 80) || null;
    const lastName = (process.env.ADMIN_LAST_NAME || (await ask("Last name: "))).slice(0, 80) || null;
    let password = process.env.ADMIN_PASSWORD ?? "";
    if (!password) {
      password = await ask("Temporary password (hidden): ", true);
      if ((await ask("Type it again (hidden): ", true)) !== password) throw new Error("The passwords don't match.");
    }
    const checked = passwordSchema.safeParse(password);
    if (!checked.success) throw new Error(checked.error.issues[0]?.message ?? "Choose a stronger password.");

    if (await db.user.findUnique({ where: { email } })) {
      throw new Error("An account with that email already exists. This script never changes existing accounts.");
    }

    const user = await db.user.create({
      data: {
        email,
        role: "ADMIN",
        adminRole: "OWNER",
        firstName,
        lastName,
        credential: { create: { passwordHash: await hashPassword(password) } },
      },
    });
    await db.auditLog.create({ data: { actorUserId: user.id, actorRole: "ADMIN", action: "admin.owner_created_by_script", entityType: "user", entityId: user.id } });
    console.log(`Owner admin created for ${email}. Sign in at /login; you'll be asked to set up two-step sign-in.`);
  } finally {
    await db.$disconnect();
  }
}

main().catch((e) => {
  console.error(e instanceof z.ZodError ? "That email address doesn't look right." : `Error: ${e.message}`);
  process.exit(1);
});
