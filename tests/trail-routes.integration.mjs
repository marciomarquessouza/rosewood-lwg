import { registerHooks } from "node:module";
import { existsSync } from "node:fs";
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
}});
// Run with Node.js 24+: node tests/trail-routes.integration.mjs
const base = fileURLToPath(new URL("../", import.meta.url));
const {getTrailRoutes, saveTrailFile} = await import(pathToFileURL(join(base,"src/main/services/trails/index.ts")));
const {pushProjectContent} = await import(pathToFileURL(join(base,"src/main/services/project/pushProjectContent.ts")));
const project = await mkdtemp(join(tmpdir(),"rosewood-trails-"));
try {
  const server = join(project,"src/server");
  const content = join(server,"lessons/content");
  const routes = join(server,"trails/routes");
  await mkdir(content,{recursive:true});
  assert.deepEqual(await getTrailRoutes(project), []);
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
  console.log("PASS: missing routes, discovery, UTF-8 read/write, invalid paths, symlink, conflicting edit, publish both scopes, exclude unrelated changes, no-op publish.");
} finally {
  await rm(project,{recursive:true,force:true});
}
