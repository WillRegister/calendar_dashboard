/**
 * UI Manager
 * Orchestrates modular components and global app state.
 */
window.UIManager = (function () {
    let analysisPanel = null;
    let sessionPanel = null;

    function init() {
        console.log("UIManager Initializing...");
    }

    /**
     * Set the AnalysisPanel instance to be used globally.
     */
    function setAnalysisPanel(instance) {
        analysisPanel = instance;
    }

    /**
     * Set the ActiveSessionPanel instance to be used globally.
     */
    function setSessionPanel(instance) {
        sessionPanel = instance;
    }

    /**
     * Global bridge to show analysis in the side panel.
     * Can be called with text string or array of tokens.
     */
    function showAnalysis(input) {
        if (!analysisPanel) {
            console.warn("AnalysisPanel not initialized");
            return;
        }

        if (Array.isArray(input)) {
            analysisPanel.showMulti(input);
        } else if (typeof input === 'string') {
            analysisPanel.show(input);
        }
    }

    /**
     * Syncs the side panel when the WordAnalyzer selection changes.
     * (Used mainly by the Calendar page)
     */
    function updateSidePanel() {
        if (!window.WordAnalyzer) return;

        const selection = window.WordAnalyzer.getSelection();
        if (selection.length === 0) {
            if (analysisPanel) analysisPanel.close();
            return;
        }

        const tokens = window.activeTokens || [];
        const selectedTokens = window.WordAnalyzer.getSelectedTokens(tokens);
        const combinedText = selectedTokens.map(t => t.text).join(' ');

        showAnalysis(combinedText);
    }

    /**
     * Expansion logic for history items (Calendar Page)
     */
    function toggleHistoryItem(btn) {
        const item = btn.closest('.history-item');
        if (!item) return;

        const isExpanded = item.classList.contains('expanded');

        if (isExpanded) {
            item.classList.remove('expanded');
            item.classList.add('collapsed');
            btn.querySelector('.toggle-icon').textContent = '▼';
        } else {
            item.classList.add('expanded');
            item.classList.remove('collapsed');
            btn.querySelector('.toggle-icon').textContent = '▲';

            const idx = parseInt(item.getAttribute('data-idx'));
            const containerId = `analyzer-container-${idx}`;
            if (window.currentHistoryItems && window.currentHistoryItems[idx]) {
                const historyItem = window.currentHistoryItems[idx];
                window.activeTokens = historyItem.analysis || [];
                if (window.WordAnalyzer) {
                    window.WordAnalyzer.clearSelection();
                    window.WordAnalyzer.render(window.activeTokens, containerId);
                }
            }
        }
    }

    function renderSession() {
        if (sessionPanel) sessionPanel.render();
    }

    /**
     * Highlights values in the session panel based on the analysis
     */
    function highlightValues(values) {
        if (sessionPanel && sessionPanel.highlightValues) {
            sessionPanel.highlightValues(values);
        }
    }

    return {
        init,
        setAnalysisPanel,
        setSessionPanel,
        showAnalysis,
        updateSidePanel,
        toggleHistoryItem,
        renderSession,
        highlightValues
    };
})();
