
const today = new Date();

const state = {
    year: today.getFullYear(),
    month: today.getMonth(),
    selectedDate: (() => {
        const d = new Date();
        const pad = n => n.toString().padStart(2, '0');
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    })(),

    // Multi-select
    selectionMode: 'single', // 'single', 'multi', 'range'
    selectedDates: [], // Use Array for JSON serializability

    // Data caches
    datesWithCounts: {},
    astroDates: {},
    ingressEvents: {},
    moonPhases: {},
    moonApsides: {},

    // Config
    searchQuery: '',
};

const listeners = [];

export function subscribe(callback) {
    listeners.push(callback);
}

export function getState() {
    return state;
}

export function setState(updates) {
    Object.assign(state, updates);
    notify();
}

function notify() {
    listeners.forEach(cb => cb(state));
}

// Helpers
export function getSelectedDate() {
    return state.selectedDate;
}

export function setSelectedDate(dateStr) {
    setState({ selectedDate: dateStr });
}
