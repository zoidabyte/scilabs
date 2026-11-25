import { initialEquipment as items } from '../src/data/mockData';

const claimed = new Map<string, string>();
for (const it of items) {
  const m = it.id.match(/^(B|C|SHS)\s?(\d+)(?:-(\d+))?$/);
  if (!m) continue;
  const [, p, a, b] = m;
  const start = +a, end = b ? +b : +a;
  if (end < start) { console.log(`BAD RANGE  ${it.id}`); continue; }
  if (end - start + 1 !== it.total)
    console.log(`COUNT      ${it.id} ${it.name}: ${end - start + 1} tags vs total ${it.total}`);
  for (let n = start; n <= end; n++) {
    const k = `${p}${n}`;
    if (claimed.has(k)) { console.log(`OVERLAP    ${k}: ${claimed.get(k)} / ${it.id}`); break; }
    claimed.set(k, it.id);
  }
}
console.log('done');
