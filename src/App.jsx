import { useState } from 'react';
import Grid from './components/Grid';
import { useSpreadsheetEngine } from './engine/useSpreadsheetEngine';
import './App.css';

// ─── Formula Bar ──────────────────────────────────────────────────────────────
function FormulaBar({ activeCell, grid }) {
  if (!activeCell) {
    return (
      <div className="formula-bar">
        <span className="fx-label">fx</span>
        <span className="formula-hint">Click a cell to edit · Formulas start with =</span>
      </div>
    );
  }
  const cell = grid[activeCell];
  return (
    <div className="formula-bar">
      <span className="cell-id-badge">{activeCell}</span>
      <span className="fx-label">fx</span>
      <span className="formula-display">{cell?.rawInput || ''}</span>
    </div>
  );
}

// ─── Legend ───────────────────────────────────────────────────────────────────
const LEGEND = [
  { label: 'Literal value', example: '42  or  hello', color: '#e2e8f0' },
  { label: 'Formula',       example: '=A1+B2',        color: '#a5b4fc' },
  { label: 'Complex expr',  example: '=(A1+B2)*C3',   color: '#a5b4fc' },
  { label: 'Error',         example: '#ERROR',         color: '#f87171' },
  { label: 'Circular ref',  example: '#CIRCULAR',      color: '#fb923c' },
];

// ─── App ──────────────────────────────────────────────────────────────────────
export default function App() {
  const { grid, updateCell, COLS, ROWS } = useSpreadsheetEngine();
  const [activeCell, setActiveCell] = useState(null);

  // Wrap updateCell to track active cell
  function handleCommit(id, value) {
    setActiveCell(id);
    updateCell(id, value);
  }

  return (
    <div className="app">
      {/* Ambient background glow */}
      <div className="bg-glow glow-1" />
      <div className="bg-glow glow-2" />

      <header className="header">
        <div className="header-left">
          <div className="logo">
            <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
              <rect width="12" height="12" rx="2" fill="#6366f1" />
              <rect x="16" width="12" height="12" rx="2" fill="#818cf8" opacity="0.6" />
              <rect y="16" width="12" height="12" rx="2" fill="#818cf8" opacity="0.6" />
              <rect x="16" y="16" width="12" height="12" rx="2" fill="#6366f1" />
            </svg>
            <h1 className="app-title">InfoLion <span>Sheets</span></h1>
          </div>
          <span className="version-badge">10 × 10 Engine</span>
        </div>
        <div className="header-right">
          <div className="feature-chips">
            <span className="chip chip-dag">DAG</span>
            <span className="chip chip-topo">Topo Sort</span>
            <span className="chip chip-circ">Cycle Detection</span>
          </div>
        </div>
      </header>

      <FormulaBar activeCell={activeCell} grid={grid} />

      <main className="main">
        <Grid
          grid={grid}
          updateCell={(id, value) => { setActiveCell(id); updateCell(id, value); }}
          COLS={COLS}
          ROWS={ROWS}
        />

        <aside className="sidebar">
          <section className="card">
            <h2 className="card-title">Quick Reference</h2>
            <ul className="legend-list">
              {LEGEND.map(({ label, example, color }) => (
                <li key={label} className="legend-item">
                  <span className="legend-dot" style={{ background: color }} />
                  <div>
                    <div className="legend-label">{label}</div>
                    <code className="legend-example" style={{ color }}>{example}</code>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section className="card">
            <h2 className="card-title">Operators</h2>
            <div className="ops-grid">
              {['+','-','*','/','()'].map(op => (
                <div key={op} className="op-badge">{op}</div>
              ))}
            </div>
          </section>

          <section className="card">
            <h2 className="card-title">Try These</h2>
            <ul className="example-list">
              <li><code>A1</code> ← type <code className="hint">10</code></li>
              <li><code>A2</code> ← type <code className="hint">5</code></li>
              <li><code>A3</code> ← type <code className="hint">=A1*A2</code></li>
              <li><code>B1</code> ← type <code className="hint">=(A1+A2)/2</code></li>
              <li>Then edit <code>A1</code> — watch it propagate!</li>
            </ul>
          </section>

          <section className="card card-warning">
            <h2 className="card-title">Circular Ref Demo</h2>
            <ul className="example-list">
              <li><code>C1</code> ← <code className="hint">=C2</code></li>
              <li><code>C2</code> ← <code className="hint">=C1</code></li>
              <li>Both show <span style={{ color:'#fb923c' }}>#CIRCULAR</span></li>
            </ul>
          </section>
        </aside>
      </main>
    </div>
  );
}
