// Fastest Top-10 Word Frequency Sprint in Node.
//
// One pass over the raw input bytes with a hand-built open-addressing hash
// table in a single Int32Array (stride 4 per slot: hash key, first-occurrence
// offset, word length, count). No per-word string allocation, no Map, no
// regex, no sorting of the distinct set: a list of occupied slots is kept on
// insert and the top 10 are selected in one scan over that list.
//
// Hash: h = h*41 + byte (mod 2^32), seeded at 0, built incrementally while
// scanning each word. For words of up to 6 letters this key is injective
// (base-41 digits 97..122 have distinct residues mod 41 and the value range
// is narrower than 2^32), so a key+length match proves equality. Longer
// words are always verified byte for byte against the first occurrence
// (native Buffer.compare for long words), so hash collisions can never merge
// two different words. Bucket index is Fibonacci hashing of the key.
//
// Table capacity is chosen from the input size and a sampled average word
// length (long average words correlate with many distinct words), bounded by
// the estimated word count, and the table grows/rehashes past 70% load.

import { readFileSync, writeFileSync, readdirSync, mkdirSync } from "node:fs";

function solve(buf) {
  const n = buf.length;

  // --- capacity heuristic -------------------------------------------------
  let cap = 8192;
  {
    let letters = 0, words = 0;
    for (let s = 0; s < 3; s++) {
      let p = s === 0 ? 0 : s === 1 ? n >> 1 : Math.max(0, n - 4096);
      const end = Math.min(n, p + 4096);
      let inWord = false;
      for (; p < end; p++) {
        if (buf[p] >= 97) {
          letters++;
          if (!inWord) { words++; inWord = true; }
        } else inWord = false;
      }
    }
    const avg = words ? letters / words : 0;
    let want;
    if (n < 262144) want = 16384;
    else if (avg >= 5.5) want = 131072;
    else if (avg >= 3) want = 65536;
    else want = 32768;
    // Distinct words cannot exceed the word count; never size far past it.
    const estWords = avg > 0 ? n / (avg + 1) : n;
    let bound = 8192;
    while (bound < estWords / 0.7 && bound < 131072) bound <<= 1;
    if (want > bound) want = bound;
    while (cap < want) cap <<= 1;
  }

  let mask = cap - 1;
  let shift = 32 - Math.log2(cap);
  let t = new Int32Array(cap << 2); // [key, start, len, count] per slot
  let occ = new Int32Array(cap);    // occupied slot indices, insert order
  let distinct = 0;

  // --- single scan + count ------------------------------------------------
  let i = 0;
  while (i < n) {
    while (i < n && buf[i] < 97) i++; // skip whitespace (words are a-z)
    if (i >= n) break;
    const start = i;
    let h = 0, c;
    while (i < n && (c = buf[i]) >= 97) {
      h = (Math.imul(h, 41) + c) | 0;
      i++;
    }
    const len = i - start;
    let idx = Math.imul(h, 2654435761) >>> shift;
    for (;;) {
      const b = idx << 2;
      const elen = t[b + 2];
      if (elen === 0) {
        t[b] = h; t[b + 1] = start; t[b + 2] = len; t[b + 3] = 1;
        occ[distinct++] = idx;
        if (distinct * 10 > cap * 7) {
          const ot = t, oocc = occ, od = distinct;
          cap <<= 1; mask = cap - 1; shift--;
          t = new Int32Array(cap << 2);
          occ = new Int32Array(cap);
          distinct = 0;
          for (let k = 0; k < od; k++) {
            const ob = oocc[k] << 2;
            let j = Math.imul(ot[ob], 2654435761) >>> shift;
            while (t[(j << 2) + 2] !== 0) j = (j + 1) & mask;
            const nb = j << 2;
            t[nb] = ot[ob]; t[nb + 1] = ot[ob + 1];
            t[nb + 2] = ot[ob + 2]; t[nb + 3] = ot[ob + 3];
            occ[distinct++] = j;
          }
        }
        break;
      }
      if (elen === len && t[b] === h) {
        if (len <= 6) { t[b + 3]++; break; } // key is injective up to 6 letters
        const es = t[b + 1];
        let eq;
        if (len > 32) {
          eq = buf.compare(buf, es, es + len, start, start + len) === 0;
        } else {
          let j = 0;
          while (j < len && buf[es + j] === buf[start + j]) j++;
          eq = j === len;
        }
        if (eq) { t[b + 3]++; break; }
      }
      idx = (idx + 1) & mask;
    }
  }

  // --- top-10 selection: count desc, then word lex asc --------------------
  // One scan over occupied slots; candidates below the current 10th count
  // are rejected without touching their bytes, lex comparison (on raw bytes,
  // no strings) only happens on count ties.
  const top = new Int32Array(10);
  let topLen = 0;
  for (let k = 0; k < distinct; k++) {
    const idx = occ[k];
    const b = idx << 2;
    const cnt = t[b + 3];
    if (topLen === 10) {
      const lb = top[9] << 2;
      const lc = t[lb + 3];
      if (cnt < lc) continue;
      if (cnt === lc) {
        const s1 = t[b + 1], l1 = t[b + 2], s2 = t[lb + 1], l2 = t[lb + 2];
        const m = l1 < l2 ? l1 : l2;
        let j = 0, d = 0;
        while (j < m && (d = buf[s1 + j] - buf[s2 + j]) === 0) j++;
        if (d > 0 || (d === 0 && l1 >= l2)) continue;
      }
    }
    let p = topLen < 10 ? topLen : 9;
    while (p > 0) {
      const pb = top[p - 1] << 2;
      const pc = t[pb + 3];
      if (cnt > pc) { p--; continue; }
      if (cnt < pc) break;
      const s1 = t[b + 1], l1 = t[b + 2], s2 = t[pb + 1], l2 = t[pb + 2];
      const m = l1 < l2 ? l1 : l2;
      let j = 0, d = 0;
      while (j < m && (d = buf[s1 + j] - buf[s2 + j]) === 0) j++;
      if (d < 0 || (d === 0 && l1 < l2)) p--;
      else break;
    }
    const lim = topLen < 10 ? topLen : 9;
    for (let j = lim; j > p; j--) top[j] = top[j - 1];
    top[p] = idx;
    if (topLen < 10) topLen++;
  }

  let out = "";
  for (let k = 0; k < topLen; k++) {
    const b = top[k] << 2;
    out += buf.toString("latin1", t[b + 1], t[b + 1] + t[b + 2]) + " " + t[b + 3] + "\n";
  }
  return out;
}

// --- IO: /input/<id>.in -> /output/<id>.out, stdin/stdout fallback --------
let inputName = null;
try {
  const entries = readdirSync("/input");
  for (const e of entries) {
    if (e.endsWith(".in")) { inputName = e; break; }
  }
  if (inputName === null && entries.length > 0) inputName = entries[0];
} catch {
  inputName = null;
}

if (inputName !== null) {
  const data = readFileSync("/input/" + inputName);
  const id = inputName.endsWith(".in") ? inputName.slice(0, -3) : inputName;
  mkdirSync("/output", { recursive: true });
  writeFileSync("/output/" + id + ".out", solve(data));
} else {
  writeFileSync(1, solve(readFileSync(0)));
}
