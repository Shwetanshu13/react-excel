import { useCallback } from 'react';
import Cell from './Cell';
import styles from './Grid.module.css';

export default function Grid({ grid, updateCell, COLS, ROWS }) {
  const handleCommit = useCallback((id, value) => {
    updateCell(id, value);
  }, [updateCell]);

  return (
    <div className={styles.wrapper}>
      <table className={styles.table} cellSpacing={0} cellPadding={0}>
        <thead>
          <tr>
            {/* Row-number header corner */}
            <th className={styles.cornerHeader} />
            {COLS.map(col => (
              <th key={col} className={styles.colHeader}>{col}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ROWS.map(row => (
            <tr key={row}>
              <td className={styles.rowHeader}>{row}</td>
              {COLS.map(col => {
                const id = `${col}${row}`;
                const cell = grid[id];
                return (
                  <Cell
                    key={id}
                    id={id}
                    rawInput={cell?.rawInput ?? ''}
                    evaluatedValue={cell?.evaluatedValue}
                    onCommit={handleCommit}
                  />
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
