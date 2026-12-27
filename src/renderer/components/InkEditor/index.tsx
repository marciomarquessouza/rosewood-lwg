import { useCallback, useLayoutEffect, useMemo, useRef } from "react";
import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
import { bracketMatching, indentUnit, syntaxHighlighting } from "@codemirror/language";
import { highlightSelectionMatches, searchKeymap } from "@codemirror/search";
import { Compartment, EditorState } from "@codemirror/state";
import {
  drawSelection,
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
} from "@codemirror/view";
import { inkHighlightStyle, inkLanguage } from "./inkLanguage";

const inkTheme = EditorView.theme({
  "&": { height: "100%", color: "#22303d", backgroundColor: "#fff" },
  "&.cm-focused": { outline: "none" },
  ".cm-scroller": {
    overflow: "auto",
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
    fontSize: "13px",
    lineHeight: "1.65",
  },
  ".cm-content": { padding: "10px 0", caretColor: "#cc1745" },
  ".cm-line": { padding: "0 10px" },
  ".cm-gutters": {
    backgroundColor: "#f9f4e8",
    color: "#68747e",
    borderRight: "1px solid #e6decb",
  },
  ".cm-lineNumbers .cm-gutterElement": { padding: "0 8px" },
  ".cm-activeLine, .cm-activeLineGutter": { backgroundColor: "#f4e8ca55" },
  ".cm-selectionBackground, &.cm-focused .cm-selectionBackground": {
    backgroundColor: "#cc174526",
  },
  ".cm-panels": { backgroundColor: "#f9f4e8", color: "#22303d" },
  ".cm-panels .cm-button, .cm-panels .cm-textfield": {
    background: "#fff",
    border: "1px solid #aeb3b7",
    color: "#22303d",
  },
  ".cm-searchMatch": { backgroundColor: "#f4e8ca" },
  ".cm-searchMatch.cm-searchMatch-selected": { backgroundColor: "#e5ad65" },
});

interface InkEditorProps {
  id: string;
  label: string;
  value: string;
  disabled?: boolean;
  onChange: (value: string) => void;
}

function readOnlyExtensions(disabled: boolean) {
  return [EditorState.readOnly.of(disabled), EditorView.editable.of(!disabled)];
}

// Preserve uniform Windows line endings too; CodeMirror's internal Text uses LF.
function lineSeparator(value: string) {
  return value.includes("\r\n") && !value.replace(/\r\n/g, "").includes("\n")
    ? "\r\n"
    : "\n";
}

export function InkEditor({ id, label, value, disabled = false, onChange }: InkEditorProps) {
  const parent = useRef<HTMLDivElement>(null);
  const editor = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  const initial = useRef({ value, disabled });
  const readOnly = useMemo(() => new Compartment(), []);

  useLayoutEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const createState = useCallback((doc: string, locked: boolean) =>
    EditorState.create({
      doc,
      extensions: [
        EditorState.lineSeparator.of(lineSeparator(doc)),
        EditorState.tabSize.of(4),
        indentUnit.of("    "),
        inkLanguage,
        syntaxHighlighting(inkHighlightStyle),
        lineNumbers(),
        highlightActiveLine(),
        highlightActiveLineGutter(),
        drawSelection(),
        history(),
        bracketMatching(),
        highlightSelectionMatches(),
        EditorView.lineWrapping,
        inkTheme,
        readOnly.of(readOnlyExtensions(locked)),
        keymap.of([...defaultKeymap, ...historyKeymap, ...searchKeymap, indentWithTab]),
        EditorView.contentAttributes.of({
          id,
          "aria-label": label,
          spellcheck: "false",
          autocorrect: "off",
          autocapitalize: "off",
        }),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) onChangeRef.current(update.state.sliceDoc());
        }),
      ],
    }), [id, label, readOnly]);

  useLayoutEffect(() => {
    if (!parent.current) return;
    const view = new EditorView({
      state: createState(initial.current.value, initial.current.disabled),
      parent: parent.current,
    });
    editor.current = view;

    return () => {
      editor.current = null;
      view.destroy();
    };
  }, [createState]);

  useLayoutEffect(() => {
    const view = editor.current;
    if (!view) return;

    if (view.state.sliceDoc() !== value) {
      // A discard or external reload must reset the document and its undo history.
      // It must not be reported as a user edit.
      view.setState(createState(value, disabled));
    } else if (view.state.readOnly !== disabled) {
      view.dispatch({ effects: readOnly.reconfigure(readOnlyExtensions(disabled)) });
    }
  }, [value, disabled, createState, readOnly]);

  return (
    <div
      ref={parent}
      className="min-h-0 min-w-0 flex-1 overflow-hidden rounded-md border-2 border-rosewood-ink bg-white focus-within:border-rosewood-accent"
    />
  );
}
