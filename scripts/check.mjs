import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = fileURLToPath(new URL('../', import.meta.url));
let checked = 0;
const javascriptFiles = [];

function checkDirectory(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const file = join(directory, entry.name);
    if (entry.isDirectory()) {
      checkDirectory(file);
    } else if (/\.(m?js)$/.test(entry.name)) {
      const result = spawnSync(process.execPath, ['--check', file], { stdio: 'inherit' });
      if (result.status !== 0) process.exit(1);
      checked += 1;
      javascriptFiles.push(file);
    }
  }
}

checkDirectory(join(root, 'src'));
checkDirectory(join(root, 'scripts'));
const index = readFileSync(join(root, 'index.html'), 'utf8');
const importMap = JSON.parse(index.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]);
for (const [name, url] of Object.entries(importMap.imports)) {
  if (!/^https:\/\/.+@\d+\.\d+\.\d+\//.test(url)) {
    throw new Error(`${name} 必须使用固定版本的 HTTPS 依赖地址`);
  }
}
for (const [, reference] of index.matchAll(/(?:src|href)="(\.\/[^"#]+)"/g)) {
  if (!existsSync(resolve(root, reference))) throw new Error(`静态资源不存在：${reference}`);
}
for (const file of javascriptFiles) {
  const content = readFileSync(file, 'utf8');
  for (const [, , reference] of content.matchAll(/\b(?:from\s*|import\s*(?:\(\s*)?)(['"])([^'"]+)\1/g)) {
    if (reference.startsWith('node:')) continue;
    if (reference.startsWith('.')) {
      if (!existsSync(resolve(dirname(file), reference))) throw new Error(`模块不存在：${reference}（${file}）`);
    } else if (!importMap.imports[reference]) {
      throw new Error(`缺少浏览器模块映射：${reference}`);
    }
  }
}
console.log(`静态检查通过：${checked} 个 JavaScript 文件、import map、入口资源与模块引用。此检查不包含浏览器运行验证。`);
