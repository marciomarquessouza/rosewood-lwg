import { registerHooks, stripTypeScriptTypes } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { pathToFileURL, fileURLToPath } from "node:url";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { mkdtemp, mkdir, writeFile, readFile, rm, symlink } from "node:fs/promises";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
registerHooks({resolve(specifier, context, next) {
  if (specifier.startsWith(".") && context.parentURL?.startsWith("file:")) {
    const url = new URL(specifier, context.parentURL);
    for (const suffix of [".ts", "/index.ts"]) {
      const file = fileURLToPath(url) + suffix;
      if (existsSync(file)) return next(pathToFileURL(file).href, context);
    }
  }
  return next(specifier, context);
}, load(url, context, next) {
  // Sue Tissue exports TypeScript sources; Node normally skips stripping types in node_modules.
  if (url.includes("/node_modules/sue-tissue-lwg/") && url.endsWith(".ts")) {
    return {
      format: "module",
      source: stripTypeScriptTypes(readFileSync(fileURLToPath(url), "utf8")),
      shortCircuit: true,
    };
  }
  return next(url, context);
}});
// Run with Node.js 24+: node tests/trail-routes.integration.mjs
const base = fileURLToPath(new URL("../", import.meta.url));
const {getTrailRoutes, saveTrailFile, createTrailRoute, createTrailPath} = await import(pathToFileURL(join(base,"src/main/services/trails/index.ts")));
const {pushProjectContent} = await import(pathToFileURL(join(base,"src/main/services/project/pushProjectContent.ts")));
const {generateImporters} = await import(pathToFileURL(join(base,"src/main/services/project/generateImporters.ts")));
const project = await mkdtemp(join(tmpdir(),"rosewood-trails-"));
try {
  const server = join(project,"src/server");
  const content = join(server,"lessons/content");
  const routes = join(server,"trails/routes");
  await mkdir(content,{recursive:true});
  assert.deepEqual(await getTrailRoutes(project), []);
  await mkdir(join(project, "scripts/lesson"), { recursive: true });
  await writeFile(join(project, "scripts/lesson/generate-content-importers.mjs"), "");
  await generateImporters(project); // Older projects with no trails still publish.
  await assert.rejects(createTrailRoute(project, "invalid"), /Route names must start/);
  await assert.rejects(createTrailRoute(project, "route_../invalid"), /Route names must start/);
  const generated = await createTrailRoute(project);
  assert.match(generated, /^route_[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.deepEqual(await getTrailRoutes(project), [{ name: generated, files: [] }]);
  assert.equal(await readFile(join(routes, generated, ".gitkeep"), "utf8"), "");
  await assert.rejects(createTrailRoute(project, generated), /Route already exists/);
  await assert.rejects(createTrailPath(project, generated, "invalid_path"));
  await assert.rejects(createTrailPath(project, generated, "../daily_reflection"));
  await createTrailPath(project, generated, "pre_lesson");
  const createdPath = join(routes, generated, "pre_lesson.ink");
  assert.equal(await readFile(createdPath, "utf8"), "-> END\n");
  await saveTrailFile(project, generated, "pre_lesson.ink", "Test\n-> END\n", "-> END\n");
  await assert.rejects(createTrailPath(project, generated, "pre_lesson"), /Path already exists/);
  assert.equal(await readFile(createdPath, "utf8"), "Test\n-> END\n");
  await rm(join(routes, generated), { recursive: true });
  await mkdir(join(routes,"route_default"),{recursive:true});
  await mkdir(join(routes,"route_001"),{recursive:true});
  await mkdir(join(routes,"ignore"),{recursive:true});
  const file = join(routes,"route_default/daily_reflection.ink");
  const original = "Olá\n* Choice\n-> END\n";
  await writeFile(file,original);
  await writeFile(join(routes,"route_default/ignore.json"),"{}");
  await writeFile(join(routes,"route_001/final_dialogue.ink"),"-> END");
  await symlink(file,join(routes,"route_001/link.ink"));
  let result = await getTrailRoutes(project);
  assert.deepEqual(result.map(r=>r.name),["route_001","route_default"]);
  assert.deepEqual(result[1].files,[{name:"daily_reflection.ink",content:original}]);
  assert.equal(result[0].files.length,1);
  await assert.rejects(saveTrailFile(project,"../route_default","daily_reflection.ink","x",original));
  await assert.rejects(saveTrailFile(project,"route_default","../daily_reflection.ink","x",original));
  await assert.rejects(saveTrailFile(project,"route_001","link.ink","x",original));
  await assert.rejects(saveTrailFile(project,"route_default","missing.ink","x",original));
  await assert.rejects(saveTrailFile(project,"route_default","daily_reflection.ink","x","stale"));
  const git=(cwd,...args)=>execFileSync("git",args,{cwd,encoding:"utf8",stdio:["ignore","pipe","pipe"]}).trim();
  const remote=join(project,"remote.git");
  git(project,"init","--bare",remote);
  git(server,"init","-b","main");
  git(server,"config","user.email","test@example.com");git(server,"config","user.name","Test");
  await writeFile(join(content,"meta.json"),"{}");
  await writeFile(join(server,"unrelated.txt"),"original");
  git(server,"add",".");git(server,"commit","-m","fixture");git(server,"remote","add","origin",remote);git(server,"push","-u","origin","main");
  assert.equal(await pushProjectContent(project),"empty-tree");
  const update="Olá novamente\n* Choice\n-> END\n";
  await saveTrailFile(project,"route_default","daily_reflection.ink",update,original);
  assert.equal(await readFile(file,"utf8"),update);
  await writeFile(join(server,"unrelated.txt"),"changed");
  await writeFile(join(content,"meta.json"),"{\"updated\":true}");
  assert.equal(await pushProjectContent(project),"pushed");
  const committed=git(server,"show","--format=","--name-only","HEAD");
  assert.deepEqual(committed.split("\n").sort(),["lessons/content/meta.json","trails/routes/route_default/daily_reflection.ink"]);
  assert.equal(git(server,"status","--porcelain"),"M unrelated.txt");
  assert.equal(git(server,"rev-parse","HEAD"),git(remote,"rev-parse","refs/heads/main"));
  assert.equal(await pushProjectContent(project),"empty-tree");
  await saveTrailFile(project,"route_default","daily_reflection.ink",original,update);
  assert.equal(await pushProjectContent(project),"pushed");
  assert.equal(git(server,"show","--format=","--name-only","HEAD"),"trails/routes/route_default/daily_reflection.ink");
  const newRoute = await createTrailRoute(project, "route_custom");
  assert.equal(newRoute, "route_custom");
  await createTrailPath(project, newRoute, "dream_game");
  await createTrailRoute(project, "route_empty");
  // Exercise the real generator orchestration with fixture scripts.
  await mkdir(join(project, "scripts/lesson"), { recursive: true });
  await mkdir(join(project, "scripts/trails"), { recursive: true });
  await writeFile(join(project, "scripts/lesson/generate-content-importers.mjs"), "");
  await writeFile(join(project, "scripts/trails/generate-trail-names.mjs"), `
    import fs from "node:fs/promises";
    const names = (await fs.readdir("src/server/trails/routes", { withFileTypes: true }))
      .filter((entry) => entry.isDirectory() && entry.name.startsWith("route_"))
      .map((entry) => entry.name).sort();
    await fs.writeFile("src/server/trails/generated/trailRouteNames.ts",
      "export const trailRouteNames = " + JSON.stringify(names) + " as const;\\n");
  `);
  await generateImporters(project);
  const names = await readFile(join(server, "trails/generated/trailRouteNames.ts"), "utf8");
  assert.match(names, /route_custom/);
  assert.match(names, /route_empty/);
  assert.equal(await pushProjectContent(project), "pushed");
  assert.deepEqual(git(server,"show","--format=","--name-only","HEAD").split("\n").sort(), [
    "trails/generated/trailRouteNames.ts",
    "trails/routes/route_custom/.gitkeep",
    "trails/routes/route_custom/dream_game.ink",
    "trails/routes/route_empty/.gitkeep",
  ]);
  assert.equal(git(server,"status","--porcelain"),"M unrelated.txt");
  console.log("PASS: route and path creation, UUID/custom names, invalid/duplicate names, UTF-8 editing, route names generation, scoped publishing, existing regression checks.");
} finally {
  await rm(project,{recursive:true,force:true});
}

