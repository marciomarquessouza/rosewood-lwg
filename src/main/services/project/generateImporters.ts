import fs from "node:fs/promises";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { TRAILS_ROUTES_PATH, TRAIL_ROUTE_NAMES_PATH } from "../../constants";

const execFileAsync = promisify(execFile);

async function runGenerator(targetPath: string, ...segments: string[]) {
  await execFileAsync(process.execPath, [path.join(targetPath, ...segments)], {
    cwd: targetPath,
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: "1",
    },
  });
}

export async function generateImporters(targetPath: string): Promise<void> {
  await runGenerator(targetPath, "scripts", "lesson", "generate-content-importers.mjs");

  // Projects without trails should keep the existing lesson-only publish workflow.
  let entries;
  try {
    entries = await fs.readdir(path.join(targetPath, TRAILS_ROUTES_PATH), {
      withFileTypes: true,
    });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return;
    throw error;
  }

  if (!entries.some((entry) => entry.isDirectory() && entry.name.startsWith("route_"))) return;

  await fs.mkdir(path.dirname(path.join(targetPath, TRAIL_ROUTE_NAMES_PATH)), {
    recursive: true,
  });
  await runGenerator(targetPath, "scripts", "trails", "generate-trail-names.mjs");
}
