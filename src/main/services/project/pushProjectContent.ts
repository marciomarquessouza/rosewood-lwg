import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";

import { openProject } from "./openProject";
import { TRAILS_ROUTES_PATH, TRAIL_ROUTE_NAMES_PATH } from "../../constants";
import type { PushResponseType } from "../../../shared/electron-api";

const execFileAsync = promisify(execFile);

export async function pushProjectContent(
  targetPath: string,
): Promise<PushResponseType> {
  const { contentPath } = await openProject(targetPath);
  // Both directories belong to the src/server content submodule.
  const cwd = path.resolve(contentPath, "../..");
  const scopes = [
    path.relative(cwd, contentPath),
    path.relative(cwd, path.join(targetPath, TRAILS_ROUTES_PATH)),
    path.relative(cwd, path.join(targetPath, TRAIL_ROUTE_NAMES_PATH)),
  ];
  const changed: string[] = [];

  for (const scope of scopes) {
    const { stdout } = await execFileAsync(
      "git",
      ["status", "--porcelain", "--", scope],
      { cwd },
    );

    if (stdout.trim()) changed.push(scope);
  }

  if (changed.length === 0) return "empty-tree";

  await execFileAsync("git", ["add", "--", ...changed], { cwd });
  await execFileAsync(
    "git",
    ["commit", "-m", "Update project content", "--", ...changed],
    { cwd },
  );

  await execFileAsync("git", ["push"], { cwd });

  return "pushed";
}

