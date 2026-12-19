'use strict';
/* ローカル簡易テスト: モックストアで 出題→回答→記録、今日の回答数、終了 を確認する。
 * 実行: node test/test.js（Firebaseには接続しない） */
const assert = require('assert');
const { createHandler, makeQuestion, todayJst, WORDS } = require('../lambda/index.js');

// 決定的な疑似乱数
let seed = 42;
const rng = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };

const recorded = [];
const mockStore = {
  async recordAnswer(entry) { recorded.push(entry); return recorded.length; },
  async getTodayCount() { return 137; },
};
const handler = createHandler({
  store: mockStore, rng,
  now: () => new Date('2026-12-20T03:00:00Z'), // JST 12:00
});

function event(request, attrs = {}) {
  return { version: '1.0', session: { new: false, attributes: attrs }, request };
}
function speechOf(res) { return res.response.outputSpeech.ssml; }

(async () => {
  // データ件数
  assert.strictEqual(WORDS.length, 458, `words.json は458件のはず: ${WORDS.length}`);
  assert.ok(WORDS.every(w => w.no && w.verb && w.meaning && w.cefr), '全件に no/verb/meaning/cefr');

  // 出題の形
  const q = makeQuestion(rng, []);
  assert.strictEqual(q.choices.length, 4);
  assert.strictEqual(new Set(q.choices).size, 4, '選択肢は重複なし');
  assert.strictEqual(q.choices[q.answerIndex], q.meaning);

  // 日付（JST）
  assert.strictEqual(todayJst(new Date('2026-12-19T16:30:00Z')), '2026-12-20');

  // 起動 → 1問目
  let res = await handler(event({ type: 'LaunchRequest' }));
  let attrs = res.sessionAttributes;
  assert.ok(attrs.current && attrs.current.choices.length === 4, '起動で出題される');
  assert.ok(speechOf(res).includes('1番'), '選択肢を読み上げる');
  assert.strictEqual(res.response.shouldEndSession, false);

  // 正解を答える
  const correctNum = attrs.current.answerIndex + 1;
  const firstVerb = attrs.current.verb;
  res = await handler(event({
    type: 'IntentRequest',
    intent: { name: 'AnswerIntent', slots: { number: { name: 'number', value: String(correctNum) } } },
  }, attrs));
  attrs = res.sessionAttributes;
  assert.ok(speechOf(res).includes('正解です'), '正解フィードバック');
  assert.strictEqual(recorded.length, 1, '記録が1件');
  assert.deepStrictEqual(
    { date: recorded[0].date, verb: recorded[0].verb, ok: recorded[0].ok },
    { date: '2026-12-20', verb: firstVerb, ok: true },
  );
  assert.strictEqual(attrs.asked, 1);
  assert.strictEqual(attrs.correct, 1);
  assert.ok(attrs.current, '次の問題が出る');

  // 不正解を答える
  const wrongNum = (attrs.current.answerIndex + 1) % 4 + 1;
  res = await handler(event({
    type: 'IntentRequest',
    intent: { name: 'AnswerIntent', slots: { number: { name: 'number', value: String(wrongNum) } } },
  }, attrs));
  attrs = res.sessionAttributes;
  assert.ok(speechOf(res).includes('残念'), '不正解フィードバック');
  assert.strictEqual(recorded.length, 2);
  assert.strictEqual(recorded[1].ok, false);
  assert.strictEqual(attrs.asked, 2);
  assert.strictEqual(attrs.correct, 1);
  assert.strictEqual(recorded[0].sessionId, recorded[1].sessionId, 'セッションIDは共通');

  // 番号以外 → 聞き直し（記録されない）
  res = await handler(event({
    type: 'IntentRequest',
    intent: { name: 'AnswerIntent', slots: { number: { name: 'number', value: '?' } } },
  }, attrs));
  attrs = res.sessionAttributes;
  assert.ok(speechOf(res).includes('1番から4番'), '番号の聞き直し');
  assert.strictEqual(recorded.length, 2);

  // もう一度
  res = await handler(event({ type: 'IntentRequest', intent: { name: 'RepeatIntent' } }, attrs));
  assert.ok(speechOf(res).includes('もう一度言います'));
  attrs = res.sessionAttributes;

  // 今日何問やったか
  res = await handler(event({ type: 'IntentRequest', intent: { name: 'TodayCountIntent' } }, attrs));
  assert.ok(speechOf(res).includes('137問'), '今日の回答数');
  assert.ok(speechOf(res).includes('あと63問'), '200問までの残り');
  attrs = res.sessionAttributes;

  // 終了
  res = await handler(event({ type: 'IntentRequest', intent: { name: 'AMAZON.StopIntent' } }, attrs));
  assert.strictEqual(res.response.shouldEndSession, true);
  assert.ok(speechOf(res).includes('2問中1問正解'), '終了時サマリ');

  // ストア未設定でもクイズは動く
  const noStoreHandler = createHandler({ store: null, rng });
  res = await noStoreHandler(event({ type: 'LaunchRequest' }));
  assert.ok(res.sessionAttributes.current, '連動なしでも出題できる');

  // 書き込み失敗でもクイズは続行する
  const failHandler = createHandler({
    store: { async recordAnswer() { throw new Error('boom'); }, async getTodayCount() { return 0; } },
    rng,
  });
  res = await failHandler(event({ type: 'LaunchRequest' }));
  const a2 = res.sessionAttributes;
  res = await failHandler(event({
    type: 'IntentRequest',
    intent: { name: 'AnswerIntent', slots: { number: { name: 'number', value: '1' } } },
  }, a2));
  assert.ok(res.sessionAttributes.current, '書き込み失敗でも次の問題が出る');

  console.log('すべてのテストに合格しました');
})().catch((e) => { console.error(e); process.exit(1); });
