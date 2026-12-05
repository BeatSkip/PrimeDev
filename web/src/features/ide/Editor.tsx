import { useEffect, useRef } from 'react';
import { EditorState, Compartment } from '@codemirror/state';
import {
  EditorView,
  keymap,
  lineNumbers,
  highlightActiveLineGutter,
  highlightSpecialChars,
  drawSelection,
  dropCursor,
  rectangularSelection,
  crosshairCursor,
  highlightActiveLine,
} from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import {
  bracketMatching,
  foldGutter,
  foldKeymap,
  indentOnInput,
  syntaxHighlighting,
  HighlightStyle,
  StreamLanguage,
  indentUnit,
} from '@codemirror/language';
import { python } from '@codemirror/lang-python';
import {
  autocompletion,
  closeBrackets,
  closeBracketsKeymap,
  completionKeymap,
} from '@codemirror/autocomplete';
import { highlightSelectionMatches, searchKeymap } from '@codemirror/search';
import { tags } from '@lezer/highlight';
import type { EditorLanguage } from '@/lib/workspace';

const pplKeywords = new Set([
  'EXPORT', 'BEGIN', 'END', 'LOCAL', 'IF', 'THEN', 'ELSE', 'END', 'FOR', 'FROM', 'TO', 'STEP',
  'WHILE', 'DO', 'REPEAT', 'UNTIL', 'RETURN', 'BREAK', 'CONTINUE', 'CASE', 'IFERR', 'THEN',
  'KILL', 'PRINT', 'INPUT', 'MSGBOX', 'CHOOSE', 'EDITMAT', 'RECT_P', 'PIXON_P', 'LINE_P',
  'TEXTOUT_P', 'BLIT_P', 'DIMGROB_P', 'FREEZE', 'WAIT', 'MAKELIST', 'ΣLIST', 'IP', 'SQRT',
  'SIN', 'COS', 'TAN', 'AND', 'OR', 'NOT', 'XOR', 'MOD', 'SUB', 'GROB', 'MAKEMAT', 'RANDOM',
]);

const pplLanguage = StreamLanguage.define({
  name: 'ppl',
  token(stream) {
    if (stream.eatSpace()) return null;
    if (stream.match('//') || stream.match('@')) {
      stream.skipToEnd();
      return 'comment';
    }
    if (stream.match(/^"(?:[^"\\]|\\.)*"?/)) return 'string';
    if (stream.match(/^'[^']*'?/)) return 'string';
    if (stream.match(/^#(?:[0-9a-fA-F]{2})*h/)) return 'number';
    if (stream.match(/^\d+(?:\.\d+)?(?:e[+-]?\d+)?/i)) return 'number';
    if (stream.match(/^[A-Za-z_]\w*/)) {
      const word = stream.current();
      if (pplKeywords.has(word.toUpperCase())) return 'keyword';
      if (/^[A-Z]/.test(word)) return 'typeName';
      return 'variableName';
    }
    if (stream.match(/^(:=|==|!=|<=|>=|<>|→|[+\-*/^<>=])/)) return 'operator';
    if (stream.match(/^[()[\]{},;]/)) return 'bracket';
    stream.next();
    return null;
  },
});

const highlight = HighlightStyle.define([
  { tag: [tags.keyword, tags.controlKeyword, tags.moduleKeyword], color: 'var(--syntax-keyword)' },
  { tag: [tags.string, tags.special(tags.string)], color: 'var(--syntax-string)' },
  { tag: [tags.number, tags.bool, tags.null], color: 'var(--syntax-number)' },
  { tag: [tags.comment, tags.lineComment], color: 'var(--syntax-comment)', fontStyle: 'italic' },
  { tag: [tags.function(tags.variableName), tags.function(tags.propertyName)], color: 'var(--syntax-function)' },
  { tag: [tags.typeName, tags.className, tags.namespace], color: 'var(--syntax-type)' },
  { tag: [tags.propertyName, tags.attributeName], color: 'var(--syntax-property)' },
  { tag: [tags.operator, tags.operatorKeyword], color: 'var(--syntax-operator)' },
  { tag: [tags.bracket, tags.paren, tags.squareBracket, tags.brace], color: 'var(--syntax-bracket)' },
  { tag: [tags.self, tags.special(tags.variableName)], color: 'var(--syntax-self)', fontStyle: 'italic' },
]);

const baseTheme = EditorView.theme({
  '&': {
    backgroundColor: 'transparent',
    color: 'var(--text)',
    height: '100%',
  },
  '.cm-scroller': {
    fontFamily: 'var(--font-mono)',
    fontSize: 'var(--editor-font-size, 13px)',
    lineHeight: '1.65',
  },
  '.cm-content': {
    padding: '14px 0 60px',
    caretColor: 'var(--brand)',
  },
  '.cm-line': {
    padding: '0 18px',
  },
  '.cm-cursor, .cm-dropCursor': {
    borderLeftColor: 'var(--brand)',
    borderLeftWidth: '2px',
  },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection': {
    backgroundColor: 'rgb(var(--brand-rgb) / 0.22)',
  },
  '.cm-gutters': {
    backgroundColor: 'var(--bg-2)',
    color: 'var(--text-4)',
    border: 'none',
    borderRight: '1px solid var(--border-faint)',
    paddingLeft: '4px',
  },
  '.cm-lineNumbers .cm-gutterElement': {
    padding: '0 10px 0 6px',
    minWidth: '32px',
    fontSize: '10.5px',
  },
  '.cm-activeLineGutter': {
    backgroundColor: 'rgb(var(--brand-rgb) / 0.08)',
    color: 'var(--brand)',
  },
  '.cm-activeLine': {
    backgroundColor: 'rgb(255 255 255 / 0.022)',
  },
  '.cm-foldGutter .cm-gutterElement': {
    color: 'var(--text-4)',
  },
  '.cm-matchingBracket': {
    backgroundColor: 'rgb(var(--brand-rgb) / 0.16)',
    outline: '1px solid rgb(var(--brand-rgb) / 0.4)',
    color: 'inherit',
  },
  '.cm-selectionMatch': {
    backgroundColor: 'rgb(var(--brand-rgb) / 0.12)',
  },
  '.cm-searchMatch': {
    backgroundColor: 'rgb(var(--warm-rgb) / 0.25)',
    outline: '1px solid rgb(var(--warm-rgb) / 0.5)',
  },
  '.cm-panels': {
    backgroundColor: 'var(--surface-2)',
    color: 'var(--text)',
    borderTop: '1px solid var(--border)',
  },
  '.cm-panels input, .cm-panels button': {
    fontFamily: 'var(--font-sans)',
    fontSize: '12px',
  },
  '.cm-panels input': {
    backgroundColor: 'var(--surface)',
    border: '1px solid var(--border-strong)',
    borderRadius: '6px',
    padding: '3px 7px',
    color: 'var(--text)',
  },
  '.cm-tooltip': {
    backgroundColor: 'var(--surface-2)',
    border: '1px solid var(--border-strong)',
    borderRadius: '8px',
    color: 'var(--text)',
    boxShadow: 'var(--shadow-md)',
  },
  '.cm-tooltip-autocomplete ul li[aria-selected]': {
    backgroundColor: 'var(--brand-weak)',
    color: 'var(--text)',
  },
  '.cm-completionLabel': {
    fontFamily: 'var(--font-mono)',
    fontSize: '11px',
  },
  '.cm-completionDetail': {
    fontStyle: 'normal',
    color: 'var(--text-3)',
    fontSize: '10px',
  },
  '.cm-placeholder': { color: 'var(--text-3)' },
  '.cm-scroller::-webkit-scrollbar': { width: '10px', height: '10px' },
});

const wrapCompartment = new Compartment();

export interface EditorProps {
  value: string;
  language: EditorLanguage;
  wrap: boolean;
  onChange: (value: string) => void;
  onCursor?: (line: number, column: number, selected: number) => void;
  onSave?: () => void;
}

export function CodeEditor({ value, language, wrap, onChange, onCursor, onSave }: EditorProps) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const changeRef = useRef(onChange);
  const cursorRef = useRef(onCursor);
  const saveRef = useRef(onSave);

  changeRef.current = onChange;
  cursorRef.current = onCursor;
  saveRef.current = onSave;

  useEffect(() => {
    if (!host.current) return;
    const languageExtension =
      language === 'python' ? python() : language === 'ppl' ? pplLanguage : [];

    const state = EditorState.create({
      doc: value,
      extensions: [
        lineNumbers(),
        highlightActiveLineGutter(),
        highlightSpecialChars(),
        history(),
        foldGutter(),
        drawSelection(),
        dropCursor(),
        EditorState.allowMultipleSelections.of(true),
        indentOnInput(),
        indentUnit.of('    '),
        bracketMatching(),
        closeBrackets(),
        autocompletion(),
        rectangularSelection(),
        crosshairCursor(),
        highlightActiveLine(),
        highlightSelectionMatches(),
        syntaxHighlighting(highlight),
        baseTheme,
        languageExtension,
        wrapCompartment.of(wrap ? EditorView.lineWrapping : []),
        keymap.of([
          {
            key: 'Mod-s',
            preventDefault: true,
            run: () => {
              saveRef.current?.();
              return true;
            },
          },
          indentWithTab,
          ...closeBracketsKeymap,
          ...defaultKeymap,
          ...searchKeymap,
          ...historyKeymap,
          ...foldKeymap,
          ...completionKeymap,
        ]),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            changeRef.current(update.state.doc.toString());
          }
          if (update.selectionSet || update.docChanged) {
            const head = update.state.selection.main.head;
            const line = update.state.doc.lineAt(head);
            const selected = update.state.selection.ranges.reduce(
              (sum, range) => sum + (range.to - range.from),
              0,
            );
            cursorRef.current?.(line.number, head - line.from + 1, selected);
          }
        }),
      ],
    });

    const instance = new EditorView({ state, parent: host.current });
    view.current = instance;
    instance.focus();

    return () => {
      instance.destroy();
      view.current = null;
    };
    // The parent keys this component per file; the initial value is the source of truth.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!view.current) return;
    view.current.dispatch({
      effects: wrapCompartment.reconfigure(wrap ? EditorView.lineWrapping : []),
    });
  }, [wrap]);

  return <div className="ide-editor-host" ref={host} />;
}
