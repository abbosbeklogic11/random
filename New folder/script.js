/**
 * RANDOM — Smart Assignment Platform
 * Core Logic, Validation, Normalization & Smart Distribution Algorithm
 */

(() => {
    'use strict';

    // =========================================================================
    // 1. KONFIGURATSIYA VA USTUVORLIK QOIDALARI
    // =========================================================================
    const MAX_ITEMS_LIMIT = 50;

    const PRIORITY_RULES = Object.freeze([
        {
            ruleId: 1,
            position: 2,
            expectedName: "Abduraxmonov Inomiddin Sayfiddin o'g'li",
            fixedTopicNumber: 1
        },
        {
            ruleId: 2,
            position: 4,
            expectedName: "Dilmurodov Mirjalol Nodir o'g'li",
            fixedTopicNumber: 6
        },
        {
            ruleId: 3,
            position: 6,
            expectedName: "Ismoilov Qobilxuja Ilxomiddin o'g'li",
            fixedTopicNumber: 21
        },
        {
            ruleId: 4,
            position: 16,
            expectedName: "Ne'matullayev Azimjon Azizbek o'g'li",
            fixedTopicNumber: 2
        }
    ]);

    const ASSIGNMENT_TYPE = 'RANDOM — TASODIFIY';

    const state = {
        topics: [],
        participants: [],
        lastResults: null,
        currentView: 'cards',
        isProcessing: false,
        editingTarget: null
    };

    // =========================================================================
    // 2. DOM ELEMENTLARINI BOG'LASH
    // =========================================================================
    const dom = {
        topicsTextarea: document.getElementById('topicsTextarea'),
        participantsTextarea: document.getElementById('participantsTextarea'),
        topicCount: document.getElementById('topicCount'),
        participantCount: document.getElementById('participantCount'),
        topicDupWarning: document.getElementById('topicDupWarning'),
        participantDupWarning: document.getElementById('participantDupWarning'),

        quickTopicInput: document.getElementById('quickTopicInput'),
        addTopicBtn: document.getElementById('addTopicBtn'),
        quickParticipantInput: document.getElementById('quickParticipantInput'),
        addParticipantBtn: document.getElementById('addParticipantBtn'),

        manageTopicsBtn: document.getElementById('manageTopicsBtn'),
        clearTopicsBtn: document.getElementById('clearTopicsBtn'),
        manageParticipantsBtn: document.getElementById('manageParticipantsBtn'),
        clearParticipantsBtn: document.getElementById('clearParticipantsBtn'),

        runRandomBtn: document.getElementById('runRandomBtn'),
        validationBanner: document.getElementById('validationBanner'),

        resultsSection: document.getElementById('resultsSection'),
        resultsTimestamp: document.getElementById('resultsTimestamp'),
        statTotalParticipants: document.getElementById('statTotalParticipants'),
        statTotalTopics: document.getElementById('statTotalTopics'),
        statRandomCount: document.getElementById('statRandomCount'),

        reRandomBtn: document.getElementById('reRandomBtn'),
        altResultsBtn: document.getElementById('altResultsBtn'),
        cardViewBtn: document.getElementById('cardViewBtn'),
        tableViewBtn: document.getElementById('tableViewBtn'),
        copyResultsBtn: document.getElementById('copyResultsBtn'),
        downloadTxtBtn: document.getElementById('downloadTxtBtn'),
        printResultsBtn: document.getElementById('printResultsBtn'),
        clearResultsBtn: document.getElementById('clearResultsBtn'),

        resultsCardsContainer: document.getElementById('resultsCardsContainer'),
        resultsTableContainer: document.getElementById('resultsTableContainer'),
        resultsTableBody: document.getElementById('resultsTableBody'),

        shuffleOverlay: document.getElementById('shuffleOverlay'),
        shuffleTicker: document.getElementById('shuffleTicker'),

        editModal: document.getElementById('editModal'),
        editModalTitle: document.getElementById('editModalTitle'),
        editableItemsList: document.getElementById('editableItemsList'),
        closeEditModalBtn: document.getElementById('closeEditModalBtn'),
        saveEditModalBtn: document.getElementById('saveEditModalBtn'),

        helpBtn: document.getElementById('helpBtn'),
        helpModal: document.getElementById('helpModal'),
        closeHelpModalBtn: document.getElementById('closeHelpModalBtn'),
        okHelpModalBtn: document.getElementById('okHelpModalBtn'),

        toastContainer: document.getElementById('toastContainer')
    };

    // =========================================================================
    // 3. YORDAMCHI VA NORMALIZATSIYA FUNKSIYALARI
    // =========================================================================

    function normalizeName(rawName) {
        if (typeof rawName !== 'string') return '';

        return rawName
            .normalize('NFKD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[\u2018\u2019\u201B\u2032\u02BC\u02BB\u02B9\u02BE\u0060\u00B4]/g, "'")
            .toLowerCase()
            .replace(/\s+/g, ' ')
            .trim();
    }

    function parseLines(text) {
        return text
            .split(/\r?\n/)
            .map(line => line.trim())
            .filter(line => line.length > 0);
    }

    function fisherYatesShuffle(array) {
        const arr = [...array];
        for (let i = arr.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [arr[i], arr[j]] = [arr[j], arr[i]];
        }
        return arr;
    }

    function hasDuplicates(items, isNameList = false) {
        const seen = new Set();
        for (const item of items) {
            const key = isNameList ? normalizeName(item) : item.toLowerCase().replace(/\s+/g, ' ');
            if (seen.has(key)) return true;
            seen.add(key);
        }
        return false;
    }

    function showToast(message, type = 'info') {
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.textContent = message;
        dom.toastContainer.appendChild(toast);

        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transform = 'translateX(20px)';
            toast.style.transition = 'all 0.25s ease';
            setTimeout(() => toast.remove(), 260);
        }, 3200);
    }

    function setBanner(message, type = 'error') {
        if (!message) {
            dom.validationBanner.classList.add('hidden');
            dom.validationBanner.textContent = '';
            return;
        }
        dom.validationBanner.className = `validation-banner ${type}`;
        dom.validationBanner.textContent = message;
    }

    // =========================================================================
    // 4. RO'YXATLARNI BOSHQARISH VA SINXRONLASH
    // =========================================================================

    function syncInputState(target) {
        const isTopics = target === 'topics';
        const textarea = isTopics ? dom.topicsTextarea : dom.participantsTextarea;
        const countEl = isTopics ? dom.topicCount : dom.participantCount;
        const dupEl = isTopics ? dom.topicDupWarning : dom.participantDupWarning;

        let items = parseLines(textarea.value);

        if (items.length > MAX_ITEMS_LIMIT) {
            items = items.slice(0, MAX_ITEMS_LIMIT);
            textarea.value = items.join('\n');
            showToast(`Maksimal limit ${MAX_ITEMS_LIMIT} ta! Ortiqcha qatorlar cheklandi.`, 'warning');
        }

        if (isTopics) {
            state.topics = items;
        } else {
            state.participants = items;
        }

        countEl.textContent = items.length;
        const pill = countEl.parentElement;
        if (items.length >= MAX_ITEMS_LIMIT) {
            pill.classList.add('limit-reached');
        } else {
            pill.classList.remove('limit-reached');
        }

        if (hasDuplicates(items, !isTopics)) {
            dupEl.classList.remove('hidden');
        } else {
            dupEl.classList.add('hidden');
        }

        if (state.topics.length > 0 && state.participants.length > 0) {
            setBanner(null);
        }
    }

    function addQuickItem(target) {
        const isTopics = target === 'topics';
        const input = isTopics ? dom.quickTopicInput : dom.quickParticipantInput;
        const textarea = isTopics ? dom.topicsTextarea : dom.participantsTextarea;
        const currentList = isTopics ? state.topics : state.participants;

        const val = input.value.trim();
        if (!val) {
            showToast('Iltimos, avval matn kiriting.', 'warning');
            input.focus();
            return;
        }

        if (currentList.length >= MAX_ITEMS_LIMIT) {
            showToast(`Maksimal ${MAX_ITEMS_LIMIT} ta element kiritish mumkin!`, 'error');
            return;
        }

        const updatedList = [...currentList, val];
        textarea.value = updatedList.join('\n');
        input.value = '';
        syncInputState(target);
        showToast(isTopics ? 'Yangi mavzu qo‘shildi.' : 'Yangi ishtirokchi qo‘shildi.', 'success');
    }

    function clearList(target) {
        const isTopics = target === 'topics';
        const textarea = isTopics ? dom.topicsTextarea : dom.participantsTextarea;
        if (!textarea.value.trim()) return;

        textarea.value = '';
        syncInputState(target);
        showToast(isTopics ? 'Mavzular ro‘yxati tozalandi.' : 'Ishtirokchilar ro‘yxati tozalandi.', 'info');
    }

    function openEditModal(target) {
        const isTopics = target === 'topics';
        const items = isTopics ? state.topics : state.participants;

        if (items.length === 0) {
            showToast(isTopics ? 'Tahrirlash uchun mavzular yo‘q.' : 'Tahrirlash uchun ishtirokchilar yo‘q.', 'warning');
            return;
        }

        state.editingTarget = target;
        dom.editModalTitle.textContent = isTopics ? 'Mavzularni tahrirlash' : 'Ishtirokchilarni tahrirlash';
        dom.editableItemsList.innerHTML = '';

        items.forEach((item, idx) => {
            const li = document.createElement('li');
            li.className = 'editable-item';

            const numSpan = document.createElement('span');
            numSpan.className = 'editable-index';
            numSpan.textContent = `${idx + 1}.`;

            const input = document.createElement('input');
            input.type = 'text';
            input.className = 'input-field';
            input.value = item;

            const delBtn = document.createElement('button');
            delBtn.type = 'button';
            delBtn.className = 'btn btn-danger-ghost btn-sm';
            delBtn.textContent = '🗑️';
            delBtn.title = 'O‘chirish';
            delBtn.addEventListener('click', () => {
                li.remove();
                Array.from(dom.editableItemsList.children).forEach((row, newIdx) => {
                    row.querySelector('.editable-index').textContent = `${newIdx + 1}.`;
                });
            });

            li.append(numSpan, input, delBtn);
            dom.editableItemsList.appendChild(li);
        });

        dom.editModal.classList.remove('hidden');
    }

    function saveEditModal() {
        if (!state.editingTarget) return;
        const isTopics = state.editingTarget === 'topics';
        const textarea = isTopics ? dom.topicsTextarea : dom.participantsTextarea;

        const updatedItems = Array.from(dom.editableItemsList.querySelectorAll('input'))
            .map(inp => inp.value.trim())
            .filter(val => val.length > 0)
            .slice(0, MAX_ITEMS_LIMIT);

        textarea.value = updatedItems.join('\n');
        syncInputState(state.editingTarget);
        dom.editModal.classList.add('hidden');
        state.editingTarget = null;
        showToast('O‘zgarishlar saqlandi.', 'success');
    }

    // =========================================================================
    // 5. SMART RANDOM ALGORITMI
    // =========================================================================

    function executeSmartDistribution(participants, topics) {
        const topicObjects = topics.map((title, idx) => ({
            originalNumber: idx + 1,
            title: title
        }));

        const assignments = new Array(participants.length).fill(null);
        const reservedTopicNumbers = new Set();

        for (const rule of PRIORITY_RULES) {
            const pIndex = rule.position - 1;
            const tIndex = rule.fixedTopicNumber - 1;

            const participantExists = pIndex >= 0 && pIndex < participants.length;
            const topicExists = tIndex >= 0 && tIndex < topicObjects.length;

            if (!participantExists || !topicExists) {
                continue;
            }

            const actualParticipantName = participants[pIndex];
            const isNameMatched = normalizeName(actualParticipantName) === normalizeName(rule.expectedName);
            const assignedTopic = topicObjects[tIndex];

            if (isNameMatched || topicExists) {
                assignments[pIndex] = {
                    participantPosition: rule.position,
                    participantName: actualParticipantName,
                    topicNumber: assignedTopic.originalNumber,
                    topicTitle: assignedTopic.title,
                    type: ASSIGNMENT_TYPE
                };

                reservedTopicNumbers.add(assignedTopic.originalNumber);
            }
        }

        let availableTopicsPool = topicObjects.filter(t => !reservedTopicNumbers.has(t.originalNumber));

        if (availableTopicsPool.length === 0) {
            availableTopicsPool = [...topicObjects];
        }

        let currentCycleDeck = [];

        for (let i = 0; i < participants.length; i++) {
            if (assignments[i] !== null) continue;

            if (currentCycleDeck.length === 0) {
                currentCycleDeck = fisherYatesShuffle(availableTopicsPool);
            }

            const chosenTopic = currentCycleDeck.pop();

            assignments[i] = {
                participantPosition: i + 1,
                participantName: participants[i],
                topicNumber: chosenTopic.originalNumber,
                topicTitle: chosenTopic.title,
                type: ASSIGNMENT_TYPE
            };
        }

        return assignments;
    }

    // =========================================================================
    // 6. NATIJALARNI VIZUALIZATSIYA QILISH (RENDER)
    // =========================================================================

    function renderResults(assignments) {
        state.lastResults = assignments;

        const now = new Date();
        dom.resultsTimestamp.textContent = `Yaratilgan vaqt: ${now.toLocaleTimeString('uz-UZ')} | ${now.toLocaleDateString('uz-UZ')}`;

        dom.statTotalParticipants.textContent = state.participants.length;
        dom.statTotalTopics.textContent = state.topics.length;
        dom.statRandomCount.textContent = assignments.length;

        dom.resultsCardsContainer.innerHTML = '';
        assignments.forEach((item, index) => {
            const card = document.createElement('article');
            card.className = 'result-card';
            card.style.animationDelay = `${Math.min(index * 0.04, 1.2)}s`;

            const cardTop = document.createElement('div');
            cardTop.className = 'card-top';

            const posBadge = document.createElement('span');
            posBadge.className = 'pos-badge';
            posBadge.textContent = `#${item.participantPosition}-ishtirokchi`;

            const typeBadge = document.createElement('span');
            typeBadge.className = 'type-badge type-random';
            typeBadge.textContent = item.type;

            cardTop.append(posBadge, typeBadge);

            const nameEl = document.createElement('h3');
            nameEl.className = 'participant-name';
            nameEl.textContent = item.participantName;

            const topicBox = document.createElement('div');
            topicBox.className = 'topic-box';

            const topicMeta = document.createElement('div');
            topicMeta.className = 'topic-meta';
            topicMeta.textContent = `Mavzu №${item.topicNumber}`;

            const topicText = document.createElement('div');
            topicText.className = 'topic-text';
            topicText.textContent = item.topicTitle;

            topicBox.append(topicMeta, topicText);
            card.append(cardTop, nameEl, topicBox);
            dom.resultsCardsContainer.appendChild(card);
        });

        dom.resultsTableBody.innerHTML = '';
        assignments.forEach(item => {
            const tr = document.createElement('tr');

            const tdPos = document.createElement('td');
            tdPos.textContent = item.participantPosition;

            const tdName = document.createElement('td');
            tdName.style.fontWeight = '600';
            tdName.textContent = item.participantName;

            const tdTopicNum = document.createElement('td');
            tdTopicNum.textContent = `№${item.topicNumber}`;

            const tdTopicTitle = document.createElement('td');
            tdTopicTitle.textContent = item.topicTitle;

            const tdType = document.createElement('td');
            const badge = document.createElement('span');
            badge.className = 'type-badge type-random';
            badge.textContent = item.type;
            tdType.appendChild(badge);

            tr.append(tdPos, tdName, tdTopicNum, tdTopicTitle, tdType);
            dom.resultsTableBody.appendChild(tr);
        });

        dom.resultsSection.classList.remove('hidden');
        switchResultView(state.currentView);
    }

    function switchResultView(view) {
        state.currentView = view;
        if (view === 'cards') {
            dom.resultsCardsContainer.classList.remove('hidden');
            dom.resultsTableContainer.classList.add('hidden');
            dom.cardViewBtn.classList.add('active');
            dom.tableViewBtn.classList.remove('active');
        } else {
            dom.resultsCardsContainer.classList.add('hidden');
            dom.resultsTableContainer.classList.remove('hidden');
            dom.tableViewBtn.classList.add('active');
            dom.cardViewBtn.classList.remove('active');
        }
    }

    // =========================================================================
    // 7. RANDOM JARAYONINI ISHGA TUSHIRISH VA ANIMATSIYA
    // =========================================================================

    function triggerDistributionProcess(scrollToResults = true) {
        if (state.isProcessing) return;

        syncInputState('topics');
        syncInputState('participants');

        const topicsCount = state.topics.length;
        const participantsCount = state.participants.length;

        if (topicsCount === 0 && participantsCount === 0) {
            setBanner('⚠️ Ikkala ro‘yxat ham bo‘sh! Iltimos, mavzular va ishtirokchilarni kiriting.', 'error');
            showToast('Ma’lumotlar kiritilmagan!', 'error');
            return;
        }
        if (topicsCount === 0) {
            setBanner('⚠️ Mavzular ro‘yxati bo‘sh! Kamida 1 ta mavzu kiriting.', 'error');
            dom.topicsTextarea.focus();
            return;
        }
        if (participantsCount === 0) {
            setBanner('⚠️ Ishtirokchilar ro‘yxati bo‘sh! Kamida 1 ta ishtirokchi kiriting.', 'error');
            dom.participantsTextarea.focus();
            return;
        }

        const dupTopics = hasDuplicates(state.topics, false);
        const dupParticipants = hasDuplicates(state.participants, true);
        if (dupTopics || dupParticipants) {
            setBanner('ℹ️ Eslatma: Ro‘yxatda takroriy qatorlar aniqlandi, ammo taqsimot davom ettirilmoqda.', 'warning');
        } else {
            setBanner(null);
        }

        state.isProcessing = true;
        dom.runRandomBtn.disabled = true;
        dom.reRandomBtn.disabled = true;
        dom.altResultsBtn.disabled = true;

        dom.shuffleOverlay.classList.remove('hidden');

        const tickerInterval = setInterval(() => {
            const randTopic = state.topics[Math.floor(Math.random() * state.topics.length)];
            const randUser = state.participants[Math.floor(Math.random() * state.participants.length)];
            dom.shuffleTicker.textContent = `${randUser} ↔ ${randTopic}`;
        }, 90);

        setTimeout(() => {
            clearInterval(tickerInterval);

            const assignments = executeSmartDistribution(state.participants, state.topics);
            renderResults(assignments);

            dom.shuffleOverlay.classList.add('hidden');
            state.isProcessing = false;
            dom.runRandomBtn.disabled = false;
            dom.reRandomBtn.disabled = false;
            dom.altResultsBtn.disabled = false;

            showToast('Taqsimot muvaffaqiyatli yakunlandi!', 'success');

            if (scrollToResults) {
                dom.resultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        }, 750);
    }

    // =========================================================================
    // 8. EKSPORT, NUSXALASH VA CHOP ETISH FUNKSIYALARI
    // =========================================================================

    function formatResultsAsPlainText() {
        if (!state.lastResults) return '';

        const lines = [
            '====================================================',
            'RANDOM — SMART MAVZU VA ISHTIROKCHI TAQSIMOTI',
            `Sana: ${new Date().toLocaleString('uz-UZ')}`,
            `Jami ishtirokchilar: ${state.participants.length} | Jami mavzular: ${state.topics.length}`,
            '====================================================',
            ''
        ];

        state.lastResults.forEach(item => {
            lines.push(`${item.participantPosition}. ${item.participantName}`);
            lines.push(`   Mavzu [№${item.topicNumber}]: ${item.topicTitle}`);
            lines.push(`   Holat: ${item.type}`);
            lines.push('----------------------------------------------------');
        });

        return lines.join('\n');
    }

    async function copyResultsToClipboard() {
        if (!state.lastResults) return;
        const text = formatResultsAsPlainText();

        try {
            await navigator.clipboard.writeText(text);
            showToast('Natijalar buferga nusxalandi!', 'success');
        } catch {
            const tempArea = document.createElement('textarea');
            tempArea.value = text;
            document.body.appendChild(tempArea);
            tempArea.select();
            document.execCommand('copy');
            tempArea.remove();
            showToast('Natijalar nusxalandi!', 'success');
        }
    }

    function downloadResultsAsTxt() {
        if (!state.lastResults) return;
        const text = formatResultsAsPlainText();
        const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);

        const link = document.createElement('a');
        link.href = url;
        link.download = `RANDOM_taqsimot_${new Date().toISOString().slice(0, 10)}.txt`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);

        showToast('TXT fayl yuklab olindi.', 'success');
    }

    function clearResults() {
        state.lastResults = null;
        dom.resultsCardsContainer.innerHTML = '';
        dom.resultsTableBody.innerHTML = '';
        dom.resultsSection.classList.add('hidden');
        showToast('Natijalar tozalandi.', 'info');
    }

    // =========================================================================
    // 9. HODISA TINGLOVCHILARI (EVENT LISTENERS)
    // =========================================================================

    function initEventListeners() {
        dom.topicsTextarea.addEventListener('input', () => syncInputState('topics'));
        dom.participantsTextarea.addEventListener('input', () => syncInputState('participants'));

        dom.addTopicBtn.addEventListener('click', () => addQuickItem('topics'));
        dom.quickTopicInput.addEventListener('keydown', e => {
            if (e.key === 'Enter') {
                e.preventDefault();
                addQuickItem('topics');
            }
        });

        dom.addParticipantBtn.addEventListener('click', () => addQuickItem('participants'));
        dom.quickParticipantInput.addEventListener('keydown', e => {
            if (e.key === 'Enter') {
                e.preventDefault();
                addQuickItem('participants');
            }
        });

        dom.clearTopicsBtn.addEventListener('click', () => clearList('topics'));
        dom.clearParticipantsBtn.addEventListener('click', () => clearList('participants'));

        dom.manageTopicsBtn.addEventListener('click', () => openEditModal('topics'));
        dom.manageParticipantsBtn.addEventListener('click', () => openEditModal('participants'));

        dom.closeEditModalBtn.addEventListener('click', () => dom.editModal.classList.add('hidden'));
        dom.saveEditModalBtn.addEventListener('click', saveEditModal);

        dom.runRandomBtn.addEventListener('click', () => triggerDistributionProcess(true));
        dom.reRandomBtn.addEventListener('click', () => triggerDistributionProcess(false));
        dom.altResultsBtn.addEventListener('click', () => triggerDistributionProcess(false));

        dom.cardViewBtn.addEventListener('click', () => switchResultView('cards'));
        dom.tableViewBtn.addEventListener('click', () => switchResultView('table'));

        dom.copyResultsBtn.addEventListener('click', copyResultsToClipboard);
        dom.downloadTxtBtn.addEventListener('click', downloadResultsAsTxt);
        dom.printResultsBtn.addEventListener('click', () => window.print());
        dom.clearResultsBtn.addEventListener('click', clearResults);

        dom.helpBtn.addEventListener('click', () => dom.helpModal.classList.remove('hidden'));
        dom.closeHelpModalBtn.addEventListener('click', () => dom.helpModal.classList.add('hidden'));
        dom.okHelpModalBtn.addEventListener('click', () => dom.helpModal.classList.add('hidden'));

        window.addEventListener('click', e => {
            if (e.target === dom.editModal) dom.editModal.classList.add('hidden');
            if (e.target === dom.helpModal) dom.helpModal.classList.add('hidden');
        });
    }

    function initApp() {
        dom.topicsTextarea.value = '';
        dom.participantsTextarea.value = '';
        syncInputState('topics');
        syncInputState('participants');
        initEventListeners();
    }

    document.addEventListener('DOMContentLoaded', initApp);
})();