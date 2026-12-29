"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  medicalRecordHasContent,
  medicalRecordHtml,
  serializeMedicalRecordHtml,
} from "./medical-record-rich-text";

type MedicalRecordRichTextEditorProps = {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  ariaLabel: string;
};

const FORMAT_COMMANDS = ["bold", "italic", "underline"] as const;

export function MedicalRecordRichTextEditor({
  value,
  onChange,
  placeholder,
  ariaLabel,
}: MedicalRecordRichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const selectionRef = useRef<Range | null>(null);
  const [activeFormats, setActiveFormats] = useState<string[]>([]);

  const refreshActiveFormats = useCallback(() => {
    const active = FORMAT_COMMANDS.filter(command => {
      try {
        return document.queryCommandState(command);
      } catch {
        return false;
      }
    });
    setActiveFormats(active);
  }, []);

  const saveSelection = useCallback(() => {
    const editor = editorRef.current;
    const selection = window.getSelection();
    if (!editor || !selection?.rangeCount) return;
    const range = selection.getRangeAt(0);
    if (editor.contains(range.commonAncestorContainer)) selectionRef.current = range.cloneRange();
    refreshActiveFormats();
  }, [refreshActiveFormats]);

  const restoreSelection = useCallback(() => {
    const selection = window.getSelection();
    if (!selection || !selectionRef.current) return;
    selection.removeAllRanges();
    selection.addRange(selectionRef.current);
  }, []);

  const emitChange = useCallback(() => {
    const editor = editorRef.current;
    if (!editor) return;
    onChange(serializeMedicalRecordHtml(editor.innerHTML));
    saveSelection();
  }, [onChange, saveSelection]);

  const runCommand = useCallback((command: string, commandValue?: string) => {
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();
    restoreSelection();
    document.execCommand(command, false, commandValue);
    emitChange();
  }, [emitChange, restoreSelection]);

  useEffect(() => {
    const editor = editorRef.current;
    if (!editor || document.activeElement === editor) return;
    const nextHtml = medicalRecordHtml(value);
    if (editor.innerHTML !== nextHtml) editor.innerHTML = nextHtml;
  }, [value]);

  return <div className="medical-rich-text">
    <div className="medical-rich-text-toolbar" role="toolbar" aria-label="Formatação do texto clínico">
      <button type="button" className={activeFormats.includes("bold") ? "active" : ""} aria-pressed={activeFormats.includes("bold")} title="Negrito (Ctrl+B)" onMouseDown={event => { event.preventDefault(); saveSelection(); }} onClick={() => runCommand("bold")}><b>N</b></button>
      <button type="button" className={activeFormats.includes("italic") ? "active" : ""} aria-pressed={activeFormats.includes("italic")} title="Itálico (Ctrl+I)" onMouseDown={event => { event.preventDefault(); saveSelection(); }} onClick={() => runCommand("italic")}><i>I</i></button>
      <button type="button" className={activeFormats.includes("underline") ? "active" : ""} aria-pressed={activeFormats.includes("underline")} title="Sublinhado (Ctrl+U)" onMouseDown={event => { event.preventDefault(); saveSelection(); }} onClick={() => runCommand("underline")}><u>S</u></button>
      <span className="medical-rich-text-divider" aria-hidden="true" />
      <button type="button" title="Lista com marcadores" onMouseDown={event => { event.preventDefault(); saveSelection(); }} onClick={() => runCommand("insertUnorderedList")}>• Lista</button>
      <button type="button" title="Lista numerada" onMouseDown={event => { event.preventDefault(); saveSelection(); }} onClick={() => runCommand("insertOrderedList")}>1. Lista</button>
      <label>Fonte
        <select value="" aria-label="Selecionar fonte" onFocus={saveSelection} onChange={event => { if (event.target.value) runCommand("fontName", event.target.value); }}>
          <option value="">Fonte</option>
          <option value="Arial">Arial</option>
          <option value="Georgia">Georgia</option>
          <option value="Courier New">Courier</option>
          <option value="Verdana">Verdana</option>
        </select>
      </label>
      <label>Tamanho
        <select value="" aria-label="Selecionar tamanho da fonte" onFocus={saveSelection} onChange={event => { if (event.target.value) runCommand("fontSize", event.target.value); }}>
          <option value="">Tamanho</option>
          <option value="2">Pequena</option>
          <option value="3">Normal</option>
          <option value="4">Grande</option>
          <option value="5">Muito grande</option>
        </select>
      </label>
      <button type="button" title="Justificar texto" onMouseDown={event => { event.preventDefault(); saveSelection(); }} onClick={() => runCommand("justifyFull")}>Justificar</button>
      <button type="button" className="medical-rich-text-clear" title="Remover formatação" onMouseDown={event => { event.preventDefault(); saveSelection(); }} onClick={() => runCommand("removeFormat")}>Limpar formato</button>
    </div>
    <div
      ref={editorRef}
      className="medical-rich-text-editor"
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      aria-label={ariaLabel}
      aria-multiline="true"
      data-placeholder={placeholder}
      onInput={emitChange}
      onKeyUp={saveSelection}
      onMouseUp={saveSelection}
      onBlur={emitChange}
      onPaste={event => {
        event.preventDefault();
        document.execCommand("insertText", false, event.clipboardData.getData("text/plain"));
        emitChange();
      }}
    />
  </div>;
}

export function MedicalRecordContent({ value, emptyText }: { value: string; emptyText?: string }) {
  if (!medicalRecordHasContent(value)) {
    return <div className="medical-rich-text-content medical-rich-text-empty">{emptyText || "Nenhuma anotação registrada."}</div>;
  }
  return <div className="medical-rich-text-content" dangerouslySetInnerHTML={{ __html: medicalRecordHtml(value) }} />;
}
