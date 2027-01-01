// Run before every release: node pet/tools/stamp.mjs ["What is new, in one line" ...]
// Takes the version from build.gradle.kts, writes it into the game, and lists every game file with its checksum
// so the phone can tell what changed. Raise SHELL here and in MainActivity when the game needs new Kotlin code.
import { readFileSync as read, writeFileSync as write, readdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
const SHELL = 1, pet = join(import.meta.dirname, '..'), game = join(pet, 'src/main/assets/game'), gradle = read(join(pet, 'build.gradle.kts'), 'utf8');
const code = +gradle.match(/versionCode = (\d+)/)[1], name = gradle.match(/versionName = "([^"]+)"/)[1], data = join(game, 'js/data.js'), out = join(game, 'version.json');
write(data, read(data, 'utf8').replace(/VERSION: \[.*?\]/, `VERSION: ['${name}', ${code}]`));
const list = ['index.html', 'style.css', 'fonts/font.css', ...readdirSync(join(game, 'js')).sort().map(f => 'js/' + f)], news = process.argv.slice(2), old = existsSync(out) ? JSON.parse(read(out, 'utf8')) : {};
write(out, JSON.stringify({ code, name, shell: SHELL, news: news.length ? news : old.news || [], files: Object.fromEntries(list.map(f => [f, createHash('sha256').update(read(join(game, f))).digest('hex')])) }, null, 1) + '\n');
console.log(`Stamped ${name} (${code}), ${list.length} files`);
