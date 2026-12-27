import assert from "node:assert/strict";
import { test } from "node:test";
import { StringStream, ensureSyntaxTree } from "@codemirror/language";
import { EditorState } from "@codemirror/state";
import { highlightTree, tagHighlighter } from "@lezer/highlight";
import { inkLanguage, inkStreamParser, inkTags } from "../src/renderer/components/InkEditor/inkLanguage.ts";

function tokens(source) {
  const state = inkStreamParser.startState(4);
  const output = [];

  for (const line of source.split("\n")) {
    if (!line) continue;
    const stream = new StringStream(line, 4, 4);

    while (!stream.eol()) {
      stream.start = stream.pos;
      const style = inkStreamParser.token(stream, state);
      assert.ok(stream.pos > stream.start, "Tokenization must advance");
      if (style) output.push([style, stream.current().trim()]);
    }
  }

  return output;
}

test("highlights Ink structure, Rosewood tags and diverts", () => {
  const result = tokens(`=== introduction ===
= morning
=== function test(a) ===
#character:jailer #mood:jailer:neutral
* [Hello!] #character:player
    ** [I'm ready.]
+ [Again]
- Continue.
-> next.scene
<- thread
->-> 
-> END
-> DONE
Hello<> world.`);

  for (const token of [
    ["heading", "=== introduction ==="],
    ["heading", "= morning"],
    ["heading", "=== function test(a) ==="],
    ["metadata", "#character:jailer"],
    ["metadata", "#mood:jailer:neutral"],
    ["metadata", "#character:player"],
    ["choice", "*"],
    ["choice", "**"],
    ["choice", "+"],
    ["gather", "-"],
    ["bracket", "["],
    ["bracket", "]"],
    ["divert", "->"],
    ["divert", "<-"],
    ["divert", "->->"],
    ["target", "next.scene"],
    ["target", "thread"],
    ["divert", "END"],
    ["divert", "DONE"],
    ["glue", "<>"],
  ]) assert.ok(result.some((entry) => entry[0] === token[0] && entry[1] === token[1]), JSON.stringify(token));
});

test("highlights logic but leaves narrative prose uncolored", () => {
  const result = tokens(`VAR points = 10
CONST name = "Josef"
LIST attitudes = calm, angry
EXTERNAL log(message)
INCLUDE shared.ink
~ points += 1
{points >= 5 || points == 0: Hello friend.|Try again.}
{Hello friend.|Good morning.}
{points}
I have 42 points and a CONST reminder; END is just dialogue.
\\#escaped`);

  for (const token of [
    ["declaration", "VAR"],
    ["declaration", "CONST"],
    ["declaration", "LIST"],
    ["declaration", "EXTERNAL"],
    ["declaration", "INCLUDE"],
    ["variable", "points"],
    ["number", "10"],
    ["string", '"Josef"'],
    ["logic", "~"],
    ["logic", "+="],
    ["logic", ">="],
    ["logic", "||"],
    ["logic", "=="],
    ["bracket", "{"],
    ["bracket", "}"],
  ]) assert.ok(result.some((entry) => entry[0] === token[0] && entry[1] === token[1]), JSON.stringify(token));

  assert.deepEqual(tokens('I have 42 points and a CONST reminder; END is just dialogue.'), []);
  assert.deepEqual(tokens('\\#escaped'), []);
  assert.ok(!result.some(([, value]) => value === "Hello" || value === "friend"));
});

test("comments remain comments across lines and do not swallow subsequent commands", () => {
  const result = tokens(`/* VAR unreachable
-> END
*/ ~ ignored
// #character:player
TODO: add dialogue
-> DONE`);
  assert.equal(result.filter(([style]) => style === "comment").length, 5);
  assert.ok(result.some(([style, value]) => style === "divert" && value === "DONE"));
  assert.ok(!result.some(([style, value]) => style === "divert" && value === "END"));
});

test("the actual CodeMirror language maps tokens to highlight classes", () => {
  const source = "#character:player\n* [A choice.]\n-> END";
  const state = EditorState.create({ doc: source, extensions: [inkLanguage] });
  const tree = ensureSyntaxTree(state, source.length, 1000);
  assert.ok(tree);
  const highlighted = [];
  const highlighter = tagHighlighter(
    Object.entries(inkTags).map(([name, tag]) => ({ tag, class: name })),
  );
  highlightTree(tree, highlighter, (from, to, classes) => {
    highlighted.push([classes, source.slice(from, to)]);
  });
  assert.ok(highlighted.some(([classes, text]) => classes.includes("metadata") && text === "#character:player"));
  assert.ok(highlighted.some(([classes, text]) => classes.includes("choice") && text === "*"));
  assert.ok(highlighted.some(([classes, text]) => classes.includes("divert") && text === "END"));
});
