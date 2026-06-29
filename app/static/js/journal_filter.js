/**
 * @file journal_filter.js
 * Implements a reusable, predicate-based filter system for journal entries.
 * Includes Data Schema definitions.
 */

// --- Data Schema (TypeScript Interfaces) ---

/**
 * @typedef {Object} LunarEvent
 * @property {string} event_type - 'perigee' | 'apogee'
 * @property {string} event_date - ISO datestring
 * @property {string} details - Distance info
 * @property {number} longitude - Moon longitude in degrees
 */

/**
 * @typedef {Object} BodyEvents
 * @property {Object} moon
 * @property {LunarEvent | null} moon.next
 * @property {LunarEvent | null} moon.prev
 * // ... other planets
 */

/**
 * @typedef {Object} Aspect
 * @property {string} p1 - Planet 1 name
 * @property {string} p2 - Planet 2 name
 * @property {string} type - 'conjunction'|'square'|'trine'|'opposition'|'sextile'
 * @property {number} angle - Aspect angle (0, 90, 120, etc)
 * @property {number} orb - Orb in degrees
 */

/**
 * @typedef {Object} AstroData
 * @property {string} utc - Timestamp
 * @property {Object.<string, number>} longitudes_deg
 * @property {Object} moon
 * @property {number} moon.fraction_illuminated - 0.0 to 1.0
 * @property {number} moon.phase_angle_deg - 0 to 360
 * @property {string} moon.apsis_status - 'near perigee', etc.
 * @property {Array<Aspect>} aspects
 * @property {BodyEvents} body_events
 */

/**
 * @typedef {Object} JournalEntry
 * @property {string} date - Local date string (YYYY-MM-DD)
 * @property {string} time - Local time string (HH:MM)
 * @property {string} timestamp - ISO UTC string
 * @property {number|null} mood - 1-5
 * @property {string} notes - Content
 * @property {AstroData|null} astro - Astronomical metadata
 */

/**
 * @typedef {Object} FilterConfig
 * @property {Object} [mood]
 * @property {number} [mood.min] - Minimal mood (inclusive)
 * @property {number} [mood.max] - Maximal mood (inclusive)
 * 
 * @property {Object} [moon]
 * @property {number} [moon.illumMin] - Min illumination % (0-100)
 * @property {number} [moon.illumMax] - Max illumination % (0-100)
 * @property {string} [moon.phase] - 'new'|'full'|'first_quarter'|'last_quarter' (Approx check)
 * 
 * @property {Object} [events]
 * @property {Array<{type: 'perigee'|'apogee', days: number}>} [events.lunar] - Matches if within N days of perigee/apogee
 * 
 * @property {Object} [aspects]
 * @property {string} [aspects.type] - e.g. 'conjunction'
 * @property {string} [aspects.planet] - e.g. 'mars' (Must be involved in aspect)
 */


// --- Implementation ---

(function (root) {

    const JournalFilter = {};

    /**
     * Filter a list of entries based on the config.
     * Predicate-based, pure function.
     * @param {JournalEntry[]} entries 
     * @param {FilterConfig} config 
     * @returns {JournalEntry[]}
     */
    JournalFilter.filterEntries = function (entries, config) {
        if (!entries) return [];
        if (!config) return entries;

        return entries.filter(entry => {
            // All active filters must pass (AND logic by default)

            // 1. Mood
            if (config.mood) {
                if (!JournalFilter.matchesMood(entry, config.mood)) return false;
            }

            // 2. Moon
            if (config.moon) {
                if (!JournalFilter.matchesMoon(entry, config.moon)) return false;
            }

            // 3. Events (Lunar)
            if (config.events && config.events.lunar) {
                // If specific event windows are requested -> OR logic within events list?
                // Usually "Entries within 3 days of perigee" implies "Is near perigee".
                // If list has perigee AND apogee, it probably means "Near EITHER".
                if (!JournalFilter.matchesLunarEvents(entry, config.events.lunar)) return false;
            }

            // 4. Aspects
            if (config.aspects) {
                if (!JournalFilter.matchesAspects(entry, config.aspects)) return false;
            }

            return true;
        });
    };

    JournalFilter.matchesMood = function (entry, moodCfg) {
        const m = entry.mood;
        if (m === null || m === undefined) return false; // Exclude unrated if filtering by mood
        if (moodCfg.min !== undefined && m < moodCfg.min) return false;
        if (moodCfg.max !== undefined && m > moodCfg.max) return false;
        return true;
    };

    JournalFilter.matchesMoon = function (entry, moonCfg) {
        const a = entry.astro;
        // If astro data missing but filter required, exclude
        if (!a || !a.moon) return false;

        const illumPct = (a.moon.fraction_illuminated || 0) * 100;

        if (moonCfg.illumMin !== undefined && illumPct < moonCfg.illumMin) return false;
        if (moonCfg.illumMax !== undefined && illumPct > moonCfg.illumMax) return false;

        if (moonCfg.phase) {
            // Approximate phases based on angle
            // 0 = New, 90 = First Q, 180 = Full, 270 = Last Q
            const angle = a.moon.phase_angle_deg || 0;
            const eps = 15; // +/- 15 degrees tolerance ~ 1 day
            let match = false;
            switch (moonCfg.phase) {
                case 'new': match = (angle <= eps || angle >= 360 - eps); break;
                case 'full': match = (angle >= 180 - eps && angle <= 180 + eps); break;
                // Extended phases...
                case 'first_quarter': match = (angle >= 90 - eps && angle <= 90 + eps); break;
                case 'last_quarter': match = (angle >= 270 - eps && angle <= 270 + eps); break;
            }
            if (!match) return false;
        }

        return true;
    };

    JournalFilter.matchesLunarEvents = function (entry, eventReqs) {
        const evs = entry.astro?.body_events?.moon;
        if (!evs) return false;

        // eventReqs is array of {type, days}. return true if ANY match.
        for (const req of eventReqs) {
            const type = req.type; // 'perigee'
            const days = req.days; // number

            // Check next
            if (evs.next && evs.next.event_type === type) {
                const diff = (new Date(evs.next.event_date) - new Date(entry.timestamp)) / (1000 * 3600 * 24);
                if (Math.abs(diff) <= days) return true;
            }
            // Check prev
            if (evs.prev && evs.prev.event_type === type) {
                const diff = (new Date(entry.timestamp) - new Date(evs.prev.event_date)) / (1000 * 3600 * 24);
                if (Math.abs(diff) <= days) return true;
            }
        }
        return false;
    };

    JournalFilter.matchesAspects = function (entry, aspectCfg) {
        const aspects = entry.astro?.aspects;
        if (!aspects || aspects.length === 0) return false;

        return aspects.some(asp => {
            if (aspectCfg.type && asp.type !== aspectCfg.type) return false;
            if (aspectCfg.planet) {
                const p = aspectCfg.planet.toLowerCase();
                if (asp.p1.toLowerCase() !== p && asp.p2.toLowerCase() !== p) return false;
            }
            return true;
        });
    };

    root.JournalFilter = JournalFilter;

})(window);
