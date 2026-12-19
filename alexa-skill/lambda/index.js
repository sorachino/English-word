'use strict';
/*
 * 句動詞クイズ Alexaスキル Lambdaハンドラ（依存パッケージなし・Node.js 18+）
 *
 * 出題: 句動詞を英語で読み上げ、意味の4択を日本語で読み上げて番号で答えてもらう。
 * 連動: 回答ごとに english-word アプリと同じ形式で Firebase RTDB に書き戻す。
 *   - users/{nickname}/answerLog/{date}  … {m:'alexa', v, k:'n{no}', ok, s:sessionId}
 *     アプリの per-session merge（セッション単位で長い方を採用）にそのまま乗る。
 *     Alexaセッションごとに一意な s を使うので、アプリ側の記録と混ざらない。
 *   - dailyCounts/{nickname}/{date}      … answerLog の総件数（200問カウントの元）
 *   - users/{nickname}/log/{date}        … {solved, correct}
 *   - users/{nickname}/answered/n{no}    … {ok, ng, totalNg, lastAt}
 *   - users/{nickname}/weak/n{no}        … 不正解で {hint,choice,wrong,okStreak}、正解で削除
 *   - users/{nickname}/srs/n{no}         … {interval, dueDate, reps}（アプリと同じ更新規則）
 *   - answers/{nickname}/n{no}/{ok|ng}   … ランキング集計用カウンタ
 * 書き込みは ETag 条件付き PUT のトランザクションで行い、アプリ側と競合しても壊れない。
 * 書き込みに失敗してもクイズは続行し、エラーはログに残す。
 *
 * 環境変数:
 *   FIREBASE_SERVICE_ACCOUNT_JSON … サービスアカウントJSON（文字列 or base64）。必須（連動用）
 *   FIREBASE_DATABASE_URL         … 省略時は既定のRTDB URL
 *   QUIZ_NICKNAME                 … 省略時は「ちーの」
 */
const crypto = require('crypto');
const WORDS = require('./words.json');

const DEFAULT_DB_URL = 'https://english-word-83c2a-default-rtdb.asia-southeast1.firebasedatabase.app';
const DEFAULT_NICKNAME = 'ちーの';

// ---------- ユーティリティ ----------
function todayJst(now = new Date()) {
  // Asia/Tokyo の YYYY-MM-DD
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tokyo', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(now);
}
function addDaysJst(dateStr, days) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}
function escSsml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}
function en(text) { return `<lang xml:lang="en-US">${escSsml(text)}</lang>`; }
function shuffle(arr, rng) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ---------- 出題 ----------
function makeQuestion(rng, recentNos) {
  const pool = WORDS.filter(w => !recentNos.includes(w.no));
  const word = pool[Math.floor(rng() * pool.length)];
  // 誤答選択肢: 意味が重ならない語から3つ（できれば同じCEFR帯を優先）
  const sameBand = WORDS.filter(w => w.no !== word.no && w.cefr === word.cefr && w.meaning !== word.meaning);
  const others = WORDS.filter(w => w.no !== word.no && w.cefr !== word.cefr && w.meaning !== word.meaning);
  const distractors = [];
  const seen = new Set([word.meaning]);
  for (const cand of shuffle(sameBand, rng).concat(shuffle(others, rng))) {
    if (seen.has(cand.meaning)) continue;
    seen.add(cand.meaning);
    distractors.push(cand.meaning);
    if (distractors.length === 3) break;
  }
  const choices = shuffle([word.meaning, ...distractors], rng);
  return {
    no: word.no, verb: word.verb, meaning: word.meaning, ex: word.ex || '',
    cefr: word.cefr, choices, answerIndex: choices.indexOf(word.meaning),
  };
}
function questionSpeech(q, prefix) {
  const opts = q.choices.map((c, i) => `${i + 1}番、${escSsml(c)}`).join('。');
  // prefix は呼び出し側でSSML安全に組み立て済みの文字列
  return `${prefix || ''}${en(q.verb)} の意味はどれでしょう。${opts}。番号で答えてください。`;
}

// ---------- Firebase RTDB（REST + サービスアカウント） ----------
function parseServiceAccount(raw) {
  if (!raw) return null;
  const text = raw.trim().startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8');
  return JSON.parse(text);
}
class FirebaseStore {
  constructor({ serviceAccount, databaseUrl, nickname, fetchImpl }) {
    this.sa = serviceAccount;
    this.dbUrl = (databaseUrl || DEFAULT_DB_URL).replace(/\/$/, '');
    this.nickname = nickname || DEFAULT_NICKNAME;
    this.fetch = fetchImpl || globalThis.fetch;
    this.token = null;
    this.tokenExp = 0;
  }
  async accessToken() {
    const now = Math.floor(Date.now() / 1000);
    if (this.token && now < this.tokenExp - 60) return this.token;
    const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
    const unsigned = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({
      iss: this.sa.client_email,
      scope: 'https://www.googleapis.com/auth/firebase.database https://www.googleapis.com/auth/userinfo.email',
      aud: this.sa.token_uri || 'https://oauth2.googleapis.com/token',
      iat: now, exp: now + 3600,
    })}`;
    const signer = crypto.createSign('RSA-SHA256');
    signer.update(unsigned);
    const jwt = `${unsigned}.${signer.sign(this.sa.private_key, 'base64url')}`;
    const res = await this.fetch(this.sa.token_uri || 'https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt,
      }),
    });
    if (!res.ok) throw new Error(`token exchange failed: ${res.status}`);
    const json = await res.json();
    this.token = json.access_token;
    this.tokenExp = now + (json.expires_in || 3600);
    return this.token;
  }
  url(path) {
    return `${this.dbUrl}/${path.split('/').map(encodeURIComponent).join('/')}.json`;
  }
  async get(path) {
    const token = await this.accessToken();
    const res = await this.fetch(this.url(path), {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error(`GET ${path} failed: ${res.status}`);
    return res.json();
  }
  // ETag条件付きPUTによるトランザクション。fn(現在値) -> 新しい値（undefinedで中止）
  async transact(path, fn) {
    const token = await this.accessToken();
    for (let attempt = 0; attempt < 5; attempt++) {
      const getRes = await this.fetch(this.url(path), {
        headers: { Authorization: `Bearer ${token}`, 'X-Firebase-ETag': 'true' },
      });
      if (!getRes.ok) throw new Error(`GET ${path} failed: ${getRes.status}`);
      const etag = getRes.headers.get('etag');
      const current = await getRes.json();
      const next = fn(current);
      if (next === undefined) return current;
      const putRes = await this.fetch(this.url(path), {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
          ...(etag ? { 'if-match': etag } : {}),
        },
        body: JSON.stringify(next),
      });
      if (putRes.status === 412) continue; // 競合したら読み直して再試行
      if (!putRes.ok) throw new Error(`PUT ${path} failed: ${putRes.status}`);
      return next;
    }
    throw new Error(`transaction conflict on ${path}`);
  }
  async put(path, value) {
    const token = await this.accessToken();
    const res = await this.fetch(this.url(path), {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(value),
    });
    if (!res.ok) throw new Error(`PUT ${path} failed: ${res.status}`);
  }
  async getTodayCount(date) {
    const v = await this.get(`dailyCounts/${this.nickname}/${date}`);
    return typeof v === 'number' ? v : 0;
  }
  // 1問分の回答をアプリと同じ形式で書き戻す
  async recordAnswer({ date, no, verb, ok, sessionId }) {
    const nick = this.nickname;
    const key = `n${no}`;
    // 1) answerLog に追記（アプリの per-session merge に乗る形式）
    const log = await this.transact(`users/${nick}/answerLog/${date}`, (cur) => {
      const arr = Array.isArray(cur) ? cur.slice()
        : (cur && typeof cur === 'object'
          ? Object.keys(cur).sort((a, b) => a - b).map(k => cur[k]) : []);
      arr.push({ m: 'alexa', v: verb, k: key, ok: !!ok, s: sessionId });
      return arr;
    });
    // 2) 公開カウンタ = answerLog総件数
    await this.put(`dailyCounts/${nick}/${date}`, log.length);
    // 3) 日別ログ
    await this.transact(`users/${nick}/log/${date}`, (cur) => {
      const c = cur || { solved: 0, correct: 0 };
      return { solved: (c.solved || 0) + 1, correct: (c.correct || 0) + (ok ? 1 : 0) };
    });
    // 4) 単語ごとの回答履歴
    await this.transact(`users/${nick}/answered/${key}`, (cur) => {
      const c = cur || { ok: 0, ng: 0, totalNg: 0 };
      if (typeof c.totalNg !== 'number') c.totalNg = c.ng || 0;
      if (ok) { c.ok = (c.ok || 0) + 1; c.ng = 0; }
      else { c.ng = (c.ng || 0) + 1; c.totalNg = (c.totalNg || 0) + 1; }
      c.lastAt = Date.now();
      return c;
    });
    // 5) 苦手リスト（正解で削除、不正解で wrong+1）— アプリの recordResult と同じ規則
    await this.transact(`users/${nick}/weak/${key}`, (cur) => {
      if (ok) return null;
      const c = cur || { hint: 0, choice: 0, wrong: 0, okStreak: 0 };
      c.wrong = (c.wrong || 0) + 1;
      return c;
    });
    // 6) SRS（アプリの updateSrs と同じ規則。4択正解は間隔を伸ばす）
    await this.transact(`users/${nick}/srs/${key}`, (cur) => {
      const entry = cur || { interval: 1, dueDate: date, reps: 0 };
      if (ok) {
        entry.reps = (entry.reps || 0) + 1;
        entry.interval = entry.reps <= 1 ? 1 : Math.min(60, (entry.interval || 1) * 2);
      } else {
        entry.interval = 1;
        entry.reps = 0;
      }
      entry.dueDate = addDaysJst(date, entry.interval);
      return entry;
    });
    // 7) ランキング集計用カウンタ
    await this.transact(`answers/${nick}/${key}/${ok ? 'ok' : 'ng'}`, (cur) => (cur || 0) + 1);
    return log.length;
  }
}

function defaultStore() {
  const sa = parseServiceAccount(process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '');
  if (!sa) return null; // 未設定なら連動なしでクイズだけ動く
  return new FirebaseStore({
    serviceAccount: sa,
    databaseUrl: process.env.FIREBASE_DATABASE_URL,
    nickname: process.env.QUIZ_NICKNAME,
  });
}

// ---------- Alexa ハンドラ ----------
function response(speech, { reprompt, end = false, attrs = {} } = {}) {
  return {
    version: '1.0',
    sessionAttributes: attrs,
    response: {
      outputSpeech: { type: 'SSML', ssml: `<speak>${speech}</speak>` },
      ...(reprompt ? { reprompt: { outputSpeech: { type: 'SSML', ssml: `<speak>${reprompt}</speak>` } } } : {}),
      shouldEndSession: end,
    },
  };
}

function createHandler({ store, rng = Math.random, now = () => new Date() } = {}) {
  const getStore = () => (store !== undefined ? store : defaultStore());

  async function startQuiz(attrs, prefix) {
    const q = makeQuestion(rng, attrs.recent || []);
    const next = {
      ...attrs,
      current: q,
      recent: [...(attrs.recent || []), q.no].slice(-30),
      sessionId: attrs.sessionId || Date.now(),
      asked: attrs.asked || 0,
      correct: attrs.correct || 0,
    };
    const speech = questionSpeech(q, prefix);
    return response(speech, { reprompt: speech, attrs: next });
  }

  return async function handler(event) {
    const req = event.request || {};
    const attrs = (event.session && event.session.attributes) || {};
    try {
      if (req.type === 'LaunchRequest') {
        return startQuiz({}, '句動詞クイズを始めます。');
      }
      if (req.type === 'SessionEndedRequest') {
        return response('', { end: true });
      }
      if (req.type !== 'IntentRequest') {
        return response('すみません、聞き取れませんでした。', { end: true });
      }
      const intent = req.intent || {};
      const name = intent.name;

      if (name === 'StartQuizIntent' || name === 'AMAZON.StartOverIntent') {
        return startQuiz({}, '句動詞クイズを始めます。');
      }
      if (name === 'AMAZON.StopIntent' || name === 'AMAZON.CancelIntent') {
        const asked = attrs.asked || 0;
        const correct = attrs.correct || 0;
        const summary = asked > 0 ? `今日の音声クイズは${asked}問中${correct}問正解でした。` : '';
        return response(`${summary}おつかれさまでした。またね。`, { end: true });
      }
      if (name === 'AMAZON.HelpIntent') {
        const speech = '句動詞の意味を4択で出題します。1番から4番の番号で答えてください。「今日何問やった」と聞くと、アプリと合わせた今日の回答数を答えます。「もう一度」で問題を繰り返し、「やめて」で終了します。';
        return response(speech, { reprompt: speech, attrs });
      }
      if (name === 'RepeatIntent' || name === 'AMAZON.RepeatIntent') {
        if (!attrs.current) return startQuiz(attrs, '');
        const speech = questionSpeech(attrs.current, 'もう一度言います。');
        return response(speech, { reprompt: speech, attrs });
      }
      if (name === 'TodayCountIntent') {
        const st = getStore();
        let speech;
        if (!st) {
          speech = '連動の設定がまだ終わっていないので、今日の回答数は分かりません。';
        } else {
          try {
            const count = await st.getTodayCount(todayJst(now()));
            speech = `今日はアプリと合わせて${count}問解いています。200問まであと${Math.max(0, 200 - count)}問です。`;
          } catch (e) {
            console.error('getTodayCount failed', e);
            speech = 'すみません、今は回答数を確認できませんでした。';
          }
        }
        if (attrs.current) {
          const q = questionSpeech(attrs.current, 'では続けます。');
          return response(`${escSsml(speech)}${q}`, { reprompt: q, attrs });
        }
        return response(escSsml(speech), { end: true });
      }
      if (name === 'AnswerIntent') {
        const slot = intent.slots && intent.slots.number;
        const num = slot && slot.value != null ? parseInt(slot.value, 10) : NaN;
        if (!attrs.current) return startQuiz(attrs, 'では問題を出します。');
        if (!(num >= 1 && num <= 4)) {
          const speech = `1番から4番の番号で答えてください。${questionSpeech(attrs.current, '')}`;
          return response(speech, { reprompt: speech, attrs });
        }
        const q = attrs.current;
        const ok = (num - 1) === q.answerIndex;
        const asked = (attrs.asked || 0) + 1;
        const correct = (attrs.correct || 0) + (ok ? 1 : 0);
        // Firebaseへ書き戻し（失敗してもクイズは続行）
        const st = getStore();
        if (st) {
          try {
            await st.recordAnswer({
              date: todayJst(now()), no: q.no, verb: q.verb, ok,
              sessionId: attrs.sessionId || Date.now(),
            });
          } catch (e) {
            console.error('recordAnswer failed', e);
          }
        }
        const feedback = ok
          ? `正解です。${en(q.verb)} は「${escSsml(q.meaning)}」です。`
          : `残念。正解は${q.answerIndex + 1}番、「${escSsml(q.meaning)}」でした。`;
        const example = q.ex ? `例文です。${en(q.ex)}` : '';
        const milestone = asked % 10 === 0 ? `ここまで${asked}問中${correct}問正解です。` : '';
        return startQuiz(
          { ...attrs, asked, correct },
          `${feedback}${example}${milestone}次の問題です。`,
        );
      }
      // Fallback等
      if (attrs.current) {
        const speech = `番号で答えてください。${questionSpeech(attrs.current, '')}`;
        return response(speech, { reprompt: speech, attrs });
      }
      return startQuiz(attrs, '');
    } catch (e) {
      console.error('handler error', e);
      return response('すみません、エラーが起きました。もう一度開いてみてください。', { end: true });
    }
  };
}

exports.handler = createHandler();
exports.createHandler = createHandler;
exports.FirebaseStore = FirebaseStore;
exports.makeQuestion = makeQuestion;
exports.todayJst = todayJst;
exports.WORDS = WORDS;
