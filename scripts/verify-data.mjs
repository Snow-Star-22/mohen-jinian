#!/usr/bin/env node
/**
 * Automated integrity, anti-hallucination, annotation-match, and WebP asset
 * validator for all 3 poets × 10 poems (30 works total).
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '..');
const skipAssets = process.argv.includes('--skip-assets');

function loadTsModule(relPath, cache = new Map()) {
  const absPath = path.resolve(PROJECT_ROOT, relPath);
  if (cache.has(absPath)) return cache.get(absPath);

  const source = fs.readFileSync(absPath, 'utf8');
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
    fileName: absPath,
  });

  const mod = { exports: {} };
  cache.set(absPath, mod.exports);

  const localRequire = (specifier) => {
    if (!specifier.startsWith('.')) {
      throw new Error(`Unexpected external import "${specifier}" in ${relPath}`);
    }
    const base = path.resolve(path.dirname(absPath), specifier);
    const candidates = [
      base,
      `${base}.ts`,
      `${base}.tsx`,
      path.join(base, 'index.ts'),
    ];
    for (const cand of candidates) {
      if (fs.existsSync(cand) && fs.statSync(cand).isFile()) {
        return loadTsModule(path.relative(PROJECT_ROOT, cand), cache);
      }
    }
    throw new Error(`Cannot resolve "${specifier}" from ${relPath}`);
  };

  const fn = new Function('exports', 'require', 'module', transpiled.outputText);
  fn(mod.exports, localRequire, mod);
  cache.set(absPath, mod.exports);
  return mod.exports;
}

const errors = [];
const assert = (cond, msg) => {
  if (!cond) errors.push(msg);
};

const { POETS } = loadTsModule('src/data/index.ts');

const EXPECTED_SLUGS = {
  'li-bai': [
    'emei-shan-yue-ge',
    'jing-ye-si',
    'huang-he-lou-song-meng-hao-ran',
    'qing-ping-diao-yi',
    'xing-lu-nan-yi',
    'meng-you-tian-mu-yin-liu-bie',
    'jiang-jin-jiu',
    'xuan-zhou-xie-tiao-lou',
    'du-zuo-jing-ting-shan',
    'zao-fa-bai-di-cheng',
  ],
  'su-shi': [
    'mian-chi-huai-jiu',
    'yin-hu-shang-chu-qing-hou-yu',
    'jiang-cheng-zi-yi-mao',
    'shui-diao-ge-tou-ming-yue',
    'bu-suan-zi-huang-zhou',
    'ding-feng-bo',
    'nian-nu-jiao-chi-bi',
    'ti-xi-lin-bi',
    'shi-li-zhi',
    'liu-yue-er-shi-ri-ye-du-hai',
  ],
  'mao-zedong': [
    'qin-yuan-chun-chang-sha',
    'xi-jiang-yue-jing-gang-shan',
    'yi-qin-e-lou-shan-guan',
    'qi-lv-chang-zheng',
    'qin-yuan-chun-xue',
    'zhan-ling-nan-jing',
    'lang-tao-sha-bei-dai-he',
    'shui-diao-ge-tou-you-yong',
    'he-guo-moruo',
    'yong-mei',
  ],
};

const BIRTH_YEARS = { 'li-bai': 701, 'su-shi': 1037, 'mao-zedong': 1893 };

// 18 verified anti-hallucination trap patterns (must NEVER appear in poem stanzas)
const FORBIDDEN_POEM_TEXT = [
  '鬼域',
  '愚民',
  '金箍棒',
  '金沙浪拍',
  '打渔船',
  '秋风萧瑟',
  '腊象',
  '红妆素裹',
  '尽折腰',
  '惟余茫茫',
  '今胜夕',
  '仓皇',
  '胜勇',
  '恰似飞鸿',
  '哪复计',
  '短松岗',
  '芦橘',
  '他在丛中笑',
  '飞渡镜湖',
  '绿水荡漾',
  '粟深林',
];

const countCjk = (str) => (str.match(/[\u4e00-\u9fff]/g) || []).length;

assert(POETS.length === 3, `Expected 3 poets, got ${POETS.length}`);

const seenPoemIds = new Set();
const seenNodeIds = new Set();
let totalLight = 0;
let totalDark = 0;
let totalAnnotations = 0;

for (const poet of POETS) {
  const expected = EXPECTED_SLUGS[poet.id];
  assert(Boolean(expected), `Unexpected poet.id "${poet.id}"`);
  assert(poet.nodes.length === 10, `${poet.id}: expected 10 nodes, got ${poet.nodes.length}`);

  let prevYear = -Infinity;
  let poetLight = 0;
  let poetDark = 0;

  poet.nodes.forEach((node, idx) => {
    const label = `${poet.id}[${idx}](${node.poem.id})`;

    assert(!seenNodeIds.has(node.id), `Duplicate node.id: ${node.id}`);
    seenNodeIds.add(node.id);

    assert(!seenPoemIds.has(node.poem.id), `Duplicate poem.id: ${node.poem.id}`);
    seenPoemIds.add(node.poem.id);

    assert(node.order === idx + 1, `${label}: expected order ${idx + 1}, got ${node.order}`);
    if (expected) {
      assert(
        node.poem.id === expected[idx],
        `${label}: expected slug "${expected[idx]}", got "${node.poem.id}"`,
      );
    }

    assert(
      node.event.year >= prevYear,
      `${label}: year ${node.event.year} < previous ${prevYear}`,
    );
    prevYear = node.event.year;

    const expectedAge = `${node.event.year - BIRTH_YEARS[poet.id]}岁`;
    assert(
      node.event.ageLabel === expectedAge,
      `${label}: expected ageLabel "${expectedAge}", got "${node.event.ageLabel}"`,
    );

    assert(node.event.narrative.length >= 2, `${label}: narrative must have >= 2 paragraphs`);
    assert(node.poem.translation.length >= 1, `${label}: translation cannot be empty`);
    assert(node.poem.appreciation.length >= 1, `${label}: appreciation cannot be empty`);

    // Tone counting
    if (node.poem.backdrop.surfaceTone === 'light') {
      poetLight += 1;
      totalLight += 1;
    } else if (node.poem.backdrop.surfaceTone === 'dark') {
      poetDark += 1;
      totalDark += 1;
    } else {
      errors.push(`${label}: invalid surfaceTone "${node.poem.backdrop.surfaceTone}"`);
    }

    // Forbidden hallucination check on poem stanzas
    const fullPoemText = node.poem.stanzas.flat().join('');
    for (const bad of FORBIDDEN_POEM_TEXT) {
      assert(!fullPoemText.includes(bad), `${label}: forbidden variant/typo "${bad}" found`);
    }

    // Key literary ground-truth assertions
    if (node.poem.id === 'meng-you-tian-mu-yin-liu-bie') {
      assert(node.poem.stanzas.length === 3, `${label}: must have 3 stanzas`);
      assert(countCjk(fullPoemText) === 285, `${label}: expected 285 CJK chars, got ${countCjk(fullPoemText)}`);
    }
    if (node.poem.id === 'he-guo-moruo') {
      assert(node.poem.stanzas.length === 1 && node.poem.stanzas[0].length === 8, `${label}: must be 1×8 lines`);
      assert(countCjk(fullPoemText) === 56, `${label}: expected 56 CJK chars, got ${countCjk(fullPoemText)}`);
      assert(
        node.event.location.includes('北京') && !node.event.location.includes('杭州'),
        `${label}: location must be 北京·中南海 (not 杭州), got "${node.event.location}"`,
      );
    }
    if (['shui-diao-ge-tou-ming-yue', 'ding-feng-bo', 'yong-mei'].includes(node.poem.id)) {
      assert(Boolean(node.poem.preface && node.poem.preface.length > 5), `${label}: missing required preface`);
    }

    // Annotation index & exact substring validation
    const seenAnnIds = new Set();
    for (const ann of node.poem.annotations) {
      totalAnnotations += 1;
      assert(!seenAnnIds.has(ann.id), `${label}: duplicate annotation id "${ann.id}"`);
      seenAnnIds.add(ann.id);

      const stanza = node.poem.stanzas[ann.stanzaIndex];
      assert(Array.isArray(stanza), `${label}/${ann.id}: stanzaIndex ${ann.stanzaIndex} out of bounds`);
      if (Array.isArray(stanza)) {
        const line = stanza[ann.lineIndex];
        assert(typeof line === 'string', `${label}/${ann.id}: lineIndex ${ann.lineIndex} out of bounds`);
        if (typeof line === 'string') {
          let from = 0;
          let found = -1;
          const occ = ann.occurrence ?? 0;
          for (let k = 0; k <= occ; k += 1) {
            found = line.indexOf(ann.term, from);
            if (found === -1) break;
            from = found + ann.term.length;
          }
          assert(
            found >= 0,
            `${label}/${ann.id}: term "${ann.term}" (occ ${occ}) not found in "${line}"`,
          );
        }
      }
    }

    // WebP & LQIP asset validation
    if (!skipAssets) {
      const expectedSrc = `/assets/backdrops/${poet.id}/${node.poem.id}.webp`;
      assert(node.poem.backdrop.src === expectedSrc, `${label}: unexpected src "${node.poem.backdrop.src}"`);
      assert(
        typeof node.poem.backdrop.lqip === 'string' &&
          node.poem.backdrop.lqip.startsWith('data:image/webp;base64,'),
        `${label}: missing valid WebP LQIP data URI`,
      );
      assert(
        /^#[0-9A-Fa-f]{6}$/.test(node.poem.backdrop.dominantColor),
        `${label}: invalid dominantColor "${node.poem.backdrop.dominantColor}"`,
      );
      const diskPath = path.join(PROJECT_ROOT, 'public', expectedSrc);
      assert(fs.existsSync(diskPath), `${label}: missing file ${diskPath}`);
      if (fs.existsSync(diskPath)) {
        const size = fs.statSync(diskPath).size;
        assert(size > 5_000 && size < 350_000, `${label}: WebP size ${size} bytes out of (5KB, 350KB)`);
      }
    }
  });

  assert(poetLight === 5 && poetDark === 5, `${poet.id}: expected 5 light / 5 dark, got ${poetLight}/${poetDark}`);
}

assert(!seenPoemIds.has('hui-chang'), 'Removed poem hui-chang must not exist');
assert(totalLight === 15 && totalDark === 15, `Expected 15 light / 15 dark total, got ${totalLight}/${totalDark}`);

if (errors.length > 0) {
  console.error(`\n[VERIFY FAILED] ${errors.length} error(s):`);
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log(
  `[VERIFY PASSED] 3 poets × 10 poems = 30 works | ${totalLight} light / ${totalDark} dark | ${totalAnnotations} verified inline annotations | assets=${skipAssets ? 'skipped' : 'verified'}`,
);
