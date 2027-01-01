// ==================== VOCABULARY SPACED REPETITION (SRS) MISTAKE NOTEBOOK ====================
// Real cross-day memory ladder:
//   Miss -> Level 0 (due +1 day) -> Level 1 (+3 days) -> Level 2 (+7 days / 1 week)
//        -> Level 3 (+14 days / 2 weeks) -> Level 4 (+30 days / 1 month) -> Graduated!
// Anti-farm protection: Only words whose nextReviewDate <= today can level up.
// Any wrong answer resets the word back to Level 0 (due tomorrow).

const VOCAB_SRS_INTERVALS = [1, 3, 7, 14, 30];
const VOCAB_SRS_STEP_NAMES = ["1 天", "3 天", "1 週", "2 週", "1 個月"];
const VOCAB_SRS_BATCH_MAX = 12;
const VOCAB_SRS_DAILY_CLEAR_COINS = 30;

let vocabSrsState = {
    view: "list",          // 'list' | 'drill'
    filterBookId: "all",   // 'all' | bookId
    drillMode: "def",      // 'def' | 'listen'
    items: [],             // array of mistake entries in active drill
    isEarlyPractice: false,
    isRetryRound: false,
    graded: false,
    wordBankList: [],
    lastResult: null
};

// ==================== LOCAL CALENDAR DATE HELPERS ====================
function srsParseDate(dateStr) {
    const parts = String(dateStr || "").split("-").map(Number);
    if (parts.length !== 3 || parts.some(n => !Number.isFinite(n))) {
        const now = new Date();
        return new Date(now.getFullYear(), now.getMonth(), now.getDate());
    }
    return new Date(parts[0], parts[1] - 1, parts[2]);
}

function srsFormatDate(dt) {
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, "0");
    const d = String(dt.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
}

function srsAddDays(dateStr, days) {
    const dt = srsParseDate(dateStr);
    dt.setDate(dt.getDate() + Number(days || 0));
    return srsFormatDate(dt);
}

function srsDiffDays(fromStr, toStr) {
    const d1 = srsParseDate(fromStr);
    const d2 = srsParseDate(toStr);
    return Math.round((d2.getTime() - d1.getTime()) / 86400000);
}

// ==================== STORAGE & DATA OPERATIONS ====================
function getVocabMistakesMap() {
    if (!userState.vocabMistakes || typeof userState.vocabMistakes !== "object") {
        userState.vocabMistakes = {};
    }
    return userState.vocabMistakes;
}

function vocabMistakeKey(bookId, unitId, word) {
    return `${bookId || "unknown"}::${unitId || "unknown"}::${normalizeAnswer(word)}`;
}

window.recordVocabMistake = function(bookId, unitId, item) {
    if (!item || !item.word) return null;
    const map = getVocabMistakesMap();
    const key = vocabMistakeKey(bookId, unitId, item.word);
    const prev = map[key];
    const today = getTodayStr();
    const tomorrow = srsAddDays(today, VOCAB_SRS_INTERVALS[0]);
    const book = findBook(bookId);
    const meta = findUnitMeta(bookId, unitId);

    map[key] = {
        key,
        bookId: bookId || prev?.bookId || "",
        unitId: unitId || prev?.unitId || "",
        bookTitle: book?.title || prev?.bookTitle || "",
        unitBadge: meta?.badge || prev?.unitBadge || unitId || "",
        word: item.word,
        pos: item.pos || prev?.pos || "word",
        zh: item.zh || prev?.zh || "",
        enDef: item.enDef || prev?.enDef || "",
        sentence: item.sentence || prev?.sentence || "",
        ukNote: item.ukNote || prev?.ukNote || "",
        acceptedAnswers: Array.isArray(item.acceptedAnswers)
            ? [...item.acceptedAnswers]
            : (Array.isArray(prev?.acceptedAnswers) ? [...prev.acceptedAnswers] : []),
        answerOverride: item.answerOverride || prev?.answerOverride || "",
        level: 0,
        wrongCount: Number(prev?.wrongCount || 0) + 1,
        lastMissedDate: today,
        lastReviewedDate: prev?.lastReviewedDate || null,
        nextReviewDate: tomorrow
    };

    saveAppStorage();
    return map[key];
};

window.getVocabSrsSummary = function(filterBookId = "all") {
    const map = getVocabMistakesMap();
    const today = getTodayStr();
    const allList = Object.values(map).filter(entry => {
        if (!entry || !entry.word) return false;
        if (filterBookId && filterBookId !== "all" && entry.bookId !== filterBookId) return false;
        return true;
    });

    const dueList = [];
    const upcomingList = [];
    for (const entry of allList) {
        const nextDate = entry.nextReviewDate || today;
        if (nextDate <= today) {
            dueList.push(entry);
        } else {
            upcomingList.push(entry);
        }
    }

    dueList.sort((a, b) => {
        const cmpDate = String(a.nextReviewDate || "").localeCompare(String(b.nextReviewDate || ""));
        if (cmpDate !== 0) return cmpDate;
        return Number(b.wrongCount || 1) - Number(a.wrongCount || 1);
    });

    upcomingList.sort((a, b) => {
        const cmpDate = String(a.nextReviewDate || "").localeCompare(String(b.nextReviewDate || ""));
        if (cmpDate !== 0) return cmpDate;
        return Number(a.level || 0) - Number(b.level || 0);
    });

    return {
        today,
        total: allList.length,
        dueCount: dueList.length,
        upcomingCount: upcomingList.length,
        dueList,
        upcomingList,
        allList,
        graduatedCount: Number(userState.vocabSrsGraduatedCount || 0)
    };
};

window.removeVocabMistake = function(key) {
    const map = getVocabMistakesMap();
    const entry = map[key];
    if (!entry) return;
    delete map[key];
    saveAppStorage();
    showToast(`已將「${entry.word}」移出單字錯題本。`);
    renderVocabSrsView();
    if (typeof renderBookGuideBar === "function") renderBookGuideBar();
};

function applySrsReviewOutcome(entryKey, isCorrect) {
    const map = getVocabMistakesMap();
    const entry = map[entryKey];
    const today = getTodayStr();
    if (!entry) return { status: "missing" };

    const wasDue = !entry.nextReviewDate || entry.nextReviewDate <= today;

    if (!isCorrect) {
        entry.level = 0;
        entry.wrongCount = Number(entry.wrongCount || 0) + 1;
        entry.lastMissedDate = today;
        entry.lastReviewedDate = today;
        entry.nextReviewDate = srsAddDays(today, VOCAB_SRS_INTERVALS[0]);
        saveAppStorage();
        return {
            status: "reset",
            wasDue,
            level: 0,
            nextDays: VOCAB_SRS_INTERVALS[0],
            nextDate: entry.nextReviewDate
        };
    }

    if (!wasDue) {
        const remainDays = Math.max(1, srsDiffDays(today, entry.nextReviewDate));
        return {
            status: "early",
            wasDue: false,
            level: Number(entry.level || 0),
            remainDays,
            nextDate: entry.nextReviewDate
        };
    }

    // Genuine due review passed -> advance memory ladder!
    const nextLevel = Number(entry.level || 0) + 1;
    entry.lastReviewedDate = today;

    if (nextLevel >= VOCAB_SRS_INTERVALS.length) {
        delete map[entryKey];
        userState.vocabSrsGraduatedCount = Number(userState.vocabSrsGraduatedCount || 0) + 1;
        saveAppStorage();
        return {
            status: "graduated",
            wasDue: true,
            level: nextLevel
        };
    }

    const waitDays = VOCAB_SRS_INTERVALS[nextLevel];
    entry.level = nextLevel;
    entry.nextReviewDate = srsAddDays(today, waitDays);
    saveAppStorage();
    return {
        status: "upgraded",
        wasDue: true,
        level: nextLevel,
        nextDays: waitDays,
        nextDate: entry.nextReviewDate
    };
}

function awardSrsDailyClearCoins() {
    const today = getTodayStr();
    const key = `${today}::srs::daily-clear`;
    const claims = userState.dailyCoinClaims || (userState.dailyCoinClaims = {});
    if (claims[key]?.claimed) return 0;
    claims[key] = { claimed: true };
    userState.coins = (userState.coins || 0) + VOCAB_SRS_DAILY_CLEAR_COINS;
    recordPracticeToday();
    saveAppStorage();
    renderProfileHeaderUI();
    renderRewardsUI();
    return VOCAB_SRS_DAILY_CLEAR_COINS;
}

// ==================== ENTRY & EXIT ====================
window.openVocabSrsView = function(preferredFilterBookId = null) {
    if (typeof clearPhonicsTimer === "function") clearPhonicsTimer();

    document.getElementById("unit-header-card")?.classList.add("hidden");
    document.getElementById("book-guide-bar")?.classList.add("hidden");
    document.getElementById("pinned-return-bar")?.classList.add("hidden");
    document.getElementById("app-status-banner")?.classList.add("hidden");
    document.getElementById("view-phonics-lab")?.classList.add("hidden");
    ["study", "def-quiz", "sentence-quiz", "listen-quiz"].forEach(v => {
        document.getElementById(`view-${v}`)?.classList.add("hidden");
    });

    if (preferredFilterBookId !== null) {
        vocabSrsState.filterBookId = preferredFilterBookId;
    }
    vocabSrsState.view = "list";
    vocabSrsState.graded = false;
    vocabSrsState.lastResult = null;

    document.getElementById("view-vocab-srs")?.classList.remove("hidden");
    renderVocabSrsView();
    window.scrollTo({ top: 0, behavior: "smooth" });
};

window.closeVocabSrsView = function() {
    document.getElementById("view-vocab-srs")?.classList.add("hidden");
    if (currentBookId && currentUnitId) {
        hideStatusBanner();
        updatePinnedUI();
        if (typeof renderBookGuideBar === "function") renderBookGuideBar();
        switchMode(currentMode, false);
    } else {
        loadInitialUnitForActiveProfile();
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
};

window.setVocabSrsFilter = function(bookId) {
    vocabSrsState.filterBookId = bookId || "all";
    vocabSrsState.view = "list";
    renderVocabSrsView();
};

// ==================== START DRILL ====================
window.startVocabSrsDrill = function(mode = "def", earlyPractice = false) {
    const summary = getVocabSrsSummary(vocabSrsState.filterBookId);
    const pool = earlyPractice ? summary.upcomingList : summary.dueList;
    if (pool.length === 0) {
        showToast(earlyPractice ? "目前沒有尚未到期的錯題可提前複習。" : "今天的到期錯題已經全部清空囉！");
        return;
    }

    const batch = pool.slice(0, VOCAB_SRS_BATCH_MAX).map(e => ({ ...e }));
    vocabSrsState.view = "drill";
    vocabSrsState.drillMode = mode === "listen" ? "listen" : "def";
    vocabSrsState.items = batch;
    vocabSrsState.isEarlyPractice = Boolean(earlyPractice);
    vocabSrsState.isRetryRound = false;
    vocabSrsState.graded = false;
    vocabSrsState.lastResult = null;

    const wb = batch.map(item => getExpectedAnswer(item, vocabSrsState.drillMode));
    for (let i = wb.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [wb[i], wb[j]] = [wb[j], wb[i]];
    }
    vocabSrsState.wordBankList = wb;

    renderVocabSrsView();
    window.scrollTo({ top: 0, behavior: "smooth" });
};

window.backToVocabSrsList = function() {
    vocabSrsState.view = "list";
    vocabSrsState.graded = false;
    vocabSrsState.lastResult = null;
    renderVocabSrsView();
    window.scrollTo({ top: 0, behavior: "smooth" });
};

window.retryVocabSrsMissed = function() {
    const missedItems = [];
    vocabSrsState.items.forEach((item, idx) => {
        const inputEl = document.getElementById(`srs-input-${idx}`);
        if (!inputEl) return;
        if (!isAnswerMatch(inputEl.value, item, vocabSrsState.drillMode)) {
            missedItems.push({ ...item });
        }
    });
    if (missedItems.length === 0) return;

    vocabSrsState.items = missedItems;
    vocabSrsState.isRetryRound = true;
    vocabSrsState.graded = false;
    vocabSrsState.lastResult = null;
    vocabSrsState.wordBankList = missedItems.map(item => getExpectedAnswer(item, vocabSrsState.drillMode));
    renderVocabSrsView();
    showToast(`已篩選出 ${missedItems.length} 題再練一次，加深印象！（下次正式驗收將於明天進行）`);
    window.scrollTo({ top: 0, behavior: "smooth" });
};

// ==================== DRILL INPUTS & GRADING ====================
window.onVocabSrsInput = function(qNum) {
    const inputEl = document.getElementById(`srs-input-${qNum}`);
    const clearBtn = document.getElementById(`srs-clear-${qNum}`);
    if (clearBtn && inputEl) {
        clearBtn.classList.toggle("hidden", inputEl.value.trim().length === 0);
    }
    updateVocabSrsProgress();
    updateVocabSrsWordBankUsed();
};

window.clearVocabSrsInput = function(qNum) {
    const inputEl = document.getElementById(`srs-input-${qNum}`);
    if (!inputEl) return;
    inputEl.value = "";
    inputEl.focus();
    onVocabSrsInput(qNum);
};

function updateVocabSrsProgress() {
    const total = vocabSrsState.items.length;
    let filled = 0;
    for (let i = 0; i < total; i++) {
        const el = document.getElementById(`srs-input-${i}`);
        if (el && el.value.trim().length > 0) filled++;
    }
    const pct = total > 0 ? Math.round((filled / total) * 100) : 0;
    const bar = document.getElementById("srs-progress-bar");
    const label = document.getElementById("srs-progress-label");
    if (bar) bar.style.width = `${pct}%`;
    if (label) label.textContent = `已寫 ${filled} / ${total} 題`;
}

function updateVocabSrsWordBankUsed() {
    if (!canUseWordBank() || !wordBankEnabled) return;
    const usedCounts = new Map();
    vocabSrsState.items.forEach((_, qNum) => {
        const el = document.getElementById(`srs-input-${qNum}`);
        const norm = normalizeAnswer(el?.value || "");
        if (norm) usedCounts.set(norm, (usedCounts.get(norm) || 0) + 1);
    });
    (vocabSrsState.wordBankList || []).forEach((w, idx) => {
        const chip = document.getElementById(`srs-wb-chip-${idx}`);
        if (!chip) return;
        const norm = normalizeAnswer(w);
        const avail = usedCounts.get(norm) || 0;
        if (avail > 0) {
            usedCounts.set(norm, avail - 1);
            chip.className = "px-3.5 py-1.5 rounded-xl bg-emerald-50 border-2 border-emerald-200 text-emerald-700/70 line-through font-black text-base sm:text-lg tracking-wide transition";
        } else {
            chip.className = "px-3.5 py-1.5 rounded-xl bg-white border-2 border-amber-200 text-slate-800 font-black text-base sm:text-lg tracking-wide shadow-2xs transition";
        }
    });
}

window.toggleVocabSrsWordBank = function() {
    if (!canUseWordBank()) return;
    wordBankEnabled = !wordBankEnabled;
    const saved = vocabSrsState.items.map((_, i) => document.getElementById(`srs-input-${i}`)?.value || "");
    renderVocabSrsView();
    saved.forEach((v, i) => {
        const el = document.getElementById(`srs-input-${i}`);
        if (el && v) {
            el.value = v;
            onVocabSrsInput(i);
        }
    });
};

window.requestGradeVocabSrs = function() {
    const total = vocabSrsState.items.length;
    if (total === 0) return;

    let emptyCount = 0;
    let firstEmptyIdx = -1;
    for (let i = 0; i < total; i++) {
        const el = document.getElementById(`srs-input-${i}`);
        if (el && el.value.trim().length === 0) {
            emptyCount++;
            if (firstEmptyIdx === -1) firstEmptyIdx = i;
        }
    }

    if (emptyCount === total) {
        showToast("還沒開始作答喔！先寫完題目再送出批改吧！");
        const firstEl = document.getElementById(`srs-input-${0}`);
        if (firstEl) {
            firstEl.scrollIntoView({ behavior: "smooth", block: "center" });
            firstEl.focus();
        }
        return;
    }

    if (emptyCount > 0) {
        openModal(
            `還有 ${emptyCount} 題還沒寫喔！`,
            "空白的題目會被判錯並重設回明天再複習，要先回去補完嗎？",
            "直接批改",
            "回去補寫",
            () => {
                closeModal();
                gradeVocabSrsDrill();
            },
            () => {
                closeModal();
                const target = document.getElementById(`srs-input-${firstEmptyIdx}`);
                if (target) {
                    target.scrollIntoView({ behavior: "smooth", block: "center" });
                    target.focus();
                }
            }
        );
        return;
    }

    gradeVocabSrsDrill();
};

window.gradeVocabSrsDrill = function() {
    const items = vocabSrsState.items;
    const mode = vocabSrsState.drillMode;
    let correctCount = 0;
    let hadDueWords = false;
    const graduatedWords = [];
    const upgradedWords = [];
    const resetWords = [];

    items.forEach((item, qNum) => {
        const inputEl = document.getElementById(`srs-input-${qNum}`);
        const cardEl = document.getElementById(`srs-card-${qNum}`);
        const fbEl = document.getElementById(`srs-feedback-${qNum}`);
        if (!inputEl || !cardEl || !fbEl) return;

        const expected = getExpectedAnswer(item, mode);
        const isCorrect = isAnswerMatch(inputEl.value, item, mode);
        const outcome = applySrsReviewOutcome(item.key, isCorrect);
        if (outcome.wasDue) hadDueWords = true;

        fbEl.classList.remove("hidden");
        if (isCorrect) {
            correctCount++;
            cardEl.classList.remove("border-slate-200/80", "border-rose-300", "bg-rose-50/30");
            cardEl.classList.add("border-emerald-300", "bg-emerald-50/25");
            inputEl.classList.remove("border-slate-300/90", "border-rose-400", "bg-rose-50/40");
            inputEl.classList.add("border-emerald-500", "bg-emerald-50/40");
            fbEl.className = "text-sm font-extrabold text-emerald-700 px-1 flex flex-wrap items-center gap-2";

            if (outcome.status === "graduated") {
                graduatedWords.push(item.word);
                fbEl.innerHTML = `<span>答對了！（${escapeHtml(item.zh)}）已通過 1 個月長期記憶考驗，正式畢業移出錯題本！</span>`;
            } else if (outcome.status === "upgraded") {
                upgradedWords.push(item.word);
                const stepLabel = VOCAB_SRS_STEP_NAMES[outcome.level] || `${outcome.nextDays} 天`;
                fbEl.innerHTML = `<span>答對了！（${escapeHtml(item.zh)}）記憶升至第 ${outcome.level} 階，下次驗收：${stepLabel}後（${escapeHtml(outcome.nextDate)}）</span>`;
            } else {
                const remain = outcome.remainDays || 1;
                fbEl.innerHTML = `<span>答對了！（${escapeHtml(item.zh)}）目前為提前練習，將於 ${remain} 天後到期正式驗收升級。</span>`;
            }
        } else {
            resetWords.push(item.word);
            cardEl.classList.remove("border-slate-200/80", "border-emerald-300", "bg-emerald-50/25");
            cardEl.classList.add("border-rose-300", "bg-rose-50/30");
            inputEl.classList.remove("border-slate-300/90", "border-emerald-500", "bg-emerald-50/40");
            inputEl.classList.add("border-rose-400", "bg-rose-50/40");
            fbEl.className = "text-sm font-extrabold text-rose-600 px-1 flex flex-wrap items-center gap-2";
            const ukTag = item.ukNote ? `<span class="text-xs font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-lg">${escapeHtml(item.ukNote)}</span>` : "";
            fbEl.innerHTML = `
                <span>正確答案：<strong class="underline decoration-2">${escapeHtml(expected)}</strong>（${escapeHtml(item.zh)}）— 已排回明天重新驗收</span>
                ${ukTag}
                <button type="button" onclick="speakText('${escapeJs(expected)}')"
                    class="px-2.5 py-1 rounded-lg bg-white border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-extrabold">
                    🔊 聽發音
                </button>
            `;
        }
    });

    recordPracticeToday();
    saveAppStorage();

    const total = Math.max(1, items.length);
    const scorePctNow = Math.round((correctCount / total) * 100);
    if (!vocabSrsState.graded && typeof recordPracticeHistory === "function") {
        recordPracticeHistory({
            bookId: vocabSrsState.filterBookId === "all" ? "" : vocabSrsState.filterBookId,
            bookTitle: "間隔記憶錯題本",
            unitId: "srs",
            unitBadge: "",
            unitTitle: vocabSrsState.isEarlyPractice ? "提前複習" : "到期驗收",
            mode,
            modeLabel: mode === "listen" ? "聽寫" : "英譯寫字",
            isRetry: true,
            correct: correctCount,
            total,
            score: scorePctNow
        });
    }
    const remainingDueAll = getVocabSrsSummary("all").dueCount;
    const remainingDueFiltered = getVocabSrsSummary(vocabSrsState.filterBookId).dueCount;
    let earnedCoins = 0;
    let coinMessage = "";

    if (hadDueWords && correctCount === total && remainingDueAll === 0) {
        earnedCoins = awardSrsDailyClearCoins();
        coinMessage = earnedCoins > 0
            ? `今日到期錯題全部清空！獲得 +${earnedCoins} 🪙 獎勵金幣！`
            : "今日到期錯題已全部清空！（今日清空獎勵 +30 🪙 已領取）";
    } else if (hadDueWords && correctCount === total && remainingDueAll > 0) {
        coinMessage = `本批全對！今天還剩 ${remainingDueAll} 個到期字，全部清空就能領 +${VOCAB_SRS_DAILY_CLEAR_COINS} 🪙 喔！`;
    } else if (vocabSrsState.isEarlyPractice && correctCount === total) {
        coinMessage = "提前複習全部答對！等到期日再回來驗收就會正式升級喔。";
    }

    vocabSrsState.graded = true;
    vocabSrsState.lastResult = {
        correctCount,
        total,
        graduatedWords,
        upgradedWords,
        resetWords,
        earnedCoins,
        coinMessage,
        remainingDueFiltered,
        remainingDueAll
    };

    const banner = document.getElementById("srs-score-banner");
    if (banner) {
        banner.classList.remove("hidden");
        const scorePct = Math.round((correctCount / total) * 100);
        const gradHtml = graduatedWords.length > 0
            ? `<div class="mt-2 px-3 py-1.5 rounded-xl bg-white/20 text-xs sm:text-sm font-black">正式通過 1 個月考驗畢業：${graduatedWords.map(w => escapeHtml(w)).join("、")}</div>`
            : "";
        const coinHtml = coinMessage
            ? `<div class="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 text-amber-200 text-xs sm:text-sm font-black">${escapeHtml(coinMessage)}</div>`
            : "";

        banner.innerHTML = `
            <div class="text-center sm:text-left">
                <div class="text-xs uppercase tracking-wider font-extrabold text-indigo-100">間隔記憶錯題驗收結算</div>
                <div class="text-2xl sm:text-3xl font-black mt-1">答對 ${correctCount} / ${total} 題！（${scorePct} 分）</div>
                <p class="text-sm text-indigo-50 mt-1">
                    ${correctCount === total
                        ? "太棒了！記憶越來越牢固，時間拉長也不怕忘記！"
                        : `有 ${total - correctCount} 題忘記了，已自動排回明天再驗收一次，現在也可以先點「只重練錯題」加深印象。`}
                </p>
                ${gradHtml}
                ${coinHtml}
            </div>
            <div class="flex flex-wrap justify-center gap-2.5">
                ${correctCount < total ? `
                    <button type="button" onclick="retryVocabSrsMissed()"
                        class="px-5 py-3 rounded-2xl bg-white text-brand-700 font-extrabold text-sm hover:bg-indigo-50 transition shadow">
                        只重練這 ${total - correctCount} 題錯題
                    </button>
                ` : ""}
                ${remainingDueFiltered > 0 ? `
                    <button type="button" onclick="startVocabSrsDrill('${escapeJs(mode)}', false)"
                        class="px-5 py-3 rounded-2xl bg-amber-300 text-slate-900 font-extrabold text-sm hover:bg-amber-200 transition shadow">
                        繼續下一批到期複習（剩 ${remainingDueFiltered} 字） →
                    </button>
                ` : ""}
                <button type="button" onclick="backToVocabSrsList()"
                    class="px-4 py-3 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/30 text-white font-extrabold text-sm transition">
                    回到錯題清單
                </button>
                <button type="button" onclick="openPetRoom()"
                    class="px-4 py-3 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/30 text-white font-extrabold text-sm transition">
                    🐾 去寵物小屋
                </button>
            </div>
        `;
        banner.scrollIntoView({ behavior: "smooth", block: "center" });
    }

    if (correctCount === total) {
        playChime(graduatedWords.length > 0 || earnedCoins > 0 ? "perfect" : "pass");
        launchConfetti(graduatedWords.length > 0 || earnedCoins > 0 ? 95 : 55);
    }

    renderRewardsUI();
    renderProfileHeaderUI();
    if (typeof renderBookGuideBar === "function") renderBookGuideBar();
};

// ==================== RENDERERS ====================
function renderMemoryDots(level) {
    const lv = Math.max(0, Math.min(VOCAB_SRS_INTERVALS.length, Number(level || 0)));
    return VOCAB_SRS_STEP_NAMES.map((label, idx) => {
        const done = idx < lv;
        const current = idx === lv;
        return `<span title="${label}" class="px-1.5 py-0.5 rounded-md text-[10px] font-extrabold ${
            done
                ? "bg-emerald-100 text-emerald-700"
                : (current ? "bg-amber-100 text-amber-800 border border-amber-300" : "bg-slate-100 text-slate-400")
        }">${label}</span>`;
    }).join("");
}

function renderVocabSrsView() {
    const container = document.getElementById("vocab-srs-content");
    if (!container) return;

    if (vocabSrsState.view === "drill") {
        renderVocabSrsDrillView(container);
    } else {
        renderVocabSrsListView(container);
    }
}

function renderVocabSrsListView(container) {
    const summary = getVocabSrsSummary(vocabSrsState.filterBookId);
    const allSummary = getVocabSrsSummary("all");

    // Build book filter buttons
    const availableBooks = [];
    const seen = new Set();
    for (const entry of allSummary.allList) {
        if (entry.bookId && !seen.has(entry.bookId)) {
            seen.add(entry.bookId);
            const b = findBook(entry.bookId);
            availableBooks.push({ id: entry.bookId, title: b?.title || entry.bookTitle || entry.bookId });
        }
    }
    const ketBook = findBook("ket-a2");
    if (ketBook && !seen.has("ket-a2")) {
        availableBooks.unshift({ id: "ket-a2", title: ketBook.title });
    }

    const filterButtonsHtml = `
        <div class="flex flex-wrap items-center gap-2">
            <button type="button" onclick="setVocabSrsFilter('all')"
                class="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-extrabold border transition ${
                    vocabSrsState.filterBookId === "all"
                        ? "bg-brand-600 text-white border-brand-600"
                        : "bg-white text-slate-700 border-slate-200 hover:border-brand-300"
                }">
                全部單字本（${allSummary.total}）
            </button>
            ${availableBooks.map(b => {
                const count = getVocabSrsSummary(b.id).total;
                const active = vocabSrsState.filterBookId === b.id;
                return `
                    <button type="button" onclick="setVocabSrsFilter('${escapeJs(b.id)}')"
                        class="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-extrabold border transition ${
                            active
                                ? "bg-brand-600 text-white border-brand-600"
                                : "bg-white text-slate-700 border-slate-200 hover:border-brand-300"
                        }">
                        ${escapeHtml(b.title)}（${count}）
                    </button>
                `;
            }).join("")}
        </div>
    `;

    const dueBatchSize = Math.min(VOCAB_SRS_BATCH_MAX, summary.dueCount);
    const upcomingBatchSize = Math.min(VOCAB_SRS_BATCH_MAX, summary.upcomingCount);

    let actionPanelHtml = "";
    if (summary.dueCount > 0) {
        actionPanelHtml = `
            <div class="bg-gradient-to-r from-amber-50 to-orange-50 border-2 border-amber-200 rounded-3xl p-5 space-y-3.5">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                        <div class="text-base sm:text-lg font-black text-slate-800">今日到期複習：共 ${summary.dueCount} 個單字</div>
                        <p class="text-xs sm:text-sm text-slate-600 mt-0.5">
                            ${summary.dueCount > VOCAB_SRS_BATCH_MAX
                                ? `先練習前 ${dueBatchSize} 題，全部到期單字答對清空即可領 +${VOCAB_SRS_DAILY_CLEAR_COINS} 金幣！`
                                : `把這 ${summary.dueCount} 個到期字全部答對清空，即可領 +${VOCAB_SRS_DAILY_CLEAR_COINS} 金幣（每日限領一次）！`}
                        </p>
                    </div>
                </div>
                <div class="flex flex-wrap gap-2.5">
                    <button type="button" onclick="startVocabSrsDrill('def', false)"
                        class="px-5 py-3 rounded-2xl bg-brand-600 hover:bg-brand-700 active:scale-98 text-white font-extrabold text-sm shadow-sm transition">
                        開始到期複習：英譯寫字（${dueBatchSize} 題） →
                    </button>
                    <button type="button" onclick="startVocabSrsDrill('listen', false)"
                        class="px-5 py-3 rounded-2xl bg-sky-600 hover:bg-sky-700 active:scale-98 text-white font-extrabold text-sm shadow-sm transition">
                        開始到期複習：聽寫模式（${dueBatchSize} 題） →
                    </button>
                </div>
            </div>
        `;
    } else if (summary.total > 0) {
        actionPanelHtml = `
            <div class="bg-emerald-50/80 border border-emerald-200 rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                    <div class="text-base font-black text-emerald-900">今天的到期複習已全部清空</div>
                    <p class="text-xs sm:text-sm text-emerald-800/80 mt-0.5">
                        還有 ${summary.upcomingCount} 個單字正在等待下次時間考驗（提前練習可加深印象，到期日再驗收才會升級）。
                    </p>
                </div>
                <div class="flex flex-wrap gap-2 shrink-0">
                    <button type="button" onclick="startVocabSrsDrill('def', true)"
                        class="px-4 py-2.5 rounded-xl bg-white hover:bg-emerald-100 border border-emerald-300 text-emerald-900 font-extrabold text-xs sm:text-sm transition">
                        提前練習英譯（${upcomingBatchSize} 題）
                    </button>
                    <button type="button" onclick="startVocabSrsDrill('listen', true)"
                        class="px-4 py-2.5 rounded-xl bg-white hover:bg-emerald-100 border border-emerald-300 text-emerald-900 font-extrabold text-xs sm:text-sm transition">
                        提前練習聽寫（${upcomingBatchSize} 題）
                    </button>
                </div>
            </div>
        `;
    } else {
        actionPanelHtml = `
            <div class="bg-white border border-dashed border-slate-300 rounded-3xl p-8 text-center space-y-2">
                <div class="text-lg font-black text-slate-700">目前這個範圍沒有錯題</div>
                <p class="text-xs sm:text-sm text-slate-500 max-w-md mx-auto leading-relaxed">
                    平時做聽寫、英譯寫字或句子填空時，只要有寫錯的單字，就會自動收錄進這裡，並照「1天 → 3天 → 1週 → 2週 → 1個月」的節奏提醒複習！
                </p>
            </div>
        `;
    }

    const renderEntryCard = (entry, isDue) => {
        const daysLeft = srsDiffDays(summary.today, entry.nextReviewDate || summary.today);
        const dueBadge = isDue
            ? `<span class="px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-700 font-extrabold text-xs">${daysLeft < 0 ? `已到期（逾期 ${Math.abs(daysLeft)} 天）` : "今日到期"}</span>`
            : `<span class="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 font-bold text-xs">${daysLeft} 天後複習（${escapeHtml(entry.nextReviewDate)}）</span>`;
        const ukTag = entry.ukNote
            ? `<span class="px-2 py-0.5 rounded-lg bg-indigo-50 text-indigo-700 text-[11px] font-bold">${escapeHtml(entry.ukNote)}</span>`
            : "";

        return `
            <div class="bg-white rounded-2xl p-4 border ${isDue ? "border-amber-200" : "border-slate-200/80"} shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div class="space-y-1.5 min-w-0">
                    <div class="flex flex-wrap items-center gap-2">
                        <span class="text-lg font-black text-slate-800">${escapeHtml(entry.word)}</span>
                        <span class="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[11px] font-bold">${escapeHtml(entry.pos || "word")}</span>
                        ${ukTag}
                        <span class="text-sm font-bold text-slate-600">${escapeHtml(entry.zh)}</span>
                    </div>
                    <div class="flex flex-wrap items-center gap-1.5">
                        ${renderMemoryDots(entry.level)}
                        <span class="text-[11px] font-bold text-slate-400 ml-1">${escapeHtml(entry.bookTitle || "")} · ${escapeHtml(entry.unitBadge || "")} · 錯 ${entry.wrongCount || 1} 次</span>
                    </div>
                </div>
                <div class="flex flex-wrap items-center gap-2 shrink-0">
                    ${dueBadge}
                    <button type="button" onclick="speakText('${escapeJs(entry.word)}')"
                        class="px-3 py-1.5 rounded-xl bg-brand-50 hover:bg-brand-100 text-brand-700 font-extrabold text-xs transition">
                        🔊 發音
                    </button>
                    <button type="button" onclick="removeVocabMistake('${escapeJs(entry.key)}')"
                        class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-slate-500 font-bold text-xs transition">
                        已會移出
                    </button>
                </div>
            </div>
        `;
    };

    container.innerHTML = `
        <!-- Top Header -->
        <div class="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/80 shadow-xs space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-3">
                <div class="space-y-1">
                    <button type="button" onclick="closeVocabSrsView()"
                        class="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-xs transition mb-1">
                        ← 返回單字練習
                    </button>
                    <h2 class="text-xl sm:text-2xl font-black text-slate-800 tracking-tight">${escapeHtml(getActiveProfileMeta().name)} 的間隔記憶錯題本</h2>
                    <p class="text-xs sm:text-sm text-slate-500 font-medium">
                        依序通過「1 天 → 3 天 → 1 週 → 2 週 → 1 個月」五次到期驗收後正式畢業，寫錯會排回明天重新確認。
                    </p>
                </div>
            </div>

            <!-- 3 Clean Stat Cards -->
            <div class="grid grid-cols-3 gap-2.5 text-center">
                <div class="rounded-2xl p-3 border ${summary.dueCount > 0 ? "bg-amber-50 border-amber-200" : "bg-slate-50 border-slate-100"}">
                    <div class="text-2xl font-black ${summary.dueCount > 0 ? "text-amber-600" : "text-emerald-600"}">${summary.dueCount}</div>
                    <div class="text-[11px] font-bold text-slate-500 mt-0.5">今日到期複習</div>
                </div>
                <div class="bg-slate-50 rounded-2xl p-3 border border-slate-100">
                    <div class="text-2xl font-black text-slate-800">${summary.total}</div>
                    <div class="text-[11px] font-bold text-slate-500 mt-0.5">追蹤中錯題</div>
                </div>
                <div class="bg-slate-50 rounded-2xl p-3 border border-slate-100">
                    <div class="text-2xl font-black text-emerald-600">${summary.graduatedCount}</div>
                    <div class="text-[11px] font-bold text-slate-500 mt-0.5">滿月畢業字數</div>
                </div>
            </div>

            ${filterButtonsHtml}
        </div>

        ${actionPanelHtml}

        ${summary.dueList.length > 0 ? `
            <div class="space-y-2.5">
                <h3 class="text-sm font-black text-slate-700 px-1">今日到期單字（${summary.dueList.length}）</h3>
                <div class="space-y-2.5">
                    ${summary.dueList.map(e => renderEntryCard(e, true)).join("")}
                </div>
            </div>
        ` : ""}

        ${summary.upcomingList.length > 0 ? `
            <div class="space-y-2.5">
                <h3 class="text-sm font-black text-slate-500 px-1">等待下次時間考驗（${summary.upcomingList.length}）</h3>
                <div class="space-y-2.5">
                    ${summary.upcomingList.map(e => renderEntryCard(e, false)).join("")}
                </div>
            </div>
        ` : ""}
    `;
}

function renderVocabSrsDrillView(container) {
    const items = vocabSrsState.items;
    const mode = vocabSrsState.drillMode;
    const isListen = mode === "listen";
    const allowedWb = canUseWordBank();

    const wbHtml = (allowedWb && wordBankEnabled && vocabSrsState.wordBankList.length > 0)
        ? `
            <div id="srs-word-bank" class="md:sticky md:top-[70px] md:z-20 rounded-3xl p-4 bg-amber-50/95 backdrop-blur-sm border-2 border-amber-200 shadow-sm space-y-2">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <span class="text-xs font-black text-amber-900">本輪單字庫（看上面的字填進下面空格喔！）</span>
                    <button type="button" onclick="toggleVocabSrsWordBank()"
                        class="px-2.5 py-1 rounded-xl bg-white hover:bg-amber-100 border border-amber-300 text-amber-900 font-extrabold text-xs transition shadow-2xs">
                        隱藏字庫
                    </button>
                </div>
                <div class="flex flex-wrap gap-2 max-h-36 overflow-y-auto pt-0.5">
                    ${vocabSrsState.wordBankList.map((w, idx) => `
                        <span id="srs-wb-chip-${idx}"
                            class="px-3.5 py-1.5 rounded-xl bg-white border-2 border-amber-200 text-slate-800 font-black text-base sm:text-lg tracking-wide shadow-2xs transition">
                            ${escapeHtml(w)}
                        </span>
                    `).join("")}
                </div>
            </div>
        `
        : "";

    const questionsHtml = items.map((item, qNum) => {
        const expected = getExpectedAnswer(item, mode);
        const letterHint = buildLetterCountHint(expected);
        const stepLabel = VOCAB_SRS_STEP_NAMES[Math.min(Number(item.level || 0), VOCAB_SRS_STEP_NAMES.length - 1)];

        if (isListen) {
            return `
                <div id="srs-card-${qNum}" class="bg-white rounded-3xl p-5 sm:p-6 border-2 border-slate-200/80 shadow-2xs transition space-y-3.5">
                    <div class="flex flex-wrap items-center gap-2">
                        <span class="px-3 py-1 rounded-full bg-sky-100 text-sky-800 font-black text-xs">第 ${qNum + 1} 題</span>
                        <span class="px-2.5 py-0.5 rounded-lg bg-slate-100 text-slate-600 font-bold text-xs">${escapeHtml(item.pos || "word")}</span>
                        <span class="px-2.5 py-0.5 rounded-lg bg-amber-50 text-amber-800 font-bold text-xs">目前考驗：${stepLabel}</span>
                        <button type="button" onclick="speakText('${escapeJs(expected)}', 0.65)"
                            class="px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 font-extrabold text-xs transition">
                            慢速再唸一次
                        </button>
                        <button type="button" onclick="toggleSingleHint('srs-zh-hint-${qNum}')"
                            class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-xs transition">
                            中文提示
                        </button>
                        <button type="button" onclick="toggleSingleHint('srs-letter-hint-${qNum}')"
                            class="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 font-extrabold text-xs transition">
                            字數提示
                        </button>
                    </div>
                    <div class="flex flex-wrap gap-2">
                        <p id="srs-zh-hint-${qNum}" class="hidden text-xs sm:text-sm font-bold text-slate-600 bg-slate-100 px-3 py-1.5 rounded-xl">
                            中文意思：${escapeHtml(item.zh)}
                        </p>
                        <p id="srs-letter-hint-${qNum}" class="hidden text-xs sm:text-sm font-mono font-bold text-amber-800 bg-amber-50 border border-amber-200/70 px-3 py-1.5 rounded-xl">
                            提示：${escapeHtml(letterHint)}
                        </p>
                    </div>
                    <div class="space-y-2">
                        <div class="flex items-center gap-3">
                            <button type="button" onclick="speakText('${escapeJs(expected)}', 0.88)"
                                title="點擊聽發音"
                                class="w-[60px] h-[60px] sm:w-[66px] sm:h-[66px] rounded-2xl bg-sky-500 hover:bg-sky-600 active:scale-95 text-white text-2xl sm:text-3xl shadow-md flex items-center justify-center shrink-0 transition">
                                🔊
                            </button>
                            <div class="relative flex-1 flex items-center">
                                <input type="text" id="srs-input-${qNum}"
                                    inputmode="text" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" enterkeyhint="next"
                                    placeholder="點左邊喇叭聽發音，寫下聽到的單字..."
                                    oninput="onVocabSrsInput(${qNum})"
                                    onkeydown="if(event.key==='Enter'){ event.preventDefault(); focusNextInput('srs-input-', ${qNum + 1}); }"
                                    class="pencil-input w-full rounded-2xl border-2 border-slate-300/90 bg-slate-50/40 focus:bg-white pl-5 pr-14 py-3.5 font-extrabold text-slate-800 placeholder:text-slate-300 placeholder:font-semibold focus:outline-none focus:border-sky-500 focus:ring-4 focus:ring-sky-100 transition">
                                <button type="button" id="srs-clear-${qNum}" onclick="clearVocabSrsInput(${qNum})" title="清除重寫"
                                    class="hidden absolute right-3 w-9 h-9 rounded-xl bg-slate-200/80 hover:bg-slate-300 text-slate-600 font-extrabold text-sm flex items-center justify-center transition">
                                    ✕
                                </button>
                            </div>
                        </div>
                        <div id="srs-feedback-${qNum}" class="hidden text-sm font-extrabold px-1 flex flex-wrap items-center gap-2"></div>
                    </div>
                </div>
            `;
        }

        return `
            <div id="srs-card-${qNum}" class="bg-white rounded-3xl p-5 sm:p-6 border-2 border-slate-200/80 shadow-2xs transition space-y-4">
                <div class="space-y-2">
                    <div class="flex flex-wrap items-center gap-2">
                        <span class="px-3 py-1 rounded-full bg-brand-100 text-brand-700 font-black text-xs">第 ${qNum + 1} 題</span>
                        <span class="px-2.5 py-0.5 rounded-lg bg-slate-100 text-slate-600 font-bold text-xs">${escapeHtml(item.pos || "word")}</span>
                        <span class="px-2.5 py-0.5 rounded-lg bg-amber-50 text-amber-800 font-bold text-xs">目前考驗：${stepLabel}</span>
                        <button type="button" onclick="speakText('${escapeJs(item.enDef)}', 0.86)"
                            class="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-brand-700 font-extrabold text-xs transition">
                            🔊 念出英文釋義
                        </button>
                        <button type="button" onclick="toggleSingleHint('srs-zh-hint-${qNum}')"
                            class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-xs transition">
                            中文提示
                        </button>
                        <button type="button" onclick="toggleSingleHint('srs-letter-hint-${qNum}')"
                            class="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 font-extrabold text-xs transition">
                            字數提示
                        </button>
                    </div>
                    <p class="text-lg sm:text-xl font-extrabold text-slate-800 leading-snug pt-0.5">"${escapeHtml(item.enDef)}"</p>
                    <div class="flex flex-wrap gap-2">
                        <p id="srs-zh-hint-${qNum}" class="hidden text-xs sm:text-sm font-bold text-slate-600 bg-slate-100 px-3 py-1.5 rounded-xl">
                            中文意思：${escapeHtml(item.zh)}
                        </p>
                        <p id="srs-letter-hint-${qNum}" class="hidden text-xs sm:text-sm font-mono font-bold text-amber-800 bg-amber-50 border border-amber-200/70 px-3 py-1.5 rounded-xl">
                            提示：${escapeHtml(letterHint)}
                        </p>
                    </div>
                </div>
                <div class="space-y-2">
                    <div class="relative flex items-center">
                        <input type="text" id="srs-input-${qNum}"
                            inputmode="text" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" enterkeyhint="next"
                            placeholder="在這裡寫下英文單字..."
                            oninput="onVocabSrsInput(${qNum})"
                            onkeydown="if(event.key==='Enter'){ event.preventDefault(); focusNextInput('srs-input-', ${qNum + 1}); }"
                            class="pencil-input w-full rounded-2xl border-2 border-slate-300/90 bg-slate-50/40 focus:bg-white pl-5 pr-14 py-3.5 font-extrabold text-slate-800 placeholder:text-slate-300 placeholder:font-semibold focus:outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-100 transition">
                        <button type="button" id="srs-clear-${qNum}" onclick="clearVocabSrsInput(${qNum})" title="清除重寫"
                            class="hidden absolute right-3 w-9 h-9 rounded-xl bg-slate-200/80 hover:bg-slate-300 text-slate-600 font-extrabold text-sm flex items-center justify-center transition">
                            ✕
                        </button>
                    </div>
                    <div id="srs-feedback-${qNum}" class="hidden text-sm font-extrabold px-1 flex flex-wrap items-center gap-2"></div>
                </div>
            </div>
        `;
    }).join("");

    container.innerHTML = `
        <div class="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200/80 shadow-2xs space-y-3.5">
            <div class="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <button type="button" onclick="backToVocabSrsList()"
                        class="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-xs transition mb-1.5">
                        ← 回到錯題清單
                    </button>
                    <h3 class="font-black text-slate-800 text-base sm:text-lg">
                        ${vocabSrsState.isEarlyPractice ? "提前練習" : "今日到期驗收"} · ${isListen ? "聽寫模式" : "英譯寫字模式"}（${items.length} 題）
                    </h3>
                    <p class="text-xs sm:text-sm text-slate-500 mt-0.5">
                        ${vocabSrsState.isEarlyPractice
                            ? "提前練習可加深印象；正式升級會於預定到期日驗收時進行。"
                            : "全部寫完後一次送出批改，答對就會升級拉長複習間隔！"}
                    </p>
                </div>
                <div class="flex flex-wrap items-center gap-2">
                    ${allowedWb ? `
                        <button type="button" onclick="toggleVocabSrsWordBank()"
                            class="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold ${wordBankEnabled ? "bg-amber-100 text-amber-900" : "bg-slate-100 text-slate-700"} transition">
                            ${wordBankEnabled ? "隱藏單字庫" : "顯示單字庫"}
                        </button>
                    ` : ""}
                    <button type="button" onclick="toggleSpeechRate()"
                        class="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold bg-indigo-50 text-brand-700 hover:bg-indigo-100 transition">
                        ${slowSpeech ? "語速：慢速清晰" : "語速：正常"}
                    </button>
                </div>
            </div>
            <div class="flex items-center gap-3 pt-1">
                <div class="flex-1 h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div id="srs-progress-bar" class="h-full ${isListen ? "bg-sky-500" : "bg-brand-500"} rounded-full transition-all duration-300" style="width: 0%"></div>
                </div>
                <span id="srs-progress-label" class="text-xs font-extrabold text-slate-500 whitespace-nowrap">已寫 0 / ${items.length} 題</span>
            </div>
        </div>

        <div id="srs-score-banner" class="hidden rounded-3xl p-5 sm:p-6 bg-gradient-to-r from-brand-600 to-indigo-600 text-white shadow-lg flex flex-col sm:flex-row items-center justify-between gap-4"></div>

        ${wbHtml}

        <div class="space-y-5">
            ${questionsHtml}
        </div>

        <div class="flex flex-col items-center gap-2.5 pt-3 pb-10">
            <button type="button" onclick="requestGradeVocabSrs()"
                class="w-full sm:w-auto min-w-[260px] px-8 py-4 rounded-2xl ${isListen ? "bg-sky-600 hover:bg-sky-700" : "bg-brand-600 hover:bg-brand-700"} active:scale-98 text-white font-black text-base sm:text-lg shadow-lg transition">
                全部寫完了，送出批改
            </button>
        </div>
    `;

    updateVocabSrsProgress();
    updateVocabSrsWordBankUsed();
}
