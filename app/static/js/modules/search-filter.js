
/* Search Module */
// Manages the global Search Bar state.

export class SearchFilter {
    constructor() {
        this.searchEl = document.getElementById('search');

        this.listeners = [];
        this.state = {
            query: '',
            filters: {} // Kept for compatibility with other modules, but effectively empty.
        };

        this.init();
    }

    init() {
        // Search Input
        if (this.searchEl) {
            this.searchEl.addEventListener('input', () => {
                this.state.query = this.searchEl.value.trim();
                this.notify();
            });
        }
    }

    getQuery() {
        return this.state.query;
    }

    getConfig() {
        return this.state.filters;
    }

    onUpdate(cb) {
        this.listeners.push(cb);
    }

    notify() {
        this.listeners.forEach(cb => cb(this.state));
    }
}
