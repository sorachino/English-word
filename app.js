// ===================== バージョン整合性チェック（最優先で実行） =====================
// index.htmlとapp.jsの組み合わせがズレていないかを、他の何よりも先に確認する。
// ズレていた場合、以降のコードで何が起きても分かるよう、まず警告バナーを出す。
(function checkBuildVersion() {
  try {
    const EXPECTED_BUILD = '375'; // ← app.jsのバージョンを上げるたびに、index.htmlのmeta build-versionと必ず揃えること
    const meta = document.querySelector('meta[name="build-version"]');
    const htmlBuild = meta ? meta.getAttribute('content') : null;
    window.__APP_BUILD = { js: EXPECTED_BUILD, html: htmlBuild }; // ヘッダーのバージョン表示用

    // キャッシュ回避つきで最新版のindex.htmlを取り直す。
    // iOSホーム画面Webアプリは古いindex.htmlを保持し続けることがあり、
    // 開き直しても直らないため、URLにビルド番号を付けて別URLとして読み直す。
    const reloadFresh = (targetBuild) => {
      try {
        const url = new URL(location.href);
        url.searchParams.set('v', targetBuild || EXPECTED_BUILD);
        url.searchParams.set('t', String(Date.now()));
        location.replace(url.toString());
      } catch (e) { location.reload(); }
    };
    const triedKey = 'pv_build_reload_' + (htmlBuild || '?') + '_' + EXPECTED_BUILD;
    let alreadyTried = false;
    try { alreadyTried = sessionStorage.getItem(triedKey) === '1'; } catch (e) {}

    if (htmlBuild !== EXPECTED_BUILD) {
      if (!alreadyTried) {
        // まず自動で1回だけ最新版を取り直す（無限ループ防止に試行済みを記録）
        try { sessionStorage.setItem(triedKey, '1'); } catch (e) {}
        reloadFresh(EXPECTED_BUILD);
        return;
      }
      // 自動で直らなかった時だけ、1タップで直せる帯を出す
      const banner = document.createElement('div');
      banner.style.cssText = 'position:fixed; top:0; left:0; right:0; z-index:99999; background:#B23A2E; color:#fff; padding:10px 14px; font-size:13px; text-align:center; font-family:sans-serif; line-height:1.5;';
      const msg = document.createElement('span');
      msg.textContent = '新しいバージョンがあります。';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = '再読み込み';
      btn.style.cssText = 'margin-left:10px; padding:4px 14px; border:1px solid #fff; border-radius:999px; background:#fff; color:#B23A2E; font-size:13px; font-weight:700;';
      btn.addEventListener('click', () => reloadFresh(EXPECTED_BUILD));
      banner.append(msg, btn);
      const show = () => { if (document.body && !banner.isConnected) document.body.prepend(banner); };
      document.addEventListener('DOMContentLoaded', show);
      show();
      return;
    }

    // HTMLとJSが揃っていても、両方とも古いキャッシュの組み合わせがあり得る。
    // 起動時に1回だけ最新版のビルド番号を確認し、新しければ自動で取り直す。
    const checkKey = 'pv_build_checked';
    let checked = false;
    try { checked = sessionStorage.getItem(checkKey) === '1'; } catch (e) {}
    if (!checked && window.fetch) {
      try { sessionStorage.setItem(checkKey, '1'); } catch (e) {}
      window.fetch('index.html?check=' + Date.now(), { cache: 'no-store' })
        .then(r => (r.ok ? r.text() : ''))
        .then(text => {
          const m = text.match(/<meta name="build-version" content="([^"]+)">/);
          if (m && m[1] !== htmlBuild) reloadFresh(m[1]);
        })
        .catch(() => { /* オフライン時はそのまま使う */ });
    }
  } catch (e) { /* 検知処理自体が失敗しても、本体の動作は止めない */ }
})();


// ドーナツが描かれる動きに合わせて正解数をカウントアップする
function animateScoreDonut(container) {
  if (!container) return;
  const el = container.querySelector('.score-count');
  if (!el) return;
  const target = parseInt(el.dataset.score, 10) || 0;
  const dur = 900, t0 = performance.now();
  const step = now => {
    const p = Math.min(1, (now - t0) / dur);
    el.textContent = String(Math.round(target * (1 - Math.pow(1 - p, 3))));
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// ===================== SVGアイコン（絵文字ボタンの置き換え） =====================
// index.html冒頭のスプライト（#ic-*）を参照する。色はcurrentColorで配色は従来どおり。
// スコア画面のドーナツ（正解数 / 問題数）: abceed実画面に寄せる
// グラフ色・評価メッセージ・紙吹雪はabceed本家実測に合わせる（2026-12-28、10問単位で確認）
// 80%以上=緑（90%以上Fantastic!／80%以上Good Job!、紙吹雪あり）、40%以上80%未満=黄Not Bad!、40%未満=赤Try a bit more!
function scoreDonutHtml(score, total) {
  const R = 84, C = 2 * Math.PI * R;
  const frac = total ? score / total : 0;
  const color = frac >= 0.8 ? '#00bfa6' : frac >= 0.4 ? '#f5b301' : '#e53935';
  const msg = frac >= 0.9 ? 'Fantastic!' : frac >= 0.8 ? 'Good Job!'
    : frac >= 0.4 ? 'Not Bad!' : 'Try a bit more!';
  let confetti = '';
  if (total > 0 && frac >= 0.8) {
    const colors = ['#00bfa6', '#f5b301', '#e53935', '#f28c00', '#7e57c2'];
    confetti = '<div class="confetti" aria-hidden="true">' + Array.from({ length: 40 }, (_, i) =>
      `<span style="left:${(i * 37) % 100}%;background:${colors[i % colors.length]};animation-delay:${(i % 10) * 0.12}s;transform:rotate(${(i * 53) % 360}deg)"></span>`).join('') + '</div>';
  }
  return confetti + `<svg class="score-donut-svg" viewBox="0 0 200 200" role="img" aria-label="${score} / ${total}">
    <circle cx="100" cy="100" r="${R}" fill="none" stroke="#e3e3e8" stroke-width="22"/>
    ${score > 0 ? `<circle class="score-donut-arc" cx="100" cy="100" r="${R}" fill="none" stroke="${color}" stroke-width="22"
      stroke-linecap="round" stroke-dasharray="${C.toFixed(1)}"
      style="--dash-from:${C.toFixed(1)};--dash-to:${(C * (1 - frac)).toFixed(1)}"
      transform="rotate(-90 100 100)"/>` : ''}
    <text class="score-donut-num" x="100" y="114" text-anchor="middle"><tspan class="score-count" data-score="${score}">0</tspan><tspan class="score-donut-den"> / ${total}</tspan></text></svg>
    <div class="score-msg">${msg}</div>`;
}
const icon = (name, cls) => `<svg class="ic${cls ? ' ' + cls : ''}" aria-hidden="true" focusable="false"><use href="#ic-${name}"></use></svg>`;
const speakBtnHtml = (text, cls) => `<button class="speak-btn${cls ? ' ' + cls : ''}" type="button" data-text="${escAttr(text)}" aria-label="読み上げ">${icon('speaker')}</button>`;

// ===================== ピンチ拡大の無効化（スクロールは維持） =====================
// iOS Safariはviewportのuser-scalable=noを無視することがあるため、
// gesturestartと2本指touchmoveも止める。1本指のスクロールには影響しない。
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('touchmove', e => {
  if (e.touches.length > 1) e.preventDefault();
}, { passive: false });

// ===================== ストレージキー =====================
const LS = {
  MY_WORDS: 'pv_my_words',
  WEAK: 'pv_weak',          // { "verb": {level:'hint'|'choice'|'wrong', streak:0} }
  LOG: 'pv_daily_log',      // { "2026-08-15": {solved:10, correct:8} }
  SRS: 'pv_srs',            // { "verb": {interval:N, dueDate:'YYYY-MM-DD', reps:N} }
  CUSTOM_GROUPS: 'pv_custom_groups',       // { [customGroupId]: {label, note} } ユーザーが自分で作った使い分けグループ
  GROUP_NOTE_EXTRA: 'pv_group_note_extra', // { [groupId]: "追記文" } 既存グループの解説文への手動追記
  EXTRA_WORD_GROUPS: 'pv_extra_word_groups', // { [no]: [groupId, ...] } 402語の組み込みデータに後から追加されたグループ所属
  GROUP_NOTE_BASE_OVERRIDE: 'pv_group_note_base_override', // { [groupId]: "上書きされた基本解説文" } 組み込みグループ(GROUP_INFO)の基本解説文を書き換えた場合の上書き値。全ユーザー共有(customGroups等と同様)。
  MY_DICT: 'pv_my_dict', // [{ japanese, english, example, exampleJa, note }] 句動詞とは別の日本語→英語単語帳
  ANSWER_LOG: 'pv_answer_log', // { "2026-08-15": [{m, v, k, ok, s, t}, ...] } 日別の個別問題履歴（t=回答時刻、build 365から）
};

// Firebase接続の使い回し用（宣言はファイル先頭で行う。
// 以前はランキング機能のセクションで宣言していたが、Cloud TTS初期化処理が
// ページ読み込み時にこれより先にinitFirebase()を呼ぶため、
// 「宣言前に変数へアクセスした」エラーで以降の処理が全て止まる不具合があった）
let fbDB = null;
let fbAuthWatchStarted = false;

function loadJSON(key, fallback) {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
  catch (e) { return fallback; }
}
function saveJSON(key, val) { localStorage.setItem(key, JSON.stringify(val)); }

// build 342: abceed単語の末尾記号等を除去（hype.→hype 等24件）したため、
// 旧キーで保存された学習記録（進捗・作文・?マーク）を新キーへ引き継ぐ。
const ABCEED_RENAMES = {
    // build 362: 断片だった定型表現の見出しを完結形へ
    'center': 'self-centered', // build 363
    "they belong... to me?": "they belong to me?",
    "yeah, i dropped by to bring some food and to check up on her, and...": "yeah, i dropped by to bring some food and to check up on her.",
    "-oh. - what brings you here?": "oh. what brings you here?",
    "-don't take it out on me. -let's meet up about 9:00.": "don't take it out on me. let's meet up about 9:00.",
    "…it dispenses the chemicals, and the parasite will be immobilized.": "it dispenses the chemicals, and the parasite will be immobilized.",
    "pulling the trigger is a breeze…": "pulling the trigger is a breeze.",
    "how dare you… say that?": "how dare you say that?",
    "the physical damage was close to zero, but…": "the physical damage was close to zero, but he was exhausted.",
    "-who's to say? -that's so kind.": "who's to say? that's so kind.",
    'right as rain.': 'right as rain', 'side by side.': 'side by side',
    'that’s perfect.': 'that’s perfect', 'a is one thing,b is another': 'a is one thing, b is another',
    'hold (': 'hold', 'never+': 'never', 'something you need?': 'something you need',
    'please find ... attached': 'please find attached', 'put right (an error or fault):': 'put right',
    'hype.': 'hype', 'i don’t ,either': 'i don’t, either', 'once again,': 'once again',
    'do i know you?': 'do i know you', '〜only to do〜': 'only to do',
    'are you serious?': 'are you serious', 'frankly speaking,': 'frankly speaking',
    'strictly speaking,': 'strictly speaking', "let's split the bill.": "let's split the bill",
    "let's go dutch.": "let's go dutch", 'i’m at a loss for words.': 'i’m at a loss for words',
    'can i get your input?': 'can i get your input',
    'i’m gonna be brutally honest with you.': 'i’m gonna be brutally honest with you',
    'funnily enough,': 'funnily enough', '（have）got to': 'have got to',
    // build 354: 活用形・複数形を原型化（backfired→backfire等54件、うち4件は既存語へ統合）
    'measuring': 'measure',
    'discovered': 'discover',
    'ached': 'ache',
    'overseeing': 'oversee',
    'relinquished': 'relinquish',
    'compromised': 'compromise',
    'likened': 'liken',
    'backfired': 'backfire',
    'lunged': 'lunge',
    'staggered': 'stagger',
    'airlifted': 'airlift',
    'said': 'say',
    'sought': 'seek',
    'meant': 'mean',
    'fought': 'fight',
    'knelt': 'kneel',
    'contains': 'contain',
    'yields': 'yield',
    'flirting': 'flirt',
    'directions': 'direction',
    'brows': 'brow',
    'features': 'feature',
    'conservationists': 'conservationist',
    'fossils': 'fossil',
    'cyclists': 'cyclist',
    'peers': 'peer',
    'antagonists': 'antagonist',
    'glitches': 'glitch',
    'scavengers': 'scavenger',
    'inspectors': 'inspector',
    'jurisdictions': 'jurisdiction',
    'prescriptions': 'prescription',
    'participants': 'participant',
    'fixtures': 'fixture',
    'windowpanes': 'windowpane',
    'tariffs': 'tariff',
    'assertions': 'assertion',
    'breakdowns': 'breakdown',
    'provisions': 'provision',
    'adaptations': 'adaptation',
    'shortcomings': 'shortcoming',
    'defects': 'defect',
    'examinations': 'examination',
    'subordinates': 'subordinate',
    'petals': 'petal',
    'pilgrims': 'pilgrim',
    'plowed right into': 'plow right into',
    'rolled out of control': 'roll out of control',
    'popping into': 'pop into',
    'is obsessed with': 'be obsessed with',
    'secured': 'secure',
    'aspects': 'aspect',
    'pillars': 'pillar',
    'offerings': 'offering',
    // build 358: つづり切れ・つづり違いの修正（既存語があるものは統合して回数を合算）
    'perhap': 'perhaps',
    'credite': 'credit',
    'interrup': 'interrupt',
    'nowaday': 'nowadays',
    'stopove': 'stopover',
    'stacke': 'stack',
    'dedicat': 'dedicate',
    'dwind': 'dwindle',
    'vexe': 'vex',
    'a fell on deaf years': 'a fell on deaf ears',
    'compell': 'compel',
    'headquarter': 'headquarters',
    // build 359: 字幕由来の話者ラベル除去で見出しが変わった定型表現40件
    'corps': 'corpse', // build 359: corps名義でcorpseの意味・例文だった重複を統合
    "[tsubone] no, no. that's just common sense.": "no, no. that's just common sense.",
    "[narrator] in an attempt to save gon,": "in an attempt to save gon,",
    "[narrator] gon reared back for the final shattering blow.": "gon reared back for the final shattering blow.",
    "[killua] you'd better start running, you son of a bitch.": "you'd better start running, you son of a bitch.",
    "-oh. -[su-in] what brings you here?": "-oh. - what brings you here?",
    "[man] come on. who wears a watch like this these days?": "come on. who wears a watch like this these days?",
    "they were having a little get-together, huh? [laughs]": "they were having a little get-together, huh?",
    "women who take charge. [chuckles]": "women who take charge.",
    "[laughs] hey, i said i'd get us a hotel room nearby.": "hey, i said i'd get us a hotel room nearby.",
    "[man] no matter what happens, she never leaves the store unattended.": "no matter what happens, she never leaves the store unattended.",
    "[man 2] what about your attacker? was he injured at all during the attack?": "what about your attacker? was he injured at all during the attack?",
    "[knuckle] you've gotta be kidding me.": "you've gotta be kidding me.",
    "[palm] to be honest, i want to see gon as soon as possible.": "to be honest, i want to see gon as soon as possible.",
    "[netero] when indeed?": "when indeed?",
    "[narrator] the instant the king responded, netero leapt.": "the instant the king responded, netero leapt.",
    "[neferpitou] i have to kill him, no matter the cost.": "i have to kill him, no matter the cost.",
    "[morel] five wiped out. eighty-four left.": "five wiped out. eighty-four left.",
    "[narrator] by the time knuckle realized": "by the time knuckle realized",
    "[silva] i should take your stories with a grain of salt, dad.": "i should take your stories with a grain of salt, dad.",
    "[silva] would you have preferred i spared him?": "would you have preferred i spared him?",
    "[shouts] what the hell's the matter with you?": "what the hell's the matter with you?",
    "[neferpitou] because of her, the king became who he is today.": "because of her, the king became who he is today.",
    "[narrator] the truth, plain and simple.": "the truth, plain and simple.",
    "[narrator] gon needed an outlet for his rage,": "gon needed an outlet for his rage,",
    "[neferpitou] i must protect komugi at any cost.": "i must protect komugi at any cost.",
    "[narrator] for pitou, gon's words fell on deaf ears.": "for pitou, gon's words fell on deaf ears.",
    "[shoot] no. i can't pass out, not now.": "no. i can't pass out, not now.",
    "[menthuthuyoupi] one meat skewer coming right up.": "one meat skewer coming right up.",
    "[knuckle] calm down, you fool. you're gonna ruin everything.": "calm down, you fool. you're gonna ruin everything.",
    "[knuckle] please hang in there. please.": "please hang in there. please.",
    "[narrator] if he could only ask, then everything would be out in the open.": "if he could only ask, then everything would be out in the open.",
    "[narrator] as much as killua wanted to ask the question,": "as much as killua wanted to ask the question,",
    "[narrator] gon's will to fight had been set ablaze.": "gon's will to fight had been set ablaze.",
    "[narrator] pouf's unwavering devotion was both his strength and his weakness.": "pouf's unwavering devotion was both his strength and his weakness.",
    "[narrator] welfin saw flutter and slipped out of sight,": "welfin saw flutter and slipped out of sight,",
    "[killua] seriously? how in the hell did he realize that?": "seriously? how in the hell did he realize that?",
    "all about how \"attempt number two\" is really going. [chuckles]": "all about how \"attempt number two\" is really going.",
    "'-(chuckles) -my days are all planned out.": "my days are all planned out.",
    "[eleanor] i'm telling you, tahani's out to get me.": "i'm telling you, tahani's out to get me.",
    "[scoffs] pick it up if you're so horny for the environment.": "pick it up if you're so horny for the environment.",
    // build 361: 例文完結化に伴う見出し変更（like→liken、death→deathbed、定型表現の断片補完等）
    "the poison which spread when the rose came into full bloom": "the poison which spread when the rose came into full bloom was deadly.",
    "on the contrary,": "on the contrary, it made things worse.",
    "so rather than disliking you as a person,": "so rather than disliking you as a person, i just disagree with your decision.",
    "but his hopes, faint as they were,": "but his hopes, faint as they were, never disappeared.",
    "in the beginning, i only had little flashbacks of it,": "in the beginning, i only had little flashbacks of it, but they grew stronger over time.",
    "will be completely forgotten for all time.": "it will be completely forgotten for all time.",
    "is when you've flown off the handle": "the problem is when you've flown off the handle.",
    "since taking over the family business,": "since taking over the family business, he has worked every day.",
    "and the code's original owner would be killed,": "and the code's original owner would be killed if the code were transferred.",
    "lowering himself to visiting the chambers of human scum by choice.": "he was lowering himself to visiting the chambers of human scum by choice.",
    "all about how \"attempt number two\" is really going.": "tell me all about how \"attempt number two\" is really going.",
    "doesn't leak right where the seam meets the lid.": "it doesn't leak right where the seam meets the lid.",
    "the true cream of the crop,": "they are the true cream of the crop.",
    "started summarizing group chats to keep me up to date if i've kind of missed out": "it started summarizing group chats to keep me up to date if i've kind of missed out.",
    "finally saved enough to move out and get my dream apartment in the city. but what": "i finally saved enough to move out and get my dream apartment in the city. but what i didn't expect was how lonely it would feel.",
    "dead in the eye and you're like we got to go i'm a man of my word and we made": "he looked me dead in the eye, and you're like, \"we got to go. i'm a man of my word,\" and we made it happen.",
    "who is currently working with illumi to kill alluka,": "he is currently working with illumi to kill alluka.",
    "and show no hesitation to kill us all.": "they show no hesitation to kill us all.",
    "is all the way up to his face.": "it is all the way up to his face.",
    "so i guess that means, for now,": "so i guess that means, for now, we wait.",
    "the only time i'll make those pissed-lookin' clones of you": "the only time i'll make those pissed-lookin' clones of you is when you need them.",
    "so, pouf, incompetent pouf, you utter dimwit,": "so, pouf, incompetent pouf, you utter dimwit, what have you done?",
    "now, if you all can just stick with my plan and we pull it off,": "now, if you all can just stick with my plan and we pull it off, we will win.",
    "and you're not even doing it to get me to help you anymore,": "and you're not even doing it to get me to help you anymore, are you?",
    "you know the way you feel when you see a picture": "you know the way you feel when you see a picture of someone you love.",
    "disgust": "disgusting",
    "waiting for it to happen. i mean like working my butt off to be able to afford": "i'm not just waiting for it to happen. i mean, i'm working my butt off to be able to afford it.",
    "no one really talks about is the reality of starting over in your 20s. it's not": "what no one really talks about is the reality of starting over in your 20s. it's not easy.",
    "in an attempt to save gon,": "in an attempt to save gon, killua risked his own life.",
    "and selected a word that under normal conditions never would have occurred to him.": "he thought carefully and selected a word that under normal conditions never would have occurred to him.",
    "even as i wandered through the waning light,": "even as i wandered through the waning light, i kept searching for a way home.",
    "when i was little, i'd sneak in all the time with my sisters,": "when i was little, i'd sneak in all the time with my sisters, and we would hide there until dinner.",
    "speaks english with a chinese accent you want to have a strong enough command for": "even if someone speaks english with a chinese accent, you want to have a strong enough command for people to understand you easily.",
    "next time you speak out of line,": "next time you speak out of line, you will be punished.",
    "in each of the 250 regions across the world,": "in each of the 250 regions across the world, people face different challenges.",
    "when the only price is my life.": "i will pay it gladly when the only price is my life.",
    "who can't read the state of the battle.": "he is a fool who can't read the state of the battle.",
    "i promise that when i do,": "i promise that when i do, i will tell you everything.",
    "instead of taking it all the way to the dumpster.": "he left the trash by the door instead of taking it all the way to the dumpster.",
    "when there's traffic?": "why are you driving so fast when there's traffic?",
    "with others. and of course, that's easier said than done. but it also means": "we learn with others. and of course, that's easier said than done. but it also means we can support each other.",
    "stop every 5 minutes to take in the views and after a very successful first": "we would stop every 5 minutes to take in the views, and after a very successful first day, we returned to the hotel.",
    "are about to engage in a fierce battle.": "they are about to engage in a fierce battle.",
    "sensing his own fate": "sensing his own fate, he quietly accepted it.",
    "let alone live up to basic human standards.": "they cannot even take care of themselves, let alone live up to basic human standards.",
    "simple example of this could be an oxymoron such as this is terribly good": "a simple example of this could be an oxymoron such as \"terribly good.\"",
    "then in that instant…": "then, in that instant, everything changed.",
    "a species that continues to evolve for my sake.": "they are a species that continues to evolve for my sake.",
    "if you judge a book by its cover,": "if you judge a book by its cover, you might miss a great story.",
    "by the time knuckle realized": "by the time knuckle realized what had happened, it was already too late.",
    "and no matter how much he told himself to tough it out…": "no matter how much he told himself to tough it out, he could not hold on any longer.",
    "as if on cue,": "as if on cue, the door opened.",
    "but in my defense,": "but in my defense, i didn't know about it.",
    "and i would just like to quickly say,": "and i would just like to quickly say thank you to everyone.",
    "muff": "muffle",
    "relationships. the best thing to do when you're lonely is to sit with it instead": "the best thing to do when you're lonely is to sit with it instead of running from it.",
    "of driving i would say the hardest part of the drives has been trying to not": "speaking of driving, i would say the hardest part of the drives has been trying not to fall asleep.",
    "favorite countries on this trip because it is i would say less explored first of": "it is one of my favorite countries on this trip because it is, i would say, less explored.",
    "welfin began to age, and within moments,": "welfin began to age, and within moments, he looked like an old man.",
    "and can help us track down some of the parasites,": "if you join us and can help us track down some of the parasites, we'll welcome you.",
    "the subjects that you are less familiar with i want you to pay really close": "i want you to pay really close attention to the subjects that you are less familiar with.",
    "in fact, even if all three of us join him,": "in fact, even if all three of us join him, we still can't win.",
    "and turn all of them into evil spawn.": "and he will turn all of them into evil spawn.",
    "that would otherwise have been lethal,": "it was a blow that would otherwise have been lethal.",
    "breath catching in their throats at the sight before them,": "they stood with breath catching in their throats at the sight before them.",
    "not to mention, get a little bonding time with you, lady.": "not to mention, i get a little bonding time with you, lady.",
    "i can't believe they've managed to mix one million flavors together and yet somehow i": "i can't believe they've managed to mix one million flavors together and yet somehow i still love it.",
    "gets to live in a home that perfectly matches": "he gets to live in a home that perfectly matches him.",
    "like": "liken",
    "friends. but that's actually not true. you'd be surprised how many quote": "they're friends. but that's actually not true. you'd be surprised how many quote-unquote friends people have.",
    "just because he keeps me very entertained": "i like him just because he keeps me very entertained.",
    "unquote popular or famous people are actually very lonely deep down.": "many popular or famous people are actually very lonely deep down.",
    "chris being as lit as ever a lot of you guys might think that i hire chris to": "chris being as lit as ever, a lot of you guys might think that i hire chris to entertain you.",
    "thing is, if my wish is granted,": "the thing is, if my wish is granted, everything will change.",
    "choose to work against us all.": "he chose to work against us all.",
    "and hunt them all down for you.": "i will hunt them all down for you.",
    "that you are less familiar with similar to reading but as you're listening to": "topics that you are less familiar with are harder, similar to reading, but as you're listening to them, you can learn.",
    "is try to stay out of his way.": "the best thing is to try to stay out of his way.",
    "grateful for everything that's led me to this point": "i am grateful for everything that's led me to this point.",
    "he was so worn out in fact that dispersing them": "he was so worn out, in fact, that dispersing them was impossible.",
    "while running at top speed far outshines that of a cheetah.": "its speed while running at top speed far outshines that of a cheetah.",
    "all of these in a ratio of two to three to five.": "mix all of these in a ratio of two to three to five.",
    "each of these factors were equally meaningless in the eyes of the king.": "each of these factors was equally meaningless in the eyes of the king.",
    "if they're under the impression that i've come back in order to rescue the woman,": "if they're under the impression that i've come back in order to rescue the woman, they're mistaken.",
    "that is why the stronger combatants in the contest between us": "that is why the stronger combatants in the contest between us will be the ones to survive.",
    "intermediate up to the advanced level of english first of all listen to subjects": "from the intermediate up to the advanced level of english, first of all, listen to subjects that interest you.",
    "what true power is meant to be used for…": "what is true power meant to be used for?",
    "as much as killua wanted to ask the question,": "as much as killua wanted to ask the question, he couldn't bring himself to speak.",
    "so that i can feel better about helping you out.": "let me do this so that i can feel better about helping you out.",
    "when there's traffic and they think to themselves,": "when there's traffic, they think to themselves that they should have left earlier.",
    "underhand": "underhanded",
    "liberating than having full control over my own life. the funny thing about": "there's nothing more liberating than having full control over my own life.",
    "as of right now the clouds just let the mountains peek through and you can see": "as of right now, the clouds just let the mountains peek through, and you can see the valley below.",
    "death": "deathbed",
    "know, increasingly ai is encroaching on i'd say probably all of our lives um": "you know, increasingly ai is encroaching on, i'd say, probably all of our lives.",
    "create it for yourself. and to me, i love that. there's nothing more": "you have to create it for yourself. and to me, i love that. there's nothing more rewarding than that.",
    "context i was just like bro look at this video and you just looked at me in the": "for context, i was just like, 'bro, look at this video,' and you just looked me in the eyes.",
    "without increasing her chances.": "she took the risk without increasing her chances.",
    "had we been unable to combine,": "had we been unable to combine, we would have been defeated.",
    "see, your wounds, because it patched those,": "see, your wounds healed because it patched those up.",
    "because personally it's starting to creep me out.": "i want to leave, because personally it's starting to creep me out.",
    "even though we weren't related by blood.": "we were close, even though we weren't related by blood.",
    "and only to bring about order.": "he acted only to bring about order.",
    "making one's personal entry code as valuable as one's own life.": "the system works by making one's personal entry code as valuable as one's own life.",
    "or, as nen is known to intensify after death,": "or, as nen is known to intensify after death, it may have grown even stronger.",
    "figured it would cause less suspicion and make things easier for": "figured it would cause less suspicion and make things easier for us.",
    "eluding": "elude",
    "evaded": "evade",
    "redeveloped": "redevelop",
    "unforgiveable": "unforgivable",
    "compressing": "compress",
    "conceding": "concede",
    "raise eyebrow": "raise an eyebrow",
    "i never know that": "i never knew that",
    "what you talking about": "what are you talking about",
    "what get you into": "what got you into",
    "makes it a rule to": "make it a rule to",
    "discourage me from ing": "discourage me from doing",
    "do it now. spare no haste.": "do it now. make haste.",
    "keep me on my toes, aren't you?": "keeping me on my toes, aren't you?",
    "an emphasis on": "put an emphasis on",
    "desire for sleep": "desire for",
    "plow right into": "plow into",
    "do catch a cold": "catch a cold",
    "fumble over the word": "fumble over",
    "to sit around and do nothing": "sit around",
    "a newer crop of": "a new crop of",
    "you have a drinking problem": "a drinking problem",
    "get in on the ground level": "get in on the ground floor",
    "with their lives": "with one's life",
    "the end of the rainbow": "the pot of gold at the end of the rainbow",
};
// build 366: RENAMESはanswerLogの旧キー照合（answerLogAggregate）でも使うため外に出した
(function migrateAbceedRenames() {
  const RENAMES = ABCEED_RENAMES;
  try {
    const prog = loadJSON('abceed_progress', {});
    let changed = false;
    for (const [oldK, newK] of Object.entries(RENAMES)) {
      if (!prog[oldK]) continue;
      const o = prog[oldK], t = prog[newK] || (prog[newK] = { ok: 0, ng: 0, streak: 0 });
      t.ok = (t.ok || 0) + (o.ok || 0); t.ng = (t.ng || 0) + (o.ng || 0);
      t.streak = Math.max(t.streak || 0, o.streak || 0);
      if (o.dueDate && (!t.dueDate || o.dueDate < t.dueDate)) t.dueDate = o.dueDate;
      if (o.intervalDays && !t.intervalDays) t.intervalDays = o.intervalDays;
      delete prog[oldK]; changed = true;
    }
    if (changed) saveJSON('abceed_progress', prog);
    const own = loadJSON('pv_own_sentences', {});
    changed = false;
    for (const [oldK, newK] of Object.entries(RENAMES)) {
      const ok = 'abceed:' + oldK, nk = 'abceed:' + newK;
      if (own[ok] && !own[nk]) { own[nk] = own[ok]; delete own[ok]; changed = true; }
    }
    if (changed) saveJSON('pv_own_sentences', own);
    const marks = loadJSON('pv_study_question_marks', {});
    changed = false;
    for (const k of Object.keys(marks)) {
      for (const [oldK, newK] of Object.entries(RENAMES)) {
        if (k.endsWith(':' + oldK)) { marks[k.slice(0, -oldK.length) + newK] = marks[k]; delete marks[k]; changed = true; break; }
      }
    }
    if (changed) saveJSON('pv_study_question_marks', marks);
  } catch (e) {}
})();

// ===================== 重複語の統合先（build 358） =====================
// 消した側のキー → 残した側のキー（n=句動詞、i=熟語、abceed:=単語）。
// 意味が違う組（get into / go into / call on / stand by の「A」付きなど）は統合しない。
const DUP_KEEP = {
  "i185": 'n3',
  "i168": 'n28',
  "i145": 'n34',
  "i171": 'n58',
  "i167": 'n81',
  "i170": 'n125',
  "i184": 'n140',
  "i211": 'n142',
  "i204": 'n149',
  "i144": 'n231',
  "i186": 'n233',
  "i166": 'n235',
  "i154": 'n266',
  "i174": 'n279',
  "i206": 'n336',
  "i214": 'n349',
  "abceed:along with": 'i71',
  "abceed:apart from": 'i72',
  "abceed:regardless of": 'i88',
  "abceed:as well as": 'i92',
  "abceed:in search of": 'i120',
  "abceed:on behalf of": 'i125',
  "abceed:lead to": 'i180',
  "abceed:recover from": 'i193',
  "abceed:refrain from": 'i196',
  "abceed:rather than": 'i325',
  "abceed:at the expence of a": 'i95',
  "abceed:call a back": 'n88',
  "abceed:go out (with)": 'n129',
};
function dupAliasKey(k) { return DUP_KEEP[k] || k; }

// ===================== データ統合 =====================
function myWords() { return loadJSON(LS.MY_WORDS, []); }
function allWords() {
  const mine = myWords().map((w, i) => {
    // ステージが無いマイ単語は Stage 9 として扱う（範囲「Stage 9」の出題や辞書の絞り込みに含まれる。表示は「マイ単語」「MY」のまま）
    const o = { ...w, stage: 9, no: 'M' + (i + 1), mine: true };
    // 頻度・ほかによく使う言い方・頻度の理由は、本人が入力した値を優先し、無ければ my-chunks.js の句動詞名対応データで補う
    const x = typeof MY_CHUNK_DATA !== 'undefined' ? MY_CHUNK_DATA[baseForm(o.verb || '').toLowerCase().trim()] : null;
    if (x) { for (const k of ['freq', 'alt', 'freqWhy']) if (!o[k] && x[k]) o[k] = x[k]; }
    return o;
  });
  return PV_DATA.concat(mine);
}
// 単語が属する使い分けグループのidを配列で返す。
// - groups配列（新形式）、旧形式の単一group文字列（後方互換）の両方に対応
// - 402語の組み込みデータについては、後からAI検索などで追加された
//   「追加グループ」（LS.EXTRA_WORD_GROUPS、noをキーに保持）も合算する
function wordGroups(w) {
  const base = Array.isArray(w.groups) ? w.groups.slice() : (w.group ? [w.group] : []);
  if (w.no && typeof w.no !== 'undefined') {
    const extra = loadJSON(LS.EXTRA_WORD_GROUPS, {});
    const extraForWord = extra[w.no];
    if (Array.isArray(extraForWord)) {
      extraForWord.forEach(g => { if (!base.includes(g)) base.push(g); });
    }
  }
  return base;
}
function baseForm(verb) {
  return verb.replace(/\s*\*\d+.*$/, '').replace(/\s*\(\d+\)\s*$/, '').trim();
}
// 同じ表記で意味違いの語（例: put on / put on*2）を正しく区別するための一意キー。
// 組み込み402語は一意な no を使う。マイ単語（no が不安定なので）は表記ベースにフォールバック。
function wordKey(w) {
  if (!w) return '';
  return (typeof w.no === 'number') ? 'n' + w.no : 'v' + baseForm(w.verb);
}
// 句動詞のパーティクル（2語目）。例: pull off → "off"
function particleOf(w) {
  const parts = baseForm(w.verb).toLowerCase().split(' ');
  return parts.length > 1 ? parts[1] : '';
}
function findWordByKey(key) {
  if (!key) return null;
  return allWords().find(w => wordKey(w) === key) || null;
}

// ===================== 活用対応の穴埋め =====================
const IRREGULAR = {
  be:'am is are was were been being', blow:'blew blown blowing',
  break:'broke broken breaking', bring:'brought bringing', build:'built building',
  buy:'bought buying', catch:'caught catching', come:'came coming', cut:'cutting',
  deal:'dealt dealing', dig:'dug digging', dive:'dove dived diving', do:'did done doing',
  draw:'drew drawn drawing', drag:'dragged dragging', drop:'dropped dropping',
  eat:'ate eaten eating', fall:'fell fallen falling', feel:'felt feeling',
  fill:'filled filling', find:'found finding', fit:'fitting', get:'got gotten getting',
  give:'gave given giving', go:'went gone goes going', grow:'grew grown growing',
  hang:'hung hanging',
  have:'had has having', hear:'heard hearing', hit:'hitting', hold:'held holding',
  hook:'hooked hooking', keep:'kept keeping', kick:'kicked kicking',
  know:'knew known knowing', lay:'laid laying', leave:'left leaving', let:'letting',
  line:'lined lining', make:'made making', meet:'met meeting', pay:'paid paying',
  put:'putting', read:'reading', ride:'rode ridden riding', run:'ran running',
  say:'said saying', mean:'meant meaning', see:'saw seen seeing', sell:'sold selling', send:'sent sending',
  set:'setting', shut:'shutting', sink:'sank sunk sinking', sit:'sat sitting',
  sneak:'snuck sneaked sneaking', speak:'spoke spoken speaking', spend:'spent spending',
  stand:'stood standing', stick:'stuck sticking', strike:'struck striking',
  sweep:'swept sweeping', take:'took taken taking', teach:'taught teaching',
  tell:'told telling', think:'thought thinking', throw:'threw thrown throwing',
  try:'tried tries trying',
  mistake:'mistook mistaken mistaking',
  wear:'wore worn wearing', win:'won winning', wind:'wound winding',
  write:'wrote written writing',
  // 過去形・過去分詞が語幹と大きく違う動詞（マイ単語の例文が torn などの形でも空欄化できるようにする）
  bear:'bore borne bearing',
  become:'became becoming',
  begin:'began begun beginning',
  bind:'bound binding',
  bleed:'bled bleeding',
  choose:'chose chosen choosing',
  cling:'clung clinging',
  creep:'crept creeping',
  drink:'drank drunk drinking',
  drive:'drove driven driving',
  feed:'fed feeding',
  fight:'fought fighting',
  fling:'flung flinging',
  fly:'flew flown flying',
  forget:'forgot forgotten forgetting',
  forgive:'forgave forgiven forgiving',
  freeze:'froze frozen freezing',
  grind:'ground grinding',
  kneel:'knelt kneeling',
  lead:'led leading',
  lie:'lay lain lying',
  overcome:'overcame overcoming',
  ring:'rang rung ringing',
  rise:'rose risen rising',
  seek:'sought seeking',
  shake:'shook shaken shaking',
  shrink:'shrank shrunk shrinking',
  sing:'sang sung singing',
  sleep:'slept sleeping',
  sling:'slung slinging',
  spit:'spat spitting',
  spring:'sprang sprung springing',
  steal:'stole stolen stealing',
  string:'strung stringing',
  swear:'swore sworn swearing',
  swim:'swam swum swimming',
  swing:'swung swinging',
  tear:'tore torn tearing',
  undergo:'underwent undergone undergoing',
  understand:'understood understanding',
  wake:'woke woken waking',
  weep:'wept weeping',
  withdraw:'withdrew withdrawn withdrawing',
  wring:'wrung wringing',
};
function esc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
function headPattern(head) {
  const forms = new Set([head, ...(IRREGULAR[head] || '').split(' ').filter(Boolean)]);
  const stem = head.length > 3 ? head.slice(0, -1) : head;
  const alts = [...forms].sort((a, b) => b.length - a.length).map(esc);
  return '(?:' + alts.join('|') + '|' + esc(stem) + "\\w*)";
}
function findObjectInSentence(sentence, verb) {
  if (!sentence) return null;
  const parts = baseForm(verb).split(' ');
  const head = parts[0], tail = parts.slice(1);
  if (!tail.length) return null;
  const headPat = headPattern(head.toLowerCase());
  const tailPat = tail.map(esc).join('\\s+');
  const pat = '\\b(' + headPat + ')((?:\\s+\\w+){1,3})?\\s+(' + tailPat + ')\\b';
  const re = new RegExp(pat, 'i');
  const m = sentence.match(re);
  if (!m || !m[2] || !m[2].trim()) return null;
  return m[2].trim();
}
function structureHtml(verb, ex1, ex2) {
  const base = baseForm(verb);
  const parts = base.split(' ');
  if (parts.length < 2) return '';
  const head = parts[0], tail = parts.slice(1).join(' ');
  const obj = findObjectInSentence(ex2, verb) || findObjectInSentence(ex1, verb);
  if (!obj) return '';
  return `<div class="dd-structure">構文：<b>${escHtml(head)} ${escHtml(obj)} ${escHtml(tail)}</b>　／　<b>${escHtml(base)} ${escHtml(obj)}</b></div>`;
}

function blankSentence(sentence, verb) {
  if (!sentence) return null;
  const parts = baseForm(verb).split(' ');
  const head = parts[0], tail = parts.slice(1);
  const headPat = headPattern(head.toLowerCase());
  let pat;
  if (tail.length) {
    // one's は所有格（my/his/their など）に一致させる
    const tailPat = tail.map(t => /^one['’]s$/i.test(t) ? '(?:my|your|his|her|its|our|their)' : esc(t)).join('\\s+');
    pat = '\\b(' + headPat + ')((?:\\s+\\w+){0,3})?\\s+(' + tailPat + ')\\b';
  } else {
    pat = '\\b(' + headPat + ')\\b';
  }
  const re = new RegExp(pat, 'i');
  const m = sentence.match(re);
  if (!m) return null;
  const start = m.index, end = start + m[0].length;
  const marks = n => Array(n).fill('(?)').join(' ');
  let inner;
  const middle = (tail.length && m[2]) ? m[2].trim() : '';
  if (middle) {
    // 動詞と前置詞の間に目的語が挟まる場合：目的語はそのまま見せ、動詞部分だけ空欄にする
    inner = '<b>' + marks(1) + '</b> ' + middle + ' <b>' + marks(tail.length) + '</b>';
  } else {
    inner = '<b>' + marks(parts.length) + '</b>';
  }
  return sentence.slice(0, start) + inner + sentence.slice(end);
}

// 句動詞クイズ用のチャンク（例: pull off a deal）。データが無い語（マイ単語など）は従来どおり例文で出題する。
function pvChunkOf(w) {
  if (w.mine) {
    // マイ単語は端末ごとのデータなので、番号ではなく句動詞名（小文字）で対応づける
    if (typeof MY_CHUNK_DATA === 'undefined') return null;
    return MY_CHUNK_DATA[baseForm(w.verb).toLowerCase().trim()] || null;
  }
  if (typeof PV_CHUNK_DATA === 'undefined') return null;
  return PV_CHUNK_DATA[String(w.no)] || null;
}
// チャンクの中の句動詞（動詞部分と前置詞・副詞部分。間に目的語が入る場合は両方）を強調して返す
function highlightVerbInChunk(chunk, verb) {
  const parts = baseForm(verb).split(' ');
  const head = parts[0], tail = parts.slice(1);
  const headPat = headPattern(head.toLowerCase());
  const pat = tail.length
    ? '\\b(' + headPat + ')((?:\\s+\\w+){0,3})?\\s+(' + tail.map(esc).join('\\s+') + ')\\b'
    : '\\b(' + headPat + ')\\b';
  const m = chunk.match(new RegExp(pat, 'i'));
  if (!m) return null;
  const start = m.index, end = start + m[0].length;
  let inner;
  const middle = (tail.length && m[2]) ? m[2].trim() : '';
  if (middle) inner = '<b class="hl">' + escHtml(m[1]) + '</b> ' + escHtml(middle) + ' <b class="hl">' + escHtml(m[3]) + '</b>';
  else inner = '<b class="hl">' + escHtml(m[0]) + '</b>';
  return escHtml(chunk.slice(0, start)) + inner + escHtml(chunk.slice(end));
}

// 例文中の対象語（単語・句動詞・熟語。活用形や分離型 turn it on 含む）を
// abceed単語クイズと同じオレンジ（.abq-hl）で強調して返す。見つからなければそのまま。
function highlightExampleHtml(word, ex) {
  if (!ex) return '';
  const raw = baseForm(String(word || '')).trim();
  if (!raw) return escHtml(ex);
  // (have) got to のような括弧付きは、括弧の中身あり／なし両方を試す
  const variants = [raw.replace(/[()（）]/g, ' ').replace(/\s+/g, ' ').trim(), raw];
  const noParen = raw.replace(/[(（][^)）]*[)）]/g, ' ').replace(/\s+/g, ' ').trim();
  if (noParen && !variants.includes(noParen)) variants.push(noParen);
  for (const v of variants) {
    const html = matchTargetPhrase(v, ex);
    if (html) return html;
  }
  return escHtml(ex);
}
function verbFormsOf(base) {
  const forms = new Set([base, ...(IRREGULAR[base] || '').split(' ').filter(Boolean)]);
  forms.add(base + 's'); forms.add(base + 'es'); forms.add(base + 'd');
  forms.add(base + 'ed'); forms.add(base + 'ing');
  if (base.endsWith('e')) forms.add(base.slice(0, -1) + 'ing');
  if (base.endsWith('y')) { forms.add(base.slice(0, -1) + 'ies'); forms.add(base.slice(0, -1) + 'ied'); }
  // drop→dropped / stop→stopped のような子音重ね
  if (/[^aeiou][aeiou][^aeiouwxy]$/.test(base)) {
    const doubled = base + base.slice(-1);
    forms.add(doubled + 'ed'); forms.add(doubled + 'ing');
  }
  return [...forms].sort((a, b) => b.length - a.length);
}
function matchTargetPhrase(phrase, ex) {
  const tokens = phrase.split(/[\s,]+/)
    .map(p => p.replace(/^[~〜]+|[~〜]+$/g, '').replace(/[.?!;:+\u2026]+$/, '').replace(/SV$/, ''))
    .filter(Boolean);
  // A/Bは大文字のときだけプレースホルダ（小文字 a は冠詞なので対象語の一部。
  // 例: pay a visit to の a までオレンジにする）。文頭の A でも、次が動詞でなければ
  // 冠詞（A great majority of など）として扱う。
  const isPlaceholder = (p, i) => {
    // 例文に something がそのまま出てくるなら対象語の一部（something is off など）
    if (/^something$/i.test(p) && /\bsomething\b/i.test(ex)) return false;
    if (/^[AB](?:['’]s)?$/.test(p)) {
      if (p === 'A' && i === 0) {
        const next = (tokens[1] || '').toLowerCase();
        if (!/^(be|is|are|was|were|has|have|had|do|does|did|fell|go|goes|come|comes|get|gets|make|makes|take|takes)$/.test(next)) return false;
      }
      return true;
    }
    // 熟語末尾の do/doing/ing は動詞のプレースホルダ（cannot help doing など）
    if (i > 0 && i === tokens.length - 1 && /^(do|doing|ing)$/i.test(p)) return true;
    // 日本語のプレースホルダ（（人）など）だけ読み飛ばす。I’m のような ’ は対象語の一部
    return /^(~|〜|someone|something|one['’]s|oneself|SV|V|\.\.\.|…)$/i.test(p) || /[぀-ヿ一-鿿]/.test(p);
  };
  const real = tokens.filter((p, i) => !isPlaceholder(p, i));
  if (!real.length) return null;
  if (real.length === 1 && tokens.length === 1) {
    // 単語1つ（abceed単語など）: 活用形を含めて探す
    const base = real[0].toLowerCase();
    if (!/^[a-z][a-z'-]*$/.test(base)) return null;
    const re = new RegExp('\\b(' + verbFormsOf(base).map(esc).join('|') + ')\\b', 'i');
    // 登録が途中で切れた語（dedicat / interrup など）は語幹で拾う
    const m = ex.match(re) || (base.length >= 4 &&
      ex.match(new RegExp('\\b(' + esc(base.slice(0, -1)) + "[a-z']*)\\b", 'i')));
    if (!m) return null;
    return escHtml(ex.slice(0, m.index)) + '<span class="abq-hl">' + escHtml(m[0]) + '</span>' +
      escHtml(ex.slice(m.index + m[0].length));
  }
  // 句動詞・熟語: 先頭語は活用形対応、残りはそのまま。A/B/（人）等の
  // プレースホルダは任意の語として読み飛ばす。まず密着形（turn on）、
  // 次に分離形（turn it on）の順に探す。
  const head = real[0].toLowerCase();
  const headPat = /^[a-z][a-z'-]*$/.test(head)
    ? '(?:' + verbFormsOf(head).map(esc).join('|') +
      (head === 'be' ? "|[A-Za-z]+'(?:s|m|re)" : '') + ')'
    : esc(real[0]);
  // 途中の動詞も活用形対応（I never know that → knew）。機能語はそのまま
  const FUNC = /^(a|an|the|to|of|in|on|for|with|as|at|by|from|into|over|under|after|before|than|that|this|it|its|is|are|was|were|be|been|not|no|so|such|what|when|where|which|who|how|all|any|one|two)$/i;
  const partPats = real.map((p, i) => {
    if (i === 0) return '(' + headPat + ')';
    const low = p.toLowerCase();
    return '(' + (/^[a-z][a-z'-]*$/.test(low) && !FUNC.test(low)
      ? '(?:' + verbFormsOf(low).map(esc).join('|') + ')' : esc(p)) + ')';
  });
  for (const gap of ['[\\s,]+', "(?:[\\s,]+[\\w'.]+){0,5}?[\\s,]+"]) {
    const re = new RegExp('\\b' + partPats.join(gap) + '\\b', 'i');
    const m = ex.match(re);
    if (!m) continue;
    // 捕捉した各部分をオレンジにし、間の語（目的語など）はそのまま。
    // 部分同士が空白だけでつながっている所は、空白も含めて連続したオレンジにする
    let html = escHtml(ex.slice(0, m.index));
    let pos = m.index;
    const whole = m[0];
    let searchFrom = 0;
    let hlOpen = false;
    for (let i = 1; i < m.length; i++) {
      const at = whole.toLowerCase().indexOf(m[i].toLowerCase(), searchFrom);
      if (at < 0) continue;
      const between = whole.slice(searchFrom, at);
      if (hlOpen && /^[\s,]+$/.test(between)) {
        html += escHtml(between) + escHtml(whole.slice(at, at + m[i].length));
      } else {
        if (hlOpen) html += '</span>';
        html += escHtml(between) +
          '<span class="abq-hl">' + escHtml(whole.slice(at, at + m[i].length));
        hlOpen = true;
      }
      searchFrom = at + m[i].length;
    }
    if (hlOpen) html += '</span>';
    html += escHtml(whole.slice(searchFrom)) + escHtml(ex.slice(pos + whole.length));
    return html;
  }
  return null;
}

// ===================== クイズエンジン =====================
let quizState = null;

function buildQuiz(stageFilter, count, weakOn, srsOn, newOn, freq, particle) {
  const words = allWords();
  const weak = loadJSON(LS.WEAK, {});
  const weakKeys = Object.keys(weak);
  const isWeak = w => weakKeys.includes(wordKey(w));
  const isDue = w => { const s = srsScore(wordKey(w)); return s !== null && s <= 0; };
  const isNew = w => isNewWord(wordKey(w));

  let pool = stageFilter ? words.filter(w => w.stage === stageFilter) : words.slice();
  if (freq && freq !== 'all') pool = pool.filter(w => w.freq === freq);
  if (particle && particle !== 'all') pool = pool.filter(w => particleOf(w) === particle);

  // 苦手語・復習・未学習のいずれかがONなら、チェックした条件の語だけから100%出題する（優先度の概念なし）
  // 「未学習」ボタン単独のときは絞り込まず、解答回数が少ない語から順に出す（0回の語が先、足りなければ1回、2回…）
  const fewestFirst = newOn && !weakOn && !srsOn;
  const anyFilterOn = (weakOn || srsOn || newOn) && !fewestFirst;
  if (anyFilterOn) {
    pool = pool.filter(w => (weakOn && isWeak(w)) || (srsOn && isDue(w)) || (newOn && isNew(w)));
  }

  shuffle(pool);
  if (fewestFirst) {
    const ansAll = loadJSON(LS_ANSWERED, {});
    pool.sort((x, y) => attemptsOf(ansAll, wordKey(x)) - attemptsOf(ansAll, wordKey(y))); // 同じ回数の中は、シャッフルした順のまま
  }
  // 苦手語モードだけは、最後に解答した日時が古い語を優先して出題する
  // （長く放置している苦手語ほど忘れているはずなので、そちらを優先的に復習させる）
  if (weakOn) {
    const answered = loadJSON(LS_ANSWERED, {});
    pool.sort((a, b) => (answered[wordKey(a)]?.lastAt || 0) - (answered[wordKey(b)]?.lastAt || 0));
  }
  let picks = pool.slice(0, count);
  if (weakOn) shuffle(picks); // 出題内容は古い順に選ぶが、出す順番自体はランダムにする
  if (!fewestFirst) picks = declusterByGroup(picks); // 回数順のときは、並びを崩さない

  return makeQuestions(picks, words);
}

// picks（語の配列）から実際の問題オブジェクトを組み立てる（通常・ミックス・鬼門で共用）
function makeQuestions(picks, words) {
  const allVerbs = [...new Set(words.map(w => baseForm(w.verb)))];
  const questions = [];
  for (const w of picks) {
    const verb = baseForm(w.verb);
    let blanked = blankSentence(w.ex1, w.verb) ? { html: blankSentence(w.ex1, w.verb), full: w.ex1, ja: w.ja1, usedEx: 1 } : null;
    if (!blanked && blankSentence(w.ex2, w.verb)) blanked = { html: blankSentence(w.ex2, w.verb), full: w.ex2, ja: w.ja2, usedEx: 2 };
    // 自分の例文（確認済みのもの）を、半分の確率で出題に使う
    const own = ownSentFor(wordKey(w));
    let useOwn = false;
    if (own && own.ok && blankSentence(own.text, w.verb) && Math.random() < 0.5) {
      blanked = { html: blankSentence(own.text, w.verb), full: own.text, ja: '（あなたの例文）' + (w.meaning || ''), usedEx: 0 };
      useOwn = true;
    }
    if (!blanked) continue;

    const head = verb.split(' ')[0].toLowerCase();
    const wordCount = verb.split(' ').length;
    const sameCount = v => v.split(' ').length === wordCount;
    const sameHeadSameCount = allVerbs.filter(v => v !== verb && sameCount(v) && v.toLowerCase().startsWith(head + ' '));
    const otherSameCount = allVerbs.filter(v => v !== verb && sameCount(v) && !sameHeadSameCount.includes(v));
    const fallbackAny = allVerbs.filter(v => v !== verb && !sameCount(v));
    shuffle(sameHeadSameCount); shuffle(otherSameCount); shuffle(fallbackAny);
    const distractors = sameHeadSameCount.concat(otherSameCount).concat(fallbackAny).slice(0, 3);
    const choices = shuffle(distractors.concat([verb]));

    // 逆方向モード（英語→日本語）用の意味の4択
    const otherMeanings = words.filter(w2 => w2 !== w && w2.meaning && w2.meaning !== w.meaning);
    shuffle(otherMeanings);
    const meaningDistractors = otherMeanings.slice(0, 3).map(w2 => w2.meaning);
    const meaningChoices = shuffle(meaningDistractors.concat([w.meaning]));

    // チャンク出題（通常＝空欄に入れる／逆方向＝日本語訳の4択）。取得・空欄化・強調のどれかが失敗したら従来の形に戻す
    let chunk = null;
    const pc = pvChunkOf(w);
    if (pc) {
      const blank = blankSentence(pc.chunk, w.verb), hl = highlightVerbInChunk(pc.chunk, w.verb);
      if (blank && hl) {
        const enOf = {};
        if (pc.wrongEn) pc.wrong.forEach((jaText, i) => { if (pc.wrongEn[i]) enOf[jaText] = pc.wrongEn[i]; });
        chunk = { blankHtml: blank, hlHtml: hl, en: pc.chunk, ja: pc.ja, choices: shuffle([pc.ja, ...pc.wrong.slice(0, 3)]), enOf };
      }
    }

    if (useOwn) chunk = null; // 自分の例文で出すときは、チャンクではなくその文を問題にする
    questions.push({
      word: w, answer: verb, questionHtml: blanked.html, full: blanked.full, ja: blanked.ja, usedEx: blanked.usedEx,
      chunk,
      exHl: chunk ? null : highlightVerbInChunk(blanked.full, w.verb), // チャンクが無い語は、逆方向で例文そのものを問題として出す
      meaning: w.meaning, def: w.def, note: w.note, choices, meaningChoices,
      resolved: false, method: null, // 'first' | 'hint' | 'choice' | 'wrong'
      hintShown: false,
    });
  }
  return questions;
}

// ===================== 鬼門（未正解・繰り返し誤答）と卒業 =====================
// 鬼門の定義: ①一度も正解していないのに2回以上間違えた語 ②今3回以上連続で間違えている語。
// 一度鬼門に入った語は「セッションをまたいで2回連続正解」するまで鬼門のまま追跡し、達成したら卒業。
// 追跡状態は pv_kimon に { key: {streak: 連続正解数} } で持つ（端末ローカル）。
const LS_KIMON = 'pv_kimon';
function kimonPredicate(rec) {
  if (!rec) return false;
  return (rec.ok === 0 && (rec.totalNg || 0) >= 2) || (rec.ng || 0) >= 3;
}
function loadKimon() { return loadJSON(LS_KIMON, {}); }
function saveKimon(k) { saveJSON(LS_KIMON, k); }
// 条件を満たした語を鬼門として新規登録する（追跡中の語はそのまま）。登録済みマップを返す
function syncKimonRegistry() {
  const answered = loadJSON(LS_ANSWERED, {});
  const kimon = loadKimon();
  let changed = false;
  Object.keys(answered).forEach(key => {
    if (!(key in kimon) && kimonPredicate(answered[key])) { kimon[key] = { streak: 0 }; changed = true; }
  });
  if (changed) saveKimon(kimon);
  return kimon;
}

// 直近の「誤答があった日」の誤答語キー集合（前回の誤答）。同日の後半セッションでは当日の誤答も含む
function lastMissKeys() {
  const log = loadJSON(LS.ANSWER_LOG, {});
  const keys = new Set();
  const byVerb = {};
  allWords().forEach(w => { const b = baseForm(w.verb); if (!byVerb[b]) byVerb[b] = w; });
  Object.keys(log).sort().reverse().forEach(d => {
    if (keys.size) return; // 直近の誤答日ぶんだけ
    (log[d] || []).forEach(e => {
      if (!e || e.m !== 'quiz' || e.ok) return;
      if (e.k) keys.add(e.k);
      else if (e.v && byVerb[e.v]) keys.add(wordKey(byVerb[e.v])); // 旧形式（k無し）は表記から引く
    });
  });
  return keys;
}

// ===================== おまかせミックス =====================
// セッションを優先度つきに合体する: 鬼門 → 前回の誤答 → 復習期限 → 苦手 → 通常。
// 復習系（鬼門〜苦手）は全体の最大4割まで。ただし鬼門だけは枠を超えても全量優先する。
const MIX_TIER_NAMES = { 1: '鬼門', 2: '前回の誤答', 3: '復習期限', 4: '苦手', 5: '通常' };
function classifyMixPool(stageFilter, freq, particle) {
  const words = allWords();
  const kimon = syncKimonRegistry();
  const weak = loadJSON(LS.WEAK, {});
  const answered = loadJSON(LS_ANSWERED, {});
  const missKeys = lastMissKeys();
  const isDue = w => { const s = srsScore(wordKey(w)); return s !== null && s <= 0; };
  let pool = stageFilter ? words.filter(w => w.stage === stageFilter) : words.slice();
  if (freq && freq !== 'all') pool = pool.filter(w => w.freq === freq);
  if (particle && particle !== 'all') pool = pool.filter(w => particleOf(w) === particle);
  const tiers = { 1: [], 2: [], 3: [], 4: [], 5: [] };
  pool.forEach(w => {
    const key = wordKey(w);
    if (key in kimon) tiers[1].push(w);
    else if (missKeys.has(key)) tiers[2].push(w);
    else if (isDue(w)) tiers[3].push(w);
    else if (weak[key]) tiers[4].push(w);
    else tiers[5].push(w);
  });
  tiers[3].sort((a, b) => srsScore(wordKey(a)) - srsScore(wordKey(b))); // 期限切れが長い順
  tiers[4].sort((a, b) => (answered[wordKey(a)]?.lastAt || 0) - (answered[wordKey(b)]?.lastAt || 0)); // 放置が長い順
  shuffle(tiers[1]); shuffle(tiers[2]);
  tiers[5].sort((a, b) => attemptsOf(answered, wordKey(a)) - attemptsOf(answered, wordKey(b))); // 解答回数が少ない順
  return tiers;
}
function selectMixPicks(tiers, count) {
  const budget = Math.max(Math.ceil(count * 0.4), Math.min(tiers[1].length, count));
  const picked = [];
  const used = new Set();
  const take = (arr, tier, limit) => {
    for (const w of arr) {
      if (picked.length >= count || picked.length >= limit) break;
      if (used.has(w)) continue;
      used.add(w); picked.push({ w, tier });
    }
  };
  take(tiers[1], 1, count);          // 鬼門は全量（問題数が上限）
  take(tiers[2], 2, budget);         // ここからは復習枠（budget）まで
  take(tiers[3], 3, budget);
  take(tiers[4], 4, budget);
  take(tiers[5], 5, count);          // 残りは通常プール
  // 出題順: 鬼門＋前回の誤答を冒頭に置き、残りはシャッフルして同じグループが固まらないよう並べ替える
  const head = picked.filter(p => p.tier <= 2);
  const tailPicks = picked.filter(p => p.tier > 2);
  const tierByWord = new Map(tailPicks.map(p => [p.w, p.tier]));
  const tail = declusterByGroup(shuffle(tailPicks.map(p => p.w))).map(w => ({ w, tier: tierByWord.get(w) }));
  return head.concat(tail);
}
function buildMixedQuiz(stageFilter, count, freq, particle) {
  const picked = selectMixPicks(classifyMixPool(stageFilter, freq, particle), count);
  const qs = makeQuestions(picked.map(p => p.w), allWords());
  const tierByWord = new Map(picked.map(p => [p.w, p.tier]));
  qs.forEach(q => { q.tier = tierByWord.get(q.word); });
  return qs;
}
function buildKimonQuiz(stageFilter, count, freq, particle) {
  const kimon = syncKimonRegistry();
  const answered = loadJSON(LS_ANSWERED, {});
  let pool = allWords().filter(w => wordKey(w) in kimon);
  if (stageFilter) pool = pool.filter(w => w.stage === stageFilter);
  if (freq && freq !== 'all') pool = pool.filter(w => w.freq === freq);
  if (particle && particle !== 'all') pool = pool.filter(w => particleOf(w) === particle);
  pool.sort((a, b) => (answered[wordKey(a)]?.lastAt || 0) - (answered[wordKey(b)]?.lastAt || 0)); // 放置が長い順に選ぶ
  const picks = shuffle(pool.slice(0, count)); // 出す順番はランダム
  const qs = makeQuestions(picks, allWords());
  qs.forEach(q => { q.tier = 1; });
  return qs;
}

// 同じ意味グループ（例: back系）の語が出題順で連続しないよう並べ替える。
// groupの多い方から交互に配置する貪欲法（タスクスケジューラ問題と同じ考え方）。
// 1グループが全体の半数を超える場合は数学的に完全回避できないため、その分は諦めて最善を尽くす。
function declusterByGroup(arr) {
  const withKey = arr.map((w, idx) => ({ w, key: wordGroups(w)[0] || ('__none_' + idx) }));
  const buckets = {};
  withKey.forEach(it => { (buckets[it.key] = buckets[it.key] || []).push(it); });
  const result = [];
  let lastKey = null;
  while (result.length < withKey.length) {
    const keys = Object.keys(buckets).filter(k => buckets[k].length > 0)
      .sort((a, b) => buckets[b].length - buckets[a].length);
    let chosenKey = keys.find(k => k !== lastKey);
    if (!chosenKey) chosenKey = keys[0]; // 他に選択肢がなく、やむを得ず連続させる
    const item = buckets[chosenKey].shift();
    result.push(item.w);
    lastKey = chosenKey;
  }
  return result;
}
function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function normalizeAnswer(s) {
  return s.toLowerCase().trim().replace(/\s+/g, ' ');
}
function answerMatches(input, answer) {
  const a = normalizeAnswer(input), b = normalizeAnswer(answer);
  if (a === b) return true;
  // 活用ゆるし: 単語ごとに先頭一致で簡易判定
  const aw = a.split(' '), bw = b.split(' ');
  if (aw.length !== bw.length) return false;
  return aw.every((w, i) => w === bw[i] || (w.length > 3 && bw[i].startsWith(w.slice(0, Math.max(3, w.length - 3)))));
}

// ===================== 苦手語の記録 =====================
// ===================== 忘却曲線（簡易SRS） =====================
function loadSrs() { return loadJSON(LS.SRS, {}); }
function saveSrs(s) { saveJSON(LS.SRS, s); }
function daysBetween(dateStrA, dateStrB) {
  const [ay, am, ad] = dateStrA.split('-').map(Number);
  const [by, bm, bd] = dateStrB.split('-').map(Number);
  const a = new Date(ay, am - 1, ad), b = new Date(by, bm - 1, bd);
  return Math.round((a - b) / 86400000);
}
// 間隔反復: 正解するたびに次回復習までの間隔を 1→3→7→14→30日 と延ばし、
// 間違えたらリセットして翌日に戻す。期限が来た語は「要復習」になる。
const SRS_INTERVALS = [1, 3, 7, 14, 30];
function srsIntervalFor(reps) { return SRS_INTERVALS[Math.min(Math.max(reps, 1) - 1, SRS_INTERVALS.length - 1)]; }
function addDaysKey(baseKey, days) {
  const [y, m, d] = baseKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d + days);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}
function srsDuePassed(dueDate) { return !!dueDate && daysBetween(todayKey(), dueDate) >= 0; }
function srsOverdueDays(dueDate) { return dueDate ? daysBetween(todayKey(), dueDate) : -9999; }
// 進捗レコード（abceed/MY辞書）に期限を持たせる。streak=連続正解回数が段階。
function updateProgressSrs(entry, ok) {
  entry.interval = ok ? srsIntervalFor(entry.streak || 1) : 1;
  entry.dueDate = addDaysKey(todayKey(), entry.interval);
  entry.lastAt = Date.now();
}
// 既存データ移行（build 337）: 期限がとっくに過ぎた語が一斉に要復習にならないよう、
// 移行日より前に期限切れだった分は期限が古い順に14日間に分散させる。
// abceed/MY辞書は期限データが無いので、次に解いた時から間隔反復が始まる。
const LS_SRS_MIG = 'pv_srs_due_migration_337';
function migrateSrsDueDates() {
  let migDate = localStorage.getItem(LS_SRS_MIG);
  if (!migDate) { migDate = todayKey(); localStorage.setItem(LS_SRS_MIG, migDate); }
  [LS.SRS, 'pv_idiom_srs'].forEach(storeKey => {
    const srs = loadJSON(storeKey, {});
    const overdue = Object.values(srs)
      .filter(e => e && e.dueDate && e.dueDate < migDate && !e.mig337)
      .sort((a, b) => a.dueDate < b.dueDate ? -1 : 1);
    if (!overdue.length) return;
    const perDay = Math.max(1, Math.ceil(overdue.length / 14));
    overdue.forEach((e, i) => {
      e.dueDate = addDaysKey(todayKey(), Math.floor(i / perDay));
      e.mig337 = 1;
    });
    saveJSON(storeKey, srs);
  });
}
migrateSrsDueDates();
function updateSrs(key, ok, usedHelp) {
  const srs = loadSrs();
  const today = todayKey();
  const entry = srs[key] || { interval: 1, dueDate: today, reps: 0 };
  if (ok && !usedHelp) {
    entry.reps = (entry.reps || 0) + 1;
    entry.interval = srsIntervalFor(entry.reps);
  } else if (ok && usedHelp) {
    entry.interval = entry.interval || 1; // ヒント使用の正解は間隔を伸ばさず据え置き
  } else {
    entry.interval = 1;
    entry.reps = 0;
  }
  entry.dueDate = addDaysKey(today, entry.interval);
  srs[key] = entry;
  saveSrs(srs);
}
function srsScore(key) {
  // 数値が小さいほど優先度が高い。復習対象（一度でも解いたことがある語）だけを対象とし、期限切れが長いほど優先。
  // 未学習（一度も解いていない）語はここでは扱わない（別枠の「未学習」機能で扱う）。
  const srs = loadSrs();
  const entry = srs[key];
  if (!entry) return null;
  return -daysBetween(todayKey(), entry.dueDate);
}
function isNewWord(key) {
  // 「未学習」= SRS(復習)にもANSWERED(正答/誤答)にも記録が無い語。
  // 過去の仕様変更等でどちらか片方にしか記録が無いケースがあるため、両方を見て判定する。
  const srs = loadSrs();
  const answered = loadJSON(LS_ANSWERED, {});
  return !srs[key] && !answered[key];
}
// 解答回数（正解＋不正解の合計）。「未学習」ボタンは、この回数が少ない語から順に出す
function attemptsOf(answeredMap, key) {
  const e = answeredMap[key];
  return e ? (e.ok || 0) + (e.ng || 0) : 0;
}
function srsDuePool(words) {
  return words.filter(w => {
    const s = srsScore(wordKey(w));
    return s !== null && s <= 0;
  });
}
// 復習間隔の段階バー。次の出題までの間隔 1→3→7→14→30日 の5段階。reps（連続正解回数）が段階。
// 不正解で0に戻る。ヒントを使った正解は間隔を据え置くので段階も進まない
const SRS_LEVELS = 5;
function srsBarHtml(entry, lost) {
  // lost: 不正解で失った段階数。そこまでは線だけの丸（○）で残し、どこまで積んでいたかが分かるようにする
  const lv = Math.min(SRS_LEVELS, Math.max(0, (entry && entry.reps) || 0));
  const lostLv = Math.min(SRS_LEVELS, Math.max(0, lost || 0));
  const dots = Array.from({ length: SRS_LEVELS }, (_, i) => `<span class="srs-dot${i < lv ? ' on' : (i < lostLv ? ' lost' : '')}"></span>`).join('');
  const days = entry && entry.interval ? entry.interval : 1;
  return `<span class="srs-bar-label">復習の段階</span><span class="srs-dots" aria-hidden="true">${dots}</span><span class="srs-bar-next">${lostLv > lv ? `${lostLv}→${lv}/${SRS_LEVELS}` : `${lv}/${SRS_LEVELS}`}・次は${days}日後</span>`;
}
function showSrsBar(elId, entry, lost) {
  const el = document.getElementById(elId);
  if (!el) return;
  el.innerHTML = srsBarHtml(entry, lost);
  el.setAttribute('aria-label', `復習の段階 ${Math.min(SRS_LEVELS, (entry && entry.reps) || 0)}/${SRS_LEVELS}`);
  el.hidden = false;
}
// ===================== 自分用例文（段階が上がった語に、自分の文を書いて保存） =====================
// 連続正解が OWN_SENT_MIN_REPS 回以上の語の解答後カードに、自分の文を書く欄を出す。
// 保存した文は初め「未確認」で、クラウド（users/{nickname}/ownSentences/{key}、status:"pending"）にも置く。
// Muse側が判定キューを見張って judgment 子ノードに判定を書き戻し、起動時と開いている間のリアルタイム購読（判定待ちの間だけ）で
// 署名検証（下記）を通った判定だけを反映する。判定OKなら確認済みになり、句動詞の出題にも使われる。
// 要修正なら「判定を振り返る」ポップアップで直した文を見て、採用するかどうか本人が選ぶ（勝手に差し替えない）。
// 確認済み化は判定OK時と、直した文を採用したときだけ。オフライン・未ログイン時は
// 端末内（localStorage）だけで動き、クラウド送信は未送信として残して後で送り直す。
const LS_OWN_SENT = 'pv_own_sentences'; // { [key]: { text, ok: 確認済みか, ts, phrase, meaning, judge?: {status,fixed,comment,judgedTs}, judgmentHistory?: [{originalText,fixed,comment,judgedTs,adoptedTs?}], reviewed?, userComment?, rejudgeTs? } } keyは wordKey / idiomKey
const OWN_SENT_MIN_REPS = 4;
// 判定の署名検証用公開鍵（ECDSA P-256）。秘密鍵は判定する側（Muse）だけが持つ。
// judgment の書き込み自体は公開ルールになるため、偽の判定を書き込まれても、
// この鍵で署名検証できない判定は取り込まない。
const OWN_JUDGE_PUBKEY_JWK = {"kty":"EC","x":"gbG7j5OD_4EH_Ab-54hBTAk5NKClZqNucf7dtAGw3_4","y":"F6Qa6fdILNpcOQnsdv7QjbpWZo2U1ZQ40OPrnd-TTak","crv":"P-256"};
function loadOwnSent() { return loadJSON(LS_OWN_SENT, {}); }
// 重複統合で消した側のキーに書いた例文は、判定の署名がキー込みなので移さず、残した側から参照する
function ownSentKey(key) {
  const all = loadOwnSent();
  if (all[key] && all[key].text) return key;
  return Object.keys(DUP_KEEP).find(k => DUP_KEEP[k] === key && all[k] && all[k].text)
    || (all['abceed:' + dupWordOfKey(key)] && all['abceed:' + dupWordOfKey(key)].text ? 'abceed:' + dupWordOfKey(key) : key);
}
function ownSentFor(key) { const o = loadOwnSent()[ownSentKey(key)]; return o && o.text ? o : null; }
// 対象語と意味。保存時に持たせた値を優先し、旧データ（build 276以前）では語データから引く
function ownSentPhraseMeaning(key, entry) {
  if (entry && entry.phrase) return { phrase: entry.phrase, meaning: entry.meaning || '' };
  const w = findWordByKey(key);
  if (w) return { phrase: baseForm(w.verb), meaning: w.meaning || '' };
  if (typeof IDIOM_DATA !== 'undefined') {
    const it = IDIOM_DATA.find(x => idiomKey(x) === key);
    if (it) return { phrase: it.phrase, meaning: it.meaning || '' };
  }
  return { phrase: key, meaning: (entry && entry.meaning) || '' };
}

// ===================== 間違い語彙（作文判定から抽出） =====================
// 判定の「元の文→直した文」の置換だけを拾う。挿入/削除のみ・語順移動・
// 文法のみ（冠詞・代名詞・助動詞・時制/単複の形・接続詞）は除外し、
// 前置詞同士の置換（with→to等）もChino指定で除外する。
const MISTAKE_PREP = new Set('with to in on at for of from by about into over after before under between through during against without within upon per via as onto upon'.split(' '));
const MISTAKE_GRAM = new Set(('a an the is are was were be been being am do does did have has had will would can could should may might must '+
 'i you he she it we they me him her us them my your his its our their mine yours this that these those there here not no so very just also still '+
 'and but or although though because however nevertheless therefore moreover instead meanwhile otherwise').split(' '));
function mistakeTokens(s){ return String(s||'').match(/[A-Za-z]+(?:['’][a-z]+)?|[0-9]+|[぀-ヿ一-鿿]+/g) || []; }
const mistakeNorm = t => String(t).toLowerCase().replace(/’/g,"'");
function mistakeStem(t){ let x=mistakeNorm(t); for(const suf of ["'s",'ing','edly','ed','es','s']){ if(x.endsWith(suf)&&x.length>=suf.length+2){ x=x.slice(0,-suf.length); break; } } x=x.replace(/e$/,''); if(x.length>2&&x[x.length-1]===x[x.length-2]&&!'aeiou'.includes(x[x.length-1])) x=x.slice(0,-1); return x; }
// 不規則活用は原形に戻して同語とみなす（went→go等。動詞の形違いは間違い語彙に入れない）
const MISTAKE_IRREG={went:'go',gone:'go',took:'take',taken:'take',saw:'see',seen:'see',came:'come',gave:'give',given:'give',got:'get',gotten:'get',made:'make',said:'say',thought:'think',brought:'bring',bought:'buy',caught:'catch',taught:'teach',found:'find',left:'leave',felt:'feel',kept:'keep',slept:'sleep',met:'meet',sat:'sit',stood:'stand',understood:'understand',wrote:'write',written:'write',spoke:'speak',spoken:'speak',broke:'break',broken:'break',chose:'choose',chosen:'choose',drove:'drive',driven:'drive',ate:'eat',eaten:'eat',fell:'fall',fallen:'fall',forgot:'forget',forgotten:'forget',grew:'grow',grown:'grow',knew:'know',known:'know',ran:'run',sang:'sing',sung:'sing',swam:'swim',swum:'swim',began:'begin',begun:'begin',drank:'drink',drunk:'drink',wore:'wear',worn:'wear',won:'win',lost:'lose',paid:'pay',sent:'send',built:'build',spent:'spend',heard:'hear',held:'hold',sold:'sell',told:'tell',became:'become',did:'do',done:'do',had:'have',was:'be',were:'be',been:'be',sought:'seek',fought:'fight',knelt:'kneel',meant:'mean',dealt:'deal'};
const mistakeLemma=t=>MISTAKE_IRREG[mistakeNorm(t)]||mistakeStem(t);
function mistakeEditDist(a,b){ const d=Array.from({length:b.length+1},(_,j)=>j); for(let i=1;i<=a.length;i++){ let prev=d[0]; d[0]=i; for(let j=1;j<=b.length;j++){ const cur=d[j]; d[j]=Math.min(d[j]+1,d[j-1]+1,prev+(a[i-1]===b[j-1]?0:1)); prev=cur; } } return d[b.length]; }
// 綴り違い・形違いだけの置換か（pushed→punished、Directive→Detective、sun→son等）
function mistakeFormOnly(A,B){
  if(A.length!==B.length) return false;
  return A.every((t,i)=>{ const x=mistakeNorm(t),y=mistakeNorm(B[i]);
    return mistakeLemma(t)===mistakeLemma(B[i])||
      (x.length>=3&&y.length>=3&&x[0]===y[0]&&mistakeEditDist(x,y)<=2); });
}
function mistakePairs(orig, fixed){
  const a=mistakeTokens(orig), b=mistakeTokens(fixed);
  if(!a.length||!b.length) return [];
  const an=a.map(mistakeNorm), bn=b.map(mistakeNorm);
  const dp=Array.from({length:a.length+1},()=>new Array(b.length+1).fill(0));
  for(let i=a.length-1;i>=0;i--) for(let j=b.length-1;j>=0;j--)
    dp[i][j]=an[i]===bn[j]?dp[i+1][j+1]+1:Math.max(dp[i+1][j],dp[i][j+1]);
  const blocks=[]; let i=0,j=0,cur=null;
  const flush=()=>{ if(cur&&(cur.A.length||cur.B.length)) blocks.push(cur); cur=null; };
  while(i<a.length||j<b.length){
    if(i<a.length&&j<b.length&&an[i]===bn[j]){ flush(); i++; j++; }
    else if(j<b.length&&(i>=a.length||dp[i][j+1]>=dp[i+1][j])){ (cur=cur||{A:[],B:[]}).B.push(b[j++]); }
    else { (cur=cur||{A:[],B:[]}).A.push(a[i++]); }
  }
  flush();
  // 語順移動の相殺: 置換ブロック全体で両側に現れる語は移動として除く
  const allA=blocks.flatMap(x=>x.A), allB=blocks.flatMap(x=>x.B);
  const cancel=(list,other)=>list.filter(t=>{ const k=other.findIndex(u=>mistakeNorm(u)===mistakeNorm(t)); if(k>=0){other.splice(k,1);return false;} return true; });
  const otherB=allB.slice(), otherA=allA.slice();
  blocks.forEach(x=>{ x.A=cancel(x.A,otherB); });
  blocks.forEach(x=>{ x.B=cancel(x.B,otherA); });
  const out=[];
  for(const blk of blocks){
    let A=blk.A.slice(), B=blk.B.slice();
    // 対応する語（同語幹・文法語同士）を両側から除く
    for(let x=A.length-1;x>=0;x--){
      const k=B.findIndex(y=>mistakeLemma(y)===mistakeLemma(A[x])||
        (MISTAKE_GRAM.has(mistakeNorm(A[x]))&&MISTAKE_GRAM.has(mistakeNorm(y))));
      if(k>=0){ A.splice(x,1); B.splice(k,1); }
    }
    const trim=list=>{ while(list.length&&(MISTAKE_GRAM.has(mistakeNorm(list[0])))) list.shift();
      while(list.length&&(MISTAKE_GRAM.has(mistakeNorm(list[list.length-1])))) list.pop(); return list; };
    A=trim(A); B=trim(B);
    if(!A.length||!B.length) continue;
    if(mistakeFormOnly(A,B)) continue; // 動詞の形違い・綴り違いだけのものは除く（Chino指定）
    if(A.every(t=>MISTAKE_PREP.has(mistakeNorm(t)))&&B.every(t=>MISTAKE_PREP.has(mistakeNorm(t)))) continue; // 前置詞の間違いは除く
    if(A.every(t=>MISTAKE_GRAM.has(mistakeNorm(t))||MISTAKE_PREP.has(mistakeNorm(t)))&&
       B.every(t=>MISTAKE_GRAM.has(mistakeNorm(t))||MISTAKE_PREP.has(mistakeNorm(t)))) continue;
    out.push({wrong:A.join(' '), right:B.join(' ')});
  }
  return out;
}
// 現在の要修正（未採用）と過去（採用済み履歴、同じ元の文は最新判定のみ）
function mistakeVocabItems(){
  const all=loadOwnSent(), items=[], seen=new Set();
  const add=(key,entry,orig,fixed,comment,ts,kind)=>{
    for(const p of mistakePairs(orig,fixed)){
      const id=kind+'|'+p.wrong.toLowerCase()+'|'+p.right.toLowerCase();
      if(seen.has(id)) continue; seen.add(id);
      const pm=ownSentPhraseMeaning(key,entry);
      items.push({key,wrong:p.wrong,right:p.right,orig,fixed,comment:comment||'',ts:ts||0,kind,phrase:pm.phrase,meaning:pm.meaning});
    }
  };
  Object.entries(all).forEach(([key,entry])=>{
    if(!entry) return;
    if(entry.judge&&entry.judge.status==='fix'&&entry.judge.fixed&&!entry.ok)
      add(key,entry,entry.text,entry.judge.fixed,entry.judge.comment,entry.judge.judgedTs,'fix');
    const byOrig=new Map();
    (entry.judgmentHistory||[]).forEach(h=>{
      const o=h.originalText||h.original||'';
      if(o) byOrig.set(o,h);
    });
    byOrig.forEach((h,o)=>add(key,entry,o,h.fixed||h.corrected||h.fixedText,h.comment,h.judgedTs||h.ts,'past'));
  });
  return items.sort((x,y)=>y.ts-x.ts);
}
// 間違い語彙語の辞書的な意味と品詞（Chino指定: 「『誤り』ではなくこの言い方」ではなく単純に意味）。
// 新しい語が増えたらここに追加する。無い語は mistakeWordMeaning が文脈から補う。
const MISTAKE_WORD_INFO = {
  'keynote': { meaning: '基調講演、要点', pos: '名' },
  'going on': { meaning: '起こっている、進行中', pos: '動' },
  'debts': { meaning: '借金、負債', pos: '名' },
  'japanese': { meaning: '日本語、日本人、日本の', pos: '名形' },
  'family business': { meaning: '家業、家族経営の事業', pos: '名' },
  'son': { meaning: '息子', pos: '名' },
  'getting': { meaning: '手に入れること、〜になること', pos: '動' },
  'how': { meaning: 'どのように、どれくらい', pos: '副' },
  'punished': { meaning: '罰せられた', pos: '動' },
  'runaway car': { meaning: '暴走車', pos: '名' },
  'detective': { meaning: '探偵、刑事', pos: '名' },
  'deals with': { meaning: '〜を扱う、〜に対処する', pos: '動' },
  'runaway': { meaning: '暴走した、逃亡した', pos: '形' },
  'business': { meaning: '事業、仕事', pos: '名' },
  'period': { meaning: '生理', pos: '名' },
};
// 意味は必ず「正しい言い方」（it.right）自身の意味にする。
// 元の作文のお題語句（it.phrase / it.meaning）の意味は流用しない（Chino指摘）。
function mistakeWordMeaning(it) {
  const right = it.right.toLowerCase();
  const info = MISTAKE_WORD_INFO[right];
  if (info) return info.meaning;
  // 語形を戻して既存データの意味を引く（debts→debt、deals with→deal with等）
  const base = right.replace(/(ies)$/, 'y').replace(/(ses|xes|zes|ches|shes)$/, 's')
    .replace(/s$/, '').replace(/ing$/, '').replace(/ed$/, '');
  const lemma = right.split(/\s+/).map(mistakeLemma).join(' ');
  const cands = new Set([right, base, base + 'e', lemma]);
  const hit = (typeof ABCEED_WORDS !== 'undefined' ? ABCEED_WORDS : [])
    .find(w => !w._mistake && cands.has(w.word.toLowerCase()));
  if (hit && hit.meaning) return hit.meaning;
  try {
    const pv = allWords().find(w => cands.has(baseForm(w.verb).toLowerCase()));
    if (pv && pv.meaning) return pv.meaning;
  } catch (e) {}
  const idiom = (typeof IDIOM_DATA !== 'undefined' ? IDIOM_DATA : [])
    .find(x => cands.has(String(x.phrase || '').toLowerCase()));
  if (idiom && idiom.meaning) return idiom.meaning;
  return '（判定の文脈で使う言い方）';
}
// 間違い語句の正しい形をabceed単語の出題プールへ自動投入する。
// 既存のabceed単語・句動詞・熟語と同一のものは除く。判定が増えれば次回表示時に増える。
function syncMistakeWordsToAbceed(){
  if(typeof ABCEED_WORDS==='undefined'||!Array.isArray(ABCEED_WORDS)) return [];
  const stemKey=w=>String(w).toLowerCase().trim().replace(/[.?!]+$/,'').split(/\s+/).map(mistakeLemma).join(' ');
  const existing=new Set(ABCEED_WORDS.filter(w=>!w._mistake).map(w=>stemKey(w.word)));
  try{ allWords().forEach(w=>existing.add(stemKey(baseForm(w.verb)))); }catch(e){}
  try{ (typeof IDIOM_DATA!=='undefined'?IDIOM_DATA:[]).forEach(it=>existing.add(stemKey(it.phrase))); }catch(e){}
  const want=new Map();
  mistakeVocabItems().forEach(it=>{
    const k=it.right.toLowerCase();
    if(existing.has(stemKey(k))||want.has(k)) return;
    want.set(k,{word:it.right,meaning:mistakeWordMeaning(it),
      ex:it.fixed,ja:it.comment||'',labels:['間違い語彙'],count:1,_mistake:true});
  });
  for(let i=ABCEED_WORDS.length-1;i>=0;i--)
    if(ABCEED_WORDS[i]._mistake&&!want.has(ABCEED_WORDS[i].word.toLowerCase())) ABCEED_WORDS.splice(i,1);
  want.forEach((w,k)=>{
    const cur=ABCEED_WORDS.find(x=>x._mistake&&x.word.toLowerCase()===k);
    if(cur) Object.assign(cur,w); else ABCEED_WORDS.push(w);
  });
  return [...want.values()];
}
window.mistakeVocabItems=mistakeVocabItems;
window.syncMistakeWordsToAbceed=syncMistakeWordsToAbceed;

// ===================== 重複語句の一本化 =====================
// 同じ語句が範囲内・範囲をまたいで複数回出題対象にならないよう、
// 表記を正規化したキーで1つにまとめる。意味が違うもの（句動詞の別義等）は
// 意味を併記して残し、学習記録（状態・誤答歴・復習期限・連続正解）は
// 残す側に引き継ぐ（要復習を優先し、期限は早い方）。
const dupWordKey = w => String(w || '').toLowerCase().trim()
  .replace(/[〜~]/g, ' ').replace(/\s+/g, ' ').replace(/[.?!,,]+$/, '').trim();
function dedupeItems(items) {
  const seen = new Map(), out = [];
  for (const it of items) {
    const k = dupWordKey(it.word);
    const cur = seen.get(k);
    if (!cur) { seen.set(k, it); out.push(it); continue; }
    if (it.meaning && cur.meaning && !cur.meaning.includes(it.meaning) && !it.meaning.includes(cur.meaning))
      cur.meaning = cur.meaning + '／' + it.meaning;
    else if (it.meaning && !cur.meaning) cur.meaning = it.meaning;
    if (it.status === 'review' || (it.status === 'learned' && cur.status === 'new')) cur.status = it.status;
    cur.wrongEver = !!(cur.wrongEver || it.wrongEver);
    if (it.dueDate && (!cur.dueDate || it.dueDate < cur.dueDate)) cur.dueDate = it.dueDate;
    cur.streak = Math.max(cur.streak || 0, it.streak || 0);
  }
  return out;
}
// build 366: 「未学習なのに解いた語が出る」対策の最終防衛。
// abceed単語・LR・MY辞書の進捗（abceed_progress / pv_study_progress）は
// build 365まで端末内だけに保存され、クラウド同期されていなかった。
// そのため別ブラウザ・別端末・キャッシュ消去後は進捗だけが消え、
// クラウドから戻るanswerLogには回答記録があるのに status='new' になっていた。
// answerLog（全モード共通・クラウド同期済み）に回答がある語は未学習にしない。
// キー形式はモードで違う（n番号/i番号/abceed:語/mydict:語/v表記/旧形式はvのみ）ので、
// 表記（dupWordKey）へ正規化し、見出しリネーム（ABCEED_RENAMES）と
// 重複統合（DUP_KEEP）の旧キーも新しい見出しへ寄せて照合する。
let _ansLogAggCache = { sig: '', map: null };
function resolveAbceedRename(w) {
  let cur = String(w || '').toLowerCase().trim();
  for (let i = 0; i < 5 && ABCEED_RENAMES[cur]; i++) cur = ABCEED_RENAMES[cur];
  return cur;
}
function answerLogAggregate() {
  let raw = '';
  try { raw = localStorage.getItem(LS.ANSWER_LOG) || ''; } catch (e) {}
  const sig = raw.length + ':' + raw.slice(-64);
  if (_ansLogAggCache.map && _ansLogAggCache.sig === sig) return _ansLogAggCache.map;
  const map = new Map();
  const add = (word, ok) => {
    const k = dupWordKey(word);
    if (!k) return;
    const cur = map.get(k) || { ok: 0, ng: 0 };
    if (ok) cur.ok++; else cur.ng++;
    map.set(k, cur);
  };
  try {
    const log = JSON.parse(raw || '{}');
    Object.values(log).forEach(entries => {
      if (!Array.isArray(entries)) return;
      entries.forEach(e => {
        if (!e) return;
        const words = new Set();
        if (e.v) words.add(e.v);
        const k = e.k || '';
        if (k.startsWith('abceed:')) words.add(k.slice(7));
        else if (k.startsWith('mydict:')) words.add(k.slice(7));
        else if (/^[ni]\d+$/.test(k)) { const w = dupWordOfKey(k); if (w) words.add(w); }
        else if (k.startsWith('v') && k.length > 1) words.add(k.slice(1));
        if (DUP_KEEP[k]) { const tw = dupWordOfKey(DUP_KEEP[k]); if (tw) words.add(tw); }
        const seen = new Set();
        words.forEach(w => {
          [w, resolveAbceedRename(w)].forEach(x => {
            const dk = dupWordKey(x);
            if (dk && !seen.has(dk)) { seen.add(dk); add(x, !!e.ok); }
          });
        });
      });
    });
  } catch (err) {}
  _ansLogAggCache = { sig, map };
  return map;
}
// status='new' なのにanswerLogに回答記録がある語を、記録の正誤から
// 習得済/要復習へ直す（件数表示・未学習プール・一覧ドットをそろえるため、
// 項目を作る側で一括して適用する）。
function applyAnswerLogStatus(items) {
  const agg = answerLogAggregate();
  if (!agg.size) return items;
  items.forEach(it => {
    if (it.status !== 'new') return;
    const a = agg.get(dupWordKey(it.word));
    if (!a || (!a.ok && !a.ng)) return;
    it.status = a.ok > a.ng ? 'learned' : 'review';
    it.wrongEver = !!(it.wrongEver || a.ng > 0);
    it.fromAnswerLog = a;
  });
  return items;
}
// 句動詞・熟語と重なるabceed単語は、句動詞・熟語側を残してabceed側を出さない
function pvIdiomWordKeys() {
  const keys = new Set();
  try { allWords().forEach(w => keys.add(dupWordKey(baseForm(w.verb)))); } catch (e) {}
  try { (typeof IDIOM_DATA !== 'undefined' ? IDIOM_DATA : []).forEach(it => keys.add(dupWordKey(it.phrase))); } catch (e) {}
  return keys;
}
window.dedupeItems = dedupeItems;

// 未承認 = まだ承認されていないもの（要修正で直した文を未採用・判定待ち／再判定中）。
// 承認済み = 判定OKで自動承認されたもの・直した文を採用したもの（どちらも ok=true）。
// 振り返ったかどうか（reviewed）では一覧から消えない。採用するまで未承認として残る。
// 🔔バッジ・一覧の表示・並び順はすべてこの定義でそろえる。
function ownSentIsUnapproved(o) {
  return !!(o && o.text && !o.ok);
}
function ownSentUnapprovedCount() {
  return Object.values(loadOwnSent()).filter(ownSentIsUnapproved).length;
}
// ヘッダーの通知ボタンの未承認件数バッジ
function updateOwnJudgeBadge() {
  try{ syncMistakeWordsToAbceed(); }catch(e){}
  const el = document.getElementById('notify-badge');
  if (!el) return;
  const n = ownSentUnapprovedCount();
  el.hidden = !n;
  el.textContent = n ? String(n) : '';
  const btn = document.querySelector('.st-bottom-btn[data-menu="judge"]');
  if (btn) {
    btn.title = n ? `自分の例文の未承認が${n}件あります` : '判定の振り返り';
    btn.setAttribute('aria-label', n ? `判定（未承認${n}件）` : '判定');
  }
}
function ownSentJudgeBadgeHtml(key, o) {
  if (!o.judge) return o.ok ? '' : `<span class="own-sent-judge">${o.rejudgeTs ? '再判定中' : '自動判定中'}</span>`;
  return `<span class="own-sent-judge${!o.ok ? ' unreviewed' : ''}" data-own-judge-badge="${escAttr(key)}">${!o.ok ? '判定あり・未承認' : '判定あり・承認済み'}</span>`;
}
function ownSentViewInnerHtml(key) {
  const o = ownSentFor(key);
  if (!o) return '';
  return `${icon('pen','ic-sm')} ${escHtml(o.text)}<span class="${o.ok ? 'own-sent-ok' : 'own-sent-ng'}">${o.ok ? '承認済み' : '未承認'}</span>${ownSentJudgeBadgeHtml(key, o)}${o.judge ? `<button type="button" class="own-judge-open" data-own-judge-key="${escAttr(key)}">判定を振り返る</button>` : ''}`;
}
function ownSentViewHtml(key) {
  key = ownSentKey(key);
  if (!ownSentFor(key)) return '';
  return `<div class="own-sent-view" data-own-sent-view="${escAttr(key)}">${ownSentViewInnerHtml(key)}</div>`;
}

// ===================== 一覧・辞書・結果の展開詳細（共通） =====================
// 押して開いた時に、データにある情報（意味・定義・ニュアンス・例文2つ・構文・注・語源・
// CEFR/使用頻度・出典・自分の成績・作文の解放状況）を見出し付きで出す。
function wordStatsOf(ownKey) {
  let rec = null, srs = null, kind = 'pv';
  if (ownKey.startsWith('abceed:')) { kind = 'abceed'; rec = loadJSON('abceed_progress', {})[ownKey.slice(7)]; }
  else if (ownKey.startsWith('mydict:')) { kind = 'mydict'; rec = loadJSON('pv_study_progress', {})[ownKey.slice(7)]; }
  else if (/^i\d+$/.test(ownKey)) { kind = 'idiom'; rec = loadJSON('pv_idiom_answered', {})[ownKey]; srs = loadJSON('pv_idiom_srs', {})[ownKey]; }
  else { rec = loadJSON('pv_answered', {})[ownKey]; srs = loadSrs()[ownKey]; }
  if (!rec && !srs) {
    // 進捗ストアに記録が無くてもanswerLogに回答があれば、その回数を出す
    // （未学習判定の最終防衛 applyAnswerLogStatus と表示をそろえる。build 366）
    const w = ownKey.startsWith('abceed:') || ownKey.startsWith('mydict:')
      ? ownKey.slice(ownKey.indexOf(':') + 1)
      : (/^[ni]\d+$/.test(ownKey) ? dupWordOfKey(ownKey) : ownKey.replace(/^v/, ''));
    const a = w && answerLogAggregate().get(dupWordKey(w));
    if (a && (a.ok || a.ng))
      return { ok: a.ok, ng: a.ng, streak: 0, status: a.ok > a.ng ? 'learned' : 'review', lastAt: null, dueDate: null, interval: null };
  }
  const ok = rec ? (rec.ok || 0) : 0;
  const ng = rec ? (typeof rec.totalNg === 'number' ? rec.totalNg : (rec.ng || 0)) : 0;
  const streak = srs ? (srs.reps || 0) : (rec ? (rec.streak || 0) : 0);
  const dueDate = (srs && srs.dueDate) || (rec && rec.dueDate) || null;
  let status = 'new';
  if (rec || srs) {
    if (kind === 'pv' || kind === 'idiom') status = (rec && rec.ng > 0) ? 'review' : 'learned';
    else status = ok > ng ? 'learned' : 'review';
    if (srsDuePassed(dueDate)) status = 'review'; // 復習期限が来たら要復習
    if (!ok && !ng && !srs) status = 'new';
  }
  return { ok, ng, streak, status, lastAt: rec && rec.lastAt, dueDate, interval: (srs && srs.interval) || (rec && rec.interval) };
}

// 品詞バッジ: 意味の左に四角枠で1文字（名・代・動・形・副・前・接・間・助）。
// 品詞は pos-data.js（Princeton WordNet 3.1で全語句を照合したデータ）を使う。
// データに無い語（MY辞書など）だけ、確信が持てる単一品詞を推定する（複数は付けない）。
function posBadgesHtml(word, meaning, hint) {
  const key = String(word || '').trim().toLowerCase().replace(/\*\d+.*$/, '')
    .replace(/[〜~]/g, ' ').replace(/\s+/g, ' ').trim().replace(/[.?!,,]+$/, '');
  const badge = list => list.map(p => `<span class="pos-badge" title="品詞">${p}</span>`).join('');
  if (typeof MISTAKE_WORD_INFO !== 'undefined' && MISTAKE_WORD_INFO[key]) return badge([...MISTAKE_WORD_INFO[key].pos]);
  if (typeof POS_DATA !== 'undefined' && POS_DATA[key]) return badge([...POS_DATA[key]]);
  // 語形を戻してWordNet照合済みデータ引く（debts→debt、deals with→deal with等）
  if (typeof POS_DATA !== 'undefined') {
    const base = key.replace(/ies$/, 'y').replace(/s$/, '').replace(/ing$/, '').replace(/ed$/, '');
    for (const cand of [base, base + 'e']) if (POS_DATA[cand]) return badge([...POS_DATA[cand]]);
  }
  if (hint === 'pv' || hint === '句動詞') return badge(['動']);
  const w = key.replace(/[()（）]/g, ' ').replace(/\s+/g, ' ').trim();
  const first = w.split(' ')[0];
  const PREP = ['about','above','across','after','against','along','among','around','at','before','behind','below','beneath','beside','between','beyond','by','despite','down','during','except','for','from','in','inside','into','like','near','of','off','on','onto','out','outside','over','past','per','plus','regarding','round','since','through','throughout','to','toward','towards','under','until','upon','via','within','without','amid','whereby'];
  const CONJ = ['and','but','or','nor','so','yet','although','because','if','unless','whereas','while','whether'];
  const PRON = ['i','you','he','she','it','we','they','me','him','her','us','them','my','your','his','its','our','their','mine','yours','hers','ours','theirs','myself','yourself','himself','herself','itself','ourselves','themselves','this','that','these','those','who','whom','whose','which','what','someone','something','anyone','anything','everyone','everything','nobody','nothing','somebody','anybody','everybody','one','ones','another','other','others'];
  const AUX = ['can','could','may','might','must','shall','should','will','would','ought','need','dare','used to','have to','be able to'];
  const LY_ADJ = ['likely','lonely','lively','lovely','friendly','daily','weekly','monthly','yearly','early','silly','ugly','costly','deadly','elderly','orderly','timely','chilly','leisurely'];
  const LY_NOT_ADV = ['family','assembly','reply','supply','apply','imply','multiply','butterfly','july','italy','ally','belly','jelly','rally','folly','holly','only','comply'];
  if (PREP.includes(w)) return badge(['前']);
  if (CONJ.includes(w)) return badge(['接']);
  if (PRON.includes(w)) return badge(['代']);
  if (AUX.includes(w)) return badge(['助']);
  if (LY_ADJ.includes(first)) return badge(['形']);
  if (/ly$/.test(first) && !LY_NOT_ADV.includes(first)) return badge(['副']);
  if (/(tion|sion|ness|ment|ity|ance|ence|ship|dom|hood|ism)$/.test(first)) return badge(['名']);
  if (/(ous|ive|ful|less|able|ible|ical)$/.test(first)) return badge(['形']);
  if (/(ize|ise|ify)$/.test(first)) return badge(['動']);
  return '';
}
// abceed単語のCEFRレベル（cefr-data.js）。est=trueは推定（公式レベルではない）
function cefrOf(word) {
  if (typeof CEFR_DATA === 'undefined') return null;
  const e = CEFR_DATA[String(word || '').toLowerCase().trim()];
  return e ? { lv: e[0], est: !e[1] } : null;
}
// 句動詞のCEFR: Oxford照合分（cefr-data.js）をdata.jsの値より優先する
function pvCefrOf(w) {
  const c = cefrOf(baseForm(w.verb || ''));
  return c ? c.lv : w.cefr;
}
// 分類: 単語／熟語／句動詞。abceed・句動詞・熟語・MY辞書を一緒くたにして分ける。
// 句動詞データ由来=pv、熟語データ由来=idiom。それ以外は形で判定:
// 1語=単語、動詞+不変化詞/前置詞（2〜3語）=句動詞、その他の複数語=熟語。
const PV_PARTICLES = new Set(['up','down','out','off','on','in','away','back','over','through','along','around','about','for','to','with','of','into','by','from','at','apart','together','ahead','behind','across','after','forward','aside','anymore']);
const FIXED_PATTERNS = [
  /\b(do|doing|sv)\b/, /\((人|物|事|金|仕事|役職|状態|with|would)\)/,
  /^(would|could|can|may|do|are|is|how about|what about|there is|there are|it is|it's)\b.*\b(to|if|with|you|me|way)\b/,
  /\b(be|have|has|had|get|make|take|keep|find|feel|look|seem|become)\s+(supposed|able|likely|set|determined|willing|ready|about|used|going|no choice|fun|trouble|difficulty|a hard time|something|nothing|no way)\b/,
  /^(in order to|as long as|even if|provided that|in case|given that|now that|as far as|no matter|as soon as|by the time|had better|would rather|might as well|ought to|used to|be going to|have to|need to|want to|be good at|be bad at|be interested in|be afraid of|be proud of|be familiar with|be similar to|be different from|be full of|be tired of|be sick of|be aware of|be responsible for|be famous for|be known for|be made of|be made from|be covered with|be filled with|be satisfied with|be disappointed with|be surprised at|be angry with|be married to|be related to|be based on|be involved in|be engaged in|be devoted to|be committed to|be addicted to|be allergic to|be sensitive to|be vulnerable to|be subject to|be exposed to|be accustomed to|be opposed to|be dedicated to|be attached to|be limited to|be restricted to|be entitled to|be supposed to|be required to|be allowed to|be forced to|be expected to|be known to|be said to|be thought to|be believed to|be considered to|be reported to|be estimated to|be designed to|be intended to|be meant to|be likely to|be unlikely to|be certain to|be sure to|be bound to|be apt to|be prone to|be reluctant to|be eager to|be anxious to|be keen to|be willing to|be ready to|be prepared to|be determined to|be set to|be about to|be due to|be scheduled to|be supposed to do|enough for|too .* to|so .* that|such .* that|the .* the|not only|either .* or|neither .* nor|both .* and|whether .* or|if only|only if|unless|until|since|while|although|though|because|so that|in order that|for fear that|lest|supposing|assuming|provided|providing|given|considering|regarding|concerning|according to|in spite of|despite|instead of|in addition to|in front of|in back of|on top of|at the end of|at the beginning of|in the middle of|in the center of|on the side of|by means of|by way of|for the sake of|for the purpose of|with the aim of|with a view to|in terms of|in the form of|in the shape of|in the direction of|in the presence of|in the absence of|in the event of|in case of|in the case of|in the name of|in the hope of|in search of|in favor of|in honour of|in honor of|in memory of|in place of|in charge of|in control of|in need of|in danger of|in trouble with|in contact with|in touch with|in love with|in agreement with|in accordance with|in line with|in common with|in comparison with|in contrast to|in relation to|in response to|in return for|in exchange for|in preparation for|in anticipation of|in recognition of|in celebration of|in commemoration of|in support of|in defense of|in defence of|in pursuit of|in quest of)\b/,
];
function isFixedExpression(word) {
  const w = String(word || '').toLowerCase().trim().replace(/[.?!]+$/, '');
  if (!w.includes(' ')) return false;
  return FIXED_PATTERNS.some(r => r.test(w));
}
function classifyWordClass(word, kindHint) {
  if (kindHint === 'pv') return 'pv';
  if (kindHint === 'idiom') return 'idiom';
  if (isFixedExpression(word)) return 'fixed';
  const toks = String(word || '').toLowerCase().trim().replace(/[.?!]+$/, '').split(/\s+/).filter(Boolean);
  if (toks.length <= 1) return 'word';
  const pos = (typeof POS_DATA !== 'undefined' && POS_DATA[toks.join(' ')]) || '';
  const isVerb = pos.includes('動') || !pos;
  if (isVerb && toks.length <= 3 && PV_PARTICLES.has(toks[toks.length - 1]) &&
      !['be','is','are','was','were','have','has','had','do','does','did'].includes(toks[0])) return 'pv';
  if (isVerb && toks.length === 3 && PV_PARTICLES.has(toks[1])) return 'pv';
  return 'idiom';
}
window.classifyWordClass = classifyWordClass;
// 熟語データにはCEFRが無い。cefr-dataにあればそれ、無ければ使用頻度から推定（推定表示）。
function idiomCefrOf(it) {
  const c = cefrOf(it.phrase);
  if (c) return c;
  const lv = { high: 'B1', mid: 'B2', low: 'C1' }[it.freq];
  return lv ? { lv, est: true } : null;
}
// 解説見出し（単語と音声の間）のCEFRバッジ。データが無い語では出さない
function setExplainCefr(el, lv, est) {
  if (!el) return;
  el.textContent = lv ? `CEFR ${lv}` : '';
  el.hidden = !lv;
}
// 解説見出しの語句が3行にならないよう、長い語句は文字を小さくして最大2行に収める
function fitExplainWord(el) {
  if (!el) return;
  let size = 30;
  el.style.fontSize = size + 'px';
  while (size > 16) {
    const lines = el.getBoundingClientRect().height / (size * 1.2);
    if (lines <= 2.05) break;
    size -= 2;
    el.style.fontSize = size + 'px';
  }
}
function meaningWithPosHtml(word, meaning, hint) {
  return posBadgesHtml(word, meaning, hint) + escHtml(meaning || '');
}

// 似ている語句（類義語・近い表現）。similar-data.js の SIMILAR_DATA を引く。
// アプリ内にある語句はタップでその語句の解説（意味・例文）を小さなカードで開ける。
let _similarIndex = null;
function similarIndex() {
  if (_similarIndex) return _similarIndex;
  const map = new Map();
  const add = (word, meaning, ex, ja) => {
    const k = String(word || '').toLowerCase().trim().replace(/\s*\([^)]*\)\s*/g, ' ').trim();
    if (k && !map.has(k)) map.set(k, { word: k, meaning: meaning || '', ex: ex || '', ja: ja || '' });
  };
  if (typeof PV_DATA !== 'undefined') PV_DATA.forEach(w => add(w.verb, w.meaning, w.ex1, w.ja1));
  if (typeof IDIOM_DATA !== 'undefined') IDIOM_DATA.forEach(w => add(w.phrase, w.meaning, w.ex, w.ja));
  if (typeof ABCEED_WORDS !== 'undefined') ABCEED_WORDS.forEach(w => add(w.word, w.meaning, w.ex, w.ja));
  _similarIndex = map;
  return map;
}
function similarWordsOf(word) {
  if (typeof SIMILAR_DATA === 'undefined') return [];
  const k = String(word || '').toLowerCase().trim().replace(/\s*\([^)]*\)\s*/g, ' ').trim();
  const list = SIMILAR_DATA[k] || [];
  const idx = similarIndex();
  // アプリ内にある語句を先に（タップで飛べるもの優先）
  return list.slice().sort((a, b) =>
    (idx.has(String(b).toLowerCase()) ? 1 : 0) - (idx.has(String(a).toLowerCase()) ? 1 : 0));
}
function similarHtml(word) {
  const list = similarWordsOf(word);
  if (!list.length) return '';
  const idx = similarIndex();
  const items = list.map(s => {
    const inApp = idx.has(String(s).toLowerCase());
    return inApp
      ? `<button type="button" class="similar-item similar-inapp" data-similar="${escAttr(s)}">${escHtml(s)}</button>`
      : `<span class="similar-item">${escHtml(s)}</span>`;
  }).join(', ');
  // DOMに入った後に実測して1行に収める（長い場合は文字を小さくする）
  setTimeout(fitSimilarLines, 0);
  return `<div class="similar-words"><span class="similar-label">似ている語句: </span>${items}</div>`;
}
// 似ている語句はカンマ区切りの羅列で必ず1行。はみ出す場合は文字サイズを下げ、
// それでも収まらない極端に長いものは横方向に少しだけ縮めて収める。
function fitSimilarLines() {
  document.querySelectorAll('.similar-words').forEach(el => {
    if (!el.clientWidth) return; // 非表示中は開いた時に再計測
    el.style.transform = '';
    let size = 13.5;
    el.style.fontSize = size + 'px';
    while (el.scrollWidth > el.clientWidth && size > 9) {
      size -= 0.5;
      el.style.fontSize = size + 'px';
    }
    if (el.scrollWidth > el.clientWidth) {
      const ratio = el.clientWidth / el.scrollWidth;
      el.style.transformOrigin = 'left center';
      el.style.transform = `scaleX(${ratio})`;
    }
  });
}
window.addEventListener('resize', fitSimilarLines);
// 解説・詳細を開いた直後（非表示→表示）にも再計測する
document.addEventListener('click', () => setTimeout(fitSimilarLines, 60));
function openSimilarCard(word) {
  const info = similarIndex().get(String(word || '').toLowerCase());
  if (!info) return;
  let overlay = document.getElementById('similar-overlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'similar-overlay';
    overlay.className = 'similar-overlay';
    document.body.appendChild(overlay);
    overlay.addEventListener('click', e => {
      if (e.target === overlay || e.target.closest('.similar-close')) overlay.hidden = true;
    });
  }
  overlay.innerHTML = `<div class="similar-card">
    <button type="button" class="similar-close" aria-label="閉じる">×</button>
    <div class="similar-card-word">${escHtml(info.word)}</div>
    <div class="similar-card-meaning">${meaningWithPosHtml(info.word, info.meaning, '')}</div>
    ${similarHtml(info.word)}
    ${info.ex ? `<div class="similar-card-ex">${highlightExampleHtml(info.word, info.ex)}</div>` : ''}
    ${info.ja ? `<div class="similar-card-ja">${escHtml(info.ja)}</div>` : ''}
  </div>`;
  overlay.hidden = false;
}
document.addEventListener('click', e => {
  const chip = e.target.closest && e.target.closest('[data-similar]');
  if (chip) { e.stopPropagation(); openSimilarCard(chip.dataset.similar); }
});

// d: {word, meaning, ex, ja, ex2, ja2, def, nuance, alt, noteRaw, etymology, illustration,
//     freq, freqKind, freqNo, cefr, src, count, ownKey, ownId(作文欄のid、解放時のみ)}
function wordDetailHtml(d) {
  const st = wordStatsOf(d.ownKey);
  const statusLabel = { learned: '習得済', review: '要復習', new: '未学習' }[st.status];
  const total = st.ok + st.ng;
  const rate = total ? Math.round(st.ok / total * 100) : null;
  const last = st.lastAt ? new Date(st.lastAt) : null;
  const lastStr = last ? `${last.getFullYear()}/${last.getMonth() + 1}/${last.getDate()}` : '';
  const speak = t => t ? ` <button class="speak-btn" type="button" data-text="${escAttr(t)}" aria-label="読み上げ">${icon('speaker')}</button>` : '';
  const sec = (title, body) => body ? `<div class="wd-sec"><div class="wd-title">${title}</div>${body}</div>` : '';
  const badges = [
    (typeof freqBadgeHtml === 'function' && d.freq) ? freqBadgeHtml(d.freq, d.freqKind, d.freqNo, d.cefr) : '',
    d.cefr && d.freqKind !== 'pv' && d.cls !== 'fixed' ? `<span class="wd-badge">CEFR ${escHtml(d.cefr)}</span>` : '',
    d.count > 1 ? `<span class="wd-badge">abceedに${d.count}回登録</span>` : '',
  ].join('');
  const exHtml = (ex, ja) => ex ? `<div class="wd-ex-box"><div class="wd-ex">${highlightExampleHtml(d.word, ex)}${speak(ex)}</div>${ja ? `<div class="wd-ja">${escHtml(ja)}</div>` : ''}</div>` : '';
  const canOwn = st.streak >= OWN_SENT_MIN_REPS || ownSentFor(d.ownKey);
  const ownHtml = ownSentViewHtml(d.ownKey)
    + (canOwn && d.ownId ? `<div class="abr-own" id="${escAttr(d.ownId)}"></div>` : '')
    + (!canOwn ? `<div class="wd-note">作文は${OWN_SENT_MIN_REPS}回連続正解で解放されます（いま${st.streak}回連続・あと${OWN_SENT_MIN_REPS - st.streak}回）</div>` : '');
  // 成績（マルバツ等）は展開のいちばん上に大きく出す
  const statusColor = { learned: '#00bfa6', review: '#e53935', new: '#d8d8de' }[st.status];
  const scoreCell = (mark, num, label, cls) =>
    `<div class="wd-score-cell ${cls}"><div class="wd-score-num">${mark ? `<span class="wd-score-mark">${mark}</span>` : ''}<span class="wd-score-value">${num}</span></div><div class="wd-score-label">${label}</div></div>`;
  const statsBody = `<div class="wd-score">
      <div class="wd-score-top">
        <span class="wd-status-pill"><span class="st-status-dot" style="background:${statusColor}"></span>${statusLabel}</span>
        ${lastStr ? `<span class="wd-score-meta">最後に解いた日 ${lastStr}</span>` : ''}
        ${st.dueDate ? `<span class="wd-score-meta">次回 ${parseInt(st.dueDate.slice(5, 7), 10)}/${parseInt(st.dueDate.slice(8, 10), 10)}</span>` : ''}
      </div>
      <div class="wd-score-grid">
        ${scoreCell('○', st.ok + '<span class="wd-score-unit">回</span>', '正解', 'wd-ok')}
        ${scoreCell('×', st.ng + '<span class="wd-score-unit">回</span>', '誤答', 'wd-ng')}
        ${scoreCell('', st.streak + '<span class="wd-score-unit">回</span>', '連続正解', 'wd-streak')}
        ${scoreCell('', rate !== null ? rate + '<span class="wd-score-unit">%</span>' : '–', '正答率', 'wd-rate')}
      </div>
    </div>`;
  // 行側に単語・意味・出典・読み上げ・?が出ているので、展開内では重複させない。
  // 展開は成績から始め、意味は定義（def）がある時だけ出す
  return `<div class="wd">
    ${badges ? `<div class="wd-badges">${badges}</div>` : ''}
    ${statsBody}
    ${d.def ? sec('意味', `<div class="wd-def">${meaningWithPosHtml(d.word, d.def, '')}</div>`) : ''}
    ${similarHtml(d.word)}
    ${d.nuance ? sec('ニュアンス', `<div class="wd-text wd-nuance">${icon('bulb','ic-sm')} ${escHtml(d.nuance)}${d.alt ? `<div class="nuance-alt">${icon('swap','ic-sm')} ${escHtml(d.alt)}</div>` : ''}</div>`) : ''}
    ${sec('例文', exHtml(d.ex, d.ja) + exHtml(d.ex2, d.ja2))}
    ${(typeof structureHtml === 'function' && structureHtml(d.word, d.ex, d.ex2)) ? sec('構文', `<div class="wd-text">${structureHtml(d.word, d.ex, d.ex2)}</div>`) : ''}
    ${(typeof noteHtml === 'function' && d.noteRaw) ? noteHtml(d.noteRaw, 'wd-note') : ''}
    ${d.etymology ? `<div class="etym-box">${etymHtml(d.etymology, d.illustration)}</div>` : ''}
    ${sec('作文', ownHtml)}
  </div>`;
}
// 展開した時に作文欄を描く（解放済みの語だけ。1回だけ）
function renderDetailOwn(container, d) {
  const ownEl = container && container.querySelector('.abr-own');
  if (!ownEl || ownEl.dataset.rendered) return;
  ownEl.dataset.rendered = '1';
  const st = wordStatsOf(d.ownKey);
  renderOwnSentence(ownEl.id, d.ownKey, d.word, text =>
    text.toLowerCase().includes(d.word.toLowerCase().split(' ')[0])
      ? '' : `「${d.word}」を使った文にしてください`,
    Math.max(st.streak, OWN_SENT_MIN_REPS), d.meaning);
}
// 自分の例文の表示（解答後カード・辞書カード・通知バッジ）を今の内容にそろえる。
// 辞書一覧は作り直さず、表示中の自分の例文の部分だけ書き換える（開いているカードを閉じないため）
const ownSentCardArgs = {};
function refreshOwnSentViews() {
  updateOwnJudgeBadge();
  Object.values(ownSentCardArgs).forEach(args => {
    const el = document.getElementById(args[0]);
    if (el && !el.hidden && !el.querySelector('.own-sent-input')) renderOwnSentence(...args); // 編集中のカードは触らない
  });
  document.querySelectorAll('[data-own-sent-view]').forEach(el => {
    el.innerHTML = ownSentViewInnerHtml(el.dataset.ownSentView);
  });
}
// 判定履歴: 修正採用・再判定・文の書き換えで判定が消える前に、元の文と修正案を残す。
// 句動詞クイズスペースの「間違い語彙」ページが judgmentHistory 配列を読んで過去分を表示する。
function ownJudgmentHistoryList(entry) {
  const h = entry && entry.judgmentHistory;
  const arr = Array.isArray(h) ? h : (h && typeof h === 'object' ? Object.values(h) : []);
  return arr.filter(x => x && typeof x === 'object');
}
function archiveOwnJudgment(entry, extra) {
  if (!entry || !entry.judge || entry.judge.status !== 'fix' || !entry.judge.fixed) return false;
  const j = entry.judge;
  const rec = {
    status: 'fix',
    originalText: entry.text, text: entry.text, original: entry.text,
    fixed: j.fixed, fixedText: j.fixed, corrected: j.fixed,
    comment: j.comment || '', judgedTs: j.judgedTs || Date.now(), ts: j.judgedTs || Date.now(),
    ...(extra || {}),
  };
  const hist = ownJudgmentHistoryList(entry);
  const dup = hist.some(x => x.judgedTs === rec.judgedTs
    && (x.originalText || x.text || x.original) === rec.originalText
    && (x.fixed || x.fixedText || x.corrected) === rec.fixed);
  if (dup) { entry.judgmentHistory = hist; return false; }
  entry.judgmentHistory = [...hist, rec];
  return true;
}
function mergeOwnJudgmentHistory(entry, cloudEntry) {
  const seen = new Set(); const out = [];
  [...ownJudgmentHistoryList(entry), ...ownJudgmentHistoryList(cloudEntry)].forEach(x => {
    const k = [x.judgedTs || x.ts || '', x.originalText || x.text || x.original || '', x.fixed || x.fixedText || x.corrected || ''].join('|');
    if (!seen.has(k)) { seen.add(k); out.push(x); }
  });
  out.sort((a, b) => (a.judgedTs || a.ts || 0) - (b.judgedTs || b.ts || 0));
  return out;
}
// 旧形式（build 287以前）のローカル判定データを judgmentHistory へ移行する。
// 旧buildで直した文を採用すると、ローカルには text=直した文・ok=true のまま
// judge {status:'fix', fixed, comment, judgedTs} が残る（judgeは消されなかった）。
// 元の文は採用時に上書きされてローカルにも残っていないため、originalText は空で記録し、
// 修正文・判定コメント・判定日時だけを履歴として拾う（スペースの「間違い語彙」ページは
// 元の文が無くてもコメントと直した文を表示できる。差分の語句抽出だけはできない）。
// 未承認（採用前）の判定は現在の判定そのものなので移行対象にしない
// （クラウドへ返すと judgment ノードが消えて再判定になってしまうため）。
// 戻り値: 履歴を追加したかどうか。追加分は mergeOwnSentFromCloud の合体でクラウドへ返送される。
function migrateLegacyLocalJudgment(entry) {
  if (!entry || !entry.ok || !entry.judge || entry.judge.status !== 'fix' || !entry.judge.fixed) return false;
  // 採用後に文を少し書き換えた場合も対象にする（ok=trueで要修正判定が残っている＝採用済み）。
  // 元の文は特定できないので originalText は空のまま、修正文・コメント・日時だけ拾う。
  const j = entry.judge;
  const hist = ownJudgmentHistoryList(entry);
  const dup = hist.some(x => (x.judgedTs || x.ts) === j.judgedTs
    && (x.fixed || x.fixedText || x.corrected) === j.fixed);
  if (dup) return false;
  entry.judgmentHistory = [...hist, {
    status: 'fix',
    originalText: '', text: '', original: '',
    fixed: j.fixed, fixedText: j.fixed, corrected: j.fixed,
    comment: j.comment || '', judgedTs: j.judgedTs || entry.ts || Date.now(), ts: j.judgedTs || entry.ts || Date.now(),
    adoptedTs: entry.ts || j.judgedTs || Date.now(),
    migratedFromLocalJudge: true,
  }];
  return true;
}
// 起動時に旧ローカル判定を先に履歴へ移行しておく（クラウド取り込みが遅れても・失敗しても
// ローカルには残り、次の mergeOwnSentFromCloud でクラウドへ返送される）。
function migrateAllLegacyLocalJudgments() {
  const all = loadOwnSent();
  let changed = false;
  Object.values(all).forEach(entry => { if (migrateLegacyLocalJudgment(entry)) changed = true; });
  if (changed) saveJSON(LS_OWN_SENT, all);
  return changed;
}
// 自分の例文をクラウドへ同期する。未確認は status:"pending"（判定待ち）、確認済みは "confirmed"。
// エントリ全体を set するので、文を変えて保存し直すと古い judgment も一緒に消え、再判定の対象になる。
// 削除（ローカルに無い）場合はクラウドからも消す。送信できなかった分は未送信として残し、
// 次の起動・回線復帰・画面に戻った時に flushPendingCloud から送り直す（type 'o'）。
function pushOwnSentToCloud(key) {
  const nickname = getNickname();
  if (!nickname) return; // 名前未設定の間は端末内だけ。名前を設定した時の取り込みで送る
  if (typeof FIREBASE_CONFIG === 'undefined' || !FIREBASE_CONFIG.databaseURL) return;
  const entry = loadOwnSent()[key];
  const db = initFirebase();
  const path = `users/${nickname}/ownSentences/${sanitizeKey(key)}`;
  let job;
  if (!db) job = Promise.reject(new Error('firebase not ready')); // 認証待ち等。未送信として残す
  else if (!entry || !entry.text) job = db.ref(path).remove();
  else {
    const pm = ownSentPhraseMeaning(key, entry);
    job = db.ref(path).set({
      key, phrase: pm.phrase, meaning: pm.meaning, text: entry.text,
      ts: entry.ts || Date.now(), status: entry.ok ? 'confirmed' : 'pending',
      // コメント付き再判定: 判定側がコメントを踏まえて再判定する。rejudgeTsより古い判定は無効
      ...(!entry.ok && entry.userComment ? { userComment: entry.userComment } : {}),
      ...(!entry.ok && entry.rejudgeTs ? { rejudgeTs: entry.rejudgeTs } : {}),
      ...(ownJudgmentHistoryList(entry).length ? { judgmentHistory: ownJudgmentHistoryList(entry) } : {}),
    });
  }
  trackCloudWrite('o', key, job);
}
// ---------- 判定の署名検証（ECDSA P-256 / SHA-256、署名は raw r||s の base64url） ----------
let ownJudgeKeyPromise = null;
function base64UrlToBytes(s) {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4);
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}
async function sha256Hex(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}
// judgment が「今の文」に対する本物の判定かを確認する。textHash が文のSHA-256(hex)と一致し、
// かつ署名検証を通った場合だけ true。検証対象文字列の形式は判定側と厳密に同じにすること:
//   JSON.stringify([key, textHash, status, fixed||'', comment||'', judgedTs]) のUTF-8
async function verifyOwnJudgment(key, text, j) {
  try {
    if (!window.crypto || !crypto.subtle) return false; // 使えない環境では判定取り込みをスキップ（手動フローは維持）
    if (!j || (j.status !== 'ok' && j.status !== 'fix')) return false;
    if (typeof j.textHash !== 'string' || !/^[0-9a-f]{64}$/.test(j.textHash)) return false;
    if (typeof j.sig !== 'string' || !j.sig) return false;
    if (typeof j.judgedTs !== 'number' || !isFinite(j.judgedTs)) return false;
    if (j.fixed != null && typeof j.fixed !== 'string') return false;
    if (j.comment != null && typeof j.comment !== 'string') return false;
    if (await sha256Hex(text) !== j.textHash) return false; // 文が変わっていたら旧判定は無効
    if (!ownJudgeKeyPromise) {
      ownJudgeKeyPromise = crypto.subtle.importKey('jwk', OWN_JUDGE_PUBKEY_JWK, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    }
    const pub = await ownJudgeKeyPromise;
    const msg = JSON.stringify([key, j.textHash, j.status, j.fixed || '', j.comment || '', j.judgedTs]);
    return await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pub, base64UrlToBytes(j.sig), new TextEncoder().encode(msg));
  } catch (e) { return false; }
}
// 起動時のクラウド取り込み（pullAndMergeCloud）から呼ぶ。cloud.ownSentences をローカルへ合体させる。
// ローカルに無い語は取り込み、両方ある場合は ts が新しい方を採用する。judgment は署名検証を
// 通ったものだけ反映し、新しい判定を取り込んだら未振り返り（reviewed=false）にする。
// ローカルにだけある文（build 276以前に書いた分など）とローカルの方が新しい文はクラウドへ送る。
async function mergeOwnSentFromCloud(cloudOwn) {
  const cloud = (cloudOwn && typeof cloudOwn === 'object') ? cloudOwn : {};
  const all = loadOwnSent();
  let changed = false, newJudgments = 0;
  // 旧形式のローカル判定（採用済みだが履歴が無い分）を judgmentHistory へ移行する。
  // この後の合体で、ローカルにだけある履歴としてクラウドへ返送される。
  Object.values(all).forEach(entry => { if (migrateLegacyLocalJudgment(entry)) changed = true; });
  const pushBack = [];
  const cloudKeys = new Set();
  for (const [rawKey, c] of Object.entries(cloud)) {
    if (!c || typeof c.text !== 'string' || !c.text) continue;
    const key = (typeof c.key === 'string' && c.key) ? c.key : rawKey; // sanitize前の元のkeyで復元する
    cloudKeys.add(key);
    const local = all[key];
    const cloudTs = typeof c.ts === 'number' ? c.ts : 0;
    const mergedHistory = mergeOwnJudgmentHistory(local, c);
    let entry;
    if (!local || cloudTs > (local.ts || 0)) {
      entry = {
        text: c.text, ok: c.status === 'confirmed', ts: cloudTs || Date.now(),
        phrase: c.phrase || (local && local.phrase) || '', meaning: c.meaning || (local && local.meaning) || '',
      };
      if (local && local.text === c.text && local.judge) { entry.judge = local.judge; entry.reviewed = local.reviewed; }
      if (typeof c.userComment === 'string' && c.userComment) entry.userComment = c.userComment;
      else if (local && local.text === c.text && local.userComment) entry.userComment = local.userComment;
      if (typeof c.rejudgeTs === 'number' && c.rejudgeTs) entry.rejudgeTs = c.rejudgeTs;
      else if (local && local.text === c.text && local.rejudgeTs) entry.rejudgeTs = local.rejudgeTs;
      if (!local || local.text !== entry.text || !!local.ok !== entry.ok || (local.ts || 0) !== entry.ts) changed = true;
    } else {
      entry = local;
      if (!entry.phrase && c.phrase) { entry.phrase = c.phrase; changed = true; }
      if (!entry.meaning && c.meaning) { entry.meaning = c.meaning; changed = true; }
      if ((local.ts || 0) > cloudTs) pushBack.push(key); // ローカルの方が新しい分をクラウドへ返す
    }
    if (mergedHistory.length) {
      if (JSON.stringify(ownJudgmentHistoryList(entry)) !== JSON.stringify(mergedHistory)) changed = true;
      entry.judgmentHistory = mergedHistory;
      // ローカルにだけある履歴はクラウドへ返す
      if (JSON.stringify(ownJudgmentHistoryList(c)) !== JSON.stringify(mergedHistory)) pushBack.push(key);
    }
    // コメント付き再判定より古い判定は無効（文が同じだとtextHashも同じになるため、時刻で区別する）
    const judgmentStale = !!(entry.rejudgeTs && c.judgment && !(c.judgment.judgedTs > entry.rejudgeTs));
    if (!judgmentStale && c.judgment && await verifyOwnJudgment(key, entry.text, c.judgment)) {
      const judge = {
        status: c.judgment.status, fixed: c.judgment.fixed || '',
        comment: c.judgment.comment || '', judgedTs: c.judgment.judgedTs,
      };
      const prev = entry.judge;
      const sameJudge = prev && prev.judgedTs === judge.judgedTs && prev.status === judge.status
        && (prev.fixed || '') === judge.fixed && (prev.comment || '') === judge.comment;
      if (!sameJudge || entry.ok !== (judge.status === 'ok')) changed = true;
      if (prev && prev.judgedTs !== judge.judgedTs) archiveOwnJudgment(entry);
      if (!prev || prev.judgedTs !== judge.judgedTs) { entry.reviewed = false; newJudgments++; }
      entry.judge = judge;
      delete entry.rejudgeTs; // 再判定が届いた
      entry.ok = judge.status === 'ok'; // OKなら確認済み、要修正なら未確認のまま（採用するまで文は変えない）
      if (judge.status === 'ok') pushBack.push(key); // 確認済みとしてクラウドへ返し、判定待ちから外す
    }
    // 署名検証・textHash不一致の judgment は無視する（偽判定対策）
    all[key] = entry;
  }
  Object.keys(all).forEach(key => {
    if (!cloudKeys.has(key) && all[key] && all[key].text) pushBack.push(key);
  });
  if (changed) saveJSON(LS_OWN_SENT, all);
  updateOwnJudgeBadge();
  [...new Set(pushBack)].forEach(key => pushOwnSentToCloud(key));
  if (newJudgments) {
    toast(`自分の例文の判定が届きました（未承認${ownSentUnapprovedCount()}件）。下のメニューの「判定」から振り返れます`, 5000);
  }
  return changed;
}
// 要修正の判定にコメントを付けて再判定してもらう欄（単体ポップアップ・一覧共通）
function ownJudgeRejudgeHtml(key, o) {
  if (!o.judge || o.judge.status !== 'fix') return '';
  return `<div class="own-judge-rejudge">
    ${o.userComment ? `<div class="own-judge-label">あなたのコメント</div><div class="own-judge-comment">${escHtml(o.userComment)}</div>` : ''}
    <textarea class="own-judge-rejudge-input" rows="2" maxlength="500" placeholder="判定への補足・質問・意図の説明（例: この言い方はダメ？）" data-own-rejudge-input="${escAttr(key)}"></textarea>
    <button type="button" class="own-judge-rejudge-btn" data-own-rejudge-key="${escAttr(key)}">コメント付きで再判定してもらう</button>
  </div>`;
}
// コメント付きで再判定を依頼する。文はそのまま、古い判定を無効化して判定待ちに戻す
function requestOwnRejudge(key, comment) {
  const all = loadOwnSent();
  const o = key && all[key];
  const text = String(comment || '').replace(/\s+/g, ' ').trim();
  if (!o || !o.text || !text) return false;
  o.ok = false; o.reviewed = true; o.ts = Date.now();
  o.userComment = text; o.rejudgeTs = Date.now();
  archiveOwnJudgment(o);
  delete o.judge;
  saveJSON(LS_OWN_SENT, all);
  pushOwnSentToCloud(key); // status:"pending" + userComment/rejudgeTs で同期（古いjudgmentも消える）
  kickOwnJudgePoll();
  refreshOwnSentViews();
  return true;
}
// ---------- 判定の振り返りポップアップ ----------
let ownJudgeCurrentKey = null;
function openOwnJudgePopup(key) {
  const o = ownSentFor(key);
  if (!o || !o.judge) return;
  // 開いて振り返っても未承認のまま（直した文を採用するまで🔔一覧に残る）
  const pm = ownSentPhraseMeaning(key, o);
  const j = o.judge;
  document.getElementById('own-judge-title').innerHTML =
    `<span class="freq-pop-name">${escHtml(pm.phrase)}</span>${pm.meaning ? `<span class="own-judge-meaning">${escHtml(pm.meaning)}</span>` : ''}`;
  document.getElementById('own-judge-body').innerHTML = `
    <div class="own-judge-label">自分の例文</div>
    <div class="own-judge-text">${escHtml(o.text)}</div>
    <div class="own-judge-result ${j.status === 'ok' ? 'ok' : 'fix'}">${j.status === 'ok' ? '判定：OK（自然な使い方です）' : '判定：要修正'}</div>
    ${j.status === 'fix' && j.fixed ? `<div class="own-judge-label">直した文</div><div class="own-judge-text own-judge-fixed">${escHtml(j.fixed)}</div>` : ''}
    ${j.comment ? `<div class="own-judge-comment">${escHtml(j.comment)}</div>` : ''}
    ${j.status === 'ok' ? '<div class="own-judge-comment">この文は承認済みとして、この語の出題にも使われます。</div>' : ''}
    ${ownJudgeRejudgeHtml(key, o)}`;
  document.getElementById('own-judge-adopt').hidden = !(j.status === 'fix' && j.fixed);
  ownJudgeCurrentKey = key;
  document.getElementById('own-judge-pop').hidden = false;
  refreshOwnSentViews();
}
function closeOwnJudgePopup() {
  document.getElementById('own-judge-pop').hidden = true;
  ownJudgeCurrentKey = null;
}
// 直した文を採用して承認済みにする（単体ポップアップ・一覧ポップアップ共通）
function adoptOwnJudgeFix(key) {
  const all = loadOwnSent();
  const o = key && all[key];
  if (!o || !o.judge || !o.judge.fixed) return false;
  archiveOwnJudgment(o, { adoptedTs: Date.now() });
  o.text = o.judge.fixed; o.ok = true; o.reviewed = true; o.ts = Date.now(); delete o.userComment; delete o.rejudgeTs;
  saveJSON(LS_OWN_SENT, all);
  pushOwnSentToCloud(key); // status:"confirmed" で同期し、判定待ちから外す
  refreshOwnSentViews();
  return true;
}
// ---------- 判定一覧ポップアップ（ヘッダーの通知ボタンから開く） ----------
function ownJudgeListItemHtml(key, o) {
  const pm = ownSentPhraseMeaning(key, o);
  const j = o.judge;
  if (!j) { // 判定待ち／コメント付き再判定の結果待ち（未確認として表示）
    return `<div class="own-judge-list-item">
    <div class="own-judge-list-head"><span class="own-judge-list-phrase">${escHtml(pm.phrase)}</span>${pm.meaning ? `<span class="own-judge-meaning">${escHtml(pm.meaning)}</span>` : ''}<span class="own-judge-list-new">${o.rejudgeTs ? '再判定中' : '自動判定中'}</span></div>
    <div class="own-judge-label">自分の例文</div>
    <div class="own-judge-text">${escHtml(o.text)}</div>
    ${o.userComment ? `<div class="own-judge-label">あなたのコメント</div><div class="own-judge-comment">${escHtml(o.userComment)}</div>` : ''}
    <div class="own-judge-comment">${o.rejudgeTs ? 'コメント付きで再判定中です' : '自動判定中です'}（判定が終わり次第、この画面にすぐ反映されます）。</div>
  </div>`;
  }
  const adopted = j.status === 'fix' && j.fixed && o.text === j.fixed;
  return `<div class="own-judge-list-item">
    <div class="own-judge-list-head"><span class="own-judge-list-phrase">${escHtml(pm.phrase)}</span>${pm.meaning ? `<span class="own-judge-meaning">${escHtml(pm.meaning)}</span>` : ''}${!o.ok ? '<span class="own-judge-list-new">未承認</span>' : '<span class="own-judge-list-done">承認済み</span>'}</div>
    <div class="own-judge-label">自分の例文</div>
    <div class="own-judge-text">${escHtml(o.text)}</div>
    <div class="own-judge-result ${j.status === 'ok' ? 'ok' : 'fix'}">${j.status === 'ok' ? '判定：OK（自然な使い方です）' : (adopted ? '判定：要修正（直した文を採用済み）' : '判定：要修正')}</div>
    ${j.status === 'fix' && j.fixed && !adopted ? `<div class="own-judge-label">直した文</div><div class="own-judge-text own-judge-fixed">${escHtml(j.fixed)}</div>` : ''}
    ${j.comment ? `<div class="own-judge-comment">${escHtml(j.comment)}</div>` : ''}
    ${j.status === 'ok' ? '<div class="own-judge-comment">この文は承認済みとして、この語の出題にも使われます。</div>' : ''}
    ${j.status === 'fix' && j.fixed && !adopted ? `<button type="button" class="btn-primary own-judge-list-adopt" data-own-judge-adopt-key="${escAttr(key)}">直した文を採用して承認済みにする</button>` : ''}
    ${!adopted ? ownJudgeRejudgeHtml(key, o) : ''}
  </div>`;
}
let ownJudgeListShowAll = false; // false: 未承認のみ / true: 承認済みも含め全部表示
function renderOwnJudgeList() {
  const body = document.getElementById('own-judge-list-body');
  if (!body) return;
  const entries = Object.entries(loadOwnSent())
    .filter(([, o]) => o && o.text && (o.judge || !o.ok))
    .sort((a, b) => {
      const unA = ownSentIsUnapproved(a[1]) ? 0 : 1;
      const unB = ownSentIsUnapproved(b[1]) ? 0 : 1;
      if (unA !== unB) return unA - unB; // 未承認を先に
      return ((b[1].judge && b[1].judge.judgedTs) || b[1].rejudgeTs || 0) - ((a[1].judge && a[1].judge.judgedTs) || a[1].rejudgeTs || 0); // 新しい判定順
    });
  const approvedCount = entries.filter(([, o]) => o.ok).length;
  const toggle = document.getElementById('own-judge-list-toggle');
  if (toggle) {
    toggle.hidden = approvedCount === 0;
    toggle.textContent = ownJudgeListShowAll ? '未承認のみ表示' : `全部表示（承認済み${approvedCount}件）`;
  }
  const visible = ownJudgeListShowAll ? entries : entries.filter(([, o]) => ownSentIsUnapproved(o));
  body.innerHTML = visible.length
    ? visible.map(([key, o]) => ownJudgeListItemHtml(key, o)).join('')
    : (entries.length
      ? '<div class="own-judge-list-empty">未承認の判定はありません。<br>承認済みの判定は「全部表示」で見れます。</div>'
      : '<div class="own-judge-list-empty">まだ判定結果はありません。<br>自分の例文を保存すると、自動判定の結果がここに届きます。</div>');
}
function openOwnJudgeList() {
  ownJudgeListShowAll = false; // 開くたび未承認のみから（承認済みは非表示）
  renderOwnJudgeList(); // 一覧を開いて振り返っても消えない（直した文を採用して承認済みになるまで残る）
  document.getElementById('own-judge-list-pop').hidden = false;
  document.querySelectorAll('.st-bottom-btn').forEach(b =>
    b.classList.toggle('active', b.dataset.menu === 'judge'));
  refreshOwnSentViews();
}
function closeOwnJudgeList() {
  document.getElementById('own-judge-list-pop').hidden = true;
  if (window.syncBottomMenuActive) window.syncBottomMenuActive();
}
// ---------- 判定のリアルタイム取り込み（判定が終わったらすぐ反映する） ----------
// 判定待ち／再判定中の文がある間だけ、ownSentences ノードを Firebase のリアルタイム購読
// （db.ref(...).on('value')）で見張り、judgment が書き戻された瞬間に mergeOwnSentFromCloud へ
// 流して🔔バッジ・一覧・カード・トーストを即更新する。判定待ちが無くなったら購読を止める。
// タブが隠れている間・オフライン時は購読せず、画面に戻った時・回線復帰時に再開する。
// 購読が使えない／エラーになった場合は、従来の定期取得（判定待ちあり30秒・なし5分）に
// フォールバックする。なお判定する側（Muse）は1分間隔でキューを確認するため、
// 文を保存してから判定が始まるまでの待ちは残る（アプリ側の反映遅れだけが無くなる）。
const OWN_JUDGE_POLL_FAST_MS = 30 * 1000;
const OWN_JUDGE_POLL_SLOW_MS = 5 * 60 * 1000;
let ownJudgePollTimer = null;
let ownJudgePollInflight = false;
let ownJudgeSubRef = null;      // 購読中の db.ref
let ownJudgeSubPath = null;     // 購読中のパス（ニックネーム変更の検出用）
let ownJudgeSubCallback = null; // off() に渡すコールバック
let ownJudgeMergeChain = Promise.resolve(); // 購読イベントの merge を直列化する
function ownSentHasPending() {
  return Object.values(loadOwnSent()).some(o => o && o.text && !o.ok && !o.judge);
}
function scheduleOwnJudgePoll() {
  if (ownJudgePollTimer) clearTimeout(ownJudgePollTimer);
  // 購読中は定期取得を止め、購読状態の見直しだけを遅めに行う（判定待ちが消えたら購読解除）
  const ms = ownJudgeSubRef ? OWN_JUDGE_POLL_FAST_MS
    : (ownSentHasPending() ? OWN_JUDGE_POLL_FAST_MS : OWN_JUDGE_POLL_SLOW_MS);
  ownJudgePollTimer = setTimeout(pollOwnJudgments, ms);
}
function stopOwnJudgeSubscription() {
  if (ownJudgeSubRef && ownJudgeSubCallback) {
    try { ownJudgeSubRef.off('value', ownJudgeSubCallback); } catch (e) { /* 解除失敗は無視 */ }
  }
  ownJudgeSubRef = null; ownJudgeSubPath = null; ownJudgeSubCallback = null;
}
// 判定待ちがある間だけ購読する。条件がそろわなければ購読を止めて false を返す
function syncOwnJudgeSubscription() {
  const nickname = getNickname();
  const path = nickname ? `users/${nickname}/ownSentences` : null;
  const want = !!(path && ownSentHasPending()
    && document.visibilityState === 'visible' && navigator.onLine !== false);
  if (!want) { stopOwnJudgeSubscription(); return false; }
  if (ownJudgeSubRef && ownJudgeSubPath === path) return true; // 既に購読中
  stopOwnJudgeSubscription();
  const db = initFirebase();
  if (!db) return false; // 認証待ち等。定期取得側で再試行する
  const ref = db.ref(path);
  const cb = snap => {
    // merge は非同期（署名検証）なので、イベントが連続しても順番に処理する
    ownJudgeMergeChain = ownJudgeMergeChain.then(async () => {
      const changed = await mergeOwnSentFromCloud((snap && snap.val()) || {});
      if (changed) { refreshOwnSentViews(); refreshOwnJudgeListIfOpen(); }
      syncOwnJudgeSubscription(); // 判定がそろったら購読を止める
      scheduleOwnJudgePoll();
    }).catch(() => { /* 取り込み失敗は次のイベント／定期取得で再試行 */ });
  };
  try {
    ref.on('value', cb, () => { // 購読エラー時は定期取得にフォールバック
      if (ownJudgeSubPath === path) { stopOwnJudgeSubscription(); scheduleOwnJudgePoll(); }
    });
  } catch (e) { return false; }
  ownJudgeSubRef = ref; ownJudgeSubPath = path; ownJudgeSubCallback = cb;
  return true;
}
// 一覧ポップアップが開いていればその場で描き直す。ただしコメント入力中（フォーカス中／入力済み）の
// 欄があるときは、入力を消さないよう描き直しを見送る（バッジとカード表示は更新される）
function refreshOwnJudgeListIfOpen() {
  const pop = document.getElementById('own-judge-list-pop');
  if (!pop || pop.hidden) return;
  const inputs = pop.querySelectorAll('[data-own-rejudge-input]');
  for (const ta of inputs) {
    if (document.activeElement === ta || ta.value.trim()) return;
  }
  renderOwnJudgeList();
}
async function pollOwnJudgments() {
  if (syncOwnJudgeSubscription()) { scheduleOwnJudgePoll(); return; } // 購読中は取得不要
  if (ownJudgePollInflight) { scheduleOwnJudgePoll(); return; }
  if (document.visibilityState !== 'visible' || navigator.onLine === false) { scheduleOwnJudgePoll(); return; }
  const nickname = getNickname();
  const db = nickname ? initFirebase() : null;
  if (!nickname || !db) { scheduleOwnJudgePoll(); return; }
  ownJudgePollInflight = true;
  try {
    const snap = await db.ref(`users/${nickname}/ownSentences`).get();
    const changed = await mergeOwnSentFromCloud(snap.val() || {});
    if (changed) { refreshOwnSentViews(); refreshOwnJudgeListIfOpen(); }
  } catch (e) { /* 取得失敗は次の周期で再試行。表示はそのまま */ }
  ownJudgePollInflight = false;
  syncOwnJudgeSubscription(); // 取得で判定待ちが分かったら購読へ切り替える
  scheduleOwnJudgePoll();
}
// 保存・再判定依頼の直後は、待たずに購読を張る（判定側は1分間隔で見張っている）
function kickOwnJudgePoll() {
  if (syncOwnJudgeSubscription()) { scheduleOwnJudgePoll(); return; }
  if (ownJudgePollTimer) clearTimeout(ownJudgePollTimer);
  ownJudgePollTimer = setTimeout(pollOwnJudgments, 1000);
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') pollOwnJudgments(); // 画面に戻ったら即取得＋購読再開
  else stopOwnJudgeSubscription(); // 隠れている間は購読しない
});
window.addEventListener('online', pollOwnJudgments);
window.addEventListener('offline', stopOwnJudgeSubscription);
migrateAllLegacyLocalJudgments();
scheduleOwnJudgePoll();
// 辞書カード内のボタンは、カードの開閉クリックより先に拾う（capture）
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-own-judge-key]');
  if (!b) return;
  e.stopPropagation(); e.preventDefault();
  openOwnJudgePopup(b.dataset.ownJudgeKey);
}, true);
(function initOwnJudgePopup() {
  if (!document.getElementById('own-judge-pop')) return;
  document.getElementById('own-judge-close').addEventListener('click', closeOwnJudgePopup);
  document.getElementById('own-judge-backdrop').addEventListener('click', closeOwnJudgePopup);
  document.getElementById('own-judge-adopt').addEventListener('click', () => {
    if (!adoptOwnJudgeFix(ownJudgeCurrentKey)) { closeOwnJudgePopup(); return; }
    closeOwnJudgePopup();
    toast('直した文を採用して承認済みにしました');
  });
  document.getElementById('own-judge-list-backdrop').addEventListener('click', closeOwnJudgeList);
  document.getElementById('own-judge-body').addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-own-rejudge-key]');
    if (!b) return;
    const ta = document.querySelector(`[data-own-rejudge-input="${CSS.escape(b.dataset.ownRejudgeKey)}"]`);
    if (!ta || !ta.value.trim()) { toast('コメントを入力してください'); return; }
    if (requestOwnRejudge(b.dataset.ownRejudgeKey, ta.value)) {
      closeOwnJudgePopup();
      toast('コメント付きで再判定を依頼しました。判定が終わり次第すぐ届きます');
    }
  });
  document.getElementById('own-judge-list-toggle').addEventListener('click', () => {
    ownJudgeListShowAll = !ownJudgeListShowAll;
    renderOwnJudgeList();
  });
  document.getElementById('own-judge-list-body').addEventListener('click', e => {
    const rb = e.target.closest && e.target.closest('[data-own-rejudge-key]');
    if (rb) {
      const ta = document.querySelector(`[data-own-rejudge-input="${CSS.escape(rb.dataset.ownRejudgeKey)}"]`);
      if (!ta || !ta.value.trim()) { toast('コメントを入力してください'); return; }
      if (requestOwnRejudge(rb.dataset.ownRejudgeKey, ta.value)) {
        renderOwnJudgeList();
        toast('コメント付きで再判定を依頼しました。判定が終わり次第すぐ届きます');
      }
      return;
    }
    const b = e.target.closest && e.target.closest('[data-own-judge-adopt-key]');
    if (!b) return;
    if (adoptOwnJudgeFix(b.dataset.ownJudgeAdoptKey)) {
      renderOwnJudgeList();
      toast('直した文を採用して承認済みにしました');
    }
  });
  updateOwnJudgeBadge();
})();
// validate: 文を受け取り、問題があればメッセージ（文字列）、なければ '' を返す。null なら検証しない
function renderOwnSentence(elId, key, phrase, validate, reps, meaning) {
  key = ownSentKey(key);
  const el = document.getElementById(elId);
  if (!el) return;
  ownSentCardArgs[elId] = [elId, key, phrase, validate, reps, meaning];
  const draw = (editing) => {
    const saved = ownSentFor(key);
    if (!saved && reps < OWN_SENT_MIN_REPS) { el.hidden = true; el.innerHTML = ''; return; }
    el.hidden = false;
    if (saved && !editing) {
      const hint = saved.ok
        ? '承認済みの文は、この語の出題にも使われます。'
        : (saved.judge && saved.judge.status === 'fix'
          ? '判定で要修正でした。「判定を振り返る」から直した文を確認できます。'
          : (saved.rejudgeTs
            ? 'コメント付きで再判定中です（判定が終わり次第、この画面にすぐ反映されます）。'
            : '自動判定中です（判定が終わり次第、この画面にすぐ反映されます）。'));
      el.innerHTML = `<div class="own-sent-title">${icon('pen','ic-sm')} 自分の例文<span class="${saved.ok ? 'own-sent-ok' : 'own-sent-ng'}">${saved.ok ? '承認済み' : '未承認'}</span>${ownSentJudgeBadgeHtml(key, saved)}</div>
        <div class="own-sent-text">${escHtml(saved.text)}</div>
        <div class="own-sent-btns">
          ${saved.judge ? `<button type="button" data-own-judge-key="${escAttr(key)}">判定を振り返る</button>` : ''}
          <button type="button" data-a="edit">編集</button>
          <button type="button" data-a="del">削除</button>
        </div>
        <div class="own-sent-hint">${hint}</div>`;
    } else {
      el.innerHTML = `<div class="own-sent-title">${icon('pen','ic-sm')} 自分の例文を書いてみよう</div>
        <div class="own-sent-hint">${reps >= OWN_SENT_MIN_REPS ? reps + '回続けて正解しました。' : ''}「${escHtml(phrase)}」を使って、自分の経験や仕事の話を1文で。</div>
        <textarea class="own-sent-input" rows="2" maxlength="300" placeholder="例: ${escAttr(phrase)} を使った自分の文">${saved ? escHtml(saved.text) : ''}</textarea>
        <div class="own-sent-msg" hidden></div>
        <div class="own-sent-btns"><button type="button" data-a="save">保存</button>${saved ? '<button type="button" data-a="cancel">やめる</button>' : ''}</div>`;
    }
  };
  el.onclick = (e) => {
    const b = e.target.closest('button[data-a]');
    if (!b) return;
    const act = b.dataset.a;
    const all = loadOwnSent();
    if (act === 'save') {
      const ta = el.querySelector('.own-sent-input');
      const text = (ta.value || '').replace(/\s+/g, ' ').trim();
      const msg = el.querySelector('.own-sent-msg');
      const err = !text ? '文を入力してください' : (validate ? validate(text) : '');
      if (err) { msg.hidden = false; msg.textContent = err; return; }
      const prev = all[key];
      const sameText = !!(prev && prev.text === text);
      if (prev && !sameText) archiveOwnJudgment(prev);
      all[key] = {
        text, ok: !!(sameText && prev.ok), ts: Date.now(), phrase, meaning: meaning || '',
        // 文が変わったら旧判定は無効。同じ文の保存し直しでは判定と振り返り状態を保つ
        ...(sameText && prev.judge ? { judge: prev.judge, reviewed: prev.reviewed } : {}),
        ...(sameText && prev.userComment ? { userComment: prev.userComment } : {}),
        ...(sameText && prev.rejudgeTs && !prev.judge ? { rejudgeTs: prev.rejudgeTs } : {}),
        ...(prev && ownJudgmentHistoryList(prev).length ? { judgmentHistory: ownJudgmentHistoryList(prev) } : {}),
      };
      saveJSON(LS_OWN_SENT, all);
      pushOwnSentToCloud(key);
      if (!all[key].ok) kickOwnJudgePoll();
      toast(all[key].ok ? '自分の例文を保存しました' : '自分の例文を保存しました。自動判定の判定が終わり次第すぐ届きます');
      draw(false);
    } else if (act === 'edit') { draw(true); }
    else if (act === 'cancel') { draw(false); }
    else if (act === 'del') {
      if (!confirm('この例文を削除しますか？')) return;
      delete all[key]; saveJSON(LS_OWN_SENT, all); pushOwnSentToCloud(key); draw(false); updateOwnJudgeBadge();
    }
  };
  draw(false);
}
function srsNewPool(words) {
  return words.filter(w => isNewWord(wordKey(w)));
}

function recordResult(verb, method) {
  // method: 'first'（記録なし対象）| 'hint' | 'choice' | 'wrong'
  const weak = loadJSON(LS.WEAK, {});
  if (method !== 'wrong') {
    // 正解した（ヒント・4択を使っていても）ので、直近の状態として苦手リストから外す
    if (weak[verb]) delete weak[verb];
  } else {
    if (!weak[verb]) weak[verb] = { hint: 0, choice: 0, wrong: 0, okStreak: 0 };
    weak[verb].wrong = (weak[verb].wrong || 0) + 1;
  }
  saveJSON(LS.WEAK, weak);
}

// ===================== 単語ごとの回答履歴（単語帳の色分け用） =====================
const LS_ANSWERED = 'pv_answered';
function recordAnswered(verb, ok) {
  const data = loadJSON(LS_ANSWERED, {});
  if (!data[verb]) data[verb] = { ok: 0, ng: 0, totalNg: 0 };
  if (typeof data[verb].totalNg !== 'number') data[verb].totalNg = data[verb].ng || 0; // 旧データ互換：現在の連続誤答分だけは救済
  if (ok) { data[verb].ok++; data[verb].ng = 0; } else { data[verb].ng++; data[verb].totalNg++; }
  data[verb].lastAt = Date.now(); // 最後に解答した日時（苦手語クイズの出題順に使う）
  saveJSON(LS_ANSWERED, data);
}

// ===================== 一意キー移行（同表記・別意味の語の記録混同を解消） =====================
// 以前は表記(baseForm)をキーに正答/誤答・苦手・復習を記録していたため、
// put on / put on*2 のような「同じ表記で意味違い」の語同士で記録が混ざっていた。
// 一意に対応語が特定できるものだけ新キー(wordKey)に引き継ぎ、あいまいなものは事故を避けるため破棄する。
function buildBaseFormIndex() {
  const byBase = {};
  allWords().forEach(w => {
    const b = baseForm(w.verb);
    (byBase[b] = byBase[b] || []).push(w);
  });
  return byBase;
}
// 表記ベースの古いキーを新しいwordKeyに解決する。すでに新形式なら（該当語が見つかるので）そのまま返す。
// あいまい（同表記で複数語）または該当なしの場合は null。
function resolveLegacyKey(key, byBase) {
  if (findWordByKey(key)) return key;
  const matches = byBase[key];
  if (matches && matches.length === 1) return wordKey(matches[0]);
  return null;
}
function migrateToWordKeys() {
  const FLAG = 'pv_migrated_wordkey_v1';
  if (localStorage.getItem(FLAG) === '1') return;
  const byBase = buildBaseFormIndex();
  function migrateStore(storageKey) {
    const old = loadJSON(storageKey, {});
    const next = {};
    Object.entries(old).forEach(([k, v]) => {
      const matches = byBase[k];
      if (!matches) { next[k] = v; return; } // 該当なし＝すでに新形式か、削除済みの語。そのまま保持
      if (matches.length === 1) { next[wordKey(matches[0])] = v; } // 一意に特定できる場合だけ引き継ぐ
      // matches.length >= 2（あいまいな同表記語）は引き継がない
    });
    saveJSON(storageKey, next);
  }
  migrateStore(LS_ANSWERED);
  migrateStore(LS.WEAK);
  migrateStore(LS.SRS);
  localStorage.setItem(FLAG, '1');
}
migrateToWordKeys();

// ===================== 苦手語(WEAK)と正答/誤答(ANSWERED)の整合性を一度だけ揃える =====================
// 本来この2つは常にセットで更新されるが、過去のデータや直前のキー移行で片方だけ記録が
// 残っている（＝苦手語リストと辞書タブの「要復習」件数がズレる）ケースがあるため、一度だけ統一する。
function reconcileWeakAndAnswered() {
  const FLAG = 'pv_reconciled_weak_answered_v1';
  if (localStorage.getItem(FLAG) === '1') return;
  const weak = loadJSON(LS.WEAK, {});
  const answered = loadJSON(LS_ANSWERED, {});
  const allKeys = new Set([...Object.keys(weak), ...Object.keys(answered)]);
  let weakChanged = false, answeredChanged = false;
  allKeys.forEach(key => {
    const inWeak = !!weak[key];
    const ngPositive = !!(answered[key] && answered[key].ng > 0);
    if (inWeak && !ngPositive) {
      if (!answered[key]) answered[key] = { ok: 0, ng: 0, totalNg: 0 };
      const n = Math.max(1, weak[key].wrong || 1);
      answered[key].ng = n;
      answered[key].totalNg = (answered[key].totalNg || 0) + n;
      answeredChanged = true;
    } else if (!inWeak && ngPositive) {
      weak[key] = { hint: 0, choice: 0, wrong: answered[key].ng, okStreak: 0 };
      weakChanged = true;
    }
  });
  if (weakChanged) saveJSON(LS.WEAK, weak);
  if (answeredChanged) saveJSON(LS_ANSWERED, answered);
  localStorage.setItem(FLAG, '1');
}
reconcileWeakAndAnswered();

// ===================== クラウド経由で再混入した旧形式キーの重複を一度だけ掃除する =====================
// クラウド上のデータ(users/{name}/weak・srs・answered)が新形式キーへの移行前のまま残っていたため、
// 同期のたびに旧形式キー(例: "go up to")が新形式キー("n42")と共存し、同じ語が二重に表示されていた。
// pullAndMergeCloud側は修正済みだが、既にローカルに紛れ込んでしまった重複はここで一度だけ片付ける。
function cleanupDuplicateLegacyKeys() {
  const FLAG = 'pv_cleaned_legacy_dup_v1';
  if (localStorage.getItem(FLAG) === '1') return;
  const byBase = buildBaseFormIndex();
  function cleanStore(storageKey) {
    const old = loadJSON(storageKey, {});
    const next = {};
    Object.entries(old).forEach(([k, v]) => {
      if (findWordByKey(k)) { next[k] = v; return; } // すでに新形式の正しいキー
      const matches = byBase[k];
      if (!matches || matches.length !== 1) return; // あいまい・該当なしの旧形式キーは破棄
      const resolved = wordKey(matches[0]);
      if (next[resolved]) return; // 新形式側に既にエントリがあるので、旧形式の重複は破棄
      next[resolved] = v; // 新形式側に無ければ、旧形式の記録を正しいキーへ移す
    });
    saveJSON(storageKey, next);
  }
  cleanStore(LS_ANSWERED);
  cleanStore(LS.WEAK);
  cleanStore(LS.SRS);
  localStorage.setItem(FLAG, '1');
}
cleanupDuplicateLegacyKeys();

// ===================== 重複語の学習記録の合算（build 358） =====================
// DUP_KEEP の組と、句動詞・熟語と同じつづりのabceed単語の記録を、残した側へ足し込む。
// 残した側の記録に mg: { 消した側のキー: {ok, ng} }（＝何回分を足したか）を持たせ、増えた差分だけを足す。
// これで、何度起動しても・クラウドから古い記録が戻っても・別の端末で開いても二重に足されない。
function dupStoresOf(target) {
  return target.charAt(0) === 'n'
    ? { ans: 'pv_answered', weak: 'pv_weak', srs: 'pv_srs', kimon: 'pv_kimon' }
    : { ans: 'pv_idiom_answered', weak: 'pv_idiom_weak', srs: 'pv_idiom_srs', kimon: 'pv_idiom_kimon' };
}
function dupWordOfKey(key) {
  if (/^n\d+$/.test(key)) { const w = PV_DATA.find(x => 'n' + x.no === key); return w ? dupWordKey(baseForm(w.verb)) : ''; }
  if (/^i\d+$/.test(key) && typeof IDIOM_DATA !== 'undefined') { const it = IDIOM_DATA.find(x => 'i' + x.no === key); return it ? dupWordKey(it.phrase) : ''; }
  return '';
}
const dupTotalNg = r => (r ? (typeof r.totalNg === 'number' ? r.totalNg : (r.ng || 0)) : 0);
// 同じ語の記録2つ（端末とクラウド）を1つにする。足し込んだ分(mg)を除いた素の回数は多い方、mgも元ごとに多い方。
function dupCombine(a, b) {
  const ma = (a && a.mg) || {}, mb = (b && b.mg) || {}, mg = {};
  [...Object.keys(ma), ...Object.keys(mb)].forEach(k => {
    const x = ma[k] || {}, y = mb[k] || {};
    mg[k] = { ok: Math.max(x.ok || 0, y.ok || 0), ng: Math.max(x.ng || 0, y.ng || 0) };
  });
  const sum = (m, f) => Object.values(m).reduce((n, v) => n + (v[f] || 0), 0);
  const ok = Math.max(0, ((a && a.ok) || 0) - sum(ma, 'ok'), ((b && b.ok) || 0) - sum(mb, 'ok')) + sum(mg, 'ok');
  const totalNg = Math.max(0, dupTotalNg(a) - sum(ma, 'ng'), dupTotalNg(b) - sum(mb, 'ng')) + sum(mg, 'ng');
  return Object.keys(mg).length ? { ok, totalNg, mg } : { ok, totalNg };
}
// sources: { 消した側のキー: { to, rec, srs, kimon } } を残した側へ足す。変わったら true
function addDupSources(sources) {
  const cache = {}, dirty = new Set();
  const get = k => cache[k] || (cache[k] = loadJSON(k, {}));
  Object.entries(sources).forEach(([src, s]) => {
    if (!s.rec && !s.srs) return;
    const st = dupStoresOf(s.to), ans = get(st.ans), pk = sanitizeKey(src);
    const had = ans[s.to], t = had || { ok: 0, ng: 0, totalNg: 0 };
    const prev = t.mg && t.mg[pk], r = s.rec || {};
    const dOk = Math.max(0, (r.ok || 0) - ((prev && prev.ok) || 0));
    const dNg = Math.max(0, dupTotalNg(r) - ((prev && prev.ng) || 0));
    if (prev && !dOk && !dNg) return;
    // 連続誤答は最後に解いた側に合わせる。日時が無い記録があれば要復習を優先（多い方）
    t.totalNg = dupTotalNg(t);
    t.ng = !had ? (r.ng || 0) : (r.lastAt && t.lastAt) ? (r.lastAt > t.lastAt ? (r.ng || 0) : (t.ng || 0)) : Math.max(t.ng || 0, r.ng || 0);
    t.ok = (t.ok || 0) + dOk;
    t.totalNg += dNg;
    const lastAt = Math.max(t.lastAt || 0, r.lastAt || 0);
    if (lastAt) t.lastAt = lastAt;
    t.mg = Object.assign({}, t.mg, { [pk]: { ok: Math.max((prev && prev.ok) || 0, r.ok || 0), ng: Math.max((prev && prev.ng) || 0, dupTotalNg(r)) } });
    ans[s.to] = t; dirty.add(st.ans);
    if (t.ng > 0 && !get(st.weak)[s.to]) {
      get(st.weak)[s.to] = s.to.charAt(0) === 'n' ? { hint: 0, choice: 0, wrong: t.ng, okStreak: 0 } : { wrong: t.ng };
      dirty.add(st.weak);
    }
    if (prev) return; // 復習間隔などは最初の1回だけ引き継ぐ
    if (s.srs && s.srs.dueDate) {
      const srs = get(st.srs), c = srs[s.to];
      // 期限は早い方、段階（連続正解）は大きい方
      srs[s.to] = !c ? { interval: s.srs.interval || 1, dueDate: s.srs.dueDate, reps: s.srs.reps || 0 }
        : Object.assign({}, c, { dueDate: !c.dueDate || s.srs.dueDate < c.dueDate ? s.srs.dueDate : c.dueDate,
            interval: Math.max(c.interval || 1, s.srs.interval || 1), reps: Math.max(c.reps || 0, s.srs.reps || 0) });
      dirty.add(st.srs);
    }
    if (s.kimon && !get(st.kimon)[s.to]) { get(st.kimon)[s.to] = { streak: s.kimon.streak || 0 }; dirty.add(st.kimon); }
  });
  dirty.forEach(k => saveJSON(k, cache[k]));
  return dirty.size > 0;
}
// クラウドの取り込み前に、消した側の熟語の記録を抜き出す（クラウド上の元データは消さずに残す）
function takeRetiredCloud(cloud) {
  const out = {};
  Object.keys(DUP_KEEP).filter(k => /^i\d+$/.test(k)).forEach(k => {
    const rec = cloud.idiomAnswered && cloud.idiomAnswered[k], srs = cloud.idiomSrs && cloud.idiomSrs[k];
    if (rec || srs) out[k] = { to: DUP_KEEP[k], rec, srs };
    ['idiomAnswered', 'idiomSrs', 'idiomWeak'].forEach(n => { if (cloud[n]) delete cloud[n][k]; });
  });
  return out;
}
// 端末内の消した側の記録（＋クラウドから抜き出した分）を合算し、端末内の消した側を片づける
function absorbDuplicates(retiredCloud) {
  try {
    const idAns = loadJSON('pv_idiom_answered', {}), idSrs = loadJSON('pv_idiom_srs', {});
    const idWeak = loadJSON('pv_idiom_weak', {}), idKimon = loadJSON('pv_idiom_kimon', {});
    const ab = loadJSON('abceed_progress', {}), local = {};
    Object.entries(DUP_KEEP).forEach(([k, to]) => {
      if (/^i\d+$/.test(k) && (idAns[k] || idSrs[k])) local[k] = { to, rec: idAns[k], srs: idSrs[k], kimon: idKimon[k] };
    });
    const exact = {};
    const addExact = (word, key) => { const w = dupWordKey(word); if (w && !exact[w]) exact[w] = key; };
    PV_DATA.forEach(w => addExact(baseForm(w.verb), 'n' + w.no));
    (typeof IDIOM_DATA !== 'undefined' ? IDIOM_DATA : []).forEach(it => addExact(it.phrase, 'i' + it.no));
    Object.entries(ab).forEach(([word, p]) => {
      const to = DUP_KEEP['abceed:' + word] || exact[dupWordKey(word)];
      if (!to || !p) return;
      local['abceed:' + word] = { to,
        rec: { ok: p.ok || 0, ng: !p.streak && p.ng ? 1 : 0, totalNg: p.ng || 0, lastAt: p.lastAt },
        srs: p.dueDate ? { dueDate: p.dueDate, interval: p.interval || p.intervalDays || 1, reps: p.streak || 0 } : null };
    });
    let changed = false;
    if (Object.keys(local).length) {
      // 念のため、統合前の記録を端末内に控えておく
      const bak = loadJSON('pv_dup_backup_358', {});
      Object.entries(local).forEach(([k, v]) => { if (!bak[k]) bak[k] = v; });
      saveJSON('pv_dup_backup_358', bak);
      if (addDupSources(local)) changed = true;
      Object.keys(local).forEach(k => {
        if (k.startsWith('abceed:')) delete ab[k.slice(7)];
      });
      saveJSON('abceed_progress', ab);
    }
    // addDupSources が書き換えた後の内容から、消した側だけを取り除く
    ['pv_idiom_answered', 'pv_idiom_srs', 'pv_idiom_weak', 'pv_idiom_kimon'].forEach(store => {
      const d = loadJSON(store, {});
      const gone = Object.keys(d).filter(k => DUP_KEEP[k]);
      if (gone.length) { gone.forEach(k => delete d[k]); saveJSON(store, d); }
    });
    if (retiredCloud && addDupSources(retiredCloud)) changed = true;
    migrateDupMarks();
    return changed;
  } catch (e) { return false; }
}
// ★マーク・「?」マークも残した側へ付け替える
function migrateDupMarks() {
  const stars = loadJSON('pv_marked', []);
  if (stars.some(k => DUP_KEEP[k])) saveJSON('pv_marked', [...new Set(stars.map(dupAliasKey))]);
  const marks = loadJSON('pv_study_question_marks', {});
  let changed = false;
  Object.keys(marks).forEach(mk => {
    const m = mk.match(/^(?:(.*):)?(?:idiom:(i\d+)|(abceed:.+))$/);
    const to = m && DUP_KEEP[m[2] || m[3]];
    if (!to) return;
    const pv = to.charAt(0) === 'n';
    const range = m[1] ? m[1].replace(/^(word|idiom|pv)(?=-)/, pv ? 'pv' : 'idiom') + ':' : '';
    marks[range + (pv ? 'pv:' : 'idiom:') + to] = marks[mk];
    delete marks[mk]; changed = true;
  });
  if (changed) saveJSON('pv_study_question_marks', marks);
}
// 合算した語のうち、クラウドの値と違うものだけを送る
function pushDupTargets(cloud) {
  const sig = r => { const c = dupCombine(r, null); return JSON.stringify([c.ok, c.totalNg, Object.entries(c.mg || {}).sort()]); };
  [['pv_answered', 'answered', pushWordStateByKey], ['pv_idiom_answered', 'idiomAnswered', pushIdiomStateToCloud]].forEach(([store, node, push]) => {
    const remote = cloud[node] || {};
    Object.entries(loadJSON(store, {})).forEach(([k, r]) => {
      if (r && r.mg && (!remote[k] || sig(remote[k]) !== sig(r))) push(k);
    });
  });
}
absorbDuplicates();

// 正答数・通算誤答数（苦手判定用の直近ngとは別に、累積で保持）
function answerCountsOf(verb) {
  const data = loadJSON(LS_ANSWERED, {});
  const rec = data[verb];
  if (!rec) return { ok: 0, ng: 0 };
  const ng = typeof rec.totalNg === 'number' ? rec.totalNg : (rec.ng || 0); // totalNg未生成の語は現在の連続誤答数で代用
  return { ok: rec.ok || 0, ng };
}
function answerStatsHtml(verb) {
  const c = answerCountsOf(verb);
  return `これまで<span class="stat-ok">○${c.ok}回</span>／<span class="stat-ng">×${c.ng}回</span>`;
}
function etymHtml(etymology) {
  const lines = String(etymology).split('\n').map(l => escHtml(l)).join('<br>');
  return `<div class="etym-title">${icon('bulb','ic-sm')}語源でおぼえる</div><div class="etym-row"><div class="etym-body">${lines}</div></div>`;
}
function wordStatusClass(key) {
  const answered = loadJSON(LS_ANSWERED, {});
  const rec = answered[key];
  if (rec) return rec.ng > 0 ? ' status-ng' : ' status-ok';
  // ANSWEREDに記録が無くてもSRS側に記録があれば「学習済み」扱いにする（isNewWordと判定基準を統一）
  if (loadSrs()[key]) return ' status-ok';
  return '';
}

function logToday(correct) {
  const log = loadJSON(LS.LOG, {});
  const key = todayKey();
  if (!log[key]) log[key] = { solved: 0, correct: 0 };
  log[key].solved++;
  if (correct) log[key].correct++;
  saveJSON(LS.LOG, log);
}
// 個別の問題履歴（いつ・どのモードで・どの語を・正解したか）を記録する
function recordAnswerLog(mode, word, ok, sessionId) {
  recordGenericAnswerLog(mode, baseForm(word.verb), wordKey(word), ok, sessionId);
}
// abceed単語・MY辞書など、句動詞以外の回答も同じ回答ログに入れる。
// これが無いと dailyCounts（その日の回答数）に数えられず、途中でやめた分どころか
// 解き切った分もカウントされなかった。押すたびに1件記録してクラウドへ送る。
function recordGenericAnswerLog(mode, verb, key, ok, sessionId) {
  const log = loadJSON(LS.ANSWER_LOG, {});
  const dateKey = todayKey();
  if (!log[dateKey]) log[dateKey] = [];
  // t: 回答した時刻（学習時間の計算用。build 365から記録。旧エントリには無い）
  log[dateKey].push({ m: mode, v: verb, k: key, ok: !!ok, s: sessionId, t: Date.now() });
  saveJSON(LS.ANSWER_LOG, log);
  pushAnswerLogToCloud(dateKey, log[dateKey]);
}
// ---------- 学習時間の計算 ----------
// その日の回答時刻（t付きエントリ）を並べ、連続する回答間隔の合計を学習時間とする。
// 間隔が180秒を超えたら休憩とみなして数えない。最初の1問目の前は数えないので、
// t付きが1問だけの日は0分。tの無い旧エントリは計算に入れない。
const STUDY_GAP_MAX_MS = 180 * 1000;
function studyMinutesOfEntries(entries) {
  if (!Array.isArray(entries)) return 0;
  const ts = entries
    .map(e => (e && typeof e.t === 'number' && e.t > 0) ? e.t : null)
    .filter(t => t !== null)
    .sort((a, b) => a - b);
  let ms = 0;
  for (let i = 1; i < ts.length; i++) {
    const gap = ts[i] - ts[i - 1];
    if (gap > 0 && gap <= STUDY_GAP_MAX_MS) ms += gap;
  }
  return Math.round(ms / 6000) / 10; // 分（小数1桁）
}
function formatStudyMinutes(minutes) {
  // 表示は整数分に切り捨て（記録値自体は小数1桁のまま）
  return Math.floor(minutes || 0) + '分';
}
// 日別の学習時間と問題数。minutes は t付き記録が無い日は null（不明＝表示は「—」）
function dailyStudyStats(dateKey) {
  const entries = (loadJSON(LS.ANSWER_LOG, {}))[dateKey];
  if (!Array.isArray(entries) || !entries.length) return { minutes: null, count: 0 };
  const timed = entries.filter(e => e && typeof e.t === 'number' && e.t > 0).length;
  return { minutes: timed ? studyMinutesOfEntries(entries) : null, count: entries.length };
}
// ---------- クラウド送信の取りこぼし対策 ----------
// 機内モードなど回線が無い間に書いた記録は、Firebase の送信待ちとしてアプリのメモリにしか残らない。
// その間にアプリが終了すると届かないので、送信が完了するまで「未送信」の印を端末に残し、
// 次の起動・回線復帰・画面に戻った時に、端末側の記録からその分だけ送り直す。
const PENDING_KEY = 'pv_cloud_pending';
const pendingInflight = {}; // 今のセッションで送信待ち・送信中の件数（id → 件数）。これは自動で送られるので再送しない
function loadPending() { try { return JSON.parse(localStorage.getItem(PENDING_KEY)) || {}; } catch (e) { return {}; } }
function savePending(p) { try { localStorage.setItem(PENDING_KEY, JSON.stringify(p)); } catch (e) {} }
// 送信できなかった分に「未送信」の印だけ付ける（db未接続・名前未設定でも取りこぼさない）
function markPending(type, key) {
  const p = loadPending(); p[type + ':' + key] = 1; savePending(p);
  updateOfflineBadge();
}
// オフライン中／未同期がある間だけ、小さな表示を出す（普段は何も出ない）
function updateOfflineBadge() {
  const el = document.getElementById('offline-badge');
  if (!el) return;
  const n = Object.keys(loadPending()).length;
  const offline = navigator.onLine === false;
  if (!offline && !n) { el.hidden = true; return; }
  el.textContent = offline
    ? (n ? `オフライン・未同期${n}件` : 'オフライン')
    : `未同期${n}件`;
  el.hidden = false;
}
window.updateOfflineBadge = updateOfflineBadge;
function trackCloudWrite(type, key, promise) {
  const id = type + ':' + key;
  const p = loadPending(); p[id] = 1; savePending(p);
  pendingInflight[id] = (pendingInflight[id] || 0) + 1;
  const done = (ok) => {
    pendingInflight[id]--;
    if (pendingInflight[id] <= 0) {
      delete pendingInflight[id];
      if (ok) { const q = loadPending(); delete q[id]; savePending(q); }
    }
  };
  updateOfflineBadge();
  Promise.resolve(promise).then(() => { done(true); updateOfflineBadge(); }, () => { done(false); updateOfflineBadge(); });
}
let flushingPending = false;
function flushPendingCloud() {
  if (flushingPending || navigator.onLine === false) return;
  const nickname = getNickname();
  if (!nickname) return;
  const ids = Object.keys(loadPending()).filter(id => !pendingInflight[id]);
  if (!ids.length) return;
  const db = initFirebase();
  if (!db) return;
  flushingPending = true;
  setTimeout(() => { flushingPending = false; }, 3000);
  ids.forEach(id => {
    const i = id.indexOf(':');
    const type = id.slice(0, i), key = id.slice(i + 1);
    if (type === 'o') pushOwnSentToCloud(key);
    else if (type === 'w') pushWordStateByKey(key);
    else if (type === 'p') {
      const j = key.indexOf(':');
      if (j > 0) pushProgressToCloud(key.slice(0, j) === 'abceedProgress' ? 'abceed_progress' : 'pv_study_progress', key.slice(j + 1));
    }
    else if (type === 'i') pushIdiomStateToCloud(key);
    else if (type === 'd') pushMyDictToCloud();
    else if (type === 'y') pushMyWordsToCloud();
    else if (type === 'm') pushQuestionMarksToCloud();
    else if (type === 'a') {
      const entries = (loadJSON(LS.ANSWER_LOG, {}))[key];
      if (entries) pushAnswerLogToCloud(key, entries); else { const q = loadPending(); delete q[id]; savePending(q); }
    } else if (type === 'l') {
      // 日別の回答数は、クラウドと端末の大きいほうを採用する（二重に数えない）
      const local = (loadJSON(LS.LOG, {}))[key];
      if (!local) { const q = loadPending(); delete q[id]; savePending(q); return; }
      const base = `users/${nickname}/log/${key}`;
      trackCloudWrite('l', key, db.ref(base).get().then(snap => {
        const c = snap.val() || {};
        // 解いた数が端末側以上なら、正解数は端末側を正とする
        // （オフライン中の「正解の取り消し」訂正も反映するため）。
        // 別端末が先に進んでいる場合は大きい方を残して二重に数えない。
        const solved = Math.max(local.solved || 0, c.solved || 0);
        const correct = (local.solved || 0) >= (c.solved || 0)
          ? (local.correct || 0)
          : Math.max(local.correct || 0, c.correct || 0);
        return db.ref(base).set({ solved, correct });
      }));
    }
  });
}
window.addEventListener('online', () => { updateOfflineBadge(); flushPendingCloud(); });
window.addEventListener('offline', updateOfflineBadge);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') flushPendingCloud(); });
// onlineイベントが飛ばない復帰（機内モード解除直後など）に備えた定期チェック
setInterval(() => { updateOfflineBadge(); flushPendingCloud(); }, 60000);
document.addEventListener('DOMContentLoaded', updateOfflineBadge);

// 回答ログ（1日分）を、クラウド側と端末側で合体させる。
// セッションID（s）は1つの端末でしか生まれないので、セッション単位で分ければ
// 別端末同士の記録が混ざらない。同じセッション同士は「多い方」を採用し、
// 同数なら端末側（今まさに回答・訂正した側）を優先する。
function mergeAnswerLogEntries(cloudEntries, localEntries) {
  const norm = (v) => {
    if (Array.isArray(v)) return v;
    if (v && typeof v === 'object') return Object.keys(v).sort((a, b) => a - b).map(k => v[k]);
    return [];
  };
  const group = (arr) => {
    const m = new Map();
    arr.forEach(e => {
      const s = (e && e.s) || '';
      if (!m.has(s)) m.set(s, []);
      m.get(s).push(e);
    });
    return m;
  };
  const cArr = norm(cloudEntries), lArr = norm(localEntries);
  const cg = group(cArr), lg = group(lArr);
  const out = [];
  const seen = new Set();
  cArr.forEach(e => {
    const s = (e && e.s) || '';
    if (seen.has(s)) return;
    seen.add(s);
    const c = cg.get(s) || [], l = lg.get(s) || [];
    out.push(...(c.length > l.length ? c : l));
  });
  lArr.forEach(e => {
    const s = (e && e.s) || '';
    if (seen.has(s)) return;
    seen.add(s);
    out.push(...(lg.get(s) || []));
  });
  return out;
}

function pushAnswerLogToCloud(dateKey, entries) {
  const db = initFirebase();
  const nickname = getNickname();
  if (!db || !nickname) { markPending('a', dateKey); return; }
  // 端末の内容でいきなり上書きせず、まずクラウド側と合体させてから書く。
  // 記録の少ない別のブラウザで解き始めても、その日の記録が消えないようにするため。
  const job = db.ref(`users/${nickname}/answerLog/${dateKey}`).get().then(snap => {
    const merged = mergeAnswerLogEntries(snap.val(), entries);
    // 端末側も合体結果にそろえる（次回からどちらで開いても同じ内容になる）
    const all = loadJSON(LS.ANSWER_LOG, {});
    if ((all[dateKey] || []).length !== merged.length) { all[dateKey] = merged; saveJSON(LS.ANSWER_LOG, all); }
    return Promise.all([
      db.ref(`users/${nickname}/answerLog/${dateKey}`).set(merged),
      // 日別の回答数（数字のみ）を公開カウンタにも記録する。
      // Muse がログインなしでその日の進捗（解いた問題数）を確認するために使う。
      // 回答内容は含まない。読み取り側は dailyCounts のみ公開ルールで許可される。
      db.ref(`dailyCounts/${nickname}/${dateKey}`).set(merged.length),
      // 日別の学習時間（分、数字のみ）も同じタイミングで記録する。
      // 回答間隔の合計で、3分を超える間隔は休憩として除く（studyMinutesOfEntries）。
      db.ref(`dailyMinutes/${nickname}/${dateKey}`).set(studyMinutesOfEntries(merged))
    ]);
  });
  trackCloudWrite('a', dateKey, job);
}
// ---------- 公開カウンタ(dailyCounts)の過去分バックフィル ----------
// dailyCounts は 2026-11-16 から記録し始めたため、それ以前に解いた日は公開カウンタに無い。
// 起動時のクラウド取り込みのついでに、回答ログ(クラウド+端末)の件数から過去分を補う。
// dailyCounts に入れるのは「その日に解いた問題数」だけ。回答内容は含めない。
let dailyCountsBackfilled = false;
function backfillDailyCounts(nickname, cloudAnswerLog, cloudDailyLog) {
  if (dailyCountsBackfilled || !nickname) return;
  dailyCountsBackfilled = true;
  const db = initFirebase();
  if (!db) return;
  const counts = {};
  if (cloudAnswerLog && typeof cloudAnswerLog === 'object') {
    Object.entries(cloudAnswerLog).forEach(([date, entries]) => {
      if (Array.isArray(entries)) counts[date] = entries.length;
    });
  }
  const localLog = loadJSON(LS.ANSWER_LOG, {});
  Object.entries(localLog).forEach(([date, entries]) => {
    if (Array.isArray(entries)) counts[date] = Math.max(counts[date] || 0, entries.length);
  });
  // 日別ログ（デイリーチャンピオン等の集計元）は回答ログより古い日（2026年8月など）も
  // 残っているので、そちらも候補にする。solved が「その日に解いた問題数」。
  const mergeDailyLog = (dailyLog) => {
    if (!dailyLog || typeof dailyLog !== 'object') return;
    Object.entries(dailyLog).forEach(([date, d]) => {
      const solved = (d && d.solved) || 0;
      if (solved > 0) counts[date] = Math.max(counts[date] || 0, solved);
    });
  };
  mergeDailyLog(cloudDailyLog);
  mergeDailyLog(loadJSON(LS.LOG, {}));
  const dates = Object.keys(counts);
  if (!dates.length) return;
  db.ref(`dailyCounts/${nickname}`).get().then(snap => {
    const cur = snap.val() || {};
    const updates = {};
    dates.forEach(date => { if (cur[date] !== counts[date]) updates[date] = counts[date]; });
    if (Object.keys(updates).length) db.ref(`dailyCounts/${nickname}`).update(updates).catch(() => {});
  }).catch(() => {});
}
function todayKey(offset = 0) {
  const d = new Date();
  d.setDate(d.getDate() - offset);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

// ===================== UI: タブ =====================
document.querySelectorAll('.tab').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById('view-' + btn.dataset.tab).classList.add('active');
    if (btn.dataset.tab === 'quiz') { renderDictProgress(); if (window.refreshIdiomQuickActions) window.refreshIdiomQuickActions(); }
    if (btn.dataset.tab === 'list') { renderWordList(); renderMyWordList(); renderSharedWordList(); renderMyDictList(); if (window.renderDictAllList) window.renderDictAllList(); pullGlobalGroupDefs(); }
    if (btn.dataset.tab === 'stats') { renderStats(); renderLeaderboard(); updateLbNameDisplay(); renderChampionCalendar(); renderRecentSession(); }
    if (btn.dataset.tab === 'nuance') { pullGlobalGroupDefs(); renderNuanceList(); }
    if (btn.dataset.tab === 'shadow') { renderShadowList(); }
  });
});

// ===================== UI: クイズセットアップ =====================
function populateStageSelects() {
  const stages = [...new Set(PV_DATA.map(w => w.stage))].sort((a, b) => a - b);
  const sel1 = document.getElementById('quiz-stage');
  const sel2 = document.getElementById('list-stage-filter');
  for (const s of stages) {
    const o1 = document.createElement('option'); o1.value = s; o1.textContent = 'Stage ' + s; sel1.appendChild(o1);
    const o2 = document.createElement('option'); o2.value = s; o2.textContent = 'Stage ' + s; sel2.appendChild(o2);
  }
  // クイズの「範囲」は廃止（常に全ステージ）。以前保存した範囲が効かないよう、保存値を消す
  try { localStorage.removeItem('pv_quiz_stage'); } catch (e) {}
}
populateStageSelects();
document.getElementById('quiz-stage').addEventListener('change', () => { saveQuizSettings(); if (typeof renderDictProgress === 'function') renderDictProgress(); });
(() => {
  const sel = document.getElementById('quiz-freq');
  const saved = localStorage.getItem('pv_quiz_freq');
  if (saved && [...sel.options].some(o => o.value === saved)) sel.value = saved;
  sel.addEventListener('change', () => { localStorage.setItem('pv_quiz_freq', sel.value); if (typeof renderDictProgress === 'function') renderDictProgress(); });
})();
// パーティクル選択肢は、収録語に実際に出てくるものを語数が多い順に並べる
(() => {
  const sel = document.getElementById('quiz-particle');
  const counts = {};
  PV_DATA.forEach(w => { const p = particleOf(w); if (p) counts[p] = (counts[p] || 0) + 1; });
  Object.keys(counts).sort((a, b) => counts[b] - counts[a]).forEach(p => {
    const o = document.createElement('option'); o.value = p; o.textContent = p; sel.appendChild(o);
  });
  const saved = localStorage.getItem('pv_quiz_particle');
  if (saved && [...sel.options].some(o => o.value === saved)) sel.value = saved;
  sel.addEventListener('change', () => { localStorage.setItem('pv_quiz_particle', sel.value); if (typeof renderDictProgress === 'function') renderDictProgress(); });
})();

let quizCount = parseInt(localStorage.getItem('pv_quiz_count'), 10);
if (!quizCount || quizCount < 1 || quizCount > 100) quizCount = 20;
window.setPvQuizCount = n => { quizCount = n; saveQuizSettings(); document.querySelectorAll('#quiz-count-group .chip').forEach(c => c.classList.toggle('active', parseInt(c.dataset.count,10)===n)); };
document.querySelectorAll('#quiz-count-group .chip').forEach(chip => {
  chip.classList.toggle('active', parseInt(chip.dataset.count, 10) === quizCount);
  chip.addEventListener('click', () => {
    document.querySelectorAll('#quiz-count-group .chip').forEach(c => c.classList.remove('active'));
    chip.classList.add('active');
    quizCount = parseInt(chip.dataset.count, 10);
    saveQuizSettings();
  });
});

let quizMode = localStorage.getItem('pv_quiz_mode') || 'normal'; // 'normal' | 'reverse' | 'random' | 'order'
if (quizMode === 'matching' || quizMode === 'listening') { quizMode = 'normal'; localStorage.setItem('pv_quiz_mode', quizMode); } // マッチング/リスニング形式は廃止
function saveQuizSettings() {
  localStorage.setItem('pv_quiz_stage', document.getElementById('quiz-stage').value);
  localStorage.setItem('pv_quiz_count', String(quizCount));
  localStorage.setItem('pv_quiz_mode', quizMode);
}
function refreshQuizActionVisibility() {
  document.getElementById('dp-quick-actions').hidden = false;
  document.getElementById('dp-start-mix').hidden = false;
}
document.querySelectorAll('#quiz-mode-group .chip').forEach(chip => {
  chip.classList.toggle('active', chip.dataset.mode === quizMode);
  chip.addEventListener('click', () => {
    quizMode = chip.dataset.mode;
    document.querySelectorAll('#quiz-mode-group .chip').forEach(c => c.classList.toggle('active', c.dataset.mode === quizMode));
    refreshQuizActionVisibility();
    saveQuizSettings();
  });
});
refreshQuizActionVisibility();

renderDictProgress();

// ===================== UI: クイズ本体 =====================
function showQuestion() {
  const q = quizState.questions[quizState.idx];
  document.getElementById('q-idx').textContent = quizState.idx + 1;
  document.getElementById('q-total').textContent = quizState.questions.length;
  document.getElementById('progress-fill').style.width = (100 * (quizState.idx) / quizState.questions.length) + '%';
  document.getElementById('card-stage').textContent = q.word.mine ? 'マイ単語' : ('Stage ' + q.word.stage + ' · No.' + q.word.no);
  refreshQuizMarkBtn();
  if (quizState.mode === 'reverse') {
    if (q.chunk) document.getElementById('question-text').innerHTML = '<span class="pv-chunk">' + q.chunk.hlHtml + '</span>';
    else if (q.exHl) document.getElementById('question-text').innerHTML = '<span class="pv-chunk">' + q.exHl + '</span>';
    else document.getElementById('question-text').textContent = q.answer;
    speak(q.chunk ? q.chunk.en : (q.exHl ? q.full : q.answer)); // 英文が問題として見えているときだけ自動で読み上げる
  } else {
    document.getElementById('question-text').innerHTML = q.chunk ? '<span class="pv-chunk">' + q.chunk.blankHtml + '</span>' : q.questionHtml;
  }
  // 英文が問題として見えている（逆方向）ときだけ、英文の再生ボタンを出す。通常方向は解答後に出す
  const pvSpeak = document.getElementById('pv-q-speak');
  pvSpeak.hidden = !((q.chunk || q.exHl) && quizState.mode === 'reverse');
  pvSpeak.dataset.text = q.chunk ? q.chunk.en : (q.exHl ? q.full : '');
  document.getElementById('ja-preview').textContent =
    quizState.mode === 'reverse' ? '' : (q.chunk ? q.chunk.ja : q.ja);
  document.getElementById('answer-input').placeholder = quizState.mode === 'reverse' ? '意味を日本語で入力' : '句動詞を入力';
  document.getElementById('hint-box').hidden = true;
  document.getElementById('hint-box').textContent = '';
  document.getElementById('answer-input').value = '';
  document.getElementById('self-grade-box').hidden = true;
  document.getElementById('choice-grid').hidden = true;
  document.getElementById('choice-grid').innerHTML = '';
  document.getElementById('stamp-result').hidden = true;
  document.getElementById('stamp-result').innerHTML = '';
  document.getElementById('srs-bar').hidden = true;
  document.getElementById('reveal-box').hidden = true;
  document.getElementById('reveal-wrong-info').hidden = true;
  document.getElementById('mark-wrong-btn').hidden = true;
  document.getElementById('choice-btn').disabled = false;
  document.getElementById('choice-btn').hidden = false;
  document.getElementById('hint-btn').disabled = false;
  document.getElementById('hint-btn').hidden = false;
  document.getElementById('giveup-btn').disabled = false;
  document.getElementById('giveup-btn').hidden = false;
  document.getElementById('submit-btn').hidden = false;
  document.getElementById('submit-btn').disabled = false;
  document.getElementById('input-style-btn').hidden = true;
  document.getElementById('pv-wrong-note').hidden = true;
  applyAnswerView(q, pvChoiceViewOn());
}

// 通常・逆方向は4択を基本の答え方にする（群前置詞のクイズと同じ）。
// 「入力で答える」を選んだ場合は、その方式を端末に保存して次の問題以降も使う。
function pvChoiceViewOn() {
  return (quizState.mode === 'normal' || quizState.mode === 'reverse') && localStorage.getItem('pv_quiz_input_style') !== '1';
}
function applyAnswerView(q, choiceView) {
  const reverse = quizState.mode === 'reverse';
  const hintEl = document.getElementById('pv-q-hint');
  if (choiceView) {
    document.getElementById('answer-form').hidden = true;
    document.getElementById('submit-btn').hidden = true;
    document.getElementById('hint-btn').hidden = true;
    document.getElementById('choice-btn').hidden = true;
    document.getElementById('input-style-btn').hidden = false;
    hintEl.textContent = reverse
      ? (q.chunk ? '日本語にすると？（太字の句動詞に注目）' : '意味は？')
      : '空欄に入る句動詞は？';
    renderPvChoices(q);
  } else {
    document.getElementById('answer-form').hidden = false;
    document.getElementById('submit-btn').hidden = false;
    document.getElementById('hint-btn').hidden = false;
    const cb = document.getElementById('choice-btn');
    cb.hidden = false;
    cb.textContent = '4択で答える';
    document.getElementById('input-style-btn').hidden = true;
    document.getElementById('choice-grid').hidden = true;
    document.getElementById('choice-grid').innerHTML = '';
    hintEl.textContent = '';
    setTimeout(() => document.getElementById('answer-input').focus(), 50);
  }
}

document.getElementById('hint-btn').addEventListener('click', () => {
  const q = quizState.questions[quizState.idx];
  const box = document.getElementById('hint-box');
  if (quizState.mode === 'reverse') {
    if (!q.hintShown) {
      box.textContent = q.def ? '英語定義: ' + q.def : '意味の文字数: ' + q.meaning.length + '文字';
      q.hintShown = 1;
    } else {
      box.textContent = '意味の文字数: ' + q.meaning.length + '文字';
    }
  } else if (!q.hintShown) {
    box.textContent = '意味: ' + q.meaning + (q.def ? '（' + q.def + '）' : '');
    q.hintShown = 1;
  } else {
    box.textContent = '単語数: ' + q.answer.split(' ').length + '語';
  }
  box.hidden = false;
  q.usedHint = true;
});

document.getElementById('choice-btn').addEventListener('click', () => {
  const q = quizState.questions[quizState.idx];
  localStorage.removeItem('pv_quiz_input_style'); // 4択を基本の答え方に戻す
  applyAnswerView(q, true);
});
document.getElementById('input-style-btn').addEventListener('click', () => {
  const q = quizState.questions[quizState.idx];
  localStorage.setItem('pv_quiz_input_style', '1'); // 以降の問題も入力で答える
  applyAnswerView(q, false);
});

document.getElementById('giveup-btn').addEventListener('click', () => {
  document.getElementById('answer-form').hidden = true;
  document.getElementById('submit-btn').hidden = true;
  document.getElementById('choice-grid').hidden = true;
  document.getElementById('hint-btn').disabled = true;
  document.getElementById('choice-btn').disabled = true;
  document.getElementById('giveup-btn').disabled = true;
  finishQuestion(false, 'wrong', false, '');
});

function renderPvChoices(q) {
  const grid = document.getElementById('choice-grid');
  grid.innerHTML = '';
  const list = quizState.mode === 'reverse' ? (q.chunk ? q.chunk.choices : q.meaningChoices) : q.choices;
  list.forEach(c => {
    const b = document.createElement('button');
    b.className = 'choice-btn'; b.textContent = c;
    b.addEventListener('click', () => resolveChoice(c, b));
    grid.appendChild(b);
  });
  grid.hidden = false;
}
document.getElementById('answer-form').addEventListener('submit', e => {
  e.preventDefault();
  const q = quizState.questions[quizState.idx];
  const val = document.getElementById('answer-input').value.trim();
  if (!val) return;
  if (quizState.mode === 'reverse') {
    showSelfGrade(val, q);
    return;
  }
  const ok = answerMatches(val, q.answer);
  finishQuestion(ok, ok ? (q.usedHint ? 'hint' : 'first') : 'wrong', false, val);
});

function showSelfGrade(userVal, q) {
  document.getElementById('answer-form').hidden = true;
  document.getElementById('submit-btn').hidden = true;
  document.getElementById('hint-btn').hidden = true;
  document.getElementById('choice-btn').hidden = true;
  document.getElementById('giveup-btn').hidden = true;
  document.getElementById('self-grade-user-answer').textContent = userVal;
  document.getElementById('self-grade-correct-answer').textContent = q.chunk ? q.chunk.ja + '（' + q.meaning + '）' : q.meaning;
  document.getElementById('self-grade-box').hidden = false;
  document.getElementById('self-grade-ok-btn').onclick = () => {
    document.getElementById('self-grade-box').hidden = true;
    finishQuestion(true, q.usedHint ? 'hint' : 'first', false, userVal);
  };
  document.getElementById('self-grade-wrong-btn').onclick = () => {
    document.getElementById('self-grade-box').hidden = true;
    finishQuestion(false, 'wrong', false, userVal);
  };
}

function resolveChoice(chosen, btnEl) {
  const q = quizState.questions[quizState.idx];
  if (q.resolved) return; // 連打などで二重に採点して音が重ならないようにする
  const correctText = quizState.mode === 'reverse' ? (q.chunk ? q.chunk.ja : q.meaning) : q.answer;
  const ok = chosen === correctText;
  document.querySelectorAll('.choice-btn').forEach(b => {
    b.disabled = true;
    if (b.textContent === correctText) b.classList.add('correct');
    else if (b === btnEl) b.classList.add('wrong');
  });
  if (!ok && quizState.mode === 'reverse' && q.chunk && q.chunk.enOf && q.chunk.enOf[chosen]) {
    q.wrongPicked = { ja: chosen, en: q.chunk.enOf[chosen] };
  }
  const okMethod = q.usedHint ? 'hint' : 'first';
  finishQuestion(ok, ok ? okMethod : 'wrong', true, chosen);
}

// ===================== 効果音 =====================
let audioCtx = null;
function getAudioCtx() {
  if (audioCtx && audioCtx.state === 'closed') audioCtx = null;
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  return audioCtx;
}
function beep(ctx, start, freq, dur, type, vol) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(vol, start + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + dur + 0.02);
}
function scheduleChime(ctx, correct) {
  const now = ctx.currentTime;
  if (correct) {
    const notes = [523.25, 659.25, 783.99, 1046.50]; // ド・ミ・ソ・ド（上昇アルペジオ）
    notes.forEach((f, i) => beep(ctx, now + i * 0.085, f, 0.22, 'sine', 0.18));
  } else {
    beep(ctx, now, 220, 0.16, 'square', 0.10);
    beep(ctx, now + 0.1, 174.61, 0.2, 'square', 0.10);
  }
}
let soundSeq = 0;
let lastChimeAt = 0;
function playResultSound(correct) {
  const mySeq = ++soundSeq;
  // 後から来た音があれば古い予約は鳴らさない／ごく短時間の重複も鳴らさない
  const fire = (c) => {
    if (mySeq !== soundSeq) return;
    const nowMs = Date.now();
    if (nowMs - lastChimeAt < 120) return;
    lastChimeAt = nowMs;
    scheduleChime(c, correct);
  };
  try {
    const ctx = getAudioCtx();
    if (ctx.state === 'running') {
      fire(ctx);
      return;
    }
    // suspended（休止中）や電話の割り込み後などは、復帰を待ってから鳴らす
    ctx.resume().then(() => {
      try { fire(ctx); } catch (e) { /* 無視 */ }
    }).catch(() => {
      try {
        audioCtx = null;
        fire(getAudioCtx());
      } catch (e2) { /* それでも駄目なら無音のまま諦める */ }
    });
  } catch (e) { /* AudioContextが使えない環境は無音のまま無視 */ }
}
// ===================== 英文の読み上げ =====================
function escAttr(s) {
  return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
let cachedVoices = [];
function loadVoices() { cachedVoices = window.speechSynthesis.getVoices(); }
function populateVoiceSelect() {
  const sel = document.getElementById('voice-select');
  if (!sel) return;
  const saved = localStorage.getItem('pv_voice_uri') || '';
  const voices = window.speechSynthesis.getVoices();
  const en = voices.filter(v => v.lang && v.lang.startsWith('en'));
  const list = en.length ? en : voices;
  if (!list.length) return;
  sel.innerHTML = '<option value="">自動選択（おすすめの声を自動で選ぶ）</option>' +
    list.map(v => `<option value="${escAttr(v.voiceURI)}">${escHtml(v.name)}（${escHtml(v.lang)}）</option>`).join('');
  sel.value = list.some(v => v.voiceURI === saved) ? saved : '';
}
if ('speechSynthesis' in window) {
  loadVoices();
  populateVoiceSelect();
  window.speechSynthesis.onvoiceschanged = () => { loadVoices(); populateVoiceSelect(); };
}
document.getElementById('voice-select').addEventListener('change', (e) => {
  localStorage.setItem('pv_voice_uri', e.target.value);
  const sel = e.target;
  const chosenName = e.target.value ? sel.options[sel.selectedIndex].textContent : '';
  localStorage.setItem('pv_voice_name', chosenName);
  toast(e.target.value ? '声を変更しました' : '自動選択に戻しました');
});
function pickBestVoice() {
  // 呼び出すたびに最新のリストを取り直す（読み込みタイミングのズレを防ぐ）
  const fresh = window.speechSynthesis.getVoices();
  const voices = fresh.length ? fresh : cachedVoices;
  if (!voices.length) return null;

  const enUS = voices.filter(v => v.lang === 'en-US');
  const pool = enUS.length ? enUS : voices.filter(v => v.lang && v.lang.startsWith('en'));
  if (!pool.length) return voices[0];

  // 最優先：名前やvoiceURIに「拡張／プレミアム」を含むもの（iOSでダウンロードした高音質ボイス）
  const enhanced = pool.find(v => /premium|enhanced/i.test(v.name) || /premium|enhanced/i.test(v.voiceURI || ''));
  if (enhanced) return enhanced;

  // 次点：名前で分かっている自然な音声
  const preferredNames = [
    'Samantha', 'Ava', 'Zoe', 'Nicky', 'Google US English',
    'Microsoft Aria Online (Natural) - English (United States)',
    'Microsoft Jenny Online (Natural) - English (United States)', 'Karen',
  ];
  for (const name of preferredNames) {
    const v = pool.find(v => v.name === name);
    if (v) return v;
  }

  const def = pool.find(v => v.default);
  if (def) return def;
  return pool[0];
}
const ttsCache = {};
let currentAudio = null;
function playAudioBase64(b64, onEnd) {
  try {
    const audio = new Audio('data:audio/mp3;base64,' + b64);
    if (onEnd) {
      audio.onended = () => { currentAudio = null; onEnd(); };
      audio.onerror = () => { currentAudio = null; onEnd(); };
    }
    currentAudio = audio; // GCで再生が途切れないよう参照を保持
    audio.play().catch(() => { if (onEnd) onEnd(); });
  } catch (e) { if (onEnd) onEnd(); }
}
async function speakCloud(text, onEnd, retried) {
  if (ttsCache[text]) { playAudioBase64(ttsCache[text], onEnd); return; }
  try {
    const res = await fetch(`https://texttospeech.googleapis.com/v1/text:synthesize?key=${TTS_API_KEY}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        input: { text },
        voice: { languageCode: 'en-US', name: getCloudVoiceName() },
        audioConfig: { audioEncoding: 'MP3' },
      }),
    });
    const data = await res.json();
    if (data.audioContent) {
      ttsCache[text] = data.audioContent;
      playAudioBase64(data.audioContent, onEnd);
      ttsUsageCount += text.length;
      updateVoiceCloudNote();
      const db = initFirebase();
      if (db) db.ref(`tts_usage/${ttsMonthKey()}`).set(firebase.database.ServerValue.increment(text.length)).catch(() => {});
    } else if (!retried) {
      speakCloud(text, onEnd, true); // 初回失敗時（コールドスタート等）は1回だけ自動リトライ
    } else {
      toast('読み上げに失敗しました');
      if (onEnd) onEnd();
    }
  } catch (e) {
    if (!retried) { speakCloud(text, onEnd, true); return; }
    toast('読み上げに失敗しました（通信エラー）');
    if (onEnd) onEnd();
  }
}
function ttsConfigured() {
  return typeof TTS_API_KEY !== 'undefined' && TTS_API_KEY;
}
const CLOUD_VOICES = [
  { name: 'en-US-Neural2-C', label: 'Neural2-C（女性・標準）' },
  { name: 'en-US-Neural2-F', label: 'Neural2-F（女性）' },
  { name: 'en-US-Neural2-G', label: 'Neural2-G（女性）' },
  { name: 'en-US-Neural2-H', label: 'Neural2-H（女性）' },
  { name: 'en-US-Neural2-A', label: 'Neural2-A（男性）' },
  { name: 'en-US-Neural2-D', label: 'Neural2-D（男性）' },
  { name: 'en-US-Neural2-I', label: 'Neural2-I（男性）' },
  { name: 'en-US-Neural2-J', label: 'Neural2-J（男性）' },
];
function getCloudVoiceName() {
  return localStorage.getItem('pv_cloud_voice_name') || (typeof TTS_VOICE_NAME !== 'undefined' && TTS_VOICE_NAME) || 'en-US-Neural2-C';
}
function initCloudVoiceSelect() {
  const sel = document.getElementById('cloud-voice-select');
  if (!sel) return;
  const current = localStorage.getItem('pv_cloud_voice_name') || getCloudVoiceName();
  sel.innerHTML = CLOUD_VOICES.map(v => `<option value="${v.name}">${v.label}</option>`).join('')
    + `<option value="__samantha__">Samantha（標準・無料）</option>`;
  sel.value = current;
  sel.addEventListener('change', () => {
    localStorage.setItem('pv_cloud_voice_name', sel.value);
    Object.keys(ttsCache).forEach(k => delete ttsCache[k]); // 声が変わるのでキャッシュを破棄
    toast('声を変更しました');
    speak('This is a sample sentence.');
  });
}
(() => {
  const legacy = document.getElementById('voice-legacy-card');
  const cloud = document.getElementById('voice-cloud-card');
  if (ttsConfigured()) {
    if (legacy) legacy.hidden = true;
    if (cloud) cloud.hidden = false;
    initCloudVoiceSelect();
  } else {
    if (legacy) legacy.hidden = false;
    if (cloud) cloud.hidden = true;
  }
})();
// ===================== Cloud TTSの無料枠使用量管理（全員共有） =====================
const TTS_FREE_LIMIT = 1000000; // Neural2の月間無料枠（文字数）
const TTS_THRESHOLD_RATIO = 0.85;
let ttsUsageCount = 0;
function ttsMonthKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
function initTtsUsage() {
  const db = initFirebase();
  if (!db) return;
  db.ref(`tts_usage/${ttsMonthKey()}`).get().then(snap => {
    ttsUsageCount = snap.val() || 0;
    updateVoiceCloudNote();
  }).catch(() => {});
}
function ttsOverThreshold() {
  return ttsUsageCount >= TTS_FREE_LIMIT * TTS_THRESHOLD_RATIO;
}
function updateVoiceCloudNote() {
  const el = document.getElementById('voice-cloud-note');
  if (!el) return;
  if (ttsOverThreshold()) {
    el.textContent = `今月の無料枠の85%に達したため、一時的にSamantha（標準の読み上げ）に切り替わっています。`;
  } else {
    el.textContent = `Google Cloud Text-to-Speech（Neural2）を使用中です。`;
  }
  const usageEl = document.getElementById('voice-cloud-usage');
  if (usageEl) {
    const pct = Math.min(100, Math.round(100 * ttsUsageCount / TTS_FREE_LIMIT));
    usageEl.textContent = `今月の無料枠使用量：${pct}%`;
  }
}
if (ttsConfigured()) initTtsUsage();

// Chromeにはspeaking中のSpeechSynthesisUtteranceがGCされて音声が途中で
// 切れてしまう既知の不具合があるため、直近のutteranceをここで保持しておく
let currentUtterance = null;
function speakWeb(text, forceName, onEnd) {
  try {
    if (!('speechSynthesis' in window)) { toast('この端末は読み上げに対応していません'); if (onEnd) onEnd(); return; }
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    let voice = null;
    if (forceName) {
      voice = window.speechSynthesis.getVoices().find(v => v.name === forceName) || null;
    }
    if (!voice) {
      const savedUri = localStorage.getItem('pv_voice_uri');
      const savedName = localStorage.getItem('pv_voice_name');
      if (savedUri) {
        const voices = window.speechSynthesis.getVoices();
        voice = voices.find(v => v.voiceURI === savedUri) || null;
        if (!voice && savedName) {
          voice = voices.find(v => v.name && savedName.startsWith(v.name)) || null;
        }
      }
    }
    if (!voice) voice = pickBestVoice();
    if (voice) { u.voice = voice; u.lang = voice.lang; } else { u.lang = 'en-US'; }
    u.rate = 0.95;
    if (onEnd) {
      u.onend = () => { currentUtterance = null; onEnd(); };
      u.onerror = () => { currentUtterance = null; onEnd(); };
    }
    currentUtterance = u; // GCで音声が途切れないよう参照を保持
    window.speechSynthesis.speak(u);
  } catch (e) { if (onEnd) onEnd(); }
}
function speak(text, onEnd) {
  if (!text) { if (onEnd) onEnd(); return; }
  // 前の読み上げ（Web/クラウドとも）を止めてから流す。出題ごとの自動読み上げで重ならないように
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  if (currentAudio) { try { currentAudio.pause(); } catch (e) {} currentAudio = null; }
  if (ttsConfigured()) {
    const cloudSel = localStorage.getItem('pv_cloud_voice_name');
    if (cloudSel === '__samantha__') { speakWeb(text, 'Samantha', onEnd); return; }
    if (ttsOverThreshold()) { speakWeb(text, 'Samantha', onEnd); return; }
    speakCloud(text, onEnd);
    return;
  }
  speakWeb(text, null, onEnd);
}
document.addEventListener('click', (e) => {
  const btn = e.target.closest('.speak-btn');
  if (!btn) return;
  e.stopPropagation();
  speak(btn.dataset.text || '');
});

document.getElementById('voice-diag-btn').addEventListener('click', () => {
  const voices = window.speechSynthesis.getVoices();
  const resultEl = document.getElementById('voice-diag-result');
  if (!voices.length) {
    resultEl.textContent = '音声リストが空でした（getVoices()の結果が0件）。少し待ってからもう一度押してみてください。';
    return;
  }
  populateVoiceSelect();
  const en = voices.filter(v => v.lang && v.lang.startsWith('en'));
  const list = (en.length ? en : voices);
  const savedUri = localStorage.getItem('pv_voice_uri');
  const chosen = (savedUri && voices.find(v => v.voiceURI === savedUri)) || pickBestVoice();
  const lines = list.map(v => {
    const mark = (chosen && v.voiceURI === chosen.voiceURI) ? '★使用中★ ' : '';
    return `${mark}${v.name}｜${v.lang}｜${v.localService ? '端末内' : 'ネットワーク'}`;
  });
  resultEl.textContent = `英語音声：${en.length}件 / 全体：${voices.length}件\n\n` + lines.join('\n');
});

function finishQuestion(ok, method, delay, userAnswer) {
  const q = quizState.questions[quizState.idx];
  if (q.resolved) return;
  q.resolved = true; q.method = method;
  const key = wordKey(q.word);
  recordResult(key, ok ? method : 'wrong');
  const prevReps = (loadSrs()[key] || {}).reps || 0;
  updateSrs(key, ok, method === 'hint'); // 4択（choice）の正解も間隔を伸ばす。ヒント使用時だけ据え置き
  recordAnswered(key, ok);
  // 鬼門の連続正解（卒業）管理: 2回連続正解で卒業、間違えたら振り出し
  const kimon = loadKimon();
  if (key in kimon) {
    if (ok) {
      kimon[key].streak = (kimon[key].streak || 0) + 1;
      if (kimon[key].streak >= 2) {
        delete kimon[key];
        (quizState.graduated = quizState.graduated || []).push(q.answer);
      }
    } else {
      kimon[key].streak = 0;
    }
    saveKimon(kimon);
  }
  logToday(ok);
  recordAnswerLog('quiz', q.word, ok, quizState.sessionId);
  playResultSound(ok);
  syncLeaderboard(q.word, ok);
  if (ok) quizState.correctCount++;
  quizState.results.push({ verb: q.answer, ok, q });
  // セッション内リトライ: 間違えた語を、そのセッションの少し後（約8問後）にもう一度出す。
  // 1語につき1回まで・1セッション20回まで。ミックス出題（1問ずつの状態）では行わない
  if (!ok && !q.isRetry && quizState.questions.length > 1) {
    quizState.retriedKeys = quizState.retriedKeys || new Set();
    if (!quizState.retriedKeys.has(key) && quizState.retriedKeys.size < 20) {
      quizState.retriedKeys.add(key);
      const retryQs = makeQuestions([q.word], allWords());
      if (retryQs.length) {
        const rq = retryQs[0];
        rq.isRetry = true;
        if (q.tier) rq.tier = q.tier;
        quizState.questions.splice(Math.min(quizState.idx + 8, quizState.questions.length), 0, rq);
      }
    }
  }

  const reveal = document.getElementById('reveal-box');
  document.getElementById('reveal-verb').textContent = q.answer;
  document.getElementById('reveal-meaning').innerHTML = meaningWithPosHtml(q.verb || q.word || '', q.meaning || '', 'pv');
  document.getElementById('reveal-similar').innerHTML = similarHtml(q.verb || q.word || '');
  const rf = document.getElementById('reveal-freq');
  rf.innerHTML = freqBadgeHtml(q.word.freq, 'pv', q.word.no, pvCefrOf(q.word)); rf.hidden = !rf.innerHTML;
  document.getElementById('reveal-answer-stats').innerHTML = answerStatsHtml(key);
  document.getElementById('reveal-sentence').textContent = q.full;
  document.getElementById('reveal-speak-btn').dataset.text = q.full || '';
  document.getElementById('reveal-ja').textContent = q.ja;
  document.getElementById('reveal-def').textContent = q.def || '';
  const extraRow = document.getElementById('reveal-extra-ex-row');
  const extraEx = q.usedEx === 1 ? q.word.ex2 : q.word.ex1;
  const extraJa = q.usedEx === 1 ? q.word.ja2 : q.word.ja1;
  if (extraEx) {
    extraRow.hidden = false;
    document.getElementById('reveal-extra-ex').textContent = extraEx;
    document.getElementById('reveal-extra-speak-btn').dataset.text = extraEx;
    document.getElementById('reveal-extra-ja').textContent = extraJa || '';
  } else {
    extraRow.hidden = true;
  }
  const nuanceEl = document.getElementById('reveal-nuance');
  if (q.word.nuance) { nuanceEl.hidden = false; nuanceEl.innerHTML = icon('bulb','ic-sm') + ' ' + escHtml(q.word.nuance) + altHtml(q.word); } else { nuanceEl.hidden = true; }
  document.getElementById('reveal-structure').innerHTML = structureHtml(q.answer, q.word.ex1, q.word.ex2);
  const noteEl = document.getElementById('reveal-note');
  if (hasNote(q.word)) { noteEl.hidden = false; noteEl.innerHTML = noteInner(q.word); } else { noteEl.hidden = true; }
  const etymEl = document.getElementById('reveal-etym');
  if (q.word.etymology) { etymEl.hidden = false; etymEl.innerHTML = etymHtml(q.word.etymology, q.word.illustration); } else { etymEl.hidden = true; }

  const wrongInfoEl = document.getElementById('reveal-wrong-info');
  const cleanedInput = (userAnswer || '').trim();
  if (!ok && cleanedInput && quizState.mode !== 'reverse') {
    const inputKey = cleanedInput.toLowerCase();
    const hit = allWords().find(w => baseForm(w.verb).toLowerCase() === inputKey);
    wrongInfoEl.hidden = false;
    if (hit) {
      wrongInfoEl.innerHTML = `
        <div class="wrong-info-title">あなたの回答「${escHtml(cleanedInput)}」の意味</div>
        <div class="wrong-info-meaning">${escHtml(hit.meaning || '')}</div>
        ${hit.def ? `<div class="wrong-info-def">${escHtml(hit.def)}</div>` : ''}
        ${hit.ex1 ? `<div class="ex">${escHtml(hit.ex1)} <button class="speak-btn" data-text="${escAttr(hit.ex1)}">${icon('speaker')}</button></div><div class="ja">${escHtml(hit.ja1 || '')}</div>` : ''}
        ${hit.ex2 ? `<div class="ex">${escHtml(hit.ex2)} <button class="speak-btn" data-text="${escAttr(hit.ex2)}">${icon('speaker')}</button></div><div class="ja">${escHtml(hit.ja2 || '')}</div>` : ''}
        ${hit.etymology ? `<div class="etym-box">${etymHtml(hit.etymology, hit.illustration)}</div>` : ''}
      `;
    } else {
      wrongInfoEl.innerHTML = `<div class="wrong-info-title">あなたの回答「${escHtml(cleanedInput)}」</div><div class="wrong-info-meaning">この単語帳にありません。</div><button class="btn-ghost btn-block" id="wrong-add-dict-btn">辞書に追加する</button>`;
      const addBtn = document.getElementById('wrong-add-dict-btn');
      if (addBtn) addBtn.addEventListener('click', () => goToAddDict(cleanedInput));
    }
  } else {
    wrongInfoEl.hidden = true;
    wrongInfoEl.innerHTML = '';
  }

  const markWrongBtn = document.getElementById('mark-wrong-btn');
  if (ok && (method === 'hint' || method === 'choice' || delay)) {
    markWrongBtn.hidden = false;
    markWrongBtn.disabled = false;
    markWrongBtn.onclick = markCurrentAsWrong;
  } else {
    markWrongBtn.hidden = true;
  }

  const run = () => {
    // 正解／不正解のスタンプ・日本語訳・英文の再生ボタンは、解説カードが出るのと同じタイミングでそろえて出す
    const stamp = document.getElementById('stamp-result');
    stamp.hidden = false;
    stamp.innerHTML = `<div class="stamp ${ok ? 'ok' : 'ng'}">${ok ? '正解' : '不正解'}</div>`;
    reveal.hidden = false;
    showSrsBar('srs-bar', loadSrs()[key], ok ? 0 : prevReps);
    renderOwnSentence('own-sent', key, q.answer, t => blankSentence(t, q.word.verb) ? '' : '「' + q.answer + '」の形が文の中に入っていません', (loadSrs()[key] || {}).reps || 0, q.word.meaning || '');
    document.getElementById('pv-q-hint').textContent = '';
    if (q.chunk) { const sp = document.getElementById('pv-q-speak'); sp.hidden = false; sp.dataset.text = q.chunk.en; }
    if (quizState.mode === 'reverse' && (q.chunk || q.exHl)) document.getElementById('ja-preview').textContent = q.chunk ? q.chunk.ja : q.ja;
    document.getElementById('answer-form').hidden = true;
    document.getElementById('submit-btn').hidden = true;
    document.getElementById('choice-grid').hidden = true;
    document.getElementById('hint-btn').hidden = true;
    document.getElementById('choice-btn').hidden = true;
    document.getElementById('input-style-btn').hidden = true;
    document.getElementById('giveup-btn').hidden = true;
    if (q.wrongPicked) {
      const note = document.getElementById('pv-wrong-note');
      note.innerHTML = 'あなたが選んだ「' + escHtml(q.wrongPicked.ja) + '」は<span class="pwn-en">→ ' + escHtml(q.wrongPicked.en) + '</span>';
      note.hidden = false;
    }
  };
  delay ? setTimeout(run, 350) : run();
}

document.getElementById('next-btn').addEventListener('click', () => {
  quizState.idx++;
  if (quizState.idx >= quizState.questions.length) {
    finishQuiz();
  } else {
    showQuestion();
  }
});

function finishQuiz() {
  if (window.__mixAdvance && window.__mixAdvance('pv', quizState)) return; // ミックス中は次の問題へ
  document.getElementById('progress-fill').style.width = '100%';
  document.getElementById('quiz-play').hidden = true;
  document.getElementById('quiz-done').hidden = false;
  document.getElementById('done-score-num').textContent = quizState.correctCount;
  document.getElementById('done-score-total').textContent = quizState.questions.length;
  // ミックス/鬼門セッションのときは内訳と卒業を表示する
  const sumEl = document.getElementById('done-mix-summary');
  if (sumEl) {
    const parts = [];
    if (quizState.results.some(r => r.q.tier)) {
      const byTier = {};
      quizState.results.forEach(r => {
        const t = r.q.tier || 5;
        if (!byTier[t]) byTier[t] = { total: 0, ok: 0 };
        byTier[t].total++; if (r.ok) byTier[t].ok++;
      });
      const line = Object.keys(byTier).sort().map(t => `${MIX_TIER_NAMES[t]} ${byTier[t].ok}/${byTier[t].total}`).join(' ・ ');
      parts.push('内訳（正解/出題）: ' + line);
    }
    if (quizState.graduated && quizState.graduated.length) {
      parts.push(icon('cap','ic-sm') + ' 鬼門卒業: ' + quizState.graduated.join('、'));
    }
    sumEl.innerHTML = parts.map(p => escHtml(p)).join('<br>');
    sumEl.hidden = !parts.length;
  }
  const list = document.getElementById('done-list');
  list.innerHTML = '';
  quizState.results.forEach((r, i) => list.appendChild(doneItemEl(r, i)));
  renderDictProgress();
  updateStreakPill();
}
function doneItemEl(r, idx) {
  const w = r.q.word;
  const div = document.createElement('div');
  div.className = 'word-item done-item' + (r.ok ? ' ok' : ' ng');
  div.innerHTML = `
    <div class="wi-head">
      <span class="wi-verb">${escHtml(r.verb)}</span>
      <span class="r-mark">${r.ok ? '○' : '×'}</span>
    </div>`;
  div.addEventListener('click', () => {
    const items = quizState.results.map(rr => ({ verb: rr.verb, ok: rr.ok, word: rr.q.word }));
    openDetailModal(items, idx);
  });
  return div;
}

function findWordByVerb(verb) {
  return allWords().find(w => baseForm(w.verb) === verb);
}

// ===================== 結果詳細モーダル（クイズ結果・苦手語 共通） =====================
let ddItems = [];
let ddIndex = 0;
function openDetailModal(items, idx) {
  ddItems = items;
  ddIndex = idx;
  renderDoneDetail();
  document.getElementById('dd-modal').hidden = false;
}
function closeDoneDetail() {
  document.getElementById('dd-modal').hidden = true;
}
function renderDoneDetail() {
  const it = ddItems[ddIndex];
  const w = it.word || {};
  document.getElementById('dd-idx').textContent = ddIndex + 1;
  document.getElementById('dd-total').textContent = ddItems.length;
  document.getElementById('dd-prev').disabled = ddIndex === 0;
  document.getElementById('dd-next').disabled = ddIndex === ddItems.length - 1;
  let markHtml;
  if (it.plain) markHtml = '';
  else if (it.ok === true) markHtml = '<div class="dd-mark ok">○ 正解</div>';
  else if (it.ok === false) markHtml = '<div class="dd-mark ng">× 不正解</div>';
  else markHtml = `<div class="dd-mark ng">★ 苦手な語${it.sub ? '（' + escHtml(it.sub) + '）' : ''}</div>`;
  if (it.html) { document.getElementById('dd-body').innerHTML = markHtml + it.html; return; }
  const sentRow = (en, ja) => en ? `<div class="reveal-sentence-row"><div class="reveal-sentence">${escHtml(en)}</div><button class="speak-btn" type="button" data-text="${escAttr(en)}" aria-label="読み上げ">${icon('speaker')}</button></div><div class="reveal-ja">${escHtml(ja || '')}</div>` : '';
  const key = it.key || wordKey(w);
  // 解答後の解説と同じ並び・同じ見た目：見出し(＋これまでの回数) → 意味 → 定義 → ニュアンス → 例文 → 構文 → 注 → 語源
  document.getElementById('dd-body').innerHTML = `
    ${markHtml}
    <div class="reveal-box dd-reveal">
      <div class="reveal-title-row"><div class="reveal-verb">${escHtml(it.verb)}</div>　　<div class="reveal-answer-stats">${answerStatsHtml(key)}</div></div>
      ${freqBadgeHtml(w.freq, 'pv', w.no, pvCefrOf(w)) ? `<div class="reveal-freq">${freqBadgeHtml(w.freq, 'pv', w.no, pvCefrOf(w))}</div>` : ''}
      <div class="reveal-meaning">${escHtml(w.meaning || '')}</div>
      ${w.def ? `<div class="reveal-def">${escHtml(w.def)}</div>` : ''}
      ${w.nuance ? `<div class="reveal-nuance">${icon('bulb','ic-sm')} ${escHtml(w.nuance)}${altHtml(w)}</div>` : ''}
      ${ownSentViewHtml(key)}
      ${sentRow(w.ex1, w.ja1)}
      ${w.ex2 ? `<div class="reveal-extra-ex-row">${sentRow(w.ex2, w.ja2)}</div>` : ''}
      ${structureHtml(it.verb, w.ex1, w.ex2) ? `<div class="reveal-structure">${structureHtml(it.verb, w.ex1, w.ex2)}</div>` : ''}
      ${noteHtml(w, 'reveal-note')}
      ${w.etymology ? `<div class="etym-box">${etymHtml(w.etymology, w.illustration)}</div>` : ''}
    </div>
  `;
}
function ddGo(delta) {
  const next = ddIndex + delta;
  if (next < 0 || next >= ddItems.length) return;
  ddIndex = next;
  renderDoneDetail();
}
document.getElementById('dd-prev').addEventListener('click', () => ddGo(-1));
document.getElementById('dd-next').addEventListener('click', () => ddGo(1));
document.getElementById('dd-close').addEventListener('click', closeDoneDetail);
document.getElementById('dd-backdrop').addEventListener('click', closeDoneDetail);

(() => {
  const card = document.getElementById('dd-card');
  let startX = 0, startY = 0, tracking = false;
  card.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) return;
    startX = e.touches[0].clientX;
    startY = e.touches[0].clientY;
    tracking = true;
  }, { passive: true });
  card.addEventListener('touchend', (e) => {
    if (!tracking) return;
    tracking = false;
    const dx = e.changedTouches[0].clientX - startX;
    const dy = e.changedTouches[0].clientY - startY;
    if (Math.abs(dx) < 55 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    ddGo(dx < 0 ? 1 : -1);
  }, { passive: true });
})();
document.getElementById('restart-btn').addEventListener('click', () => {
  document.getElementById('quiz-done').hidden = true;
  renderDictProgress();
  if (window.openStudyTop) window.openStudyTop();
});

// ===================== UI: 単語帳 =====================
// ===================== 単語帳：マーク =====================
function loadMarked() { return new Set(loadJSON('pv_marked', [])); }
function saveMarked(set) { saveJSON('pv_marked', [...set]); }
function toggleMarked(verb) {
  const set = loadMarked();
  if (set.has(verb)) set.delete(verb); else set.add(verb);
  saveMarked(set);
  return set.has(verb);
}

function refreshQuizMarkBtn() {
  if (!quizState) return;
  const q = quizState.questions[quizState.idx];
  const on = loadMarked().has(q.answer);
  const btn = document.getElementById('quiz-mark-btn');
  btn.innerHTML = icon('star');
  btn.classList.toggle('on', on);
}
document.getElementById('quiz-mark-btn').addEventListener('click', () => {
  if (!quizState) return;
  const q = quizState.questions[quizState.idx];
  toggleMarked(q.answer);
  refreshQuizMarkBtn();
});

let statusFilter = 'all';
document.querySelectorAll('#status-filter-group .chip').forEach(chip => {
  chip.addEventListener('click', () => {
    document.querySelectorAll('#status-filter-group .chip').forEach(c => c.classList.remove('active'));
    chip.classList.add('active');
    statusFilter = chip.dataset.status;
    renderWordList();
  });
});

function renderDictProgress() {
  const words = allWords();
  const weak = loadJSON(LS.WEAK, {});
  let okCount = 0, ngCount = 0, unlearnedCount = 0;
  words.forEach(w => {
    const key = wordKey(w);
    if (isNewWord(key)) unlearnedCount++;
    else if (weak[key]) ngCount++; // 苦手リスト(WEAK)に入っている語＝苦手語（辞書タブのフィルター・クイズの苦手語ボタンと同じ基準）
    else okCount++;
  });
  const total = words.length || 1;
  document.getElementById('dp-ok-num').textContent = okCount;
  document.getElementById('dp-ng-num').textContent = ngCount;
  document.getElementById('dp-unlearned-num').textContent = unlearnedCount;
  document.getElementById('dp-seg-ok').style.width = (100 * okCount / total) + '%';
  document.getElementById('dp-seg-ng').style.width = (100 * ngCount / total) + '%';
  document.getElementById('dp-seg-unlearned').style.width = (100 * unlearnedCount / total) + '%';

  // 苦手・復習・未学習ボタンの語数は、クイズの範囲・使用頻度の設定に合わせて数える
  const qStage = parseInt(document.getElementById('quiz-stage').value, 10) || 0;
  const qFreq = document.getElementById('quiz-freq').value;
  const qParticle = document.getElementById('quiz-particle').value;
  const qWords = words.filter(w => (!qStage || w.stage === qStage) && (qFreq === 'all' || w.freq === qFreq) && (qParticle === 'all' || particleOf(w) === qParticle));
  let qWeak = 0, qNew = 0;
  qWords.forEach(w => {
    const key = wordKey(w);
    if (isNewWord(key)) qNew++;
    else if (weak[key]) qWeak++;
  });
  document.getElementById('dp-weak-num').textContent = qWeak;
  document.getElementById('dp-review-num').textContent = srsDuePool(qWords).length;
  document.getElementById('dp-unlearned-num2').textContent = qNew;
  const kimonMap = syncKimonRegistry();
  document.getElementById('dp-kimon-num').textContent = qWords.filter(w => wordKey(w) in kimonMap).length;
}

// 辞書タブの苦手語／復習／未学習ボタンから、設定画面を経由せず即座にクイズを開始する
function quickStartQuiz(kind) {
  const weakOn = kind === 'weak';
  const srsOn = kind === 'review';
  const newOn = kind === 'unlearned';
  const stage = parseInt(document.getElementById('quiz-stage').value, 10) || 0;
  const freq = document.getElementById('quiz-freq').value;
  const particle = document.getElementById('quiz-particle').value;
  const qs = kind === 'mix' ? buildMixedQuiz(stage, quizCount, freq, particle)
    : kind === 'kimon' ? buildKimonQuiz(stage, quizCount, freq, particle)
    : buildQuiz(stage, quizCount, weakOn, srsOn, newOn, freq, particle);
  if (!qs.length) { toast('該当する語がありませんでした'); return; }
  launchPvQuiz(qs);
}
// 句動詞クイズのセッションを開始する（クイック開始・使い分けグループから共用）
function launchPvQuiz(qs) {
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.getElementById('view-quiz').classList.add('active');
  quizState = { questions: qs, idx: 0, correctCount: 0, results: [], mode: quizMode, sessionId: Date.now() };
  document.getElementById('quiz-setup').hidden = true;
  document.getElementById('quiz-done').hidden = true;
  const idiomPlay = document.getElementById('idiom-quiz-play'); if (idiomPlay) idiomPlay.hidden = true;
  const idiomDone = document.getElementById('idiom-quiz-done'); if (idiomDone) idiomDone.hidden = true;
  document.getElementById('quiz-play').hidden = false;
  showQuestion();
}
// 使い分けグループの語だけでクイズを始める
function startGroupQuiz(members) {
  const qs = makeQuestions(shuffle(members.slice()), allWords());
  if (!qs.length) { toast('出題できる語がありませんでした'); return; }
  launchPvQuiz(qs);
}
document.getElementById('dp-start-weak').addEventListener('click', () => quickStartQuiz('weak'));
document.getElementById('dp-start-review').addEventListener('click', () => quickStartQuiz('review'));
document.getElementById('dp-start-unlearned').addEventListener('click', () => quickStartQuiz('unlearned'));
document.getElementById('dp-start-kimon').addEventListener('click', () => quickStartQuiz('kimon'));
document.getElementById('dp-start-mix').addEventListener('click', () => quickStartQuiz('mix'));

function renderWordList() {
  renderDictProgress();
  const q = document.getElementById('list-search').value.trim().toLowerCase();
  const stage = parseInt(document.getElementById('list-stage-filter').value, 10);
  const sortMode = document.getElementById('list-sort').value;
  const markedOnly = document.getElementById('marked-only-toggle').checked;
  const marked = loadMarked();

  let words = allWords();
  if (stage) words = words.filter(w => w.stage === stage);
  const freqSel = document.getElementById('list-freq-filter').value;
  if (freqSel !== 'all') words = words.filter(w => w.freq === freqSel);
  if (q) words = words.filter(w => w.verb.toLowerCase().includes(q) || (w.meaning || '').includes(q));
  if (markedOnly) words = words.filter(w => marked.has(baseForm(w.verb)));
  if (statusFilter !== 'all') {
    const weak = loadJSON(LS.WEAK, {});
    words = words.filter(w => {
      const key = wordKey(w);
      if (statusFilter === 'ng') return !!weak[key]; // クイズ側の「苦手語」と同じ基準（今も苦手かどうか）に統一
      // 「習得済語」＝未学習でなく、かつ今は苦手リストに入っていない語。
      // 円グラフ(renderDictProgress)の集計と全く同じ基準（isNewWordベース）に揃えることで、
      // 円グラフの件数とフィルター結果の件数が必ず一致するようにする。
      return !weak[key] && !isNewWord(key);
    });
  }

  words = words.slice();
  if (sortMode === 'az') {
    words.sort((a, b) => baseForm(a.verb).toLowerCase().localeCompare(baseForm(b.verb).toLowerCase()));
  } else if (sortMode === 'za') {
    words.sort((a, b) => baseForm(b.verb).toLowerCase().localeCompare(baseForm(a.verb).toLowerCase()));
  } else if (sortMode === 'freq') {
    const rank = { high: 0, mid: 1, low: 2 };
    words.sort((a, b) => (rank[a.freq] ?? 3) - (rank[b.freq] ?? 3) || (a.no - b.no));
  } else if (sortMode === 'marked') {
    words.sort((a, b) => {
      const am = marked.has(baseForm(a.verb)) ? 1 : 0;
      const bm = marked.has(baseForm(b.verb)) ? 1 : 0;
      return bm - am;
    });
  }

  const el = document.getElementById('word-list');
  el.innerHTML = '';
  if (!words.length) { el.innerHTML = '<div class="empty-note">該当する語がありません</div>'; return; }
  words.forEach(w => el.appendChild(wordItemEl(w)));
}
// 「Stage 4 / 5 に別語義あり」の注は、押すと同じ表記の別の語義（別の番号の語）をカードで見られるようにする
const senseBaseCount = (() => { let m = null; return w => { if (!m) { m = {}; PV_DATA.forEach(x => { const k = baseForm(x.verb).toLowerCase(); m[k] = (m[k] || 0) + 1; }); } return m[baseForm(w.verb || '').toLowerCase()] || 0; }; })();
// 別語義がある語は、注の末尾に「※ 別語義あり ▸」を同じ文言で出し、押すと同じ表記の別の語義を開く（注意書きがあれば別の行で先に出す）
const hasSense = w => !!(w && w.sense && !w.mine && senseBaseCount(w) >= 2);
const hasNote = w => !!(w && (w.note || hasSense(w)));
const noteInner = w => (w.note ? `<div>※ ${escHtml(w.note)}</div>` : '') + (hasSense(w) ? `<div class="note-sense" data-sense-no="${escAttr(String(w.no))}">※ 別語義あり <span class="note-sense-arrow">▸</span></div>` : '');
const noteHtml = (w, cls) => hasNote(w) ? `<div class="${cls}">${noteInner(w)}</div>` : '';
function openSenseDetail(no) {
  const all = allWords();
  const w = all.find(x => String(x.no) === String(no));
  if (!w) return;
  const base = baseForm(w.verb).toLowerCase();
  const same = all.filter(x => !!x.mine === !!w.mine && baseForm(x.verb).toLowerCase() === base);
  if (same.length < 2) { toast('別の語義が見つかりませんでした'); return; }
  const items = same.map(x => ({ word: x, verb: baseForm(x.verb), key: wordKey(x), plain: true }));
  const cur = same.indexOf(w);
  openDetailModal(items, cur === 0 ? 1 : 0);
}
document.addEventListener('click', e => {
  const n = e.target.closest && e.target.closest('.note-sense');
  if (n) { e.stopPropagation(); openSenseDetail(n.dataset.senseNo); }
}, true);
const altHtml = w => (w.alt ? `<div class="nuance-alt">${icon('swap','ic-sm')} ${altLabel(w)}：${escHtml(w.alt)}</div>` : '');
const altLabel = w => (w.freq === 'low' ? 'もっとよく使う言い方' : 'ほかによく使う言い方');
const FREQ_LABEL = { high: 'A1〜A2', mid: 'B1〜B2', low: 'C1〜C2' };
// kind: 'pv' | 'id'、no: データの番号。押すと、その語の根拠（freqWhy）を出す
// 句動詞（pv）はCEFR難易度の単一レベル（cefr）を、熟語（id）は使用頻度の範囲表記を表示する
const freqBadgeHtml = (f, kind, no, cefr) => {
  const label = (kind === 'pv' && cefr) ? cefr : FREQ_LABEL[f];
  return label ? `<span class="wi-freq wi-freq-${f} wi-freq-tap" role="button" tabindex="0" data-fq-kind="${kind || ''}" data-fq-no="${no == null ? '' : no}">${label}</span>` : '';
};
// 比較の行の末尾に「を使う」を足す（末尾の（くだけた言い方）などの補足は、その後ろに置く）
function useTail(t) {
  const m = t.match(/^(.*?)(（[^（）]*）)?$/);
  const main = m[1], sup = m[2] || '';
  return main + (/[\x21-\x7e]$/.test(main) ? ' ' : '') + 'を使う' + sup;
}
function showFreqWhy(kind, no) {
  const src = kind === 'id' ? (typeof IDIOM_DATA !== 'undefined' ? IDIOM_DATA : []) : allWords();
  const it = src.find(x => String(x.no) === String(no));
  if (!it || !it.freqWhy) return;
  document.getElementById('freq-pop-title').innerHTML = `<span class="freq-pop-name">${escHtml(kind === 'id' ? it.phrase : baseForm(it.verb))}</span>${freqBadgeHtml(it.freq, kind, it.no, kind === 'pv' ? pvCefrOf(it) : it.cefr)}`;
  // 「。ただし〜」の前で改行し、「ふだんの言い方」と「この表現を使う場面」を分けて読みやすくする
  const fw = it.freqWhy, ti = fw.indexOf('。ただし');
  let why = fw;
  if (ti >= 0) {
    const scene = fw.slice(ti + 4), k = scene.lastIndexOf('は、');
    why = fw.slice(0, ti + 1) + '\n\nただし' + (k >= 0 ? scene.slice(0, k) + '\n→ ' + useTail(scene.slice(k + 2)) : scene);
  }
  const head = kind === 'id'
    ? '使用頻度: ' + (FREQ_LABEL[it.freq] || '') + '\n\n'
     : (pvCefrOf(it) ? 'CEFR難易度: ' + pvCefrOf(it) + '（使用頻度: ' + (FREQ_LABEL[it.freq] || '') + '）\n\n' : '');
  document.getElementById('freq-pop-body').textContent = head + why;
  document.getElementById('freq-pop').hidden = false;
}
// 頻度バッジは、一覧・解説カード・詳細のどこでも同じ動きにする（一覧の行を開く動きより先に受ける）
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('.wi-freq-tap');
  if (!b || !b.dataset.fqKind) return;
  e.stopPropagation(); e.preventDefault();
  showFreqWhy(b.dataset.fqKind, b.dataset.fqNo);
}, true);
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  const b = e.target.closest && e.target.closest('.wi-freq-tap');
  if (b && b.dataset.fqKind) { e.preventDefault(); showFreqWhy(b.dataset.fqKind, b.dataset.fqNo); }
});
document.addEventListener('click', e => {
  const pop = document.getElementById('freq-pop');
  if (pop && !pop.hidden && (e.target.closest('.freq-pop-close') || e.target.classList.contains('freq-pop-backdrop'))) pop.hidden = true;
});
function wordItemEl(w) {
  const div = document.createElement('div');
  const verbKey = baseForm(w.verb); // マーク機能は従来通り表記ベース（マイ単語含め安定IDが無いため）
  const trackKey = wordKey(w); // 正答/誤答・苦手・復習は一意キーで区別
  div.className = 'word-item' + wordStatusClass(trackKey);
  const marked = loadMarked().has(verbKey);
  div.innerHTML = `
    <div class="wi-head">
      <div><span class="wi-verb">${escHtml(baseForm(w.verb))}</span>${w.mine ? '<span class="wi-badge-mine">マイ単語</span>' : ''}${freqBadgeHtml(w.freq, 'pv', w.no, pvCefrOf(w))}</div>
      <div class="wi-right">
        <button class="wi-mark${marked ? ' on' : ''}" type="button" aria-label="マーク">${icon('star')}</button>
        <span class="wi-stage">${w.mine ? 'MY' : 'ST.' + w.stage}</span>
      </div>
    </div>
    <div class="wi-meaning">${escHtml(w.meaning || '')}</div>
    ${w.video ? `<div class="wi-video">${icon('film','ic-sm')} ${escHtml(w.video)}</div>` : ''}
    ${ownSentViewHtml(trackKey)}
    <div class="wi-detail">
      <div class="wi-answer-stats">${answerStatsHtml(trackKey)}</div>
      ${w.nuance ? `<div class="reveal-nuance">${icon('bulb','ic-sm')} ${escHtml(w.nuance)}${altHtml(w)}</div>` : ''}
      ${w.ex1 ? `<div class="ex">${escHtml(w.ex1)} <button class="speak-btn" data-text="${escAttr(w.ex1)}">${icon('speaker')}</button></div><div class="ja">${escHtml(w.ja1 || '')}</div>` : ''}
      ${w.ex2 ? `<div class="ex">${escHtml(w.ex2)} <button class="speak-btn" data-text="${escAttr(w.ex2)}">${icon('speaker')}</button></div><div class="ja">${escHtml(w.ja2 || '')}</div>` : ''}
      ${w.def ? `<div class="def">${escHtml(w.def)}</div>` : ''}
      ${noteHtml(w, 'def')}
      ${w.etymology ? `<div class="etym-box">${etymHtml(w.etymology, w.illustration)}</div>` : ''}
      ${(w.mine && typeof w.no === 'string' && w.no.startsWith('M')) ? '<button type="button" class="btn-ghost btn-block wi-edit-btn">編集する</button>' : ''}
    </div>`;
  div.querySelector('.wi-mark').addEventListener('click', (e) => {
    e.stopPropagation();
    const nowOn = toggleMarked(verbKey);
    e.currentTarget.innerHTML = icon('star');
    e.currentTarget.classList.toggle('on', nowOn);
  });
  const editBtn = div.querySelector('.wi-edit-btn');
  if (editBtn) {
    editBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const idx = parseInt(w.no.slice(1), 10) - 1;
      startEditWord(idx);
    });
  }
  div.addEventListener('click', (e) => { if (e.target.closest('.speak-btn, .wi-mark, .wi-edit-btn, .wi-del-btn, .own-sent-view, .mydict-edit-btn, .mydict-delete-btn')) return; div.classList.toggle('open'); const det = div.querySelector('.wi-detail'); if (det) det.hidden = !div.classList.contains('open'); });
  return div;
}
function escHtml(s) { const d = document.createElement('div'); d.textContent = s; return d.innerHTML; }
// 解説文を文単位に分割する
function splitNoteSentences(block) {
  return (String(block).match(/[^。！？]+[。！？]*[」』）)]*/g) || [block]).map(s => s.trim()).filter(Boolean);
}
// 文が最初に言及する語の、order（チップの並び順）での位置。どの語にも触れていなければ -1
function noteSentenceKey(s, order) {
  const ls = s.toLowerCase();
  let best = -1, bestPos = Infinity, bestLen = -1;
  order.forEach((v, i) => {
    const pos = ls.indexOf(v);
    if (pos >= 0 && (pos < bestPos || (pos === bestPos && v.length > bestLen))) { best = i; bestPos = pos; bestLen = v.length; }
  });
  return best;
}
// 解説文を読みやすく整形する：既存の改行は尊重し、長い文は2文ごとに段落（空行）を入れる
// order（チップの並び順の語リスト）を渡すと、本文の文を「最初に言及される語」の順に並び替える。
// どの語にも触れていない文（導入・まとめ）は元の位置のまま動かさない。並び替えは最初のブロック（基本解説）だけが対象で、追記は末尾に残す
function noteBreakHtml(text, order) {
  const blocks = String(text || '').split(/\n+/).map(s => s.trim()).filter(Boolean);
  let sentences = [];
  blocks.forEach((block, bi) => {
    let ss = splitNoteSentences(block);
    if (bi === 0 && order && order.length) {
      const anchored = ss.map((s, i) => ({ s, i, k: noteSentenceKey(s, order) })).filter(x => x.k >= 0);
      const sorted = anchored.slice().sort((a, b) => (a.k - b.k) || (a.i - b.i));
      let j = 0;
      ss = ss.map(s => noteSentenceKey(s, order) >= 0 ? sorted[j++].s : s);
    }
    sentences = sentences.concat(ss);
  });
  const paras = [];
  for (let i = 0; i < sentences.length; i += 2) paras.push(sentences.slice(i, i + 2).join(''));
  return paras.map(p => escHtml(p)).join('<br><br>');
}
// 使い分けグループの解説を「語ごとの行」に組み立てる（使い分けタブのグループ表示用）。
// 各行＝語＋意味＋その語に触れた解説文＋例文。どの語にも触れない文（導入・まとめ・追記）は元の位置に段落として残す。
// 同じ表記の語義が複数ある場合は、集めた文を語義の順に1文ずつ配る（余りは最後の語義へ）
function nuanceRowsHtml(note, members, weakMap, kimonMap) {
  const order = [...new Set(members.map(w => baseForm(w.verb).toLowerCase()))];
  const blocks = String(note || '').split(/\n+/).map(s => s.trim()).filter(Boolean);
  let sentences = [];
  const sentKey = [];
  blocks.forEach((block, bi) => {
    splitNoteSentences(block).forEach(s => {
      sentences.push(s);
      sentKey.push(bi === 0 ? noteSentenceKey(s, order) : -1); // 追記ブロックの文は並び替え・振り分けの対象にしない
    });
  });
  const byVerb = new Map();
  sentences.forEach((s, i) => {
    const k = sentKey[i];
    if (k < 0) return;
    const v = order[k];
    if (!byVerb.has(v)) byVerb.set(v, []);
    byVerb.get(v).push(s);
  });
  const rowsByWord = new Map(members.map(w => [w, []]));
  order.forEach(v => {
    const ss = byVerb.get(v) || [];
    const entries = members.filter(w => baseForm(w.verb).toLowerCase() === v);
    ss.forEach((s, i) => rowsByWord.get(entries[Math.min(i, entries.length - 1)]).push(s));
  });
  const rowHtml = w => {
    const k = wordKey(w);
    const cls = (kimonMap && (k in kimonMap)) ? ' st-kimon' : (weakMap && weakMap[k]) ? ' st-weak' : '';
    const ss = rowsByWord.get(w) || [];
    const ex = w.ex1 ? { en: w.ex1, ja: w.ja1 } : (w.ex2 ? { en: w.ex2, ja: w.ja2 } : null);
    return '<div class="nuance-row">'
      + '<div class="nuance-row-head"><span class="nuance-row-verb' + cls + '">' + escHtml(baseForm(w.verb)) + '</span>'
      + (w.meaning ? '<span class="nuance-row-meaning">' + escHtml(w.meaning) + '</span>' : '') + '</div>'
      + (ss.length ? '<div class="nuance-row-note">' + escHtml(ss.join('')) + '</div>' : '')
      + (ex ? '<div class="nuance-row-ex">' + escHtml(ex.en) + (ex.ja ? '<span class="nuance-row-ex-ja">' + escHtml(ex.ja) + '</span>' : '') + '</div>' : '')
      + '</div>';
  };
  // 出力順：導入文（最初の振り分け文より前にある未分類の文）→ 語の行（チップの並び順）→ 残りの未分類の文（まとめ・追記）
  const firstAnchored = sentKey.findIndex(k => k >= 0);
  const leadParts = [], tailParts = [];
  sentences.forEach((s, i) => {
    if (sentKey[i] >= 0) return;
    const html = '<div class="nuance-note-part">' + escHtml(s) + '</div>';
    if (firstAnchored === -1 || i < firstAnchored) leadParts.push(html); else tailParts.push(html);
  });
  const rowParts = members.map(w => rowHtml(w));
  return leadParts.concat(rowParts).concat(tailParts).join('');
}

document.getElementById('list-search').addEventListener('input', renderWordList);
document.getElementById('list-stage-filter').addEventListener('change', renderWordList);
document.getElementById('list-sort').addEventListener('change', renderWordList);
document.getElementById('list-freq-filter').addEventListener('change', renderWordList);
document.getElementById('marked-only-toggle').addEventListener('change', renderWordList);

// ===================== UI: 辞書に追加 =====================
function goToAddDict(verb) {
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  document.querySelector('.tab[data-tab="list"]').classList.add('active');
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.getElementById('view-list').classList.add('active');
  renderWordList();
  renderMyWordList();
  renderSharedWordList();
  openDictFormModal();
  document.getElementById('d-verb').value = verb;
  refreshAiFillBtn();
}
function openDictFormModal() {
  document.getElementById('dict-form-modal').hidden = false;
}
function closeDictFormModal() {
  document.getElementById('dict-form-modal').hidden = true;
  cancelEditWord();
}
document.getElementById('open-dict-form-btn').addEventListener('click', () => {
  cancelEditWord();
  openDictFormModal();
  refreshAiFillBtn();
});
document.getElementById('dict-form-close').addEventListener('click', closeDictFormModal);
document.getElementById('dict-form-backdrop').addEventListener('click', closeDictFormModal);

function refreshAiFillBtn() {
  const btn = document.getElementById('ai-fill-btn');
  if (!btn) return;
  btn.hidden = !(typeof AI_WORKER_URL !== 'undefined' && AI_WORKER_URL);
}
refreshAiFillBtn();

document.getElementById('ai-fill-btn').addEventListener('click', async () => {
  const verb = val('d-verb');
  const statusEl = document.getElementById('ai-fill-status');
  if (!verb) { toast('先に句動詞を入力してください'); return; }
  const btn = document.getElementById('ai-fill-btn');
  btn.disabled = true;
  statusEl.hidden = false;
  statusEl.textContent = 'Claudeに問い合わせ中…';
  try {
    const res = await fetch(AI_WORKER_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ verb, groupOptions: allGroupEntries() }),
    });
    const data = await res.json();
    if (data.error) {
      statusEl.textContent = '自動入力に失敗しました：' + data.error;
    } else {
      document.getElementById('d-meaning').value = data.meaning || '';
      document.getElementById('d-def').value = data.def || '';
      document.getElementById('d-ex1').value = data.ex1 || '';
      document.getElementById('d-ja1').value = data.ja1 || '';
      document.getElementById('d-ex2').value = data.ex2 || '';
      document.getElementById('d-ja2').value = data.ja2 || '';
      document.getElementById('d-nuance').value = data.nuance || '';
      if (['high', 'mid', 'low'].includes(data.freq)) document.getElementById('d-freq').value = data.freq;
      if (data.alt) document.getElementById('d-alt').value = data.alt;
      if (data.freqWhy) document.getElementById('d-freqwhy').value = data.freqWhy;

      let groupLine = '';
      const existingId = data.suggestedGroupId || '';
      const newLabel = data.suggestedNewGroupLabel || '';
      const suggestedNote = data.suggestedGroupNote || '';
      if (existingId && allGroupEntries().some(g => g.id === existingId)) {
        populateGroupExistingSelect();
        const sel = document.getElementById('d-group-existing');
        [...sel.options].forEach(o => { o.selected = o.value === existingId; });
        document.getElementById('d-group-new-label').value = '';
        updateGroupModeUI();
        document.getElementById('d-group-note').value = suggestedNote;
        const label = allGroupEntries().find(g => g.id === existingId).label;
        groupLine = `<br>グループ提案：既存「${escHtml(label)}」（理由：${escHtml(data.groupReason || '')}）`;
      } else if (newLabel) {
        document.getElementById('d-group-new-label').value = newLabel;
        updateGroupModeUI();
        document.getElementById('d-group-note').value = suggestedNote;
        groupLine = `<br>グループ提案：新規「${escHtml(newLabel)}」（理由：${escHtml(data.groupReason || '')}）`;
      }
      statusEl.innerHTML = '自動入力しました。内容を確認してから追加してください。' + groupLine;
    }
  } catch (e) {
    statusEl.textContent = '通信に失敗しました。時間をおいて再度お試しください。';
  } finally {
    btn.disabled = false;
  }
});

// ===================== 使い分けグループ：手動選択 =====================
// 自動判定（文字列一致）は誤判定（例：関係ない語が"批判する"つながりで同じグループに混入する）が
// 起きるため廃止。ユーザーが「グループなし／既存グループ／新規グループ」を明示的に選ぶ方式にする。
function allGroupEntries() {
  const custom = loadJSON(LS.CUSTOM_GROUPS, {});
  const entries = Object.keys(GROUP_INFO || {}).map(id => ({ id, label: GROUP_INFO[id].label }));
  Object.keys(custom).forEach(id => entries.push({ id, label: custom[id].label }));
  entries.sort((a, b) => a.label.localeCompare(b.label, 'ja'));
  return entries;
}
function populateGroupExistingSelect() {
  const sel = document.getElementById('d-group-existing');
  if (!sel) return;
  const current = [...sel.selectedOptions].map(o => o.value);
  sel.innerHTML = '';
  allGroupEntries().forEach(({ id, label }) => {
    const opt = document.createElement('option');
    opt.value = id; opt.textContent = label;
    if (current.includes(id)) opt.selected = true;
    sel.appendChild(opt);
  });
}
populateGroupExistingSelect();
pullGlobalGroupDefs();

let editingWordIndex = null; // nullなら新規追加、数値ならmyWords()内のそのindexを編集中
function currentNoteForGroup(gid) {
  if (!gid) return '';
  const custom = loadJSON(LS.CUSTOM_GROUPS, {});
  if (custom[gid]) return custom[gid].note || '';
  const extra = loadJSON(LS.GROUP_NOTE_EXTRA, {});
  return extra[gid] || '';
}

// 使い分けメモ欄は「新しいグループを作る」時、または（編集時に）既存グループを
// ちょうど1つだけ選んでいる時だけ意味を持つ（複数グループに同じメモを付けるのは不自然なため）
function updateGroupModeUI() {
  const existingSel = document.getElementById('d-group-existing');
  const newLabelInput = document.getElementById('d-group-new-label');
  const noteLabel = document.getElementById('d-group-note-label');
  const noteField = document.getElementById('d-group-note');
  const selectedExisting = [...existingSel.selectedOptions].map(o => o.value);
  const hasNewLabel = !!newLabelInput.value.trim();

  if (hasNewLabel) {
    noteLabel.hidden = false; noteField.hidden = false;
    noteLabel.textContent = 'このグループの使い分け解説（任意）';
    if (!noteField.dataset.userTouched) noteField.value = '';
  } else if (editingWordIndex !== null && selectedExisting.length === 1) {
    noteLabel.hidden = false; noteField.hidden = false;
    noteLabel.textContent = 'このグループの使い分け解説を編集（既存の内容を書き換えます）';
    noteField.value = currentNoteForGroup(selectedExisting[0]);
  } else if (editingWordIndex === null && selectedExisting.length === 1) {
    noteLabel.hidden = false; noteField.hidden = false;
    noteLabel.textContent = '使い分けメモ（このグループの解説に追記されます・任意）';
  } else {
    noteLabel.hidden = true; noteField.hidden = true;
  }
}
document.getElementById('d-group-existing').addEventListener('change', updateGroupModeUI);
document.getElementById('d-group-new-label').addEventListener('input', updateGroupModeUI);
updateGroupModeUI();

function startEditWord(idx) {
  const list = myWords();
  const w = list[idx];
  if (!w) return;
  openDictFormModal();
  refreshAiFillBtn();

  editingWordIndex = idx;
  document.getElementById('d-verb').value = w.verb || '';
  document.getElementById('d-meaning').value = w.meaning || '';
  document.getElementById('d-def').value = w.def || '';
  document.getElementById('d-ex1').value = w.ex1 || '';
  document.getElementById('d-ja1').value = w.ja1 || '';
  document.getElementById('d-ex2').value = w.ex2 || '';
  document.getElementById('d-ja2').value = w.ja2 || '';
  document.getElementById('d-nuance').value = w.nuance || '';
  document.getElementById('d-freq').value = w.freq || '';
  document.getElementById('d-alt').value = w.alt || '';
  document.getElementById('d-freqwhy').value = w.freqWhy || '';
  document.getElementById('d-note').value = w.note || '';
  document.getElementById('d-group-new-label').value = '';

  populateGroupExistingSelect();
  const sel = document.getElementById('d-group-existing');
  const currentGroups = wordGroups(w);
  [...sel.options].forEach(o => { o.selected = currentGroups.includes(o.value); });
  updateGroupModeUI();

  document.getElementById('dict-submit-btn').textContent = '更新する';
  document.getElementById('dict-cancel-edit-btn').hidden = false;
  document.getElementById('d-verb').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function cancelEditWord() {
  editingWordIndex = null;
  document.getElementById('dict-form').reset();
  const sel = document.getElementById('d-group-existing');
  [...sel.options].forEach(o => { o.selected = false; });
  updateGroupModeUI();
  document.getElementById('dict-submit-btn').textContent = '辞書に追加';
  document.getElementById('dict-cancel-edit-btn').hidden = true;
}
document.getElementById('dict-cancel-edit-btn').addEventListener('click', cancelEditWord);

document.getElementById('dict-form').addEventListener('submit', e => {
  e.preventDefault();
  const w = {
    verb: val('d-verb'), meaning: val('d-meaning'), def: val('d-def'),
    ex1: val('d-ex1'), ja1: val('d-ja1'), ex2: val('d-ex2'), ja2: val('d-ja2'),
    nuance: val('d-nuance'), note: val('d-note'),
  };
  if (val('d-freq')) w.freq = val('d-freq');
  if (val('d-alt')) w.alt = val('d-alt');
  if (val('d-freqwhy')) w.freqWhy = val('d-freqwhy');
  if (!w.verb || !w.meaning) return;

  const isEdit = editingWordIndex !== null;
  const existingSel = document.getElementById('d-group-existing');
  const selectedExisting = [...existingSel.selectedOptions].map(o => o.value);
  const newLabel = val('d-group-new-label');
  const groupNote = val('d-group-note');
  const groups = selectedExisting.slice();
  let newGroupId = null;

  // 既存グループを1つだけ選んでいる場合のメモ欄の扱い（追記 or 編集時の置き換え）
  if (selectedExisting.length === 1 && !newLabel && groupNote) {
    const gid = selectedExisting[0];
    const custom = loadJSON(LS.CUSTOM_GROUPS, {});
    if (isEdit) {
      if (custom[gid]) {
        custom[gid].note = groupNote;
        saveJSON(LS.CUSTOM_GROUPS, custom);
        pushCustomGroupToCloud(gid, custom[gid].label, groupNote);
      } else {
        const extra = loadJSON(LS.GROUP_NOTE_EXTRA, {});
        extra[gid] = groupNote;
        saveJSON(LS.GROUP_NOTE_EXTRA, extra);
        pushGroupNoteExtraToCloud(gid, groupNote);
      }
    } else {
      const extra = loadJSON(LS.GROUP_NOTE_EXTRA, {});
      const merged = extra[gid] ? extra[gid] + '\n' + groupNote : groupNote;
      extra[gid] = merged;
      saveJSON(LS.GROUP_NOTE_EXTRA, extra);
      pushGroupNoteExtraToCloud(gid, merged);
    }
  }

  // 新しいグループの作成
  if (newLabel) {
    newGroupId = 'custom_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
    const custom = loadJSON(LS.CUSTOM_GROUPS, {});
    custom[newGroupId] = { label: newLabel, note: groupNote || '' };
    saveJSON(LS.CUSTOM_GROUPS, custom);
    pushCustomGroupToCloud(newGroupId, newLabel, groupNote || '');
    groups.push(newGroupId);
  }
  w.groups = groups;

  const list = myWords();
  if (isEdit) {
    if (!list[editingWordIndex]) { toast('編集対象が見つかりませんでした'); return; }
    list[editingWordIndex] = w;
  } else {
    list.push(w);
  }
  saveJSON(LS.MY_WORDS, list);
  pushMyWordsToCloud();

  const wasEdit = isEdit;
  cancelEditWord(); // フォームのリセット・編集状態の解除をまとめて行う
  document.getElementById('dict-form-modal').hidden = true;
  toast(wasEdit ? '更新しました' : '辞書に追加しました');
  renderMyWordList();
  renderWordList();
  populateGroupExistingSelect();
  const nuanceView = document.getElementById('view-nuance');
  if (nuanceView && nuanceView.classList.contains('active')) renderNuanceList();

  // 新規グループを作った場合、既存402語＋マイ単語の中にも当てはまる語がないかAIに探させる
  if (newGroupId) findGroupMatchesAndShowModal(newGroupId, newLabel, groupNote || '');
});
function val(id) { return document.getElementById(id).value.trim(); }

// ===================== マイ単語の一覧コピー（チャンク作成の依頼用） =====================
function myWordsCopyText() {
  const list = myWords();
  const lines = list.map(w => [baseForm(w.verb), w.meaning || '', (w.ex1 || '').replace(/\s+/g, ' ')].join(' | '));
  return 'マイ単語' + list.length + '語（句動詞 | 意味 | 例文）\n' + lines.join('\n');
}
function copyTextToClipboard(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
  return new Promise((resolve, reject) => {
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy') ? resolve() : reject(new Error('copy failed')); } catch (e) { reject(e); }
    document.body.removeChild(ta);
  });
}
function refreshMyWordsCopyBtn() {
  const btn = document.getElementById('my-words-copy-btn');
  if (btn) btn.hidden = myWords().length === 0;
}
document.getElementById('my-words-copy-btn').addEventListener('click', () => {
  const n = myWords().length;
  copyTextToClipboard(myWordsCopyText())
    .then(() => toast(n + '語をコピーしました。チャットに貼ってください', 3000))
    .catch(() => toast('コピーできませんでした。もう一度お試しください'));
});

// ===================== 新規グループ作成時：既存語からの候補検索（AI） =====================
function findGroupMatchesAndShowModal(groupId, groupLabel, groupNote) {
  if (typeof AI_WORKER_URL === 'undefined' || !AI_WORKER_URL) return; // Worker未設定なら何もしない
  const modal = document.getElementById('group-match-modal');
  modal.dataset.groupId = groupId;
  const body = document.getElementById('group-match-body');
  const noteSection = document.getElementById('group-match-note-section');
  const noteField = document.getElementById('group-match-note');
  modal.hidden = false;
  noteSection.hidden = true;
  body.innerHTML = '<div class="empty-note">既存の語の中に、このグループに合いそうなものがないかClaudeに確認しています…</div>';

  const candidates = allWords()
    .filter(w => !wordGroups(w).includes(groupId))
    .map(w => ({ no: w.no, verb: baseForm(w.verb), meaning: w.meaning }));

  fetch(AI_WORKER_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'find_group_matches', groupLabel, groupNote, candidates }),
  })
    .then(res => res.json())
    .then(data => {
      const matches = Array.isArray(data.matches) ? data.matches : [];
      if (data.suggestedNote) {
        noteField.value = data.suggestedNote;
        noteSection.hidden = false;
      }
      if (!matches.length) {
        body.innerHTML = '<div class="empty-note">このグループに合いそうな既存の語は見つかりませんでした。</div>';
        document.getElementById('group-match-confirm').hidden = !data.suggestedNote; // 解説だけ保存できるようにする
        return;
      }
      document.getElementById('group-match-confirm').hidden = false;
      body.innerHTML = matches.map((m, i) => `
        <div class="gm-candidate">
          <input type="checkbox" id="gm-check-${i}" data-no="${escHtml(String(m.no))}" checked>
          <label for="gm-check-${i}">
            <div class="gm-candidate-verb">${escHtml(m.verb || '')}</div>
            <div class="gm-candidate-reason">${escHtml(m.reason || '')}</div>
          </label>
        </div>
      `).join('');
    })
    .catch(() => {
      body.innerHTML = '<div class="empty-note">通信に失敗しました。時間をおいて再度お試しください。</div>';
      document.getElementById('group-match-confirm').hidden = true;
    });
}
function closeGroupMatchModal() { document.getElementById('group-match-modal').hidden = true; }
document.getElementById('group-match-close').addEventListener('click', closeGroupMatchModal);
document.getElementById('group-match-backdrop').addEventListener('click', closeGroupMatchModal);
document.getElementById('group-match-skip').addEventListener('click', closeGroupMatchModal);
document.getElementById('group-match-confirm').addEventListener('click', () => {
  const groupId = document.getElementById('group-match-modal').dataset.groupId;
  const checked = [...document.querySelectorAll('#group-match-body input[type="checkbox"]:checked')];
  let addedToBuiltIn = 0, addedToMine = 0;

  if (checked.length) {
    const nos = checked.map(cb => cb.dataset.no);
    const extra = loadJSON(LS.EXTRA_WORD_GROUPS, {});
    const mine = myWords();
    let mineChanged = false;
    nos.forEach(noStr => {
      if (noStr.startsWith('M')) {
        const idx = parseInt(noStr.slice(1), 10) - 1;
        if (mine[idx]) {
          const g = Array.isArray(mine[idx].groups) ? mine[idx].groups.slice() : (mine[idx].group ? [mine[idx].group] : []);
          if (!g.includes(groupId)) { g.push(groupId); mine[idx].groups = g; mineChanged = true; addedToMine++; }
        }
      } else {
        const no = parseInt(noStr, 10);
        if (!extra[no]) extra[no] = [];
        if (!extra[no].includes(groupId)) { extra[no].push(groupId); addedToBuiltIn++; }
        pushWordGroupExtraToCloud(no, extra[no]);
      }
    });
    saveJSON(LS.EXTRA_WORD_GROUPS, extra);
    if (mineChanged) { saveJSON(LS.MY_WORDS, mine); pushMyWordsToCloud(); }
  }

  // AIが提案した（編集済みかもしれない）解説を、グループのnoteとして保存する
  const noteSection = document.getElementById('group-match-note-section');
  let noteUpdated = false;
  if (groupId && !noteSection.hidden) {
    const newNote = document.getElementById('group-match-note').value.trim();
    if (newNote) {
      const custom = loadJSON(LS.CUSTOM_GROUPS, {});
      if (custom[groupId]) {
        custom[groupId].note = newNote;
        saveJSON(LS.CUSTOM_GROUPS, custom);
        pushCustomGroupToCloud(groupId, custom[groupId].label, newNote);
        noteUpdated = true;
      }
    }
  }

  closeGroupMatchModal();
  const addedTotal = addedToBuiltIn + addedToMine;
  if (addedTotal || noteUpdated) {
    const parts = [];
    if (addedTotal) parts.push(`${addedTotal}語をグループに追加`);
    if (noteUpdated) parts.push('解説を更新');
    toast(parts.join('・') + 'しました');
  }
  renderWordList();
  const nuanceView = document.getElementById('view-nuance');
  if (nuanceView && nuanceView.classList.contains('active')) renderNuanceList();
});

// ===================== UI: 使い分け =====================
// 表示モード: 'group'=意味別（従来）／ 'verb'=動詞別（hold・bringなど同じ動詞の句動詞をまとめて比較）
function nuanceMode() { return localStorage.getItem('pv_nuance_mode') === 'verb' ? 'verb' : 'group'; }
function refreshNuanceModeUI() {
  const verb = nuanceMode() === 'verb';
  const sw = document.getElementById('nuance-mode-switch');
  if (!sw) return;
  sw.classList.toggle('on', verb);
  sw.setAttribute('aria-checked', verb ? 'true' : 'false');
  document.querySelectorAll('#nuance-mode-toggle-wrap .content-toggle-label').forEach(l => {
    l.classList.toggle('active', (l.dataset.mode === 'verb') === verb);
  });
  document.getElementById('nuance-search').placeholder = verb ? '動詞（hold・bringなど）・意味で検索' : '句動詞・グループ名で検索';
}
function setNuanceMode(mode) {
  localStorage.setItem('pv_nuance_mode', mode === 'verb' ? 'verb' : 'group');
  refreshNuanceModeUI();
  renderNuanceList();
}

// 動詞別ビュー：先頭の動詞（hold, bring…）ごとに句動詞をまとめ、意味の違いを並べて見られるようにする。
// 各句動詞の行の下には、よく一緒に使う語との組み合わせ（コロケーション）と例文（COLLOC_DATA、句動詞のnoがキー）を表示する
function renderNuanceByVerb(listEl, q) {
  const COLLOCS = (typeof COLLOC_DATA !== 'undefined') ? COLLOC_DATA : {};
  const collocOf = w => COLLOCS[String(w.no)] || null;
  const byHead = {};
  allWords().forEach(w => {
    const head = baseForm(w.verb).split(/\s+/)[0].toLowerCase();
    if (!head) return;
    (byHead[head] = byHead[head] || []).push(w);
  });
  let heads = Object.keys(byHead).filter(h => byHead[h].length >= 2);
  heads.sort((a, b) => byHead[b].length - byHead[a].length || a.localeCompare(b));
  if (q) {
    heads = heads.filter(h => h.includes(q) || byHead[h].some(w => {
      const c = collocOf(w);
      return baseForm(w.verb).toLowerCase().includes(q) || (w.meaning || '').toLowerCase().includes(q)
        || (c && (c.colloc.join(' ') + ' ' + c.ex + ' ' + c.ja).toLowerCase().includes(q));
    }));
  }
  listEl.innerHTML = '';
  if (!heads.length) { listEl.innerHTML = '<div class="empty-note">該当する動詞がありません。</div>'; return; }

  heads.forEach(head => {
    const members = byHead[head].slice().sort((a, b) =>
      baseForm(a.verb).localeCompare(baseForm(b.verb)) || (a.no > b.no ? 1 : -1));
    const particle = w => baseForm(w.verb).split(/\s+/).slice(1).join(' ');
    const chips = [...new Set(members.map(particle).filter(Boolean))]
      .map(p => `<span class="nuance-verb-chip">${escHtml(p)}</span>`).join('');

    const rows = members.map(w => {
      const c = collocOf(w);
      const collocBlock = c ? `<div class="nv-colloc">
          <div class="nv-colloc-list">${icon('link','ic-sm')} ${c.colloc.map(x => `<span class="nv-co">${escHtml(x)}</span>`).join(' ')}</div>
          <div class="nv-cex">${escHtml(c.ex)} <button type="button" class="speak-btn" data-text="${escAttr(c.ex)}">${icon('speaker')}</button></div>
          <div class="nv-cja">${escHtml(c.ja)}</div>
        </div>` : '';
      const hasDetail = !!(c || w.nuance || w.ex1);
      const detail = hasDetail ? `<div class="nv-detail">
          ${c && c.note ? `<div class="nv-nuance nv-cnote">${icon('link','ic-sm')} ${escHtml(c.note)}</div>` : ''}
          ${w.nuance ? `<div class="nv-nuance">${icon('bulb','ic-sm')} ${escHtml(w.nuance)}</div>` : ''}
          ${w.ex1 ? `<div class="nv-ex">${escHtml(w.ex1)} <button type="button" class="speak-btn" data-text="${escAttr(w.ex1)}">${icon('speaker')}</button></div><div class="nv-ja">${escHtml(w.ja1 || '')}</div>` : ''}
        </div>` : '';
      return `<div class="nv-row">
        <div class="nv-row-main"><span class="nv-verb">${escHtml(baseForm(w.verb))}</span><span class="nv-meaning">${escHtml(w.meaning || '')}</span></div>
        ${collocBlock}${detail}
      </div>`;
    }).join('');

    const card = document.createElement('div');
    card.className = 'nuance-card nuance-verbcard' + (q ? ' open' : '');
    card.innerHTML = `
      <div class="nuance-label nv-head"><span>${escHtml(head)}</span><span class="nv-count">${members.length}語 <span class="nv-caret">▾</span></span></div>
      <div class="nuance-verbs">${chips}</div>
      <div class="nv-body">${rows}</div>`;
    card.querySelector('.nv-head').addEventListener('click', () => card.classList.toggle('open'));
    card.querySelectorAll('.nv-row').forEach(row => {
      row.addEventListener('click', e => {
        if (e.target.closest('.speak-btn')) return;
        row.classList.toggle('open');
      });
    });
    listEl.appendChild(card);
  });
}

function renderNuanceList() {
  const listEl = document.getElementById('nuance-list');
  const q = (document.getElementById('nuance-search').value || '').trim().toLowerCase();
  if (!listEl) return;
  if (nuanceMode() === 'verb') { renderNuanceByVerb(listEl, q); return; }
  if (typeof GROUP_INFO === 'undefined') { listEl.innerHTML = '<div class="empty-note">グループ情報が読み込めませんでした。</div>'; return; }

  const customGroups = loadJSON(LS.CUSTOM_GROUPS, {});
  const extraNotes = loadJSON(LS.GROUP_NOTE_EXTRA, {});
  const baseOverrides = loadJSON(LS.GROUP_NOTE_BASE_OVERRIDE, {});
  function labelOf(gid) { return (GROUP_INFO[gid] && GROUP_INFO[gid].label) || (customGroups[gid] && customGroups[gid].label) || gid; }
  function baseNoteOf(gid) {
    if (typeof baseOverrides[gid] === 'string') return baseOverrides[gid];
    return (GROUP_INFO[gid] && GROUP_INFO[gid].note) || (customGroups[gid] && customGroups[gid].note) || '';
  }
  function noteOf(gid) {
    let note = baseNoteOf(gid);
    if (extraNotes[gid]) note = note ? note + '\n（追記）' + extraNotes[gid] : extraNotes[gid];
    return note;
  }

  const words = allWords();
  const byGroup = {};
  words.forEach(w => {
    wordGroups(w).forEach(gid => {
      if (!byGroup[gid]) byGroup[gid] = [];
      byGroup[gid].push(w);
    });
  });

  const allGroupIds = [...new Set([...Object.keys(GROUP_INFO), ...Object.keys(customGroups)])];
  const groupIds = allGroupIds.filter(gid => (byGroup[gid] || []).length >= 2);
  // 苦手・鬼門の語を含むグループを先に並べる（同じならラベル順）
  const answeredMap = loadJSON(LS_ANSWERED, {});
  const weakMap = loadJSON(LS.WEAK, {});
  const kimonMap = syncKimonRegistry();
  const weakishOf = gid => (byGroup[gid] || []).filter(w => { const k = wordKey(w); return (k in kimonMap) || weakMap[k]; }).length;
  groupIds.sort((a, b) => (weakishOf(b) - weakishOf(a)) || labelOf(a).localeCompare(labelOf(b), 'ja'));

  const filtered = groupIds.filter(gid => {
    if (!q) return true;
    if (labelOf(gid).toLowerCase().includes(q)) return true;
    return (byGroup[gid] || []).some(w => baseForm(w.verb).toLowerCase().includes(q));
  });

  listEl.innerHTML = '';
  if (!filtered.length) { listEl.innerHTML = '<div class="empty-note">該当するグループがありません。</div>'; return; }

  filtered.forEach(gid => {
    const members = byGroup[gid];
    const card = document.createElement('div');
    card.className = 'nuance-card';
    const verbsHtml = members.map(w => {
      const k = wordKey(w);
      const rec = answeredMap[k];
      const cnt = rec ? ` <span class="nv-counts">○${rec.ok || 0} ×${typeof rec.totalNg === 'number' ? rec.totalNg : (rec.ng || 0)}</span>` : '';
      const cls = (k in kimonMap) ? ' st-kimon' : (weakMap[k] ? ' st-weak' : '');
      return `<span class="nuance-verb-chip${cls}">${escHtml(baseForm(w.verb))}${cnt}</span>`;
    }).join('');
    const isCustom = !!customGroups[gid];
    const editableBase = baseNoteOf(gid);
    const editableExtra = extraNotes[gid] || '';

    const editAreaHtml = isCustom
      ? `<div class="nuance-edit-area" hidden>
          <textarea class="nuance-edit-base">${escHtml(editableBase)}</textarea>
          <div class="nuance-edit-actions">
            <button type="button" class="btn-ghost nuance-edit-cancel">キャンセル</button>
            <button type="button" class="btn-primary nuance-edit-save">保存</button>
          </div>
        </div>`
      : `<div class="nuance-edit-area" hidden>
          <label class="nuance-edit-label">基本解説文</label>
          <textarea class="nuance-edit-base">${escHtml(editableBase)}</textarea>
          <label class="nuance-edit-label">追記メモ</label>
          <textarea class="nuance-edit-extra">${escHtml(editableExtra)}</textarea>
          <div class="nuance-edit-actions">
            <button type="button" class="btn-ghost nuance-edit-cancel">キャンセル</button>
            <button type="button" class="btn-primary nuance-edit-save">保存</button>
          </div>
        </div>`;

    card.innerHTML = `
      <div class="nuance-label nuance-head">${escHtml(labelOf(gid))}<span class="nuance-toggle">▽</span></div>
      <div class="nuance-verbs">${verbsHtml}</div>
      <div class="nuance-body" hidden>
        <div class="nuance-detail">${nuanceRowsHtml(noteOf(gid), members, weakMap, kimonMap)}</div>
        <button type="button" class="btn-primary btn-block nuance-quiz-btn">このグループでクイズ（${members.length}語）</button>
        <button type="button" class="btn-ghost btn-block nuance-edit-btn">解説を編集する</button>
        ${editAreaHtml}
      </div>
    `;
    const bodyEl = card.querySelector('.nuance-body');
    const toggleEl = card.querySelector('.nuance-toggle');
    card.querySelector('.nuance-head').addEventListener('click', () => {
      bodyEl.hidden = !bodyEl.hidden;
      toggleEl.textContent = bodyEl.hidden ? '▽' : '▼';
    });
    card.querySelector('.nuance-quiz-btn').addEventListener('click', e => {
      e.stopPropagation();
      startGroupQuiz(members);
    });
    const editBtn = card.querySelector('.nuance-edit-btn');
    const editArea = card.querySelector('.nuance-edit-area');
    const baseTextarea = card.querySelector('.nuance-edit-base');
    const extraTextarea = card.querySelector('.nuance-edit-extra'); // isCustomの場合はnull
    editBtn.addEventListener('click', e => {
      e.stopPropagation();
      editArea.hidden = !editArea.hidden;
    });
    card.querySelector('.nuance-edit-cancel').addEventListener('click', e => {
      e.stopPropagation();
      baseTextarea.value = editableBase;
      if (extraTextarea) extraTextarea.value = editableExtra;
      editArea.hidden = true;
    });
    card.querySelector('.nuance-edit-save').addEventListener('click', e => {
      e.stopPropagation();
      const newBase = baseTextarea.value.trim();
      if (isCustom) {
        const custom = loadJSON(LS.CUSTOM_GROUPS, {});
        if (custom[gid]) {
          custom[gid].note = newBase;
          saveJSON(LS.CUSTOM_GROUPS, custom);
          pushCustomGroupToCloud(gid, custom[gid].label, newBase);
        }
      } else {
        const originalBase = (GROUP_INFO[gid] && GROUP_INFO[gid].note) || '';
        const overrides = loadJSON(LS.GROUP_NOTE_BASE_OVERRIDE, {});
        if (newBase === originalBase.trim()) {
          delete overrides[gid];
        } else {
          overrides[gid] = newBase;
        }
        saveJSON(LS.GROUP_NOTE_BASE_OVERRIDE, overrides);
        pushGroupNoteBaseOverrideToCloud(gid, overrides[gid]);

        const newExtra = extraTextarea.value.trim();
        const extra = loadJSON(LS.GROUP_NOTE_EXTRA, {});
        if (newExtra) extra[gid] = newExtra; else delete extra[gid];
        saveJSON(LS.GROUP_NOTE_EXTRA, extra);
        pushGroupNoteExtraToCloud(gid, newExtra);
      }
      toast('保存しました');
      renderNuanceList();
    });
    listEl.appendChild(card);
  });
}
document.getElementById('nuance-search').addEventListener('input', renderNuanceList);
document.getElementById('nuance-mode-switch').addEventListener('click', () => setNuanceMode(nuanceMode() === 'verb' ? 'group' : 'verb'));
document.querySelectorAll('#nuance-mode-toggle-wrap .content-toggle-label').forEach(l => {
  l.addEventListener('click', () => setNuanceMode(l.dataset.mode));
});
refreshNuanceModeUI();

// ===================== MY辞書（日本語→英語、句動詞とは別データ） =====================
function myDictWords() {
  // 登録時に日本語と英語が逆になっている項目（english欄が日本語・japanese欄が英語）は入れ替えて直す
  const hasJp = t => /[\u3040-\u30ff\u4e00-\u9fff]/.test(String(t || ''));
  return loadJSON(LS.MY_DICT, []).map(w => {
    if (!w || typeof w !== 'object') return w;
    const out = { ...w };
    if (hasJp(out.english) && out.japanese && !hasJp(out.japanese)) {
      [out.english, out.japanese] = [out.japanese, out.english];
    }
    if (hasJp(out.example) && out.exampleJa && !hasJp(out.exampleJa)) {
      [out.example, out.exampleJa] = [out.exampleJa, out.example];
    }
    return out;
  });
}

function myDictItemEl(w) {
  const div = document.createElement('div');
  div.className = 'word-item abr-row dict-row';
  // 項番は出さず、習得状態を単語左の色ドットで示す（習得済=緑／要復習=赤／未実施=グレー）
  const rec = loadJSON('pv_study_progress', {})[(w.english || '').trim().toLowerCase()];
  const st = !rec || (!rec.ok && !rec.ng) ? ['#d8d8de', '未実施']
    : (rec.ok > rec.ng || rec.ng === 0 ? ['#00bfa6', '習得済'] : ['#e53935', '要復習']);
  const markKey = 'all:mydict:' + (w.english || '').trim().toLowerCase();
  const marked = !!loadJSON('pv_study_question_marks', {})[markKey];
  div.innerHTML = `
    <div class="abr-row-main">
      <div class="abr-word"><span class="st-status-dot" style="background:${st[0]}" role="img" aria-label="${st[1]}" title="${st[1]}"></span>${escHtml(w.japanese)}</div>
      <div class="abr-meaning">${escHtml(w.english || '')}</div>
      <div class="dict-src">MY辞書</div>
    </div>
    <button class="speak-btn" type="button" data-text="${escAttr(w.english || '')}" aria-label="読み上げ">${icon('speaker')}</button>
    <button type="button" class="st-mark-btn mydict-mark-btn${marked ? ' on' : ''}" aria-label="?をつける" aria-pressed="${marked}">${icon('help')}</button>
    <div class="wi-detail abr-detail" hidden>
      ${w.example ? `<div class="ex">${escHtml(w.example)} <button class="speak-btn" data-text="${escAttr(w.example)}">${icon('speaker')}</button></div><div class="ja">${escHtml(w.exampleJa || '')}</div>` : ''}
      ${noteHtml(w, 'def')}
      <button type="button" class="btn-ghost btn-block mydict-edit-btn">編集する</button>
      <button type="button" class="btn-ghost btn-block mydict-delete-btn">削除</button>
    </div>`;
  div.addEventListener('click', (e) => {
    const markBtn = e.target.closest('.mydict-mark-btn');
    if (markBtn) {
      const m = loadJSON('pv_study_question_marks', {});
      if (m[markKey]) delete m[markKey]; else m[markKey] = true;
      saveJSON('pv_study_question_marks', m);
      if (window.syncQuestionMarks) window.syncQuestionMarks();
      markBtn.classList.toggle('on', !!m[markKey]);
      markBtn.setAttribute('aria-pressed', String(!!m[markKey]));
      return;
    }
    if (e.target.closest('.speak-btn, .wi-mark, .wi-edit-btn, .wi-del-btn, .own-sent-view')) return;
    div.classList.toggle('open');
  });
  return div;
}

function renderMyDictList() {
  if (window.renderDictAllList) window.renderDictAllList();
  const list = myDictWords();
  const el = document.getElementById('mydict-word-list');
  if (!el) return;
  const q = (document.getElementById('mydict-search').value || '').trim().toLowerCase();
  el.innerHTML = '';
  const filtered = list
    .map((w, i) => ({ w, i }))
    .filter(({ w }) => !q || (w.japanese || '').toLowerCase().includes(q) || (w.english || '').toLowerCase().includes(q))
    .reverse();
  if (!filtered.length) { el.innerHTML = '<div class="empty-note">まだ追加した単語はありません</div>'; return; }
  filtered.forEach(({ w, i }) => {
    const item = myDictItemEl(w);
    item.querySelector('.mydict-edit-btn').addEventListener('click', ev => {
      ev.stopPropagation();
      startEditMyDictWord(i);
    });
    item.querySelector('.mydict-delete-btn').addEventListener('click', ev => {
      ev.stopPropagation();
      const cur = myDictWords();
      cur.splice(i, 1);
      saveJSON(LS.MY_DICT, cur);
      pushMyDictToCloud();
      renderMyDictList();
      toast('削除しました');
    });
    el.appendChild(item);
  });
}
document.getElementById('mydict-search').addEventListener('input', renderMyDictList);

let editingMyDictIndex = null; // nullなら新規追加、数値ならmyDictWords()内のそのindexを編集中

function openMyDictFormModal() {
  document.getElementById('mydict-form-modal').hidden = false;
}
function closeMyDictFormModal() {
  document.getElementById('mydict-form-modal').hidden = true;
  cancelEditMyDictWord();
}
document.getElementById('open-mydict-form-btn').addEventListener('click', () => {
  cancelEditMyDictWord();
  openMyDictFormModal();
  refreshMyDictAiFillBtn();
});
document.getElementById('mydict-form-close').addEventListener('click', closeMyDictFormModal);
document.getElementById('mydict-form-backdrop').addEventListener('click', closeMyDictFormModal);

function startEditMyDictWord(idx) {
  const list = myDictWords();
  const w = list[idx];
  if (!w) return;
  openMyDictFormModal();
  refreshMyDictAiFillBtn();

  editingMyDictIndex = idx;
  document.getElementById('md-japanese').value = w.japanese || '';
  document.getElementById('md-english').value = w.english || '';
  document.getElementById('md-example').value = w.example || '';
  document.getElementById('md-example-ja').value = w.exampleJa || '';
  document.getElementById('md-note').value = w.note || '';

  document.getElementById('mydict-submit-btn').textContent = '更新する';
  document.getElementById('mydict-cancel-edit-btn').hidden = false;
}
function cancelEditMyDictWord() {
  editingMyDictIndex = null;
  document.getElementById('mydict-form').reset();
  document.getElementById('mydict-submit-btn').textContent = '辞書に追加';
  document.getElementById('mydict-cancel-edit-btn').hidden = true;
  const statusEl = document.getElementById('mydict-ai-fill-status');
  if (statusEl) { statusEl.hidden = true; statusEl.textContent = ''; }
}
document.getElementById('mydict-cancel-edit-btn').addEventListener('click', cancelEditMyDictWord);

document.getElementById('mydict-form').addEventListener('submit', e => {
  e.preventDefault();
  const w = {
    japanese: val('md-japanese'), english: val('md-english'),
    example: val('md-example'), exampleJa: val('md-example-ja'),
    note: val('md-note'),
  };
  if (!w.japanese || !w.english) return;

  const isEdit = editingMyDictIndex !== null;
  const list = myDictWords();
  if (isEdit) {
    if (!list[editingMyDictIndex]) { toast('編集対象が見つかりませんでした'); return; }
    list[editingMyDictIndex] = w;
  } else {
    list.push(w);
  }
  saveJSON(LS.MY_DICT, list);
  pushMyDictToCloud();

  const wasEdit = isEdit;
  cancelEditMyDictWord();
  document.getElementById('mydict-form-modal').hidden = true;
  toast(wasEdit ? '更新しました' : '辞書に追加しました');
  renderMyDictList();
});

function refreshMyDictAiFillBtn() {
  const btn = document.getElementById('mydict-ai-fill-btn');
  if (!btn) return;
  btn.hidden = !(typeof AI_WORKER_URL !== 'undefined' && AI_WORKER_URL);
}
refreshMyDictAiFillBtn();

document.getElementById('mydict-ai-fill-btn').addEventListener('click', async () => {
  const japanese = val('md-japanese');
  const statusEl = document.getElementById('mydict-ai-fill-status');
  if (!japanese) { toast('先に日本語を入力してください'); return; }
  const btn = document.getElementById('mydict-ai-fill-btn');
  btn.disabled = true;
  statusEl.hidden = false;
  statusEl.textContent = 'Claudeに問い合わせ中…';
  try {
    const res = await fetch(AI_WORKER_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'my_dict_fill',
        japanese,
        english: val('md-english'),
        example: val('md-example'),
        exampleJa: val('md-example-ja'),
        note: val('md-note'),
      }),
    });
    const data = await res.json();
    if (data.error) {
      statusEl.textContent = '自動入力に失敗しました：' + data.error;
    } else {
      document.getElementById('md-english').value = data.english || '';
      document.getElementById('md-example').value = data.example || '';
      document.getElementById('md-example-ja').value = data.exampleJa || '';
      document.getElementById('md-note').value = data.note || '';
      statusEl.textContent = '自動入力しました。内容を確認してから追加してください。';
    }
  } catch (e) {
    statusEl.textContent = '通信に失敗しました。時間をおいて再度お試しください。';
  } finally {
    btn.disabled = false;
  }
});

function pushMyDictToCloud() {
  const db = initFirebase();
  const nickname = getNickname();
  if (!db || !nickname) { markPending('d', 'myDict'); return; }
  const p = db.ref(`users/${nickname}/myDict`).set(myDictWords());
  p.catch(() => {});
  trackCloudWrite('d', 'myDict', p);
}

function renderMyWordList() {
  const list = myWords();
  document.getElementById('my-count').textContent = list.length;
  refreshMyWordsCopyBtn();
  const el = document.getElementById('my-word-list');
  el.innerHTML = '';
  if (!list.length) { el.innerHTML = '<div class="empty-note">まだ追加した単語はありません</div>'; return; }
  list.slice().reverse().forEach((w, i) => {
    const item = wordItemEl({ ...w, mine: true });
    const idx = list.length - 1 - i;
    const editBtn = document.createElement('button');
    editBtn.textContent = '編集'; editBtn.className = 'btn-ghost';
    editBtn.style.marginTop = '8px'; editBtn.style.width = '100%';
    editBtn.addEventListener('click', ev => {
      ev.stopPropagation();
      startEditWord(idx);
    });
    item.querySelector('.wi-detail').appendChild(editBtn);
    const delBtn = document.createElement('button');
    delBtn.textContent = '削除'; delBtn.className = 'btn-ghost';
    delBtn.style.marginTop = '8px'; delBtn.style.width = '100%';
    delBtn.addEventListener('click', ev => {
      ev.stopPropagation();
      list.splice(idx, 1);
      saveJSON(LS.MY_WORDS, list);
      pushMyWordsToCloud();
      renderMyWordList();
      toast('削除しました');
    });
    item.querySelector('.wi-detail').appendChild(delBtn);
    el.appendChild(item);
  });
}

function renderSharedWordList() {
  const db = initFirebase();
  const listEl = document.getElementById('shared-word-list');
  const emptyEl = document.getElementById('shared-word-empty');
  if (!listEl) return;
  if (!db) { listEl.innerHTML = ''; if (emptyEl) emptyEl.hidden = true; return; }
  const me = getNickname();
  db.ref('users').get().then(snap => {
    const all = snap.val() || {};
    const items = [];
    Object.entries(all).forEach(([name, u]) => {
      if (name === me) return; // 自分の分は「追加した単語」に出るのでここでは除く
      const words = (u && u.myWords) || [];
      words.forEach(w => { if (w && w.verb) items.push({ ...w, author: name }); });
    });
    listEl.innerHTML = '';
    if (emptyEl) emptyEl.hidden = items.length > 0;
    items.forEach(w => listEl.appendChild(sharedWordItemEl(w)));
  }).catch(() => {});
}

function sharedWordItemEl(w) {
  const div = wordItemEl({ ...w, mine: true });
  const verbSpan = div.querySelector('.wi-verb');
  if (verbSpan) {
    const badge = document.createElement('span');
    badge.className = 'wi-badge-author';
    badge.textContent = '作成者：' + w.author;
    verbSpan.after(badge);
  }
  const mineBadge = div.querySelector('.wi-badge-mine');
  if (mineBadge) mineBadge.remove(); // 元のwordItemElが付ける「マイ単語」表記は不要
  const detail = div.querySelector('.wi-detail');
  if (detail) {
    const copyBtn = document.createElement('button');
    copyBtn.className = 'btn-ghost btn-block';
    copyBtn.textContent = '自分の単語帳にコピー';
    copyBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      copySharedWord(w);
    });
    detail.appendChild(copyBtn);
  }
  return div;
}

function copySharedWord(w) {
  if (!getNickname()) { toast('先にランキングで表示名を設定してください'); return; }
  const list = myWords();
  const already = list.some(x => (x.verb || '').trim().toLowerCase() === (w.verb || '').trim().toLowerCase());
  if (already) { toast('すでに同じ句動詞が単語帳にあります'); return; }
  const { author, mine, ...rest } = w;
  list.push(rest);
  saveJSON(LS.MY_WORDS, list);
  pushMyWordsToCloud();
  toast('自分の単語帳にコピーしました');
  renderMyWordList();
}

// ===================== UI: 記録 =====================
function renderStats() {
  const log = loadJSON(LS.LOG, {});
  let total = 0, correct = 0;
  Object.values(log).forEach(d => { total += d.solved; correct += d.correct; });
  const todayLog = log[todayKey()] || { solved: 0, correct: 0 };
  document.getElementById('stat-total').textContent = total;
  document.getElementById('stat-today').textContent = todayLog.solved || 0;
  document.getElementById('stat-accuracy').textContent = todayLog.solved ? Math.round(100 * todayLog.correct / todayLog.solved) + '%' : '–';
  document.getElementById('stat-streak').textContent = calcStreak(log);

  const chart = document.getElementById('bar-chart');
  chart.innerHTML = '';
  const days = [];
  for (let i = 13; i >= 0; i--) days.push(todayKey(i));
  const max = Math.max(1, ...days.map(d => (log[d] || {}).solved || 0));

  const axis = document.getElementById('bar-axis');
  const steps = 4;
  const axisLabels = [];
  for (let i = steps; i >= 0; i--) axisLabels.push(Math.round(max * i / steps));
  axis.innerHTML = axisLabels.map(n => `<div>${n}</div>`).join('');

  days.forEach(d => {
    const solved = (log[d] || {}).solved || 0;
    const col = document.createElement('div');
    col.className = 'bar-col';
    const h = Math.max(2, Math.round(80 * solved / max));
    const label = d.slice(8, 10);
    col.innerHTML = `<div class="bar" style="height:${h}px" title="${d}: ${solved}問"></div><div class="bar-day">${label}</div>`;
    chart.appendChild(col);
  });

  pruneOrphanWeak(); // データに無い語の苦手記録（端末・クラウドとも）を先に消す
  const weak = loadJSON(LS.WEAK, {});
  const idWeakAll = loadJSON(LS_IDIOM_WEAK, {});
  const idByKey = {};
  (typeof IDIOM_DATA !== 'undefined' ? IDIOM_DATA : []).forEach(it => { idByKey[idiomKey(it)] = it; });
  // 句動詞・熟語をまとめて、苦手の度合いが高い順に並べる（ミックスの「苦手語」と同じ数え方）
  const entries = [];
  Object.keys(weak).forEach(k => {
    const word = findWordByKey(k); if (!word) return;
    const w = weak[k], p = [];
    if (w.wrong) p.push('誤答' + w.wrong);
    if (w.choice) p.push('4択' + w.choice);
    if (w.hint) p.push('ヒント' + w.hint);
    entries.push({ type: 'pv', key: k, label: baseForm(word.verb), sub: p.join(' '), score: (w.wrong || 0) * 3 + (w.choice || 0) * 2 + (w.hint || 0), heavy: ((w.wrong || 0) + (w.choice || 0)) > 0, word });
  });
  Object.keys(idWeakAll).forEach(k => {
    const item = idByKey[k]; if (!item) return;
    const n = idWeakAll[k].wrong || 0;
    entries.push({ type: 'id', key: k, label: item.phrase, sub: n ? '誤答' + n : '', score: n * 3, heavy: true, item });
  });
  entries.sort((x, y) => y.score - x.score);
  const pvN = entries.filter(e => e.type === 'pv').length, idN = entries.length - pvN;
  document.getElementById('weak-total').textContent = entries.length;
  const bd = document.getElementById('weak-breakdown');
  if (bd) bd.textContent = `句動詞${pvN}・熟語${idN}`;
  const wl = document.getElementById('weak-list');
  wl.innerHTML = '';
  document.getElementById('weak-empty').hidden = entries.length > 0;
  function detailItems() {
    return entries.map(e => e.type === 'pv'
      ? { key: e.key, verb: e.label, ok: null, sub: e.sub, word: e.word }
      : Object.assign(window.__idiomDetailItem(e.item, null), { key: e.key, sub: e.sub }));
  }
  function buildWeakChip(e) {
    const chip = document.createElement('span');
    chip.className = 'weak-chip' + (e.type === 'id' ? ' weak-chip-idiom' : (e.heavy ? '' : ' hint'));
    chip.textContent = e.label + ' ×' + e.sub;
    chip.addEventListener('click', () => {
      if (entries.some(x => x.type === 'id') && !window.__idiomDetailItem) { toast('読み込み中です。少し待ってからもう一度お試しください'); return; }
      const items = detailItems();
      openDetailModal(items, entries.indexOf(e));
    });
    return chip;
  }
  const WEAK_LIMIT = 20;
  entries.slice(0, WEAK_LIMIT).forEach(e => wl.appendChild(buildWeakChip(e)));
  if (entries.length > WEAK_LIMIT) {
    const moreChip = document.createElement('span');
    moreChip.className = 'weak-chip weak-chip-more';
    moreChip.textContent = `他${entries.length - WEAK_LIMIT}語を表示 ▾`;
    moreChip.addEventListener('click', () => {
      entries.slice(WEAK_LIMIT).forEach(e => wl.insertBefore(buildWeakChip(e), moreChip));
      moreChip.remove();
    });
    wl.appendChild(moreChip);
  }
}
// 内蔵データに存在しない番号（n数字）の苦手記録は、一覧にも出ず出題もされないので、端末とクラウドから消す
function pruneOrphanWeak() {
  const weak = loadJSON(LS.WEAK, {});
  const orphans = Object.keys(weak).filter(k => /^n\d+$/.test(k) && !PV_DATA.some(w => 'n' + w.no === k));
  if (!orphans.length) return;
  orphans.forEach(k => delete weak[k]);
  saveJSON(LS.WEAK, weak);
  orphans.forEach(k => pushWordStateByKey(k)); // 端末側に無くなったので、クラウドの苦手記録も消える
}
function calcStreak(log) {
  let streak = 0;
  for (let i = 0; ; i++) {
    const key = todayKey(i);
    if (log[key] && log[key].solved > 0) streak++;
    else { if (i === 0) continue; break; }
  }
  return streak;
}
function updateStreakPill() {
  const log = loadJSON(LS.LOG, {});
  document.getElementById('streak-num').textContent = calcStreak(log);
}
updateStreakPill();

// ===================== 連続日数お祝いポップアップ =====================
function streakMessage(n) {
  if (n >= 30) return 'ものすごい継続力です！このペースを大事にしていきましょう。';
  if (n >= 14) return '2週間連続、素晴らしいです！';
  if (n >= 7) return '1週間連続達成です！';
  if (n >= 3) return '3日以上連続、いい調子です！';
  return 'この調子で続けましょう！';
}
function maybeShowStreakCelebration() {
  const streak = calcStreak(loadJSON(LS.LOG, {}));
  if (streak < 2) return;
  const today = todayKey();
  if (localStorage.getItem('pv_streak_popup_date') === today) return;
  localStorage.setItem('pv_streak_popup_date', today);
  document.getElementById('streak-popup-title').textContent = `${streak}日連続！`;
  document.getElementById('streak-popup-msg').textContent = streakMessage(streak);
  document.getElementById('streak-popup').hidden = false;
}
document.getElementById('streak-pill').addEventListener('click', () => {
  const streak = calcStreak(loadJSON(LS.LOG, {}));
  document.getElementById('streak-popup-title').textContent = streak > 0 ? `${streak}日連続！` : '連続学習';
  document.getElementById('streak-popup-msg').textContent = streak > 0 ? streakMessage(streak) : '今日解くと連続日数が始まります。この調子で続けましょう！';
  document.getElementById('streak-popup').hidden = false;
});
document.getElementById('streak-popup-close').addEventListener('click', () => {
  document.getElementById('streak-popup').hidden = true;
});
document.getElementById('streak-popup-backdrop').addEventListener('click', () => {
  document.getElementById('streak-popup').hidden = true;
});
maybeShowStreakCelebration();

// ===================== ランキング =====================
function initFirebase() {
  if (fbDB) return fbDB;
  if (typeof FIREBASE_CONFIG === 'undefined' || !FIREBASE_CONFIG.apiKey || !FIREBASE_CONFIG.databaseURL) return null;
  try {
    if (!firebase.apps.length) firebase.initializeApp(FIREBASE_CONFIG);
    // DBのルールは「認証済みユーザーのみ」に制限するため、匿名認証でサインインする。
    // サインインが終わるまでは null を返し、呼び出し側は従来どおり「未接続」として扱う。
    // 認証状態の復元（再訪時）を待つため、currentUser の即値ではなく onAuthStateChanged で見る。
    const auth = firebase.auth();
    if (!auth.currentUser) {
      if (!fbAuthWatchStarted) {
        fbAuthWatchStarted = true;
        auth.onAuthStateChanged(user => {
          showDeviceId(user && user.uid);
          if (user) {
            // 起動時に未接続で取りこぼしたクラウド同期を、サインイン完了後にやり直す
            pullGlobalGroupDefs();
            const nick = getNickname();
            if (nick) { pullAndMergeCloud(nick); flushPendingCloud(); }
          } else {
            auth.signInAnonymously().catch(() => {});
          }
        });
      }
      return null;
    }
    fbDB = firebase.database();
  } catch (e) { fbDB = null; }
  return fbDB;
}

// 学習設定「アカウント・同期」に、このブラウザの匿名ログインのIDを出す。
// DBのルールはIDの許可リスト方式で、ブラウザやホーム画面アプリごとにIDが違うため、
// 新しい端末を許可リストへ足すときに、ここで確認してコピーする。
function showDeviceId(uid) {
  const label = document.getElementById('st-device-id');
  const btn = document.getElementById('st-device-id-copy');
  if (!label || !btn) return;
  label.textContent = uid || '確認中…';
  btn.disabled = !uid;
  btn.onclick = () => {
    if (!navigator.clipboard) { toast('コピーできませんでした。IDを長押しして選んでください', 4000); return; }
    navigator.clipboard.writeText(uid).then(
      () => toast('IDをコピーしました'),
      () => toast('コピーできませんでした。IDを長押しして選んでください', 4000)
    );
  };
}

function getNickname() { return localStorage.getItem('pv_nickname') || ''; }
function ensureNickname() {
  let n = getNickname();
  if (!n) {
    n = window.prompt('ランキングに表示する名前を入力してください（後で「変更」から直せます）', '');
    if (n) {
      n = n.trim().slice(0, 20);
      if (n) { localStorage.setItem('pv_nickname', n); pullAndMergeCloud(n); }
    }
  }
  return getNickname();
}

function sanitizeKey(k) { return String(k).replace(/[.#$/\[\]]/g, '_'); }

// 使い分けの「新規グループ」「既存グループへの追記メモ」はユーザー個人のデータではなく、
// 単語データと同じ「共有の参照情報」なので、users/{nickname}配下ではなくトップレベルの
// customGroups / groupNoteExtra に置き、誰の端末からでも同じ内容が見えるようにする。
function pushCustomGroupToCloud(id, label, note) {
  const db = initFirebase();
  if (!db) return;
  db.ref(`customGroups/${id}`).set({ label, note: note || '' }).catch(() => {});
}
function pushGroupNoteExtraToCloud(groupId, mergedText) {
  const db = initFirebase();
  if (!db) return;
  db.ref(`groupNoteExtra/${groupId}`).set(mergedText).catch(() => {});
}
function pushGroupNoteBaseOverrideToCloud(groupId, text) {
  const db = initFirebase();
  if (!db) return;
  if (text === undefined) {
    db.ref(`groupNoteBaseOverride/${groupId}`).remove().catch(() => {});
  } else {
    db.ref(`groupNoteBaseOverride/${groupId}`).set(text).catch(() => {});
  }
}
function pushWordGroupExtraToCloud(no, groupIdsArray) {
  const db = initFirebase();
  if (!db) return;
  db.ref(`wordGroupExtra/${no}`).set(groupIdsArray).catch(() => {});
}
function pullGlobalGroupDefs() {
  const db = initFirebase();
  if (!db) return;
  db.ref('customGroups').get().then(snap => {
    const cloud = snap.val() || {};
    const local = loadJSON(LS.CUSTOM_GROUPS, {});
    let changed = false;
    Object.entries(cloud).forEach(([id, v]) => {
      if (!v || local[id]) return;
      local[id] = { label: v.label || id, note: v.note || '' };
      changed = true;
    });
    if (changed) {
      saveJSON(LS.CUSTOM_GROUPS, local);
      populateGroupExistingSelect();
      const nuanceView = document.getElementById('view-nuance');
      if (nuanceView && nuanceView.classList.contains('active')) renderNuanceList();
    }
  }).catch(() => {});
  db.ref('groupNoteExtra').get().then(snap => {
    const cloud = snap.val() || {};
    const local = loadJSON(LS.GROUP_NOTE_EXTRA, {});
    let changed = false;
    Object.entries(cloud).forEach(([gid, cloudText]) => {
      if (!cloudText) return;
      const localText = local[gid] || '';
      const localLines = localText ? localText.split('\n') : [];
      const cloudLines = cloudText.split('\n');
      const merged = [...new Set([...localLines, ...cloudLines].filter(Boolean))].join('\n');
      if (merged !== localText) { local[gid] = merged; changed = true; }
    });
    if (changed) {
      saveJSON(LS.GROUP_NOTE_EXTRA, local);
      const nuanceView = document.getElementById('view-nuance');
      if (nuanceView && nuanceView.classList.contains('active')) renderNuanceList();
    }
  }).catch(() => {});
  db.ref('wordGroupExtra').get().then(snap => {
    const cloud = snap.val() || {};
    const local = loadJSON(LS.EXTRA_WORD_GROUPS, {});
    let changed = false;
    Object.entries(cloud).forEach(([no, cloudGroups]) => {
      if (!Array.isArray(cloudGroups)) return;
      const localForNo = local[no] || [];
      const merged = [...new Set([...localForNo, ...cloudGroups])];
      if (merged.length !== localForNo.length) { local[no] = merged; changed = true; }
    });
    if (changed) {
      saveJSON(LS.EXTRA_WORD_GROUPS, local);
      renderWordList();
      const nuanceView = document.getElementById('view-nuance');
      if (nuanceView && nuanceView.classList.contains('active')) renderNuanceList();
    }
  }).catch(() => {});
  db.ref('groupNoteBaseOverride').get().then(snap => {
    const cloud = snap.val() || {};
    const local = loadJSON(LS.GROUP_NOTE_BASE_OVERRIDE, {});
    let changed = false;
    Object.entries(cloud).forEach(([gid, text]) => {
      if (typeof text !== 'string' || typeof local[gid] === 'string') return;
      local[gid] = text;
      changed = true;
    });
    if (changed) {
      saveJSON(LS.GROUP_NOTE_BASE_OVERRIDE, local);
      const nuanceView = document.getElementById('view-nuance');
      if (nuanceView && nuanceView.classList.contains('active')) renderNuanceList();
    }
  }).catch(() => {});
}

function pushMyWordsToCloud() {
  const db = initFirebase();
  const nickname = getNickname();
  if (!db || !nickname) { markPending('y', 'myWords'); return; }
  const p = db.ref(`users/${nickname}/myWords`).set(myWords());
  p.catch(() => {});
  trackCloudWrite('y', 'myWords', p);
}

// ?マークのクラウド同期（build 375）。全体を {marks, ts} で送り、
// 取り込み時は ts の新しい方を採用する（オフラインで付け外ししても消えない）。
function pushQuestionMarksToCloud() {
  const db = initFirebase();
  const nickname = getNickname();
  if (!db || !nickname) { markPending('m', 'marks'); return; }
  const ts = parseInt(localStorage.getItem('pv_study_question_marks_ts') || '0', 10) || 0;
  const p = db.ref(`users/${nickname}/questionMarks`).set({
    marks: loadJSON('pv_study_question_marks', {}), ts,
  });
  p.catch(() => {});
  trackCloudWrite('m', 'marks', p);
}
window.syncQuestionMarks = function () {
  try { localStorage.setItem('pv_study_question_marks_ts', String(Date.now())); } catch (e) {}
  pushQuestionMarksToCloud();
};

function pullAndMergeCloud(nickname, verbose) {
  const db = initFirebase();
  if (!db || !nickname) { if (verbose) toast('クラウドに接続中です。数秒後にもう一度押してください', 3000); return; }

  db.ref(`users/${nickname}`).get().then(snap => {
    const cloud = snap.val() || {};
    backfillDailyCounts(nickname, cloud.answerLog, cloud.log);
    let changed = false;
    const retiredCloud = takeRetiredCloud(cloud); // 統合で消した熟語の記録は、通常の取り込みから外して後で合算する

    // 旧形式のキー（例: "get at"）は、新形式（"n273"）に読み替えて取り込んだあと、クラウドから削除する。
    // 削除しないと、正解して苦手語から外しても、起動のたびに旧形式のキーから苦手語に復活してしまう。
    const legacyDeletes = {};
    const markLegacy = (store, rawKey, key) => { if (rawKey !== key) legacyDeletes[`users/${nickname}/${store}/${sanitizeKey(rawKey)}`] = null; };

    if (cloud.weak && typeof cloud.weak === 'object') {
      const localWeak = loadJSON(LS.WEAK, {});
      const byBase = buildBaseFormIndex();
      let sub = false;
      Object.entries(cloud.weak).forEach(([rawKey, cw]) => {
        if (!cw) return;
        const key = resolveLegacyKey(rawKey, byBase);
        if (!key) return; // あいまい・該当なしの旧形式キーは、どの語か決められないので触らない
        if (rawKey !== key) markLegacy('weak', rawKey, key); // 読み替えた旧形式キーは、このあと削除する
        if (localWeak[key]) return; // ローカルに既にあるなら取り込まない
        // 旧形式キーだけから復活させない: 新形式キーの記録が端末側で既に消えている（＝正解して外した）なら足し戻さない
        if (rawKey !== key) return;
        localWeak[key] = { hint: cw.hint || 0, choice: cw.choice || 0, wrong: cw.wrong || 0, okStreak: cw.okStreak || 0 };
        sub = true;
      });
      if (sub) { saveJSON(LS.WEAK, localWeak); changed = true; }
    }

    if (cloud.srs && typeof cloud.srs === 'object') {
      const localSrs = loadJSON(LS.SRS, {});
      const byBase = buildBaseFormIndex();
      let sub = false;
      Object.entries(cloud.srs).forEach(([rawKey, cs]) => {
        if (!cs) return;
        const key = resolveLegacyKey(rawKey, byBase);
        if (!key) return;
        if (rawKey !== key) markLegacy('srs', rawKey, key);
        if (localSrs[key]) return;
        if (rawKey !== key) return; // 旧形式キーから復活させない
        localSrs[key] = { interval: cs.interval || 1, dueDate: cs.dueDate || todayKey(), reps: cs.reps || 0 };
        sub = true;
      });
      if (sub) { saveJSON(LS.SRS, localSrs); migrateSrsDueDates(); changed = true; }
    }

    if (cloud.log && typeof cloud.log === 'object') {
      const localLog = loadJSON(LS.LOG, {});
      let sub = false;
      Object.entries(cloud.log).forEach(([date, cl]) => {
        if (!cl) return;
        const curSolved = (localLog[date] && localLog[date].solved) || 0;
        const curCorrect = (localLog[date] && localLog[date].correct) || 0;
        const newSolved = Math.max(curSolved, cl.solved || 0);
        const newCorrect = Math.max(curCorrect, cl.correct || 0);
        if (!localLog[date] || newSolved !== curSolved || newCorrect !== curCorrect) {
          localLog[date] = { solved: newSolved, correct: newCorrect };
          sub = true;
        }
      });
      if (sub) { saveJSON(LS.LOG, localLog); changed = true; }
    }

    // 回答ログ（日ごとの明細）も取り込む。これが無いと、まっさらなブラウザで
    // 解き始めた時に、その日のクラウド側の明細を少ない件数で上書きしてしまう。
    if (cloud.answerLog && typeof cloud.answerLog === 'object') {
      const localAL = loadJSON(LS.ANSWER_LOG, {});
      let sub = false;
      Object.entries(cloud.answerLog).forEach(([date, ca]) => {
        if (!Array.isArray(ca)) return;
        const merged = mergeAnswerLogEntries(ca, localAL[date]);
        if (merged.length !== (localAL[date] || []).length) { localAL[date] = merged; sub = true; }
      });
      if (sub) { saveJSON(LS.ANSWER_LOG, localAL); changed = true; }
    }

    if (cloud.answered && typeof cloud.answered === 'object') {
      const localAnswered = loadJSON(LS_ANSWERED, {});
      const byBase = buildBaseFormIndex();
      let sub = false;
      Object.entries(cloud.answered).forEach(([rawKey, ca]) => {
        if (!ca) return;
        const key = resolveLegacyKey(rawKey, byBase);
        if (!key) return;
        if (rawKey !== key) {
          markLegacy('answered', rawKey, key);
          if (localAnswered[key]) return; // 新形式キー側の記録が既にあるなら、旧形式の古い値で上書き・加算しない
        }
        const curOk = (localAnswered[key] && localAnswered[key].ok) || 0;
        const curNg = (localAnswered[key] && localAnswered[key].ng) || 0;
        const curTotalNg = (localAnswered[key] && typeof localAnswered[key].totalNg === 'number') ? localAnswered[key].totalNg : ((localAnswered[key] && localAnswered[key].ng) || 0);
        const newNg = Math.max(curNg, ca.ng || 0);
        const cm = dupCombine(localAnswered[key], ca);
        const newOk = cm.ok, newTotalNg = cm.totalNg;
        if (!localAnswered[key] || newOk !== curOk || newNg !== curNg || newTotalNg !== curTotalNg) {
          localAnswered[key] = { ok: newOk, ng: newNg, totalNg: newTotalNg, ...(cm.mg ? { mg: cm.mg } : {}) };
          sub = true;
        }
      });
      if (sub) { saveJSON(LS_ANSWERED, localAnswered); changed = true; }
    }

    if (Array.isArray(cloud.myWords) && cloud.myWords.length) {
      const map = new Map();
      myWords().forEach(w => { if (w && w.verb) map.set(w.verb.trim().toLowerCase(), w); });
      let sub = false;
      cloud.myWords.forEach(w => {
        if (!w || !w.verb) return;
        const key = w.verb.trim().toLowerCase();
        if (!map.has(key)) { map.set(key, w); sub = true; }
      });
      if (sub) { saveJSON(LS.MY_WORDS, [...map.values()]); changed = true; }
    }

    if (Array.isArray(cloud.myDict) && cloud.myDict.length) {
      const map = new Map();
      myDictWords().forEach(w => { if (w && w.japanese) map.set(w.japanese.trim().toLowerCase(), w); });
      let sub = false;
      cloud.myDict.forEach(w => {
        if (!w || !w.japanese) return;
        const key = w.japanese.trim().toLowerCase();
        if (!map.has(key)) { map.set(key, w); sub = true; }
      });
      if (sub) { saveJSON(LS.MY_DICT, [...map.values()]); changed = true; }
    }

    if (cloud.questionMarks && typeof cloud.questionMarks === 'object') {
      const localTs = parseInt(localStorage.getItem('pv_study_question_marks_ts') || '0', 10) || 0;
      if ((cloud.questionMarks.ts || 0) > localTs && cloud.questionMarks.marks) {
        saveJSON('pv_study_question_marks', cloud.questionMarks.marks);
        try { localStorage.setItem('pv_study_question_marks_ts', String(cloud.questionMarks.ts)); } catch (e) {}
        changed = true;
      } else if (localTs > (cloud.questionMarks.ts || 0)) {
        pushQuestionMarksToCloud(); // 端末側が新しい（オフライン分）ので送り返す
      }
    }

    if (mergeIdiomFromCloud(cloud, db, nickname)) changed = true;
    // abceed単語・LR・MY辞書の進捗も合体する（build 366。以前は端末内だけだった）
    const progUpdates = {};
    [['abceed_progress', cloud.abceedProgress], ['pv_study_progress', cloud.studyProgress]].forEach(([store, node]) => {
      const r = mergeProgressFromCloud(store, node, nickname);
      if (r.changed) changed = true;
      Object.assign(progUpdates, r.updates);
    });
    if (Object.keys(progUpdates).length) db.ref().update(progUpdates).catch(() => {});
    if (absorbDuplicates(retiredCloud)) changed = true;
    pushDupTargets(cloud);

    // 自分の例文と判定の取り込み。署名検証（WebCrypto）が非同期なので、終わってから表示をそろえる
    mergeOwnSentFromCloud(cloud.ownSentences).then(ownChanged => {
      if (ownChanged) refreshOwnSentViews();
    }).catch(() => {});

    // 読み替えて取り込んだ旧形式キーを、クラウドから削除する。
    // 先に、新形式キーの現在の値をクラウドへ書き込んでから削除する（削除でデータが消えないように）。
    const legacyPaths = Object.keys(legacyDeletes);
    if (legacyPaths.length) {
      const stores = { weak: loadJSON(LS.WEAK, {}), srs: loadJSON(LS.SRS, {}), answered: loadJSON(LS_ANSWERED, {}) };
      const keep = {};
      legacyPaths.forEach(p => {
        const m = p.match(/^users\/[^/]+\/(weak|srs|answered)\//);
        if (!m) return;
        // この旧形式キーに対応する新形式キーの値を、クラウドへ書いておく（無ければ書かない＝苦手語などは復活させない）
        const rawKey = Object.keys(cloud[m[1]] || {}).find(k => `users/${nickname}/${m[1]}/${sanitizeKey(k)}` === p);
        const newKey = rawKey ? resolveLegacyKey(rawKey, buildBaseFormIndex()) : null;
        if (newKey && stores[m[1]][newKey]) keep[`users/${nickname}/${m[1]}/${sanitizeKey(newKey)}`] = stores[m[1]][newKey];
      });
      db.ref().update(Object.assign({}, keep, legacyDeletes)).catch(() => {});
    }

    if (changed) {
      renderDictProgress();
      if (window.refreshIdiomUI) window.refreshIdiomUI();
      updateStreakPill();
      const statsView = document.getElementById('view-stats');
      if (statsView && statsView.classList.contains('active')) renderStats();
      const listView = document.getElementById('view-list');
      if (listView && listView.classList.contains('active')) { renderWordList(); renderMyWordList(); }
      const dictView = document.getElementById('view-list');
      if (dictView && dictView.classList.contains('active')) renderMyDictList();
      toast('前回までの記録を引き継ぎました');
      maybeShowStreakCelebration();
    } else if (verbose) {
      const days = cloud.log ? Object.keys(cloud.log).length : 0;
      toast(Object.keys(cloud).length
        ? `クラウドに新しい記録はありませんでした（クラウド上の記録：${days}日分）`
        : `クラウドに「${nickname}」の記録がありません`, 4000);
    }
  }).catch(e => { if (verbose) toast('取り込みに失敗しました：' + ((e && e.message) || e), 5000); });
}

// この端末の記録を、クラウド上のこの名前の記録へ全部送る（別端末へ引き継ぐための復旧用）。
// 回答数（日別ログ・回答履歴）は、クラウドと端末の多い方を残す。苦手語・復習データは端末の内容で置き換える。
function pushAllToCloud(nickname) {
  const db = initFirebase();
  if (!db || !nickname) { toast('クラウドに接続中です。数秒後にもう一度押してください', 3000); return; }
  db.ref(`users/${nickname}`).get().then(snap => {
    const cloud = snap.val() || {};
    const updates = {};
    const base = `users/${nickname}`;
    const weak = loadJSON(LS.WEAK, {}), srs = loadJSON(LS.SRS, {});
    Object.keys(weak).forEach(k => { updates[`${base}/weak/${sanitizeKey(k)}`] = weak[k]; });
    Object.keys(srs).forEach(k => { updates[`${base}/srs/${sanitizeKey(k)}`] = srs[k]; });
    const mergeAnswered = (local, cl) => {
      const out = {};
      Object.keys(local).forEach(k => {
        const c = (cl && cl[sanitizeKey(k)]) || {};
        const l = local[k] || {};
        out[sanitizeKey(k)] = { ...dupCombine(l, c), ng: Math.max(l.ng || 0, c.ng || 0) };
      });
      return out;
    };
    const ans = mergeAnswered(loadJSON(LS_ANSWERED, {}), cloud.answered);
    Object.keys(ans).forEach(k => { updates[`${base}/answered/${k}`] = ans[k]; });
    const log = loadJSON(LS.LOG, {});
    let logDays = 0;
    Object.keys(log).forEach(d => {
      const c = (cloud.log && cloud.log[d]) || {};
      updates[`${base}/log/${d}`] = { solved: Math.max(log[d].solved || 0, c.solved || 0), correct: Math.max(log[d].correct || 0, c.correct || 0) };
      logDays++;
    });
    const mw = myWords(); if (mw.length) updates[`${base}/myWords`] = mw;
    const md = myDictWords(); if (md.length) updates[`${base}/myDict`] = md;
    const iw = loadJSON(LS_IDIOM_WEAK, {}), is = loadJSON(LS_IDIOM_SRS, {});
    Object.keys(iw).forEach(k => { updates[`${base}/idiomWeak/${sanitizeKey(k)}`] = iw[k]; });
    Object.keys(is).forEach(k => { updates[`${base}/idiomSrs/${sanitizeKey(k)}`] = is[k]; });
    const ia = mergeAnswered(loadJSON(LS_IDIOM_ANSWERED, {}), cloud.idiomAnswered);
    Object.keys(ia).forEach(k => { updates[`${base}/idiomAnswered/${k}`] = ia[k]; });
    [['abceed_progress', cloud.abceedProgress], ['pv_study_progress', cloud.studyProgress]].forEach(([store, node]) => {
      Object.assign(updates, mergeProgressFromCloud(store, node, nickname).updates);
    });
    if (!Object.keys(updates).length) { toast('この端末に送る記録がありません'); return; }
    return db.ref().update(updates).then(() => {
      toast(`クラウドへ送りました（回答履歴${Object.keys(ans).length + Object.keys(ia).length}語分・${logDays}日分）`, 4000);
    });
  }).catch(e => toast('送信に失敗しました：' + ((e && e.message) || e), 5000));
}
document.getElementById('lb-push-btn').addEventListener('click', () => {
  const name = getNickname();
  if (!name) { toast('先に表示名を設定してください'); return; }
  if (!window.confirm(`この端末の記録を、クラウド上の「${name}」へ送ります。\n別の端末の苦手語・復習データは、この端末の内容で置き換わります（回答数は多い方を残します）。よろしいですか？`)) return;
  pushAllToCloud(name);
});
document.getElementById('lb-pull-btn').addEventListener('click', () => {
  const name = getNickname();
  if (!name) { toast('先に表示名を設定してください'); return; }
  pullAndMergeCloud(name, true);
});

function weekKey(d = new Date()) {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - dayNum + 3);
  const firstThursday = new Date(Date.UTC(date.getUTCFullYear(), 0, 4));
  const week = 1 + Math.round(((date - firstThursday) / 86400000 - 3 + ((firstThursday.getUTCDay() + 6) % 7)) / 7);
  return `${date.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}
function monthKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function syncLeaderboard(word, ok) {
  const db = initFirebase();
  const nickname = getNickname() || (navigator.onLine === false ? '' : ensureNickname());
  if (!db || !nickname) {
    // オフライン・未接続でも未送信の印を残し、復帰時に日別ログを
    // 「大きい方採用」で送り直す（incrementの二重加算を避ける）
    markPending('l', todayKey());
    if (word) markPending('w', wordKey(word));
    return;
  }
  const today = todayKey();
  const updates = {};
  // 日別ログ（アトミック加算）だけを唯一の情報源にする。ランキングの日/週/月は
  // すべてこのログを都度集計して求めるので、別カウンターとのズレが起きない。
  updates[`users/${nickname}/log/${today}/solved`] = firebase.database.ServerValue.increment(1);
  if (ok) updates[`users/${nickname}/log/${today}/correct`] = firebase.database.ServerValue.increment(1);
  if (word) {
    const key = wordKey(word);
    const safeVerb = sanitizeKey(key);
    const field = ok ? 'ok' : 'ng';
    updates[`answers/${nickname}/${safeVerb}/${field}`] = firebase.database.ServerValue.increment(1);
    // 苦手語・回答履歴は「今回の単語だけ」を書き込み、他の単語のデータを巻き込まない
    const weak = loadJSON(LS.WEAK, {});
    updates[`users/${nickname}/weak/${safeVerb}`] = weak[key] || null;
    const answered = loadJSON(LS_ANSWERED, {});
    updates[`users/${nickname}/answered/${safeVerb}`] = answered[key] || null;
    // 復習（SRS）データもクラウドに保存。ローカルのキャッシュだけに依存すると
    // 端末やブラウザのキャッシュを消した時に復習間隔がリセットされてしまうため。
    const srs = loadJSON(LS.SRS, {});
    updates[`users/${nickname}/srs/${safeVerb}`] = srs[key] || null;
  }
  updates[`users/${nickname}/myWords`] = myWords();
  const pLb = db.ref().update(updates);
  pLb.catch(() => {});
  trackCloudWrite('l', today, pLb);
  if (word) trackCloudWrite('w', wordKey(word), pLb);
}

let lbPeriod = 'day';

function isDateInCurrentWeek(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return false;
  return weekKey(new Date(y, m - 1, d)) === weekKey();
}

function pushWordStateToCloud(word) { pushWordStateByKey(wordKey(word)); }
function pushWordStateByKey(key) {
  const db = initFirebase();
  const nickname = getNickname();
  if (!db || !nickname) { markPending('w', key); return; }
  const safeVerb = sanitizeKey(key);
  const weak = loadJSON(LS.WEAK, {});
  const answered = loadJSON(LS_ANSWERED, {});
  const srs = loadJSON(LS.SRS, {});
  const updates = {};
  updates[`users/${nickname}/weak/${safeVerb}`] = weak[key] || null;
  updates[`users/${nickname}/answered/${safeVerb}`] = answered[key] || null;
  updates[`users/${nickname}/srs/${safeVerb}`] = srs[key] || null;
  const p = db.ref().update(updates);
  p.catch(() => {});
  trackCloudWrite('w', key, p);
}

// build 366: abceed単語・LR・MY辞書の進捗もクラウドへ同期する。
// 以前は端末内だけだったため、別ブラウザ・別端末・キャッシュ消去で
// 進捗が消え、解いた語が未学習に戻っていた（answerLogだけが戻っていた）。
// キーに使えない文字（. # $ / [ ]）は sanitizeKey で置き換え、
// 元の語は値の w に入れて復元できるようにする。
function pushProgressToCloud(store, wordKeyLower) {
  const db = initFirebase();
  const nickname = getNickname();
  const node = store === 'abceed_progress' ? 'abceedProgress' : 'studyProgress';
  if (!db || !nickname) { markPending('p', node + ':' + wordKeyLower); return; }
  const rec = loadJSON(store, {})[wordKeyLower];
  const p = db.ref(`users/${nickname}/${node}/${sanitizeKey(wordKeyLower)}`)
    .set(rec ? Object.assign({}, rec, { w: wordKeyLower }) : null);
  p.catch(() => {});
  trackCloudWrite('p', node + ':' + wordKeyLower, p);
}
// 端末とクラウドの進捗を語ごとに合体する。回数は多い方、連続正解と期限は
// より多く解いた側（同数なら最後に解いた側）を採用する。
// 戻り値: { merged, changed, updates } updatesはクラウドへ送り返す差分。
function mergeProgressFromCloud(store, cloudNode, nickname) {
  const local = loadJSON(store, {});
  const merged = Object.assign({}, local);
  const updates = {};
  let changed = false;
  const node = store === 'abceed_progress' ? 'abceedProgress' : 'studyProgress';
  const cloudByWord = {};
  Object.values(cloudNode || {}).forEach(c => {
    if (!c || typeof c !== 'object') return;
    let w = c.w;
    if (!w) return;
    if (store === 'abceed_progress') w = resolveAbceedRename(w);
    const prev = cloudByWord[w];
    if (!prev || (c.ok || 0) + (c.ng || 0) > (prev.ok || 0) + (prev.ng || 0)) cloudByWord[w] = c;
  });
  const words = new Set([...Object.keys(local), ...Object.keys(cloudByWord)]);
  words.forEach(w => {
    const l = local[w], c = cloudByWord[w];
    if (!c) { // 端末にだけある分はクラウドへ送る（初回同期で既存進捗を上げる）
      if (l && (l.ok || l.ng)) updates[`users/${nickname}/${node}/${sanitizeKey(w)}`] = Object.assign({}, l, { w });
      return;
    }
    const lTot = l ? (l.ok || 0) + (l.ng || 0) : 0, cTot = (c.ok || 0) + (c.ng || 0);
    const base = (!l || cTot > lTot || (cTot === lTot && (c.lastAt || 0) > (l.lastAt || 0))) ? c : l;
    const m = {
      ok: Math.max((l && l.ok) || 0, c.ok || 0),
      ng: Math.max((l && l.ng) || 0, c.ng || 0),
      streak: base.streak || 0,
    };
    if (base.dueDate) m.dueDate = base.dueDate;
    if (base.interval) m.interval = base.interval;
    if (base.intervalDays) m.intervalDays = base.intervalDays;
    const lastAt = Math.max((l && l.lastAt) || 0, c.lastAt || 0);
    if (lastAt) m.lastAt = lastAt;
    if (JSON.stringify(m) !== JSON.stringify(l || null)) { merged[w] = m; changed = true; }
    if (m.ok !== (c.ok || 0) || m.ng !== (c.ng || 0))
      updates[`users/${nickname}/${node}/${sanitizeKey(w)}`] = Object.assign({}, m, { w });
  });
  if (changed) saveJSON(store, merged);
  return { changed, updates };
}

function markCurrentAsWrong() {
  if (!quizState) return;
  const q = quizState.questions[quizState.idx];
  if (!q || !q.resolved) return;
  const verb = q.answer;
  const key = wordKey(q.word);

  const weak = loadJSON(LS.WEAK, {});
  if (!weak[key]) weak[key] = { hint: 0, choice: 0, wrong: 0, okStreak: 0 };
  weak[key].wrong = (weak[key].wrong || 0) + 1;
  saveJSON(LS.WEAK, weak);

  const answered = loadJSON(LS_ANSWERED, {});
  if (!answered[key]) answered[key] = { ok: 0, ng: 0, totalNg: 0 };
  // 正解として数えた分を取り消す（熟語側と同じ。ここが抜けていると正解回数が1多いままになる）
  answered[key].ok = Math.max(0, (answered[key].ok || 0) - 1);
  answered[key].ng = (answered[key].ng || 0) + 1;
  answered[key].totalNg = (answered[key].totalNg || 0) + 1;
  saveJSON(LS_ANSWERED, answered);
  const statsEl = document.getElementById('reveal-answer-stats');
  if (statsEl) statsEl.innerHTML = answerStatsHtml(key);

  // 復習間隔も「間違えた」扱いに戻す（正解で伸ばした間隔をリセット）
  const lostReps = (loadSrs()[key] || {}).reps || 0;
  updateSrs(key, false, false);
  showSrsBar('srs-bar', loadSrs()[key], lostReps);

  const last = quizState.results[quizState.results.length - 1];
  if (last && last.verb === verb && last.ok) {
    last.ok = false;
    quizState.correctCount = Math.max(0, quizState.correctCount - 1);
  }

  // 正答率のもとになる日別ログも訂正する（ここが抜けていると正答率が実態より高く出続ける）
  const log = loadJSON(LS.LOG, {});
  const today = todayKey();
  if (log[today] && log[today].correct > 0) {
    log[today].correct -= 1;
    saveJSON(LS.LOG, log);
  }
  // クラウド側の日別ログは未送信キュー経由で端末側の値にそろえる
  // （increment(-1)直接送信だとオフライン時に取りこぼすため）
  markPending('l', today);
  flushPendingCloud();

  // 個別の回答履歴（記録タブの集計）も不正解に訂正する
  const answerLog = loadJSON(LS.ANSWER_LOG, {});
  const todayEntries = answerLog[today];
  if (todayEntries) {
    for (let i = todayEntries.length - 1; i >= 0; i--) {
      if (todayEntries[i].k === key && todayEntries[i].ok) { todayEntries[i].ok = false; break; }
    }
    saveJSON(LS.ANSWER_LOG, answerLog);
    pushAnswerLogToCloud(today, todayEntries);
  }

  renderDictProgress();
  pushWordStateToCloud(q.word);
  const statsView = document.getElementById('view-stats');
  if (statsView && statsView.classList.contains('active')) renderStats();
  const btn = document.getElementById('mark-wrong-btn');
  btn.hidden = true;
  toast('苦手な語として記録しました');
}

function renderLeaderboard() {
  const db = initFirebase();
  const listEl = document.getElementById('leaderboard-list');
  const emptyEl = document.getElementById('leaderboard-empty');
  const setupEl = document.getElementById('leaderboard-setup-note');
  if (!db) {
    listEl.innerHTML = '';
    emptyEl.hidden = true;
    setupEl.hidden = false;
    return;
  }
  setupEl.hidden = true;
  const today = todayKey();
  const ym = monthKey();
  db.ref('users').get().then(snap => {
    const all = snap.val() || {};
    const rows = [];
    Object.entries(all).forEach(([name, u]) => {
      const log = (u && u.log) || {};
      let sum = 0;
      if (lbPeriod === 'day') {
        sum = (log[today] && log[today].solved) || 0;
      } else if (lbPeriod === 'week') {
        Object.entries(log).forEach(([date, d]) => { if (isDateInCurrentWeek(date)) sum += (d && d.solved) || 0; });
      } else {
        Object.entries(log).forEach(([date, d]) => { if (date.startsWith(ym)) sum += (d && d.solved) || 0; });
      }
      if (sum > 0) rows.push([name, sum]);
    });
    rows.sort((a, b) => b[1] - a[1]);
    listEl.innerHTML = '';
    emptyEl.hidden = rows.length > 0;
    const me = getNickname();
    rows.forEach(([name, count], i) => {
      const row = document.createElement('div');
      row.className = 'lb-row' + (name === me ? ' me' : '');
      row.innerHTML = `<span class="lb-rank">${i + 1}</span><span class="lb-name">${escHtml(name)}</span><span class="lb-count">${count}</span>`;
      row.addEventListener('click', () => openLbDetail(name));
      listEl.appendChild(row);
    });
  }).catch(() => { listEl.innerHTML = ''; emptyEl.hidden = false; });
}

let ccYear, ccMonth;
let ccAllUsersCache = null;
function initChampionCalState() {
  if (ccYear === undefined) {
    const now = new Date();
    ccYear = now.getFullYear();
    ccMonth = now.getMonth();
  }
}
function nameHue(name) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return hash % 360;
}

function renderChampionCalendar() {
  const db = initFirebase();
  const card = document.getElementById('champion-cal-card');
  const grid = document.getElementById('champion-cal-grid');
  const monthLabel = document.getElementById('champion-cal-month');
  if (!card || !grid) return;
  if (!db) { card.hidden = true; return; }
  card.hidden = false;
  initChampionCalState();

  const year = ccYear, month = ccMonth;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDow = new Date(year, month, 1).getDay();
  monthLabel.textContent = `（${year}年${month + 1}月）`;

  db.ref('users').get().then(snap => {
    const all = snap.val() || {};
    ccAllUsersCache = all;
    const champions = {};
    Object.entries(all).forEach(([name, u]) => {
      const log = (u && u.log) || {};
      Object.entries(log).forEach(([date, d]) => {
        const solved = (d && d.solved) || 0;
        if (solved <= 0) return;
        if (!champions[date] || solved > champions[date].solved) {
          champions[date] = { name, solved };
        }
      });
    });

    grid.innerHTML = '';
    ['日', '月', '火', '水', '木', '金', '土'].forEach(h => {
      const el = document.createElement('div');
      el.className = 'champion-cal-dow';
      el.textContent = h;
      grid.appendChild(el);
    });
    for (let i = 0; i < firstDow; i++) {
      const el = document.createElement('div');
      el.className = 'champion-cal-cell empty';
      grid.appendChild(el);
    }
    const today = todayKey();
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const champ = champions[dateStr];
      const cell = document.createElement('div');
      cell.className = 'champion-cal-cell' + (dateStr === today ? ' today' : '');
      let stampHtml = '';
      if (champ) {
        const hue = nameHue(champ.name);
        const style = `color:hsl(${hue},68%,32%); border-color:hsl(${hue},68%,32%); background:hsl(${hue},70%,90%);`;
        stampHtml = `<div class="cc-stamp" style="${style}" title="${escAttr(champ.name)}（${champ.solved}問）">${escHtml(champ.name.slice(0, 4))}</div>`;
      }
      cell.innerHTML = `<div class="cc-day">${d}</div>${stampHtml}`;
      grid.appendChild(cell);
      if (champ) {
        const stampEl = cell.querySelector('.cc-stamp');
        if (stampEl) {
          stampEl.style.cursor = 'pointer';
          stampEl.addEventListener('click', (e) => { e.stopPropagation(); openDayDetail(dateStr); });
        }
      }
    }
  }).catch(() => {});
}

function openDayDetail(dateStr) {
  const modal = document.getElementById('day-detail-modal');
  document.getElementById('day-detail-title').textContent = dateStr + 'の順位';
  const bodyEl = document.getElementById('day-detail-body');
  const all = ccAllUsersCache || {};
  const rows = [];
  Object.entries(all).forEach(([name, u]) => {
    const log = (u && u.log) || {};
    const solved = (log[dateStr] && log[dateStr].solved) || 0;
    if (solved > 0) rows.push([name, solved]);
  });
  rows.sort((a, b) => b[1] - a[1]);
  const me = getNickname();
  bodyEl.innerHTML = rows.length
    ? rows.map(([name, count], i) => `<div class="lb-row${name === me ? ' me' : ''}" data-name="${escAttr(name)}"><span class="lb-rank">${i + 1}</span><span class="lb-name">${escHtml(name)}</span><span class="lb-count">${count}</span></div>`).join('')
    : '<div class="empty-note">この日の記録はありません。</div>';
  bodyEl.querySelectorAll('.lb-row').forEach(row => {
    row.style.cursor = 'pointer';
    row.addEventListener('click', () => openPersonDayDetail(row.dataset.name, dateStr));
  });
  modal.hidden = false;
}
document.getElementById('day-detail-close').addEventListener('click', () => {
  document.getElementById('day-detail-modal').hidden = true;
});
document.getElementById('day-detail-backdrop').addEventListener('click', () => {
  document.getElementById('day-detail-modal').hidden = true;
});

// ===================== 個別の問題履歴（誰の・いつの分でも表示可能） =====================
// ===================== 問題履歴：ラウンド（5問単位）でのドリルダウン表示 =====================
// 一覧（モード＋5単語名、結果は見せない）→ タップでその回の結果一覧 → タップで解説
function chunkIntoRounds(entriesAscending) {
  // セッションID(s)が同じ連続エントリを1回のプレイとしてまとめる。
  // セッションIDが無い旧データは、従来通り5件区切りにフォールバックする。
  const rounds = [];
  let current = [];
  let currentSession;
  entriesAscending.forEach(e => {
    const sid = e.s;
    if (current.length === 0) {
      current = [e];
      currentSession = sid;
    } else if (sid !== undefined && sid === currentSession) {
      current.push(e);
    } else if (sid === undefined && currentSession === undefined && current.length < 5) {
      current.push(e);
    } else {
      rounds.push(current);
      current = [e];
      currentSession = sid;
    }
  });
  if (current.length) rounds.push(current);
  return rounds;
}
function modeLabelOf(m) {
  if (m === 'match') return 'マッチングゲーム';
  if (m === 'idiom-choice') return '熟語（4択）';
  if (m === 'idiom-order') return '熟語（並び替え）';
  return '通常クイズ';
}

function roundListHtml(rounds) {
  if (!rounds.length) return '<div class="empty-note">まだ問題履歴がありません。</div>';
  return rounds.map((round, i) => {
    const names = round.slice(0, 5).map(e => baseForm(e.v || '')).join('、');
    const more = round.length > 5 ? `　他${round.length - 5}語` : '';
    return `
    <div class="word-item round-row" data-round-idx="${i}">
      <div class="wi-head"><span class="wi-verb">${escHtml(modeLabelOf(round[0].m))}</span><span class="wi-stage">${round.length}問</span></div>
      <div class="wi-meaning">${escHtml(names)}${escHtml(more)}</div>
    </div>`;
  }).join('');
}
function bindRoundRows(containerEl, rounds) {
  containerEl.querySelectorAll('.round-row').forEach(row => {
    row.style.cursor = 'pointer';
    row.addEventListener('click', () => openRoundResultDetail(rounds[Number(row.dataset.roundIdx)]));
  });
}

function openRoundResultDetail(round) {
  const bodyEl = document.getElementById('recent-session-detail-body');
  bodyEl.innerHTML = round.map((e, i) => {
    const ek = e.k ? dupAliasKey(e.k) : e.k; // 統合で消した語は残した側の解説を出す
    const isIdiom = !!(ek && /^i\d+$/.test(ek));
    if (isIdiom) {
      const it = IDIOM_DATA.find(x => idiomKey(x) === ek);
      const label = it ? it.phrase : (e.v || '');
      if (!it) {
        return `<div class="word-item">
          <div class="wi-head"><span class="wi-verb">${i + 1}. ${escHtml(label)}</span><span class="${e.ok ? 'stat-ok' : 'stat-ng'}">${e.ok ? '○ 正解' : '× 不正解'}</span></div>
          <div class="wi-meaning">${escHtml(modeLabelOf(e.m))}／データが見つかりませんでした</div>
        </div>`;
      }
      return `<div class="word-item">
        <div class="wi-head">
          <span class="wi-verb">${i + 1}. ${escHtml(it.phrase)}</span>
          <span class="${e.ok ? 'stat-ok' : 'stat-ng'}">${e.ok ? '○ 正解' : '× 不正解'}</span>
        </div>
        <div class="wi-meaning">${escHtml(modeLabelOf(e.m))}</div>
        <div class="wi-detail" style="display:block; margin-top:8px; padding-top:8px; border-top:1px dashed var(--line);">
          <div class="ex">${escHtml(it.ex)} <button class="speak-btn" data-text="${escAttr(it.ex)}">${icon('speaker')}</button></div><div class="ja">${escHtml(it.ja || '')}</div>
          <div class="def">${escHtml(it.meaning || '')}</div>
        </div>
      </div>`;
    }
    const verb = baseForm(e.v || '');
    const w = ek ? findWordByKey(ek) : findWordByVerb(verb); // 旧ログ(kなし)は表記から推測（複数意味の語は先頭のものになる可能性あり）
    if (!w) {
      return `<div class="word-item">
        <div class="wi-head"><span class="wi-verb">${i + 1}. ${escHtml(verb)}</span><span class="${e.ok ? 'stat-ok' : 'stat-ng'}">${e.ok ? '○ 正解' : '× 不正解'}</span></div>
        <div class="wi-meaning">${escHtml(modeLabelOf(e.m))}／データが見つかりませんでした</div>
      </div>`;
    }
    return `<div class="word-item">
      <div class="wi-head">
        <span class="wi-verb">${i + 1}. ${escHtml(verb)}</span>
        <span class="${e.ok ? 'stat-ok' : 'stat-ng'}">${e.ok ? '○ 正解' : '× 不正解'}</span>
      </div>
      <div class="wi-meaning">${escHtml(modeLabelOf(e.m))}</div>
      <div class="wi-detail" style="display:block; margin-top:8px; padding-top:8px; border-top:1px dashed var(--line);">
        ${w.ex1 ? `<div class="ex">${escHtml(w.ex1)} <button class="speak-btn" data-text="${escAttr(w.ex1)}">${icon('speaker')}</button></div><div class="ja">${escHtml(w.ja1 || '')}</div>` : ''}
        ${w.ex2 ? `<div class="ex">${escHtml(w.ex2)} <button class="speak-btn" data-text="${escAttr(w.ex2)}">${icon('speaker')}</button></div><div class="ja">${escHtml(w.ja2 || '')}</div>` : ''}
        <div class="def">${escHtml(w.meaning || '')}${w.def ? '／' + escHtml(w.def) : ''}</div>
        ${noteHtml(w, 'def')}
        ${w.etymology ? `<div class="etym-box">${etymHtml(w.etymology, w.illustration)}</div>` : ''}
      </div>
    </div>`;
  }).join('');
  document.getElementById('recent-session-modal').hidden = false;
}
document.getElementById('recent-session-close').addEventListener('click', () => {
  document.getElementById('recent-session-modal').hidden = true;
});
document.getElementById('recent-session-backdrop').addEventListener('click', () => {
  document.getElementById('recent-session-modal').hidden = true;
});

function openPersonDayDetail(name, dateStr) {
  document.getElementById('person-day-title').textContent = `${name} ・ ${dateStr}`;
  const bodyEl = document.getElementById('person-day-body');
  bodyEl.innerHTML = '読み込み中…';
  document.getElementById('person-day-modal').hidden = false;

  const render = entries => {
    const rounds = chunkIntoRounds(Array.isArray(entries) ? entries : []).reverse(); // 新しい回が先
    bodyEl.innerHTML = roundListHtml(rounds);
    bindRoundRows(bodyEl, rounds);
  };

  const myName = getNickname();
  if (name === myName) {
    const localLog = loadJSON(LS.ANSWER_LOG, {});
    if (localLog[dateStr]) { render(localLog[dateStr]); return; }
  }
  const db = initFirebase();
  if (!db) { bodyEl.innerHTML = '<div class="empty-note">取得できませんでした。</div>'; return; }
  db.ref(`users/${name}/answerLog/${dateStr}`).get().then(snap => {
    render(snap.val());
  }).catch(() => {
    bodyEl.innerHTML = '<div class="empty-note">取得に失敗しました。</div>';
  });
}
document.getElementById('person-day-close').addEventListener('click', () => {
  document.getElementById('person-day-modal').hidden = true;
});
document.getElementById('person-day-backdrop').addEventListener('click', () => {
  document.getElementById('person-day-modal').hidden = true;
});

// ===================== 最近の学習（直近のラウンドを新しい順に表示） =====================
function getRecentRounds(limit) {
  const log = loadJSON(LS.ANSWER_LOG, {});
  const dates = Object.keys(log).sort(); // 昇順（古い→新しい）
  const flat = [];
  dates.forEach(d => (log[d] || []).forEach(e => flat.push(e)));
  const rounds = chunkIntoRounds(flat);
  return rounds.slice(-limit).reverse(); // 新しい回が先
}
function renderRecentSession() {
  const card = document.getElementById('recent-session-card');
  if (!card) return;
  const rounds = getRecentRounds(5);
  if (!rounds.length) { card.hidden = true; return; }
  card.hidden = false;
  const listEl = document.getElementById('recent-session-list');
  listEl.innerHTML = roundListHtml(rounds);
  bindRoundRows(listEl, rounds);
}


document.getElementById('cc-prev').addEventListener('click', () => {
  initChampionCalState();
  ccMonth--;
  if (ccMonth < 0) { ccMonth = 11; ccYear--; }
  renderChampionCalendar();
});
document.getElementById('cc-next').addEventListener('click', () => {
  initChampionCalState();
  ccMonth++;
  if (ccMonth > 11) { ccMonth = 0; ccYear++; }
  renderChampionCalendar();
});

function openLbDetail(name) {
  document.getElementById('lb-detail-name').textContent = name;
  document.getElementById('lb-detail-body').innerHTML = '読み込み中…';
  document.getElementById('lb-detail-modal').hidden = false;
  const db = initFirebase();
  if (!db) return;
  Promise.all([
    db.ref(`users/${name}/log`).get(),
    db.ref(`answers/${name}`).get(),
  ]).then(([logSnap, ansSnap]) => {
    const log = logSnap.val() || {};
    let solved = 0, correct = 0;
    Object.values(log).forEach(d => { solved += (d && d.solved) || 0; correct += (d && d.correct) || 0; });
    const rate = solved ? Math.round(100 * correct / solved) : 0;

    const data = ansSnap.val() || {};
    const weakList = [];
    Object.entries(data).forEach(([key, rec]) => {
      const n = (rec && rec.ng) || 0;
      if (n <= 0) return;
      const w = findWordByKey(key);
      const label = w ? baseForm(w.verb) : key; // 旧形式のキー（本フィックス以前の記録）はそのまま表示
      weakList.push({ verb: label, ng: n });
    });
    weakList.sort((a, b) => b.ng - a.ng);

    const statsHtml = `
      <div class="lb-detail-stats">
        <div class="lb-detail-stat"><div class="n">${solved}</div><div class="l">総回答数</div></div>
        <div class="lb-detail-stat"><div class="n">${solved ? rate + '%' : '–'}</div><div class="l">正答率</div></div>
      </div>`;

    const weakHtml = weakList.length
      ? `<div class="lb-detail-weak-title">間違えた語（${weakList.length}）</div>
         <div class="weak-list">${weakList.map(w => `<span class="weak-chip">${escHtml(w.verb)} ×${w.ng}</span>`).join('')}</div>`
      : `<div class="empty-note">まだ間違えた語の記録がありません。</div>`;

    document.getElementById('lb-detail-body').innerHTML = statsHtml + weakHtml;
  }).catch(() => {
    document.getElementById('lb-detail-body').innerHTML = '<div class="empty-note">取得に失敗しました。</div>';
  });
}
document.getElementById('lb-detail-close').addEventListener('click', () => {
  document.getElementById('lb-detail-modal').hidden = true;
});
document.getElementById('lb-detail-backdrop').addEventListener('click', () => {
  document.getElementById('lb-detail-modal').hidden = true;
});

function updateLbNameDisplay() {
  document.getElementById('lb-my-name').textContent = getNickname() || '未設定';
}
updateLbNameDisplay();

// 名前が設定されていれば、起動のたびにクラウド側の記録で足りない分を補う（既存データは上書きしない）
(() => {
  const nick = getNickname();
  if (nick) { flushPendingCloud(); pullAndMergeCloud(nick); }
})();

document.querySelectorAll('#lb-period-group .chip').forEach(chip => {
  chip.addEventListener('click', () => {
    document.querySelectorAll('#lb-period-group .chip').forEach(c => c.classList.remove('active'));
    chip.classList.add('active');
    lbPeriod = chip.dataset.period;
    renderLeaderboard();
  });
});

function deleteCloudUser(name) {
  const db = initFirebase();
  if (!db || !name) return;
  db.ref(`users/${name}`).remove().catch(() => {});
  db.ref(`answers/${name}`).remove().catch(() => {});
}

document.getElementById('lb-rename-btn').addEventListener('click', () => {
  const oldName = getNickname();
  if (oldName) {
    const ok = window.confirm(`名前を変更すると、古い名前「${oldName}」の記録（ランキング等）はクラウドから完全に削除されます。よろしいですか？\n（このデバイスに残っているクイズの記録・苦手単語などのローカルデータは消えません）`);
    if (!ok) return;
    deleteCloudUser(oldName);
  }
  localStorage.removeItem('pv_nickname');
  ensureNickname();
  updateLbNameDisplay();
  renderLeaderboard();
});

// ===================== トースト =====================
let toastTimer;
function toast(msg, ms) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), ms || 1800);
}

// ===================== バージョン表示 =====================
// ヘッダーに build番号を出し、更新が反映されたかを見分けられるようにする。
// タップすると、各データファイルの版と収録数を表示する。
function appVersionDetail() {
  const b = window.__APP_BUILD || {};
  const files = [...document.querySelectorAll('script[src]')]
    .map(s => (s.getAttribute('src').match(/^([\w-]+)\.js\?v=(\d+)/) || []))
    .filter(m => m[1] && !/^(firebase-config|tts-config|ai-config|app)$/.test(m[1]))
    .map(m => `${m[1]} v${m[2]}`);
  const cssLink = document.querySelector('link[href*="style.css"]');
  const cssV = cssLink && (cssLink.getAttribute('href').match(/\?v=(\d+)/) || [])[1];
  const counts = `句動詞 ${typeof PV_DATA !== 'undefined' ? PV_DATA.length : '?'}語・熟語 ${typeof IDIOM_DATA !== 'undefined' ? IDIOM_DATA.length : '?'}語`;
  const mismatch = b.html && b.js && b.html !== b.js ? `\n⚠ HTML ${b.html} / JS ${b.js} が不一致` : '';
  return `build ${b.js || '?'}${mismatch}\n${files.join(' / ')}${cssV ? ` / style v${cssV}` : ''}\n${counts}`;
}
(function initVersionBadge() {
  const b = window.__APP_BUILD || {};
  const label = document.getElementById('app-build');
  const box = document.getElementById('brand-sub');
  if (!label || !box) return;
  const mismatch = b.html && b.js && b.html !== b.js;
  label.textContent = mismatch ? `build ${b.html}≠${b.js}` : `build ${b.js || '?'}`;
  label.classList.toggle('mismatch', !!mismatch);
  // 学習設定「アカウント・同期」のバージョン表示もbuild番号に連動させる
  const setLabel = document.getElementById('st-app-build');
  if (setLabel) setLabel.textContent = label.textContent;
  // 学習トップのヘッダー（一覧等と揃えた左寄せタイトル＋build表示）にも同じ表示を出す
  const topLabel = document.getElementById('st-top-build');
  if (topLabel) topLabel.textContent = label.textContent;
  const show = () => toast(appVersionDetail(), 5000);
  box.addEventListener('click', show);
  box.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); show(); } });
  const topBox = document.getElementById('st-brand-sub');
  if (topBox) {
    topBox.addEventListener('click', show);
    topBox.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); show(); } });
  }
})();

// ===================== Service Worker（オフライン対応 build 375） =====================
// アプリ本体と全データJSを端末にキャッシュし、機内モードでも起動して
// クイズが解けるようにする。画面（index.html）はネットワーク優先なので、
// オンライン時は常に最新版が開き、古い版に張り付かない。
// 回答記録の同期は未送信キュー（pv_cloud_pending）が受け持つ。
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').then(reg => {
      reg.update().catch(() => {}); // 新buildのSWがあれば取りに行く
    }).catch(() => {});
  });
}


// ===================== 熟語（文型別動詞・群前置詞・動詞+前置詞など） =====================
// クイズはクイズタブに統合（句動詞/群前置詞/それ以外を選択）、一覧は句動詞辞書タブに統合。
// 正答/誤答・苦手・復習・未学習は、句動詞と同じ考え方の別枠（キーの名前空間だけ分離）で管理する。
const LS_IDIOM_ANSWERED = 'pv_idiom_answered';
const LS_IDIOM_WEAK = 'pv_idiom_weak';
const LS_IDIOM_SRS = 'pv_idiom_srs';
function idiomKey(it) { return 'i' + it.no; }
function recordIdiomAnswered(key, ok) {
  const data = loadJSON(LS_IDIOM_ANSWERED, {});
  if (!data[key]) data[key] = { ok: 0, ng: 0, totalNg: 0 };
  if (typeof data[key].totalNg !== 'number') data[key].totalNg = data[key].ng || 0; // 旧データ互換：現在の連続誤答分だけは救済
  if (ok) { data[key].ok++; data[key].ng = 0; } else { data[key].ng++; data[key].totalNg++; }
  data[key].lastAt = Date.now(); // 最後に解答した日時（苦手語クイズの出題順に使う）
  saveJSON(LS_IDIOM_ANSWERED, data);
}
function recordIdiomResult(key, ok) {
  const weak = loadJSON(LS_IDIOM_WEAK, {});
  if (ok) { if (weak[key]) delete weak[key]; }
  else { if (!weak[key]) weak[key] = { wrong: 0 }; weak[key].wrong = (weak[key].wrong || 0) + 1; }
  saveJSON(LS_IDIOM_WEAK, weak);
}
function updateIdiomSrs(key, ok) {
  const srs = loadJSON(LS_IDIOM_SRS, {});
  const entry = srs[key] || { interval: 1, dueDate: todayKey(), reps: 0 };
  if (ok) { entry.reps = (entry.reps || 0) + 1; entry.interval = srsIntervalFor(entry.reps); }
  else { entry.interval = 1; entry.reps = 0; }
  entry.dueDate = addDaysKey(todayKey(), entry.interval);
  srs[key] = entry;
  saveJSON(LS_IDIOM_SRS, srs);
}
function idiomSrsScore(key) {
  const entry = loadJSON(LS_IDIOM_SRS, {})[key];
  if (!entry) return null;
  return -daysBetween(todayKey(), entry.dueDate);
}
function isNewIdiom(key) {
  return !loadJSON(LS_IDIOM_SRS, {})[key] && !loadJSON(LS_IDIOM_ANSWERED, {})[key];
}
function idiomStatusClass(key) {
  const answered = loadJSON(LS_IDIOM_ANSWERED, {});
  const rec = answered[key];
  if (rec) return (rec.ng > 0 || srsDuePassed(loadJSON(LS_IDIOM_SRS, {})[key] && loadJSON(LS_IDIOM_SRS, {})[key].dueDate)) ? ' status-ng' : ' status-ok';
  if (loadJSON(LS_IDIOM_SRS, {})[key]) return srsDuePassed(loadJSON(LS_IDIOM_SRS, {})[key].dueDate) ? ' status-ng' : ' status-ok';
  return '';
}
function idiomAnswerStatsHtml(key) {
  const rec = loadJSON(LS_IDIOM_ANSWERED, {})[key];
  const ok = rec ? (rec.ok || 0) : 0;
  const ng = rec ? (typeof rec.totalNg === 'number' ? rec.totalNg : (rec.ng || 0)) : 0; // 句動詞と同じく、これまでの誤答の合計
  return `これまで<span class="stat-ok">○${ok}回</span>／<span class="stat-ng">×${ng}回</span>`;
}

// 4択の不正解の選択肢を選ぶ。同じカテゴリの熟語の意味を優先し（前置詞の問題に動詞の意味が
// 混ざると消去法で解けてしまうため）、足りない分だけ他のカテゴリから補う。意味の重複は避ける。
function pickIdiomDistractors(it, count) {
  const used = new Set([it.meaning]);
  const take = (list) => {
    const out = [];
    shuffle(list.slice()).forEach(o => {
      if (out.length + picked.length >= count || used.has(o.meaning)) return;
      used.add(o.meaning);
      out.push(o.meaning);
    });
    return out;
  };
  const picked = [];
  const same = IDIOM_DATA.filter(o => o.no !== it.no && o.category === it.category);
  picked.push(...take(same));
  if (picked.length < count) {
    const others = IDIOM_DATA.filter(o => o.no !== it.no && o.category !== it.category);
    picked.push(...take(others));
  }
  return picked;
}

// ---- 熟語の学習記録のクラウド同期 ----
// 句動詞と同じ users/{ニックネーム}/ 配下に idiomWeak / idiomAnswered / idiomSrs として保存する。
// （以前は端末のlocalStorageだけに保存しており、別の端末やブラウザで開くと未学習に戻っていた）
function pushIdiomStateToCloud(key) {
  const db = initFirebase();
  const nickname = getNickname();
  if (!db || !nickname) { markPending('i', key); return; }
  const safe = sanitizeKey(key);
  const updates = {};
  updates[`users/${nickname}/idiomWeak/${safe}`] = loadJSON(LS_IDIOM_WEAK, {})[key] || null;
  updates[`users/${nickname}/idiomAnswered/${safe}`] = loadJSON(LS_IDIOM_ANSWERED, {})[key] || null;
  updates[`users/${nickname}/idiomSrs/${safe}`] = loadJSON(LS_IDIOM_SRS, {})[key] || null;
  const p = db.ref().update(updates);
  p.catch(() => {});
  trackCloudWrite('i', key, p);
}
// クラウドの熟語記録をローカルへ取り込み、クラウドに無いローカル分はクラウドへ書き上げる。
// 何か変わったらtrueを返す。
function mergeIdiomFromCloud(cloud, db, nickname) {
  const cWeak = (cloud.idiomWeak && typeof cloud.idiomWeak === 'object') ? cloud.idiomWeak : {};
  const cAns = (cloud.idiomAnswered && typeof cloud.idiomAnswered === 'object') ? cloud.idiomAnswered : {};
  const cSrs = (cloud.idiomSrs && typeof cloud.idiomSrs === 'object') ? cloud.idiomSrs : {};
  const localWeak = loadJSON(LS_IDIOM_WEAK, {});
  const localAns = loadJSON(LS_IDIOM_ANSWERED, {});
  const localSrs = loadJSON(LS_IDIOM_SRS, {});
  let wChanged = false, aChanged = false, sChanged = false;

  Object.entries(cWeak).forEach(([k, cw]) => {
    if (!cw || localWeak[k]) return;
    localWeak[k] = { wrong: cw.wrong || 1 };
    wChanged = true;
  });
  Object.entries(cAns).forEach(([k, ca]) => {
    if (!ca) return;
    const cur = localAns[k];
    if (!cur) { localAns[k] = ca; aChanged = true; return; }
    const cm = dupCombine(cur, ca);
    const ok = cm.ok;
    const lastAt = Math.max(cur.lastAt || 0, ca.lastAt || 0);
    // 連続誤答数は「より新しく解答した側」を採用（片方で正解済みなのに誤答が残らないように）
    const newer = (ca.lastAt || 0) > (cur.lastAt || 0) ? ca : cur;
    const ng = (cur.lastAt && ca.lastAt) ? (newer.ng || 0) : Math.max(cur.ng || 0, ca.ng || 0);
    const curTotalNg = typeof cur.totalNg === 'number' ? cur.totalNg : (cur.ng || 0);
    const totalNg = cm.totalNg;
    if (ok !== (cur.ok || 0) || ng !== (cur.ng || 0) || lastAt !== (cur.lastAt || 0) || totalNg !== curTotalNg) {
      localAns[k] = { ok, ng, totalNg, ...(lastAt ? { lastAt } : {}), ...(cm.mg ? { mg: cm.mg } : {}) };
      aChanged = true;
    }
  });
  Object.entries(cSrs).forEach(([k, cs]) => {
    if (!cs || localSrs[k]) return;
    localSrs[k] = { interval: cs.interval || 1, dueDate: cs.dueDate || todayKey(), reps: cs.reps || 0 };
    sChanged = true;
  });
  if (wChanged) saveJSON(LS_IDIOM_WEAK, localWeak);
  if (aChanged) saveJSON(LS_IDIOM_ANSWERED, localAns);
  if (sChanged) { saveJSON(LS_IDIOM_SRS, localSrs); migrateSrsDueDates(); }

  // この端末にだけある記録（今回の同期対応より前に学習した分など）をクラウドへ上げる
  const updates = {};
  Object.keys(localAns).forEach(k => {
    if (JSON.stringify(cAns[k] || null) !== JSON.stringify(localAns[k])) {
      updates[`users/${nickname}/idiomAnswered/${sanitizeKey(k)}`] = localAns[k];
    }
  });
  Object.keys(localWeak).forEach(k => {
    // クラウドが回答履歴を一度も見ていない語だけ上げる（他端末で克服済みの苦手語を復活させないため）
    if (!cWeak[k] && !cAns[k]) updates[`users/${nickname}/idiomWeak/${sanitizeKey(k)}`] = localWeak[k];
  });
  Object.keys(localSrs).forEach(k => {
    if (!cSrs[k]) updates[`users/${nickname}/idiomSrs/${sanitizeKey(k)}`] = localSrs[k];
  });
  if (Object.keys(updates).length) db.ref().update(updates).catch(() => {});

  return wChanged || aChanged || sChanged;
}
function recordIdiomAnswerLog(mode, item, ok, sessionId) {
  // 共通経路に寄せる（回答時刻 t の記録漏れを防ぐ）
  recordGenericAnswerLog(mode, item.phrase, idiomKey(item), ok, sessionId);
}

(function () {
  const PREP_CATEGORIES = ['prep-2word', 'prep-3word']; // 「群前置詞」に分類するカテゴリ

  function poolForContent(content) {
    if (content === 'prep') return IDIOM_DATA.filter(it => PREP_CATEGORIES.includes(it.category));
    if (content === 'other') return IDIOM_DATA.filter(it => !PREP_CATEGORIES.includes(it.category));
    if (content === 'all') return IDIOM_DATA.slice(); // ミックス用：全カテゴリ
    return [];
  }

  function idiomFreqOf(id) {
    const el = document.getElementById(id);
    return el ? el.value : 'all';
  }
  function bindFreqSelect(id, key, onChange) {
    const el = document.getElementById(id);
    const saved = localStorage.getItem(key);
    if (saved && [...el.options].some(o => o.value === saved)) el.value = saved;
    el.addEventListener('change', () => { localStorage.setItem(key, el.value); if (onChange) onChange(); });
  }

  // 起動時（クイズ内容が熟語のまま再読み込みしたとき）にも使うので、参照より前で定義する
  const LS_IDIOM_KIMON = 'pv_idiom_kimon';

  // ---------- クイズタブ：出題内容の切り替え ----------
  let quizContent = localStorage.getItem('pv_quiz_content') || 'pv';
  function refreshQuizContentUI() {
    document.getElementById('pv-quiz-options').hidden = quizContent !== 'pv';
    document.getElementById('idiom-quiz-options').hidden = quizContent === 'pv' || quizContent === 'mix';
    document.getElementById('mix-quiz-options').hidden = quizContent !== 'mix';
    if (quizContent === 'prep' || quizContent === 'other') refreshIdiomQuickActions();
    if (quizContent === 'mix' && window.refreshMixQuickActions) window.refreshMixQuickActions();
  }
  document.querySelectorAll('#quiz-content-group .chip').forEach(chip => {
    chip.classList.toggle('active', chip.dataset.content === quizContent);
    chip.addEventListener('click', () => {
      quizContent = chip.dataset.content;
      document.querySelectorAll('#quiz-content-group .chip').forEach(c => c.classList.toggle('active', c === chip));
      localStorage.setItem('pv_quiz_content', quizContent);
      refreshQuizContentUI();
    });
  });
  refreshQuizContentUI();

  function refreshIdiomQuickActions() {
    const fq = idiomFreqOf('idiom-quiz-freq');
    const pool = poolForContent(quizContent).filter(it => fq === 'all' || it.freq === fq);
    const weak = loadJSON(LS_IDIOM_WEAK, {});
    let weakN = 0, reviewN = 0, unlearnedN = 0;
    pool.forEach(it => {
      const key = idiomKey(it);
      if (isNewIdiom(key)) { unlearnedN++; return; }
      if (weak[key]) weakN++;
      const s = idiomSrsScore(key);
      if (s !== null && s <= 0) reviewN++;
    });
    document.getElementById('idiom-dp-weak-num').textContent = weakN;
    document.getElementById('idiom-dp-review-num').textContent = reviewN;
    document.getElementById('idiom-dp-unlearned-num2').textContent = unlearnedN;
    document.getElementById('idiom-dp-kimon-num').textContent = pool.filter(it => idiomKey(it) in syncIdiomKimonRegistry()).length;
  }
  window.refreshIdiomQuickActions = refreshIdiomQuickActions;
  bindFreqSelect('idiom-quiz-freq', 'pv_idiom_freq', refreshIdiomQuickActions);
  // クラウドから熟語の記録を取り込んだ後に、表示中の画面を更新する
  window.refreshIdiomUI = function () {
    refreshIdiomQuickActions();
    if (window.refreshMixQuickActions) window.refreshMixQuickActions();
    const wrap = document.getElementById('idiom-list-wrap');
    if (wrap && !wrap.hidden) renderIdiomList();
  };

  let idiomCount = parseInt(localStorage.getItem('pv_idiom_count'), 10);
  if (!idiomCount || idiomCount < 1 || idiomCount > 100) idiomCount = 20;
  window.setIdiomQuizCount = n => { idiomCount = n; localStorage.setItem('pv_idiom_count', String(n)); document.querySelectorAll('#idiom-count-group .chip').forEach(c => c.classList.toggle('active', parseInt(c.dataset.count,10)===n)); };
  document.querySelectorAll('#idiom-count-group .chip').forEach(chip => {
    chip.classList.toggle('active', parseInt(chip.dataset.count, 10) === idiomCount);
    chip.addEventListener('click', () => {
      idiomCount = parseInt(chip.dataset.count, 10);
      document.querySelectorAll('#idiom-count-group .chip').forEach(c => c.classList.toggle('active', c === chip));
      localStorage.setItem('pv_idiom_count', String(idiomCount));
    });
  });

  // 通常＝日本語を見て英語を選ぶ／逆方向＝英語を見て日本語を選ぶ（句動詞クイズと同じ呼び方）／並び替え。
  // 以前の「4択」（英語→日本語）は、今の「逆方向」と同じ動きなので読み替える。
  let idiomMode = localStorage.getItem('pv_idiom_mode');
  if (idiomMode === 'choice') idiomMode = 'reverse';
  if (!['normal', 'reverse', 'order'].includes(idiomMode)) idiomMode = 'normal';
  document.querySelectorAll('#idiom-mode-group .chip').forEach(chip => {
    chip.classList.toggle('active', chip.dataset.mode === idiomMode);
    chip.addEventListener('click', () => {
      idiomMode = chip.dataset.mode;
      document.querySelectorAll('#idiom-mode-group .chip').forEach(c => c.classList.toggle('active', c === chip));
      localStorage.setItem('pv_idiom_mode', idiomMode);
    });
  });

  // ---------- 句動詞辞書タブ：熟語一覧 ----------
  const CATEGORY_LABELS = {};
  (IDIOM_DATA || []).forEach(it => { CATEGORY_LABELS[it.category] = it.categoryLabel; });

  function populateIdiomCategoryFilter() {
    const sel = document.getElementById('idiom-category-filter');
    if (!sel || sel.dataset.populated) return;
    const allOpt = sel.querySelector('option[value="0"]');
    if (allOpt) allOpt.textContent = `すべて（${IDIOM_DATA.length}語）`;
    Object.keys(CATEGORY_LABELS).forEach(cat => {
      const n = IDIOM_DATA.filter(it => it.category === cat).length;
      const o = document.createElement('option');
      o.value = cat; o.textContent = `${CATEGORY_LABELS[cat]}（${n}語）`;
      sel.appendChild(o);
    });
    sel.dataset.populated = '1';
  }
  populateIdiomCategoryFilter();

  function renderIdiomProgress() {
    let okCount = 0, ngCount = 0, unlearnedCount = 0;
    const weak = loadJSON(LS_IDIOM_WEAK, {});
    IDIOM_DATA.forEach(it => {
      const key = idiomKey(it);
      if (isNewIdiom(key)) unlearnedCount++;
      else if (weak[key]) ngCount++;
      else okCount++;
    });
    const total = IDIOM_DATA.length || 1;
    document.getElementById('idiom-dp-ok-num').textContent = okCount;
    document.getElementById('idiom-dp-ng-num').textContent = ngCount;
    document.getElementById('idiom-dp-unlearned-num').textContent = unlearnedCount;
    document.getElementById('idiom-dp-seg-ok').style.width = (100 * okCount / total) + '%';
    document.getElementById('idiom-dp-seg-ng').style.width = (100 * ngCount / total) + '%';
    document.getElementById('idiom-dp-seg-unlearned').style.width = (100 * unlearnedCount / total) + '%';
  }

  let idiomStatusFilter = 'all';
  document.querySelectorAll('#idiom-status-filter-group .chip').forEach(chip => {
    chip.addEventListener('click', () => {
      idiomStatusFilter = chip.dataset.status;
      document.querySelectorAll('#idiom-status-filter-group .chip').forEach(c => c.classList.toggle('active', c === chip));
      renderIdiomList();
    });
  });

  function loadIdiomMarked() { return new Set(loadJSON('pv_idiom_marked', [])); }
  function saveIdiomMarked(set) { saveJSON('pv_idiom_marked', [...set]); }
  function toggleIdiomMarked(key) {
    const set = loadIdiomMarked();
    if (set.has(key)) set.delete(key); else set.add(key);
    saveIdiomMarked(set);
    return set.has(key);
  }

  function renderIdiomList() {
    const q = document.getElementById('idiom-search').value.trim().toLowerCase();
    const cat = document.getElementById('idiom-category-filter').value;
    const markedOnly = document.getElementById('idiom-marked-only-toggle').checked;
    let items = cat === '0' ? IDIOM_DATA.slice() : IDIOM_DATA.filter(it => it.category === cat);
    const lf = document.getElementById('idiom-list-freq-filter').value;
    if (lf !== 'all') items = items.filter(it => it.freq === lf);
    if (q) items = items.filter(it => it.phrase.toLowerCase().includes(q) || it.meaning.includes(q));
    if (idiomStatusFilter !== 'all') {
      const weak = loadJSON(LS_IDIOM_WEAK, {});
      items = items.filter(it => {
        const key = idiomKey(it);
        if (idiomStatusFilter === 'ng') return !!weak[key];
        return !weak[key] && !isNewIdiom(key);
      });
    }
    if (markedOnly) {
      const marked = loadIdiomMarked();
      items = items.filter(it => marked.has(idiomKey(it)));
    }
    const marked = loadIdiomMarked();
    const wrap = document.getElementById('idiom-list');
    wrap.innerHTML = items.map(it => {
      const key = idiomKey(it);
      const isMarked = marked.has(key);
      return `
      <div class="word-item${idiomStatusClass(key)}" data-idiom-key="${escAttr(key)}">
        <div class="wi-head">
          <span class="wi-verb">${escHtml(it.phrase)}</span>${freqBadgeHtml(it.freq, 'id', it.no)}
          <div class="wi-right">
            <button class="wi-mark${isMarked ? ' on' : ''}" type="button" aria-label="マーク">${icon('star')}</button>
            <span class="wi-stage">${escHtml(it.categoryLabel)}</span>
          </div>
        </div>
        <div class="wi-meaning">${escHtml(it.meaning)}</div>
        ${it.video ? `<div class="wi-video">${icon('film','ic-sm')} ${escHtml(it.video)}</div>` : ''}
        ${ownSentViewHtml(key)}
        <div class="wi-detail">
          <div class="wi-answer-stats">${idiomAnswerStatsHtml(key)}</div>
          ${it.nuance ? `<div class="reveal-nuance">${icon('bulb','ic-sm')} ${escHtml(it.nuance)}</div>` : ''}
          <div class="ex">${escHtml(it.ex)} <button class="speak-btn" data-text="${escAttr(it.ex)}">${icon('speaker')}</button></div>
          <div class="ja">${escHtml(it.ja)}</div>
          ${it.etymology ? `<div class="etym-box">${etymHtml(it.etymology, '')}</div>` : ''}
        </div>
      </div>`;
    }).join('') || '<div class="empty-note">該当する熟語が見つかりませんでした。</div>';
    wrap.querySelectorAll('.word-item').forEach(div => {
      div.addEventListener('click', (e) => { if (e.target.closest('.speak-btn, .wi-mark, .wi-edit-btn, .wi-del-btn, .own-sent-view')) return; div.classList.toggle('open'); });
    });
    wrap.querySelectorAll('.wi-mark').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const key = btn.closest('.word-item').dataset.idiomKey;
        const nowOn = toggleIdiomMarked(key);
        btn.innerHTML = icon('star');
        btn.classList.toggle('on', nowOn);
        if (markedOnly && !nowOn) renderIdiomList();
      });
    });
    renderIdiomProgress();
  }
  document.getElementById('idiom-search').addEventListener('input', renderIdiomList);
  document.getElementById('idiom-list-freq-filter').addEventListener('change', renderIdiomList);
  document.getElementById('idiom-marked-only-toggle').addEventListener('change', renderIdiomList);
  document.getElementById('idiom-category-filter').addEventListener('change', renderIdiomList);

  (function() {
    const sw = document.getElementById('list-content-switch');
    const labels = document.querySelectorAll('#list-content-toggle-wrap .content-toggle-label');
    let listContent = 'pv';
    function setListContent(content) {
      listContent = content;
      sw.classList.toggle('on', content !== 'pv');
      sw.setAttribute('aria-checked', content !== 'pv' ? 'true' : 'false');
      labels.forEach(l => l.classList.toggle('active', l.dataset.content === content));
      document.getElementById('pv-list-wrap').hidden = content !== 'pv';
      document.getElementById('idiom-list-wrap').hidden = content !== 'idiom';
      document.getElementById('abceed-dict-wrap').hidden = content !== 'abceed';
      if (content === 'idiom') renderIdiomList();
      if (content === 'abceed' && window.renderDictAbceedList) window.renderDictAbceedList();
    }
    sw.addEventListener('click', () =>
      setListContent(listContent === 'pv' ? 'idiom' : listContent === 'idiom' ? 'abceed' : 'pv'));
    labels.forEach(l => l.addEventListener('click', () => setListContent(l.dataset.content)));
  })();

  // ---------- 4択クイズ本体（クイズタブから起動） ----------
  let idiomQuizState = null;

  function buildIdiomQuiz(count, content, statusFilter, freq) {
    let pool = poolForContent(content);
    if (freq && freq !== 'all') pool = pool.filter(it => it.freq === freq);
    if (statusFilter) {
      const weak = loadJSON(LS_IDIOM_WEAK, {});
      pool = pool.filter(it => {
        const key = idiomKey(it);
        if (statusFilter === 'weak') return !!weak[key];
        if (statusFilter === 'unlearned') return true; // 絞り込まず、下で解答回数の少ない順に並べる
        if (statusFilter === 'review') { const s = idiomSrsScore(key); return s !== null && s <= 0; }
        return true;
      });
    }
    pool = pool.slice();
    shuffle(pool);
    if (statusFilter === 'unlearned') {
      const ansAll = loadJSON(LS_IDIOM_ANSWERED, {});
      pool.sort((x, y) => attemptsOf(ansAll, idiomKey(x)) - attemptsOf(ansAll, idiomKey(y)));
    }
    // 苦手語モードだけは、最後に解答した日時が古い語を優先して出題する
    if (statusFilter === 'weak') {
      const answered = loadJSON(LS_IDIOM_ANSWERED, {});
      pool.sort((a, b) => (answered[idiomKey(a)]?.lastAt || 0) - (answered[idiomKey(b)]?.lastAt || 0));
    }
    let picks = pool.slice(0, count);
    if (statusFilter === 'weak') shuffle(picks); // 出題内容は古い順に選ぶが、出す順番自体はランダムにする
    return makeIdiomQuestions(picks);
  }

  // 熟語の問題オブジェクトを組み立てる（通常・ミックス・鬼門で共用）
  function makeIdiomQuestions(picks) {
    return picks.map(it => {
      const pc = prepChunkOf(it);
      if (pc && pc.wrong && pc.wrong.length >= 3) {
        // 群前置詞：選択肢はチャンクの日本語訳。不正解は同じ名詞で前置詞だけ違う訳にして、
        // 名詞（駅など）だけで答えが分からないようにする
        return { item: it, choices: shuffle([pc.ja, ...pc.wrong.slice(0, 3)]), correctText: pc.ja, resolved: false, correct: false };
      }
      const distractors = pickIdiomDistractors(it, 3);
      const choices = shuffle([it.meaning, ...distractors]);
      return { item: it, choices, correctText: it.meaning, resolved: false, correct: false };
    });
  }

  // ---------- 熟語の鬼門とおまかせミックス（句動詞と同じ仕組み・定義も共通） ----------
  function loadIdiomKimon() { return loadJSON(LS_IDIOM_KIMON, {}); }
  function syncIdiomKimonRegistry() {
    const answered = loadJSON(LS_IDIOM_ANSWERED, {});
    const kimon = loadIdiomKimon();
    let changed = false;
    Object.keys(answered).forEach(key => {
      if (!(key in kimon) && kimonPredicate(answered[key])) { kimon[key] = { streak: 0 }; changed = true; }
    });
    if (changed) saveJSON(LS_IDIOM_KIMON, kimon);
    return kimon;
  }
  function idiomLastMissKeys() {
    const log = loadJSON(LS.ANSWER_LOG, {});
    const keys = new Set();
    Object.keys(log).sort().reverse().forEach(d => {
      if (keys.size) return; // 直近の誤答日ぶんだけ
      (log[d] || []).forEach(e => {
        if (e && (e.m === 'idiom-choice' || e.m === 'idiom-order') && !e.ok && e.k) keys.add(e.k);
      });
    });
    return keys;
  }
  function classifyIdiomMixPool(content, freq) {
    const kimon = syncIdiomKimonRegistry();
    const weak = loadJSON(LS_IDIOM_WEAK, {});
    const answered = loadJSON(LS_IDIOM_ANSWERED, {});
    const missKeys = idiomLastMissKeys();
    let pool = poolForContent(content);
    if (freq && freq !== 'all') pool = pool.filter(it => it.freq === freq);
    const tiers = { 1: [], 2: [], 3: [], 4: [], 5: [] };
    pool.forEach(it => {
      const key = idiomKey(it);
      if (key in kimon) tiers[1].push(it);
      else if (missKeys.has(key)) tiers[2].push(it);
      else {
        const s = idiomSrsScore(key);
        if (s !== null && s <= 0) tiers[3].push(it);
        else if (weak[key]) tiers[4].push(it);
        else tiers[5].push(it);
      }
    });
    tiers[3].sort((a, b) => idiomSrsScore(idiomKey(a)) - idiomSrsScore(idiomKey(b))); // 期限切れが長い順
    tiers[4].sort((a, b) => (answered[idiomKey(a)]?.lastAt || 0) - (answered[idiomKey(b)]?.lastAt || 0)); // 放置が長い順
    shuffle(tiers[1]); shuffle(tiers[2]);
    tiers[5].sort((a, b) => attemptsOf(answered, idiomKey(a)) - attemptsOf(answered, idiomKey(b))); // 解答回数が少ない順
    return tiers;
  }
  function selectIdiomMixPicks(tiers, count) {
    const budget = Math.max(Math.ceil(count * 0.4), Math.min(tiers[1].length, count));
    const picked = [];
    const used = new Set();
    const take = (arr, tier, limit) => {
      for (const it of arr) {
        if (picked.length >= count || picked.length >= limit) break;
        if (used.has(it)) continue;
        used.add(it); picked.push({ it, tier });
      }
    };
    take(tiers[1], 1, count);          // 鬼門は全量（問題数が上限）
    take(tiers[2], 2, budget);         // ここからは復習枠（budget）まで
    take(tiers[3], 3, budget);
    take(tiers[4], 4, budget);
    take(tiers[5], 5, count);          // 残りは通常プール
    const head = picked.filter(p => p.tier <= 2); // 鬼門＋前回の誤答を冒頭に
    const tail = shuffle(picked.filter(p => p.tier > 2));
    return head.concat(tail);
  }
  function buildIdiomMixedQuiz(count, content, freq) {
    const picked = selectIdiomMixPicks(classifyIdiomMixPool(content, freq), count);
    const qs = makeIdiomQuestions(picked.map(p => p.it));
    const tierByItem = new Map(picked.map(p => [p.it, p.tier]));
    qs.forEach(q => { q.tier = tierByItem.get(q.item); });
    return qs;
  }
  function buildIdiomKimonQuiz(count, content, freq) {
    const kimon = syncIdiomKimonRegistry();
    const answered = loadJSON(LS_IDIOM_ANSWERED, {});
    let pool = poolForContent(content).filter(it => idiomKey(it) in kimon);
    if (freq && freq !== 'all') pool = pool.filter(it => it.freq === freq);
    pool.sort((a, b) => (answered[idiomKey(a)]?.lastAt || 0) - (answered[idiomKey(b)]?.lastAt || 0)); // 放置が長い順に選ぶ
    const qs = makeIdiomQuestions(shuffle(pool.slice(0, count))); // 出す順番はランダム
    qs.forEach(q => { q.tier = 1; });
    return qs;
  }

  // 日本語を見て英語のチャンクを選ぶ問題（ミックスの「通常」向き）。不正解の英語は chunk の wrongEn を使う。
  // wrongEn が無い語は作れないので null を返し、呼び出し側は英語→日本語の問題のままにする。
  function makeIdiomJaEnQuestion(it) {
    const pc = prepChunkOf(it);
    if (!pc || !pc.wrongEn || pc.wrongEn.length < 3) return null;
    return { item: it, dir: 'ja2en', choices: shuffle([pc.chunk, ...pc.wrongEn.slice(0, 3)]), correctText: pc.chunk, resolved: false, correct: false };
  }

  function startIdiomQuiz(statusFilter) {
    const fq = idiomFreqOf('idiom-quiz-freq');
    const built = statusFilter === 'mix' ? buildIdiomMixedQuiz(idiomCount, quizContent, fq)
      : statusFilter === 'kimon' ? buildIdiomKimonQuiz(idiomCount, quizContent, fq)
      : buildIdiomQuiz(idiomCount, quizContent, statusFilter, fq);
    if (!built.length) { toast('該当する熟語がありませんでした'); return; }
    // 通常＝日本語→英語。英語の不正解が用意できない語は、英語→日本語のまま出す
    const qs = idiomMode === 'normal' ? built.map(q => { const jq = makeIdiomJaEnQuestion(q.item); if (jq) { jq.tier = q.tier; return jq; } return q; }) : built;
    idiomQuizState = { questions: qs, idx: 0, correctCount: 0, mode: idiomMode === 'order' ? 'order' : 'choice', sessionId: Date.now(), results: [] };
    document.getElementById('quiz-setup').hidden = true;
    document.getElementById('quiz-play').hidden = true;
    document.getElementById('quiz-done').hidden = true;
      document.getElementById('idiom-quiz-done').hidden = true;
    document.getElementById('idiom-quiz-play').hidden = false;
    showIdiomQuestion();
  }
  document.getElementById('idiom-dp-start-weak').addEventListener('click', () => startIdiomQuiz('weak'));
  document.getElementById('idiom-dp-start-review').addEventListener('click', () => startIdiomQuiz('review'));
  document.getElementById('idiom-dp-start-unlearned').addEventListener('click', () => startIdiomQuiz('unlearned'));
  document.getElementById('idiom-dp-start-kimon').addEventListener('click', () => startIdiomQuiz('kimon'));
  document.getElementById('idiom-dp-start-mix').addEventListener('click', () => startIdiomQuiz('mix'));
  // 学習トップの出題モード「並び替え」から開始できるよう公開する
  window.startIdiomOrderQuiz = () => {
    idiomMode = 'order';
    // 問題数は学習設定（1回の学習問題数）に合わせる
    try {
      const sc = parseInt((JSON.parse(localStorage.getItem('pv_study_settings') || '{}')).count, 10);
      if (sc >= 1) { idiomCount = Math.min(100, sc); localStorage.setItem('pv_idiom_count', String(idiomCount)); }
    } catch (e) {}
    localStorage.setItem('pv_idiom_mode', 'order');
    document.querySelectorAll('#idiom-mode-group .chip').forEach(c => c.classList.toggle('active', c.dataset.mode === 'order'));
    startIdiomQuiz('mix');
  };

  function showIdiomQuestion() {
    const q = idiomQuizState.questions[idiomQuizState.idx];
    document.getElementById('idiom-stamp-result').hidden = true;
    document.getElementById('idiom-stamp-result').innerHTML = '';
    document.getElementById('idiom-srs-bar').hidden = true;
    document.getElementById('idiom-reveal-box').hidden = true;
    document.getElementById('idiom-q-idx').textContent = idiomQuizState.idx + 1;
    document.getElementById('idiom-q-total').textContent = idiomQuizState.questions.length;
    document.getElementById('idiom-progress-fill').style.width = (100 * idiomQuizState.idx / idiomQuizState.questions.length) + '%';
    document.getElementById('idiom-q-category').textContent = q.item.categoryLabel;
    const isOrder = idiomQuizState.mode === 'order';
    const pc = prepChunkOf(q.item);
    document.getElementById('idiom-q-phrase').hidden = isOrder || !!pc;  // ja2en もチャンクがあるので非表示
    document.getElementById('idiom-q-phrase').textContent = q.item.phrase;
    document.getElementById('idiom-choice-mode-block').hidden = isOrder;
    document.getElementById('idiom-order-mode-block').hidden = !isOrder;
    if (isOrder) {
      showIdiomOrderQuestion(q);
    } else {
      document.getElementById('idiom-q-example').innerHTML = (q.dir === 'ja2en' && pc)
        ? `<span class="idiom-chunk">${escHtml(pc.ja)}</span><div class="idiom-chunk-hint">英語にすると？</div>`
        : pc
        ? `<span class="idiom-chunk">${chunkHtml(pc)}</span> <button class="speak-btn" data-text="${escAttr(pc.chunk)}">${icon('speaker')}</button><div class="idiom-chunk-hint">日本語にすると？（太字の${q.item.category.startsWith('prep') ? '前置詞' : '表現'}に注目）</div>`
        : `${escHtml(q.item.ex)} <button class="speak-btn" data-text="${escAttr(q.item.ex)}">${icon('speaker')}</button>`;
      if (q.dir !== 'ja2en') speak(pc ? pc.chunk : q.item.ex); // 英文が見えている出題だけ自動で読み上げる
      const group = document.getElementById('idiom-choice-group');
      group.hidden = false;
      group.innerHTML = q.choices.map((c, i) => `<button class="choice-btn" data-idx="${i}">${escHtml(c)}</button>`).join('');
      group.querySelectorAll('.choice-btn').forEach(btn => {
        btn.addEventListener('click', () => onIdiomAnswer(parseInt(btn.dataset.idx, 10)));
      });
    }
  }

  function onIdiomAnswer(idx) {
    const q = idiomQuizState.questions[idiomQuizState.idx];
    if (q.resolved) return;
    q.resolved = true;
    const chosen = q.choices[idx];
    const correctText = q.correctText || q.item.meaning;
    const ok = chosen === correctText;
    finishIdiomAnswer(q, ok, true);
    const group = document.getElementById('idiom-choice-group');
    group.querySelectorAll('.choice-btn').forEach(btn => {
      const btnText = btn.textContent;
      if (btnText === correctText) btn.classList.add('correct');
      else if (parseInt(btn.dataset.idx, 10) === idx) btn.classList.add('wrong');
    });
  }

  // ---------- 並び替えモード ----------
  function tokenize(sentence) {
    return sentence.trim().split(/\s+/).map(w => w.replace(/\.+$/, ''));
  }

  // 群前置詞は、前置詞とその前後の語を切り出したチャンク（例: two months ahead of us）で出題する。
  // チャンクのデータが無い語は、従来どおり例文で出題する。
  function prepChunkOf(item) {
    if (!item.category) return null;
    // 群前置詞は prep-chunks.js、それ以外の熟語は idiom-chunks.js
    if (item.category.startsWith('prep')) {
      return (typeof PREP_CHUNK_DATA !== 'undefined' && PREP_CHUNK_DATA[String(item.no)]) || null;
    }
    return (typeof IDIOM_CHUNK_DATA !== 'undefined' && IDIOM_CHUNK_DATA[String(item.no)]) || null;
  }
  // hl は文字列、または複数か所（動詞と前置詞が離れる型: accuse ... of）の配列。chunkの中で順に探して太字にする
  function chunkHtml(pc) {
    const segs = Array.isArray(pc.hl) ? pc.hl : [pc.hl];
    const low = pc.chunk.toLowerCase();
    let pos = 0, html = '';
    // 前置詞などの短い語（on / of / to ...）が、decision や forced のような別の単語の途中に当たらないよう、単語の切れ目で探す
    const findWord = (needle, from) => {
      let i = low.indexOf(needle, from);
      while (i >= 0) {
        const before = i === 0 ? '' : low[i - 1], after = low[i + needle.length] || '';
        const okStart = !/[a-z]/.test(needle[0]) || !/[a-z]/.test(before);
        const okEnd = !/[a-z]/.test(needle[needle.length - 1]) || !/[a-z]/.test(after);
        if (okStart && okEnd) return i;
        i = low.indexOf(needle, i + 1);
      }
      return low.indexOf(needle, from); // 単語の切れ目で見つからなければ従来どおり
    };
    for (const s of segs) {
      const i = findWord(String(s).toLowerCase(), pos);
      if (i < 0) continue;
      html += escHtml(pc.chunk.slice(pos, i)) + '<b class="hl">' + escHtml(pc.chunk.slice(i, i + s.length)) + '</b>';
      pos = i + s.length;
    }
    return html + escHtml(pc.chunk.slice(pos));
  }

  function showIdiomOrderQuestion(q) {
    const pc = prepChunkOf(q.item);
    const tokens = tokenize(pc ? pc.chunk : q.item.ex);
    q.orderTokens = tokens;
    q.orderPicked = [];
    document.getElementById('idiom-order-hint').innerHTML = `<div class="ja">${escHtml(pc ? pc.ja : q.item.ja)}</div>`;
    document.getElementById('idiom-order-hint').hidden = false;
    const bank = shuffle(tokens.map((t, i) => ({ t, i })).slice());
    q.orderBank = bank;
    renderIdiomOrderUI(q);
  }

  function renderIdiomOrderUI(q) {
    const answerEl = document.getElementById('idiom-order-answer');
    const bankEl = document.getElementById('idiom-order-bank');
    // iOS Safariで直前の表示（プレースホルダー等）が一瞬残って重なって見えることがあるため、
    // 一度空にしてから書き込んで強制的に再描画させる
    answerEl.innerHTML = '';
    bankEl.innerHTML = '';
    void answerEl.offsetHeight;
    answerEl.innerHTML = q.orderPicked.map((tok, pos) => `<button type="button" class="order-chip" data-zone="answer" data-pos="${pos}">${escHtml(tok.t)}</button>`).join('') || '<span class="order-placeholder">ここに単語をタップまたはドラッグして並べてください</span>';
    bankEl.innerHTML = q.orderBank.map((tok, pos) => `<button type="button" class="order-chip" data-zone="bank" data-pos="${pos}">${escHtml(tok.t)}</button>`).join('');
    if (!q.resolved) {
      [...answerEl.querySelectorAll('.order-chip'), ...bankEl.querySelectorAll('.order-chip')].forEach(btn => {
        attachIdiomChipInteraction(btn, q);
      });
    }
    document.getElementById('idiom-order-submit-btn').disabled = q.resolved || q.orderBank.length > 0;
  }

  let idiomDragCtx = null;
  function attachIdiomChipInteraction(btn, q) {
    btn.addEventListener('pointerdown', (e) => {
      if (q.resolved) return;
      e.preventDefault();
      const zone = btn.dataset.zone, pos = parseInt(btn.dataset.pos, 10);
      const rect = btn.getBoundingClientRect();
      const ghost = btn.cloneNode(true);
      Object.assign(ghost.style, {
        position: 'fixed', left: rect.left + 'px', top: rect.top + 'px',
        width: rect.width + 'px', pointerEvents: 'none', zIndex: '9999', opacity: '0.9', margin: '0',
      });
      document.body.appendChild(ghost);
      btn.style.visibility = 'hidden';
      idiomDragCtx = { zone, pos, ghost, offX: e.clientX - rect.left, offY: e.clientY - rect.top, moved: false, startX: e.clientX, startY: e.clientY, btn };
      try { btn.setPointerCapture(e.pointerId); } catch (err) {}
    });
    btn.addEventListener('pointermove', (e) => {
      if (!idiomDragCtx || idiomDragCtx.btn !== btn) return;
      if (!idiomDragCtx.moved && (Math.abs(e.clientX - idiomDragCtx.startX) > 4 || Math.abs(e.clientY - idiomDragCtx.startY) > 4)) idiomDragCtx.moved = true;
      idiomDragCtx.ghost.style.left = (e.clientX - idiomDragCtx.offX) + 'px';
      idiomDragCtx.ghost.style.top = (e.clientY - idiomDragCtx.offY) + 'px';
    });
    const finish = (e) => {
      if (!idiomDragCtx || idiomDragCtx.btn !== btn) return;
      const ctx = idiomDragCtx;
      idiomDragCtx = null;
      if (ctx.ghost.parentNode) ctx.ghost.parentNode.removeChild(ctx.ghost);
      btn.style.visibility = '';
      if (q.resolved) return;
      const answerZone = document.getElementById('idiom-order-answer');
      const bankZone = document.getElementById('idiom-order-bank');
      if (!ctx.moved) {
        // タップ：バンク→解答の末尾に追加／解答→バンクの末尾に戻す
        if (ctx.zone === 'bank') {
          if (ctx.pos < q.orderBank.length) { const [tok] = q.orderBank.splice(ctx.pos, 1); q.orderPicked.push(tok); }
        } else {
          if (ctx.pos < q.orderPicked.length) { const [tok] = q.orderPicked.splice(ctx.pos, 1); q.orderBank.push(tok); }
        }
      } else {
        const dropEl = document.elementFromPoint(e.clientX, e.clientY);
        const dropChip = dropEl && dropEl.closest('.order-chip');
        const inAnswer = !!dropEl && (answerZone.contains(dropEl) || (dropChip && answerZone.contains(dropChip)));
        const inBank = !!dropEl && (bankZone.contains(dropEl) || (dropChip && bankZone.contains(dropChip)));
        const sourceArr = ctx.zone === 'bank' ? q.orderBank : q.orderPicked;
        if (ctx.pos < sourceArr.length) {
          const [tok] = sourceArr.splice(ctx.pos, 1);
          if (inAnswer) {
            let insertAt = q.orderPicked.length;
            if (dropChip && dropChip.dataset.zone === 'answer') insertAt = parseInt(dropChip.dataset.pos, 10);
            q.orderPicked.splice(insertAt, 0, tok);
          } else if (inBank) {
            let insertAt = q.orderBank.length;
            if (dropChip && dropChip.dataset.zone === 'bank') insertAt = parseInt(dropChip.dataset.pos, 10);
            q.orderBank.splice(insertAt, 0, tok);
          } else {
            sourceArr.splice(ctx.pos, 0, tok); // ドロップ先が判定できなければ元の位置に戻す
          }
        }
      }
      renderIdiomOrderUI(q);
    };
    btn.addEventListener('pointerup', finish);
    btn.addEventListener('pointercancel', finish);
  }

  function checkIdiomOrderAnswer(q, forceGiveUp) {
    if (q.resolved) return;
    q.resolved = true;
    document.getElementById('idiom-order-submit-btn').disabled = true;
    const answer = q.orderPicked.map(tok => tok.t).join(' ');
    const pc = prepChunkOf(q.item);
    const ok = !forceGiveUp && answer === tokenize(pc ? pc.chunk : q.item.ex).join(' ');
    const phraseEl = document.getElementById('idiom-q-phrase');
    phraseEl.textContent = q.item.phrase;
    phraseEl.hidden = false;
    document.getElementById('idiom-order-hint').innerHTML =
      `<div class="idiom-order-correct-en">${pc ? chunkHtml(pc) : escHtml(q.item.ex)}</div><div class="ja">${escHtml(pc ? pc.ja : q.item.ja)}</div>`;
    finishIdiomAnswer(q, ok);
  }
  document.getElementById('idiom-order-submit-btn').addEventListener('click', () => {
    const q = idiomQuizState && idiomQuizState.questions[idiomQuizState.idx];
    if (!q || q.resolved || q.orderBank.length > 0) return;
    checkIdiomOrderAnswer(q);
  });
  document.getElementById('idiom-order-giveup-btn').addEventListener('click', () => {
    const q = idiomQuizState && idiomQuizState.questions[idiomQuizState.idx];
    if (!q || q.resolved) return;
    checkIdiomOrderAnswer(q, true);
  });
  document.getElementById('idiom-order-reset-btn').addEventListener('click', () => {
    const q = idiomQuizState && idiomQuizState.questions[idiomQuizState.idx];
    if (!q || q.resolved) return;
    q.orderBank = shuffle([...q.orderBank, ...q.orderPicked]);
    q.orderPicked = [];
    renderIdiomOrderUI(q);
  });

  // ---------- 共通：正誤記録して次の問題へ ----------
  function finishIdiomAnswer(q, ok, delay) {
    q.correct = ok;
    if (ok) idiomQuizState.correctCount++;
    if (idiomQuizState.results) idiomQuizState.results.push({ item: q.item, ok, tier: q.tier });
    const key = idiomKey(q.item);
    recordIdiomAnswered(key, ok);
    // 鬼門の連続正解（卒業）管理: 2回連続正解で卒業、間違えたら振り出し
    const ikimon = loadIdiomKimon();
    if (key in ikimon) {
      if (ok) {
        ikimon[key].streak = (ikimon[key].streak || 0) + 1;
        if (ikimon[key].streak >= 2) {
          delete ikimon[key];
          (idiomQuizState.graduated = idiomQuizState.graduated || []).push(q.item.phrase);
        }
      } else {
        ikimon[key].streak = 0;
      }
      saveJSON(LS_IDIOM_KIMON, ikimon);
    }
    recordIdiomResult(key, ok);
    const prevIdReps = (loadJSON(LS_IDIOM_SRS, {})[key] || {}).reps || 0;
    updateIdiomSrs(key, ok);
    pushIdiomStateToCloud(key);
    logToday(ok);
    recordIdiomAnswerLog(idiomQuizState.mode === 'order' ? 'idiom-order' : 'idiom-choice', q.item, ok, idiomQuizState.sessionId);
    syncLeaderboard(null, ok);
    playResultSound(ok);

    // 正解／不正解のスタンプ・日本語訳・解説カードは同じタイミングでそろえて出す（4択は、正誤の色を一瞬見せてから）
    const show = () => {
      if (idiomQuizState.questions[idiomQuizState.idx] !== q) return;
      const stamp = document.getElementById('idiom-stamp-result');
      stamp.hidden = false;
      stamp.innerHTML = `<div class="stamp ${ok ? 'ok' : 'ng'}">${ok ? '正解' : '不正解'}</div>`;
      if (delay) {
        const group = document.getElementById('idiom-choice-group');
        group.hidden = true;
        group.innerHTML = '';
      }
      // 解答後は選択肢が消えるので、出題文の反対側（英文→日本語／日本語→英文）をカードに表示する
      const pcR = prepChunkOf(q.item);
      const hintEl = document.querySelector('#idiom-q-example .idiom-chunk-hint');
      if (pcR && hintEl && idiomQuizState.mode !== 'order') {
        const other = q.dir === 'ja2en' ? pcR.chunk : pcR.ja;
        if (other) { hintEl.textContent = other; hintEl.classList.add('idiom-chunk-answer'); }
      } else if (!pcR && idiomQuizState.mode !== 'order' && q.item.ja) {
        // 例文が出題文になっている熟語も、スタンプと同時に日本語訳を英文の下へ出す（チャンクのある熟語と同じ位置）
        const exEl = document.getElementById('idiom-q-example');
        if (exEl && !exEl.querySelector('.idiom-chunk-hint')) exEl.insertAdjacentHTML('beforeend', `<div class="idiom-chunk-hint idiom-chunk-answer">${escHtml(q.item.ja)}</div>`);
      }

      document.getElementById('idiom-reveal-phrase').textContent = q.item.phrase;
      document.getElementById('idiom-reveal-answer-stats').innerHTML = idiomAnswerStatsHtml(key);
      document.getElementById('idiom-reveal-category').textContent = q.item.categoryLabel;
      document.getElementById('idiom-reveal-freq').innerHTML = freqBadgeHtml(q.item.freq, 'id', q.item.no);
      document.getElementById('idiom-reveal-meaning').innerHTML = meaningWithPosHtml(q.item.phrase || '', q.item.meaning, '');
      document.getElementById('idiom-reveal-similar').innerHTML = similarHtml(q.item.phrase || '');
      const nuanceEl = document.getElementById('idiom-reveal-nuance');
      if (q.item.nuance) { nuanceEl.innerHTML = icon('bulb','ic-sm') + ' ' + escHtml(q.item.nuance) + altHtml(q.item); nuanceEl.hidden = false; }
      else { nuanceEl.textContent = ''; nuanceEl.hidden = true; }
      document.getElementById('idiom-reveal-ex').textContent = q.item.ex;
      document.getElementById('idiom-reveal-speak-btn').dataset.text = q.item.ex || '';
      document.getElementById('idiom-reveal-ja').textContent = q.item.ja;
      const etymEl = document.getElementById('idiom-reveal-etym');
      if (q.item.etymology) { etymEl.innerHTML = etymHtml(q.item.etymology, ''); etymEl.hidden = false; }
      else { etymEl.innerHTML = ''; etymEl.hidden = true; }
      showSrsBar('idiom-srs-bar', loadJSON(LS_IDIOM_SRS, {})[key], ok ? 0 : prevIdReps);
      renderOwnSentence('idiom-own-sent', key, q.item.phrase, null, (loadJSON(LS_IDIOM_SRS, {})[key] || {}).reps || 0, q.item.meaning || '');
      document.getElementById('idiom-reveal-box').hidden = false;

      const markWrongBtn = document.getElementById('idiom-mark-wrong-btn');
      if (ok) {
        markWrongBtn.hidden = false;
        markWrongBtn.disabled = false;
        markWrongBtn.onclick = () => markIdiomAsWrong(q);
      } else {
        markWrongBtn.hidden = true;
      }
    };
    delay ? setTimeout(show, 350) : show();
  }

  function markIdiomAsWrong(q) {
    if (!q || !q.correct) return;
    const key = idiomKey(q.item);

    const answered = loadJSON(LS_IDIOM_ANSWERED, {});
    if (!answered[key]) answered[key] = { ok: 0, ng: 0 };
    answered[key].ok = Math.max(0, (answered[key].ok || 0) - 1);
    answered[key].ng = (answered[key].ng || 0) + 1;
    answered[key].totalNg = (typeof answered[key].totalNg === 'number' ? answered[key].totalNg : ((answered[key].ng || 1) - 1)) + 1;
    saveJSON(LS_IDIOM_ANSWERED, answered);
    document.getElementById('idiom-reveal-answer-stats').innerHTML = idiomAnswerStatsHtml(key);

    recordIdiomResult(key, false);
    const lostIdReps = (loadJSON(LS_IDIOM_SRS, {})[key] || {}).reps || 0;
    updateIdiomSrs(key, false);
    showSrsBar('idiom-srs-bar', loadJSON(LS_IDIOM_SRS, {})[key], lostIdReps);
    pushIdiomStateToCloud(key);

    q.correct = false;
    if (idiomQuizState.correctCount > 0) idiomQuizState.correctCount--;

    const log = loadJSON(LS.LOG, {});
    const today = todayKey();
    if (log[today] && log[today].correct > 0) {
      log[today].correct -= 1;
      saveJSON(LS.LOG, log);
    }
    markPending('l', today);
    flushPendingCloud();

    const answerLog = loadJSON(LS.ANSWER_LOG, {});
    const todayEntries = answerLog[today];
    if (todayEntries) {
      for (let i = todayEntries.length - 1; i >= 0; i--) {
        if (todayEntries[i].k === key && todayEntries[i].ok) { todayEntries[i].ok = false; break; }
      }
      saveJSON(LS.ANSWER_LOG, answerLog);
      pushAnswerLogToCloud(today, todayEntries);
    }

    const statsView = document.getElementById('view-stats');
    if (statsView && statsView.classList.contains('active')) renderStats();
    document.getElementById('idiom-mark-wrong-btn').hidden = true;
    toast('苦手な語として記録しました');
  }

  document.getElementById('idiom-next-btn').addEventListener('click', () => {
    document.getElementById('idiom-stamp-result').hidden = true;
    document.getElementById('idiom-stamp-result').innerHTML = '';
    document.getElementById('idiom-reveal-box').hidden = true;
    idiomQuizState.idx++;
    if (idiomQuizState.idx >= idiomQuizState.questions.length) {
      finishIdiomQuiz();
    } else {
      showIdiomQuestion();
    }
  });

  // 結果一覧から開く詳細（句動詞と同じモーダル）に入れる熟語の中身
  function idiomDetailItem(item, ok) {
    const pc = prepChunkOf(item);
    const sentRow = (en, ja) => `<div class="reveal-sentence-row"><div class="reveal-sentence">${escHtml(en)}</div><button class="speak-btn" type="button" data-text="${escAttr(en)}" aria-label="読み上げ">${icon('speaker')}</button></div><div class="reveal-ja">${escHtml(ja || '')}</div>`;
    // 熟語の解答後の解説と同じ並び：見出し(＋これまでの回数) → 分類 → 意味 → ニュアンス → 例文 → 語源
    let html = `<div class="reveal-box dd-reveal">`;
    html += `<div class="reveal-title-row"><div class="reveal-verb">${escHtml(item.phrase)}</div>　　<div class="reveal-answer-stats">${idiomAnswerStatsHtml(idiomKey(item))}</div></div>`;
    if (item.categoryLabel || freqBadgeHtml(item.freq, 'id', item.no)) html += `<div class="idiom-tag-row">${item.categoryLabel ? `<div class="idiom-category-tag">${escHtml(item.categoryLabel)}</div>` : ''}${freqBadgeHtml(item.freq, 'id', item.no)}</div>`;
    html += `<div class="reveal-meaning">${escHtml(item.meaning || '')}</div>`;
    if (item.nuance) html += `<div class="reveal-nuance">${icon('bulb','ic-sm')} ${escHtml(item.nuance)}${altHtml(item)}</div>`;
    if (pc) html += sentRow(pc.chunk, pc.ja);
    if (item.ex) html += (pc ? '<div class="reveal-extra-ex-row">' : '') + sentRow(item.ex, item.ja) + (pc ? '</div>' : '');
    if (item.etymology) html += `<div class="etym-box">${etymHtml(item.etymology, '')}</div>`;
    html += `</div>`;
    return { verb: item.phrase, ok, html };
  }
  window.__idiomDetailItem = idiomDetailItem;
  function renderIdiomDoneList(results) {
    const list = document.getElementById('idiom-done-list');
    list.innerHTML = '';
    const items = results.map(r => idiomDetailItem(r.item, r.ok));
    results.forEach((r, i) => {
      const div = document.createElement('div');
      div.className = 'word-item done-item' + (r.ok ? ' ok' : ' ng');
      div.innerHTML = `<div class="wi-head"><span class="wi-verb">${escHtml(r.item.phrase)}</span><span class="r-mark">${r.ok ? '○' : '×'}</span></div>`;
      div.addEventListener('click', () => openDetailModal(items, i));
      list.appendChild(div);
    });
  }

  function finishIdiomQuiz() {
    if (mixAdvance('idiom', idiomQuizState)) return; // ミックス中は次の問題へ
    document.getElementById('idiom-quiz-play').hidden = true;
    document.getElementById('idiom-quiz-done').hidden = false;
    document.getElementById('idiom-done-score-num').textContent = idiomQuizState.correctCount;
    document.getElementById('idiom-done-score-total').textContent = idiomQuizState.questions.length;
    // ミックス/鬼門セッションのときは内訳と卒業を表示する
    const sumEl = document.getElementById('idiom-done-mix-summary');
    if (sumEl) {
      const parts = [];
      const res = idiomQuizState.results || [];
      if (res.some(r => r.tier)) {
        const byTier = {};
        res.forEach(r => {
          const t = r.tier || 5;
          if (!byTier[t]) byTier[t] = { total: 0, ok: 0 };
          byTier[t].total++; if (r.ok) byTier[t].ok++;
        });
        parts.push('内訳（正解/出題）: ' + Object.keys(byTier).sort().map(t => `${MIX_TIER_NAMES[t]} ${byTier[t].ok}/${byTier[t].total}`).join(' ・ '));
      }
      if (idiomQuizState.graduated && idiomQuizState.graduated.length) {
        parts.push(icon('cap','ic-sm') + ' 鬼門卒業: ' + idiomQuizState.graduated.join('、'));
      }
      sumEl.innerHTML = parts.map(p => escHtml(p)).join('<br>');
      sumEl.hidden = !parts.length;
    }
    renderIdiomDoneList(idiomQuizState.results || []);
    refreshIdiomQuickActions();
  }

  // ---------- ミックス（句動詞と熟語を混ぜて出題） ----------
  // 既存の句動詞クイズ・熟語クイズを1問ずつ呼び出して回す。記録（苦手語・SRS・正解数・ランキング）は各クイズの処理がそのまま行う
  let mixCount = parseInt(localStorage.getItem('pv_mix_count'), 10) || 20;
  window.setMixQuizCount = n => { mixCount = n; localStorage.setItem('pv_mix_count', String(n)); document.querySelectorAll('#mix-count-group .chip').forEach(c => c.classList.toggle('active', parseInt(c.dataset.count,10)===n)); };
  document.querySelectorAll('#mix-count-group .chip').forEach(chip => {
    chip.classList.toggle('active', parseInt(chip.dataset.count, 10) === mixCount);
    chip.addEventListener('click', () => {
      mixCount = parseInt(chip.dataset.count, 10);
      document.querySelectorAll('#mix-count-group .chip').forEach(c => c.classList.toggle('active', c === chip));
      localStorage.setItem('pv_mix_count', String(mixCount));
    });
  });

  let mixDir = localStorage.getItem('pv_mix_dir') || 'normal';
  if (!['normal', 'reverse', 'random'].includes(mixDir)) mixDir = 'normal';
  document.querySelectorAll('#mix-dir-group .chip').forEach(chip => {
    chip.classList.toggle('active', chip.dataset.dir === mixDir);
    chip.addEventListener('click', () => {
      mixDir = chip.dataset.dir;
      document.querySelectorAll('#mix-dir-group .chip').forEach(c => c.classList.toggle('active', c === chip));
      localStorage.setItem('pv_mix_dir', mixDir);
    });
  });

  let mixState = null;

  // 苦手語・復習・未学習の語の数（句動詞・熟語それぞれ）。出題の絞り込みと同じ条件で数える
  function mixPoolCounts() {
    const pv = { weak: 0, review: 0, unlearned: 0, all: 0, kimon: 0 };
    const id = { weak: 0, review: 0, unlearned: 0, all: 0, kimon: 0 };
    const pvWeak = loadJSON(LS.WEAK, {});
    const pvKimon = syncKimonRegistry();
    const fq = idiomFreqOf('mix-quiz-freq');
    allWords().forEach(w => {
      if (fq !== 'all' && w.freq !== fq) return;
      const k = wordKey(w);
      pv.all++;
      if (pvKimon[k]) pv.kimon++;
      if (pvWeak[k]) pv.weak++;
      const s = srsScore(k); if (s !== null && s <= 0) pv.review++;
      if (isNewWord(k)) pv.unlearned++;
    });
    const idWeak = loadJSON(LS_IDIOM_WEAK, {});
    const idKimon = syncIdiomKimonRegistry();
    IDIOM_DATA.forEach(it => {
      if (fq !== 'all' && it.freq !== fq) return;
      const k = idiomKey(it);
      id.all++;
      if (idKimon[k]) id.kimon++;
      if (idWeak[k]) id.weak++;
      const s = idiomSrsScore(k); if (s !== null && s <= 0) id.review++;
      if (isNewIdiom(k)) id.unlearned++;
    });
    return { pv, id };
  }
  bindFreqSelect('mix-quiz-freq', 'pv_mix_freq', () => refreshMixQuickActions());
  function refreshMixQuickActions() {
    const c = mixPoolCounts();
    document.getElementById('mix-weak-num').textContent = c.pv.weak + c.id.weak;
    document.getElementById('mix-review-num').textContent = c.pv.review + c.id.review;
    document.getElementById('mix-unlearned-num').textContent = c.pv.unlearned + c.id.unlearned;
    document.getElementById('mix-kimon-num').textContent = c.pv.kimon + c.id.kimon;
  }
  window.refreshMixQuickActions = refreshMixQuickActions;
  refreshMixQuickActions(); // 起動時にミックスが選択済みでも、苦手・復習の件数を出す（上の初期描画では未定義だった）

  // kind: 'weak' | 'review' | 'unlearned'（通常のクイズの絞り込みと同じ）。無指定なら全体から出す
  function startMixQuiz(kind) {
    const c = mixPoolCounts();
    const key = kind === 'mix' ? 'all' : (kind || 'all'); // おまかせは全体から割合を決め、内訳は各ビルダーが付ける
    // 句動詞・熟語の語数に応じた割合になるよう、対象の語から無作為に選ぶ
    let kinds = [];
    for (let i = 0; i < c.pv[key]; i++) kinds.push('pv');
    for (let i = 0; i < c.id[key]; i++) kinds.push('idiom');
    shuffle(kinds);
    let picked;
    if (kind === 'unlearned') {
      // 句動詞・熟語をまとめて、解答回数の少ない順に選ぶ（絞り込まない）
      const fq = idiomFreqOf('mix-quiz-freq');
      const pvAns = loadJSON(LS_ANSWERED, {}), idAns = loadJSON(LS_IDIOM_ANSWERED, {});
      const all = [];
      allWords().forEach(w => { if (fq === 'all' || w.freq === fq) all.push({ t: 'pv', n: attemptsOf(pvAns, wordKey(w)) }); });
      IDIOM_DATA.forEach(it => { if (fq === 'all' || it.freq === fq) all.push({ t: 'idiom', n: attemptsOf(idAns, idiomKey(it)) }); });
      shuffle(all);
      all.sort((x, y) => x.n - y.n);
      picked = all.slice(0, Math.min(mixCount, all.length)).map(x => x.t);
    } else {
      picked = kinds.slice(0, Math.min(mixCount, kinds.length));
    }
    const nPv = picked.filter(k => k === 'pv').length;
    const nIdiom = picked.length - nPv;
    const mixFq = idiomFreqOf('mix-quiz-freq');
    const pvQs = nPv ? (kind === 'kimon' ? buildKimonQuiz(0, nPv, mixFq, 'all')
      : kind === 'mix' ? buildMixedQuiz(0, nPv, mixFq, 'all')
      : buildQuiz(0, nPv, kind === 'weak', kind === 'review', kind === 'unlearned', mixFq)) : [];
    const idiomQs = nIdiom ? (kind === 'kimon' ? buildIdiomKimonQuiz(nIdiom, 'all', mixFq)
      : kind === 'mix' ? buildIdiomMixedQuiz(nIdiom, 'all', mixFq)
      : buildIdiomQuiz(nIdiom, 'all', kind || null, mixFq)) : [];
    const plan = shuffle([
      ...pvQs.map(q => ({ type: 'pv', q })),
      ...idiomQs.map(q => ({ type: 'idiom', q })),
    ]);
    if (kind === 'unlearned') {
      // 回数順：句動詞・熟語をまとめて、解答回数の少ない順に並べる（同じ回数の中はシャッフル順のまま）
      const pvAns = loadJSON(LS_ANSWERED, {}), idAns = loadJSON(LS_IDIOM_ANSWERED, {});
      const att = s => s.type === 'pv' ? attemptsOf(pvAns, wordKey(s.q.word)) : attemptsOf(idAns, idiomKey(s.q.item));
      plan.sort((x, y) => att(x) - att(y));
    }
    if (!plan.length) { toast(kind ? '該当する語がありませんでした' : '出題できる語がありませんでした'); return; }
    mixState = { plan, idx: 0, correct: 0, results: [], sessionId: Date.now(), cur: null };
    document.getElementById('quiz-setup').hidden = true;
    runMixStep();
  }

  function runMixStep() {
    const step = mixState.plan[mixState.idx];
    const total = mixState.plan.length;
    document.getElementById('quiz-done').hidden = true;
      document.getElementById('idiom-quiz-done').hidden = true;
    const pct = (100 * mixState.idx / total) + '%';
    if (step.type === 'pv') {
      const pvMode = mixDir === 'random' ? (Math.random() < 0.5 ? 'reverse' : 'normal') : mixDir;
      quizState = { questions: [step.q], idx: 0, correctCount: 0, results: [], mode: pvMode, sessionId: mixState.sessionId };
      mixState.cur = quizState;
      document.getElementById('idiom-quiz-play').hidden = true;
      document.getElementById('quiz-play').hidden = false;
      showQuestion();
      document.getElementById('q-idx').textContent = mixState.idx + 1;
      document.getElementById('q-total').textContent = total;
      document.getElementById('progress-fill').style.width = pct;
    } else {
      const idiomDir = mixDir === 'random' ? (Math.random() < 0.5 ? 'reverse' : 'normal') : mixDir;
      if (idiomDir === 'normal') {
        const jq = makeIdiomJaEnQuestion(step.q.item);
        if (jq) step.q = jq;
      }
      idiomQuizState = { questions: [step.q], idx: 0, correctCount: 0, mode: 'choice', sessionId: mixState.sessionId };
      mixState.cur = idiomQuizState;
      document.getElementById('quiz-play').hidden = true;
      document.getElementById('idiom-quiz-play').hidden = false;
      showIdiomQuestion();
      document.getElementById('idiom-q-idx').textContent = mixState.idx + 1;
      document.getElementById('idiom-q-total').textContent = total;
      document.getElementById('idiom-progress-fill').style.width = pct;
    }
  }

  // 各クイズが「全問終了」に達したときに呼ばれる。ミックス中なら結果を記録して次へ進み、trueを返す
  function mixAdvance(type, state) {
    if (!mixState || mixState.cur !== state) return false;
    const step = mixState.plan[mixState.idx];
    let ok, label;
    if (type === 'pv') {
      const r = state.results[0];
      ok = !!(r && r.ok);
      label = r ? r.verb : step.q.answer;
      mixState.results.push({ type: 'pv', ok, label, word: step.q.word });
    } else {
      ok = !!step.q.correct;
      label = step.q.item.phrase;
      mixState.results.push({ type: 'idiom', ok, label, item: step.q.item });
    }
    if (ok) mixState.correct++;
    mixState.idx++;
    if (mixState.idx >= mixState.plan.length) finishMixQuiz();
    else runMixStep();
    return true;
  }
  window.__mixAdvance = mixAdvance;

  function finishMixQuiz() {
    const ms = mixState;
    mixState = null;
    document.getElementById('quiz-play').hidden = true;
    document.getElementById('idiom-quiz-play').hidden = true;
    document.getElementById('quiz-done').hidden = false;
    document.getElementById('done-score-num').textContent = ms.correct;
    document.getElementById('done-score-total').textContent = ms.results.length;
    const list = document.getElementById('done-list');
    list.innerHTML = '';
    const allItems = ms.results.map(r => r.type === 'pv'
      ? { verb: r.label, ok: r.ok, word: r.word }
      : idiomDetailItem(r.item, r.ok));
    ms.results.forEach((r, ri) => {
      const div = document.createElement('div');
      div.className = 'word-item done-item' + (r.ok ? ' ok' : ' ng');
      div.innerHTML = `<div class="wi-head"><span class="wi-verb">${escHtml(r.label)}</span><span class="r-mark">${r.ok ? '○' : '×'}</span></div>`;
      div.addEventListener('click', () => openDetailModal(allItems, ri));
      list.appendChild(div);
    });
    renderDictProgress();
    updateStreakPill();
    refreshIdiomQuickActions();
    refreshMixQuickActions();
    refreshMixQuickActions();
  }
  document.getElementById('mix-start-weak').addEventListener('click', () => startMixQuiz('weak'));
  document.getElementById('mix-start-review').addEventListener('click', () => startMixQuiz('review'));
  document.getElementById('mix-start-unlearned').addEventListener('click', () => startMixQuiz('unlearned'));
  document.getElementById('mix-start-kimon').addEventListener('click', () => startMixQuiz('kimon'));
  document.getElementById('mix-start-mix').addEventListener('click', () => startMixQuiz('mix'));

  document.getElementById('idiom-restart-btn').addEventListener('click', () => {
    document.getElementById('idiom-quiz-done').hidden = true;
    if (window.openStudyTop) window.openStudyTop();
  });
})();

// ===================== 音読（シャドーイング） =====================
(function () {
  const DIALOGUES = (typeof DIALOGUE_DATA !== 'undefined') ? DIALOGUE_DATA : {};

  // ---------- 発音チェック（音声認識） ----------
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  function normalizeForCompare(s) {
    return s.toLowerCase().replace(/[.,!?;:"']/g, '').trim().split(/\s+/).filter(Boolean);
  }
  let currentRec = null;
  function checkPronunciation(targetText, idx, onDone, timeoutMs) {
    const resultEl = document.getElementById('shadow-mic-result-' + idx);
    if (!SpeechRec) {
      toast('この端末は発音チェックに対応していません（Android/PCのChromeなどをお試しください）');
      if (onDone) onDone();
      return;
    }
    if (currentRec) { try { currentRec.abort(); } catch (e) { /* 無視 */ } currentRec = null; }
    const rec = new SpeechRec();
    currentRec = rec;
    rec.lang = 'en-US';
    rec.maxAlternatives = 1;
    resultEl.hidden = false;
    resultEl.className = 'shadow-mic-result listening';
    resultEl.innerHTML = icon('mic', 'ic-sm') + ' 聞き取り中…話してください';
    let done = false;
    let ended = false;
    let pendingStatus = null;
    const revealLine = () => {
      const span = document.querySelector(`#shadow-dialogue-lines .shadow-line[data-idx="${idx}"] .shadow-en-hidden`);
      if (span) span.outerHTML = escHtml(span.dataset.en);
    };
    // マイクが完全に解放されたことをonendで確認してからonDoneを呼ぶ（解放前に次のセッションを
    // 開始してしまうと、認識精度が徐々に落ちていく原因になるため）
    const callOnDone = (status) => { revealLine(); if (onDone) onDone(status); };
    const finish = (status) => {
      if (done) return;
      done = true;
      clearTimeout(safetyTimer);
      rec.onresult = null;
      rec.onerror = null;
      if (currentRec === rec) currentRec = null;
      if (ended) {
        callOnDone(status);
      } else {
        pendingStatus = status;
        // onendが発火しない端末向けの保険（マイク解放を待ちすぎて固まらないように）
        setTimeout(() => { if (pendingStatus !== null) { const s = pendingStatus; pendingStatus = null; callOnDone(s); } }, 1500);
      }
    };
    rec.onend = () => {
      ended = true;
      if (pendingStatus !== null) { const s = pendingStatus; pendingStatus = null; callOnDone(s); }
      else if (!done) { finish('error'); } // onresult/onerrorが呼ばれずonendだけ来た保険
    };
    const safetyTimer = setTimeout(() => {
      if (done) return;
      try { rec.abort(); } catch (e) { /* 無視 */ }
      resultEl.className = 'shadow-mic-result ng';
      resultEl.textContent = '聞き取りがタイムアウトしました。もう一度お試しください。';
      finish('timeout');
    }, timeoutMs || 8000);
    rec.onresult = (ev) => {
      if (done) return;
      const heard = ev.results[0][0].transcript;
      const targetWords = normalizeForCompare(targetText);
      const heardWords = new Set(normalizeForCompare(heard));
      const matched = targetWords.filter(w => heardWords.has(w));
      const score = targetWords.length ? Math.round((matched.length / targetWords.length) * 100) : 0;
      const ok = score >= 70;
      resultEl.className = 'shadow-mic-result ' + (ok ? 'ok' : 'ng');
      resultEl.innerHTML = `聞き取り結果: 「${escHtml(heard)}」 ｜ 一致度 ${score}%`;
      finish('ok');
    };
    rec.onerror = (ev) => {
      if (done) return;
      resultEl.className = 'shadow-mic-result ng';
      let status = 'error';
      if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
        resultEl.textContent = 'マイクの使用が許可されていません。設定を確認してください。';
        status = 'blocked';
      } else if (ev.error === 'no-speech') {
        resultEl.textContent = '声が聞き取れませんでした。もう一度お試しください。';
      } else {
        resultEl.textContent = '認識に失敗しました（' + ev.error + '）。もう一度お試しください。';
      }
      finish(status);
    };
    try { rec.start(); } catch (e) { toast('音声認識を開始できませんでした'); finish('blocked'); }
  }
  let shadowContent = localStorage.getItem('pv_shadow_content') || 'pv';
  let shadowPoolCache = [];
  let shadowIdx = 0;

  function shadowEntries(content) {
    if (content === 'idiom') {
      return IDIOM_DATA.map(it => ({ key: idiomKey(it), markKey: idiomKey(it), markKind: 'idiom', title: it.phrase, meaning: it.meaning, tag: it.categoryLabel }));
    }
    return PV_DATA.map(w => ({ key: wordKey(w), markKey: w.verb, markKind: 'pv', title: w.verb, meaning: w.meaning, tag: 'Stage ' + w.stage }));
  }
  function isShadowMarked(e) {
    if (e.markKind === 'idiom') return loadJSON('pv_idiom_marked', []).includes(e.markKey);
    return loadMarked().has(e.markKey);
  }
  function toggleShadowMarked(e) {
    if (e.markKind === 'idiom') {
      const arr = loadJSON('pv_idiom_marked', []);
      const set = new Set(arr);
      if (set.has(e.markKey)) set.delete(e.markKey); else set.add(e.markKey);
      saveJSON('pv_idiom_marked', [...set]);
      return set.has(e.markKey);
    }
    return toggleMarked(e.markKey);
  }

  function refreshShadowContentUI() {
    const sw = document.getElementById('shadow-content-switch');
    const labels = document.querySelectorAll('#shadow-content-toggle-wrap .content-toggle-label');
    const showIdiom = shadowContent === 'idiom';
    sw.classList.toggle('on', showIdiom);
    sw.setAttribute('aria-checked', showIdiom ? 'true' : 'false');
    labels.forEach(l => l.classList.toggle('active', (l.dataset.content === 'idiom') === showIdiom));
  }
  function setShadowContent(content) {
    shadowContent = content;
    localStorage.setItem('pv_shadow_content', content);
    refreshShadowContentUI();
    renderShadowList();
  }
  document.getElementById('shadow-content-switch').addEventListener('click', () => {
    setShadowContent(shadowContent === 'idiom' ? 'pv' : 'idiom');
  });
  document.querySelectorAll('#shadow-content-toggle-wrap .content-toggle-label').forEach(l => {
    l.addEventListener('click', () => setShadowContent(l.dataset.content));
  });
  refreshShadowContentUI();

  window.renderShadowList = function renderShadowList() {
    const q = document.getElementById('shadow-search').value.trim().toLowerCase();
    let entries = shadowEntries(shadowContent);
    if (q) entries = entries.filter(e => e.title.toLowerCase().includes(q) || (e.meaning || '').includes(q));
    shadowPoolCache = entries;
    const wrap = document.getElementById('shadow-list');
    wrap.innerHTML = entries.map((e, i) => {
      const has = !!DIALOGUES[e.key];
      const marked = isShadowMarked(e);
      return `
      <div class="word-item" data-idx="${i}">
        <div class="wi-head">
          <span class="wi-verb">${escHtml(e.title)}</span>
          <div class="wi-right">
            <button class="wi-mark${marked ? ' on' : ''}" type="button" aria-label="マーク">${icon('star')}</button>
            <span class="wi-stage">${has ? icon('chat','ic-sm') + ' 会話あり' : '準備中'}</span>
          </div>
        </div>
        <div class="wi-meaning">${escHtml(e.meaning)}</div>
      </div>`;
    }).join('') || '<div class="empty-note">該当する語が見つかりませんでした。</div>';
    wrap.querySelectorAll('.wi-mark').forEach((btn, i) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const nowOn = toggleShadowMarked(entries[i]);
        btn.innerHTML = icon('star');
        btn.classList.toggle('on', nowOn);
      });
    });
    wrap.querySelectorAll('.word-item').forEach(div => {
      div.addEventListener('click', () => openShadowDetail(parseInt(div.dataset.idx, 10)));
    });
  };
  document.getElementById('shadow-search').addEventListener('input', renderShadowList);

  function openShadowDetail(idx) {
    shadowIdx = idx;
    cancelShadowSequence();
    document.getElementById('shadow-list-view').hidden = true;
    document.getElementById('shadow-detail-view').hidden = false;
    renderShadowDetail();
  }
  function renderShadowDetail() {
    const e = shadowPoolCache[shadowIdx];
    if (!e) return;
    document.getElementById('shadow-detail-title').textContent = e.title;
    document.getElementById('shadow-detail-meaning').textContent = e.meaning;
    const markBtn = document.getElementById('shadow-detail-mark-btn');
    const marked = isShadowMarked(e);
    markBtn.innerHTML = icon('star');
    markBtn.classList.toggle('on', marked);
    const dlg = DIALOGUES[e.key];
    const linesEl = document.getElementById('shadow-dialogue-lines');
    if (!dlg || !dlg.lines || !dlg.lines.length) {
      linesEl.innerHTML = '<div class="empty-note">この語の会話文はまだ準備中です。</div>';
    } else {
      const hideEn = document.getElementById('shadow-hide-en-toggle').checked;
      linesEl.innerHTML = dlg.lines.map((line, i) => `
        <div class="shadow-line spk-${escAttr(line.spk)}" data-idx="${i}">
          <div class="shadow-spk">${escHtml(line.spk)}</div>
          <div class="shadow-text">
            <div class="shadow-en">${hideEn
              ? `<span class="shadow-en-hidden" data-en="${escAttr(line.en)}"></span>`
              : escHtml(line.en)}
            </div>
            <div class="shadow-ja">${escHtml(line.ja)}</div>
            <div class="shadow-mic-result" id="shadow-mic-result-${i}" hidden></div>
          </div>
        </div>`).join('');
    }
    document.getElementById('shadow-prev-btn').disabled = shadowIdx <= 0;
    document.getElementById('shadow-next-btn').disabled = shadowIdx >= shadowPoolCache.length - 1;
  }
  let shadowSeqToken = 0;
  function clearShadowHighlights() {
    document.querySelectorAll('#shadow-dialogue-lines .shadow-line.playing').forEach(el => el.classList.remove('playing'));
  }
  function setShadowSeqButtonsDisabled(disabled) {
    document.getElementById('shadow-play-all-btn').disabled = disabled;
    document.getElementById('shadow-practice-btn').disabled = disabled;
    document.getElementById('shadow-prev-btn').disabled = disabled || shadowIdx <= 0;
    document.getElementById('shadow-next-btn').disabled = disabled || shadowIdx >= shadowPoolCache.length - 1;
  }
  function cancelShadowSequence() {
    shadowSeqToken++;
    clearShadowHighlights();
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    if (currentRec) { try { currentRec.abort(); } catch (e) { /* 無視 */ } currentRec = null; }
  }
  function currentShadowDialogue() {
    const e = shadowPoolCache[shadowIdx];
    return e ? DIALOGUES[e.key] : null;
  }
  function playAllSequence() {
    const dlg = currentShadowDialogue();
    if (!dlg || !dlg.lines || !dlg.lines.length) { toast('この語の会話文はまだ準備中です'); return; }
    const token = ++shadowSeqToken;
    setShadowSeqButtonsDisabled(true);
    let idx = 0;
    function step() {
      if (token !== shadowSeqToken) return;
      if (idx >= dlg.lines.length) { clearShadowHighlights(); setShadowSeqButtonsDisabled(false); return; }
      clearShadowHighlights();
      const lineEl = document.querySelector(`#shadow-dialogue-lines .shadow-line[data-idx="${idx}"]`);
      if (lineEl) lineEl.classList.add('playing');
      speak(dlg.lines[idx].en, () => {
        if (token !== shadowSeqToken) return;
        setTimeout(() => { idx++; step(); }, 700);
      });
    }
    step();
  }
  function startPracticeSequence() {
    const dlg = currentShadowDialogue();
    if (!dlg || !dlg.lines || !dlg.lines.length) { toast('この語の会話文はまだ準備中です'); return; }
    if (!SpeechRec) { toast('この端末は発音チェックに対応していません（Android/PCのChromeなどをお試しください）'); return; }
    const token = ++shadowSeqToken;
    setShadowSeqButtonsDisabled(true);
    let idx = 0;
    function step() {
      if (token !== shadowSeqToken) return;
      if (idx >= dlg.lines.length) { clearShadowHighlights(); setShadowSeqButtonsDisabled(false); return; }
      clearShadowHighlights();
      const lineEl = document.querySelector(`#shadow-dialogue-lines .shadow-line[data-idx="${idx}"]`);
      if (lineEl) lineEl.classList.add('playing');
      speak(dlg.lines[idx].en, () => {
        if (token !== shadowSeqToken) return;
        const hideEn = document.getElementById('shadow-hide-en-toggle').checked;
        // 隠している時は自分で文を考える時間が要るため、聞き取り開始までの間隔と
        // タイムアウトまでの時間を長めに取る
        const preDelay = hideEn ? 1000 : 400;
        const recTimeout = 8000;
        setTimeout(() => {
          if (token !== shadowSeqToken) return;
          checkPronunciation(dlg.lines[idx].en, idx, (status) => {
            if (token !== shadowSeqToken) return;
            if (status === 'timeout' || status === 'blocked') {
              // マイクが根本的に反応していないと判断し、無駄に全行タイムアウトさせず練習を中断する
              clearShadowHighlights();
              setShadowSeqButtonsDisabled(false);
              toast('音声認識が反応しないため、発音練習を中断しました');
              return;
            }
            setTimeout(() => { idx++; step(); }, 900);
          }, recTimeout);
        }, preDelay);
      });
    }
    step();
  }
  document.getElementById('shadow-detail-mark-btn').addEventListener('click', () => {
    const e = shadowPoolCache[shadowIdx];
    if (!e) return;
    const nowOn = toggleShadowMarked(e);
    const btn = document.getElementById('shadow-detail-mark-btn');
    btn.innerHTML = icon('star');
    btn.classList.toggle('on', nowOn);
  });
  document.getElementById('shadow-play-all-btn').addEventListener('click', playAllSequence);
  document.getElementById('shadow-practice-btn').addEventListener('click', startPracticeSequence);
  document.getElementById('shadow-hide-en-toggle').addEventListener('change', renderShadowDetail);
  document.getElementById('shadow-dialogue-lines').addEventListener('click', (e) => {
    const span = e.target.closest('.shadow-en-hidden');
    if (!span) return;
    span.outerHTML = escHtml(span.dataset.en);
  });
  document.getElementById('shadow-back-btn').addEventListener('click', () => {
    cancelShadowSequence();
    document.getElementById('shadow-detail-view').hidden = true;
    document.getElementById('shadow-list-view').hidden = false;
  });
  document.getElementById('shadow-prev-btn').addEventListener('click', () => {
    cancelShadowSequence();
    if (shadowIdx > 0) { shadowIdx--; renderShadowDetail(); }
  });
  document.getElementById('shadow-next-btn').addEventListener('click', () => {
    cancelShadowSequence();
    if (shadowIdx < shadowPoolCache.length - 1) { shadowIdx++; renderShadowDetail(); }
  });
})();

// ===================== ディープリンク（誤答分析スペースからの導線） =====================
// ?start=weak|kimon|mix … 辞書タブのクイック開始ボタンと同じ開始をする
// ?start=drill&particle=off … そのパーティクルだけのドリルを開始する
// ?word=pull%20off … その語（同じ表記の全語義）＋同じ頭動詞の語で集中セッションを開始する
function startWordFocusQuiz(wordText) {
  const target = String(wordText || '').trim().toLowerCase();
  if (!target) return;
  const words = allWords();
  const targets = words.filter(w => baseForm(w.verb).toLowerCase() === target);
  if (!targets.length) { toast('「' + wordText + '」が見つかりませんでした'); return; }
  const head = target.split(' ')[0];
  const neighbors = words.filter(w => !targets.includes(w) && baseForm(w.verb).toLowerCase().split(' ')[0] === head);
  shuffle(neighbors);
  const picks = targets.concat(neighbors.slice(0, Math.max(0, 10 - targets.length)));
  const qs = makeQuestions(picks, words);
  if (!qs.length) { toast('出題できる語がありませんでした'); return; }
  toast('「' + baseForm(targets[0].verb) + '」の集中クイズを開始します');
  launchPvQuiz(qs);
}
(function handleDeepLink() {
  let params;
  try { params = new URLSearchParams(location.search); } catch (e) { return; }
  const start = params.get('start');
  const wordParam = params.get('word');
  if (!start && !wordParam) return;
  // リロードで再発火しないよう、URLからパラメータを取り除く
  try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) {}
  if (wordParam) { startWordFocusQuiz(wordParam); return; }
  if (start === 'weak' || start === 'kimon' || start === 'mix') { quickStartQuiz(start); return; }
  if (start === 'drill') {
    const p = (params.get('particle') || '').toLowerCase();
    const sel = document.getElementById('quiz-particle');
    const valid = sel && [...sel.options].some(o => o.value === p);
    if (!valid) { toast('パーティクル「' + p + '」が見つかりませんでした'); return; }
    sel.value = p;
    localStorage.setItem('pv_quiz_particle', p);
    if (typeof renderDictProgress === 'function') renderDictProgress();
    const stage = parseInt(document.getElementById('quiz-stage').value, 10) || 0;
    const freq = document.getElementById('quiz-freq').value;
    const qs = buildQuiz(stage, quizCount, false, false, false, freq, p);
    if (!qs.length) { toast('該当する語がありませんでした'); return; }
    toast('「' + p + '」のドリルを開始します');
    launchPvQuiz(qs);
  }
})();

// ===================== Abceed MY単語 =====================
// AbceedのMY単語帳から取り込んだ単語（abceed-words.js: ABCEED_WORDS）。
// 既存の句動詞/イディオム/MY辞書とは独立したタブで、進捗も別キーに保存する。
// クイズはAbceedアプリ風の「わかる／わからない」2択で、全画面表示。
// 4回連続で「わかる」した単語には作文ボタンが出て、既存の自分の例文
// （ownSentences、キー "abceed:<単語小文字>"）と同じ仕組みで自動判定の対象になる。
(function initAbceed() {
  const DATA = (typeof ABCEED_WORDS !== 'undefined' && Array.isArray(ABCEED_WORDS)) ? ABCEED_WORDS : [];
  if (!DATA.length) return;
  const $ = id => document.getElementById(id);


  const LS_KEY = 'abceed_progress'; // { wordLower: {ok:N, ng:N, streak:N} }
  let label = 'all', count = 20, mode = 'ex';
  let quiz = null; // {items:[w], idx, score, results:[{w,ok}]}
  let lastResults = []; // 直近の学習結果（もう一度／確認テスト用）
  let listShown = 100;

  function progress() { return loadJSON(LS_KEY, {}); }
  function pool() {
    syncMistakeWordsToAbceed();
    const pvIdiomKeys = pvIdiomWordKeys(), seen = new Set();
    return DATA.filter(w => (label === 'all' || w.labels.includes(label)) &&
      !pvIdiomKeys.has(dupWordKey(w.word)) &&
      !seen.has(dupWordKey(w.word)) && seen.add(dupWordKey(w.word)));
  }
  function statusOf(w, prog) {
    const p = prog[w.word.toLowerCase()];
    if (!p || (!p.ok && !p.ng)) return '';
    return p.ok > p.ng && !srsDuePassed(p.dueDate) ? 'status-ok' : 'status-ng';
  }
  function streakOf(w, prog) {
    const p = (prog || progress())[w.word.toLowerCase()];
    return (p && p.streak) || 0;
  }
  function ownKey(w) { return 'abceed:' + w.word.toLowerCase(); }

  function renderStats() {
    const prog = progress();
    let learned = 0, weak = 0;
    DATA.forEach(w => {
      const s = statusOf(w, prog);
      if (s === 'status-ok') learned++;
      else if (s === 'status-ng') weak++;
    });
    $('abceed-stats').textContent =
      `収録 ${DATA.length}語（abceed登録1,885件・重複統合）／ 習得 ${learned} ／ 苦手 ${weak} ／ 未学習 ${DATA.length - learned - weak}`;
  }

  function renderList() {
    const q = ($('abceed-search').value || '').trim().toLowerCase();
    const prog = progress();
    let items = pool();
    if (q) items = items.filter(w =>
      w.word.toLowerCase().includes(q) || w.meaning.includes(q) || w.ex.toLowerCase().includes(q));
    $('abceed-list-count').textContent = `${items.length}語` + (label !== 'all' ? `（${label}）` : '');
    const shown = items.slice(0, listShown);
    $('abceed-word-list').innerHTML = shown.map(w => {
      const badges = w.labels.map(l => `<span class="abceed-label-badge">${escHtml(l)}</span>`).join('');
      const dup = w.count > 1 ? `<span class="abceed-label-badge">×${w.count}登録</span>` : '';
      const st = streakOf(w, prog);
      const streakBadge = st >= 2 ? `<span class="abceed-label-badge">${st}連続</span>` : '';
      return `<div class="word-item ${statusOf(w, prog)}">
        <div class="wi-head"><span class="wi-verb">${escHtml(w.word)}${badges}${dup}${streakBadge}</span>
        <button class="speak-btn" type="button" data-text="${escHtml(w.word).replace(/"/g, '&quot;')}" aria-label="読み上げ">${icon('speaker')}</button></div>
        <div class="wi-meaning">${escHtml(w.meaning)}</div>
        <div class="wi-detail">
          <div class="ex">${escHtml(w.ex)} <button class="speak-btn" type="button" data-text="${escHtml(w.ex).replace(/"/g, '&quot;')}" aria-label="読み上げ">${icon('speaker')}</button></div>
          <div class="ja">${escHtml(w.ja)}</div>
          ${ownSentViewHtml(ownKey(w))}
        </div>
      </div>`;
    }).join('') || '<div class="card"><div class="empty-note">該当する単語がありません</div></div>';
    $('abceed-more-btn').hidden = items.length <= listShown;
    $('abceed-word-list').querySelectorAll('.word-item').forEach(el => {
      el.addEventListener('click', e => {
        if (e.target.closest('.speak-btn') || e.target.closest('[data-own-judge-key]')) return;
        el.classList.toggle('open');
      });
    });
  }

  function pickQuestions() {
    const prog = progress();
    return pool().map(w => {
      const s = statusOf(w, prog);
      const weight = s === 'status-ng' ? 3 : (s === '' ? 2 : 1);
      return { w, key: Math.random() ** (1 / weight) };
    }).sort((a, b) => b.key - a.key).slice(0, Math.min(count, pool().length)).map(x => x.w);
  }

  // 例文中の対象単語（活用形含む）をオレンジで強調する
  function highlightEx(w) { return highlightExampleHtml(w.word, w.ex); }

  function current() { return quiz && quiz.items[quiz.idx]; }

  function renderQuestion() {
    const w = current();
    if (!w) return;
    $('abceed-q-idx').textContent = quiz.idx + 1;
    $('abceed-q-total').textContent = quiz.items.length;
    const q = $('abceed-question');
    q.className = 'abq-main' + (mode === 'word' ? ' abq-main-word' : '');
    if (mode === 'ex') q.innerHTML = highlightEx(w);
    else if (mode === 'word') q.textContent = w.word;
    else if (mode === 'ja') q.textContent = w.ja;
    else q.textContent = w.meaning;
    { const n = streakOf(w);
      $('abceed-q-streak').textContent = `連続正解 ${n}回` +
        (n >= OWN_SENT_MIN_REPS ? '・作文解放済み' : `・あと${OWN_SENT_MIN_REPS - n}回で作文解放`); }
    $('abceed-play-btn').dataset.text = mode === 'ja' || mode === 'meaning' ? w.word : (mode === 'word' ? w.word : w.ex);
    // 解説の中身（開くまでは隠す）
    $('abceed-reveal-word').textContent = w.word;
    { const c = classifyWordClass(w.word) === 'fixed' ? null : cefrOf(w.word); setExplainCefr($('abceed-reveal-cefr'), c && c.lv, c && c.est); }
    $('abceed-reveal-speak').dataset.text = w.word;
    $('abceed-reveal-meaning').innerHTML = meaningWithPosHtml(w.word, w.meaning, '');
    $('abceed-reveal-similar').innerHTML = similarHtml(w.word);
    $('abceed-reveal-ex').innerHTML = highlightEx(w);
    $('abceed-reveal-ex-speak').dataset.text = w.ex;
    $('abceed-reveal-ja').textContent = w.ja;
    $('abceed-own-view').innerHTML = ownSentViewHtml(ownKey(w));
    $('abceed-explain').hidden = true;
    $('abceed-explain-btn').classList.remove('active');
    $('abceed-own').hidden = true;
    $('abceed-own-btn').classList.remove('active');
    // 4回連続正解（わかる）した単語、または作文済みの単語に作文ボタンを出す
    $('abceed-own-btn').hidden = !(streakOf(w) >= OWN_SENT_MIN_REPS || ownSentFor(ownKey(w)));
    // 出題したら自動で音声を流す（前みたいに）。形態に合わせて
    // 例文→例文、単語→単語、例文訳/単語訳→英語の単語を読む（再生ボタンと同じ内容）
    speak($('abceed-play-btn').dataset.text);
  }

  function recordAnswer(w, ok, sessionId) {
    const prog = progress();
    const k = w.word.toLowerCase();
    prog[k] = prog[k] || { ok: 0, ng: 0, streak: 0 };
    if (ok) { prog[k].ok++; prog[k].streak = (prog[k].streak || 0) + 1; }
    else { prog[k].ng++; prog[k].streak = 0; }
    updateProgressSrs(prog[k], ok);
    saveJSON(LS_KEY, prog);
    pushProgressToCloud('abceed_progress', k);
    logToday(ok);
    recordGenericAnswerLog('abceed', w.word, 'abceed:' + k, ok, 'abceed-' + (sessionId || ''));
  }
  function answer(ok) {
    const w = current();
    if (!w) return;
    if (ok) quiz.score++;
    quiz.results.push({ w, ok });
    recordAnswer(w, ok, quiz.sessionId);
    quiz.idx++;
    if (quiz.idx >= quiz.items.length) finishQuiz();
    else renderQuestion();
  }

  function finishQuiz() {
    $('abceed-quiz').hidden = true;
    // 結果画面も全画面のまま（上のタブは消えたまま、×で戻る）
    document.body.classList.add('abq-open');
    // まずスコア画面（ドーナツ）→「次へ」で学習結果（問題一覧）
    $('abceed-done').hidden = true;
    $('abceed-score-donut').innerHTML = scoreDonutHtml(quiz.score, quiz.items.length);
    animateScoreDonut($('abceed-score-donut'));
    $('abceed-score').hidden = false;
    $('abceed-done-score').textContent = quiz.score;
    $('abceed-done-total').textContent = quiz.items.length;
    lastResults = quiz.results.slice();
    const prog = progress();
    $('abceed-done-list').innerHTML = lastResults.map((r, i) => {
      const canOwn = streakOf(r.w, prog) >= OWN_SENT_MIN_REPS || ownSentFor(ownKey(r.w));
      return `<div class="abr-row" data-i="${i}">
        <div class="abr-row-main">
          <div class="abr-word">${escHtml(r.w.word)}</div>
          <div class="abr-meaning">${escHtml(r.w.meaning)}</div>
        </div>
        <div class="abr-mark ${r.ok ? 'abr-mark-ok' : 'abr-mark-ng'}">${r.ok ? '○' : '×'}</div>
        <button type="button" class="abr-help" data-help="${i}" aria-label="解説">${icon('help')}</button>
        <div class="abr-detail" hidden>
          ${wordDetailHtml({ word: r.w.word, meaning: r.w.meaning, ex: r.w.ex, ja: r.w.ja,
            count: r.w.count, src: 'abceed単語・' + r.w.labels.join(' / '), ownKey: ownKey(r.w),
            ownId: canOwn ? 'abceed-done-own-' + i : '' })}
        </div>
      </div>`;
    }).join('');
    $('abceed-done-list').querySelectorAll('.abr-row').forEach(el => {
      const i = parseInt(el.dataset.i, 10);
      const r = lastResults[i];
      const toggle = () => {
        const detail = el.querySelector('.abr-detail');
        detail.hidden = !detail.hidden;
        el.classList.toggle('open', !detail.hidden);
        if (!detail.hidden) {
          renderDetailOwn(detail, { word: r.w.word, meaning: r.w.meaning, ownKey: ownKey(r.w) });
          detail.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      };
      el.addEventListener('click', e => {
        if (e.target.closest('.speak-btn') || e.target.closest('[data-own-judge-key]') ||
            e.target.closest('.abr-own')) return;
        toggle();
      });
    });
    $('abceed-done-list').scrollTop = 0;
    quiz = null;
    $('abceed-next-btn').textContent = remainingWords().length ? '次へ' : 'やめる';
    renderStats();
    renderList();
  }
  function remainingWords() {
    const doneSet = new Set(lastResults.map(r => r.w));
    return pool().filter(w => !doneSet.has(w));
  }
  // ---- 確認テスト（同じ問題セット全問を4択: 英単語→意味） ----
  let checkQuiz = null, checkTimer = null;
  function stopCheckTimer() { if (checkTimer) { clearInterval(checkTimer); checkTimer = null; } }
  function startCheck() {
    if (!lastResults.length) return;
    checkQuiz = { items: shuffled(lastResults.map(r => r.w)), idx: 0, score: 0, results: [],
      sessionId: Date.now(), startTs: Date.now() };
    $('abceed-done').hidden = true;
    $('abceed-score').hidden = true;
    $('abceed-check').hidden = false;
    document.body.classList.add('abq-open');
    stopCheckTimer();
    const tick = () => {
      const sec = Math.floor((Date.now() - checkQuiz.startTs) / 1000);
      $('abceed-check-timer').textContent = Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
    };
    tick(); checkTimer = setInterval(tick, 500);
    renderCheck();
  }
  function renderCheck() {
    const w = checkQuiz.items[checkQuiz.idx];
    $('abceed-check-progress').textContent = (checkQuiz.idx + 1) + ' / ' + checkQuiz.items.length;
    $('abceed-check-word').textContent = w.word;
    const others = shuffled(DATA.filter(x => x.meaning && x.meaning !== w.meaning));
    const choices = shuffled([w.meaning, ...others.slice(0, 3).map(x => x.meaning)]);
    $('abceed-check-choices').innerHTML = choices.map(m =>
      `<button type="button" class="check-choice" data-meaning="${escHtml(m).replace(/"/g, '&quot;')}">${escHtml(m)}</button>`).join('');
    $('abceed-check-choices').querySelectorAll('.check-choice').forEach(b =>
      b.addEventListener('click', () => answerCheck(b, w)));
  }
  function answerCheck(btn, w) {
    const ok = btn.dataset.meaning === w.meaning;
    if (ok) checkQuiz.score++;
    checkQuiz.results.push({ w, ok });
    recordAnswer(w, ok, checkQuiz.sessionId);
    $('abceed-check-choices').querySelectorAll('.check-choice').forEach(b => {
      b.disabled = true;
      if (b.dataset.meaning === w.meaning) b.classList.add('correct');
      else if (b === btn) b.classList.add('wrong');
    });
    setTimeout(() => {
      checkQuiz.idx++;
      if (checkQuiz.idx >= checkQuiz.items.length) finishCheck();
      else renderCheck();
    }, 700);
  }
  function finishCheck() {
    stopCheckTimer();
    $('abceed-check').hidden = true;
    // 結果一覧・スコアは通常の終了と同じ組み立てを使う
    quiz = { items: checkQuiz.items, score: checkQuiz.score, results: checkQuiz.results };
    checkQuiz = null;
    finishQuiz();
  }

  function startQuiz(items) {
    if (!items.length) { toast('出題できる単語がありません'); return; }
    // デフォルトの出題形態は例文（前回チップで切り替えた形態は引き継がない）
    mode = 'ex';
    $('abceed-mode-group').querySelectorAll('.abq-mode').forEach(x =>
      x.classList.toggle('active', x.dataset.mode === mode));
    quiz = { items, idx: 0, score: 0, results: [], sessionId: Date.now() };
    $('abceed-score').hidden = true;
    $('abceed-check').hidden = true;
    $('abceed-done').hidden = true;
    $('abceed-quiz').hidden = false;
    document.body.classList.add('abq-open');
    renderQuestion();
  }
  function shuffled(items) {
    const a = items.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function chipGroup(id, attr, fn) {
    $(id).querySelectorAll('.chip').forEach(b => b.addEventListener('click', () => {
      $(id).querySelectorAll('.chip').forEach(x => x.classList.remove('active'));
      b.classList.add('active');
      fn(b.dataset[attr]);
    }));
  }
  chipGroup('abceed-label-group', 'label', v => { label = v; listShown = 100; renderList(); });
  chipGroup('abceed-count-group', 'count', v => { count = parseInt(v, 10) || 20; });
  $('abceed-mode-group').querySelectorAll('.abq-mode').forEach(b => b.addEventListener('click', () => {
    $('abceed-mode-group').querySelectorAll('.abq-mode').forEach(x => x.classList.remove('active'));
    b.classList.add('active');
    mode = b.dataset.mode;
    renderQuestion();
  }));

  $('abceed-start-btn').addEventListener('click', () => startQuiz(pickQuestions()));
  $('abceed-ok-btn').addEventListener('click', () => answer(true));
  $('abceed-ng-btn').addEventListener('click', () => answer(false));
  $('abceed-explain-btn').addEventListener('click', () => {
    const el = $('abceed-explain');
    el.hidden = !el.hidden;
    $('abceed-explain-btn').classList.toggle('active', !el.hidden);
    if (!el.hidden) fitExplainWord($('abceed-reveal-word'));
    if (!el.hidden) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });
  $('abceed-own-btn').addEventListener('click', () => {
    const w = current();
    if (!w) return;
    const el = $('abceed-own');
    const opening = el.hidden;
    el.hidden = !opening;
    $('abceed-own-btn').classList.toggle('active', opening);
    if (opening) {
      // 既存の自分の例文カードをそのまま使う（保存・自動判定・🔔振り返り共通）
      renderOwnSentence('abceed-own', ownKey(w), w.word, text => {
        const forms = [w.word.toLowerCase()];
        return forms.some(f => text.toLowerCase().includes(f.split(' ')[0]))
          ? '' : `「${w.word}」を使った文にしてください`;
      }, Math.max(streakOf(w), OWN_SENT_MIN_REPS), w.meaning);
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  });
  $('abceed-score-next-btn').addEventListener('click', () => {
    $('abceed-score').hidden = true;
    $('abceed-done').hidden = false;
    $('abceed-done-list').scrollTop = 0;
  });
  $('abceed-done-close-btn').addEventListener('click', () => {
    $('abceed-done').hidden = true;
    document.body.classList.remove('abq-open');
    renderStats();
    renderList();
  });
  // もう一度: 同じ問題セットを再出題
  $('abceed-again-btn').addEventListener('click', () =>
    startQuiz(shuffled(lastResults.map(r => r.w))));
  // 確認テスト: 同じ問題セット全問を4択クイズで
  $('abceed-check-btn').addEventListener('click', startCheck);
  // 次へ: 残り分で新しいセット（少なければその分だけ）。残りがなければ「やめる」
  $('abceed-next-btn').addEventListener('click', () => {
    const rest = remainingWords();
    if (!rest.length) { $('abceed-done-close-btn').click(); return; }
    const weighted = rest.map(w => {
      const s = statusOf(w, progress());
      const weight = s === 'status-ng' ? 3 : (s === '' ? 2 : 1);
      return { w, key: Math.random() ** (1 / weight) };
    }).sort((a, b) => b.key - a.key).slice(0, Math.min(count, rest.length)).map(x => x.w);
    startQuiz(weighted);
  });
  $('abceed-search').addEventListener('input', () => { listShown = 100; renderList(); });
  $('abceed-more-btn').addEventListener('click', () => { listShown += 200; renderList(); });

  const tabBtn = document.querySelector('.tab[data-tab="abceed"]');
  if (tabBtn) tabBtn.addEventListener('click', () => { renderStats(); renderList(); });
  renderStats();
  renderList();
})();

// ===================== 辞書タブ：全部まとめ =====================
(function initDictAll() {
  const listEl = document.getElementById('dict-all-list');
  if (!listEl) return;
  let shown = 100;
  let statusFilter = null; // 習得状態フィルタ（凡例タップ）: learned/review/new/null=すべて
  function allDictItems() {
    const items = [];
    (typeof PV_DATA !== 'undefined' ? PV_DATA : []).forEach(w => items.push({
      word: baseForm(w.verb), meaning: w.meaning || '', ex: w.ex1 || '', ja: w.ja1 || '',
      ex2: w.ex2 || '', ja2: w.ja2 || '', def: w.def || '', nuance: w.nuance || '', alt: w.alt || '',
      noteRaw: w, etymology: w.etymology || '', illustration: w.illustration,
      freq: w.freq, freqKind: 'pv', freqNo: w.no, cefr: pvCefrOf(w), cls: 'pv', markId: 'pv:' + wordKey(w),
      src: '句動詞', kind: 'pv', ownKey: wordKey(w) }));
    (typeof IDIOM_DATA !== 'undefined' && Array.isArray(IDIOM_DATA) ? IDIOM_DATA : []).forEach(it => items.push({
      word: it.phrase, meaning: it.meaning || '', ex: it.ex || '', ja: it.ja || '',
      nuance: it.nuance || '', etymology: it.etymology || '',
      freq: it.freq, freqKind: 'id', freqNo: it.no, cefr: (idiomCefrOf(it) || {}).lv, cefrEst: !!(idiomCefrOf(it) || {}).est, cls: it.category === 'verb-pattern' ? 'fixed' : 'idiom', markId: 'idiom:' + idiomKey(it),
      src: it.categoryLabel || '熟語', kind: 'idiom', ownKey: idiomKey(it) }));
    (typeof ABCEED_WORDS !== 'undefined' && Array.isArray(ABCEED_WORDS) ? ABCEED_WORDS : [])
      .concat(typeof LR_WORDS !== 'undefined' && Array.isArray(LR_WORDS) ? LR_WORDS : []).forEach(w => items.push({
      word: w.word, meaning: w.meaning, ex: w.ex, ja: w.ja, count: w.count, known: !!w.known,
      cefr: w.fixed ? undefined : (cefrOf(w.word) || {}).lv, cefrEst: !!(cefrOf(w.word) || {}).est, cls: w.fixed ? 'fixed' : classifyWordClass(w.word),
      markId: 'abceed:' + w.word.toLowerCase(),
      src: w.labels.includes('Language Reactor') ? 'Language Reactor' : 'abceed単語・' + w.labels.join(' / '), kind: 'abceed', labels: w.labels, ownKey: 'abceed:' + w.word.toLowerCase() }));
    myDictWords().filter(w => w && w.english).forEach(w => items.push({
      word: w.english, meaning: w.japanese || '', ex: w.example || '', ja: w.exampleJa || '',
      cefr: (cefrOf(w.english) || {}).lv, cefrEst: !!(cefrOf(w.english) || {}).est, cls: classifyWordClass(w.english), markId: 'mydict:' + w.english.trim().toLowerCase(),
      src: 'MY辞書', kind: 'mydict', ownKey: 'mydict:' + w.english.trim().toLowerCase() }));
    // 習得状態（右側アイコン用）: 句動詞/熟語は解答記録、Abceed/MY辞書は進捗から
    const pvAns = loadJSON(LS_ANSWERED, {}), idAns = loadJSON(LS_IDIOM_ANSWERED, {});
    const pvSrs = loadSrs(), idSrs = loadJSON(LS_IDIOM_SRS, {});
    const abProg = loadJSON('abceed_progress', {}), myProg = loadJSON('pv_study_progress', {});
    items.forEach(it => {
      let rec = null, srs = null;
      if (it.ownKey.startsWith('abceed:')) rec = abProg[it.ownKey.slice(7)];
      else if (it.ownKey.startsWith('mydict:')) rec = myProg[it.ownKey.slice(7)];
      else if (it.kind === 'idiom') { rec = idAns[it.ownKey]; srs = idSrs[it.ownKey]; }
      else { rec = pvAns[it.ownKey]; srs = pvSrs[it.ownKey]; }
      // 学習トップのバー/ドーナツと同じ基準:
      // 句動詞/熟語は連続誤答(ng)>0で要復習、Abceed/MY辞書は正解数>誤答数で習得済。
      // どちらも復習期限（間隔反復）が来たら要復習。
      const dueDate = (srs && srs.dueDate) || (rec && rec.dueDate);
      it.dueDate = dueDate;
      if (it.kind === 'pv' || it.kind === 'idiom')
        it.status = !rec && !srs ? 'new' : (rec && rec.ng > 0 ? 'review' : 'learned');
      else
        it.status = !rec || (!rec.ok && !rec.ng) ? (it.known ? 'learned' : 'new') : (rec.ok > rec.ng ? 'learned' : 'review');
      if (it.status === 'learned' && srsDuePassed(dueDate)) it.status = 'review';
    });
    return applyAnswerLogStatus(dedupeItems(items)).sort((x, y) => x.word.toLowerCase().localeCompare(y.word.toLowerCase()));
  }
  const RANGE_LABEL = { all: '全部まとめ', 'fixed-all': '定型表現' };
  const CEFR_BAND_LVS = {};
  [['word', '単語'], ['idiom', '熟語'], ['pv', '句動詞']].forEach(([cls, label]) => {
    RANGE_LABEL[cls + '-all'] = label;
    [['a', 'A1〜A2', ['A1', 'A2']], ['b', 'B1〜B2', ['B1', 'B2']], ['c', 'C1〜C2', ['C1', 'C2']]].forEach(([band, name, lvs]) => {
      RANGE_LABEL[cls + '-' + band] = label + '・' + name;
      CEFR_BAND_LVS[cls + '-' + band] = lvs;
    });
  });
  function inRange(it, rangeId) {
    if (!rangeId || rangeId === 'all') return true;
    const cls = rangeId.split('-')[0];
    if (it.cls !== cls) return false;
    if (CEFR_BAND_LVS[rangeId]) return CEFR_BAND_LVS[rangeId].includes(it.cefr);
    return true;
  }
  function renderProgress(rangeId, rangeItems) {
    // 件数は学習トップと同じ集計（復習ボタンは復習条件の抽出数）に揃える
    const info = window.studyRangeInfo ? window.studyRangeInfo(rangeId) : null;
    const c = info || { learned: 0, review: 0, new: 0, total: rangeItems.length, reviewPool: 0 };
    if (!info) rangeItems.forEach(it => { c[it.status]++; if (it.status === 'review') c.reviewPool++; });
    const pct = n => (c.total ? (n / c.total * 100) : 0) + '%';
    document.getElementById('dict-seg-learned').style.width = pct(c.learned);
    document.getElementById('dict-seg-review').style.width = pct(c.review);
    document.getElementById('dict-seg-new').style.width = pct(c.new);
    const newBtn = document.getElementById('dict-new-btn'), revBtn = document.getElementById('dict-review-btn');
    newBtn.textContent = `未学習 ${c.new}問`; newBtn.disabled = c.new === 0;
    revBtn.textContent = c.reviewLabel || `復習 ${c.reviewPool}問`; revBtn.disabled = c.reviewPool === 0;
    const dueBtn = document.getElementById('dict-due-btn');
    if (dueBtn) {
      const dueN = c.duePool != null ? c.duePool : rangeItems.filter(it => srsDuePassed(it.dueDate)).length;
      dueBtn.textContent = `期限復習 ${dueN}問`; dueBtn.disabled = dueN === 0;
    }
    document.querySelectorAll('#dict-status-filter [data-status-filter]').forEach(b => {
      const on = b.dataset.statusFilter === statusFilter;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    document.getElementById('dict-status-filter').classList.toggle('has-filter', !!statusFilter);
  }
  function render() {
    const q = (document.getElementById('dict-all-search').value || '').trim().toLowerCase();
    const rangeId = document.getElementById('dict-range-select').value;
    const rangeItems = allDictItems().filter(it => inRange(it, rangeId));
    renderProgress(rangeId, rangeItems);
    let items = rangeItems;
    if (statusFilter) items = items.filter(it => it.status === statusFilter);
    if (q) items = items.filter(it =>
      it.word.toLowerCase().includes(q) || it.meaning.includes(q) || it.ex.toLowerCase().includes(q));
    document.getElementById('dict-all-count').textContent = `${RANGE_LABEL[rangeId]}${statusFilter ? '・' + { learned: '習得済', review: '要復習', new: '未学習' }[statusFilter] : ''} ${items.length}語`;
    // 項番は出さず、習得状態を単語左の色ドットで示す（習得済=緑／要復習=赤／未実施=グレー）
    const statusDot = { learned: ['#00bfa6', '習得済'], review: ['#e53935', '要復習'], new: ['#d8d8de', '未実施'] };
    listEl.innerHTML = items.slice(0, shown).map((it, i) => `
      <div class="word-item abr-row dict-row">
        <div class="abr-row-main">
          <div class="abr-word"><span class="st-status-dot" style="background:${statusDot[it.status][0]}" role="img" aria-label="${statusDot[it.status][1]}" title="${statusDot[it.status][1]}"></span>${escHtml(it.word)}</div>
          <div class="abr-meaning">${escHtml(it.meaning)}</div>
          <div class="dict-src">${escHtml(it.src)}</div>
        </div>
        <button class="speak-btn" type="button" data-text="${escHtml(it.word).replace(/"/g, '&quot;')}" aria-label="読み上げ">${icon('speaker')}</button>
        <button type="button" class="st-mark-btn${loadJSON('pv_study_question_marks', {})['all:' + it.markId] ? ' on' : ''}" data-dict-mark="${i}" aria-label="?をつける" aria-pressed="${!!loadJSON('pv_study_question_marks', {})['all:' + it.markId]}">${icon('help')}</button>
        <div class="wi-detail abr-detail" hidden>
          ${wordDetailHtml(Object.assign({}, it, { ownId: 'dict-own-' + i }))}
        </div>
      </div>`).join('') || '<div class="empty-note">該当する単語がありません</div>';
    document.getElementById('dict-all-more-btn').hidden = items.length <= shown;
    listEl.querySelectorAll('.word-item').forEach((el, i) => {
      const it = items[i];
      el.addEventListener('click', e => {
        if (e.target.closest('.speak-btn') || e.target.closest('[data-own-judge-key]') ||
            e.target.closest('.abr-own') || e.target.closest('.wi-freq-tap') ||
            e.target.closest('.note-sense')) return;
        const markBtn = e.target.closest('[data-dict-mark]');
        if (markBtn) {
          // どのステータスでも?を付けられる。復習条件「?をつけた問題」で
          // どの出題範囲からでも抽出できるよう、関係する範囲のキー全部に反映する
          const m = loadJSON('pv_study_question_marks', {}), k = 'all:' + it.markId;
          const keys = [k];
          if (it.cls) {
            keys.push(it.cls + '-all:' + it.markId);
            const band = { A1: 'a', A2: 'a', B1: 'b', B2: 'b', C1: 'c', C2: 'c' }[it.cefr];
            if (band) keys.push(it.cls + '-' + band + ':' + it.markId);
          }
          const on = !m[k];
          keys.forEach(key => { if (on) m[key] = true; else delete m[key]; });
          saveJSON('pv_study_question_marks', m);
          if (window.syncQuestionMarks) window.syncQuestionMarks();
          el.querySelectorAll('[data-dict-mark]').forEach(b => {
            b.classList.toggle('on', on);
            b.setAttribute('aria-pressed', String(on));
          });
          return;
        }
        el.classList.toggle('open');
        const det = el.querySelector('.wi-detail');
        if (det) det.hidden = !el.classList.contains('open');
        if (el.classList.contains('open')) renderDetailOwn(el, it);
      });
    });
  }
  window.renderDictAllList = render;
  document.getElementById('dict-range-select').addEventListener('change', () => { shown = 100; render(); });
  document.getElementById('dict-new-btn').addEventListener('click', () => {
    if (window.startStudyQuizByRange) window.startStudyQuizByRange(document.getElementById('dict-range-select').value, 'new');
  });
  document.getElementById('dict-review-btn').addEventListener('click', () => {
    if (window.startStudyQuizByRange) window.startStudyQuizByRange(document.getElementById('dict-range-select').value, 'review');
  });
  document.getElementById('dict-due-btn').addEventListener('click', () => {
    if (window.startStudyQuizByRange) window.startStudyQuizByRange(document.getElementById('dict-range-select').value, 'due');
  });
  document.querySelectorAll('#dict-status-filter [data-status-filter]').forEach(b => {
    b.addEventListener('click', () => {
      statusFilter = statusFilter === b.dataset.statusFilter ? null : b.dataset.statusFilter;
      shown = 100; render();
    });
  });
  document.getElementById('dict-all-search').addEventListener('input', () => { shown = 100; render(); });
  document.getElementById('dict-all-more-btn').addEventListener('click', () => { shown += 200; render(); });
  render();
})();

// ===================== 辞書タブ：abceed単語 =====================
(function initDictAbceed() {
  const listEl = document.getElementById('dict-abceed-list');
  if (!listEl) return;
  const DATA = (typeof ABCEED_WORDS !== 'undefined' && Array.isArray(ABCEED_WORDS)) ? ABCEED_WORDS : [];
  let label = 'all', shown = 100;
  function render() {
    const q = (document.getElementById('dict-abceed-search').value || '').trim().toLowerCase();
    const prog = loadJSON('abceed_progress', {});
    let items = label === 'all' ? DATA.slice() : DATA.filter(w => w.labels.includes(label));
    if (q) items = items.filter(w =>
      w.word.toLowerCase().includes(q) || w.meaning.includes(q) || w.ex.toLowerCase().includes(q));
    document.getElementById('dict-abceed-count').textContent =
      `abceed単語 ${items.length}語` + (label !== 'all' ? `（${label}）` : '');
    listEl.innerHTML = items.slice(0, shown).map(w => {
      const p = prog[w.word.toLowerCase()];
      const st = !p || (!p.ok && !p.ng) ? '' : (p.ok > p.ng && !srsDuePassed(p.dueDate) ? 'status-ok' : 'status-ng');
      const badges = '<span class="abceed-label-badge">abceed</span>' +
        w.labels.map(l => `<span class="abceed-label-badge">${escHtml(l)}</span>`).join('') +
        (w.count > 1 ? `<span class="abceed-label-badge">×${w.count}登録</span>` : '');
      return `<div class="word-item ${st}">
        <div class="wi-head"><span class="wi-verb">${escHtml(w.word)}${badges}</span>
        <button class="speak-btn" type="button" data-text="${escHtml(w.word).replace(/"/g, '&quot;')}" aria-label="読み上げ">${icon('speaker')}</button></div>
        <div class="wi-meaning">${escHtml(w.meaning)}</div>
        <div class="wi-detail">
          <div class="ex">${escHtml(w.ex)} <button class="speak-btn" type="button" data-text="${escHtml(w.ex).replace(/"/g, '&quot;')}" aria-label="読み上げ">${icon('speaker')}</button></div>
          <div class="ja">${escHtml(w.ja)}</div>
          ${ownSentViewHtml('abceed:' + w.word.toLowerCase())}
        </div>
      </div>`;
    }).join('') || '<div class="card"><div class="empty-note">該当する単語がありません</div></div>';
    document.getElementById('dict-abceed-more-btn').hidden = items.length <= shown;
    listEl.querySelectorAll('.word-item').forEach(el => {
      el.addEventListener('click', e => {
        if (e.target.closest('.speak-btn') || e.target.closest('[data-own-judge-key]')) return;
        el.classList.toggle('open');
      });
    });
  }
  window.renderDictAbceedList = render;
  document.getElementById('dict-abceed-search').addEventListener('input', () => { shown = 100; render(); });
  document.querySelectorAll('#dict-abceed-label-group .chip').forEach(chip =>
    chip.addEventListener('click', () => {
      label = chip.dataset.label; shown = 100;
      document.querySelectorAll('#dict-abceed-label-group .chip')
        .forEach(c => c.classList.toggle('active', c === chip));
      render();
    }));
  document.getElementById('dict-abceed-more-btn').addEventListener('click', () => { shown += 200; render(); });
})();

// ===================== 学習トップ（Abceedアプリ風・全画面） =====================
// 出題範囲を左右スワイプで切り替え、習得済/要復習/未学習のドーナツグラフと
// 「未学習」「復習」ボタン、下部メニュー（クイズ/一覧/使い分け/判定）、右上3点メニューの学習設定を持つ。
// 範囲: 句動詞 / 熟語・イディオム / abceed単語（全部・ラベル別）/ MY辞書。
// 判定基準:
//   未学習 = 解答記録が無い語
//   習得済 = 記録があり、直近が正解側（句動詞/熟語: 連続誤答0、Abceed/MY辞書: 正解数>誤答数）で復習期限前
//   要復習 = 記録はあるが習得済でない語（間隔反復の期限が来た語を含む）
// 進捗は既存ストア（pv_answered/pv_srs、pv_idiom_*、abceed_progress）を流用し、
// MY辞書だけ pv_study_progress に {englishLower:{ok,ng,streak}} で記録する。
// 「?」マークは pv_study_question_marks に {範囲id:項目id: true} で保存する。
(function initStudyTop() {
  const root = document.getElementById('study-top');
  if (!root) return;
  const $ = id => document.getElementById(id);
  const LS_SETTINGS = 'pv_study_settings';
  const LS_MARKS = 'pv_study_question_marks';
  const LS_MYDICT_PROG = 'pv_study_progress';
  const DEFAULT_SETTINGS = {
    review: { learned: false, review: true, question: false, wrong: false },
    count: 10,
  };
  function settings() {
    const s = loadJSON(LS_SETTINGS, {});
    return {
      // 要復習は常時ON。バー/ドーナツの要復習（赤）があるのに
      // 「復習 0問」になる食い違いを防ぐため、保存済み設定でOFFでもONとして扱う。
      // 他の条件（習得済/?付き/間違えた）は要復習への追加条件。
      review: Object.assign({}, DEFAULT_SETTINGS.review, s.review || {}, { review: true }),
      count: Math.min(100, Math.max(1, parseInt(s.count, 10) || DEFAULT_SETTINGS.count)),
    };
  }
  function saveSettings(s) { saveJSON(LS_SETTINGS, s); }
  // ---- 従来クイズの詳細設定（パーティクル/出題モード/問題数）との同期 ----
  // 出題内容は学習トップのスワイプ（出題範囲）で決めるので、設定項目には置かない。
  // 使用頻度の設定は廃止（CEFR帯の範囲で分ける）。保存済みの絞り込みが残らないよう
  // 従来クイズ側の使用頻度セレクトも「すべて」に戻しておく。
  ['quiz-freq', 'idiom-quiz-freq', 'mix-quiz-freq'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = 'all';
  });
  ['pv_quiz_freq', 'pv_idiom_freq', 'pv_mix_freq'].forEach(k => localStorage.setItem(k, 'all'));
  const quizParticleVal = () => localStorage.getItem('pv_quiz_particle') || 'all';
  const quizModeVal = () => { const v = localStorage.getItem('pv_quiz_mode') || 'normal'; return (v === 'matching' || v === 'listening') ? 'normal' : v; };
  function clickChip(sel) { const el = document.querySelector(sel); if (el) el.click(); }
  function setSelect(id, val) {
    const el = document.getElementById(id);
    if (el && [...el.options].some(o => o.value === val)) {
      el.value = val; el.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }
  function applyQuizParticle(v) {
    setSelect('quiz-particle', v);
    localStorage.setItem('pv_quiz_particle', v);
  }
  function applyQuizMode(v) {
    if (['normal', 'reverse'].includes(v))
      clickChip(`#quiz-mode-group .chip[data-mode="${v}"]`);
    if (['normal', 'reverse', 'order'].includes(v))
      clickChip(`#idiom-mode-group .chip[data-mode="${v}"]`);
    if (['normal', 'reverse', 'random'].includes(v))
      clickChip(`#mix-dir-group .chip[data-dir="${v}"]`);
    localStorage.setItem('pv_quiz_mode', v);
  }
  function applyQuizCount(n) {
    if (window.setPvQuizCount) window.setPvQuizCount(n);
    if (window.setIdiomQuizCount) window.setIdiomQuizCount(n);
    if (window.setMixQuizCount) window.setMixQuizCount(n);
    localStorage.setItem('pv_quiz_count', String(n));
    localStorage.setItem('pv_idiom_count', String(n));
    localStorage.setItem('pv_mix_count', String(n));
  }
  function marks() { return loadJSON(LS_MARKS, {}); }
  function markKey(rangeId, itemId) { return rangeId + ':' + itemId; }
  function isMarked(rangeId, itemId) { return !!marks()[markKey(rangeId, itemId)]; }
  function toggleMark(rangeId, itemId) {
    const m = marks(); const k = markKey(rangeId, itemId);
    if (m[k]) delete m[k]; else m[k] = true;
    saveJSON(LS_MARKS, m);
    if (window.syncQuestionMarks) window.syncQuestionMarks();
    return !!m[k];
  }

  // ---- 範囲と項目の正規化 ----
  // item: {id, word, meaning, ex, ja, sub, ownKey, streak, status(), wrongEver(), record(ok)}
  function pvItems() {
    const answered = loadJSON(LS_ANSWERED, {}), srs = loadSrs();
    const abProg = loadJSON('abceed_progress', {});
    return dedupeItems(allWords().map(w => {
      const key = wordKey(w), rec = answered[key];
      const ab = abProg[dupWordKey(baseForm(w.verb))]; // 重複していたabceed側の記録を引き継ぐ
      return {
        id: key, word: baseForm(w.verb), meaning: w.meaning || '', ex: w.ex1 || '', ja: w.ja1 || '',
        ex2: w.ex2 || '', ja2: w.ja2 || '', def: w.def || '', nuance: w.nuance || '', alt: w.alt || '',
        noteRaw: w, etymology: w.etymology || '', illustration: w.illustration,
        freq: w.freq, freqKind: 'pv', freqNo: w.no, cefr: pvCefrOf(w), cls: 'pv', particle: particleOf(w),
        sub: '句動詞', ownKey: key, streak: Math.max((srs[key] && srs[key].reps) || 0, (ab && ab.streak) || 0),
        status: !rec && !srs[key] && !ab ? 'new' : ((rec && rec.ng > 0) || (ab && ab.ng > ab.ok) || srsDuePassed(srs[key] && srs[key].dueDate) || srsDuePassed(ab && ab.dueDate) ? 'review' : 'learned'),
        dueDate: [srs[key] && srs[key].dueDate, ab && ab.dueDate].filter(Boolean).sort()[0],
        wrongEver: !!((rec && (rec.totalNg || 0) > 0) || (ab && ab.ng > 0)),
        record(ok) {
          recordResult(key, ok ? 'first' : 'wrong');
          updateSrs(key, ok, false);
          recordAnswered(key, ok);
          logToday(ok);
          recordAnswerLog('quiz', w, ok, sessionId);
        },
      };
    }));
  }
  function idiomItems() {
    const data = (typeof IDIOM_DATA !== 'undefined' && Array.isArray(IDIOM_DATA)) ? IDIOM_DATA : [];
    const answered = loadJSON(LS_IDIOM_ANSWERED, {}), srs = loadJSON(LS_IDIOM_SRS, {});
    const abProg = loadJSON('abceed_progress', {});
    return dedupeItems(data.map(it => {
      const key = idiomKey(it), rec = answered[key];
      const ab = abProg[dupWordKey(it.phrase)]; // 重複していたabceed側の記録を引き継ぐ
      return {
        id: key, word: it.phrase, meaning: it.meaning || '', ex: it.ex || '', ja: it.ja || '',
        nuance: it.nuance || '', etymology: it.etymology || '',
        freq: it.freq, freqKind: 'id', freqNo: it.no, cefr: (idiomCefrOf(it) || {}).lv, cefrEst: !!(idiomCefrOf(it) || {}).est, cls: it.category === 'verb-pattern' ? 'fixed' : 'idiom',
        sub: it.categoryLabel || '熟語', ownKey: key, streak: Math.max((srs[key] && srs[key].reps) || 0, (ab && ab.streak) || 0),
        status: !rec && !srs[key] && !ab ? 'new' : ((rec && rec.ng > 0) || (ab && ab.ng > ab.ok) || srsDuePassed(srs[key] && srs[key].dueDate) || srsDuePassed(ab && ab.dueDate) ? 'review' : 'learned'),
        dueDate: [srs[key] && srs[key].dueDate, ab && ab.dueDate].filter(Boolean).sort()[0],
        wrongEver: !!((rec && (rec.totalNg || 0) > 0) || (ab && ab.ng > 0)),
        record(ok) {
          recordIdiomAnswered(key, ok);
          recordIdiomResult(key, ok);
          updateIdiomSrs(key, ok);
          logToday(ok);
          recordIdiomAnswerLog('idiom-choice', it, ok, sessionId);
        },
      };
    }));
  }
  function abceedItems(label) {
    syncMistakeWordsToAbceed();
    const data = ((typeof ABCEED_WORDS !== 'undefined' && Array.isArray(ABCEED_WORDS)) ? ABCEED_WORDS : [])
      .concat((typeof LR_WORDS !== 'undefined' && Array.isArray(LR_WORDS)) ? LR_WORDS : []);
    const prog = loadJSON('abceed_progress', {});
    const pvIdiomKeys = pvIdiomWordKeys();
    return dedupeItems(data.filter(w => (!label || w.labels.includes(label)) && !pvIdiomKeys.has(dupWordKey(w.word))).map(w => {
      const k = w.word.toLowerCase(), p = prog[k];
      return {
        id: k, word: w.word, meaning: w.meaning, ex: w.ex, ja: w.ja, count: w.count,
        cefr: w.fixed ? undefined : (cefrOf(w.word) || {}).lv, cefrEst: !!(cefrOf(w.word) || {}).est, cls: w.fixed ? 'fixed' : classifyWordClass(w.word),
        sub: w.labels.includes('Language Reactor') ? 'Language Reactor' : 'abceed単語・' + w.labels.join(' / '), ownKey: 'abceed:' + k, streak: (p && p.streak) || 0,
        status: !p || (!p.ok && !p.ng) ? (w.known ? 'learned' : 'new') : (p.ok > p.ng && !srsDuePassed(p.dueDate) ? 'learned' : 'review'),
        dueDate: p && p.dueDate,
        wrongEver: !!(p && p.ng > 0),
        record(ok) {
          const all = loadJSON('abceed_progress', {});
          all[k] = all[k] || { ok: 0, ng: 0, streak: 0 };
          if (ok) { all[k].ok++; all[k].streak = (all[k].streak || 0) + 1; }
          else { all[k].ng++; all[k].streak = 0; }
          updateProgressSrs(all[k], ok);
          saveJSON('abceed_progress', all);
          pushProgressToCloud('abceed_progress', k);
          logToday(ok);
          recordGenericAnswerLog('abceed', w.word, 'abceed:' + k, ok, sessionId);
        },
      };
    }));
  }
  function myDictItems() {
    const prog = loadJSON(LS_MYDICT_PROG, {});
    return myDictWords().filter(w => w && w.english).map(w => {
      const k = w.english.trim().toLowerCase(), p = prog[k];
      return {
        id: k, word: w.english, meaning: w.japanese || '', ex: w.example || '', ja: w.exampleJa || '',
        cefr: (cefrOf(w.english) || {}).lv, cefrEst: !!(cefrOf(w.english) || {}).est, cls: classifyWordClass(w.english), sub: 'MY辞書', ownKey: 'mydict:' + k, streak: (p && p.streak) || 0,
        status: !p || (!p.ok && !p.ng) ? 'new' : (p.ok > p.ng && !srsDuePassed(p.dueDate) ? 'learned' : 'review'),
        dueDate: p && p.dueDate,
        wrongEver: !!(p && p.ng > 0),
        record(ok) {
          const all = loadJSON(LS_MYDICT_PROG, {});
          all[k] = all[k] || { ok: 0, ng: 0, streak: 0 };
          if (ok) { all[k].ok++; all[k].streak = (all[k].streak || 0) + 1; }
          else { all[k].ng++; all[k].streak = 0; }
          updateProgressSrs(all[k], ok);
          saveJSON(LS_MYDICT_PROG, all);
          pushProgressToCloud('pv_study_progress', k);
          logToday(ok);
          recordGenericAnswerLog('mydict', w.english, 'mydict:' + k, ok, sessionId);
        },
      };
    });
  }
  // 範囲は大きくまとめる: 全部（句動詞・熟語・abceed単語・MY辞書）／abceed単語（全部・ラベル別）
  function allItems() {
    const tag = (src, items) => items.map(it => Object.assign({}, it, { id: src + ':' + it.id }));
    return applyAnswerLogStatus(dedupeItems(tag('pv', pvItems()).concat(tag('idiom', idiomItems()),
      tag('abceed', abceedItems(null)), tag('mydict', myDictItems()))));
  }
  function pvIdiomItems() {
    const tag = (src, items) => items.map(it => Object.assign({}, it, { id: src + ':' + it.id }));
    return applyAnswerLogStatus(dedupeItems(tag('pv', pvItems()).concat(tag('idiom', idiomItems()))));
  }
  // 出題範囲: 全部／単語・熟語・句動詞（abceed含め一緒くた）×CEFR帯（A1〜A2／B1〜B2／C1〜C2）
  const CLASS_DEFS = [['word', '単語'], ['idiom', '熟語'], ['pv', '句動詞']];
  const CEFR_BANDS = [['a', 'A1〜A2', ['A1', 'A2']], ['b', 'B1〜B2', ['B1', 'B2']], ['c', 'C1〜C2', ['C1', 'C2']]];
  const RANGES = [
    { id: 'all', name: '全部', title: '全部', sub: '', items: allItems },
    ...CLASS_DEFS.flatMap(([cls, label]) => [
      { id: cls + '-all', name: label, title: label, sub: '全部', items: () => allItems().filter(it => it.cls === cls) },
      ...CEFR_BANDS.map(([band, name, lvs]) => ({
        id: cls + '-' + band, name: label + '・' + name, title: label, sub: name,
        items: () => allItems().filter(it => it.cls === cls && lvs.includes(it.cefr)),
      })),
    ]),
    { id: 'fixed-all', name: '定型表現', title: '定型表現', sub: '', items: () => allItems().filter(it => it.cls === 'fixed') },
  ];
  let rangeIdx = 0; // 最初は全部
  let screen = 'home'; // home | list | settings | quiz | done
  let mode = 'ex';
  let quiz = null; // {items, idx, score, results, kind, method, phase}
  let lastResults = [], lastKind = 'review', lastScore = 0, lastTotal = 0;
  let listShown = 100;
  let sessionId = 'study-' + Date.now();

  const range = () => RANGES[rangeIdx];
  function counts(items) {
    const c = { learned: 0, review: 0, new: 0, total: items.length };
    items.forEach(it => { c[it.status]++; });
    return c;
  }
  function reviewPool(items) {
    const s = settings(), r = range();
    return items.filter(it =>
      it.status === 'review' ||
      (s.review.learned && it.status === 'learned') ||
      (s.review.question && isMarked(r.id, it.id)) ||
      (s.review.wrong && it.wrongEver));
  }

  // ---- 画面切替 ----
  function show(name) {
    screen = name;
    $('st-home').hidden = name !== 'home';
    $('st-list').hidden = name !== 'list';
    $('st-mistakes').hidden = name !== 'mistakes';
    $('st-settings').hidden = name !== 'settings';
    $('st-quiz').hidden = name !== 'quiz';
    $('st-done').hidden = name !== 'done';
    $('st-score').hidden = name !== 'score';
    $('st-check').hidden = name !== 'check';
    $('st-bottom').hidden = name === 'quiz' || name === 'done' || name === 'score' || name === 'check' || name === 'settings';
    // 左上の×ボタンは学習結果から学習トップへ戻る時だけ出す（ホーム・クイズ中・設定・一覧では出さない）
    $('st-close-btn').style.display = name === 'done' ? '' : 'none';
    // 学習結果画面ではbuild表示を出さない（タイトル「学習結果 3 / 10」を省略させないため）
    $('st-brand-sub').style.display = name === 'done' ? 'none' : '';
    // 右上の3点メニュー（学習設定）はクイズ出題中は消す（炎ピルの位置がずれないよう場所は残す）。
    // 学習設定画面では同じ位置を×にして、押すと戻れるようにする
    $('st-menu-btn').style.visibility = (name === 'quiz' || name === 'score' || name === 'check') ? 'hidden' : '';
    const menuIcon = document.getElementById('st-menu-icon');
    if (menuIcon) menuIcon.setAttribute('href', name === 'settings' ? '#ic-close' : '#ic-dots');
    $('st-menu-btn').setAttribute('aria-label', name === 'settings' ? '戻る' : '学習設定');
    $('app-topbar').hidden = true;
    $('st-title').textContent =
      name === 'settings' ? '学習設定' : name === 'done' ? '学習結果' : name === 'score' ? '' : name === 'check' ? '確認テスト' :
      name === 'quiz' ? '単語' : name === 'mistakes' ? '間違い語彙' : '学習トップ';
    document.querySelectorAll('.st-bottom-btn').forEach(b =>
      b.classList.toggle('active', b.dataset.menu === name || (name === 'home' && b.dataset.menu === 'home')));
    root.scrollTop = 0;
  }
  function placeStreak(inStudyTop) {
    const pill = document.getElementById('streak-pill');
    const dest = document.getElementById(inStudyTop ? 'st-head-right' : 'app-head-right');
    if (pill && dest && pill.parentNode !== dest) dest.appendChild(pill);
  }
  function open() {
    placeStreak(true);
    root.hidden = false;
    document.body.classList.add('abq-open');
    renderHome();
    show('home');
  }
  function close() {
    placeStreak(false);
    root.hidden = true;
    document.body.classList.remove('abq-open');
    quiz = null;
  }

  // ---- 学習トップ（習得） ----
  function donutHtml(c) {
    const R = 84, C = 2 * Math.PI * R;
    const seg = (n, color, offset) => n <= 0 ? '' :
      `<circle cx="100" cy="100" r="${R}" fill="none" stroke="${color}" stroke-width="26"
        stroke-dasharray="${(C * n / Math.max(1, c.total)).toFixed(1)} ${C.toFixed(1)}"
        stroke-dashoffset="${(-C * offset / Math.max(1, c.total)).toFixed(1)}"
        transform="rotate(-90 100 100)"/>`;
    const pct = c.total ? Math.round(c.learned / c.total * 100) : 0;
    return `<svg class="st-donut" viewBox="0 0 200 200" role="img" aria-label="習得率${pct}%">
      <circle cx="100" cy="100" r="${R}" fill="none" stroke="#e3e3e8" stroke-width="26"/>
      ${seg(c.learned, '#00bfa6', 0)}${seg(c.review, '#e53935', c.learned)}${seg(c.new, '#d8d8de', c.learned + c.review)}
      <text class="st-donut-pct" x="100" y="113" text-anchor="middle">${pct}<tspan class="st-donut-pct-sign">%</tspan></text></svg>`;
  }
  // ---- 範囲カルーセル（指に追従するスワイプ。両端はクローンでループ） ----
  let carouselPos = rangeIdx + 1; // トラック上の位置（0と末尾はクローン）
  let carouselAnim = false;
  let suppressClick = false;
  function pageHtml(r, idx) {
    const items = r.items(), c = counts(items);
    const rp = reviewPoolFor(r, items).length;
    const dp = duePool(items).length;
    return `<div class="st-page" data-range-idx="${idx}">
      <div class="st-range-name"><div class="st-range-title">${escHtml(r.title || r.name)}</div><div class="st-range-sub">${r.sub ? escHtml(r.sub) + '・' : ''}${c.total}語</div></div>
      <div class="st-donut-wrap">${donutHtml(c)}</div>
      <div class="st-counts">
        <div class="st-count"><div class="st-count-num">${c.learned}<span class="st-count-unit">問</span></div><div class="st-count-label"><span class="st-dot st-dot-learned"></span>習得済</div></div>
        <div class="st-count"><div class="st-count-num">${c.review}<span class="st-count-unit">問</span></div><div class="st-count-label"><span class="st-dot st-dot-review"></span>要復習</div></div>
        <div class="st-count"><div class="st-count-num">${c.new}<span class="st-count-unit">問</span></div><div class="st-count-label"><span class="st-dot st-dot-new"></span>未学習</div></div>
      </div>
      <div class="st-start-row">
        <button type="button" class="st-start-btn" data-start="new" data-range-idx="${idx}" ${c.new === 0 ? 'disabled' : ''}>未学習 ${c.new}問</button>
        <button type="button" class="st-start-btn" data-start="review" data-range-idx="${idx}" ${rp === 0 ? 'disabled' : ''}>${reviewBtnLabel(rp)}</button>
        <button type="button" class="st-start-btn" data-start="due" data-range-idx="${idx}" ${dp === 0 ? 'disabled' : ''}>期限復習 ${dp}問</button>
      </div>
    </div>`;
  }
  // 復習ボタンの表示。件数は要復習＋追加条件（習得済/?付き/間違えた）の抽出数。
  function reviewBtnLabel(n) {
    const s = settings();
    const extras = [
      s.review.learned && '習得済', s.review.question && '?付き', s.review.wrong && '間違えた',
    ].filter(Boolean);
    return extras.length ? `復習 ${n}問（+${extras.join('・')}）` : `復習 ${n}問`;
  }
  function reviewPoolFor(r, items) {
    const s = settings();
    return items.filter(it =>
      it.status === 'review' ||
      (s.review.learned && it.status === 'learned') ||
      (s.review.question && isMarked(r.id, it.id)) ||
      (s.review.wrong && it.wrongEver));
  }
  // 復習間隔（SRS）の期限が来た語だけ。期限切れが長い順に出題する。
  function duePool(items) {
    return items.filter(it => srsDuePassed(it.dueDate));
  }
  function carouselWidth() {
    const el = $('st-carousel');
    return (el && el.clientWidth) || root.clientWidth || window.innerWidth || 375;
  }
  function setTrack(dx, animate) {
    const track = $('st-track');
    if (!track) return;
    track.style.transition = animate ? 'transform .32s cubic-bezier(.22,.9,.3,1)' : 'none';
    track.style.transform = `translateX(${(-carouselPos * carouselWidth() + (dx || 0)).toFixed(1)}px)`;
  }
  function renderDots() {
    $('st-dots').innerHTML = RANGES.map((r, i) =>
      `<span class="st-dot-page${i === rangeIdx ? ' active' : ''}"></span>`).join('');
  }
  function renderHome() {
    const pages = [RANGES[RANGES.length - 1], ...RANGES, RANGES[0]];
    const idxs = [RANGES.length - 1, ...RANGES.map((r, i) => i), 0];
    $('st-track').innerHTML = pages.map((r, i) => pageHtml(r, idxs[i])).join('');
    $('st-track').querySelectorAll('[data-start]').forEach(b =>
      b.addEventListener('click', () => {
        if (suppressClick) return;
        rangeIdx = parseInt(b.dataset.rangeIdx, 10);
        carouselPos = rangeIdx + 1;
        startByKind(b.dataset.start);
      }));
    carouselPos = rangeIdx + 1;
    setTrack(0, false);
    renderDots();
    const tm = $('st-today-minutes');
    if (tm) {
      const st = dailyStudyStats(todayKey());
      tm.textContent = '今日の学習時間 ' + (st.minutes === null ? '0分' : formatStudyMinutes(st.minutes));
    }
  }
  function snapCarousel() {
    // クローン位置に着いたら、見た目を変えずに本物位置へ戻す
    if (carouselPos === 0) carouselPos = RANGES.length;
    else if (carouselPos === RANGES.length + 1) carouselPos = 1;
    rangeIdx = carouselPos - 1;
    setTrack(0, false);
    renderDots();
  }
  function goCarousel(pos) {
    carouselPos = pos;
    rangeIdx = ((pos - 1) % RANGES.length + RANGES.length) % RANGES.length;
    listShown = 100;
    renderDots();
    carouselAnim = true;
    setTrack(0, true);
    clearTimeout(goCarousel._t);
    goCarousel._t = setTimeout(() => { carouselAnim = false; snapCarousel(); }, 360);
  }
  function moveRange(dir) {
    if (screen === 'list') {
      rangeIdx = (rangeIdx + dir + RANGES.length) % RANGES.length;
      listShown = 100;
      renderList();
      return;
    }
    goCarousel(carouselPos + dir);
  }

  // ---- 一覧 ----
  const detailOf = (it, ownId) => Object.assign({}, it, { src: it.sub, ownId });
  function renderList() {
    const q = ($('st-search').value || '').trim().toLowerCase();
    let items = range().items();
    if (q) items = items.filter(it =>
      it.word.toLowerCase().includes(q) || it.meaning.includes(q) || it.ex.toLowerCase().includes(q));
    $('st-list-count').textContent = `${range().name}：${items.length}語`;
    const dotColor = { learned: '#00bfa6', review: '#e53935', new: '#d8d8de' };
    $('st-list-box').innerHTML = items.slice(0, listShown).map((it, i) => `
      <div class="abr-row" data-i="${i}">
        <div class="abr-row-main">
          <div class="abr-word"><span class="st-status-dot" style="background:${dotColor[it.status]}"></span>${escHtml(it.word)}</div>
          <div class="abr-meaning">${escHtml(it.meaning)}</div>
          ${it.sub ? `<div class="dict-src">${escHtml(it.sub)}</div>` : ''}
        </div>
        <button class="speak-btn" type="button" data-text="${escHtml(it.word).replace(/"/g, '&quot;')}" aria-label="読み上げ">${icon('speaker')}</button>
        <button type="button" class="st-mark-btn${isMarked(range().id, it.id) ? ' on' : ''}" data-mark="${i}" aria-label="?をつける">${icon('help')}</button>
        <div class="abr-detail" hidden>
          ${wordDetailHtml(detailOf(it, 'st-list-own-' + i))}
        </div>
      </div>`).join('') || '<div class="abr-row">該当する単語がありません</div>';
    $('st-list-more-btn').hidden = items.length <= listShown;
    $('st-list-box').querySelectorAll('.abr-row[data-i]').forEach(el => {
      const it = items[parseInt(el.dataset.i, 10)];
      el.addEventListener('click', e => {
        if (e.target.closest('.speak-btn') || e.target.closest('[data-own-judge-key]')) return;
        const markBtn = e.target.closest('[data-mark]');
        if (markBtn) {
          const on = toggleMark(range().id, it.id);
          el.querySelectorAll('[data-mark]').forEach(b => {
            b.classList.toggle('on', on);
          });
          return;
        }
        const d = el.querySelector('.abr-detail');
        d.hidden = !d.hidden;
        el.classList.toggle('open', !d.hidden);
        if (!d.hidden) renderDetailOwn(d, it);
      });
    });
  }

  // ---- 学習設定 ----
  const CONDS = [
    ['learned', '習得済', '習得済の問題を抽出します。', '#00bfa6'],
    ['review', '要復習', '要復習の問題を抽出します。（常時ON。他の条件はこれへの追加です）', '#e53935'],
    ['question', '? をつけた問題', '?付きの問題を抽出します。', '#c86dd7'],
    ['wrong', '間違えた問題', '過去に間違えたことのある問題を抽出します。', '#e53935'],
  ];
  const QUIZ_MODES = [['normal', '通常'], ['reverse', '逆方向'], ['random', 'ランダム'],
    ['order', '並び替え']];
  function fillSelect(elId, options, current, onPick) {
    const el = $(elId);
    if (!el) return;
    el.innerHTML = options.map(([v, name]) =>
      `<option value="${v}">${name}</option>`).join('');
    el.value = current;
    el.onchange = () => onPick(el.value);
  }
  function renderSettings() {
    const s = settings();
    fillSelect('st-quiz-mode', QUIZ_MODES, quizModeVal(), applyQuizMode);
    const psel = $('st-quiz-particle'), src = document.getElementById('quiz-particle');
    if (psel && src) {
      if (psel.options.length !== src.options.length)
        psel.innerHTML = [...src.options].map(o =>
          `<option value="${escHtml(o.value)}">${o.value === 'all' ? 'すべて' : escHtml(o.textContent)}</option>`).join('');
      psel.value = quizParticleVal();
      psel.onchange = () => { applyQuizParticle(psel.value); };
    }
    $('st-review-conds').innerHTML = CONDS.map(([k, name, desc, color]) => `
      <div class="st-cond-row" data-cond="${k}">
        <div class="st-cond-main">
          <div class="st-cond-name"><span class="st-dot" style="background:${color}"></span>${name}</div>
          <div class="st-cond-desc">${desc}</div>
        </div>
        <span class="st-check${s.review[k] ? ' on' : ''}">${s.review[k] ? '✓' : ''}</span>
      </div>`).join('');
    $('st-review-conds').querySelectorAll('[data-cond]').forEach(el =>
      el.addEventListener('click', () => {
        if (el.dataset.cond === 'review') return; // 要復習は常時ON
        const cur = settings();
        cur.review[el.dataset.cond] = !cur.review[el.dataset.cond];
        saveSettings(cur); renderSettings();
      }));
    $('st-count-val').textContent = s.count;
    const sm = $('st-study-minutes');
    if (sm) {
      const youbi = ['日', '月', '火', '水', '木', '金', '土'];
      sm.innerHTML = [0, 1, 2, 3, 4, 5, 6].map(offset => {
        const key = todayKey(offset);
        const d = new Date(key + 'T00:00:00');
        const st = dailyStudyStats(key);
        const label = `${d.getMonth() + 1}/${d.getDate()}（${youbi[d.getDay()]}）${offset === 0 ? ' 今日' : ''}`;
        const val = st.count === 0 ? '—'
          : `${st.minutes === null ? '—' : formatStudyMinutes(st.minutes)}・${st.count}問`;
        return `<div class="st-minutes-row"><span class="st-minutes-date">${label}</span><span class="st-minutes-val">${val}</span></div>`;
      }).join('');
    }
  }

  // ---- 2択クイズ ----
  function highlightEx(it) { return highlightExampleHtml(it.word, it.ex); }
  function pick(pool, n) { return shuffle(pool.slice()).slice(0, Math.min(n, pool.length)); }
  // 復習は期限切れが長い順を優先（同順位はランダム）。期限が無い要復習（間違えたまま等）は後ろ。
  function pickReview(pool, n) {
    return pool.map(it => ({ it, od: srsOverdueDays(it.dueDate), r: Math.random() }))
      .sort((a, b) => b.od - a.od || a.r - b.r)
      .slice(0, Math.min(n, pool.length)).map(x => x.it);
  }
  function startQuiz(items, kind, method, phase) {
    if (!items.length) { toast('出題できる問題がありません'); return; }
    sessionId = 'study-' + Date.now();
    quiz = { items, idx: 0, score: 0, results: [], kind, method, phase: phase || 'main' };
    // 出題モード設定を反映する: 通常=例文（デフォルト形態）、逆方向=単語訳から答える、
    // ランダム=問題ごとに形態をランダムに変える。
    if (quiz.phase !== 'check') {
      const qm = quizModeVal();
      mode = qm === 'reverse' ? 'meaning' : 'ex';
      quiz.randomForm = qm === 'random';
    }
    $('st-mode-group').querySelectorAll('.abq-mode').forEach(x =>
      x.classList.toggle('active', x.dataset.mode === mode));
    show('quiz');
    renderQuestion();
  }
  function nextPoolItems(kind) {
    const items = range().items();
    // itemsは毎回作り直されるので、オブジェクト同一性ではなくidで直前のセットを除く
    const doneIds = new Set(lastResults.map(r => r.it.id));
    let pool = (kind === 'new' ? items.filter(it => it.status === 'new')
      : kind === 'due' ? duePool(items)
      : reviewPool(items)).filter(it => !doneIds.has(it.id));
    const pt = quizParticleVal();
    const filtered = pool.filter(it =>
      (pt === 'all' || !it.particle || it.particle === pt));
    return filtered.length ? filtered : pool;
  }
  function startByKind(kind, strictNext) {
    // 出題モード「並び替え」は熟語の並び替えクイズで出題する
    if (quizModeVal() === 'order' && window.startIdiomOrderQuiz) {
      close();
      document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
      document.getElementById('view-quiz').classList.add('active');
      $('app-top-title').textContent = '並び替え';
      $('app-topbar').hidden = false;
      $('st-bottom').hidden = false;
      window.startIdiomOrderQuiz();
      syncBottomMenuActive();
      window.scrollTo(0, 0);
      return;
    }
    const s = settings(), items = range().items();
    if (strictNext) {
      // 学習結果の「次へ」: 残り分だけ出題（残りが少なければその分だけ）
      const pool = nextPoolItems(kind);
      if (!pool.length) return false;
      startQuiz((kind === 'review' || kind === 'due') ? pickReview(pool, Math.min(s.count, pool.length)) : pick(pool, Math.min(s.count, pool.length)), kind, 'sort-quiz');
      return true;
    }
    const newPool = items.filter(it => it.status === 'new');
    const revPool = reviewPool(items);
    // 未学習・復習は、対象が無ければ黙って別のプールで始めない（build 366。
    // 以前は未学習が尽きた範囲で「未学習」ボタンを押すと復習語が出ていた）
    if (kind === 'new' && !newPool.length) { toast('この範囲に未学習の問題はありません'); return; }
    if (kind === 'review' && !revPool.length) { toast('この範囲に復習の問題はありません'); return; }
    // 期限復習は期限が来た語だけ（他へのフォールバックはしない）
    let pool = kind === 'due' ? duePool(items)
      : kind === 'new' ? newPool
      : kind === 'list' ? (revPool.length ? revPool : items)
      : revPool;
    if (!pool.length && kind === 'list') pool = items;
    // パーティクルの詳細設定は出題プールにだけ効かせる（件数表示は範囲全体）。
    // 絞り込みで空になる場合は絞り込みなしで出題する
    const pt = quizParticleVal();
    const filtered = pool.filter(it =>
      (pt === 'all' || !it.particle || it.particle === pt));
    const src = filtered.length ? filtered : pool;
    startQuiz((kind === 'review' || kind === 'due') ? pickReview(src, s.count) : pick(src, s.count), kind, 'sort-quiz');
  }
  const current = () => quiz && quiz.items[quiz.idx];
  function renderQuestion() {
    const it = current();
    if (!it) return;
    if (quiz.randomForm) {
      mode = ['ex', 'word', 'ja', 'meaning'][Math.floor(Math.random() * 4)];
      $('st-mode-group').querySelectorAll('.abq-mode').forEach(x =>
        x.classList.toggle('active', x.dataset.mode === mode));
    }
    $('st-q-idx').textContent = quiz.idx + 1;
    $('st-q-total').textContent = quiz.items.length;
    const q = $('st-question');
    q.className = 'abq-main' + (mode === 'word' ? ' abq-main-word' : '');
    if (mode === 'ex') q.innerHTML = it.ex ? highlightEx(it) : escHtml(it.word);
    else if (mode === 'word') q.textContent = it.word;
    else if (mode === 'ja') q.textContent = it.ja || it.meaning;
    else q.textContent = it.meaning;
    { const n = wordStatsOf(it.ownKey).streak;
      $('st-q-streak').textContent = `連続正解 ${n}回` +
        (n >= OWN_SENT_MIN_REPS ? '・作文解放済み' : `・あと${OWN_SENT_MIN_REPS - n}回で作文解放`); }
    $('st-play-btn').dataset.text = (mode === 'ex' && it.ex) ? it.ex : it.word;
    $('st-reveal-word').textContent = it.word;
    setExplainCefr($('st-reveal-cefr'), it.cls === 'fixed' ? null : it.cefr, it.cefrEst);
    $('st-reveal-speak').dataset.text = it.word;
    $('st-reveal-meaning').innerHTML = meaningWithPosHtml(it.word, it.meaning, it.sub === '句動詞' ? 'pv' : '');
    $('st-reveal-similar').innerHTML = similarHtml(it.word);
    $('st-reveal-ex').innerHTML = highlightEx(it);
    $('st-reveal-ex-speak').dataset.text = it.ex || it.word;
    $('st-reveal-ja').textContent = it.ja;
    $('st-own-view').innerHTML = ownSentViewHtml(it.ownKey);
    $('st-explain').hidden = true;
    $('st-explain-btn').classList.remove('active');
    $('st-own').hidden = true;
    $('st-own-btn').classList.remove('active');
    $('st-own-btn').hidden = !(it.streak >= OWN_SENT_MIN_REPS || ownSentFor(it.ownKey));
    $('st-question-mark-btn').classList.toggle('on', isMarked(range().id, it.id));
    // 出題したら自動で音声を流す（前みたいに）。形態に合わせて
    // 例文→例文（無ければ単語）、単語→単語、例文訳/単語訳→英語の単語を読む（再生ボタンと同じ内容）
    speak($('st-play-btn').dataset.text);
  }
  function answer(ok) {
    const it = current();
    if (!it) return;
    if (ok) quiz.score++;
    quiz.results.push({ it, ok });
    it.record(ok);
    quiz.idx++;
    if (quiz.idx >= quiz.items.length) finishQuiz();
    else renderQuestion();
  }
  function finishQuiz() {
    // abceed実画面の流れ: 決めた問題数を解き終わったら、間違えた問題だけの
    // 再出題は挟まず、すぐドーナツのスコア画面→「次へ」で学習結果。
    // 確認テストは学習結果のボタンから同じ全問を4択で出す。
    lastResults = quiz.results.slice();
    lastKind = quiz.kind;
    const score = quiz.score, total = quiz.items.length;
    lastScore = score; lastTotal = total;
    quiz = null;
    // まずスコア画面（ドーナツ）→「次へ」で学習結果（問題一覧）
    $('st-score-donut').innerHTML = scoreDonutHtml(score, total);
    animateScoreDonut($('st-score-donut'));
    show('score');
    $('st-done-list').innerHTML = lastResults.map((r, i) => {
      const canOwn = r.it.streak >= OWN_SENT_MIN_REPS || ownSentFor(r.it.ownKey);
      return `<div class="abr-row" data-i="${i}">
        <div class="abr-row-main">
          <div class="abr-word">${escHtml(r.it.word)}</div>
          <div class="abr-meaning">${escHtml(r.it.meaning)}</div>
        </div>
        <div class="abr-mark ${r.ok ? 'abr-mark-ok' : 'abr-mark-ng'}">${r.ok ? '○' : '×'}</div>
        <button type="button" class="abr-help${isMarked(range().id, r.it.id) ? ' on' : ''}" data-mark="${i}" aria-label="?をつける">${icon('help')}</button>
        <div class="abr-detail" hidden>
          ${wordDetailHtml(detailOf(r.it, canOwn ? 'st-done-own-' + i : ''))}
        </div>
      </div>`;
    }).join('');
    $('st-done-list').querySelectorAll('.abr-row').forEach(el => {
      const r = lastResults[parseInt(el.dataset.i, 10)];
      el.addEventListener('click', e => {
        if (e.target.closest('.speak-btn') || e.target.closest('[data-own-judge-key]') ||
            e.target.closest('.abr-own')) return;
        const markBtn = e.target.closest('[data-mark]');
        if (markBtn) {
          const on = toggleMark(range().id, r.it.id);
          el.querySelectorAll('[data-mark]').forEach(b => {
            b.classList.toggle('on', on);
          });
          return;
        }
        const d = el.querySelector('.abr-detail');
        d.hidden = !d.hidden;
        el.classList.toggle('open', !d.hidden);
        if (!d.hidden) renderDetailOwn(d, r.it);
      });
    });
    $('st-done-list').scrollTop = 0;
    $('st-next-set-btn').textContent = nextPoolItems(lastKind).length ? '次へ' : 'やめる';
  }

  // ---- 確認テスト（同じ問題セット全問を4択: 英単語→意味） ----
  let checkQuiz = null, checkTimer = null;
  function stopCheckTimer() { if (checkTimer) { clearInterval(checkTimer); checkTimer = null; } }
  function startCheck() {
    if (!lastResults.length) return;
    checkQuiz = { items: shuffle(lastResults.map(r => r.it)), idx: 0, score: 0, results: [], startTs: Date.now() };
    show('check');
    stopCheckTimer();
    const tick = () => {
      const sec = Math.floor((Date.now() - checkQuiz.startTs) / 1000);
      $('st-check-timer').textContent = Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
    };
    tick(); checkTimer = setInterval(tick, 500);
    renderCheck();
  }
  function renderCheck() {
    const it = checkQuiz.items[checkQuiz.idx];
    $('st-check-progress').textContent = (checkQuiz.idx + 1) + ' / ' + checkQuiz.items.length;
    $('st-check-word').textContent = it.word;
    const others = shuffle(range().items().filter(x => x.meaning && x.meaning !== it.meaning));
    const choices = shuffle([it.meaning, ...others.slice(0, 3).map(x => x.meaning)]);
    $('st-check-choices').innerHTML = choices.map(m =>
      `<button type="button" class="check-choice" data-meaning="${escHtml(m).replace(/"/g, '&quot;')}">${escHtml(m)}</button>`).join('');
    $('st-check-choices').querySelectorAll('.check-choice').forEach(b =>
      b.addEventListener('click', () => answerCheck(b, it)));
  }
  function answerCheck(btn, it) {
    const ok = btn.dataset.meaning === it.meaning;
    if (ok) checkQuiz.score++;
    checkQuiz.results.push({ it, ok });
    it.record(ok);
    $('st-check-choices').querySelectorAll('.check-choice').forEach(b => {
      b.disabled = true;
      if (b.dataset.meaning === it.meaning) b.classList.add('correct');
      else if (b === btn) b.classList.add('wrong');
    });
    setTimeout(() => {
      checkQuiz.idx++;
      if (checkQuiz.idx >= checkQuiz.items.length) finishCheck();
      else renderCheck();
    }, 700);
  }
  function finishCheck() {
    stopCheckTimer();
    lastResults = checkQuiz.results.slice();
    lastScore = checkQuiz.score; lastTotal = checkQuiz.items.length;
    checkQuiz = null;
    // 結果一覧を組み直してからスコア画面→学習結果
    $('st-done-list').innerHTML = lastResults.map((r, i) => {
      const canOwn = r.it.streak >= OWN_SENT_MIN_REPS || ownSentFor(r.it.ownKey);
      return `<div class="abr-row" data-i="${i}">
        <div class="abr-row-main">
          <div class="abr-word">${escHtml(r.it.word)}</div>
          <div class="abr-meaning">${escHtml(r.it.meaning)}</div>
        </div>
        <div class="abr-mark ${r.ok ? 'abr-mark-ok' : 'abr-mark-ng'}">${r.ok ? '○' : '×'}</div>
        <button type="button" class="abr-help${isMarked(range().id, r.it.id) ? ' on' : ''}" data-mark="${i}" aria-label="?をつける">${icon('help')}</button>
        <div class="abr-detail" hidden>${wordDetailHtml(detailOf(r.it, canOwn ? 'st-done-own-' + i : ''))}</div>
      </div>`;
    }).join('');
    bindDoneRows();
    $('st-next-set-btn').textContent = nextPoolItems(lastKind).length ? '次へ' : 'やめる';
    $('st-score-donut').innerHTML = scoreDonutHtml(lastScore, lastTotal);
    animateScoreDonut($('st-score-donut'));
    show('score');
  }
  function bindDoneRows() {
    $('st-done-list').querySelectorAll('.abr-row').forEach(el => {
      const r = lastResults[parseInt(el.dataset.i, 10)];
      el.addEventListener('click', e => {
        if (e.target.closest('.speak-btn') || e.target.closest('[data-own-judge-key]') ||
            e.target.closest('.abr-own')) return;
        const markBtn = e.target.closest('[data-mark]');
        if (markBtn) {
          const on = toggleMark(range().id, r.it.id);
          el.querySelectorAll('[data-mark]').forEach(b => b.classList.toggle('on', on));
          return;
        }
        const d = el.querySelector('.abr-detail');
        d.hidden = !d.hidden;
        el.classList.toggle('open', !d.hidden);
        if (!d.hidden) renderDetailOwn(d, r.it);
      });
    });
  }

  // ---- イベント ----
  document.querySelectorAll('.study-top-open').forEach(b => b.addEventListener('click', open));
  $('st-close-btn').addEventListener('click', () => {
    if (screen === 'settings') { renderHome(); show('home'); }
    else if (screen === 'quiz' || screen === 'done' || screen === 'score') { quiz = null; renderHome(); show('home'); }
    else {
      close();
      $('app-top-title').textContent = '一覧';
      $('app-topbar').hidden = false;
      $('st-bottom').hidden = false;
      const tabBtn = document.querySelector('.tab[data-tab="list"]');
      if (tabBtn) tabBtn.click();
      syncBottomMenuActive();
    }
  });
  let settingsFrom = 'home'; // 学習設定を開く前の画面（×で戻る先）
  function openSettings() {
    settingsFrom = root.hidden ? 'app' : screen;
    open(); renderSettings(); if (window.updateLbNameDisplay) updateLbNameDisplay(); show('settings');
  }
  function closeSettings() {
    if (settingsFrom === 'app') {
      close();
      $('app-topbar').hidden = false;
      $('st-bottom').hidden = false;
      syncBottomMenuActive();
    } else if (settingsFrom === 'list') { renderList(); show('list'); }
    else { renderHome(); show('home'); }
  }
  window.openStudySettings = openSettings;
  $('st-menu-btn').addEventListener('click', () => {
    if (screen === 'settings') closeSettings(); else openSettings();
  });
  const appSettingsBtn = document.getElementById('app-settings-btn');
  if (appSettingsBtn) appSettingsBtn.addEventListener('click', openSettings);
  $('st-settings-done-btn').addEventListener('click', () => { renderHome(); show('home'); });
  $('st-reset-btn').addEventListener('click', () => {
    saveSettings(JSON.parse(JSON.stringify(DEFAULT_SETTINGS)));
    applyQuizParticle('all');
    applyQuizMode('normal'); applyQuizCount(DEFAULT_SETTINGS.count);
    renderSettings();
  });
  $('st-count-minus').addEventListener('click', () => {
    const s = settings(); s.count = Math.max(1, s.count - 1); saveSettings(s); applyQuizCount(s.count); renderSettings();
  });
  $('st-count-plus').addEventListener('click', () => {
    const s = settings(); s.count = Math.min(100, s.count + 1); saveSettings(s); applyQuizCount(s.count); renderSettings();
  });
  $('st-prev-btn').addEventListener('click', () => moveRange(-1));
  $('st-next-btn').addEventListener('click', () => moveRange(1));
  // 指に追従するスワイプ: 横方向が優勢になったらドラッグ開始、離したら近いページへスナップ
  let drag = null;
  const dragStart = (x, y) => {
    if (screen !== 'home') return;
    drag = { x0: x, y0: y, dx: 0, active: false, t0: Date.now(), lastX: x, lastT: Date.now(), vx: 0 };
  };
  const dragMove = (x, y, ev) => {
    if (!drag) return;
    const dx = x - drag.x0, dy = y - drag.y0;
    if (!drag.active) {
      if (Math.abs(dx) < 8) return;
      if (Math.abs(dy) > Math.abs(dx)) { drag = null; return; } // 縦スクロール優先
      drag.active = true;
    }
    if (ev && ev.cancelable) ev.preventDefault();
    const now = Date.now();
    if (now > drag.lastT) drag.vx = (x - drag.lastX) / (now - drag.lastT);
    drag.lastX = x; drag.lastT = now;
    drag.dx = dx;
    setTrack(dx, false);
  };
  const dragEnd = () => {
    if (!drag) return;
    const { dx, active, vx } = drag;
    drag = null;
    if (!active) return;
    suppressClick = true;
    setTimeout(() => { suppressClick = false; }, 350);
    const w = carouselWidth();
    let dir = 0;
    if (dx <= -w * 0.18 || vx <= -0.35) dir = 1;
    else if (dx >= w * 0.18 || vx >= 0.35) dir = -1;
    goCarousel(carouselPos + dir);
  };
  const carouselEl = $('st-carousel');
  carouselEl.addEventListener('touchstart', e => dragStart(e.touches[0].clientX, e.touches[0].clientY), { passive: true });
  carouselEl.addEventListener('touchmove', e => dragMove(e.touches[0].clientX, e.touches[0].clientY, e), { passive: false });
  carouselEl.addEventListener('touchend', dragEnd, { passive: true });
  carouselEl.addEventListener('touchcancel', dragEnd, { passive: true });
  let mouseDown = false;
  carouselEl.addEventListener('mousedown', e => { mouseDown = true; dragStart(e.clientX, e.clientY); });
  window.addEventListener('mousemove', e => { if (mouseDown) dragMove(e.clientX, e.clientY, e); });
  window.addEventListener('mouseup', () => { if (mouseDown) { mouseDown = false; dragEnd(); } });
  $('st-track').addEventListener('transitionend', e => {
    if (e.propertyName === 'transform' && carouselAnim) { carouselAnim = false; snapCarousel(); }
  });
  window.addEventListener('resize', () => { if (screen === 'home') setTrack(0, false); });
  const TAB_TITLES = { list: '一覧', nuance: '使い分け', stats: '記録' };
  function syncBottomMenuActive() {
    const judgeOpen = !document.getElementById('own-judge-list-pop').hidden;
    document.querySelectorAll('.st-bottom-btn').forEach(b => {
      if (judgeOpen) b.classList.toggle('active', b.dataset.menu === 'judge');
      else if (!root.hidden) b.classList.toggle('active', b.dataset.menu === screen);
      else b.classList.toggle('active', !!b.dataset.tab &&
        document.getElementById('view-' + b.dataset.tab).classList.contains('active'));
    });
  }
  window.syncBottomMenuActive = syncBottomMenuActive;

  let mistakeFilter='all';
  function renderMistakes(){
    const items=mistakeVocabItems();
    const fix=items.filter(x=>x.kind==='fix'), past=items.filter(x=>x.kind==='past');
    $('st-mistake-filters').innerHTML=[['all','すべて',items.length],['fix','要修正',fix.length],['past','過去（採用済み）',past.length]]
      .map(([v,label,n])=>`<button type="button" class="mistake-filter${mistakeFilter===v?' active':''}" data-mistake-filter="${v}">${label} <span>${n}</span></button>`).join('');
    $('st-mistake-filters').querySelectorAll('[data-mistake-filter]').forEach(b=>b.addEventListener('click',()=>{
      mistakeFilter=b.dataset.mistakeFilter; renderMistakes();
    }));
    const shown=mistakeFilter==='all'?items:items.filter(x=>x.kind===mistakeFilter);
    $('st-mistake-sub').textContent=`作文で間違えたやつ・誤り → 正しい言い方・全${items.length}個・押すと意味・元の文`;
    $('st-mistake-list').innerHTML=shown.length?shown.map((it,i)=>`
      <div class="mistake-row" data-mistake-row="${i}">
        <div class="mistake-pair"><span class="mistake-wrong">${escHtml(it.wrong)}</span><span class="mistake-arrow">→</span><span class="mistake-right">${escHtml(it.right)}</span></div>
        <span class="mistake-chev">⌄</span>
        <div class="mistake-detail" hidden>
          <div class="mistake-detail-label">意味</div><div>${escHtml(it.right)}（${escHtml(mistakeWordMeaning(it))}）</div>
          <div class="mistake-detail-label">元の文</div><div>${escHtml(it.orig)}</div>
          <div class="mistake-detail-label">直した文</div><div>${escHtml(it.fixed)}</div>
          ${it.comment?`<div class="mistake-detail-label">判定コメント</div><div>${escHtml(it.comment)}</div>`:''}
        </div>
      </div>`).join(''):'<div class="mistake-empty">まだ間違い語彙はありません</div>';
    $('st-mistake-list').querySelectorAll('[data-mistake-row]').forEach(row=>row.addEventListener('click',()=>{
      const d=row.querySelector('.mistake-detail'); d.hidden=!d.hidden; row.classList.toggle('open',!d.hidden);
    }));
  }
  function openMistakes(){
    placeStreak(true); root.hidden=false; document.body.classList.add('abq-open');
    syncMistakeWordsToAbceed(); renderMistakes(); show('mistakes');
  }
  document.querySelectorAll('.st-bottom-btn').forEach(b => b.addEventListener('click', () => {
    if (b.dataset.menu === 'judge') { openOwnJudgeList(); return; }
    if (b.dataset.menu === 'mistakes') { closeOwnJudgeList(); openMistakes(); syncBottomMenuActive(); return; }
    closeOwnJudgeList();
    if (b.dataset.tab) {
      close();
      $('app-top-title').textContent = TAB_TITLES[b.dataset.tab] || '';
      $('app-topbar').hidden = false;
      $('st-bottom').hidden = false;
      const tabBtn = document.querySelector(`.tab[data-tab="${b.dataset.tab}"]`);
      if (tabBtn) tabBtn.click();
      syncBottomMenuActive();
      window.scrollTo(0, 0);
    }
    else if (b.dataset.menu === 'home') { open(); }
    else if (b.dataset.menu === 'list') { open(); listShown = 100; renderList(); show('list'); }
  }));
  $('st-search').addEventListener('input', () => { listShown = 100; renderList(); });
  $('st-list-more-btn').addEventListener('click', () => { listShown += 200; renderList(); });
  $('st-list-start-btn').addEventListener('click', () => startByKind('list'));
  $('st-mode-group').querySelectorAll('.abq-mode').forEach(b => b.addEventListener('click', () => {
    $('st-mode-group').querySelectorAll('.abq-mode').forEach(x => x.classList.remove('active'));
    b.classList.add('active');
    mode = b.dataset.mode;
    renderQuestion();
  }));
  $('st-ok-btn').addEventListener('click', () => answer(true));
  $('st-ng-btn').addEventListener('click', () => answer(false));
  $('st-explain-btn').addEventListener('click', () => {
    const el = $('st-explain');
    el.hidden = !el.hidden;
    $('st-explain-btn').classList.toggle('active', !el.hidden);
    if (!el.hidden) fitExplainWord($('st-reveal-word'));
    if (!el.hidden) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });
  $('st-question-mark-btn').addEventListener('click', () => {
    const it = current();
    if (!it) return;
    $('st-question-mark-btn').classList.toggle('on', toggleMark(range().id, it.id));
  });
  $('st-own-btn').addEventListener('click', () => {
    const it = current();
    if (!it) return;
    const el = $('st-own');
    const opening = el.hidden;
    el.hidden = !opening;
    $('st-own-btn').classList.toggle('active', opening);
    if (opening) {
      renderOwnSentence('st-own', it.ownKey, it.word, text =>
        text.toLowerCase().includes(it.word.toLowerCase().split(' ')[0])
          ? '' : `「${it.word}」を使った文にしてください`,
        Math.max(it.streak, OWN_SENT_MIN_REPS), it.meaning);
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  });
  $('st-score-next-btn').addEventListener('click', () => {
    show('done');
    $('st-title').textContent = `学習結果 ${lastScore} / ${lastTotal}`;
    $('st-done-list').scrollTop = 0;
    requestAnimationFrame(() => { $('st-done-list').scrollTop = 0; root.scrollTop = 0; });
  });
  $('st-again-btn').addEventListener('click', () =>
    startQuiz(shuffle(lastResults.map(r => r.it)), lastKind, 'quiz'));
  // 確認テスト: 同じ問題セット全問を4択クイズで
  $('st-check-btn').addEventListener('click', startCheck);
  // 次へ: 残り分で新しいセット。残りがなければ「やめる」で学習トップへ
  $('st-next-set-btn').addEventListener('click', () => {
    if (!startByKind(lastKind, true)) { renderHome(); show('home'); }
  });

  window.openStudyTop = open;
  window.studyRangeInfo = rangeId => {
    const r = RANGES.find(x => x.id === rangeId) || RANGES[0];
    const items = r.items();
    const rp = reviewPoolFor(r, items).length;
    return Object.assign(counts(items), { reviewPool: rp, reviewLabel: reviewBtnLabel(rp), duePool: duePool(items).length });
  };
  window.startStudyQuizByRange = (rangeId, kind) => {
    const i = RANGES.findIndex(x => x.id === rangeId);
    if (i >= 0) { rangeIdx = i; carouselPos = i + 1; }
    placeStreak(true);
    root.hidden = false;
    document.body.classList.add('abq-open');
    startByKind(kind);
  };
  if (window.renderDictAllList) window.renderDictAllList();
  // 起動時は学習トップを最初に表示する（×で辞書タブへ）
  open();
})();
