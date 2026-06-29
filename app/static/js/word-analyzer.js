/**
 * WordAnalyzer Component
 * Handles rendering analyzed tokens and multi-word selection (click & drag).
 */
window.WordAnalyzer = (function () {
    let selection = new Set();
    let isDragging = false;
    let dragStartIdx = -1;
    let dragCurrentIdx = -1;

    function init() {
        document.addEventListener('mouseup', handleGlobalMouseUp);
    }

    function render(tokens, containerId) {
        if (!tokens || !Array.isArray(tokens)) return '';

        const html = tokens.map((token, idx) => {
            if (token.type === 'separator') {
                return `<span class="analyzed-sep">${token.text || ' '}</span>`;
            }

            const isSelected = selection.has(idx);
            const gem = token.gematria || {};
            const val = gem.value || 0;

            return `
                <span class="analyzed-word-wrapper ${isSelected ? 'selected' : ''}" 
                      data-idx="${idx}"
                      onmousedown="window.WordAnalyzer.handleMouseDown(event, ${idx})"
                      onmouseenter="window.WordAnalyzer.handleMouseEnter(event, ${idx})">
                    <span class="word-text">${token.text}</span>
                    <span class="word-ord">${val > 0 ? val : ''}</span>
                </span>
            `;
        }).join('');

        if (containerId) {
            const container = document.getElementById(containerId);
            if (container) container.innerHTML = html;
        }
        return html;
    }

    function handleMouseDown(e, idx) {
        isDragging = true;
        dragStartIdx = idx;
        dragCurrentIdx = idx;

        if (e.ctrlKey || e.metaKey) {
            toggleSelection(idx);
        } else {
            clearSelection();
            selectRange(idx, idx);
        }
        updateUI();
    }

    function handleMouseEnter(e, idx) {
        if (!isDragging) return;
        dragCurrentIdx = idx;

        // If not using Ctrl, we are doing a range selection from start to current
        if (!(e.ctrlKey || e.metaKey)) {
            clearSelection();
            selectRange(dragStartIdx, dragCurrentIdx);
        } else {
            // If using Ctrl, we could potentially "brush" additively
            addToSelection(idx);
        }
        updateUI();
    }

    function handleGlobalMouseUp() {
        if (isDragging) {
            isDragging = false;
            // Notify observers (e.g. UIManager)
            if (window.UIManager && window.UIManager.updateSidePanel) {
                window.UIManager.updateSidePanel();
            }
        }
    }

    function selectRange(start, end) {
        const s = Math.min(start, end);
        const e = Math.max(start, end);
        for (let i = s; i <= e; i++) {
            selection.add(i);
        }
    }

    function toggleSelection(idx) {
        if (selection.has(idx)) selection.delete(idx);
        else selection.add(idx);
    }

    function addToSelection(idx) {
        selection.add(idx);
    }

    function clearSelection() {
        selection.clear();
    }

    function updateUI() {
        // Find all wrappers and update their 'selected' class
        const wrappers = document.querySelectorAll('.analyzed-word-wrapper');
        wrappers.forEach(el => {
            const idx = parseInt(el.getAttribute('data-idx'));
            if (selection.has(idx)) el.classList.add('selected');
            else el.classList.remove('selected');
        });
    }

    function getSelectedTokens(tokens) {
        return Array.from(selection).sort((a, b) => a - b).map(idx => tokens[idx]);
    }

    init(); // Run once

    return {
        render,
        handleMouseDown,
        handleMouseEnter,
        clearSelection,
        getSelectedTokens,
        getSelection: () => Array.from(selection)
    };
})();
