// ─── STATE ───────────────────────────────────────────
let API_KEY = '';
let recognition = null;
let isRecording = false;
let activeRecognitionTarget = null;

let diaHistory = [];
let diaScenario = '';
let diaScores = [];

let savedWords = JSON.parse(localStorage.getItem('speakup_saved_words') || '[]');
let progressData = JSON.parse(localStorage.getItem('speakup_progress') || JSON.stringify({
  corrections: 0,
  dialogues: 0,
  speeches: 0,
  vocabLearned: 0,
  streak: 0,
  lastDate: '',
  history: []
}));

// ─── INIT ─────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', () => {
  const saved = localStorage.getItem('speakup_key');
  if (saved) {
    API_KEY = saved;
    document.getElementById('api-key-input').value = saved;
  }
  updateStreak();
  renderProgress();
});

function updateStreak() {
  const today = new Date().toDateString();
  if (progressData.lastDate !== today) {
    const yesterday = new Date(Date.now() - 86400000).toDateString();
    if (progressData.lastDate === yesterday) {
      progressData.streak = (progressData.streak || 0) + 1;
    } else if (progressData.lastDate !== today) {
      progressData.streak = 1;
    }
    progressData.lastDate = today;
    saveProgress();
  }
  document.getElementById('streak-count').textContent = progressData.streak || 0;
}

function saveProgress() {
  localStorage.setItem('speakup_progress', JSON.stringify(progressData));
}

// ─── START APP ────────────────────────────────────────
function startApp() {
  const key = document.getElementById('api-key-input').value.trim();
  if (!key || !key.startsWith('sk-ant')) {
    showToast('Please enter a valid Anthropic API key');
    return;
  }
  API_KEY = key;
  localStorage.setItem('speakup_key', key);
  document.getElementById('splash').style.opacity = '0';
  document.getElementById('splash').style.transition = 'opacity 0.4s ease';
  setTimeout(() => {
    document.getElementById('splash').classList.add('hidden');
    document.getElementById('app').classList.remove('hidden');
  }, 400);
}

function logout() {
  localStorage.removeItem('speakup_key');
  API_KEY = '';
  document.getElementById('splash').classList.remove('hidden');
  document.getElementById('app').classList.add('hidden');
  document.getElementById('splash').style.opacity = '1';
}

// ─── TAB SWITCHING ────────────────────────────────────
function switchTab(tab, btn) {
  document.querySelectorAll('.tab-pane').forEach(p => p.classList.add('hidden'));
  document.querySelectorAll('.tab-pane').forEach(p => p.classList.remove('active'));
  const pane = document.getElementById('tab-' + tab);
  if (pane) { pane.classList.remove('hidden'); pane.classList.add('active'); }

  document.querySelectorAll('.nav-item, .bnav').forEach(b => b.classList.remove('active'));
  document.querySelectorAll(`[data-tab="${tab}"]`).forEach(b => b.classList.add('active'));
}

// ─── CLAUDE API ───────────────────────────────────────
async function callClaude(prompt, system, maxTokens = 1200) {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': API_KEY,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true'
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-20250514',
      max_tokens: maxTokens,
      system: system,
      messages: [{ role: 'user', content: prompt }]
    })
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error?.message || `API error ${res.status}`);
  }
  const data = await res.json();
  return data.content?.[0]?.text || '';
}

function parseJSON(raw) {
  return JSON.parse(raw.replace(/```json\n?|```\n?/g, '').trim());
}

// ─── GRAMMAR FIX ─────────────────────────────────────
function fillFix(text) {
  document.getElementById('fix-input').value = text;
  document.getElementById('fix-input').focus();
}

async function runFix() {
  const text = document.getElementById('fix-input').value.trim();
  if (!text) { showToast('Please enter some text first'); return; }

  const lang = document.getElementById('fix-lang').value;
  const level = document.getElementById('fix-level').value;
  const style = document.getElementById('fix-style').value;

  const btn = document.getElementById('fix-btn');
  btn.disabled = true;
  document.getElementById('fix-loading').classList.remove('hidden');
  document.getElementById('fix-result').innerHTML = '';

  const system = `You are an expert spoken English coach. The user writes in any language or broken English.
Analyze it and return ONLY valid JSON (no markdown, no preamble):
{
  "detected_language": "...",
  "original_meaning": "what the person actually meant in one clear sentence",
  "corrected_english": "the corrected, fluent ${style} English sentence(s)",
  "grammar_issues": ["specific issue 1", "specific issue 2"],
  "grammar_rule": "the main grammar rule explained simply for a ${level}",
  "pronunciation_tip": "how to say the corrected sentence naturally",
  "alternative_phrases": ["another natural way to say it", "another option"],
  "fluency_score": 7,
  "grammar_score": 6,
  "encouragement": "a short encouraging sentence"
}
Tailor explanations for ${level} level. Be warm and encouraging.`;

  try {
    const raw = await callClaude(text, system);
    const d = parseJSON(raw);
    renderFixResult(d, text);

    // Save to progress
    progressData.corrections++;
    progressData.history.unshift({
      type: 'fix', input: text,
      corrected: d.corrected_english,
      score: d.grammar_score,
      date: new Date().toLocaleDateString()
    });
    if (progressData.history.length > 50) progressData.history.pop();
    saveProgress();
    renderProgress();
    updateStreak();
  } catch (e) {
    document.getElementById('fix-result').innerHTML = `<div class="result-card"><div class="result-card-body"><p class="explanation-text" style="color:var(--rose)">${e.message || 'Something went wrong. Check your API key.'}</p></div></div>`;
  }

  btn.disabled = false;
  document.getElementById('fix-loading').classList.add('hidden');
}

function renderFixResult(d, original) {
  const grammarScore = d.grammar_score || 5;
  const fluencyScore = d.fluency_score || 5;
  const scoreClass = (s) => s >= 8 ? 'good' : s >= 5 ? 'warn' : 'bad';

  const issues = (d.grammar_issues || []).map(i => `<div style="display:flex;gap:8px;margin-bottom:6px"><span style="color:var(--rose);font-size:16px;line-height:1.2">·</span><span>${i}</span></div>`).join('');
  const alts = (d.alternative_phrases || []).map(p => `<span class="tip-tag">${p}</span>`).join('');

  document.getElementById('fix-result').innerHTML = `
    <div class="result-card">
      <div class="result-card-header">
        <span class="result-card-label">Corrected English</span>
        <div style="display:flex;gap:6px">
          <button class="speak-btn" onclick="speak('${escapeAttr(d.corrected_english)}')">▶ Listen</button>
          <button class="copy-btn" onclick="copyText('${escapeAttr(d.corrected_english)}')">Copy</button>
        </div>
      </div>
      <div class="result-card-body">
        <p class="corrected-text">${d.corrected_english}</p>
      </div>
      <div class="scores-row">
        <span class="score-pill ${scoreClass(grammarScore)}">Grammar <span class="score-num">${grammarScore}/10</span></span>
        <span class="score-pill ${scoreClass(fluencyScore)}">Fluency <span class="score-num">${fluencyScore}/10</span></span>
        ${d.detected_language !== 'English' ? `<span class="score-pill warn">From ${d.detected_language}</span>` : ''}
      </div>
    </div>

    ${d.grammar_issues && d.grammar_issues.length ? `
    <div class="result-card">
      <div class="result-card-header"><span class="result-card-label">Grammar issues found</span></div>
      <div class="result-card-body">
        <div class="explanation-text">${issues}</div>
        ${d.grammar_rule ? `<div style="margin-top:12px;padding:12px;background:var(--cream2);border-radius:var(--radius2);font-size:13px;color:var(--ink2);line-height:1.65"><strong style="color:var(--ink)">Rule:</strong> ${d.grammar_rule}</div>` : ''}
      </div>
    </div>` : ''}

    ${d.pronunciation_tip ? `
    <div class="result-card">
      <div class="result-card-header"><span class="result-card-label">Pronunciation tip</span></div>
      <div class="result-card-body"><p class="explanation-text">${d.pronunciation_tip}</p></div>
    </div>` : ''}

    ${d.alternative_phrases && d.alternative_phrases.length ? `
    <div class="result-card">
      <div class="result-card-header"><span class="result-card-label">Other ways to say it</span></div>
      <div class="result-card-body"><div class="tips-list">${alts}</div></div>
    </div>` : ''}

    ${d.encouragement ? `
    <div style="background:rgba(74,124,111,0.08);border:1px solid rgba(74,124,111,0.2);border-radius:var(--radius2);padding:12px 16px;font-size:13px;color:var(--sage)">
      ✦ ${d.encouragement}
    </div>` : ''}
  `;
}

// ─── DIALOGUE ─────────────────────────────────────────
async function startDialogue(scenario) {
  diaScenario = scenario;
  diaHistory = [];
  diaScores = [];

  document.getElementById('dia-setup').classList.add('hidden');
  const chat = document.getElementById('dia-chat');
  chat.classList.remove('hidden');

  document.getElementById('dia-scenario-tag').textContent = scenario.charAt(0).toUpperCase() + scenario.slice(1);
  document.getElementById('chat-window').innerHTML = `<div class="msg coach"><span class="msg-role">Coach</span><div class="msg-bubble" style="opacity:0.5;font-size:13px;color:var(--ink3)">Starting conversation…</div></div>`;
  document.getElementById('dia-send-btn').disabled = true;

  const system = `You are playing the role of the other person in a "${scenario}" scenario.
Start the conversation naturally. Reply ONLY with JSON:
{"line":"...", "tip":"a one-line hint for the learner on what to say", "scene":"brief 5-word scene description"}`;

  try {
    const raw = await callClaude('Begin the scenario.', system);
    const d = parseJSON(raw);
    diaHistory.push({ role: 'coach', text: d.line });

    renderChat();
    if (d.tip) showTip(d.tip);
  } catch (e) {
    showToast('Error starting conversation: ' + e.message);
  }
  document.getElementById('dia-send-btn').disabled = false;
}

async function sendDialogue() {
  const text = document.getElementById('dia-input').value.trim();
  if (!text) return;

  document.getElementById('dia-input').value = '';
  diaHistory.push({ role: 'user', text });
  renderChat();

  document.getElementById('dia-send-btn').disabled = true;

  const system = `You are in a "${diaScenario}" scenario playing the other person.
The learner may write in any language or broken English.
Reply naturally as the other person, AND correct their English.
Return ONLY JSON:
{
  "response": "your natural reply as the other person",
  "corrected_input": "learner's message corrected to fluent English (empty if already correct)",
  "correction_note": "brief grammar note (empty if correct)",
  "grammar_score": 7,
  "tip": "one-line hint for their next reply"
}`;

  const historyText = diaHistory.slice(-8).map(m => `${m.role}: ${m.text}`).join('\n');

  try {
    const raw = await callClaude(historyText, system);
    const d = parseJSON(raw);

    if (d.corrected_input && d.corrected_input !== text) {
      diaHistory.push({
        role: 'correction',
        original: text,
        corrected: d.corrected_input,
        note: d.correction_note
      });
    }

    if (d.grammar_score) diaScores.push(d.grammar_score);
    const avg = diaScores.length ? Math.round(diaScores.reduce((a,b) => a+b,0) / diaScores.length) : '—';
    document.getElementById('dia-live-score').textContent = avg + '/10';

    diaHistory.push({ role: 'coach', text: d.response });
    renderChat();

    if (d.tip) showTip(d.tip);
  } catch(e) {
    showToast('Error: ' + e.message);
  }
  document.getElementById('dia-send-btn').disabled = false;
}

function endDialogue() {
  const avg = diaScores.length ? Math.round(diaScores.reduce((a,b) => a+b,0) / diaScores.length) : 0;

  progressData.dialogues++;
  progressData.history.unshift({
    type: 'dialogue',
    input: diaScenario,
    corrected: `${diaHistory.filter(m=>m.role==='user').length} turns`,
    score: avg,
    date: new Date().toLocaleDateString()
  });
  saveProgress();
  renderProgress();

  document.getElementById('dia-chat').classList.add('hidden');
  document.getElementById('dia-setup').classList.remove('hidden');
  showToast(`Dialogue ended! Average score: ${avg}/10`);
}

function renderChat() {
  const win = document.getElementById('chat-window');
  win.innerHTML = diaHistory.map(m => {
    if (m.role === 'coach') return `<div class="msg coach"><span class="msg-role">Coach</span><div class="msg-bubble">${m.text}</div></div>`;
    if (m.role === 'user')  return `<div class="msg user"><span class="msg-role">You</span><div class="msg-bubble">${m.text}</div></div>`;
    if (m.role === 'correction') return `
      <div class="correction-bubble">
        ✦ Better: <strong>"${m.corrected}"</strong>${m.note ? ' — ' + m.note : ''}
      </div>`;
    return '';
  }).join('');
  win.scrollTop = win.scrollHeight;
}

function showTip(tip) {
  const existing = document.getElementById('dia-tip');
  if (existing) existing.remove();
  const el = document.createElement('div');
  el.id = 'dia-tip';
  el.style.cssText = 'font-size:12px;color:var(--ink3);background:var(--cream2);border:1px solid var(--border);border-radius:8px;padding:8px 12px;margin-bottom:8px;';
  el.textContent = '💡 ' + tip;
  document.getElementById('dia-chat').insertBefore(el, document.querySelector('.chat-input-area'));
}

// ─── STAGE SPEECH ─────────────────────────────────────
async function runStage() {
  const text = document.getElementById('stage-input').value.trim();
  if (!text) { showToast('Please enter your key points or draft'); return; }

  const type = document.getElementById('stage-type').value;
  const duration = document.getElementById('stage-duration').value;
  const audience = document.getElementById('stage-audience').value;

  const btn = document.getElementById('stage-btn');
  btn.disabled = true;
  document.getElementById('stage-loading').classList.remove('hidden');
  document.getElementById('stage-result').innerHTML = '';

  const system = `You are a professional speech coach and English expert.
The user gives rough notes/draft (any language). Rewrite as a polished ${type} for ${duration} aimed at ${audience}.
Return ONLY valid JSON:
{
  "polished_speech": "The full polished speech text",
  "word_count": 420,
  "opening_hook": "the first 1-2 sentences",
  "structure": ["Introduction (opening hook)", "Point 1 — ...", "Point 2 — ...", "Conclusion — call to action"],
  "delivery_tips": ["Pause after the opening question for 3 seconds", "Lower your voice when saying X"],
  "power_phrases": ["phrase 1", "phrase 2", "phrase 3"],
  "avoid": ["filler word or habit to avoid 1", "habit 2"],
  "original_language": "Tamil"
}`;

  try {
    const raw = await callClaude(text, system, 2000);
    const d = parseJSON(raw);
    renderStageResult(d);

    progressData.speeches++;
    progressData.history.unshift({
      type: 'stage', input: type,
      corrected: `${d.word_count || '?'} words`,
      score: 10, date: new Date().toLocaleDateString()
    });
    saveProgress();
    renderProgress();
  } catch (e) {
    document.getElementById('stage-result').innerHTML = `<div class="result-card"><div class="result-card-body"><p style="color:var(--rose)">${e.message}</p></div></div>`;
  }

  btn.disabled = false;
  document.getElementById('stage-loading').classList.add('hidden');
}

function renderStageResult(d) {
  const structure = (d.structure || []).map((s,i) => `<div style="display:flex;gap:10px;padding:8px 0;border-bottom:1px solid var(--border2)"><span style="color:var(--gold);font-weight:500;min-width:20px">${i+1}</span><span style="font-size:13px;color:var(--ink2)">${s}</span></div>`).join('');
  const tips = (d.delivery_tips || []).map(t => `<div style="display:flex;gap:8px;padding:6px 0;font-size:13px;color:var(--ink2)"><span style="color:var(--sage)">→</span>${t}</div>`).join('');
  const phrases = (d.power_phrases || []).map(p => `<span class="tip-tag">${p}</span>`).join('');
  const avoid = (d.avoid || []).map(a => `<span style="padding:4px 12px;border-radius:99px;background:var(--rose-light);color:var(--rose);font-size:12px;border:1px solid rgba(196,92,92,0.2)">${a}</span>`).join('');

  document.getElementById('stage-result').innerHTML = `
    <div class="result-card">
      <div class="result-card-header">
        <span class="result-card-label">Your polished speech</span>
        <div style="display:flex;gap:6px">
          <button class="speak-btn" onclick="speak(document.querySelector('.speech-text').textContent)">▶ Read aloud</button>
          <button class="copy-btn" onclick="copyText(document.querySelector('.speech-text').textContent)">Copy all</button>
        </div>
      </div>
      <div class="result-card-body">
        <p class="speech-text">${d.polished_speech}</p>
      </div>
      <div class="speech-meta">
        ${d.word_count ? `<span class="meta-chip">${d.word_count} words</span>` : ''}
        ${d.original_language && d.original_language !== 'English' ? `<span class="meta-chip">Translated from ${d.original_language}</span>` : ''}
      </div>
    </div>

    ${d.opening_hook ? `
    <div class="result-card">
      <div class="result-card-header"><span class="result-card-label">Opening hook</span></div>
      <div class="result-card-body"><p style="font-family:'Fraunces',serif;font-size:16px;font-weight:300;color:var(--ink);font-style:italic">"${d.opening_hook}"</p></div>
    </div>` : ''}

    ${d.structure && d.structure.length ? `
    <div class="result-card">
      <div class="result-card-header"><span class="result-card-label">Speech structure</span></div>
      <div class="result-card-body">${structure}</div>
    </div>` : ''}

    ${d.delivery_tips && d.delivery_tips.length ? `
    <div class="result-card">
      <div class="result-card-header"><span class="result-card-label">Delivery tips</span></div>
      <div class="result-card-body">${tips}</div>
    </div>` : ''}

    ${d.power_phrases && d.power_phrases.length ? `
    <div class="result-card">
      <div class="result-card-header"><span class="result-card-label">Power phrases to use</span></div>
      <div class="result-card-body"><div class="tips-list">${phrases}</div></div>
    </div>` : ''}

    ${d.avoid && d.avoid.length ? `
    <div class="result-card">
      <div class="result-card-header"><span class="result-card-label">Avoid these</span></div>
      <div class="result-card-body"><div class="tips-list">${avoid}</div></div>
    </div>` : ''}
  `;
}

// ─── VOCAB BUILDER ────────────────────────────────────
async function loadVocab() {
  const topic = document.getElementById('vocab-topic').value;
  const level = document.getElementById('vocab-level').value;
  const btn = document.getElementById('vocab-btn');

  btn.disabled = true;
  document.getElementById('vocab-loading').classList.remove('hidden');
  document.getElementById('vocab-cards').innerHTML = '';

  const system = `You are a vocabulary teacher. Generate 8 useful English words for the topic "${topic}" at ${level} level.
Return ONLY valid JSON (no markdown):
{
  "words": [
    {
      "word": "negotiate",
      "type": "verb",
      "phonetic": "/nɪˈɡoʊʃieɪt/",
      "meaning": "to discuss something in order to reach an agreement",
      "example": "We need to negotiate a better salary.",
      "tamil_hint": "பேச்சுவார்த்தை நடத்துவது",
      "memory_tip": "Think of 'go-she-ate' — she goes and talks to eat"
    }
  ]
}`;

  try {
    const raw = await callClaude(`Give me 8 vocabulary words for topic: ${topic}, level: ${level}`, system, 2000);
    const d = parseJSON(raw);
    renderVocabCards(d.words || []);
    progressData.vocabLearned += (d.words || []).length;
    saveProgress();
    renderProgress();
  } catch (e) {
    showToast('Error loading vocab: ' + e.message);
  }
  btn.disabled = false;
  document.getElementById('vocab-loading').classList.add('hidden');
}

function renderVocabCards(words) {
  document.getElementById('vocab-cards').innerHTML = words.map((w, i) => `
    <div class="vocab-card" id="vc-${i}">
      <div class="vc-front">
        <div class="vc-type">${w.type}</div>
        <div class="vc-word">${w.word}</div>
        <div class="vc-phonetic">${w.phonetic || ''}</div>
        <div class="flip-hint" style="margin-top:auto;padding-top:12px">Tap to see meaning →</div>
      </div>
      <div class="vc-back">
        <div class="vc-word" style="font-size:16px">${w.word}</div>
        <div class="vc-meaning">${w.meaning}</div>
        <div class="vc-example">"${w.example}"</div>
        ${w.memory_tip ? `<div style="font-size:11px;color:var(--gold);margin-top:6px">💡 ${w.memory_tip}</div>` : ''}
        ${w.tamil_hint ? `<div style="font-size:11px;color:var(--ink3);margin-top:4px">${w.tamil_hint}</div>` : ''}
      </div>
      <div class="vc-actions">
        <button class="vc-btn" onclick="speak('${escapeAttr(w.word)}')">▶ Hear</button>
        <button class="vc-btn ${savedWords.includes(w.word) ? 'saved' : ''}" id="save-${i}" onclick="saveWord('${escapeAttr(w.word)}', ${i})">${savedWords.includes(w.word) ? '✓ Saved' : '+ Save'}</button>
      </div>
    </div>
  `).join('');

  // Add flip listeners
  document.querySelectorAll('.vocab-card').forEach(card => {
    card.addEventListener('click', (e) => {
      if (!e.target.classList.contains('vc-btn')) {
        card.classList.toggle('flipped');
      }
    });
  });
}

function saveWord(word, idx) {
  if (!savedWords.includes(word)) {
    savedWords.push(word);
    localStorage.setItem('speakup_saved_words', JSON.stringify(savedWords));
    const btn = document.getElementById('save-' + idx);
    if (btn) { btn.textContent = '✓ Saved'; btn.classList.add('saved'); }
    showToast('"' + word + '" saved!');
    renderSavedWords();
  }
}

function renderSavedWords() {
  const list = document.getElementById('saved-list');
  const title = document.getElementById('saved-title');
  if (savedWords.length === 0) {
    title.classList.add('hidden');
    list.innerHTML = '';
    return;
  }
  title.classList.remove('hidden');
  list.innerHTML = savedWords.map(w => `<span class="saved-word-tag">${w}</span>`).join('');
}

// ─── PROGRESS ─────────────────────────────────────────
function renderProgress() {
  document.getElementById('streak-count').textContent = progressData.streak || 0;

  const content = document.getElementById('progress-content');
  if (!content) return;

  const history = progressData.history || [];

  content.innerHTML = `
    <div class="progress-grid">
      <div class="stat-card">
        <div class="stat-num">${progressData.corrections || 0}</div>
        <div class="stat-label">Sentences corrected</div>
      </div>
      <div class="stat-card">
        <div class="stat-num">${progressData.dialogues || 0}</div>
        <div class="stat-label">Dialogues completed</div>
      </div>
      <div class="stat-card">
        <div class="stat-num">${progressData.speeches || 0}</div>
        <div class="stat-label">Speeches polished</div>
      </div>
      <div class="stat-card">
        <div class="stat-num">${progressData.vocabLearned || 0}</div>
        <div class="stat-label">Words learned</div>
      </div>
      <div class="stat-card">
        <div class="stat-num" style="color:var(--gold)">${progressData.streak || 0}</div>
        <div class="stat-label">Day streak 🔥</div>
      </div>
    </div>

    <div class="history-section">
      <h3>Recent activity</h3>
      ${history.length === 0
        ? `<div class="empty-state"><div class="empty-icon">✦</div>No activity yet.<br>Start by fixing a sentence or practising dialogue.</div>`
        : history.slice(0, 20).map(h => `
          <div class="history-item">
            <div class="history-text">
              <span style="font-size:11px;color:var(--ink3);text-transform:uppercase;letter-spacing:0.05em">${h.type}</span><br>
              ${h.input ? `<span>"${h.input.slice(0, 60)}${h.input.length > 60 ? '…' : ''}"</span>` : ''}
              ${h.corrected ? `<span> → <em>${h.corrected.slice(0, 60)}${h.corrected.length > 60 ? '…' : ''}</em></span>` : ''}
            </div>
            <div>
              <div class="history-score">${h.score}/10</div>
              <div style="font-size:11px;color:var(--ink3);margin-top:3px">${h.date}</div>
            </div>
          </div>`).join('')
      }
    </div>

    ${savedWords.length > 0 ? `
    <div class="history-section" style="margin-top:1.5rem">
      <h3>My saved words (${savedWords.length})</h3>
      <div class="saved-list">${savedWords.map(w=>`<span class="saved-word-tag">${w}</span>`).join('')}</div>
    </div>` : ''}

    <div style="margin-top:1.5rem">
      <button onclick="clearProgress()" style="font-size:12px;color:var(--ink3);background:none;border:1px solid var(--border);border-radius:var(--radius2);padding:6px 14px;cursor:pointer;font-family:'DM Sans',sans-serif">Reset all data</button>
    </div>
  `;
}

function clearProgress() {
  if (!confirm('Reset all progress data?')) return;
  progressData = { corrections: 0, dialogues: 0, speeches: 0, vocabLearned: 0, streak: 0, lastDate: '', history: [] };
  savedWords = [];
  localStorage.removeItem('speakup_progress');
  localStorage.removeItem('speakup_saved_words');
  renderProgress();
  showToast('Progress reset');
}

// ─── VOICE INPUT ──────────────────────────────────────
function toggleMic(inputId, btnId) {
  if (!('webkitSpeechRecognition' in window || 'SpeechRecognition' in window)) {
    showToast('Voice input not supported in this browser. Use Chrome.');
    return;
  }
  if (isRecording) {
    recognition && recognition.stop();
    return;
  }
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  recognition = new SR();
  recognition.continuous = false;
  recognition.interimResults = false;
  recognition.lang = 'en-US';
  isRecording = true;
  activeRecognitionTarget = inputId;
  document.getElementById(btnId).classList.add('recording');
  showToast('Listening… speak now');

  recognition.onresult = (e) => {
    const transcript = e.results[0][0].transcript;
    const ta = document.getElementById(inputId);
    if (ta) ta.value = (ta.value ? ta.value + ' ' : '') + transcript;
  };
  recognition.onend = () => {
    isRecording = false;
    document.getElementById(btnId).classList.remove('recording');
  };
  recognition.onerror = (e) => {
    isRecording = false;
    document.getElementById(btnId).classList.remove('recording');
    if (e.error !== 'no-speech') showToast('Mic error: ' + e.error);
  };
  recognition.start();
}

// ─── TEXT TO SPEECH ───────────────────────────────────
function speak(text) {
  if (!window.speechSynthesis) { showToast('Text-to-speech not supported'); return; }
  window.speechSynthesis.cancel();
  const utt = new SpeechSynthesisUtterance(text);
  utt.lang = 'en-US'; utt.rate = 0.92; utt.pitch = 1;
  const voices = window.speechSynthesis.getVoices();
  const enVoice = voices.find(v => v.lang.startsWith('en') && v.name.includes('Female'))
    || voices.find(v => v.lang.startsWith('en'));
  if (enVoice) utt.voice = enVoice;
  window.speechSynthesis.speak(utt);
}

// ─── UTILITIES ───────────────────────────────────────
function copyText(text) {
  navigator.clipboard.writeText(text).then(() => showToast('Copied!')).catch(() => {
    const ta = document.createElement('textarea');
    ta.value = text; document.body.appendChild(ta); ta.select();
    document.execCommand('copy'); document.body.removeChild(ta);
    showToast('Copied!');
  });
}

function escapeAttr(str) {
  return (str || '').replace(/'/g, "\\'").replace(/"/g, '&quot;').replace(/\n/g, ' ');
}

let toastTimer = null;
function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add('hidden'), 2800);
}

// Load saved words on start
renderSavedWords();
