// One-time migration: corrects ADMIN and ORG_USER accounts that still have
// the OLD (buggy) "all modules" default. Accounts whose `modules` array does
// NOT match one of the old defaults exactly are left untouched (assumed to
// be intentionally customized) and are only reported, never modified.
//
// Usage:
//   node scripts/fix-role-default-modules.mjs            (dry run - reports only)
//   node scripts/fix-role-default-modules.mjs --apply     (actually writes changes)

import mongoose from "mongoose";
import "dotenv/config";

const MONGODB_URI = process.env.MONGODB_URI;
if (!MONGODB_URI) {
  console.error("MONGODB_URI is not set in your .env file.");
  process.exit(1);
}

const APPLY = process.argv.includes("--apply");

// The old, buggy defaults every ADMIN/ORG_USER account was created with
// before this fix. There were two slightly different variants depending on
// which code path created the account, so we check for either.
const OLD_DEFAULT_MODULES_FULL = [
  "dashboard",
  "employees",
  "clients",
  "work-orders",
  "tenders",
  "fund-request",
  "payments",
  "receivables",
  "organizations",
  "users",
  "ai",
  "settings",
  "master-lists",
  "system-settings",
  "audit-logs",
];

// Employee-creation path used to give ADMIN everything except system-settings.
const OLD_DEFAULT_MODULES_NO_SYSTEM_SETTINGS = OLD_DEFAULT_MODULES_FULL.filter(
  (m) => m !== "system-settings",
);

// New correct defaults.
const ADMIN_MODULES = [
  "dashboard",
  "fund-request",
  "payments",
  "receivables",
  "employees",
  "clients",
  "work-orders",
  "tenders",
  "settings",
];

const ORG_USER_MODULES = [
  "dashboard",
  "fund-request",
  "payments",
  "receivables",
  "employees",
  "clients",
  "work-orders",
  "tenders",
  "organizations",
  "users",
  "settings",
  "master-lists",
];

function sameSet(a, b) {
  if (!Array.isArray(a) || a.length !== b.length) return false;
  const sa = [...a].sort();
  const sb = [...b].sort();
  return sa.every((v, i) => v === sb[i]);
}

async function main() {
  await mongoose.connect(MONGODB_URI);
  const User = mongoose.connection.collection("users");

  for (const [role, newModules] of [
    ["ADMIN", ADMIN_MODULES],
    ["ORG_USER", ORG_USER_MODULES],
  ]) {
    const users = await User.find({ role }).toArray();
    let matched = 0;
    let skipped = 0;

    for (const user of users) {
      if (
        sameSet(user.modules, OLD_DEFAULT_MODULES_FULL) ||
        sameSet(user.modules, OLD_DEFAULT_MODULES_NO_SYSTEM_SETTINGS)
      ) {
        matched++;
        console.log(
          `${APPLY ? "UPDATING" : "WOULD UPDATE"}: ${role} ${user.username} (orgId=${user.orgId}) -> ${newModules.length} modules`,
        );
        if (APPLY) {
          await User.updateOne(
            { _id: user._id },
            { $set: { modules: newModules } },
          );
        }
      } else {
        skipped++;
        console.log(
          `SKIPPING (looks customized): ${role} ${user.username} (orgId=${user.orgId}) -> currently has [${(user.modules || []).join(", ")}]`,
        );
      }
    }

    console.log(`\n${role}: ${matched} matched old default, ${skipped} skipped as already customized.\n`);
  }

  await mongoose.disconnect();
  if (!APPLY) {
    console.log("Dry run only — no changes written. Re-run with --apply to actually update the database.");
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});