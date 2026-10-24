import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";

const projectRoot = process.cwd();
// Deployments provide a stable ID (normally the Git commit). Reuse it so the
// build output, the runtime, and every instance behind a proxy agree. Local
// builds still get a unique ID when none is supplied.
const deploymentId =
  process.env.NEXT_DEPLOYMENT_ID?.trim() ||
  `${Date.now().toString(36)}-${randomBytes(4).toString("hex")}`;
const deploymentFile = path.join(projectRoot, ".deployment-id");
const nextBin = path.join(projectRoot, "node_modules", "next", "dist", "bin", "next");

writeFileSync(deploymentFile, `${deploymentId}\n`, { mode: 0o600 });

const nodeOptions = process.env.NODE_OPTIONS || "--max-old-space-size=4096";

const result = spawnSync(process.execPath, [nextBin, "build"], {
  cwd: projectRoot,
  env: { ...process.env, NODE_OPTIONS: nodeOptions, NEXT_DEPLOYMENT_ID: deploymentId },
  stdio: "inherit",
});

process.exit(result.status ?? 1);
