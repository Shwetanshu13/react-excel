import { useState, useRef, useEffect } from 'react';
import styles from './Cell.module.css';

export default function Cell({ id, rawInput, evaluatedValue, onCommit }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editing]);

  function startEdit() {
    setDraft(rawInput);
    setEditing(true);
  }

  function commit() {
    setEditing(false);
    onCommit(id, draft);
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter') commit();
    if (e.key === 'Escape') setEditing(false);
    if (e.key === 'Tab') { e.preventDefault(); commit(); }
  }

  const display = evaluatedValue !== '' && evaluatedValue !== undefined
    ? String(evaluatedValue)
    : rawInput;

  const isError   = display === '#ERROR';
  const isCirc    = display === '#CIRCULAR';
  const isFormula = !editing && rawInput.startsWith('=');
  const isEmpty   = display === '';

  const cellClass = [
    styles.cell,
    isError  ? styles.error   : '',
    isCirc   ? styles.circ    : '',
    isFormula ? styles.formula : '',
    isEmpty  ? styles.empty   : '',
  ].filter(Boolean).join(' ');

  if (editing) {
    return (
      <td className={`${styles.cell} ${styles.editing}`}>
        <input
          ref={inputRef}
          className={styles.input}
          value={draft}
          onChange={e => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={handleKeyDown}
          spellCheck={false}
        />
      </td>
    );
  }

  return (
    <td className={cellClass} onClick={startEdit} title={rawInput || ''}>
      <span className={styles.value}>{isEmpty ? '' : display}</span>
    </td>
  );
}
