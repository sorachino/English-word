'use strict';
/*
 * ../data.js（句動詞データ）から Alexaスキル用の軽量データ lambda/words.json を生成する。
 * data.js は実行せず、テキストとしてJSON配列部分だけを取り出して解析する。
 * 使い方: node scripts/generate-words.js
 */
const fs = require('fs');
const path = require('path');

const dataPath = path.join(__dirname, '..', '..', 'data.js');
const outPath = path.join(__dirname, '..', 'lambda', 'words.json');
const text = fs.readFileSync(dataPath, 'utf8');
const start = text.indexOf('[');
const end = text.lastIndexOf(']');
if (start < 0 || end < start) throw new Error('data.js から配列を取り出せませんでした');
const pvData = JSON.parse(text.slice(start, end + 1));

const baseForm = (verb) => String(verb).replace(/\s*\*\d+.*$/, '').replace(/\s*\(\d+\)\s*$/, '').trim();
const words = pvData
  .filter(w => typeof w.no === 'number' && w.verb && w.meaning)
  .map(w => ({
    no: w.no,
    verb: baseForm(w.verb),
    meaning: w.meaning,
    ex: w.ex1 || '',
    cefr: w.cefr || '',
    freq: w.freq || '',
    stage: w.stage || null,
  }))
  .sort((a, b) => a.no - b.no);

fs.writeFileSync(outPath, JSON.stringify(words, null, 1) + '\n');
console.log(`words.json を生成しました: ${words.length}件`);
const dist = {};
words.forEach(w => { dist[w.cefr] = (dist[w.cefr] || 0) + 1; });
console.log('CEFR分布:', dist);
