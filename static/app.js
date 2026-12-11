const STORAGE_KEY = "serene_wellness_chat_v1";
const LANG_KEY = "serene_wellness_lang_v1";

const LANG_BCP47 = {
    Auto: "en-IN",
    English: "en-US",
    Hindi: "hi-IN",
    Kannada: "kn-IN",
    Tamil: "ta-IN",
    Telugu: "te-IN",
    Spanish: "es-ES",
    French: "fr-FR"
};

const chatbox = document.getElementById("chatbox");
const chatForm = document.getElementById("chatForm");
const messageInput = document.getElementById("messageInput");
const sendBtn = document.getElementById("sendBtn");
const micBtn = document.getElementById("micBtn");
const languageSelect = document.getElementById("languageSelect");
const ttsToggleBtn = document.getElementById("ttsToggleBtn");
const downloadBtn = document.getElementById("downloadBtn");
const clearBtn = document.getElementById("clearBtn");
const quickPrompts = document.getElementById("quickPrompts");
const helplineBtn = document.getElementById("helplineBtn");
const helplineModal = document.getElementById("helplineModal");
const closeModalBtn = document.getElementById("closeModalBtn");

let chatHistory = [];
let ttsEnabled = false;
let isSending = false;
let recognition = null;

function formatTime(isoString) {
    const date = isoString ? new Date(isoString) : new Date();
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function escapeHtml(text) {
    const div = document.createElement("div");
    div.textContent = text;
    return div.innerHTML;
}

function formatBotText(text) {
    const escaped = escapeHtml(text);
    return escaped
        .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
        .replace(/\n/g, "<br>");
}

function scrollToBottom() {
    chatbox.scrollTop = chatbox.scrollHeight;
}

function saveHistory() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(chatHistory));
    } catch (err) {
        console.warn("Unable to save chat history:", err);
    }
}

function renderMessage(entry) {
    const row = document.createElement("div");
    row.className = `msg-row ${entry.role}`;

    const bubble = document.createElement("div");
    bubble.className = "bubble";
    if (entry.role === "model") {
        bubble.innerHTML = formatBotText(entry.text);
    } else {
        bubble.textContent = entry.text;
    }

    const meta = document.createElement("div");
    meta.className = "msg-meta";
    meta.textContent = `${entry.role === "user" ? "You" : "Serene"} • ${formatTime(entry.time)}`;

    row.appendChild(bubble);
    row.appendChild(meta);
    chatbox.appendChild(row);
    scrollToBottom();
}

function showWelcomeMessage() {
    const welcome = {
        role: "model",
        text: "Hello! I'm Serene, your mental wellness companion. How are you feeling today? You can type or tap the microphone to talk.",
        time: new Date().toISOString()
    };
    chatHistory = [welcome];
    saveHistory();
    renderMessage(welcome);
}

function loadHistory() {
    const savedLang = localStorage.getItem(LANG_KEY);
    if (savedLang && LANG_BCP47[savedLang]) {
        languageSelect.value = savedLang;
    }

    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed) && parsed.length > 0) {
                chatHistory = parsed;
                chatbox.innerHTML = "";
                chatHistory.forEach(renderMessage);
                return;
            }
        }
    } catch (err) {
        console.warn("Unable to load chat history:", err);
    }
    showWelcomeMessage();
}

function addTypingIndicator() {
    const row = document.createElement("div");
    row.className = "msg-row model";
    row.id = "typingIndicator";

    const bubble = document.createElement("div");
    bubble.className = "bubble";
    bubble.innerHTML = '<div class="typing-dots"><span></span><span></span><span></span></div>';

    row.appendChild(bubble);
    chatbox.appendChild(row);
    scrollToBottom();
}

function removeTypingIndicator() {
    const el = document.getElementById("typingIndicator");
    if (el) el.remove();
}

function speakText(text) {
    if (!ttsEnabled || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const cleanText = text.replace(/\*\*/g, "");
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = LANG_BCP47[languageSelect.value] || "en-US";
    window.speechSynthesis.speak(utterance);
}

async function sendMessage(overrideText = null) {
    if (isSending) return;
    const text = (overrideText !== null ? overrideText : messageInput.value).trim();
    if (!text) return;

    isSending = true;
    sendBtn.disabled = true;

    const userEntry = {
        role: "user",
        text,
        time: new Date().toISOString()
    };

    const historyForApi = chatHistory.map((m) => ({ role: m.role, text: m.text }));

    chatHistory.push(userEntry);
    saveHistory();
    renderMessage(userEntry);

    if (overrideText === null) {
        messageInput.value = "";
        messageInput.style.height = "auto";
    }

    addTypingIndicator();

    try {
        const response = await fetch("/chat", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                message: text,
                history: historyForApi,
                language: languageSelect.value
            })
        });

        const data = await response.json();
        removeTypingIndicator();

        const replyText = response.ok
            ? data.reply
            : data.error || "Sorry, I ran into an issue. Please try again.";

        const botEntry = {
            role: "model",
            text: replyText,
            time: new Date().toISOString()
        };

        chatHistory.push(botEntry);
        saveHistory();
        renderMessage(botEntry);
        speakText(replyText);
    } catch (err) {
        removeTypingIndicator();
        const errEntry = {
            role: "model",
            text: "Network error — please check your connection and try again.",
            time: new Date().toISOString()
        };
        chatHistory.push(errEntry);
        saveHistory();
        renderMessage(errEntry);
    } finally {
        isSending = false;
        sendBtn.disabled = false;
        messageInput.focus();
    }
}

function setupVoiceInput() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
        micBtn.title = "Voice input is not supported in this browser";
        micBtn.addEventListener("click", () => {
            alert("Voice input works best in Chrome or Edge on desktop and Android.");
        });
        return;
    }

    micBtn.addEventListener("click", () => {
        if (recognition) {
            recognition.stop();
            return;
        }

        recognition = new SpeechRecognition();
        recognition.lang = LANG_BCP47[languageSelect.value] || "en-IN";
        recognition.continuous = false;
        recognition.interimResults = false;

        recognition.onstart = () => {
            micBtn.classList.add("listening");
        };

        recognition.onresult = (event) => {
            const transcript = event.results[0][0].transcript;
            messageInput.value = transcript;
            sendMessage(transcript);
        };

        recognition.onerror = (event) => {
            if (event.error !== "aborted") {
                alert("Microphone error: " + event.error);
            }
        };

        recognition.onend = () => {
            micBtn.classList.remove("listening");
            recognition = null;
        };

        recognition.start();
    });
}

function downloadTranscript() {
    if (chatHistory.length === 0) return;
    const lines = chatHistory.map((m) => {
        const speaker = m.role === "user" ? "You" : "Serene";
        return `[${formatTime(m.time)}] ${speaker}: ${m.text}`;
    });

    const blob = new Blob([lines.join("\n\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `mental-wellness-chat-${new Date().toISOString().slice(0, 10)}.txt`;
    link.click();
    URL.revokeObjectURL(url);
}

chatForm.addEventListener("submit", (e) => {
    e.preventDefault();
    sendMessage();
});

messageInput.addEventListener("input", () => {
    messageInput.style.height = "auto";
    messageInput.style.height = Math.min(messageInput.scrollHeight, 120) + "px";
});

messageInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
    }
});

quickPrompts.addEventListener("click", (e) => {
    const chip = e.target.closest(".chip");
    if (!chip) return;
    sendMessage(chip.dataset.prompt);
});

languageSelect.addEventListener("change", () => {
    localStorage.setItem(LANG_KEY, languageSelect.value);
});

ttsToggleBtn.addEventListener("click", () => {
    ttsEnabled = !ttsEnabled;
    ttsToggleBtn.textContent = ttsEnabled ? "🔊" : "🔇";
    ttsToggleBtn.setAttribute("aria-pressed", String(ttsEnabled));
    if (!ttsEnabled && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
    }
});

downloadBtn.addEventListener("click", downloadTranscript);

clearBtn.addEventListener("click", () => {
    if (confirm("Clear the current conversation?")) {
        if ("speechSynthesis" in window) window.speechSynthesis.cancel();
        chatbox.innerHTML = "";
        showWelcomeMessage();
    }
});

helplineBtn.addEventListener("click", () => {
    helplineModal.classList.remove("hidden");
});

closeModalBtn.addEventListener("click", () => {
    helplineModal.classList.add("hidden");
});

helplineModal.addEventListener("click", (e) => {
    if (e.target === helplineModal) {
        helplineModal.classList.add("hidden");
    }
});

loadHistory();
setupVoiceInput();
