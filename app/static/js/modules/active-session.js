import { cleanText, computeCipher } from './gematria-ciphers.js';

/**
 * ActiveSession Data Store
 * Singleton that manages phrases in the current session.
 * Does NOT handle UI/Rendering.
 */
export const ActiveSession = (function () {
    let sessionWords = JSON.parse(localStorage.getItem('gematria_session') || '[]');
    let listeners = [];

    function subscribe(cb) {
        listeners.push(cb);
        // Initial call to sync new listener
        cb(sessionWords);
    }

    function notify() {
        listeners.forEach(cb => cb(sessionWords));
    }

    function save() {
        localStorage.setItem('gematria_session', JSON.stringify(sessionWords));
        notify();
    }

    function add(text) {
        if (!text || !text.trim()) return;
        const cleaned = cleanText(text, { ignoreSpaces: true, ignorePunct: true });

        // Calculate basic ordinal for quick display
        const val = computeCipher(cleaned, 'englishOrdinal').sum;

        const entry = {
            id: Date.now() + Math.random(),
            text: text,
            cleaned: cleaned,
            value: val,
            timestamp: Date.now()
        };
        sessionWords.push(entry);
        save();
    }

    function remove(idOrIndex) {
        // Support both id (stable) and index (legacy)
        if (typeof idOrIndex === 'number' && idOrIndex < sessionWords.length && idOrIndex >= 0 && idOrIndex % 1 === 0 && idOrIndex < 1000) {
            // likely an index if small number? No, let's just use ID or find by reference.
            // Actually, the panel will pass the stable ID ideally.
        }

        // Let's use filter for simplicity if passing ID
        const initialLen = sessionWords.length;
        sessionWords = sessionWords.filter((w, i) => i !== idOrIndex && w.id !== idOrIndex);
        if (sessionWords.length !== initialLen) {
            save();
        }
    }

    function clear() {
        sessionWords = [];
        save();
    }

    function getItems() {
        return [...sessionWords];
    }

    async function saveToDB(name, event_id = null) {
        const payload = {
            name: name,
            items: sessionWords.map(w => ({ text: w.text })),
            event_id: event_id
        };
        const res = await fetch('/api/sessions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        return await res.json();
    }

    async function loadFromDB(sessionId) {
        const res = await fetch(`/api/sessions/${sessionId}`);
        const data = await res.json();
        if (data && data.items) {
            sessionWords = data.items.map(item => ({
                id: Date.now() + Math.random(),
                text: item.text,
                cleaned: cleanText(item.text, { ignoreSpaces: true, ignorePunct: true }),
                value: item.ordinal_val || 0,
                timestamp: Date.now()
            }));
            save();
            return true;
        }
        return false;
    }

    const instance = { add, remove, clear, subscribe, getItems, saveToDB, loadFromDB };
    window.ActiveSession = instance;
    return instance;
})();
