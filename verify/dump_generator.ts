// Запуск из site/: npx tsx ../verify/dump_generator.ts <gen> <level> <count>
// Печатает JSON-массив {seed, ...generate(seed, level)} для seed от 1 до count.
import path from 'node:path';
import { pathToFileURL } from 'node:url';

async function main() {
  const [gen, level, count] = process.argv.slice(2);
  const file = path.resolve(process.cwd(), '../generators', `${gen}.ts`);
  const mod = await import(pathToFileURL(file).href);
  const out = [];
  for (let seed = 1; seed <= Number(count); seed++) out.push({ seed, ...mod.generate(seed, Number(level)) });
  process.stdout.write(JSON.stringify(out));
}
main();
