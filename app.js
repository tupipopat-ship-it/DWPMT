/**
 * Dwij's Speed Typing App - Words Per Second (WPS) Engine
 */

// --- Speech Narrator for Spoken Words ("Spell [word]") ---
class SpeechNarrator {
  constructor() {
    this.enabled = true;
    this.synth = 'speechSynthesis' in window ? window.speechSynthesis : null;
    this.voice = null;
    this.isUnlocked = false;
    this.rate = 1.25; // Fast, crisp, and clear
    this.initVoices();
  }

  initVoices() {
    if (!this.synth) return;
    const pickVoice = () => {
      const voices = this.synth.getVoices();
      if (!voices || voices.length === 0) return;
      // Prefer clear natural English voices
      this.voice = voices.find(v => v.lang.startsWith('en') && (v.name.includes('Natural') || v.name.includes('Google') || v.name.includes('Jenny') || v.name.includes('Guy') || v.name.includes('David') || v.name.includes('Zira') || v.name.includes('Samantha') || v.name.includes('Desktop')))
                || voices.find(v => v.lang.startsWith('en'))
                || voices[0] || null;
    };

    pickVoice();
    if (this.synth.onvoiceschanged !== undefined) {
      this.synth.onvoiceschanged = pickVoice;
    }
  }

  unlock() {
    this.isUnlocked = true;
    if (this.synth && this.synth.paused) {
      this.synth.resume();
    }
  }

  setSpeed(speedVal) {
    this.rate = speedVal;
  }

  speakSpell(word, onStart, onEnd) {
    if (!this.enabled || !this.synth || !word) {
      if (onEnd) onEnd();
      return;
    }
    try {
      this.synth.cancel(); // Stop any pending speech
      if (this.synth.paused) {
        this.synth.resume();
      }

      // Voice prompt: ONLY spells the given word fast and clearly!
      const utterance = new SpeechSynthesisUtterance(`Spell ${word}`);
      
      // CRITICAL: Prevent Chromium/Edge Garbage Collection bug
      window._activeSpeechUtterance = utterance;

      if (!this.voice) {
        const voices = this.synth.getVoices();
        if (voices && voices.length > 0) {
          this.voice = voices.find(v => v.lang.startsWith('en')) || voices[0];
        }
      }
      if (this.voice) {
        utterance.voice = this.voice;
      }
      utterance.lang = 'en-US';
      utterance.rate = this.rate || 1.25; // Fast pace, completely audible & understandable
      utterance.pitch = 1.05; // Bright, crisp pitch
      utterance.volume = 1.0;

      utterance.onstart = () => {
        if (onStart) onStart();
      };
      utterance.onend = () => {
        window._activeSpeechUtterance = null;
        if (onEnd) onEnd();
      };
      utterance.onerror = (e) => {
        console.warn("Speech synthesis error event:", e);
        window._activeSpeechUtterance = null;
        if (onEnd) onEnd();
      };

      this.synth.speak(utterance);
    } catch (e) {
      console.warn("Speech error:", e);
      if (onEnd) onEnd();
    }
  }
}

// --- Audio Synthesizer (Zero External Dependencies) ---
class SoundEffects {
  constructor() {
    this.audioCtx = null;
    this.enabled = true;
    this.mode = 'mx_blue'; // 'mx_blue', 'thock', 'muted'
  }

  init() {
    if (!this.audioCtx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      this.audioCtx = new AudioContext();
    }
    if (this.audioCtx.state === 'suspended') {
      this.audioCtx.resume();
    }
  }

  playKeySound() {
    if (!this.enabled || this.mode === 'muted') return;
    try {
      this.init();
      const ctx = this.audioCtx;
      const t = ctx.currentTime;

      // Click snap (Cherry MX mechanical style)
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1400 + Math.random() * 300, t);
      osc.frequency.exponentialRampToValueAtTime(300, t + 0.035);

      gain.gain.setValueAtTime(0.2, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.035);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(t);
      osc.stop(t + 0.04);

      // Noise component for bottom-out thock
      const bufferSize = ctx.sampleRate * 0.02;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.3));
      }

      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.08, t);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 0.02);

      noise.connect(noiseGain);
      noiseGain.connect(ctx.destination);
      noise.start(t);
    } catch (e) {
      // Audio fallback
    }
  }

  playSuccessChime(wps) {
    if (!this.enabled || this.mode === 'muted') return;
    try {
      this.init();
      const ctx = this.audioCtx;
      const t = ctx.currentTime;

      const baseFreq = wps >= 2.0 ? 880 : wps >= 1.2 ? 659.25 : 523.25; // A5, E5, C5
      [0, 0.08].forEach((delay, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(baseFreq * (idx === 0 ? 1 : 1.25), t + delay);

        gain.gain.setValueAtTime(0.25, t + delay);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + delay + 0.3);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t + delay);
        osc.stop(t + delay + 0.35);
      });
    } catch (e) {}
  }

  playErrorSound() {
    if (!this.enabled || this.mode === 'muted') return;
    try {
      this.init();
      const ctx = this.audioCtx;
      const t = ctx.currentTime;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(140, t);
      osc.frequency.linearRampToValueAtTime(80, t + 0.06);

      gain.gain.setValueAtTime(0.15, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.07);
    } catch (e) {}
  }
}

// --- Word Repositories ---
const WORD_BANKS = {
  common: [
    "time", "year", "people", "way", "day", "man", "thing", "woman", "life", "child",
    "world", "school", "state", "family", "student", "group", "country", "problem", "hand", "part",
    "place", "case", "week", "company", "system", "program", "question", "work", "government", "number",
    "night", "point", "home", "water", "room", "mother", "area", "money", "story", "fact",
    "month", "lot", "right", "study", "book", "eye", "job", "word", "business", "issue",
    "side", "kind", "head", "house", "service", "friend", "father", "power", "hour", "game",
    "line", "end", "member", "law", "car", "city", "community", "name", "president", "team",
    "minute", "idea", "kid", "body", "information", "back", "parent", "face", "others", "level",
    "office", "door", "health", "person", "art", "war", "history", "party", "result", "change"
  ],
  medium: [
    "velocity", "keyboard", "lightning", "quantum", "gravity", "horizon", "frequency", "absolute",
    "balance", "capture", "dynamic", "element", "fortune", "glimmer", "harmony", "infinite",
    "journey", "kinetic", "luminary", "miracle", "network", "optimal", "pioneer", "radiant",
    "stellar", "triumph", "unified", "vibrant", "whisper", "zenith", "crystal", "diamond",
    "eclipse", "feather", "glacier", "illusion", "jupiter", "matrix", "nebula", "odyssey",
    "phoenix", "quasar", "reactor", "spectrum", "tempest", "universe", "vortex", "wildfire"
  ],
  advanced: [
    "juxtaposition", "metamorphosis", "idiosyncrasy", "ubiquitous", "quintessential", "kaleidoscope",
    "serendipity", "perspicacious", "resilience", "effervescent", "magnanimous", "ineffable",
    "labyrinthine", "mellifluous", "ephemeral", "cacophony", "grandiloquent", "fastidious",
    "verisimilitude", "supercalifragilistic", "anachronism", "circumlocution", "equanimity"
  ],
  tech: [
    "algorithm", "function", "variable", "database", "interface", "compiler", "framework", "asynchronous",
    "bandwidth", "callback", "component", "deployment", "encryption", "frontend", "gateway", "hardware",
    "iteration", "javascript", "kubernetes", "localhost", "middleware", "namespace", "optimizer", "protocol",
    "query", "recursion", "stacktrace", "terminal", "undefined", "virtual", "websocket", "zipfile"
  ],
  custom: []
};

// --- Application Core State ---
class SpeedTypingApp {
  constructor() {
    this.sfx = new SoundEffects();
    this.narrator = new SpeechNarrator();
    this.category = 'common';
    this.mode = 'burst'; // 'burst', 'sprint30', 'sprint60', 'endless'
    this.hasUserInteracted = false;
    
    this.currentWord = "";
    this.wordStartTime = null;
    this.sessionStartTime = null;
    this.isSessionActive = false;
    
    // Stats tracking
    this.totalTypedWords = 0;
    this.totalCorrectWords = 0;
    this.totalKeystrokes = 0;
    this.totalErrors = 0;
    this.streak = 0;
    this.peakWpm = 0;
    this.peakWord = "";
    this.recentWpmList = [];
    this.history = [];
    
    // Timer state for sprint modes
    this.timerDuration = 30;
    this.timerRemaining = 30;
    this.timerInterval = null;
    
    this.cacheElements();
    this.bindEvents();
    this.initCustomWords();
    this.nextWord();
  }

  cacheElements() {
    this.elTargetWordDisplay = document.getElementById('targetWordDisplay');
    this.elTypingInput = document.getElementById('typingInput');
    this.elCurrentWordWpm = document.getElementById('currentWordWpm');
    this.elLastWordWpm = document.getElementById('lastWordWpm');
    this.elLastWordTime = document.getElementById('lastWordTime');
    this.elAvgWpm = document.getElementById('avgWpm');
    this.elAvgWpsDisplay = document.getElementById('avgWpsDisplay');
    this.elBestWpm = document.getElementById('bestWpm');
    this.elBestWordName = document.getElementById('bestWordName');
    this.elAnimalCard = document.getElementById('animalCard');
    this.elAnimalEmoji = document.getElementById('animalEmoji');
    this.elAnimalName = document.getElementById('animalName');
    this.elAnimalQuote = document.getElementById('animalQuote');
    this.elAnimalTierBadge = document.getElementById('animalTierBadge');
    this.elStreak = document.getElementById('streakCounter');
    this.elAccuracy = document.getElementById('accuracyDisplay');
    this.elSpeedBar = document.getElementById('speedBar');
    this.elWordCard = document.getElementById('wordCard');
    this.elSpeedRatingBadge = document.getElementById('speedRatingBadge');
    this.elFeedbackToast = document.getElementById('feedbackToast');
    this.elFbIcon = document.getElementById('fbIcon');
    this.elFbMsg = document.getElementById('fbMsg');
    this.elHistoryTableBody = document.getElementById('historyTableBody');
    this.elTimerBox = document.getElementById('timerBox');
    this.elTimerValue = document.getElementById('timerValue');
    this.elSoundToggleBtn = document.getElementById('soundToggleBtn');
    this.elSoundIcon = document.getElementById('soundIcon');
    this.elSoundLabel = document.getElementById('soundLabel');
    this.elVoiceToggleBtn = document.getElementById('voiceToggleBtn');
    this.elVoiceIcon = document.getElementById('voiceIcon');
    this.elVoiceLabel = document.getElementById('voiceLabel');
    this.elVoiceSpeedBtn = document.getElementById('voiceSpeedBtn');
    this.elVoiceSpeedLabel = document.getElementById('voiceSpeedLabel');
    this.elSpeakWordBtn = document.getElementById('speakWordBtn');
    this.elSpeechPromptText = document.getElementById('speechPromptText');
    this.elSpeakIcon = document.getElementById('speakIcon');
    this.elCustomDrawer = document.getElementById('customDrawer');
    this.elCustomWordsInput = document.getElementById('customWordsInput');
    this.elSaveCustomWordsBtn = document.getElementById('saveCustomWordsBtn');
    this.elLoadPresetWordsBtn = document.getElementById('loadPresetWordsBtn');
    this.elCloseDrawerBtn = document.getElementById('closeDrawerBtn');
    this.elClearHistoryBtn = document.getElementById('clearHistoryBtn');
    this.elSkipBtn = document.getElementById('skipBtn');
    this.elRestartBtn = document.getElementById('restartBtn');
    this.modeButtons = document.querySelectorAll('.mode-btn');
    this.pillButtons = document.querySelectorAll('.pill');

    // Visual Keyboard caching
    this.kbKeys = document.querySelectorAll('.kb-key');
    this.kbKeyMap = {};
    this.kbKeys.forEach(btn => {
      const k = btn.dataset.key.toLowerCase();
      this.kbKeyMap[k] = btn;
    });
  }

  bindEvents() {
    // Input typing handlers
    this.elTypingInput.addEventListener('input', (e) => this.handleInput(e));
    this.elTypingInput.addEventListener('keydown', (e) => this.handleKeyDown(e));

    // Focus restore when clicking card
    this.elWordCard.addEventListener('click', () => this.elTypingInput.focus());

    // Category buttons
    this.pillButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        this.pillButtons.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const cat = btn.dataset.category;
        if (cat === 'custom') {
          this.elCustomDrawer.style.display = 'block';
        } else {
          this.elCustomDrawer.style.display = 'none';
          this.category = cat;
          this.nextWord();
        }
      });
    });

    // Mode buttons
    this.modeButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        this.modeButtons.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.setMode(btn.dataset.mode);
      });
    });

    // Audio toggle
    this.elSoundToggleBtn.addEventListener('click', () => {
      if (this.sfx.mode === 'mx_blue') {
        this.sfx.mode = 'muted';
        this.elSoundIcon.textContent = '🔇';
        this.elSoundLabel.textContent = 'Muted';
      } else {
        this.sfx.mode = 'mx_blue';
        this.elSoundIcon.textContent = '🔊';
        this.elSoundLabel.textContent = 'Cherry MX Blue';
      }
    });

    // Voice narration toggle (Spell [word])
    this.elVoiceToggleBtn.addEventListener('click', () => {
      this.narrator.enabled = !this.narrator.enabled;
      if (this.narrator.enabled) {
        this.elVoiceIcon.textContent = '🗣️';
        this.elVoiceLabel.textContent = 'Voice: ON';
        this.speakCurrentWord();
      } else {
        this.elVoiceIcon.textContent = '🔇';
        this.elVoiceLabel.textContent = 'Voice: OFF';
        if (this.narrator.synth) this.narrator.synth.cancel();
        this.setSpeakingUI(false);
      }
      this.elTypingInput.focus();
    });

    // Voice speed toggle (Fast, Turbo, Normal)
    if (this.elVoiceSpeedBtn) {
      const speeds = [
        { label: '1.25x Fast', val: 1.25 },
        { label: '1.4x Turbo', val: 1.4 },
        { label: '1.0x Normal', val: 1.0 }
      ];
      let speedIdx = 0;
      this.elVoiceSpeedBtn.addEventListener('click', () => {
        speedIdx = (speedIdx + 1) % speeds.length;
        const s = speeds[speedIdx];
        this.narrator.setSpeed(s.val);
        if (this.elVoiceSpeedLabel) this.elVoiceSpeedLabel.textContent = s.label;
        this.speakCurrentWord();
        this.elTypingInput.focus();
      });
    }

    // Click to hear "Spell [word]" again
    this.elSpeakWordBtn.addEventListener('click', () => {
      this.speakCurrentWord();
      this.elTypingInput.focus();
    });

    // Custom drawer buttons
    this.elSaveCustomWordsBtn.addEventListener('click', () => this.saveCustomWords());
    this.elLoadPresetWordsBtn.addEventListener('click', () => this.resetCustomWords());
    this.elCloseDrawerBtn.addEventListener('click', () => {
      this.elCustomDrawer.style.display = 'none';
      if (this.category === 'custom' && WORD_BANKS.custom.length === 0) {
        document.querySelector('[data-category="common"]').click();
      }
    });

    // Controls
    this.elSkipBtn.addEventListener('click', () => this.skipWord());
    this.elRestartBtn.addEventListener('click', () => this.resetSession());
    this.elClearHistoryBtn.addEventListener('click', () => this.clearHistory());

    // Visual Keyboard On-Click Support
    this.kbKeys.forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const key = btn.dataset.key;
        if (key === 'backspace') {
          this.elTypingInput.value = this.elTypingInput.value.slice(0, -1);
        } else if (key === 'enter') {
          const ev = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true });
          this.elTypingInput.dispatchEvent(ev);
        } else {
          this.elTypingInput.value += key;
        }
        this.handleInput();
        this.flashVisualKey(key, 'key-pressed', 120);
        this.elTypingInput.focus();
      });
    });

    // Global keyboard shortcuts and Visual Keyboard keydown/keyup lighting
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      const el = this.kbKeyMap[k];
      if (el) el.classList.add('key-pressed');

      if (e.key === 'Escape') {
        e.preventDefault();
        this.skipWord();
      } else if (e.key === 'Control' || e.key === 'Alt') {
        // Press Ctrl or Alt to replay "Spell [word]"
        this.speakCurrentWord();
      } else if (e.key === 'Tab') {
        // Tab + Enter resets session
        this.tabPressed = true;
      }
    });

    window.addEventListener('keyup', (e) => {
      const k = e.key.toLowerCase();
      const el = this.kbKeyMap[k];
      if (el) el.classList.remove('key-pressed');
    });

    // Auto-unlock audio and voice narration on first user interaction
    const unlockAndSpeak = () => {
      if (!this.hasUserInteracted) {
        this.hasUserInteracted = true;
        this.narrator.unlock();
        this.sfx.init();
        this.speakCurrentWord();
      }
    };
    window.addEventListener('pointerdown', unlockAndSpeak);
    window.addEventListener('keydown', unlockAndSpeak);
  }

  setMode(mode) {
    this.mode = mode;
    this.resetSession();

    if (mode === 'sprint30') {
      this.timerDuration = 30;
      this.elTimerBox.style.display = 'flex';
      this.elTimerValue.textContent = '30.0s';
    } else if (mode === 'sprint60') {
      this.timerDuration = 60;
      this.elTimerBox.style.display = 'flex';
      this.elTimerValue.textContent = '60.0s';
    } else {
      this.elTimerBox.style.display = 'none';
    }
    this.elTypingInput.focus();
  }

  initCustomWords() {
    const saved = localStorage.getItem('dwij_custom_words');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          WORD_BANKS.custom = parsed;
          this.elCustomWordsInput.value = parsed.join(', ');
        }
      } catch (e) {}
    }
  }

  saveCustomWords() {
    const raw = this.elCustomWordsInput.value;
    const words = raw.split(/[\s,;\n]+/)
      .map(w => w.trim().toLowerCase())
      .filter(w => w.length > 0 && /^[a-z0-9_-]+$/i.test(w));

    if (words.length === 0) {
      alert("Please enter at least one valid word!");
      return;
    }

    WORD_BANKS.custom = words;
    localStorage.setItem('dwij_custom_words', JSON.stringify(words));
    this.category = 'custom';
    this.elCustomDrawer.style.display = 'none';
    this.showToast('Custom Words Loaded', `Loaded ${words.length} custom words! Ready!`, '⚡', 'burst-flash');
    this.nextWord();
  }

  resetCustomWords() {
    this.elCustomWordsInput.value = "velocity, quantum, algorithm, lightning, reflex, cybernetic";
    this.saveCustomWords();
  }

  getRandomWord() {
    const bank = WORD_BANKS[this.category] || WORD_BANKS.common;
    if (bank.length === 0) return "practice";
    let candidate = bank[Math.floor(Math.random() * bank.length)];
    // Avoid identical repeat
    if (candidate === this.currentWord && bank.length > 1) {
      return this.getRandomWord();
    }
    return candidate;
  }

  nextWord() {
    this.currentWord = this.getRandomWord();
    this.wordStartTime = null;
    this.elTypingInput.value = "";
    this.elTypingInput.classList.remove('error');
    this.renderTargetWord("");
    this.updateLiveWpm(0);
    this.updateKeyHint("");
    this.elSpeedRatingBadge.textContent = "READY TO TYPE";
    this.elSpeedRatingBadge.className = "word-prompt-badge";

    // Update speech button text and announce "Spell [word]"
    if (this.elSpeechPromptText) {
      this.elSpeechPromptText.textContent = `Spell "${this.currentWord}"`;
    }
    this.speakCurrentWord();
  }

  updateKeyHint(typed) {
    if (!this.kbKeys) return;
    // Clear previous hints
    this.kbKeys.forEach(k => k.classList.remove('key-next-hint'));

    if (!this.currentWord) return;

    if (typed.length < this.currentWord.length) {
      const nextChar = this.currentWord[typed.length].toLowerCase();
      const targetBtn = this.kbKeyMap[nextChar];
      if (targetBtn) {
        targetBtn.classList.add('key-next-hint');
      }
    } else if (typed === this.currentWord) {
      // Suggest Space or Enter
      const enterBtn = this.kbKeyMap['enter'];
      const spaceBtn = this.kbKeyMap[' '];
      if (enterBtn) enterBtn.classList.add('key-next-hint');
      if (spaceBtn) spaceBtn.classList.add('key-next-hint');
    }
  }

  flashVisualKey(char, cls, duration = 150) {
    if (!char) return;
    const btn = this.kbKeyMap[char.toLowerCase()];
    if (btn) {
      btn.classList.add(cls);
      setTimeout(() => btn.classList.remove(cls), duration);
    }
  }

  speakCurrentWord() {
    if (!this.currentWord) return;
    this.hasUserInteracted = true;
    this.narrator.unlock();
    this.narrator.speakSpell(
      this.currentWord,
      () => this.setSpeakingUI(true),
      () => this.setSpeakingUI(false)
    );
  }

  setSpeakingUI(isSpeaking) {
    if (this.elSpeakWordBtn) {
      if (isSpeaking) {
        this.elSpeakWordBtn.classList.add('speaking');
        if (this.elSpeakIcon) this.elSpeakIcon.textContent = '🔊';
      } else {
        this.elSpeakWordBtn.classList.remove('speaking');
        if (this.elSpeakIcon) this.elSpeakIcon.textContent = '🔉';
      }
    }
  }

  renderTargetWord(typed) {
    const target = this.currentWord;
    let html = "";
    let hasMistake = false;

    for (let i = 0; i < target.length; i++) {
      const char = target[i];
      if (i < typed.length) {
        if (typed[i] === char && !hasMistake) {
          html += `<span class="char correct">${char}</span>`;
        } else {
          hasMistake = true;
          html += `<span class="char wrong">${char}</span>`;
        }
      } else if (i === typed.length && !hasMistake) {
        html += `<span class="char next-char">${char}</span>`;
      } else {
        html += `<span class="char">${char}</span>`;
      }
    }

    this.elTargetWordDisplay.innerHTML = html;
  }

  handleKeyDown(e) {
    if (e.key === ' ' || e.key === 'Enter') {
      const typed = this.elTypingInput.value.trim();
      if (typed === this.currentWord) {
        e.preventDefault();
        this.completeWord();
      } else if (typed.length > 0) {
        // Punish incomplete submit
        this.sfx.playErrorSound();
        this.totalErrors++;
        this.streak = 0;
        this.updateStreakDisplay();
      }
    }
  }

  handleInput(e) {
    const typed = this.elTypingInput.value;
    const now = performance.now();

    // Sound effect on keypress
    this.sfx.playKeySound();
    this.totalKeystrokes++;

    // Start timer on first character typed for this word
    if (!this.wordStartTime && typed.length > 0) {
      this.wordStartTime = now;
      if (!this.isSessionActive) {
        this.startSession();
      }
    }

    // Auto-complete if matching length
    if (typed === this.currentWord) {
      this.completeWord();
      return;
    }

    // Live character validation
    const lastChar = typed[typed.length - 1];
    if (this.currentWord.startsWith(typed)) {
      this.elTypingInput.classList.remove('error');
      if (lastChar) this.flashVisualKey(lastChar, 'key-correct', 140);
    } else {
      this.elTypingInput.classList.add('error');
      this.sfx.playErrorSound();
      if (lastChar) this.flashVisualKey(lastChar, 'key-wrong', 220);
      this.totalErrors++;
      this.streak = 0;
      this.updateStreakDisplay();
    }

    this.renderTargetWord(typed);
    this.updateKeyHint(typed);

    // Calculate live instant WPM
    if (this.wordStartTime && typed.length > 0) {
      const elapsedSec = (now - this.wordStartTime) / 1000;
      if (elapsedSec > 0.05) {
        // Estimated WPM based on current word progress
        const fractionCompleted = typed.length / this.currentWord.length;
        const liveEstimatedWpm = Math.round((fractionCompleted / elapsedSec) * 60);
        this.updateLiveWpm(liveEstimatedWpm);
      }
    }
  }

  startSession() {
    this.isSessionActive = true;
    this.sessionStartTime = performance.now();

    if (this.mode.startsWith('sprint')) {
      this.timerRemaining = this.timerDuration;
      clearInterval(this.timerInterval);
      this.timerInterval = setInterval(() => {
        this.timerRemaining -= 0.1;
        if (this.timerRemaining <= 0) {
          this.timerRemaining = 0;
          this.endSprintSession();
        }
        this.elTimerValue.textContent = this.timerRemaining.toFixed(1) + 's';
      }, 100);
    }
  }

  getSpeedAnimal(wpm) {
    if (wpm >= 150) {
      return {
        name: "Peregrine Falcon",
        short: "Falcon",
        emoji: "🦅",
        voicePhrase: "You are a Peregrine Falcon",
        quote: "Supersonic diving speed!",
        cls: "falcon",
        tagCls: "tag-god"
      };
    } else if (wpm >= 110) {
      return {
        name: "Cheetah",
        short: "Cheetah",
        emoji: "🐆",
        voicePhrase: "You are a Cheetah",
        quote: "Blazing fast sprint reflexes!",
        cls: "cheetah",
        tagCls: "tag-cheetah"
      };
    } else if (wpm >= 80) {
      return {
        name: "Horse",
        short: "Horse",
        emoji: "🐎",
        voicePhrase: "You are a Horse",
        quote: "Galloping with great power!",
        cls: "horse",
        tagCls: "tag-fast"
      };
    } else if (wpm >= 50) {
      return {
        name: "Rabbit",
        short: "Rabbit",
        emoji: "🐇",
        voicePhrase: "You are a Rabbit",
        quote: "Quick and nimble hopper!",
        cls: "rabbit",
        tagCls: "tag-normal"
      };
    } else if (wpm >= 30) {
      return {
        name: "Turtle",
        short: "Turtle",
        emoji: "🐢",
        voicePhrase: "You are a Turtle",
        quote: "Slow and steady pace.",
        cls: "turtle",
        tagCls: "tag-slow"
      };
    } else {
      return {
        name: "Sloth",
        short: "Sloth",
        emoji: "🦥",
        voicePhrase: "You are a Sloth",
        quote: "Chill and taking it easy.",
        cls: "sloth",
        tagCls: "tag-sloth"
      };
    }
  }

  updateAnimalCard(animal) {
    if (!this.elAnimalCard) return;
    this.elAnimalEmoji.textContent = animal.emoji;
    this.elAnimalName.textContent = animal.name;
    this.elAnimalQuote.textContent = animal.quote;
    this.elAnimalTierBadge.textContent = animal.short.toUpperCase();
    this.elAnimalCard.className = `stat-card animal-card ${animal.cls}`;
  }

  completeWord() {
    const now = performance.now();
    const elapsedMs = Math.max(now - (this.wordStartTime || (now - 500)), 40);
    const elapsedSec = elapsedMs / 1000;

    // Standard Words Per Minute (WPM) & Words Per Second (WPS) Calculation:
    const burstWps = 1 / elapsedSec;
    const burstWpm = Math.round(burstWps * 60);
    const animal = this.getSpeedAnimal(burstWpm);

    this.totalTypedWords++;
    this.totalCorrectWords++;
    this.streak++;
    this.recentWpmList.push(burstWpm);

    // Peak speed update (WPM)
    if (burstWpm > this.peakWpm) {
      this.peakWpm = burstWpm;
      this.peakWord = this.currentWord;
      this.elBestWpm.textContent = burstWpm;
      this.elBestWordName.textContent = `"${this.currentWord}" (${elapsedMs.toFixed(0)}ms)`;
    }

    // Update displays
    this.updateStreakDisplay();
    this.elLastWordWpm.textContent = burstWpm;
    this.elLastWordTime.textContent = `${elapsedMs.toFixed(0)} ms (${burstWps.toFixed(2)} WPS)`;
    this.updateAverageWpm();

    // Update Speed Animal card
    this.updateAnimalCard(animal);

    // Sound effect & visual feedback
    this.sfx.playSuccessChime(burstWps);
    this.showWordCompletionFeedback(burstWpm, elapsedMs, animal);

    // Add to history with Speed Animal tag
    this.addHistoryRow(this.currentWord, elapsedMs, burstWpm, burstWps, animal);

    // Select next word
    this.currentWord = this.getRandomWord();
    this.wordStartTime = null;
    this.elTypingInput.value = "";
    this.elTypingInput.classList.remove('error');
    this.renderTargetWord("");
    this.updateLiveWpm(0);
    this.updateKeyHint("");

    // Update speech button text
    if (this.elSpeechPromptText) {
      this.elSpeechPromptText.textContent = `Spell "${this.currentWord}"`;
    }

    // ONLY spell the given word fast and clearly: "Spell [word]"
    this.speakCurrentWord();
  }

  showWordCompletionFeedback(wpm, ms, animal) {
    this.elSpeedRatingBadge.textContent = `${animal.emoji} ${animal.name.toUpperCase()} • ${wpm} WPM`;
    this.elSpeedRatingBadge.className = `word-prompt-badge ${animal.cls}`;

    const flashCls = animal.cls === 'falcon' || animal.cls === 'cheetah' ? 'god-flash' : 'burst-flash';
    this.showToast(
      `${animal.emoji} ${animal.name}: ${wpm} WPM`,
      `Completed in ${ms.toFixed(0)}ms • ${animal.quote}`,
      animal.emoji,
      flashCls
    );
  }

  updateLiveWpm(wpm) {
    const val = Math.min(Math.round(wpm), 999);
    if (this.elCurrentWordWpm) {
      this.elCurrentWordWpm.textContent = val;
    }

    // Bar percentage (scaled 0 to 160 WPM as 100%)
    const pct = Math.min(Math.round((val / 160) * 100), 100);
    if (this.elSpeedBar) {
      this.elSpeedBar.style.width = `${pct}%`;
    }
  }

  updateAverageWpm() {
    if (this.recentWpmList.length === 0) return;
    const sum = this.recentWpmList.reduce((a, b) => a + b, 0);
    const avgWpm = Math.round(sum / this.recentWpmList.length);
    const avgWps = (avgWpm / 60).toFixed(2);
    if (this.elAvgWpm) {
      this.elAvgWpm.textContent = avgWpm;
    }
    if (this.elAvgWpsDisplay) {
      this.elAvgWpsDisplay.textContent = `= ${avgWps} WPS`;
    }
  }

  updateStreakDisplay() {
    this.elStreak.textContent = this.streak;
    const totalAttempts = this.totalKeystrokes;
    const accuracy = totalAttempts > 0
      ? Math.max(Math.round(((totalAttempts - this.totalErrors) / totalAttempts) * 100), 0)
      : 100;
    this.elAccuracy.textContent = `${accuracy}% Accuracy`;
  }

  showToast(title, msg, icon = '⚡', cls = 'burst-flash') {
    this.elFbIcon.textContent = icon;
    this.elFbMsg.innerHTML = `<strong>${title}</strong> — ${msg}`;
    this.elFeedbackToast.className = `feedback-toast ${cls}`;
  }

  addHistoryRow(word, ms, wpm, wps, animal) {
    const emptyRow = this.elHistoryTableBody.querySelector('.empty-row');
    if (emptyRow) emptyRow.remove();

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${this.totalCorrectWords}</td>
      <td style="color:#fff; font-weight:700;">${word}</td>
      <td>${word.length}</td>
      <td>${ms.toFixed(0)} ms</td>
      <td style="color:var(--accent-cyan); font-weight:700;">${wpm} WPM</td>
      <td style="color:var(--text-dim);">${wps.toFixed(2)} WPS</td>
      <td><span class="wps-tag ${animal.tagCls}">${animal.emoji} ${animal.name}</span></td>
    `;

    this.elHistoryTableBody.insertBefore(tr, this.elHistoryTableBody.firstChild);

    // Limit history display to top 30
    if (this.elHistoryTableBody.children.length > 30) {
      this.elHistoryTableBody.lastChild.remove();
    }
  }

  skipWord() {
    this.streak = 0;
    this.updateStreakDisplay();
    this.showToast('Skipped Word', `Skipped "${this.currentWord}". Streak reset!`, '⏩', '');
    this.nextWord();
  }

  resetSession() {
    clearInterval(this.timerInterval);
    this.isSessionActive = false;
    this.wordStartTime = null;
    this.sessionStartTime = null;
    this.streak = 0;
    this.updateStreakDisplay();
    this.updateLiveWpm(0);
    this.updateKeyHint("");
    this.nextWord();
  }

  endSprintSession() {
    clearInterval(this.timerInterval);
    this.isSessionActive = false;
    const totalWords = this.totalCorrectWords;
    const avgWpm = this.recentWpmList.length > 0 
      ? Math.round(this.recentWpmList.reduce((a, b) => a + b, 0) / this.recentWpmList.length)
      : 0;
    const avgWps = (avgWpm / 60).toFixed(2);
    
    alert(`🏁 Time's Up!\n\nSprint Finished:\n• Completed: ${totalWords} words\n• Average Speed: ${avgWpm} WPM (${avgWps} WPS)\n• Peak Speed: ${this.peakWpm} WPM\n• Best Word: "${this.peakWord}"`);
    this.resetSession();
  }

  clearHistory() {
    this.recentWpmList = [];
    this.peakWpm = 0;
    this.peakWord = "";
    this.totalTypedWords = 0;
    this.totalCorrectWords = 0;
    this.totalKeystrokes = 0;
    this.totalErrors = 0;
    this.streak = 0;
    if (this.elCurrentWordWpm) this.elCurrentWordWpm.textContent = "0";
    if (this.elLastWordWpm) this.elLastWordWpm.textContent = "0";
    if (this.elLastWordTime) this.elLastWordTime.textContent = "0 ms / word";
    if (this.elAvgWpm) this.elAvgWpm.textContent = "0";
    if (this.elAvgWpsDisplay) this.elAvgWpsDisplay.textContent = "= 0.00 WPS";
    if (this.elBestWpm) this.elBestWpm.textContent = "0";
    if (this.elBestWordName) this.elBestWordName.textContent = "None yet";
    this.updateStreakDisplay();
    this.elHistoryTableBody.innerHTML = `
      <tr class="empty-row">
        <td colspan="7">No words completed yet. Start typing above!</td>
      </tr>
    `;
    this.showToast('Reset Complete', 'History and records cleared.', '🧹', '');
  }
}

// Initialize on DOM Ready
document.addEventListener('DOMContentLoaded', () => {
  window.dwijTypingApp = new SpeedTypingApp();
});
