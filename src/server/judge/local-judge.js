const fs = require('fs/promises');
const os = require('os');
const path = require('path');
const { spawn, spawnSync } = require('child_process');
const { StringDecoder } = require('string_decoder');
const { PROTOCOLS, runProtocol } = require('./protocol-judge');

const isWindows = process.platform === 'win32';
const MAX_TEST_DATA_BYTES = 32 * 1024 * 1024;
const executable = name => path.join(name.workDir, isWindows ? 'program.exe' : 'program');
const nativeOptimization = () => process.env.RENDER ? '-O0' : '-O2';
const DEFAULT_TOOLCHAINS = {
  'C++ (g++)': {
    commands: ['g++'],
    file: 'main.cpp',
    compile: job => ({ command: 'g++', args: [nativeOptimization(), '-std=c++17', job.sourcePath, '-o', executable(job)] }),
    run: job => ({ command: executable(job), args: [] })
  },
  'C++ (clang++)': {
    commands: ['clang++'],
    file: 'main.cpp',
    compile: job => ({ command: 'clang++', args: [nativeOptimization(), '-std=c++17', job.sourcePath, '-o', executable(job)] }),
    run: job => ({ command: executable(job), args: [] })
  },
  'C (gcc)': {
    commands: ['gcc'],
    file: 'main.c',
    compile: job => ({ command: 'gcc', args: [nativeOptimization(), '-std=c11', job.sourcePath, '-lm', '-o', executable(job)] }),
    run: job => ({ command: executable(job), args: [] })
  },
  'C (clang)': {
    commands: ['clang'],
    file: 'main.c',
    compile: job => ({ command: 'clang', args: [nativeOptimization(), '-std=c11', job.sourcePath, '-lm', '-o', executable(job)] }),
    run: job => ({ command: executable(job), args: [] })
  },
  Java: {
    commands: ['javac', 'java'],
    file: 'Main.java',
    compile: job => ({ command: 'javac', args: ['-J-Xms16m', '-J-Xmx256m', '-J-XX:MaxMetaspaceSize=128m', '-encoding', 'UTF-8', job.sourcePath], skipAddressLimit: true, skipStackLimit: true }),
    run: job => ({ command: 'java', args: ['-Xms16m', '-Xss8m', '-Xmx96m', '-XX:MaxMetaspaceSize=64m', '-cp', job.workDir, 'Main'], skipAddressLimit: true, skipStackLimit: true })
  },
  'Python 3': {
    commands: [process.platform === 'win32' ? 'python' : 'python3'],
    file: 'main.py',
    run: job => ({ command: process.platform === 'win32' ? 'python' : 'python3', args: ['-I', job.sourcePath] })
  },
  'Python 2': {
    commandCandidates: [
      { command: 'python2', versionPattern: /Python 2\./i },
      { command: 'python2.7', versionPattern: /Python 2\.7/i },
      { command: 'pypy2', versionPattern: /Python 2\.[\s\S]*PyPy/i },
      { command: 'pypy', versionPattern: /Python 2\.[\s\S]*PyPy/i },
      { command: 'py', probeArgs: ['-2', '--version'], prefixArgs: ['-2'], versionPattern: /Python 2\./i }
    ],
    file: 'main.py',
    run: (job, runtime) => ({ command: runtime.command, args: [...(runtime.prefixArgs || []), '-E', '-s', '-S', job.sourcePath] })
  },
  PyPy: {
    commandCandidates: [
      { command: 'pypy3', versionPattern: /Python 3\.[\s\S]*PyPy/i },
      { command: 'pypy3.12', versionPattern: /Python 3\.12[\s\S]*PyPy/i },
      { command: 'pypy3.11', versionPattern: /Python 3\.11[\s\S]*PyPy/i },
      { command: 'pypy3.10', versionPattern: /Python 3\.10[\s\S]*PyPy/i },
      { command: 'pypy', versionPattern: /Python 3\.[\s\S]*PyPy/i }
    ],
    file: 'main.py',
    run: (job, runtime) => ({ command: runtime.command, args: [...(runtime.prefixArgs || []), '-I', job.sourcePath] })
  }
};

const LANGUAGE_ALIASES = {
  cpp: 'C++ (g++)', 'c++': 'C++ (g++)', gpp: 'C++ (g++)',
  clangpp: 'C++ (clang++)', c: 'C (gcc)', gcc: 'C (gcc)', clang: 'C (clang)',
  java: 'Java', python: 'Python 3', python3: 'Python 3', py: 'Python 3',
  python2: 'Python 2', py2: 'Python 2', pypy2: 'Python 2', pypy: 'PyPy', pypy3: 'PyPy'
};

const DEFAULT_LANGUAGE_LIMITS = Object.freeze({
  Java: Object.freeze({ runTimeoutMs: 1500, memoryLimitKb: 128 * 1024 }),
  'Python 3': Object.freeze({ runTimeoutMs: 1500, memoryLimitKb: 64 * 1024 }),
  other: Object.freeze({ runTimeoutMs: 500, memoryLimitKb: 64 * 1024 })
});

const clamp = (value, fallback, minimum, maximum) => {
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(maximum, Math.max(minimum, Math.round(number))) : fallback;
};
const normalized = text => String(text || '').replace(/\r\n/g, '\n').replace(/[ \t]+(?=\n)/g, '').trimEnd();
const clipped = (value, limit = 120000) => String(value || '').slice(0, limit);
function checkSeilorPermutation(input, output, expected) {
  const [n, k] = String(input || '').trim().split(/\s+/).map(Number);
  const expectedStatus = String(expected || '').trim().split(/\s+/)[0];
  const tokens = String(output || '').trim().split(/\s+/).filter(Boolean);
  if (!Number.isInteger(n) || n < 1 || !Number.isInteger(k) || k < 2 || !tokens.length) return false;
  if (expectedStatus === 'NO') return tokens.length === 1 && tokens[0] === 'NO';
  if (expectedStatus !== 'YES' || tokens[0] !== 'YES' || tokens.length !== n + 1) return false;
  const values = tokens.slice(1).map(token => /^\d+$/.test(token) ? Number(token) : NaN);
  if (values.some(value => !Number.isInteger(value) || value < 1 || value > n)) return false;
  if (new Set(values).size !== n) return false;
  return values.slice(1).every((value, index) => {
    const difference = Math.abs(value - values[index]);
    return difference > 1 && difference <= k;
  });
}

const inputTokens = value => String(value || '').trim().split(/\s+/).filter(Boolean);

function checkTriangleEuler(input, output) {
  const n = Number(inputTokens(input)[0]);
  const path = inputTokens(output);
  if (!Number.isInteger(n) || n < 1 || n > 20 || path.length !== 1) return false;
  const route = path[0];
  const edgeCount = 3 * n * (n + 1) / 2;
  if (route.length !== edgeCount || /[^0-5]/.test(route)) return false;
  const nodeId = (row, column) => row * (row + 1) / 2 + column;
  let row = 0, column = 0;
  const visited = new Set();
  for (const step of route) {
    const next = Number(step);
    const from = nodeId(row, column);
    if (next === 0) column++;
    else if (next === 1) { row--; }
    else if (next === 2) { row--; column--; }
    else if (next === 3) column--;
    else if (next === 4) row++;
    else { row++; column++; }
    if (row < 0 || row > n || column < 0 || column > row) return false;
    const to = nodeId(row, column);
    const edge = from < to ? `${from}:${to}` : `${to}:${from}`;
    if (visited.has(edge)) return false;
    visited.add(edge);
  }
  return row === 0 && column === 0 && visited.size === edgeCount;
}

function checkOperationConstruction(input, output) {
  const targets = inputTokens(input).slice(1).map(value => BigInt(value));
  const tokens = inputTokens(output);
  let cursor = 0;
  for (const target of targets) {
    const count = Number(tokens[cursor++]);
    const operations = tokens[cursor++];
    if (!Number.isInteger(count) || count < 1 || count > 100 || !operations || operations.length !== count || /[^12]/.test(operations)) return false;
    let value = 1n;
    for (const operation of operations) value = operation === '1' ? value * 2n : value * 2n - 1n;
    if (value !== target) return false;
  }
  return cursor === tokens.length;
}

function checkFzuSubsequence(input, output) {
  const values = inputTokens(input).slice(1).map(value => BigInt(value));
  const strings = inputTokens(output);
  if (values.length !== strings.length) return false;
  return strings.every((value, index) => {
    if (!value.length || value.length > 5000 || /[^fzu]/.test(value)) return false;
    let f = 0n, fz = 0n, fzu = 0n;
    for (const character of value) {
      if (character === 'f') f++;
      else if (character === 'z') fz += f;
      else fzu += fz;
    }
    return fzu === values[index];
  });
}

function checkNonattackingRooks(input, output) {
  const [n, m, k] = inputTokens(input).map(Number);
  const tokens = inputTokens(output);
  if (![n, m, k].every(Number.isInteger) || n < 1 || m < 1 || k < 0 || !tokens.length) return false;
  if (k > Math.min(n, m)) return tokens.length === 1 && tokens[0].toLowerCase() === 'no';
  if (tokens[0].toLowerCase() !== 'yes' || tokens.length !== n + 1) return false;
  const columns = new Set();
  let rooks = 0;
  for (const row of tokens.slice(1)) {
    if (row.length !== m || /[^*.]/.test(row)) return false;
    let rowRooks = 0;
    for (let column = 0; column < m; column++) {
      if (row[column] !== '*') continue;
      rowRooks++;
      rooks++;
      if (columns.has(column)) return false;
      columns.add(column);
    }
    if (rowRooks > 1) return false;
  }
  return rooks === k;
}

function checkTreeEccentricity(input, output, expected) {
  const data = inputTokens(input).map(Number);
  const expectedTokens = inputTokens(expected);
  const tokens = inputTokens(output);
  let dataCursor = 1, outputCursor = 0, expectedCursor = 0;
  const cases = data[0];
  if (!Number.isInteger(cases) || cases < 1) return false;
  for (let test = 0; test < cases; test++) {
    const n = data[dataCursor++];
    if (!Number.isInteger(n) || n < 1 || dataCursor + n > data.length) return false;
    const required = data.slice(dataCursor, dataCursor + n);
    dataCursor += n;
    const possible = String(expectedTokens[expectedCursor++] || '').toLowerCase() === 'yes';
    const status = String(tokens[outputCursor++] || '').toLowerCase();
    if (!possible) {
      if (status !== 'no') return false;
      continue;
    }
    if (status !== 'yes') return false;
    expectedCursor += 2 * (n - 1);
    const adjacency = Array.from({ length: n }, () => []);
    const parent = Array.from({ length: n }, (_, index) => index);
    const find = value => {
      while (parent[value] !== value) { parent[value] = parent[parent[value]]; value = parent[value]; }
      return value;
    };
    for (let edge = 0; edge < n - 1; edge++) {
      const from = Number(tokens[outputCursor++]) - 1;
      const to = Number(tokens[outputCursor++]) - 1;
      if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to < 0 || from >= n || to >= n || from === to) return false;
      const rootFrom = find(from), rootTo = find(to);
      if (rootFrom === rootTo) return false;
      parent[rootFrom] = rootTo;
      adjacency[from].push(to);
      adjacency[to].push(from);
    }
    const distancesFrom = source => {
      const distances = Array(n).fill(-1), queue = [source];
      let farthest = source;
      distances[source] = 0;
      for (let head = 0; head < queue.length; head++) {
        const vertex = queue[head];
        for (const neighbor of adjacency[vertex]) {
          if (distances[neighbor] >= 0) continue;
          distances[neighbor] = distances[vertex] + 1;
          if (distances[neighbor] > distances[farthest]) farthest = neighbor;
          queue.push(neighbor);
        }
      }
      return { distances, farthest };
    };
    const first = distancesFrom(0);
    if (first.distances.some(distance => distance < 0)) return false;
    const leftEndpoint = distancesFrom(first.farthest);
    const left = leftEndpoint.distances;
    const rightEnd = leftEndpoint.farthest;
    const right = distancesFrom(rightEnd).distances;
    for (let vertex = 0; vertex < n; vertex++) {
      if (Math.max(left[vertex], right[vertex]) + 1 !== required[vertex]) return false;
    }
  }
  return dataCursor === data.length && outputCursor === tokens.length && expectedCursor === expectedTokens.length;
}

function checkPrefixMultiplePermutation(input, output, expected) {
  const data = inputTokens(input).map(Number), answer = inputTokens(output).map(Number), reference = inputTokens(expected).map(Number);
  const [n, required] = data;
  if (!Number.isInteger(n) || n < 2 || !Number.isInteger(required) || data.length !== 2) return false;
  if (reference[0] === -1) return answer.length === 1 && answer[0] === -1;
  if (answer.length !== n || new Set(answer).size !== n || answer.some(value => !Number.isInteger(value) || value < 1 || value > n)) return false;
  let prefix = 0, count = 0;
  for (const value of answer) { prefix += value; if (prefix % n === 0) count++; }
  return count === required;
}

function checkAdjacentSwapConstruction(input, output) {
  const data = inputTokens(input), tokens = inputTokens(output);
  let pairs;
  if (data.length >= 3 && /^\d+$/.test(data[0]) && Number(data[0]) === (data.length - 1) / 2) pairs = data.slice(1).reduce((all, _, index, rest) => index % 2 === 0 ? [...all, rest.slice(index, index + 2)] : all, []);
  else if (data.length >= 2 && data.length % 2 === 0) pairs = data.reduce((all, _, index, rest) => index % 2 === 0 ? [...all, rest.slice(index, index + 2)] : all, []);
  else return false;
  let cursor = 0;
  for (const [source, target] of pairs) {
    if (!source || !target || source.length !== target.length) return false;
    const rawCount = tokens[cursor++], count = Number(rawCount);
    if (!Number.isInteger(count) || count < 0 || count > 10000000 || cursor + count > tokens.length) return false;
    const letters = [...source];
    for (let i = 0; i < count; i++) {
      const position = Number(tokens[cursor++]);
      if (!Number.isInteger(position) || position < 1 || position >= letters.length) return false;
      [letters[position - 1], letters[position]] = [letters[position], letters[position - 1]];
    }
    if (letters.join('') !== target) return false;
  }
  return cursor === tokens.length;
}

function checkGridSmallerNeighbors(input, output) {
  const data = inputTokens(input).map(Number), answer = inputTokens(output).map(Number);
  const [rows, columns] = data;
  if (!Number.isInteger(rows) || !Number.isInteger(columns) || rows < 1 || columns < 1 || rows * columns > 500000 || data.length !== rows * columns + 2 || answer.length !== rows * columns) return false;
  const constraints = data.slice(2), grid = Array.from({ length: rows }, (_, row) => answer.slice(row * columns, (row + 1) * columns));
  if (answer.some(value => !Number.isFinite(value)) || new Set(answer).size !== answer.length) return false;
  for (let row = 0; row < rows; row++) for (let column = 0; column < columns; column++) {
    const value = grid[row][column];
    let smaller = 0;
    if (row > 0 && grid[row - 1][column] < value) smaller++;
    if (row + 1 < rows && grid[row + 1][column] < value) smaller++;
    if (column > 0 && grid[row][column - 1] < value) smaller++;
    if (column + 1 < columns && grid[row][column + 1] < value) smaller++;
    if (smaller !== constraints[row * columns + column]) return false;
  }
  return true;
}

function checkFloatingResistance(input, output, expected) {
  const actual = inputTokens(output), answer = inputTokens(expected);
  if (!actual.length || actual.length !== answer.length) return false;
  return answer.every((value, index) => {
    const target = Number(value), candidate = Number(actual[index]);
    if (!Number.isFinite(target) || !Number.isFinite(candidate)) return false;
    if (target === -1) return candidate === -1;
    return Math.abs(candidate - target) <= Math.max(5.1e-10, 1e-10 * Math.abs(target));
  });
}

function checkBrooksParty(input, output) {
  const data = inputTokens(input).map(Number), colors = inputTokens(output).map(Number);
  const n = data[0];
  if (!Number.isInteger(n) || n < 2 || n % 2 || data.length !== 1 + 2 * n || colors.length !== n) return false;
  if (colors.some(color => !Number.isInteger(color) || color < 1 || color > 4)) return false;
  const arrangements = [data.slice(1, n + 1), data.slice(n + 1)];
  return arrangements.every(arrangement => arrangement.every((person, index) => {
    const next = arrangement[(index + 1) % n];
    return Number.isInteger(person) && Number.isInteger(next) && person >= 1 && person <= n && next >= 1 && next <= n && colors[person - 1] !== colors[next - 1];
  }));
}

// Theorem 8, Flaxman/Harrow/Sorkin, EJC 11 (2004), R8: the bounds
// min(3^k, n-k+1) are simultaneously attainable. Count exactly using a SAM.
function checkFzuMaxSubstrings(input, output) {
  const tokens = inputTokens(input), answers = inputTokens(output);
  const n = Number(tokens[0]);
  if (tokens.length !== 1 || !Number.isInteger(n) || n < 1 || n > 200000
      || answers.length !== 1 || answers[0].length !== n || !/^[FZU]+$/.test(answers[0])) return false;
  const capacity = 2 * n + 1;
  const length = new Int32Array(capacity), link = new Int32Array(capacity);
  const next = new Int32Array(3 * capacity);
  link[0] = -1;
  let size = 1, last = 0;
  for (const char of answers[0]) {
    const c = char === 'F' ? 0 : char === 'Z' ? 1 : 2;
    const current = size++;
    length[current] = length[last] + 1;
    let p = last;
    while (p >= 0 && !next[3 * p + c]) { next[3 * p + c] = current; p = link[p]; }
    if (p < 0) link[current] = 0;
    else {
      const q = next[3 * p + c];
      if (length[p] + 1 === length[q]) link[current] = q;
      else {
        const clone = size++;
        length[clone] = length[p] + 1; link[clone] = link[q];
        next.set(next.subarray(3 * q, 3 * q + 3), 3 * clone);
        while (p >= 0 && next[3 * p + c] === q) { next[3 * p + c] = clone; p = link[p]; }
        link[q] = link[current] = clone;
      }
    }
    last = current;
  }
  let actual = 0, optimum = 0, power = 3;
  for (let state = 1; state < size; state++) actual += length[state] - length[link[state]];
  for (let k = 1; k <= n; k++) {
    const remaining = n - k + 1;
    if (power >= remaining) { optimum += remaining * (remaining + 1) / 2; break; }
    optimum += power; power *= 3;
  }
  return actual === optimum;
}

function checkTerrainVisibility(input, output, expected) {
  const numeric = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;
  const data = inputTokens(input).map(Number), answer = inputTokens(output), reference = inputTokens(expected);
  const count = data[0];
  if (!Number.isInteger(count) || count < 1 || answer.length !== 2 * count || reference.length !== 2 * count
      || [...answer, ...reference].some(s => !numeric.test(s) || !Number.isFinite(Number(s)))) return false;
  let offset = 1;
  for (let t = 0; t < count; t++) {
    const n = data[offset++], x = Number(answer[2 * t]), y = Number(answer[2 * t + 1]);
    const optimum = Number(reference[2 * t + 1]);
    if (!Number.isInteger(n) || n < 2 || offset + 2 * n > data.length || optimum < 0) return false;
    if (Math.abs(y - optimum) > 1e-5 * Math.max(1, optimum)) return false;
    const firstX = data[offset], lastX = data[offset + 2 * (n - 1)];
    if (x < firstX - 1e-8 || x > lastX + 1e-8) return false;
    // Visibility of the entire terrain is equivalent to lying above every
    // extended segment. Cross products avoid division by almost vertical slopes.
    for (let i = 0; i + 1 < n; i++) {
      const xi = data[offset + 2 * i], yi = data[offset + 2 * i + 1];
      const dx = data[offset + 2 * i + 2] - xi, dy = data[offset + 2 * i + 3] - yi;
      if (!(dx > 0)) return false;
      const lhs = (y - yi) * dx, rhs = (x - xi) * dy;
      const rounding = 16 * Number.EPSILON * (Math.abs(lhs) + Math.abs(rhs) + 1);
      if (lhs - rhs < -1e-7 * dx - rounding) return false;
    }
    offset += 2 * n;
  }
  return offset === data.length;
}

function checkSpecialOutput(checker, input, output, expected) {
  if (checker === 'fzu-transfer-24-point') return require('./check-24-point')(input, output, expected);
  if (checker === 'fzu-max-substrings') return checkFzuMaxSubstrings(input, output);
  if (checker === 'fzu-terrain-visibility') return checkTerrainVisibility(input, output, expected);
  if (checker === 'float') return checkFloatOutput(output, expected);
  if (checker === 'fzu-prefix-multiple-permutation') return checkPrefixMultiplePermutation(input, output, expected);
  if (checker === 'fzu-adjacent-swap-construction') return checkAdjacentSwapConstruction(input, output);
  if (checker === 'fzu-grid-smaller-neighbors') return checkGridSmallerNeighbors(input, output);
  if (checker === 'fzu-fence-construction') return checkFenceConstruction(input, output);
  if (checker === 'fzu-xyz-constraints') return checkXyzConstraints(input, output);
  if (checker === 'fzu-distinct-xor-partition') return checkDistinctXorPartition(input, output);
  if (checker === 'fzu-knight-matching') return checkKnightMatching(input, output);
  if (checker === 'fzu-divisibility-antichain') return checkDivisibilityAntichain(input, output);
  if (checker === 'fzu-triangle-euler') return checkTriangleEuler(input, output);
  if (checker === 'fzu-operation-construction') return checkOperationConstruction(input, output);
  if (checker === 'fzu-subsequence-fzu') return checkFzuSubsequence(input, output);
  if (checker === 'fzu-nonattacking-rooks') return checkNonattackingRooks(input, output);
  if (checker === 'fzu-tree-eccentricity') return checkTreeEccentricity(input, output, expected);
  if (checker === 'fzu-seilor-permutation') return checkSeilorPermutation(input, output, expected);
  if (checker === 'fzu-floating-resistance') return checkFloatingResistance(input, output, expected);
  if (checker === 'fzu-brooks-party') return checkBrooksParty(input, output);
  return normalized(output) === normalized(expected);
}

function checkFloatOutput(output, expected, tolerance = 5e-6) {
  const numberPattern = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;
  const actualTokens = String(output || '').trim().split(/\s+/).filter(Boolean);
  const expectedTokens = String(expected || '').trim().split(/\s+/).filter(Boolean);
  if (actualTokens.length !== expectedTokens.length || !actualTokens.length) return false;
  return actualTokens.every((token, index) => {
    if (!numberPattern.test(token) || !numberPattern.test(expectedTokens[index])) return false;
    const actual = Number(token), target = Number(expectedTokens[index]);
    return Number.isFinite(actual) && Number.isFinite(target) && Math.abs(actual - target) <= tolerance;
  });
}

function checkFenceConstruction(input, output) {
  const [rawN, colors] = inputTokens(input);
  const n = Number(rawN), tokens = inputTokens(output);
  if (!Number.isInteger(n) || n < 1 || colors?.length !== n || /[^01]/.test(colors) || !tokens.length) return false;
  const k = Number(tokens[0]);
  if (!Number.isInteger(k) || k < 0 || k > Math.floor(n / 2) || n - 2 * k > Math.floor(n * 0.16) || tokens.length !== 1 + 2 * k) return false;
  const left = tokens.slice(1, 1 + k).map(Number), right = tokens.slice(1 + k).map(Number);
  const used = new Uint8Array(n + 1);
  for (const indices of [left, right]) {
    for (let index = 0; index < indices.length; index++) {
      const current = indices[index];
      if (!Number.isInteger(current) || current < 1 || current > n || (index && current <= indices[index - 1]) || used[current]) return false;
      used[current] = 1;
    }
  }
  return left.every((index, position) => colors[index - 1] === colors[right[position] - 1]);
}

function xyzSatisfiable(n, m, constraints) {
  const variables = n + 2 * m, nodeCount = variables * 2;
  const graph = Array.from({ length: nodeCount }, () => []), reverse = Array.from({ length: nodeCount }, () => []);
  const truth = variable => variable * 2, falsity = variable => variable * 2 + 1;
  const clause = (left, right) => {
    const fromLeft = left ^ 1, fromRight = right ^ 1;
    graph[fromLeft].push(right); reverse[right].push(fromLeft);
    graph[fromRight].push(left); reverse[left].push(fromRight);
  };
  const unit = literal => clause(literal, literal);
  const equivalent = (left, right) => { clause(left ^ 1, right); clause(left, right ^ 1); };
  const equivalentNot = (left, right) => { clause(left ^ 1, right ^ 1); clause(left, right); };
  for (let operator = 0; operator < m; operator++) {
    const firstBit = n + 2 * operator, secondBit = firstBit + 1;
    clause(truth(firstBit), falsity(secondBit)); // & = 00, | = 10, ^ = 11
  }
  for (const [oneBasedX, oneBasedOp, y, z] of constraints) {
    const x = oneBasedX - 1, firstBit = n + 2 * (oneBasedOp - 1), secondBit = firstBit + 1;
    if (y === 0 && z === 0) {
      clause(falsity(x), falsity(firstBit));
      clause(falsity(x), falsity(secondBit));
    } else if (y === 0 && z === 1) {
      unit(truth(x)); unit(truth(firstBit));
    } else if (y === 1 && z === 0) {
      equivalent(truth(x), truth(firstBit));
      equivalent(truth(x), truth(secondBit));
    } else {
      equivalentNot(truth(x), truth(firstBit));
    }
  }
  const visited = new Uint8Array(nodeCount), order = [];
  for (let start = 0; start < nodeCount; start++) {
    if (visited[start]) continue;
    const nodes = [start], cursors = [0]; visited[start] = 1;
    while (nodes.length) {
      const top = nodes.length - 1, vertex = nodes[top], edges = graph[vertex];
      if (cursors[top] < edges.length) {
        const next = edges[cursors[top]++];
        if (!visited[next]) { visited[next] = 1; nodes.push(next); cursors.push(0); }
      } else { order.push(vertex); nodes.pop(); cursors.pop(); }
    }
  }
  const component = new Int32Array(nodeCount); component.fill(-1);
  let componentId = 0;
  for (let index = order.length - 1; index >= 0; index--) {
    const start = order[index];
    if (component[start] >= 0) continue;
    component[start] = componentId;
    const stack = [start];
    while (stack.length) {
      const vertex = stack.pop();
      for (const next of reverse[vertex]) if (component[next] < 0) { component[next] = componentId; stack.push(next); }
    }
    componentId++;
  }
  for (let variable = 0; variable < variables; variable++) if (component[truth(variable)] === component[falsity(variable)]) return false;
  return true;
}

function checkXyzConstraints(input, output) {
  const data = inputTokens(input).map(Number), tokens = inputTokens(output);
  if (!Number.isInteger(data[0]) || data[0] < 1) return false;
  let inputCursor = 1, outputCursor = 0;
  for (let test = 0; test < data[0]; test++) {
    const n = data[inputCursor++], m = data[inputCursor++], k = data[inputCursor++];
    if (![n, m, k].every(Number.isInteger) || n < 1 || m < 1 || k < 0 || inputCursor + 4 * k > data.length) return false;
    const constraints = [];
    for (let i = 0; i < k; i++) constraints.push(data.slice(inputCursor + i * 4, inputCursor + i * 4 + 4));
    inputCursor += 4 * k;
    const status = String(tokens[outputCursor++] || '').toUpperCase();
    if (status === 'NO') {
      if (xyzSatisfiable(n, m, constraints)) return false;
      continue;
    }
    if (status !== 'YES') return false;
    const values = tokens[outputCursor++], operators = tokens[outputCursor++];
    if (!values || values.length !== n || /[^01]/.test(values) || !operators || operators.length !== m || /[^&|^]/.test(operators)) return false;
    for (const [oneBasedX, oneBasedOp, y, z] of constraints) {
      const x = Number(values[oneBasedX - 1]), op = operators[oneBasedOp - 1];
      const result = op === '&' ? x & y : op === '|' ? x | y : x ^ y;
      if (result !== z) return false;
    }
  }
  return inputCursor === data.length && outputCursor === tokens.length;
}

function xorPartitionPossible(values) {
  let total = 0;
  for (const value of values) total ^= value;
  if (total !== 0) return true;
  let prefix = 0;
  const nonzero = new Set();
  for (let index = 0; index < values.length - 1; index++) {
    prefix ^= values[index];
    if (prefix !== 0) nonzero.add(prefix);
  }
  return nonzero.size >= 2;
}

function checkDistinctXorPartition(input, output) {
  const data = inputTokens(input).map(Number), tokens = inputTokens(output);
  if (!Number.isInteger(data[0]) || data[0] < 1) return false;
  let inputCursor = 1, outputCursor = 0;
  for (let test = 0; test < data[0]; test++) {
    const n = data[inputCursor++];
    if (!Number.isInteger(n) || n < 2 || inputCursor + n > data.length) return false;
    const values = data.slice(inputCursor, inputCursor + n); inputCursor += n;
    const possible = xorPartitionPossible(values), status = String(tokens[outputCursor++] || '').toLowerCase();
    if (!possible) { if (status !== 'no') return false; continue; }
    if (status !== 'yes') return false;
    const count = Number(tokens[outputCursor++]);
    if (!Number.isInteger(count) || count < 2 || count > n || outputCursor + count * 2 > tokens.length) return false;
    const prefix = new Int32Array(n + 1);
    for (let i = 0; i < n; i++) prefix[i + 1] = prefix[i] ^ values[i];
    const covered = new Uint8Array(n), segmentXors = new Set();
    for (let segment = 0; segment < count; segment++) {
      const left = Number(tokens[outputCursor++]), right = Number(tokens[outputCursor++]);
      if (!Number.isInteger(left) || !Number.isInteger(right) || left < 1 || right > n || left > right) return false;
      const value = prefix[right] ^ prefix[left - 1];
      if (segmentXors.has(value)) return false;
      segmentXors.add(value);
      for (let index = left - 1; index < right; index++) { if (covered[index]) return false; covered[index] = 1; }
    }
    if (covered.some(value => value !== 1)) return false;
  }
  return inputCursor === data.length && outputCursor === tokens.length;
}

const KNIGHT_MOVES = [[1, 2], [1, -2], [-1, 2], [-1, -2], [2, 1], [2, -1], [-2, 1], [-2, -1]];
const knightMatchingCache = new Map();
function maximumKnightPairs(rows, columns) {
  const key = `${rows}x${columns}`;
  if (knightMatchingCache.has(key)) return knightMatchingCache.get(key);
  const cells = rows * columns, left = [];
  for (let cell = 0; cell < cells; cell++) if (((Math.floor(cell / columns) + cell % columns) & 1) === 0) left.push(cell);
  const pairLeft = new Int32Array(cells), pairRight = new Int32Array(cells), distance = new Int32Array(cells);
  pairLeft.fill(-1); pairRight.fill(-1);
  const neighbors = cell => {
    const row = Math.floor(cell / columns), column = cell % columns, result = [];
    for (const [dr, dc] of KNIGHT_MOVES) {
      const nextRow = row + dr, nextColumn = column + dc;
      if (nextRow >= 0 && nextRow < rows && nextColumn >= 0 && nextColumn < columns) result.push(nextRow * columns + nextColumn);
    }
    return result;
  };
  const bfs = () => {
    const queue = [];
    for (const cell of left) { if (pairLeft[cell] < 0) { distance[cell] = 0; queue.push(cell); } else distance[cell] = -1; }
    let found = false;
    for (let head = 0; head < queue.length; head++) for (const next of neighbors(queue[head])) {
      const matched = pairRight[next];
      if (matched < 0) found = true;
      else if (distance[matched] < 0) { distance[matched] = distance[queue[head]] + 1; queue.push(matched); }
    }
    return found;
  };
  const dfs = cell => {
    for (const next of neighbors(cell)) {
      const matched = pairRight[next];
      if (matched < 0 || (distance[matched] === distance[cell] + 1 && dfs(matched))) {
        pairLeft[cell] = next; pairRight[next] = cell; return true;
      }
    }
    distance[cell] = -1;
    return false;
  };
  let matching = 0;
  while (bfs()) for (const cell of left) if (pairLeft[cell] < 0 && dfs(cell)) matching++;
  knightMatchingCache.set(key, matching);
  return matching;
}

function checkKnightMatching(input, output) {
  const data = inputTokens(input).map(Number), tokens = inputTokens(output);
  if (!Number.isInteger(data[0]) || data[0] < 1) return false;
  let inputCursor = 1, outputCursor = 0;
  for (let test = 0; test < data[0]; test++) {
    const rows = data[inputCursor++], columns = data[inputCursor++], total = rows * columns;
    if (![rows, columns].every(Number.isInteger) || rows < 1 || columns < 1) return false;
    const count = Number(tokens[outputCursor++]);
    if (!Number.isInteger(count) || count < 0 || count > Math.floor(total / 2) || outputCursor + count * 4 > tokens.length) return false;
    const used = new Uint8Array(total);
    for (let pair = 0; pair < count; pair++) {
      const r1 = Number(tokens[outputCursor++]) - 1, c1 = Number(tokens[outputCursor++]) - 1;
      const r2 = Number(tokens[outputCursor++]) - 1, c2 = Number(tokens[outputCursor++]) - 1;
      if (![r1, c1, r2, c2].every(Number.isInteger) || r1 < 0 || c1 < 0 || r2 < 0 || c2 < 0 || r1 >= rows || r2 >= rows || c1 >= columns || c2 >= columns) return false;
      const first = r1 * columns + c1, second = r2 * columns + c2;
      if (first === second || used[first] || used[second]) return false;
      const dr = Math.abs(r1 - r2), dc = Math.abs(c1 - c2);
      if (!((dr === 1 && dc === 2) || (dr === 2 && dc === 1))) return false;
      used[first] = used[second] = 1;
    }
    if (count !== maximumKnightPairs(rows, columns)) return false;
  }
  return inputCursor === data.length && outputCursor === tokens.length;
}

function checkDivisibilityAntichain(input, output) {
  const limits = inputTokens(input).map(Number), tokens = inputTokens(output);
  if (!Number.isInteger(limits[0]) || limits[0] < 1) return false;
  let inputCursor = 1, outputCursor = 0;
  for (let test = 0; test < limits[0]; test++) {
    const n = limits[inputCursor++], count = Number(tokens[outputCursor++]);
    if (!Number.isInteger(n) || n < 1 || !Number.isInteger(count) || count !== Math.ceil(n / 2) || outputCursor + count > tokens.length) return false;
    const selected = new Uint8Array(n + 1);
    for (let i = 0; i < count; i++) {
      const value = Number(tokens[outputCursor++]);
      if (!Number.isInteger(value) || value < 1 || value > n || selected[value]) return false;
      selected[value] = 1;
    }
    for (let value = 1; value <= n; value++) if (selected[value]) {
      for (let multiple = value * 2; multiple <= n; multiple += value) if (selected[multiple]) return false;
    }
  }
  return inputCursor === limits.length && outputCursor === tokens.length;
}
const commandAvailable = command => {
  if (!command) return false;
  const probe = spawnSync(command, ['--version'], { windowsHide: true, stdio: 'ignore', timeout: 1500 });
  return !probe.error && probe.status === 0;
};
const resolveRuntimeCandidate = candidates => {
  for (const candidate of candidates || []) {
    const spec = typeof candidate === 'string' ? { command: candidate } : candidate;
    if (!spec?.command) continue;
    const probe = spawnSync(spec.command, spec.probeArgs || ['--version'], {
      windowsHide: true, encoding: 'utf8', timeout: 1500
    });
    const version = `${probe.stdout || ''}\n${probe.stderr || ''}`;
    if (!probe.error && probe.status === 0 && (!spec.versionPattern || spec.versionPattern.test(version))) {
      return { command: spec.command, prefixArgs: spec.prefixArgs || [] };
    }
  }
  return null;
};
const resolveCommand = command => {
  if (!command || path.isAbsolute(command) || isWindows) return command;
  const probe = spawnSync('which', [command], { windowsHide: true, encoding: 'utf8', timeout: 1500 });
  const located = !probe.error && probe.status === 0 ? String(probe.stdout || '').split(/\r?\n/).find(Boolean) : '';
  return located || command;
};

function killProcessTree(child) {
  if (!child || !child.pid) return;
  if (isWindows) {
    try { child.kill('SIGKILL'); } catch {}
    const killer = spawn('taskkill', ['/pid', String(child.pid), '/t', '/f'], { windowsHide: true, stdio: 'ignore' });
    killer.unref();
    return;
  }
  try { process.kill(-child.pid, 'SIGKILL'); } catch { try { child.kill('SIGKILL'); } catch {} }
}

function limitedCommand(spec, limits, usePrlimit) {
  if (process.platform !== 'linux' || !usePrlimit) return spec;
  const args = [];
  if (limits.cpuSeconds) args.push(`--cpu=${limits.cpuSeconds}`);
  if (limits.addressBytes && !spec.skipAddressLimit) args.push(`--as=${limits.addressBytes}`);
  if (limits.stackBytes && !spec.skipStackLimit) args.push(`--stack=${limits.stackBytes}`);
  if (limits.fileBytes) args.push(`--fsize=${limits.fileBytes}`);
  args.push(`--nproc=${limits.processes || 32}`, `--nofile=${limits.openFiles || 64}`, '--', spec.command, ...(spec.args || []));
  return { command: 'prlimit', args };
}

function runProcess(spec, options) {
  return new Promise(resolve => {
    const started = Date.now();
    const command = limitedCommand(spec, options.limits || {}, options.usePrlimit);
    let stdout = '', stderr = '', settled = false, timedOut = false, outputExceeded = false;
    const stdoutDecoder = new StringDecoder('utf8'), stderrDecoder = new StringDecoder('utf8');
    let outputBytes = 0, pendingLine = '', protocolPassed, protocolHint = '';
    const child = spawn(command.command, command.args || [], {
      cwd: options.cwd,
      windowsHide: true,
      detached: !isWindows,
      stdio: ['pipe', 'pipe', 'pipe'],
      env: {
        PATH: process.env.PATH || '',
        LANG: 'C.UTF-8', LC_ALL: 'C.UTF-8',
        HOME: options.cwd, TMPDIR: options.cwd, TEMP: options.cwd, TMP: options.cwd
      }
    });
    const finish = result => {
      if (settled) return;
      settled = true; clearTimeout(timer);
      stdout += stdoutDecoder.end(); stderr += stderrDecoder.end();
      if (options.protocol && protocolPassed !== false) {
        try {
          if (pendingLine.trim()) options.protocol.line(pendingLine);
          options.protocol.finish(); protocolPassed = true;
        } catch (error) { protocolPassed = false; protocolHint = error.message; }
      }
      resolve({ stdout, stderr, durationMs: Date.now() - started, timedOut, outputExceeded, protocolPassed, protocolHint, ...result });
    };
    const append = (target, chunk, decoder) => {
      const remaining = Math.max(0, options.outputLimitBytes - outputBytes);
      outputBytes += chunk.length;
      const next = target + decoder.write(chunk.subarray(0, remaining));
      if (outputBytes > options.outputLimitBytes && !outputExceeded) {
        outputExceeded = true; killProcessTree(child);
      }
      return next;
    };
    child.stdout.on('data', chunk => {
      const previous = stdout.length;
      stdout = append(stdout, chunk, stdoutDecoder);
      if (options.protocol && protocolPassed !== false && !outputExceeded) {
        pendingLine += stdout.slice(previous);
        try {
          let newline;
          while ((newline = pendingLine.indexOf('\n')) >= 0) {
            const line = pendingLine.slice(0, newline).trim(); pendingLine = pendingLine.slice(newline + 1);
            if (!line) continue;
            const response = options.protocol.line(line);
            if (response) child.stdin.write(response);
            if (options.protocol.done) child.stdin.end();
          }
        } catch (error) { protocolPassed = false; protocolHint = error.message; killProcessTree(child); }
      }
    });
    child.stderr.on('data', chunk => { stderr = append(stderr, chunk, stderrDecoder); });
    child.on('error', error => finish({ error }));
    child.on('close', (code, signal) => finish({ code, signal }));
    child.stdin.on('error', () => {});
    if (options.protocol) {
      child.stdin.write(options.protocol.start());
      if (options.protocol.initialEOF) child.stdin.end();
    } else child.stdin.end(options.input || '');
    const timer = setTimeout(() => { timedOut = true; killProcessTree(child); }, options.timeoutMs);
  });
}

function unavailableResult(message, tests, limits) {
  return {
    verdict: 'JudgeUnavailable', message, compilerOutput: message,
    testCases: [], passedTests: 0, totalTests: tests.length,
    timeLimitMs: limits.runTimeoutMs, memoryLimitKb: limits.memoryLimitKb,
    runner: 'local'
  };
}

class LocalJudge {
  constructor(options = {}) {
    this.toolchains = options.toolchains || DEFAULT_TOOLCHAINS;
    this.usePrlimit = options.usePrlimit ?? process.env.JUDGE_USE_PRLIMIT !== '0';
    const renderRuntime = Boolean(process.env.RENDER);
    const requestedConcurrency = clamp(options.maxConcurrency ?? process.env.JUDGE_MAX_CONCURRENCY, 2, 1, 8);
    const requestedCompileTimeout = clamp(
      options.compileTimeoutMs ?? process.env.JUDGE_COMPILE_TIMEOUT_MS,
      renderRuntime ? 20000 : 15000,
      1000,
      60000
    );
    this.maxConcurrency = renderRuntime ? 1 : requestedConcurrency;
    // Keep compilation jobs serialized on the hosted instance, but let a
    // single formal submission use two short-lived runners.  Hidden tests used
    // to run one after another, so 20 near-time-limit cases could outlive the
    // upstream HTTP request even though the judge itself was healthy.
    this.testConcurrency = clamp(
      options.testConcurrency ?? process.env.JUDGE_TEST_CONCURRENCY,
      2,
      1,
      4
    );
    this.maxQueue = clamp(options.maxQueue ?? process.env.JUDGE_MAX_QUEUE, 20, 1, 100);
    // Render's free instance has a small shared memory budget.  Letting a C/C++
    // compiler address 1 GiB can make the kernel kill the whole web service,
    // which leaves the browser with an empty 502 response.  Keep local judging
    // generous, but make hosted compilation fail inside the child process
    // instead of taking the server down with it.
    this.compileMemoryLimitBytes = renderRuntime ? 256 * 1024 * 1024 : 1024 * 1024 * 1024;
    const hasRunTimeoutOverride = options.runTimeoutMs != null || process.env.JUDGE_RUN_TIMEOUT_MS != null;
    const hasMemoryLimitOverride = options.memoryLimitKb != null || process.env.JUDGE_MEMORY_LIMIT_KB != null;
    this.limits = {
      // Render's proxy can stop waiting before a 60-second compiler timeout.
      // Bound hosted compiles so every request completes with JSON instead of
      // leaving the browser with an empty 502/504 response.
      compileTimeoutMs: renderRuntime ? Math.min(25000, requestedCompileTimeout) : requestedCompileTimeout,
      runTimeoutMs: clamp(options.runTimeoutMs ?? process.env.JUDGE_RUN_TIMEOUT_MS, DEFAULT_LANGUAGE_LIMITS.other.runTimeoutMs, 100, 10000),
      memoryLimitKb: clamp(options.memoryLimitKb ?? process.env.JUDGE_MEMORY_LIMIT_KB, DEFAULT_LANGUAGE_LIMITS.other.memoryLimitKb, 65536, 1048576),
      outputLimitBytes: clamp(options.outputLimitBytes ?? process.env.JUDGE_OUTPUT_LIMIT_BYTES, 262144, 4096, 1048576),
      codeLimitBytes: clamp(options.codeLimitBytes ?? process.env.JUDGE_CODE_LIMIT_BYTES, 16 * 1024, 1024, 1048576),
      stackLimitKb: clamp(options.stackLimitKb ?? process.env.JUDGE_STACK_LIMIT_KB, 8192, 1024, 1048576)
    };
    this.languageLimits = {
      Java: {
        runTimeoutMs: hasRunTimeoutOverride ? this.limits.runTimeoutMs : DEFAULT_LANGUAGE_LIMITS.Java.runTimeoutMs,
        memoryLimitKb: hasMemoryLimitOverride ? this.limits.memoryLimitKb : DEFAULT_LANGUAGE_LIMITS.Java.memoryLimitKb
      },
      'Python 3': {
        runTimeoutMs: hasRunTimeoutOverride ? this.limits.runTimeoutMs : DEFAULT_LANGUAGE_LIMITS['Python 3'].runTimeoutMs,
        memoryLimitKb: hasMemoryLimitOverride ? this.limits.memoryLimitKb : DEFAULT_LANGUAGE_LIMITS['Python 3'].memoryLimitKb
      },
      other: { runTimeoutMs: this.limits.runTimeoutMs, memoryLimitKb: this.limits.memoryLimitKb }
    };
    this.runtimeCommands = new Map();
    this.availableLanguages = Object.entries(this.toolchains)
      .filter(([language, toolchain]) => {
        if (Array.isArray(toolchain.commandCandidates)) {
          const runtime = resolveRuntimeCandidate(toolchain.commandCandidates);
          if (!runtime) return false;
          this.runtimeCommands.set(language, runtime);
          return true;
        }
        return !Array.isArray(toolchain.commands) || toolchain.commands.every(commandAvailable);
      })
      .map(([language]) => language);
    this.active = 0;
    this.queue = [];
  }

  info() {
    const java = this.limitsFor('Java');
    const python3 = this.limitsFor('Python 3');
    const other = this.limitsFor('other');
    return {
      runner: 'local', configured: this.availableLanguages.length > 0,
      languages: this.availableLanguages,
      unavailableLanguages: Object.keys(this.toolchains).filter(language => !this.availableLanguages.includes(language)),
      isolation: process.platform === 'linux' && this.usePrlimit ? 'prlimit (not a security sandbox)' : 'process timeout (not a security sandbox)',
      limits: {
        timeLimitMs: other.runTimeoutMs,
        memoryLimitKb: other.memoryLimitKb,
        codeLimitBytes: this.limits.codeLimitBytes,
        testDataLimitBytes: MAX_TEST_DATA_BYTES,
        stackLimitKb: this.limits.stackLimitKb,
        memoryLimitEnforced: process.platform === 'linux' && this.usePrlimit,
        languageLimits: {
          java: { label: 'Java (javac)', timeLimitMs: java.runTimeoutMs, memoryLimitKb: java.memoryLimitKb },
          python3: { label: 'Python (python3)', timeLimitMs: python3.runTimeoutMs, memoryLimitKb: python3.memoryLimitKb },
          other: { label: '其他编译器', timeLimitMs: other.runTimeoutMs, memoryLimitKb: other.memoryLimitKb }
        }
      },
      queue: { active: this.active, waiting: this.queue.length, concurrency: this.maxConcurrency }
    };
  }

  limitsFor(requestedLanguage) {
    const language = LANGUAGE_ALIASES[String(requestedLanguage || '').trim().toLowerCase()] || String(requestedLanguage || '').trim();
    const profile = this.languageLimits[language] || this.languageLimits.other;
    return { ...this.limits, ...profile };
  }

  judge(payload) {
    if (this.queue.length >= this.maxQueue) {
      const tests = Array.isArray(payload.tests) ? payload.tests : [];
      return Promise.resolve(unavailableResult('评测队列已满，请稍后重试。', tests, this.limitsFor(payload.language)));
    }
    return new Promise((resolve, reject) => {
      this.queue.push({ payload, resolve, reject });
      this.drain();
    });
  }

  drain() {
    while (this.active < this.maxConcurrency && this.queue.length) {
      const job = this.queue.shift(); this.active++;
      this.execute(job.payload).then(job.resolve, job.reject).finally(() => { this.active--; this.drain(); });
    }
  }

  async execute(payload) {
    const requestedLanguage = String(payload.language || '').trim();
    const language = LANGUAGE_ALIASES[requestedLanguage.toLowerCase()] || requestedLanguage;
    const limits = this.limitsFor(language);
    if (PROTOCOLS.has(payload.judgeProfile) || payload.tests?.some(test => PROTOCOLS.has(test.checker))) {
      limits.runTimeoutMs = Math.max(limits.runTimeoutMs, 4000);
      limits.memoryLimitKb = Math.max(limits.memoryLimitKb, payload.judgeProfile === 'fzu-xyz-communication' ? 1024 * 1024 : 256 * 1024);
      limits.outputLimitBytes = Math.max(limits.outputLimitBytes, 1024 * 1024);
    }
    // This server-owned checker requires n characters (up to 200000). Ignore
    // client output-limit requests; derive the bounded allowance from its input.
    if (payload.judgeProfile === 'fzu-max-substrings' || (Array.isArray(payload.tests) && payload.tests.some(test => test.checker === 'fzu-max-substrings'))) {
      limits.outputLimitBytes = Math.max(limits.outputLimitBytes, 256 * 1024);
      limits.runTimeoutMs = Math.max(limits.runTimeoutMs, 3000);
      limits.memoryLimitKb = Math.max(limits.memoryLimitKb, 256 * 1024);
    }
    if (Array.isArray(payload.tests)) {
      for (const test of payload.tests) if (payload.judgeProfile === 'fzu-terrain-visibility' || test.checker === 'fzu-terrain-visibility') {
        limits.runTimeoutMs = Math.max(limits.runTimeoutMs, 1000);
        limits.memoryLimitKb = Math.max(limits.memoryLimitKb, 256 * 1024);
        const count = Number(String(test.input).trim().split(/\s+/, 1)[0]);
        if (Number.isInteger(count) && count >= 1 && count <= 100000) {
          limits.outputLimitBytes = Math.max(limits.outputLimitBytes, count * 64 + 1024);
        }
      }
    }
    const toolchain = this.toolchains[language];
    const runtimeCommand = this.runtimeCommands.get(language);
    const source = String(payload.code || '');
    const tests = Array.isArray(payload.tests) ? payload.tests.map(test => ({
      input: String(test && test.input || ''), expected: String(test && (test.expected ?? test.expectedOutput) || ''),
      score: Number.isFinite(Number(test && test.score)) ? Number(test.score) : 0,
      compared: payload.mode !== 'sample' || test?.compared !== false,
      checker: String(test && test.checker || '')
    })) : [];
    if (!toolchain) return unavailableResult(`自建评测机暂不支持 ${language || '该语言'}。`, tests, limits);
    if (Array.isArray(toolchain.commandCandidates) && !runtimeCommand) {
      return unavailableResult(`评测环境尚未安装可用的 ${language} 解释器。`, tests, limits);
    }
    if (!source.trim()) return { ...unavailableResult('请先编写代码。', tests, limits), verdict: 'CompilationError' };
    if (!tests.length || tests.length > 20) return { ...unavailableResult('该题尚未配置有效测试点。', tests, limits), verdict: 'NotConfigured' };
    const codeBytes = Buffer.byteLength(source, 'utf8');
    if (codeBytes > limits.codeLimitBytes) {
      return { ...unavailableResult(`代码长度超过限制：当前 ${codeBytes} 字节，上限 ${limits.codeLimitBytes} 字节。`, tests, limits), verdict: 'CompilationError' };
    }
    for (const [index, test] of tests.entries()) {
      for (const [field, label] of [['input', '输入'], ['expected', '标准答案']]) {
        const bytes = Buffer.byteLength(test[field], 'utf8');
        if (bytes > MAX_TEST_DATA_BYTES) {
          return { ...unavailableResult(`测试数据配置错误：第 ${index + 1} 个测试点的${label}为 ${bytes} 字节，超过 ${MAX_TEST_DATA_BYTES} 字节上限。请联系管理员处理。`, tests, limits), verdict: 'NotConfigured' };
        }
      }
    }

    const prefix = path.join(os.tmpdir(), 'fzupta-judge-');
    const workDir = await fs.mkdtemp(prefix);
    const sourcePath = path.join(workDir, toolchain.file);
    const job = { workDir, sourcePath };
    try {
      await fs.chmod(workDir, 0o700).catch(() => {});
      await fs.writeFile(sourcePath, source, { encoding: 'utf8', mode: 0o600 });
      let compilerDiagnostics = '';
      if (toolchain.compile) {
        const compileSpec = toolchain.compile(job, runtimeCommand);
        compileSpec.command = resolveCommand(compileSpec.command);
        const compilation = await runProcess(compileSpec, {
          cwd: workDir, input: '', timeoutMs: limits.compileTimeoutMs,
          outputLimitBytes: limits.outputLimitBytes * 2, usePrlimit: this.usePrlimit,
          limits: { cpuSeconds: Math.ceil(limits.compileTimeoutMs / 1000) + 1, addressBytes: this.compileMemoryLimitBytes, stackBytes: limits.stackLimitKb * 1024, fileBytes: 20 * 1024 * 1024, processes: 64, openFiles: 128 }
        });
        if (compilation.error || (compilation.code === 127 && /not found|failed to execute|no such file/i.test(compilation.stderr))) {
          return unavailableResult(`评测环境缺少 ${compileSpec.command} 编译器。`, tests, limits);
        }
        if (compilation.timedOut) return this.compileFailure('编译超时。', compilation, tests, limits);
        if (compilation.outputExceeded) return this.compileFailure('编译器输出超过限制。', compilation, tests, limits);
        if (compilation.code !== 0) return this.compileFailure('编译失败，请查看编译器输出。', compilation, tests, limits);
        compilerDiagnostics = clipped(compilation.stdout + compilation.stderr);
      }

      const artifacts = new Map();
      if (tests.some(test => PROTOCOLS.has(test.checker))) {
        for (const name of await fs.readdir(workDir)) {
          const file = path.join(workDir, name);
          if ((await fs.stat(file)).isFile()) artifacts.set(name, await fs.readFile(file));
        }
      }
      const testCases = new Array(tests.length);
      let nextTestIndex = 0;
      let unavailable = null;
      const runTest = async index => {
        const test = tests[index];
        const runSpec = toolchain.run(job, runtimeCommand);
        runSpec.command = resolveCommand(runSpec.command);
        const options = {
          cwd: workDir, input: test.input, timeoutMs: limits.runTimeoutMs,
          outputLimitBytes: Math.max(limits.outputLimitBytes, Math.min(MAX_TEST_DATA_BYTES, Buffer.byteLength(test.expected, 'utf8') + (test.expected.match(/\n/g) || []).length + 65536)), usePrlimit: this.usePrlimit,
          limits: { cpuSeconds: PROTOCOLS.has(test.checker) ? (test.checker === 'fzu-peak-interactive' ? 2 : 1) : Math.ceil(limits.runTimeoutMs / 1000) + 1, addressBytes: limits.memoryLimitKb * 1024, stackBytes: limits.stackLimitKb * 1024, fileBytes: 1024 * 1024, processes: 32, openFiles: 64 }
        };
        const execution = PROTOCOLS.has(test.checker)
          ? await runProtocol(test.checker, test.input, async machine => {
              const roundDir = await fs.mkdtemp(path.join(os.tmpdir(), 'fzupta-round-'));
              try {
                for (const [name, content] of artifacts) await fs.writeFile(path.join(roundDir, name), content, { mode: 0o700 });
                const roundSpec = toolchain.run({ workDir: roundDir, sourcePath: path.join(roundDir, toolchain.file) }, runtimeCommand);
                roundSpec.command = resolveCommand(roundSpec.command);
                return await runProcess(roundSpec, { ...options, cwd: roundDir, protocol: machine });
              } finally {
                if (path.dirname(roundDir) === path.resolve(os.tmpdir()) && path.basename(roundDir).startsWith('fzupta-round-')) {
                  await fs.rm(roundDir, { recursive: true, force: true, maxRetries: 2 });
                }
              }
            })
          : await runProcess(runSpec, options);
        let verdict = 'Accepted', hint = '无提示', detail = '';
        if (execution.error || (execution.code === 127 && /not found|failed to execute|no such file/i.test(execution.stderr))) {
          unavailable ||= unavailableResult(`评测环境无法启动 ${runSpec.command}。`, tests, limits);
          return;
        } else if (execution.timedOut || execution.signal === 'SIGXCPU') {
          verdict = 'TimeLimitExceeded'; hint = '运行时间超过限制。'; detail = clipped(execution.stderr);
        } else if (execution.outputExceeded) {
          verdict = 'RuntimeError'; hint = '程序输出超过限制。'; detail = clipped(execution.stdout + execution.stderr);
        } else if (execution.protocolPassed === false) {
          verdict = 'WrongAnswer'; hint = execution.protocolHint || '交互协议验证失败。';
        } else if (execution.code !== 0) {
          verdict = 'RuntimeError'; hint = `程序异常退出${execution.signal ? `（${execution.signal}）` : `（退出码 ${execution.code}）`}。`; detail = clipped(execution.stderr);
        } else if (!PROTOCOLS.has(test.checker) && test.compared && !checkSpecialOutput(test.checker, test.input, execution.stdout, test.expected)) {
          verdict = 'WrongAnswer';
          hint = test.checker ? '输出不满足题目要求或构造条件。' : '输出与预期不一致';
          detail = test.checker ? `你的输出：\n${execution.stdout || '(空)'}` : `你的输出：\n${execution.stdout || '(空)'}\n\n预期输出：\n${test.expected}`;
        }
        testCases[index] = {
          index, verdict, hint, score: test.score, memoryKb: null, timeMs: execution.durationMs, detail,
          ...(payload.mode === 'sample' ? { actualOutput: clipped(execution.stdout), stderr: clipped(execution.stderr), compared: test.compared, ...(test.compared ? { expectedOutput: test.expected } : {}) } : {})
        };
      };
      const runWorker = async () => {
        while (!unavailable) {
          const index = nextTestIndex++;
          if (index >= tests.length) return;
          await runTest(index);
        }
      };
      const workerCount = payload.mode === 'sample'
        ? 1
        : Math.min(this.testConcurrency, tests.length);
      await Promise.all(Array.from({ length: workerCount }, runWorker));
      if (unavailable) return unavailable;
      return { ...this.result(testCases, tests, payload.mode, limits), compilerDiagnostics };
    } finally {
      const resolved = path.resolve(workDir);
      const allowedPrefix = `${path.resolve(os.tmpdir())}${path.sep}fzupta-judge-`;
      if (resolved.startsWith(allowedPrefix)) await fs.rm(resolved, { recursive: true, force: true, maxRetries: 2 }).catch(() => {});
    }
  }

  compileFailure(message, compilation, tests, limits) {
    const detail = clipped(compilation.stderr || compilation.stdout || message);
    return {
      verdict: 'CompilationError', message, compilerOutput: detail,
      testCases: tests.map((test, index) => ({ index, verdict: 'CompilationError', hint: message, score: test.score, memoryKb: null, timeMs: compilation.durationMs })),
      passedTests: 0, totalTests: tests.length,
      timeLimitMs: limits.runTimeoutMs, memoryLimitKb: limits.memoryLimitKb,
      runner: 'local'
    };
  }

  result(testCases, tests, mode, limits) {
    const priority = ['RuntimeError', 'TimeLimitExceeded', 'WrongAnswer'];
    const verdict = priority.find(value => testCases.some(test => test.verdict === value)) || 'Accepted';
    const passedTests = testCases.filter(test => test.verdict === 'Accepted').length;
    const firstFailure = testCases.find(test => test.verdict === verdict);
    const compared = tests.every(test => test.compared);
    const protocol = tests.some(test => PROTOCOLS.has(test.checker));
    const message = verdict === 'Accepted' ? (mode === 'sample' ? (protocol ? '交互裁判验证通过。' : compared ? '样例输出与预期输出一致。' : '运行完成（自定义输入未进行答案比较）。') : '所有测试点均已通过。') : firstFailure.hint;
    const compilerOutput = verdict === 'Accepted'
      ? (compared ? `自建评测机运行完成\n通过测试点：${passedTests}/${tests.length}` : message)
      : `测试点 ${firstFailure.index + 1}：${firstFailure.hint}${firstFailure.detail ? `\n\n${firstFailure.detail}` : ''}`;
    return {
      verdict, message, compilerOutput, compared,
      testCases: testCases.map(({ detail, ...test }) => test), passedTests, totalTests: tests.length,
      timeLimitMs: limits.runTimeoutMs, memoryLimitKb: limits.memoryLimitKb,
      runner: 'local'
    };
  }
}

module.exports = {
  LocalJudge, DEFAULT_TOOLCHAINS, DEFAULT_LANGUAGE_LIMITS, checkSeilorPermutation,
  checkTriangleEuler, checkOperationConstruction, checkFzuSubsequence,
  checkNonattackingRooks, checkTreeEccentricity, checkSpecialOutput, checkFloatOutput
};
