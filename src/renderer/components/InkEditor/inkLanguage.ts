import { HighlightStyle, StreamLanguage, type StreamParser } from "@codemirror/language";
import { Tag, tags } from "@lezer/highlight";

// Ink mixes prose and code. Use contextual tokens instead of treating every word
// as programming syntax (for example, END and numbers are also valid dialogue).
export const inkTags = {
  heading: Tag.define(tags.heading),
  choice: Tag.define(tags.list),
  gather: Tag.define(tags.operator),
  divert: Tag.define(tags.controlKeyword),
  target: Tag.define(tags.labelName),
  metadata: Tag.define(tags.meta),
  declaration: Tag.define(tags.keyword),
  logic: Tag.define(tags.operator),
  variable: Tag.define(tags.variableName),
  number: Tag.define(tags.number),
  string: Tag.define(tags.string),
  comment: Tag.define(tags.comment),
  bracket: Tag.define(tags.bracket),
  glue: Tag.define(tags.operator),
};

interface InkState {
  blockComment: boolean;
  lineStart: boolean;
  lineCode: boolean;
  choice: boolean;
  expectTarget: boolean;
  braceDepth: number;
  expressions: boolean[];
}

const declaration = /^(?:VAR|CONST|LIST|EXTERNAL|INCLUDE)\b/;
const keyword = /^(?:temp|return|else|true|false|and|or|not|has|hasnt|stopping|cycle|shuffle|once|TURNS_SINCE|TURNS|CHOICE_COUNT|READ_COUNT|RANDOM|SEED_RANDOM|LIST_[A-Z_]+)\b/;
const identifier = /^[\p{L}_][\p{L}\p{N}_.]*/u;

export const inkStreamParser: StreamParser<InkState> = {
  name: "ink",
  tokenTable: inkTags,
  startState: () => ({
    blockComment: false,
    lineStart: true,
    lineCode: false,
    choice: false,
    expectTarget: false,
    braceDepth: 0,
    expressions: [],
  }),
  copyState: (state) => ({ ...state, expressions: [...state.expressions] }),
  languageData: { commentTokens: { line: "//", block: { open: "/*", close: "*/" } } },

  token(stream, state) {
    if (stream.sol()) {
      state.lineStart = true;
      state.lineCode = false;
      state.choice = false;
      state.expectTarget = false;
      state.expressions = [];
    }

    if (state.blockComment) {
      if (stream.skipTo("*/")) {
        stream.match("*/");
        state.blockComment = false;
      } else {
        stream.skipToEnd();
      }
      state.lineStart = false;
      return "comment";
    }

    if (stream.eatSpace()) return null;

    // Escaped Ink control characters are ordinary story text.
    if (stream.match(/^\\./)) {
      state.lineStart = false;
      return null;
    }

    if (stream.match("//")) {
      stream.skipToEnd();
      return "comment";
    }

    if (stream.match("/*")) {
      state.blockComment = true;
      if (stream.skipTo("*/")) {
        stream.match("*/");
        state.blockComment = false;
      } else {
        stream.skipToEnd();
      }
      state.lineStart = false;
      return "comment";
    }

    if (state.lineStart) {
      state.lineStart = false;

      // Knots, stitches and function declarations.
      if (stream.match(/^=+\s*(?:function\s+)?[\p{L}_][\p{L}\p{N}_.]*(?:\s*\([^)]*\))?\s*=*/u)) {
        return "heading";
      }

      if (stream.match(/^[*+]+/)) {
        state.choice = true;
        return "choice";
      }

      if (stream.match(/^[-]+(?![>-])/)) {
        // Multiline conditional branches use "- expression:".
        if (state.braceDepth > 0 && stream.match(/^[^#{}\n]*:/, false)) {
          state.expressions.push(true);
        }
        return "gather";
      }

      if (stream.match(declaration)) {
        state.lineCode = true;
        return "declaration";
      }
      if (stream.match("~")) {
        state.lineCode = true;
        return "logic";
      }
      if (stream.match(/^TODO:/)) {
        stream.skipToEnd();
        return "comment";
      }
    }

    // Tags can appear on their own line or after dialogue, including Rosewood's
    // #character, #mood and #type metadata.
    if (stream.match(/^#[^#]*/)) return "metadata";

    if (stream.match(/^(?:->->|->|<-)/)) {
      state.expectTarget = true;
      return "divert";
    }
    if (state.expectTarget) {
      state.expectTarget = false;
      if (stream.match(/^(?:END|DONE)\b/)) return "divert";
      if (stream.match(identifier)) return "target";
    }

    if (stream.match("<>")) return "glue";

    if (stream.eat("{")) {
      state.braceDepth++;
      // Inline alternatives are story text; only conditional or variable
      // expressions should color words as identifiers.
      const alternative = stream.match(/^[~&!$]/, false) ||
        stream.match(/^[^{}:\n]*?(?<!\|)\|(?!\|)/, false);
      state.expressions.push(!alternative);
      return "bracket";
    }
    if (stream.eat("}")) {
      state.braceDepth = Math.max(0, state.braceDepth - 1);
      state.expressions.pop();
      return "bracket";
    }
    if (state.braceDepth > 0 && stream.eat(":")) {
      // Text after the condition separator is narrative, not an expression.
      if (state.expressions.length) state.expressions[state.expressions.length - 1] = false;
      return "logic";
    }
    if (state.braceDepth > 0 && stream.match("||")) return "logic";
    if (state.braceDepth > 0 && stream.eat("|")) {
      if (state.expressions.length) state.expressions[state.expressions.length - 1] = false;
      return "logic";
    }

    if (state.choice && stream.eat(/[\[\]]/)) return "bracket";

    const inExpression = state.lineCode || state.expressions[state.expressions.length - 1];
    if (inExpression) {
      if (stream.match(/^"(?:\\.|[^"\\])*"?/)) return "string";
      if (stream.match(/^\d+(?:\.\d+)?/)) return "number";
      if (stream.match(keyword)) return "declaration";
      if (stream.match(/^(?:==|!=|>=|<=|\+=|-=|\*=|\/=|%=|\+\+|--|&&|\|\||[=+\-*/%<>!?:])/)) return "logic";
      if (stream.eat(/[()[\],]/)) return "bracket";
      if (stream.match(identifier)) return "variable";
    }

    stream.next();
    return null;
  },
};

export const inkLanguage = StreamLanguage.define(inkStreamParser);

// Rosewood's warm, light palette with distinct colors for Ink's control syntax.
export const inkHighlightStyle = HighlightStyle.define([
  { tag: inkTags.heading, color: "#a31540", fontWeight: "700" },
  { tag: inkTags.choice, color: "#1d6895", fontWeight: "700" },
  { tag: inkTags.gather, color: "#8a4c13", fontWeight: "700" },
  { tag: inkTags.divert, color: "#a31540", fontWeight: "700" },
  { tag: inkTags.target, color: "#8c2857" },
  { tag: inkTags.metadata, color: "#6650a3" },
  { tag: inkTags.declaration, color: "#38529a", fontWeight: "600" },
  { tag: inkTags.logic, color: "#8a4c13", fontWeight: "600" },
  { tag: inkTags.variable, color: "#1e646e" },
  { tag: inkTags.number, color: "#9b481c" },
  { tag: inkTags.string, color: "#28703f" },
  { tag: inkTags.comment, color: "#68746c", fontStyle: "italic" },
  { tag: inkTags.bracket, color: "#1d6895", fontWeight: "600" },
  { tag: inkTags.glue, color: "#a31540", fontWeight: "700" },
]);
