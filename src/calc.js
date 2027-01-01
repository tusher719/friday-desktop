// Sums typed in the chat: "250 * 12", "what is 15% of 800", "800 er 15%". Returns { value } or null when it is no sum.
function calc(input) {
  let s = String(input).replace(/[০-৯]/g, (d) => '০১২৩৪৫৬৭৮৯'.indexOf(d)).toLowerCase().trim()
    .replace(/^(?:what(?:['’]s| is)|how much is|hishab|hisab|calculate|calc|হিসাব)\s*(?:koro)?\s*:?\s*/, '').replace(/[?=।]+\s*$/, '')
    .replace(/\s*(?:=\s*)?(?:koto|কত)(?:\s+(?:hoy|hobe|হয়|হবে))?\s*$/, '').replace(/[?=।]+\s*$/, '')
    .replace(/(\d),(?=\d)/g, '$1').replace(/\s*(?:taka|tk|৳|টাকা)(?=[\s+\-*/%)]|$)/g, '')
    .replace(/\b(?:plus|jog)\b|যোগ/g, '+').replace(/\b(?:minus|biyog)\b|বিয়োগ/g, '-').replace(/\b(?:gun|into|times)\b|[×✕]|গুণ/g, '*').replace(/\b(?:divided by|bhag|vag)\b|÷|ভাগ/g, '/')
    .replace(/(?<=[\d)])\s*x\s*(?=[\d(-])/g, '*').replace(/%\s*of\s+/g, '% * ').replace(/(?<=\d)\s*(?:er|r|এর)\s+(?=[\d.]+\s*%)/g, ' * ').trim();
  if (s.length > 200 || !/^[\d.+\-*/^()%\s]+$/.test(s) || !/\d\s*[%)]*\s*[+\-*/^]/.test(s)) return null;
  if (/^\d{1,4}[-/]\d{1,2}[-/]\d{1,4}$/.test(s) || /^\+?0?\d{2,5}-\d{5,}$/.test(s)) return null; // a date or a phone number
  const parts = s.match(/\d+(?:\.\d+)?|\.\d+|[+\-*/^()%]/g);
  if (parts.join('') !== s.replace(/\s/g, '') || /\d\s+[\d.]/.test(s)) return null;
  let i = 0, depth = 0;
  const bad = () => { throw new SyntaxError('sum'); };
  // Each step gives [value, is it a bare percentage].
  function sum() {
    let [a, p] = product();
    while (parts[i] === '+' || parts[i] === '-') { const minus = parts[i++] === '-', [b, percent] = product(), add = percent ? a * b : b; a = minus ? a - add : a + add; p = false; } // 800 + 15%
    return [a, p];
  }
  function product() {
    let [a, p] = signed();
    while (parts[i] === '*' || parts[i] === '/') { const over = parts[i++] === '/', [b] = signed(); a = over ? a / b : a * b; p = false; }
    return [a, p];
  }
  function signed() { if (parts[i] === '-') { i++; const [a, p] = signed(); return [-a, p]; } if (parts[i] === '+') { i++; return signed(); } return power(); }
  function power() {
    let [a, p] = atom();
    if (parts[i] === '^') { i++; a **= signed()[0]; p = false; }
    return [a, p];
  }
  function atom() {
    let a;
    if (parts[i] === '(') { if (++depth > 40) bad(); i++; [a] = sum(); if (parts[i++] !== ')') bad(); } else if (/\d/.test(parts[i] || '')) a = Number(parts[i++]); else bad();
    if (parts[i] !== '%') return [a, false];
    i++;
    return [a / 100, true];
  }
  try { const [value] = sum(); return i === parts.length ? { value } : null; } catch { return null; }
}
function sayNumber(v) {
  if (!Number.isFinite(v)) return null;
  const n = Number(v.toPrecision(12));
  if (n && (Math.abs(n) < 1e-6 || Math.abs(n) >= 1e15)) return String(Number(v.toPrecision(6)));
  return n.toLocaleString('en-US', { maximumFractionDigits: 6 });
}
module.exports = { calc, sayNumber };
