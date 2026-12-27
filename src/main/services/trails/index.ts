import fs from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { TRAILS_ROUTES_PATH } from "../../constants";
import { openProject } from "../project/openProject";
import type { TrailRoute } from "../../../shared/trails";
import { TrailPathNamesSchema } from "../../../schemas/trail";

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

export async function createTrailRoute(
  projectPath: string,
  name?: string,
): Promise<string> {
  const route = name ?? `route_${randomUUID()}`;

  if (typeof route !== "string" || !routePattern.test(route)) {
    throw new Error("Route names must start with route_ followed by letters, numbers, underscores or hyphens.");
  }

  await openProject(projectPath);
  const routesPath = path.join(projectPath, TRAILS_ROUTES_PATH);

  // Do not follow symlinked trail directories when creating new content.
  await fs.mkdir(path.dirname(routesPath), { recursive: true });
  if (!(await fs.lstat(path.dirname(routesPath))).isDirectory()) {
    throw new Error("Invalid trails directory");
  }

  await fs.mkdir(routesPath, { recursive: true });
  if (!(await fs.lstat(routesPath)).isDirectory()) {
    throw new Error("Invalid routes directory");
  }

  const routePath = path.join(routesPath, route);
  try {
    await fs.mkdir(routePath);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "EEXIST") {
      throw new Error(`Route already exists: ${route}`);
    }
    throw error;
  }

  // Git does not track empty folders. Keep the route publishable before its first path is added.
  try {
    await fs.writeFile(path.join(routePath, ".gitkeep"), "", { flag: "wx" });
  } catch (error) {
    await fs.rmdir(routePath).catch(() => undefined);
    throw error;
  }

  return route;
}

export async function createTrailPath(
  projectPath: string,
  route: string,
  name: string,
): Promise<void> {
  if (typeof route !== "string" || !routePattern.test(route)) {
    throw new Error("Invalid route name");
  }

  const pathName = TrailPathNamesSchema.parse(name);

  await openProject(projectPath);
  const routesPath = path.join(projectPath, TRAILS_ROUTES_PATH);
  const routePath = path.join(routesPath, route);
  if (
    !(await fs.lstat(path.dirname(routesPath))).isDirectory() ||
    !(await fs.lstat(routesPath)).isDirectory() ||
    !(await fs.lstat(routePath)).isDirectory()
  ) {
    throw new Error("Invalid trail route");
  }

  try {
    // A valid, empty Ink story that can be compiled until the author adds dialogue.
    await fs.writeFile(path.join(routePath, `${pathName}.ink`), "-> END\n", {
      encoding: "utf8",
      flag: "wx",
    });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "EEXIST") {
      throw new Error(`Path already exists: ${pathName}`);
    }
    throw error;
  }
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

