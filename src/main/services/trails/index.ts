import fs from "node:fs/promises";
import path from "node:path";
import { TRAILS_ROUTES_PATH } from "../../constants";
import { openProject } from "../project/openProject";
import type { TrailRoute } from "../../../shared/trails";

const routePattern = /^route_[a-zA-Z0-9_-]+$/;
const inkPattern = /^[a-zA-Z0-9_-]+\.ink$/;

export async function getTrailRoutes(projectPath: string): Promise<TrailRoute[]> {
  await openProject(projectPath);
  const routesPath = path.join(projectPath, TRAILS_ROUTES_PATH);
  let entries;

  try {
    entries = await fs.readdir(routesPath, { withFileTypes: true });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }

  const routes = await Promise.all(
    entries
      .filter((entry) => entry.isDirectory() && routePattern.test(entry.name))
      .map(async ({ name }) => {
        const routePath = path.join(routesPath, name);
        const files = await fs.readdir(routePath, { withFileTypes: true });

        return {
          name,
          files: await Promise.all(
            files
              .filter((file) => file.isFile() && inkPattern.test(file.name))
              .sort((a, b) => a.name.localeCompare(b.name))
              .map(async (file) => ({
                name: file.name,
                content: await fs.readFile(path.join(routePath, file.name), "utf8"),
              })),
          ),
        };
      }),
  );

  return routes.sort((a, b) => a.name.localeCompare(b.name));
}

export async function saveTrailFile(
  projectPath: string,
  route: string,
  filename: string,
  content: string,
  originalContent: string,
): Promise<void> {
  if (
    typeof route !== "string" ||
    typeof filename !== "string" ||
    !routePattern.test(route) ||
    !inkPattern.test(filename) ||
    typeof content !== "string" ||
    typeof originalContent !== "string"
  ) {
    throw new Error("Invalid trail file");
  }

  await openProject(projectPath);
  const routesPath = path.join(projectPath, TRAILS_ROUTES_PATH);
  const routePath = path.join(routesPath, route);
  const filePath = path.join(routePath, filename);

  // Only edit existing regular files in real route directories.
  if (
    !(await fs.lstat(routesPath)).isDirectory() ||
    !(await fs.lstat(routePath)).isDirectory() ||
    !(await fs.lstat(filePath)).isFile()
  ) {
    throw new Error("Invalid trail file");
  }

  const currentContent = await fs.readFile(filePath, "utf8");
  if (currentContent !== originalContent) {
    throw new Error("The Ink file changed on disk. Reload the project before saving.");
  }

  await fs.writeFile(filePath, content, "utf8");
}
