import { useState, useCallback, useRef } from 'react';

// ─── Constants ────────────────────────────────────────────────────────────────
const COLS = ['A','B','C','D','E','F','G','H','I','J'];
const ROWS = [1,2,3,4,5,6,7,8,9,10];
const CELL_REF_REGEX = /\b([A-J](?:10|[1-9]))\b/g;

// ─── Initial state builder ────────────────────────────────────────────────────
function buildInitialGrid() {
  const grid = {};
  for (const col of COLS) {
    for (const row of ROWS) {
      const id = `${col}${row}`;
      grid[id] = { rawInput: '', evaluatedValue: '' };
    }
  }
  return grid;
}

// ─── Recursive Descent Parser ─────────────────────────────────────────────────
// Evaluates arithmetic expressions with cell references resolved via `resolve`.
function parseExpression(src, resolve) {
  let pos = 0;

  function peek() { return src[pos]; }
  function consume() { return src[pos++]; }
  function skipWS() { while (pos < src.length && /\s/.test(src[pos])) pos++; }

  function parseExpr() {
    let left = parseTerm();
    skipWS();
    while (pos < src.length && (peek() === '+' || peek() === '-')) {
      const op = consume();
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
      skipWS();
    }
    return left;
  }

  function parseTerm() {
    let left = parseUnary();
    skipWS();
    while (pos < src.length && (peek() === '*' || peek() === '/')) {
      const op = consume();
      const right = parseUnary();
      if (op === '/') {
        if (right === 0) throw new Error('DIV/0');
        left = left / right;
      } else {
        left = left * right;
      }
      skipWS();
    }
    return left;
  }

  function parseUnary() {
    skipWS();
    if (peek() === '-') { consume(); return -parsePrimary(); }
    if (peek() === '+') { consume(); return parsePrimary(); }
    return parsePrimary();
  }

  function parsePrimary() {
    skipWS();
    if (peek() === '(') {
      consume(); // '('
      const val = parseExpr();
      skipWS();
      if (peek() !== ')') throw new Error('Missing )');
      consume();
      return val;
    }

    // Cell reference: letter A-J followed by digit(s) up to 10
    if (/[A-J]/i.test(peek())) {
      const start = pos;
      const col = consume().toUpperCase();
      let numStr = '';
      while (pos < src.length && /\d/.test(peek())) numStr += consume();
      const row = parseInt(numStr, 10);
      if (!COLS.includes(col) || row < 1 || row > 10) throw new Error(`Invalid ref ${col}${row}`);
      const cellId = `${col}${row}`;
      const val = resolve(cellId);
      if (val === null || val === undefined || val === '') return 0;
      const num = parseFloat(val);
      if (isNaN(num)) throw new Error(`Non-numeric cell ${cellId}`);
      return num;
    }

    // Number literal
    if (/[\d.]/.test(peek())) {
      let numStr = '';
      while (pos < src.length && /[\d.]/.test(peek())) numStr += consume();
      const n = parseFloat(numStr);
      if (isNaN(n)) throw new Error('Bad number');
      return n;
    }

    throw new Error(`Unexpected char: ${peek()}`);
  }

  skipWS();
  const result = parseExpr();
  skipWS();
  if (pos < src.length) throw new Error(`Unexpected token at ${pos}`);
  return result;
}

// ─── Dependency extraction ────────────────────────────────────────────────────
function extractRefs(formula) {
  const expr = formula.startsWith('=') ? formula.slice(1) : formula;
  const refs = [];
  let match;
  CELL_REF_REGEX.lastIndex = 0;
  while ((match = CELL_REF_REGEX.exec(expr)) !== null) {
    refs.push(match[1].toUpperCase());
  }
  return [...new Set(refs)];
}

// ─── Graph helpers ────────────────────────────────────────────────────────────
// deps[id] = Set of cells that `id` depends ON  (parents)
// rdeps[id] = Set of cells that depend ON `id`  (children / subscribers)
function buildRdeps(deps, allIds) {
  const rdeps = {};
  allIds.forEach(id => { rdeps[id] = new Set(); });
  allIds.forEach(id => {
    deps[id].forEach(parent => {
      if (rdeps[parent]) rdeps[parent].add(id);
    });
  });
  return rdeps;
}

// Topological sort of `affected` cells given rdeps.
// Returns null if a cycle is detected.
function topoSort(startId, rdeps, visited = new Set(), stack = new Set(), order = []) {
  if (stack.has(startId)) return null; // cycle
  if (visited.has(startId)) return order;
  stack.add(startId);
  for (const child of (rdeps[startId] || [])) {
    if (topoSort(child, rdeps, visited, stack, order) === null) return null;
  }
  stack.delete(startId);
  visited.add(startId);
  order.unshift(startId);
  return order;
}

// Collect all transitive dependents of startId (including itself)
function collectDependents(startId, rdeps) {
  const result = [];
  const queue = [startId];
  const seen = new Set();
  while (queue.length) {
    const cur = queue.shift();
    if (seen.has(cur)) continue;
    seen.add(cur);
    result.push(cur);
    (rdeps[cur] || []).forEach(c => queue.push(c));
  }
  return result;
}

// Detect if there is a cycle reachable from `startId` through rdeps
function hasCycle(startId, rdeps) {
  function dfs(node, stack, visited) {
    if (stack.has(node)) return true;
    if (visited.has(node)) return false;
    stack.add(node);
    visited.add(node);
    for (const child of (rdeps[node] || [])) {
      if (dfs(child, stack, visited)) return true;
    }
    stack.delete(node);
    return false;
  }
  return dfs(startId, new Set(), new Set());
}

// ─── Main Hook ────────────────────────────────────────────────────────────────
export function useSpreadsheetEngine() {
  const [grid, setGrid] = useState(buildInitialGrid);
  const allIds = useRef(Object.keys(buildInitialGrid()));

  // deps[cellId] = Set<cellId>  — which cells does this cell depend ON
  const depsRef = useRef((() => {
    const d = {};
    allIds.current.forEach(id => { d[id] = new Set(); });
    return d;
  })());

  const evaluate = useCallback((id, rawGrid, deps) => {
    const raw = rawGrid[id]?.rawInput ?? '';
    if (!raw.startsWith('=')) {
      const n = parseFloat(raw);
      return raw === '' ? '' : isNaN(n) ? raw : n;
    }
    const expr = raw.slice(1).trim();
    try {
      return parseExpression(expr, (refId) => {
        const refRaw = rawGrid[refId]?.rawInput ?? '';
        if (!refRaw.startsWith('=')) {
          const n = parseFloat(refRaw);
          return refRaw === '' ? 0 : isNaN(n) ? refRaw : n;
        }
        // Use already-evaluated value from rawGrid if available (topo order guarantees it)
        const ev = rawGrid[refId]?.evaluatedValue;
        return ev ?? 0;
      });
    } catch {
      return '#ERROR';
    }
  }, []);

  const updateCell = useCallback((id, rawInput) => {
    setGrid(prev => {
      const deps = depsRef.current;
      const newDeps = { ...deps };
      allIds.current.forEach(cid => { if (!newDeps[cid]) newDeps[cid] = new Set(); });

      // 1. Update the deps for the changed cell
      const oldParents = newDeps[id];
      const newParents = rawInput.startsWith('=') ? new Set(extractRefs(rawInput)) : new Set();
      newDeps[id] = newParents;

      // 2. Build rdeps (reverse map)
      const rdeps = buildRdeps(newDeps, allIds.current);

      // 3. Check for circular reference from any new dependency
      let circular = false;
      for (const parent of newParents) {
        if (parent === id) { circular = true; break; }
        // Temporarily pretend id->parent edge exists and check if rdeps has cycle
        if (hasCycle(id, rdeps)) { circular = true; break; }
      }

      // Build new grid snapshot
      let newGrid = { ...prev };
      newGrid[id] = { rawInput, evaluatedValue: circular ? '#CIRCULAR' : '' };

      if (circular) {
        // Restore old deps for id to avoid poisoning graph
        newDeps[id] = oldParents;
        depsRef.current = newDeps;
        return newGrid;
      }

      depsRef.current = newDeps;

      // 4. Topo-sort all affected cells (id + its transitive dependents)
      const affected = collectDependents(id, rdeps);

      // 5. Re-evaluate in topo order
      // We need a proper topo sort among only the affected set
      const affectedSet = new Set(affected);
      const sorted = [];
      const visited = new Set();
      const tempStack = new Set();

      function dfsSort(node) {
        if (tempStack.has(node)) { circular = true; return; }
        if (visited.has(node)) return;
        tempStack.add(node);
        (newDeps[node] || new Set()).forEach(parent => {
          if (affectedSet.has(parent)) dfsSort(parent);
        });
        tempStack.delete(node);
        visited.add(node);
        sorted.push(node);
      }

      affected.forEach(node => dfsSort(node));

      // 6. Evaluate in sorted order
      sorted.forEach(cid => {
        if (circular) {
          newGrid[cid] = { ...newGrid[cid], evaluatedValue: '#CIRCULAR' };
          return;
        }
        const raw = cid === id ? rawInput : (newGrid[cid]?.rawInput ?? '');
        const val = evaluate(cid, { ...newGrid, [cid]: { rawInput: raw, evaluatedValue: '' } }, newDeps);
        newGrid[cid] = { rawInput: raw, evaluatedValue: val };
      });

      return newGrid;
    });
  }, [evaluate]);

  return { grid, updateCell, COLS, ROWS };
}
