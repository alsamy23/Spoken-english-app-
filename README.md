# SpeakUp — AI Spoken English Coach 🎙️

A powerful, free, browser-based English learning app powered by Claude AI. Speak or type in **any language** and get instant corrections, fluent rewrites, dialogue practice, and polished speeches.

![SpeakUp App](https://img.shields.io/badge/Built%20with-Claude%20AI-orange) ![License](https://img.shields.io/badge/license-MIT-green) ![No Backend](https://img.shields.io/badge/backend-none-blue)

## ✨ Features

### 1. Grammar Fix
- Type or speak in **any language** (Tamil, Hindi, Telugu, Arabic, French, etc.) or broken English
- Instant detection of language + intent
- Fluent corrected English in your chosen style (casual / formal / business / academic)
- Grammar score + fluency score
- Step-by-step grammar rule explanation
- Pronunciation tips
- Alternative phrases

### 2. Dialogue Practice
- 8 real-world scenarios: job interview, restaurant, doctor, business meeting, shopping, college admission, and more
- Full back-and-forth AI conversation
- **Inline corrections** after every reply you send
- Live grammar score tracked per session
- Helpful hints after each coach message

### 3. Stage Speech
- Paste rough notes or key points (any language)
- Get a fully polished, natural-sounding speech
- Speech types: motivational, pitch, TED talk, farewell, debate, wedding toast, storytelling
- Delivery tips, power phrases, opening hooks, structural breakdown
- "Avoid these filler words" guidance

### 4. Vocab Builder
- Topic-based word sets: Daily Life, Business, Travel, Emotions, Technology, Food, Idioms
- Flip-card interaction with phonetics, meaning, example sentence
- Memory tips + Tamil/native language hints
- Text-to-speech for every word
- Save words for later review

### 5. Progress Tracker
- Count of corrections, dialogues, speeches, vocab words
- Day streak tracker 🔥
- Full history of recent activity with scores
- Saved word bank

---

## 🚀 Getting Started

### Option A: Use directly (no server needed)
Just open `index.html` in your browser. That's it.

### Option B: Deploy to GitHub Pages
1. Fork or clone this repo
2. Go to **Settings → Pages → Source: Deploy from branch → main / root**
3. Your app will be live at `https://yourusername.github.io/spoken-english-coach/`

### Option C: Deploy to Netlify (recommended)
1. Drag and drop the project folder onto [netlify.com/drop](https://app.netlify.com/drop)
2. Get a live URL in seconds, free forever

---

## 🔑 API Key Setup

This app uses the [Anthropic Claude API](https://console.anthropic.com).

1. Sign up at [console.anthropic.com](https://console.anthropic.com)
2. Create an API key
3. Paste it into the app on first launch

**Your key is stored only in your browser's localStorage — never sent to any server except Anthropic directly.**

---

## 📁 Project Structure

```
spoken-english-coach/
├── index.html          # Main HTML shell
├── css/
│   └── style.css       # All styles (warm editorial design)
├── js/
│   └── app.js          # All app logic + Claude API calls
└── README.md
```

**No npm, no build step, no backend, no dependencies.** Pure HTML + CSS + JS.

---

## 🌐 Supported Input Languages

Auto-detect or manually select: Tamil, Hindi, Telugu, Malayalam, Kannada, Bengali, Marathi, Punjabi, Arabic, French, Spanish, Portuguese, Chinese, Japanese, Korean, German, Russian — and any other language Claude understands.

---

## 📱 Mobile Support

Fully responsive. Works on phone browsers (Chrome for Android, Safari iOS). Voice input works on Chrome.

---

## 🔧 Customization

To add more scenarios to Dialogue, edit the `scenario-grid` section in `index.html`.

To change the Claude model, update `claude-sonnet-4-20250514` in `js/app.js` → `callClaude()`.

---

## 📄 License

MIT — free to use, modify, and deploy.

---

## 🙏 Built With

- [Anthropic Claude](https://anthropic.com) — AI engine
- [Fraunces](https://fonts.google.com/specimen/Fraunces) + [DM Sans](https://fonts.google.com/specimen/DM+Sans) — Typography
- Web Speech API — Voice input + Text-to-speech
- Zero dependencies, zero frameworks, zero build tools
