// ==================== INTERACTIVE PHONICS LAB MODULE ====================
// Systematic 8-stage sight-to-sound & sound-to-pattern reflex trainer.
// Zero handwriting required — fast tapping, color-coded chunks, Combo streaks, and coin rewards!

let phonicsData = null;
let phonicsStoriesData = null;
let phonicsView = "map"; // 'map' | 'stage' | 'blitz' | 'stories' | 'mistakes' | 'mistakes-drill'
let phonicsActiveStageId = null;
let phonicsActiveGroup = null; // null = full stage mix, or group name string
let phonicsStageTab = "learn"; // 'learn' | 'listen' | 'decode' | 'story'
let phonicsMagicFlipped = new Set();

// Interactive Decodable Story Reader state
let phonicsStoryState = {
    activeStoryId: null,
    highlightOn: true,
    showZh: false,
    activeSentenceIdx: -1,
    playingFull: false,
    playRunId: 0,
    tappedWord: null, // { display, speakText, markup, zh }
    answers: {},      // { [storyId]: { [qIdx]: selectedOptIdx } }
    wrongAttempt: {}  // { [storyId]: { [qIdx]: wrongOptIdx } }
};

// Active quick-tap drill state
let phonicsQuiz = {
    mode: null, // 'listen' | 'decode' | 'blitz'
    stageId: null,
    groupName: null, // null = full stage mix, or specific family group name
    source: "stage", // 'stage' | 'blitz' | 'mistakes'
    isRetry: false,
    questions: [],
    missed: [],
    graduatedWords: [],
    index: 0,
    correct: 0,
    combo: 0,
    maxCombo: 0,
    answered: false,
    autoTimer: null
};

async function ensurePhonicsDataLoaded() {
    if (phonicsData && phonicsStoriesData) return phonicsData;
    const [rulesRes, storiesRes] = await Promise.all([
        fetch("./data/phonics-rules.json", { cache: "no-cache" }),
        fetch("./data/phonics-stories.json", { cache: "no-cache" })
    ]);
    if (!rulesRes.ok) throw new Error(`HTTP ${rulesRes.status} (phonics-rules.json)`);
    if (!storiesRes.ok) throw new Error(`HTTP ${storiesRes.status} (phonics-stories.json)`);
    phonicsData = await rulesRes.json();
    phonicsStoriesData = await storiesRes.json();
    return phonicsData;
}

function getStoriesForStage(stageId) {
    return (phonicsStoriesData?.stories || []).filter(s => s.stageId === stageId);
}

function getStoryById(storyId) {
    return (phonicsStoriesData?.stories || []).find(s => s.id === storyId) || null;
}

function getPhonicsProgress(stageId) {
    const map = userState.phonicsProgress || (userState.phonicsProgress = {});
    const p = map[stageId];
    return {
        learn: Boolean(p?.learn),
        listen: Number(p?.listen || 0),
        decode: Number(p?.decode || 0),
        stories: Array.isArray(p?.stories) ? [...p.stories] : [],
        groups: (p?.groups && typeof p.groups === "object") ? p.groups : {}
    };
}

function getPhonicsGroupStatus(stageId, groupName) {
    const p = getPhonicsProgress(stageId);
    const g = p.groups?.[groupName] || {};
    const listen = Number(g.listen || 0);
    const decode = Number(g.decode || 0);
    return {
        listen,
        decode,
        mastered: listen > 0 || decode > 0,
        bothMastered: listen > 0 && decode > 0
    };
}

function awardPhonicsGroupPass(stageId, groupName, mode, level = 1, coinAmount = 10) {
    const map = userState.phonicsProgress || (userState.phonicsProgress = {});
    const existing = getPhonicsProgress(stageId);
    const groups = { ...(existing.groups || {}) };
    const prev = groups[groupName] || { listen: 0, decode: 0 };
    if (mode === "listen" && level > Number(prev.listen || 0)) prev.listen = level;
    if (mode === "decode" && level > Number(prev.decode || 0)) prev.decode = level;
    groups[groupName] = prev;
    existing.groups = groups;
    map[stageId] = existing;

    const claimKey = `${getTodayStr()}::phonics::group::${stageId}::${groupName}::${mode}`;
    const claims = userState.dailyCoinClaims || (userState.dailyCoinClaims = {});
    let earnedCoins = 0;
    if (coinAmount > 0 && level > 0 && !claims[claimKey]?.claimed) {
        claims[claimKey] = { claimed: true };
        userState.coins = (userState.coins || 0) + coinAmount;
        earnedCoins = coinAmount;
    }

    recordPracticeToday();
    saveAppStorage();
    renderProfileHeaderUI();
    renderRewardsUI();
    return earnedCoins;
}

function getStageStoryStarLevel(stageId) {
    const p = getPhonicsProgress(stageId);
    const totalInStage = getStoriesForStage(stageId).length;
    if (p.stories.length === 0) return 0;
    if (totalInStage > 0 && p.stories.length >= totalInStage) return 2;
    return 1;
}

function countPhonicsStageStars(stageId) {
    const p = getPhonicsProgress(stageId);
    return (p.learn ? 1 : 0) + (p.listen > 0 ? 1 : 0) + (p.decode > 0 ? 1 : 0) + (p.stories.length > 0 ? 1 : 0);
}

function countAllPhonicsStars() {
    if (!phonicsData) return { earned: 0, max: 32 };
    const max = phonicsData.stages.length * 4;
    const earned = phonicsData.stages.reduce((acc, s) => acc + countPhonicsStageStars(s.id), 0);
    return { earned, max };
}

function countCompletedStoriesTotal() {
    if (!phonicsStoriesData) return { done: 0, total: 0 };
    const total = phonicsStoriesData.stories.length;
    const map = userState.phonicsProgress || {};
    const doneSet = new Set();
    Object.values(map).forEach(p => {
        if (Array.isArray(p?.stories)) p.stories.forEach(id => doneSet.add(id));
    });
    return { done: doneSet.size, total };
}

function awardPhonicsStoryComplete(stageId, storyId, coinAmount = 15) {
    const map = userState.phonicsProgress || (userState.phonicsProgress = {});
    const existing = getPhonicsProgress(stageId);
    if (!existing.stories.includes(storyId)) {
        existing.stories.push(storyId);
    }
    map[stageId] = existing;

    const claimKey = `${getTodayStr()}::phonics::story::${storyId}`;
    const claims = userState.dailyCoinClaims || (userState.dailyCoinClaims = {});
    let earnedCoins = 0;
    if (coinAmount > 0 && !claims[claimKey]?.claimed) {
        claims[claimKey] = { claimed: true };
        userState.coins = (userState.coins || 0) + coinAmount;
        earnedCoins = coinAmount;
    }

    recordPracticeToday();
    saveAppStorage();
    renderProfileHeaderUI();
    renderRewardsUI();
    return earnedCoins;
}

function awardPhonicsStarAndCoins(stageId, kind, level = 1, coinAmount = 15) {
    const map = userState.phonicsProgress || (userState.phonicsProgress = {});
    const existing = getPhonicsProgress(stageId);
    if (kind === "learn" && !existing.learn) existing.learn = true;
    if (kind === "listen" && level > existing.listen) existing.listen = level;
    if (kind === "decode" && level > existing.decode) existing.decode = level;
    if (stageId !== "blitz") {
        map[stageId] = existing;
    }

    // Daily anti-farm coin cap per (stageId, kind)
    const claimKey = `${getTodayStr()}::phonics::${stageId}::${kind}`;
    const claims = userState.dailyCoinClaims || (userState.dailyCoinClaims = {});
    let earnedCoins = 0;
    if (coinAmount > 0 && !claims[claimKey]?.claimed) {
        claims[claimKey] = { claimed: true };
        userState.coins = (userState.coins || 0) + coinAmount;
        earnedCoins = coinAmount;
    }

    recordPracticeToday();
    saveAppStorage();
    renderProfileHeaderUI();
    renderRewardsUI();
    return earnedCoins;
}

// ==================== PHONICS MISTAKE NOTEBOOK HELPERS ====================
const PHONICS_MISTAKE_GRADUATE_STREAK = 5;

function phonicsMistakeKey(ruleId, word) {
    return `${ruleId}::${String(word || "").toLowerCase()}`;
}

function getPhonicsMistakesMap() {
    return userState.phonicsMistakes || (userState.phonicsMistakes = {});
}

function getResolvedPhonicsMistakes() {
    if (!phonicsData) return [];
    const map = getPhonicsMistakesMap();
    const itemByKey = new Map();
    for (const item of getAllRuleItems()) {
        itemByKey.set(phonicsMistakeKey(item.ruleId, item.word), item);
    }
    const list = [];
    for (const [key, entry] of Object.entries(map)) {
        const item = itemByKey.get(key);
        if (!item) continue;
        list.push({
            key,
            item,
            wrongCount: Number(entry?.wrongCount || 1),
            streakRight: Number(entry?.streakRight || 0),
            lastMissedAt: Number(entry?.lastMissedAt || 0)
        });
    }
    list.sort((a, b) => (b.wrongCount - a.wrongCount) || (b.lastMissedAt - a.lastMissedAt));
    return list;
}

function recordPhonicsMistake(item) {
    if (!item) return;
    const key = phonicsMistakeKey(item.ruleId, item.word);
    const map = getPhonicsMistakesMap();
    const prev = map[key];
    map[key] = {
        key,
        stageId: item.stageId,
        ruleId: item.ruleId,
        word: item.word,
        wrongCount: Number(prev?.wrongCount || 0) + 1,
        streakRight: 0,
        lastMissedAt: Date.now()
    };
    saveAppStorage();
}

function recordPhonicsCorrectForMistakes(item) {
    if (!item) return null;
    const key = phonicsMistakeKey(item.ruleId, item.word);
    const map = getPhonicsMistakesMap();
    const entry = map[key];
    if (!entry) return null;

    const nextStreak = Number(entry.streakRight || 0) + 1;
    if (nextStreak >= PHONICS_MISTAKE_GRADUATE_STREAK) {
        delete map[key];
        saveAppStorage();
        return { status: "graduated", streak: nextStreak };
    }
    entry.streakRight = nextStreak;
    saveAppStorage();
    return { status: "progress", streak: nextStreak };
}

function awardPhonicsBonusCoins(claimSuffix, coinAmount = 10) {
    const claimKey = `${getTodayStr()}::phonics::${claimSuffix}`;
    const claims = userState.dailyCoinClaims || (userState.dailyCoinClaims = {});
    let earnedCoins = 0;
    if (coinAmount > 0 && !claims[claimKey]?.claimed) {
        claims[claimKey] = { claimed: true };
        userState.coins = (userState.coins || 0) + coinAmount;
        earnedCoins = coinAmount;
    }
    recordPracticeToday();
    saveAppStorage();
    renderProfileHeaderUI();
    renderRewardsUI();
    return earnedCoins;
}

// Clear, unhurried pronunciation tailored for Phonics Lab (short words won't get clipped!)
window.phonicsSpeak = function(text, extraSlow = false) {
    if (!("speechSynthesis" in window)) {
        showToast("您的瀏覽器不支援語音朗讀功能。");
        return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(String(text || "").replace(/\.\.\./g, " "));
    utterance.lang = "en-US";
    utterance.rate = (extraSlow || slowSpeech) ? 0.42 : 0.5;
    window.speechSynthesis.speak(utterance);
};

// Render blanked word using a clean single continuous slot instead of separated underscores
function renderPhonicsBlank(blankStr) {
    const safe = escapeHtml(blankStr || "");
    const slot = `<span class="inline-flex items-center justify-center min-w-[2.6rem] h-12 sm:h-14 px-2 mx-1.5 rounded-2xl bg-white border-2 border-dashed border-sky-400 text-sky-400 text-2xl sm:text-3xl font-black align-middle shadow-2xs">?</span>`;
    return safe.replace(/\s*___\s*/g, slot);
}

// Render color-coded phonics chunk markup: {hl:..}, {silent:..}, {magic:..}
window.renderPhonicsMarkup = function(markup, large = false) {
    const sizeText = large ? "text-4xl sm:text-5xl" : "text-xl sm:text-2xl";
    const safe = escapeHtml(markup || "");
    const html = safe
        .replace(/\{hl:([^}]+)\}/g, `<span class="px-1.5 py-0.5 mx-0.5 rounded-xl bg-brand-100 text-brand-700 border-b-2 border-brand-400">$1</span>`)
        .replace(/\{magic:([^}]+)\}/g, `<span class="px-1.5 py-0.5 mx-0.5 rounded-xl bg-amber-100 text-amber-700 border-b-2 border-amber-400" title="不發音的魔法 e">$1</span>`)
        .replace(/\{silent:([^}]+)\}/g, `<span class="px-1 mx-0.5 rounded-lg bg-slate-100 text-slate-400 line-through decoration-rose-400 decoration-2" title="不發音">$1</span>`);
    return `<span class="font-black tracking-wide text-slate-800 ${sizeText}">${html}</span>`;
};

function clearPhonicsTimer() {
    if (phonicsQuiz.autoTimer) {
        clearTimeout(phonicsQuiz.autoTimer);
        phonicsQuiz.autoTimer = null;
    }
    stopPhonicsStoryAudio(false);
}

function stopPhonicsStoryAudio(shouldRender = false) {
    phonicsStoryState.playRunId++;
    phonicsStoryState.playingFull = false;
    phonicsStoryState.activeSentenceIdx = -1;
    if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
    }
    if (shouldRender && phonicsView === "stage" && phonicsStageTab === "story") {
        renderPhonicsLab();
    }
}

// ==================== ENTRY & EXIT ====================
window.openPhonicsLab = async function() {
    clearPhonicsTimer();
    const labEl = document.getElementById("view-phonics-lab");
    if (!labEl) return;

    // Hide standard vocab sections cleanly
    document.getElementById("unit-header-card")?.classList.add("hidden");
    document.getElementById("book-guide-bar")?.classList.add("hidden");
    document.getElementById("pinned-return-bar")?.classList.add("hidden");
    document.getElementById("app-status-banner")?.classList.add("hidden");
    document.getElementById("view-vocab-srs")?.classList.add("hidden");
    ["study", "def-quiz", "sentence-quiz", "listen-quiz"].forEach(v => {
        document.getElementById(`view-${v}`)?.classList.add("hidden");
    });

    labEl.classList.remove("hidden");
    const contentEl = document.getElementById("phonics-lab-content");
    contentEl.innerHTML = `<div class="bg-white rounded-3xl p-10 text-center text-slate-500 font-bold shadow-xs border border-slate-200">正在打開 Phonics 特訓室...</div>`;

    try {
        await ensurePhonicsDataLoaded();
    } catch (err) {
        console.error("Failed to load phonics-rules.json:", err);
        contentEl.innerHTML = `<div class="bg-white rounded-3xl p-8 text-center text-rose-600 font-bold border border-rose-200">無法讀取發音規則資料，請確認透過本機預覽或 GitHub Pages 開啟。</div>`;
        return;
    }

    phonicsView = "map";
    renderPhonicsLab();
    window.scrollTo({ top: 0, behavior: "smooth" });
};

window.closePhonicsLab = function() {
    clearPhonicsTimer();
    document.getElementById("view-phonics-lab")?.classList.add("hidden");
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

// ==================== RENDER DISPATCHER ====================
function renderPhonicsLab() {
    const contentEl = document.getElementById("phonics-lab-content");
    if (!contentEl || !phonicsData) return;

    if (phonicsView === "map") {
        renderPhonicsMap(contentEl);
    } else if (phonicsView === "stage") {
        renderPhonicsStageView(contentEl);
    } else if (phonicsView === "blitz") {
        renderPhonicsBlitzView(contentEl);
    } else if (phonicsView === "stories") {
        renderPhonicsStoryLibrary(contentEl);
    } else if (phonicsView === "mistakes") {
        renderPhonicsMistakesView(contentEl);
    } else if (phonicsView === "mistakes-drill") {
        renderActiveDrillUI(contentEl, null);
    }
}

// ==================== MAP VIEW (8-STAGE LADDER) ====================
function renderPhonicsMap(container) {
    const { earned, max } = countAllPhonicsStars();
    const { done: storiesDone, total: storiesTotal } = countCompletedStoriesTotal();
    const mistakeCount = getResolvedPhonicsMistakes().length;
    const kidName = getActiveProfileMeta().name;

    const colorMap = {
        emerald: "border-emerald-200 hover:border-emerald-400 bg-emerald-50/40",
        indigo:  "border-indigo-200 hover:border-indigo-400 bg-indigo-50/40",
        sky:     "border-sky-200 hover:border-sky-400 bg-sky-50/40",
        amber:   "border-amber-200 hover:border-amber-400 bg-amber-50/40",
        rose:    "border-rose-200 hover:border-rose-400 bg-rose-50/40",
        orange:  "border-orange-200 hover:border-orange-400 bg-orange-50/40",
        purple:  "border-purple-200 hover:border-purple-400 bg-purple-50/40",
        teal:    "border-teal-200 hover:border-teal-400 bg-teal-50/40"
    };

    const levelBadgeColor = {
        emerald: "bg-emerald-600 text-white",
        indigo:  "bg-indigo-600 text-white",
        sky:     "bg-sky-600 text-white",
        amber:   "bg-amber-500 text-white",
        rose:    "bg-rose-600 text-white",
        orange:  "bg-orange-500 text-white",
        purple:  "bg-purple-600 text-white",
        teal:    "bg-teal-600 text-white"
    };

    container.innerHTML = `
        <!-- Top Lab Header -->
        <div class="bg-white rounded-3xl p-4 sm:p-6 border border-slate-200/80 shadow-xs flex flex-wrap items-center justify-between gap-3">
            <div class="space-y-1">
                <div class="flex items-center gap-2">
                    <span class="px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-700 font-black text-xs">Phonics Lab</span>
                    <span class="text-xs font-extrabold text-slate-400">${escapeHtml(kidName)} 的自然發音進度：⭐ ${earned} / ${max}</span>
                </div>
                <h1 class="text-xl sm:text-2xl font-black text-slate-800">Phonics 特訓室（完整 8 階＋短文閱讀）</h1>
                <p class="text-xs sm:text-sm text-slate-500 font-medium">用快速點選訓練「看字抓發音」，再用分級短文練出流暢閱讀力。</p>
            </div>
            <button type="button" onclick="closePhonicsLab()"
                class="px-4 py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-sm transition">
                ← 回到單字練習
            </button>
        </div>

        <!-- Quick Feature Banners: Full-Range Blitz + Story Library + Mistake Notebook -->
        <div class="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <div class="rounded-3xl p-5 bg-gradient-to-r from-indigo-600 via-brand-600 to-sky-500 text-white shadow-md flex flex-col justify-between gap-4">
                <div class="space-y-1">
                    <div class="inline-block px-2.5 py-0.5 rounded-full bg-white/20 text-amber-200 font-black text-xs">每日快刷 2 分鐘</div>
                    <h2 class="text-lg sm:text-xl font-black">陌生字快閃大亂鬥</h2>
                    <p class="text-xs sm:text-sm text-indigo-100">從全部 8 階隨機抽 10 個字，練到看到沒背過的字也能快速抓出發音密碼。</p>
                </div>
                <button type="button" onclick="startPhonicsBlitz()"
                    class="w-full sm:w-auto self-start px-5 py-3 rounded-2xl bg-amber-300 hover:bg-amber-200 active:scale-95 text-slate-900 font-black text-sm shadow-sm transition">
                    開始 10 題大亂鬥 →
                </button>
            </div>

            <div class="rounded-3xl p-5 bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 text-white shadow-md flex flex-col justify-between gap-4">
                <div class="space-y-1">
                    <div class="inline-block px-2.5 py-0.5 rounded-full bg-white/20 text-emerald-100 font-black text-xs">已讀完 ${storiesDone} / ${storiesTotal} 篇</div>
                    <h2 class="text-lg sm:text-xl font-black">分級解碼短文閱讀書架</h2>
                    <p class="text-xs sm:text-sm text-emerald-50">挑選 16 篇自然發音短文，每個字都能點讀，還有發音上色與 2 題小理解。</p>
                </div>
                <button type="button" onclick="openPhonicsStoryLibrary()"
                    class="w-full sm:w-auto self-start px-5 py-3 rounded-2xl bg-white hover:bg-emerald-50 active:scale-95 text-emerald-900 font-black text-sm shadow-sm transition">
                    打開短文書架 →
                </button>
            </div>

            <div class="rounded-3xl p-5 ${mistakeCount > 0 ? "bg-gradient-to-r from-rose-500 via-pink-600 to-amber-500 text-white shadow-md" : "bg-white border-2 border-slate-200/90 text-slate-800 shadow-xs"} flex flex-col justify-between gap-4">
                <div class="space-y-1">
                    <div class="inline-block px-2.5 py-0.5 rounded-full ${mistakeCount > 0 ? "bg-white/20 text-amber-100" : "bg-emerald-50 text-emerald-700"} font-black text-xs">
                        ${mistakeCount > 0 ? `目前待加強 ${mistakeCount} 題` : "目前 0 題錯題"}
                    </div>
                    <h2 class="text-lg sm:text-xl font-black">我的發音錯題本</h2>
                    <p class="text-xs sm:text-sm ${mistakeCount > 0 ? "text-rose-50" : "text-slate-500"}">
                        ${mistakeCount > 0
                            ? `自動收集常錯的發音字，專攻聽音與看字特訓，連對 ${PHONICS_MISTAKE_GRADUATE_STREAK} 次自動畢業！`
                            : "做特訓時答錯的字會自動收進這裡，方便隨時回來反覆複習。"}
                    </p>
                </div>
                <button type="button" onclick="openPhonicsMistakes()"
                    class="w-full sm:w-auto self-start px-5 py-3 rounded-2xl ${mistakeCount > 0 ? "bg-white hover:bg-rose-50 text-rose-700 shadow-sm" : "bg-slate-100 hover:bg-slate-200 text-slate-700"} active:scale-95 font-black text-sm transition">
                    ${mistakeCount > 0 ? `特訓這 ${mistakeCount} 題 →` : "查看錯題本 →"}
                </button>
            </div>
        </div>

        <!-- 8-Stage Ladder Grid -->
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            ${phonicsData.stages.map(stage => {
                const p = getPhonicsProgress(stage.id);
                const s1 = p.learn ? "⭐" : "☆";
                const s2 = p.listen === 2 ? "🌟" : (p.listen === 1 ? "⭐" : "☆");
                const s3 = p.decode === 2 ? "🌟" : (p.decode === 1 ? "⭐" : "☆");
                const storyLv = getStageStoryStarLevel(stage.id);
                const s4 = storyLv === 2 ? "🌟" : (storyLv === 1 ? "⭐" : "☆");
                const stageStories = getStoriesForStage(stage.id);
                const styleCls = colorMap[stage.color] || "border-slate-200 bg-white";
                const badgeCls = levelBadgeColor[stage.color] || "bg-slate-700 text-white";
                const cleanTitle = stage.title.replace(/^Lv\.\d+\s*/i, "");

                return `
                    <button type="button" onclick="openPhonicsStage('${stage.id}')"
                        class="text-left p-5 rounded-3xl border-2 ${styleCls} shadow-2xs card-hover transition flex flex-col justify-between gap-3">
                        <div class="flex items-start justify-between gap-2 w-full">
                            <div class="flex items-center gap-2.5">
                                <span class="px-2.5 py-1.5 rounded-xl ${badgeCls} shadow-2xs font-black text-xs tracking-wide shrink-0">Lv.${stage.level}</span>
                                <div>
                                    <div class="font-black text-base sm:text-lg text-slate-800 leading-tight">${escapeHtml(cleanTitle)}</div>
                                    <div class="text-xs font-bold text-slate-500 mt-0.5">${stage.rules.length} 組規則 · ${stageStories.length} 篇短文</div>
                                </div>
                            </div>
                            <span class="px-2.5 py-1 rounded-xl bg-white/90 border border-slate-200/80 text-xs font-black tracking-tight shrink-0">
                                ${s1}${s2}${s3}${s4}
                            </span>
                        </div>
                        <p class="text-xs sm:text-sm text-slate-600 leading-relaxed">${escapeHtml(stage.summary)}</p>
                        <div class="flex flex-wrap gap-1.5">
                            ${stage.rules.slice(0, 12).map(r => `<span class="px-2.5 py-0.5 rounded-lg bg-white/90 border border-slate-200/70 text-xs font-black text-slate-700">${escapeHtml(r.pattern)}</span>`).join("")}
                            ${stage.rules.length > 12 ? `<span class="px-2.5 py-0.5 rounded-lg bg-slate-800/10 text-xs font-black text-slate-600">+${stage.rules.length - 12} 組</span>` : ""}
                        </div>
                    </button>
                `;
            }).join("")}
        </div>
    `;
}

// ==================== STAGE DETAIL VIEW ====================
window.openPhonicsStage = function(stageId, tab = "learn") {
    clearPhonicsTimer();
    phonicsView = "stage";
    phonicsActiveStageId = stageId;
    phonicsActiveGroup = null;
    phonicsStageTab = tab;
    phonicsMagicFlipped.clear();
    if (tab === "listen" || tab === "decode") {
        startStageDrill(stageId, tab, null);
        return;
    }
    renderPhonicsLab();
    window.scrollTo({ top: 0, behavior: "smooth" });
};

window.switchPhonicsStageTab = function(tab) {
    clearPhonicsTimer();
    phonicsStageTab = tab;
    if (tab === "listen" || tab === "decode") {
        startStageDrill(phonicsActiveStageId, tab, phonicsActiveGroup);
    } else {
        renderPhonicsLab();
    }
};

window.startStageGroupDrill = function(stageId, groupName, mode = "listen") {
    clearPhonicsTimer();
    phonicsActiveStageId = stageId;
    phonicsActiveGroup = groupName || null;
    startStageDrill(stageId, mode, phonicsActiveGroup);
    window.scrollTo({ top: 0, behavior: "smooth" });
};

window.openPhonicsGroupCard = function(stageId, groupIdx) {
    clearPhonicsTimer();
    phonicsView = "stage";
    phonicsActiveStageId = stageId;
    phonicsStageTab = "learn";
    renderPhonicsLab();
    setTimeout(() => scrollToPhonicsGroup(groupIdx), 60);
};

window.backToPhonicsMap = function() {
    clearPhonicsTimer();
    phonicsView = "map";
    renderPhonicsLab();
    window.scrollTo({ top: 0, behavior: "smooth" });
};

function getStageById(stageId) {
    return phonicsData?.stages?.find(s => s.id === stageId) || null;
}

function renderStageHeaderBar(stage) {
    const p = getPhonicsProgress(stage.id);
    const storyLv = getStageStoryStarLevel(stage.id);
    const cleanTitle = stage.title.replace(/^Lv\.\d+\s*/i, "");
    return `
        <div class="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200/80 shadow-xs space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex items-center gap-2.5">
                    <button type="button" onclick="backToPhonicsMap()"
                        class="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-xs sm:text-sm transition">
                        ← 關卡地圖
                    </button>
                    <span class="px-2.5 py-1 rounded-xl bg-slate-800 text-white font-black text-xs">Lv.${stage.level}</span>
                    <h2 class="text-lg sm:text-xl font-black text-slate-800">${escapeHtml(cleanTitle)}</h2>
                </div>
                <button type="button" onclick="toggleSpeechRate(); renderPhonicsLab();"
                    class="px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-50 text-brand-700 hover:bg-indigo-100 transition">
                    ${slowSpeech ? "語速：超慢清晰" : "語速：清晰慢速"}
                </button>
            </div>

            <div class="grid grid-cols-2 sm:grid-cols-4 gap-1.5 bg-slate-100 p-1.5 rounded-2xl">
                <button type="button" onclick="switchPhonicsStageTab('learn')"
                    class="py-2.5 px-2 rounded-xl text-xs sm:text-sm font-extrabold transition flex items-center justify-center gap-1 ${
                        phonicsStageTab === "learn" ? "bg-white text-brand-700 shadow-xs" : "text-slate-600 hover:text-slate-900"
                    }">
                    <span>1. 規則卡</span><span>${p.learn ? "⭐" : ""}</span>
                </button>
                <button type="button" onclick="switchPhonicsStageTab('listen')"
                    class="py-2.5 px-2 rounded-xl text-xs sm:text-sm font-extrabold transition flex items-center justify-center gap-1 ${
                        phonicsStageTab === "listen" ? "bg-white text-sky-700 shadow-xs" : "text-slate-600 hover:text-slate-900"
                    }">
                    <span>2. 聽音抓積木</span><span>${p.listen === 2 ? "🌟" : (p.listen === 1 ? "⭐" : "")}</span>
                </button>
                <button type="button" onclick="switchPhonicsStageTab('decode')"
                    class="py-2.5 px-2 rounded-xl text-xs sm:text-sm font-extrabold transition flex items-center justify-center gap-1 ${
                        phonicsStageTab === "decode" ? "bg-white text-amber-700 shadow-xs" : "text-slate-600 hover:text-slate-900"
                    }">
                    <span>3. 看字抓規則</span><span>${p.decode === 2 ? "🌟" : (p.decode === 1 ? "⭐" : "")}</span>
                </button>
                <button type="button" onclick="switchPhonicsStageTab('story')"
                    class="py-2.5 px-2 rounded-xl text-xs sm:text-sm font-extrabold transition flex items-center justify-center gap-1 ${
                        phonicsStageTab === "story" ? "bg-white text-emerald-700 shadow-xs" : "text-slate-600 hover:text-slate-900"
                    }">
                    <span>4. 短文朗讀</span><span>${storyLv === 2 ? "🌟" : (storyLv === 1 ? "⭐" : "")}</span>
                </button>
            </div>
        </div>
    `;
}

function renderPhonicsStageView(container) {
    const stage = getStageById(phonicsActiveStageId);
    if (!stage) {
        backToPhonicsMap();
        return;
    }

    if (phonicsStageTab === "learn") {
        renderStageLearnTab(container, stage);
    } else if (phonicsStageTab === "story") {
        renderStageStoryTab(container, stage);
    } else {
        renderActiveDrillUI(container, stage);
    }
}

// ==================== TAB 1: RULE CARDS + MAGIC E FLIP ====================
window.toggleMagicFlip = function(idx, shortWord, longWord) {
    const nowLong = !phonicsMagicFlipped.has(idx);
    if (nowLong) {
        phonicsMagicFlipped.add(idx);
        phonicsSpeak(longWord, false);
    } else {
        phonicsMagicFlipped.delete(idx);
        phonicsSpeak(shortWord, false);
    }
    renderPhonicsLab();
};

window.scrollToPhonicsGroup = function(groupIdx) {
    document.getElementById(`phonics-group-${groupIdx}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
};

window.completePhonicsLearn = function(stageId) {
    const coins = awardPhonicsStarAndCoins(stageId, "learn", 1, 10);
    playChime("pop");
    if (coins > 0) {
        showToast(`⭐ 規則看懂了！獲得 +${coins} 🪙 金幣，開始聽音抓積木！`);
    }
    switchPhonicsStageTab("listen");
};

function renderStageLearnTab(container, stage) {
    const magicPairsHtml = Array.isArray(stage.magicPairs) && stage.magicPairs.length > 0
        ? `
            <div class="bg-gradient-to-br from-indigo-50 via-white to-amber-50 rounded-3xl p-5 border-2 border-indigo-200/80 shadow-xs space-y-3">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <h3 class="font-black text-base sm:text-lg text-indigo-900">魔法 e 變身實驗室（點卡片施魔法）</h3>
                        <p class="text-xs text-slate-600">點一下加上字尾魔法 e，聽聽看短母音怎麼變成長母音。</p>
                    </div>
                </div>
                <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    ${stage.magicPairs.map((pair, idx) => {
                        const isLong = phonicsMagicFlipped.has(idx);
                        const wordHtml = isLong
                            ? `${escapeHtml(pair.short.slice(0, pair.short.indexOf(pair.vowel)))}<span class="text-brand-600 underline decoration-2">${pair.vowel}</span>${escapeHtml(pair.short.slice(pair.short.indexOf(pair.vowel) + 1))}<span class="ml-0.5 px-1 rounded bg-amber-200 text-amber-900">e</span>`
                            : `${escapeHtml(pair.short.slice(0, pair.short.indexOf(pair.vowel)))}<span class="text-emerald-600">${pair.vowel}</span>${escapeHtml(pair.short.slice(pair.short.indexOf(pair.vowel) + 1))}`;
                        return `
                            <button type="button" onclick="toggleMagicFlip(${idx}, '${escapeJs(pair.short)}', '${escapeJs(pair.long)}')"
                                class="p-3.5 rounded-2xl border-2 text-center transition active:scale-95 ${
                                    isLong
                                        ? "border-amber-400 bg-amber-50/90 shadow-sm"
                                        : "border-slate-200 bg-white hover:border-indigo-300"
                                }">
                                <div class="text-[10px] font-black uppercase ${isLong ? "text-amber-700" : "text-emerald-600"}">
                                    ${isLong ? "魔法長音" : "短母音"}
                                </div>
                                <div class="text-2xl font-black text-slate-800 mt-1">${wordHtml}</div>
                                <div class="text-xs font-bold text-slate-500 mt-1">${escapeHtml(isLong ? pair.longZh : pair.shortZh)}</div>
                            </button>
                        `;
                    }).join("")}
                </div>
            </div>
        `
        : "";

    const groups = [...new Set(stage.rules.map(r => r.group).filter(Boolean))];
    const hasMultiGroups = groups.length > 1;
    const groupNavHtml = hasMultiGroups
        ? `
            <div class="bg-white rounded-2xl p-3 border border-slate-200/80 shadow-2xs flex flex-wrap items-center gap-2">
                <span class="text-xs font-black text-slate-400 px-1">分組快速跳轉：</span>
                ${groups.map((g, gi) => {
                    const gst = getPhonicsGroupStatus(stage.id, g);
                    return `
                        <button type="button" onclick="scrollToPhonicsGroup(${gi})"
                            class="px-3 py-1.5 rounded-xl border font-extrabold text-xs transition ${
                                gst.mastered
                                    ? "bg-emerald-50 hover:bg-emerald-100 border-emerald-200 text-emerald-800"
                                    : "bg-amber-50 hover:bg-amber-100 border-amber-200/80 text-amber-900"
                            }">
                            ${escapeHtml(g)}${gst.bothMastered ? " ★" : (gst.mastered ? " ✓" : "")}
                        </button>
                    `;
                }).join("")}
            </div>
        `
        : "";

    let lastGroup = null;
    const rulesHtml = stage.rules.map((rule, rIdx) => {
        let groupHeaderHtml = "";
        if (rule.group && rule.group !== lastGroup) {
            lastGroup = rule.group;
            const gIdx = groups.indexOf(rule.group);
            const gst = getPhonicsGroupStatus(stage.id, rule.group);
            const statusPill = gst.bothMastered
                ? `<span class="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-black text-[11px] shrink-0">雙項熟練 ★</span>`
                : (gst.mastered
                    ? `<span class="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 font-black text-[11px] shrink-0">已熟練 ✓</span>`
                    : "");
            groupHeaderHtml = `
                <div id="phonics-group-${gIdx}" class="pt-3 pb-0.5 space-y-2 scroll-mt-24">
                    <div class="flex items-center gap-2">
                        <span class="px-3.5 py-1 rounded-full bg-slate-800 text-white font-black text-xs sm:text-sm shrink-0">${escapeHtml(rule.group)}</span>
                        ${statusPill}
                        <div class="flex-1 h-px bg-slate-200"></div>
                    </div>
                    ${rule.groupNote ? `<p class="text-xs sm:text-sm font-extrabold text-indigo-900 bg-indigo-50/70 border-l-4 border-indigo-400 rounded-r-2xl px-4 py-2">${escapeHtml(rule.groupNote)}</p>` : ""}
                </div>
            `;
        }

        const nextRule = stage.rules[rIdx + 1];
        const isEndOfGroup = hasMultiGroups && rule.group && (!nextRule || nextRule.group !== rule.group);
        let groupPracticeFooterHtml = "";
        if (isEndOfGroup) {
            const gName = rule.group;
            const gWordCount = stage.rules
                .filter(r => r.group === gName)
                .reduce((acc, r) => acc + (r.examples?.length || 0), 0);
            const qCount = Math.min(10, gWordCount);
            const gst = getPhonicsGroupStatus(stage.id, gName);
            groupPracticeFooterHtml = `
                <div class="rounded-2xl p-3.5 sm:p-4 bg-gradient-to-r from-indigo-50/90 to-sky-50/90 border border-indigo-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div class="space-y-0.5">
                        <div class="text-xs sm:text-sm font-black text-slate-800">
                            看完「${escapeHtml(gName)}」了嗎？趁記得馬上小測這組！
                        </div>
                        <div class="text-[11px] font-bold text-slate-500">
                            本組小測達標領 +10 🪙 · 聽音${gst.listen > 0 ? " ✓" : "（未測）"} · 看字${gst.decode > 0 ? " ✓" : "（未測）"}
                        </div>
                    </div>
                    <div class="flex flex-wrap gap-2 shrink-0">
                        <button type="button" onclick="startStageGroupDrill('${escapeJs(stage.id)}', '${escapeJs(gName)}', 'listen')"
                            class="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 active:scale-95 text-white font-extrabold text-xs shadow-2xs transition">
                            小測這組：聽音抓積木（${qCount} 題）
                        </button>
                        <button type="button" onclick="startStageGroupDrill('${escapeJs(stage.id)}', '${escapeJs(gName)}', 'decode')"
                            class="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 active:scale-95 text-white font-extrabold text-xs shadow-2xs transition">
                            小測這組：看字抓規則（${qCount} 題）
                        </button>
                    </div>
                </div>
            `;
        }

        return `
            ${groupHeaderHtml}
            <div class="bg-white rounded-3xl p-5 border border-slate-200/90 shadow-2xs space-y-3.5">
                <div class="flex flex-wrap items-center gap-2.5">
                    <span class="px-3.5 py-1 rounded-2xl bg-brand-600 text-white font-black text-base shadow-2xs">${escapeHtml(rule.pattern)}</span>
                    <span class="px-3 py-1 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-extrabold text-xs sm:text-sm">${escapeHtml(rule.soundHint)}</span>
                </div>
                <p class="text-sm font-bold text-slate-700 bg-slate-50 rounded-2xl px-4 py-2.5 border border-slate-100">
                    ${escapeHtml(rule.tip)}
                </p>
                <div class="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    ${rule.examples.map(ex => `
                        <button type="button" onclick="phonicsSpeak('${escapeJs(ex.word)}', false)"
                            class="px-2.5 py-3 rounded-2xl bg-slate-50/80 hover:bg-indigo-50 border-2 border-slate-200/80 hover:border-brand-300 active:scale-95 transition flex flex-col items-center justify-center gap-1">
                            <div class="leading-tight">${window.renderPhonicsMarkup(ex.markup, false)}</div>
                            <div class="text-[11px] font-bold text-slate-500 flex items-center gap-0.5 truncate max-w-full">
                                <span>🔊</span><span class="truncate">${escapeHtml(ex.zh)}</span>
                            </div>
                        </button>
                    `).join("")}
                </div>
            </div>
            ${groupPracticeFooterHtml}
        `;
    }).join("");

    container.innerHTML = `
        ${renderStageHeaderBar(stage)}
        ${magicPairsHtml}
        ${groupNavHtml}

        <div class="space-y-4">
            ${rulesHtml}
        </div>

        <div class="bg-gradient-to-r from-sky-50 to-indigo-50 border border-indigo-200/80 rounded-3xl p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div class="text-center sm:text-left">
                <div class="font-black text-slate-800 text-base sm:text-lg">看懂這關的發音積木了嗎？</div>
                <p class="text-xs sm:text-sm text-slate-600 mt-0.5">點擊領取規則星 ⭐ 與金幣，馬上開始快速反應特訓！</p>
            </div>
            <button type="button" onclick="completePhonicsLearn('${stage.id}')"
                class="w-full sm:w-auto px-6 py-3.5 rounded-2xl bg-brand-600 hover:bg-brand-700 active:scale-95 text-white font-black text-sm sm:text-base shadow-md transition">
                看懂了，開始「聽音抓積木」 →
            </button>
        </div>
    `;
}

// ==================== QUESTION GENERATOR (LISTEN & DECODE & BLITZ) ====================
function shuffleArray(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

function getAllRuleItems() {
    const items = [];
    for (const stage of phonicsData.stages) {
        for (const rule of stage.rules) {
            for (const ex of rule.examples) {
                items.push({
                    stageId: stage.id,
                    stageTitle: stage.shortTitle,
                    group: rule.group || null,
                    ruleId: rule.id,
                    pattern: rule.pattern,
                    soundHint: rule.soundHint,
                    tip: rule.tip,
                    word: ex.word,
                    zh: ex.zh,
                    markup: ex.markup,
                    blank: ex.blank || ex.word,
                    chunkAnswer: ex.answer || rule.pattern
                });
            }
        }
    }
    return items;
}

function buildListenQuestionsFromItems(pickedItems, groupName = null) {
    const allItems = getAllRuleItems();
    const globalChunkPool = [...new Set(allItems.map(x => x.chunkAnswer))];

    return pickedItems.map(item => {
        const sameStageChunks = [...new Set(allItems.filter(x => x.stageId === item.stageId).map(x => x.chunkAnswer))];
        const sameGroupChunks = groupName
            ? [...new Set(allItems.filter(x => x.stageId === item.stageId && x.group === groupName).map(x => x.chunkAnswer))]
            : [];

        // Option B: If practicing a small 2-3 rule group (e.g. ai/ay), include all rules in the group + distractors from same stage to make 4 options.
        // If group has >= 5 rules (e.g. L-Blends, Digraphs) or full-stage mix, use 5 options!
        const targetDistractors = (groupName && sameGroupChunks.length < 5) ? 3 : 4;
        const distractors = [];

        if (groupName) {
            for (const c of shuffleArray(sameGroupChunks)) {
                if (distractors.length >= targetDistractors) break;
                if (c !== item.chunkAnswer && !distractors.includes(c)) distractors.push(c);
            }
        }
        for (const c of shuffleArray(sameStageChunks)) {
            if (distractors.length >= targetDistractors) break;
            if (c !== item.chunkAnswer && !distractors.includes(c)) distractors.push(c);
        }
        for (const c of shuffleArray(globalChunkPool)) {
            if (distractors.length >= targetDistractors) break;
            if (c !== item.chunkAnswer && !distractors.includes(c)) distractors.push(c);
        }
        return {
            ...item,
            correctKey: item.chunkAnswer,
            options: shuffleArray([item.chunkAnswer, ...distractors]).map(c => ({ key: c, label: c, sub: "" }))
        };
    });
}

function buildListenQuestions(stage, groupName = null) {
    const allStageItems = getAllRuleItems().filter(x => x.stageId === stage.id);
    const pool = groupName ? allStageItems.filter(x => x.group === groupName) : allStageItems;
    const picked = shuffleArray(pool).slice(0, 10);
    return buildListenQuestionsFromItems(picked, groupName);
}

function buildDecodeQuestionsFromItems(pickedItems, preferSameStage = true, groupName = null) {
    const allRules = phonicsData.stages.flatMap(s => s.rules);

    return pickedItems.map(item => {
        const correctRule = allRules.find(r => r.id === item.ruleId);
        const stageObj = preferSameStage ? getStageById(item.stageId) : null;
        const primaryRules = stageObj ? stageObj.rules : allRules;
        const sameGroupRules = (stageObj && groupName)
            ? stageObj.rules.filter(r => r.group === groupName)
            : [];
        const distractors = [];

        // Option B: Prioritize rules within this group first, then pad up to 4 total options using same-stage rules!
        if (sameGroupRules.length > 0) {
            for (const r of shuffleArray(sameGroupRules)) {
                if (distractors.length >= 3) break;
                if (r.id !== item.ruleId && r.pattern !== correctRule.pattern && !distractors.some(d => d.id === r.id)) {
                    distractors.push(r);
                }
            }
        }
        for (const r of shuffleArray(primaryRules)) {
            if (distractors.length >= 3) break;
            if (r.id !== item.ruleId && r.pattern !== correctRule.pattern && !distractors.some(d => d.id === r.id)) {
                distractors.push(r);
            }
        }
        for (const r of shuffleArray(allRules)) {
            if (distractors.length >= 3) break;
            if (r.id !== item.ruleId && r.pattern !== correctRule.pattern && !distractors.some(d => d.id === r.id)) {
                distractors.push(r);
            }
        }
        const opts = shuffleArray([correctRule, ...distractors]).map(r => ({
            key: r.id,
            label: r.pattern,
            sub: r.soundHint
        }));
        return {
            ...item,
            correctKey: item.ruleId,
            options: opts
        };
    });
}

function buildDecodeQuestions(stageOrNull, groupName = null) {
    const allItems = getAllRuleItems();
    let pool = stageOrNull ? allItems.filter(x => x.stageId === stageOrNull.id) : allItems;
    if (stageOrNull && groupName) {
        pool = pool.filter(x => x.group === groupName);
    }
    const picked = shuffleArray(pool).slice(0, 10);
    return buildDecodeQuestionsFromItems(picked, Boolean(stageOrNull), groupName);
}

function startStageDrill(stageId, mode, groupName = null) {
    clearPhonicsTimer();
    const stage = getStageById(stageId);
    if (!stage) return;

    const validGroups = [...new Set(stage.rules.map(r => r.group).filter(Boolean))];
    const activeGroup = (groupName && validGroups.includes(groupName)) ? groupName : null;
    phonicsActiveGroup = activeGroup;

    const questions = mode === "listen"
        ? buildListenQuestions(stage, activeGroup)
        : buildDecodeQuestions(stage, activeGroup);
    phonicsQuiz = {
        mode,
        stageId,
        groupName: activeGroup,
        source: "stage",
        isRetry: false,
        questions,
        missed: [],
        graduatedWords: [],
        index: 0,
        correct: 0,
        combo: 0,
        maxCombo: 0,
        answered: false,
        historyLogged: false,
        autoTimer: null
    };
    phonicsView = "stage";
    phonicsStageTab = mode;
    renderPhonicsLab();

    // Auto-play pronunciation immediately ONLY in Listen mode (slow & clear!)
    if (mode === "listen" && questions[0]) {
        setTimeout(() => phonicsSpeak(questions[0].word, false), 220);
    }
}

window.startPhonicsBlitz = function() {
    clearPhonicsTimer();
    const questions = buildDecodeQuestions(null, null);
    phonicsQuiz = {
        mode: "blitz",
        stageId: "blitz",
        groupName: null,
        source: "blitz",
        isRetry: false,
        questions,
        missed: [],
        graduatedWords: [],
        index: 0,
        correct: 0,
        combo: 0,
        maxCombo: 0,
        answered: false,
        historyLogged: false,
        autoTimer: null
    };
    phonicsView = "blitz";
    renderPhonicsLab();
    window.scrollTo({ top: 0, behavior: "smooth" });
};

window.retryPhonicsMissed = function() {
    const missedItems = phonicsQuiz.missed || [];
    if (missedItems.length === 0) return;
    clearPhonicsTimer();

    const mode = phonicsQuiz.mode;
    const source = phonicsQuiz.source;
    const stageId = phonicsQuiz.stageId;
    const groupName = phonicsQuiz.groupName || null;
    const rebuilt = mode === "listen"
        ? buildListenQuestionsFromItems(shuffleArray(missedItems), groupName)
        : buildDecodeQuestionsFromItems(shuffleArray(missedItems), source !== "blitz", groupName);

    phonicsQuiz = {
        mode,
        stageId,
        groupName,
        source,
        isRetry: true,
        questions: rebuilt,
        missed: [],
        graduatedWords: [],
        index: 0,
        correct: 0,
        combo: 0,
        maxCombo: 0,
        answered: false,
        historyLogged: false,
        autoTimer: null
    };
    renderPhonicsLab();
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (mode === "listen" && rebuilt[0]) {
        setTimeout(() => phonicsSpeak(rebuilt[0].word, false), 220);
    }
};

window.openPhonicsMistakes = function() {
    clearPhonicsTimer();
    phonicsView = "mistakes";
    renderPhonicsLab();
    window.scrollTo({ top: 0, behavior: "smooth" });
};

window.removePhonicsMistake = function(key) {
    const map = getPhonicsMistakesMap();
    if (map[key]) {
        delete map[key];
        saveAppStorage();
        showToast("已將這個字從發音錯題本移出！");
        renderPhonicsLab();
    }
};

window.startPhonicsMistakesDrill = function(mode = "decode") {
    const entries = getResolvedPhonicsMistakes();
    if (entries.length === 0) {
        showToast("目前發音錯題本已經清空囉！");
        return;
    }
    clearPhonicsTimer();
    const pickedItems = shuffleArray(entries.slice(0, 10).map(e => e.item));
    const questions = mode === "listen"
        ? buildListenQuestionsFromItems(pickedItems)
        : buildDecodeQuestionsFromItems(pickedItems, true);

    phonicsQuiz = {
        mode,
        stageId: "mistakes",
        groupName: null,
        source: "mistakes",
        isRetry: false,
        questions,
        missed: [],
        graduatedWords: [],
        index: 0,
        correct: 0,
        combo: 0,
        maxCombo: 0,
        answered: false,
        historyLogged: false,
        autoTimer: null
    };
    phonicsView = "mistakes-drill";
    renderPhonicsLab();
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (mode === "listen" && questions[0]) {
        setTimeout(() => phonicsSpeak(questions[0].word, false), 220);
    }
};

function renderPhonicsMistakesView(container) {
    const list = getResolvedPhonicsMistakes();
    const kidName = getActiveProfileMeta().name;

    container.innerHTML = `
        <div class="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200/80 shadow-xs flex flex-wrap items-center justify-between gap-3">
            <div class="flex items-center gap-2.5">
                <button type="button" onclick="backToPhonicsMap()"
                    class="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-xs sm:text-sm transition">
                    ← 關卡地圖
                </button>
                <div>
                    <h2 class="text-lg sm:text-xl font-black text-slate-800">${escapeHtml(kidName)} 的發音錯題本</h2>
                    <p class="text-xs font-bold text-slate-500">待加強 ${list.length} 題 · 在特訓中連續答對 ${PHONICS_MISTAKE_GRADUATE_STREAK} 次就會自動畢業移出</p>
                </div>
            </div>
        </div>

        ${list.length === 0
            ? `
                <div class="bg-white rounded-3xl p-8 sm:p-10 border border-slate-200/80 shadow-xs text-center space-y-4 max-w-xl mx-auto">
                    <div class="inline-block px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 font-black text-xs">錯題已全部清空</div>
                    <h3 class="text-xl font-black text-slate-800">目前沒有需要加強的發音錯題！</h3>
                    <p class="text-sm text-slate-500 leading-relaxed">之後做「聽音抓積木」、「看字抓規則」或「大亂鬥」時，答錯的字都會自動收進這裡，方便隨時回來反覆練習。</p>
                    <button type="button" onclick="backToPhonicsMap()"
                        class="px-6 py-3 rounded-2xl bg-brand-600 hover:bg-brand-700 text-white font-black text-sm shadow-sm transition">
                        回到發音關卡地圖 →
                    </button>
                </div>
              `
            : `
                <!-- Drill Launcher Card -->
                <div class="rounded-3xl p-5 bg-gradient-to-r from-rose-500 via-pink-600 to-amber-500 text-white shadow-md flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div class="space-y-1">
                        <div class="inline-block px-2.5 py-0.5 rounded-full bg-white/20 text-amber-100 font-black text-xs">專攻弱點 · 每日完成一輪領 +10 🪙</div>
                        <h3 class="text-lg sm:text-xl font-black">開始錯題特訓（最多抽 ${Math.min(10, list.length)} 題）</h3>
                        <p class="text-xs sm:text-sm text-rose-50">先點下方卡片聽發音複習，再選一種模式把這些字連對 ${PHONICS_MISTAKE_GRADUATE_STREAK} 次收服畢業！</p>
                    </div>
                    <div class="flex flex-wrap gap-2 w-full sm:w-auto">
                        <button type="button" onclick="startPhonicsMistakesDrill('listen')"
                            class="flex-1 sm:flex-none px-4 py-3 rounded-2xl bg-white hover:bg-sky-50 active:scale-95 text-sky-800 font-black text-sm shadow transition">
                            🔊 錯題聽音特訓
                        </button>
                        <button type="button" onclick="startPhonicsMistakesDrill('decode')"
                            class="flex-1 sm:flex-none px-4 py-3 rounded-2xl bg-amber-300 hover:bg-amber-200 active:scale-95 text-slate-900 font-black text-sm shadow transition">
                            錯題看字抓規則 →
                        </button>
                    </div>
                </div>

                <!-- Missed Words Review Grid -->
                <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                    ${list.map(entry => {
                        const { item, wrongCount, streakRight, key } = entry;
                        const stageObj = getStageById(item.stageId);
                        const lvLabel = stageObj ? `Lv.${stageObj.level}` : "";
                        return `
                            <div class="bg-white rounded-3xl p-4 border-2 border-slate-200/80 hover:border-rose-200 shadow-2xs flex flex-col justify-between gap-3 transition">
                                <div class="space-y-2">
                                    <div class="flex items-center justify-between gap-2">
                                        <div class="flex items-center gap-1.5 min-w-0">
                                            ${lvLabel ? `<span class="px-2 py-0.5 rounded-lg bg-slate-800 text-white font-black text-[11px] shrink-0">${lvLabel}</span>` : ""}
                                            <span class="px-2 py-0.5 rounded-lg bg-indigo-50 text-brand-700 font-black text-xs truncate">${escapeHtml(item.pattern)}</span>
                                        </div>
                                        <div class="flex items-center gap-1 shrink-0">
                                            <span class="px-2 py-0.5 rounded-full bg-rose-50 text-rose-600 font-black text-[11px]">錯 ${wrongCount} 次</span>
                                            <span class="px-2 py-0.5 rounded-full ${streakRight >= 1 ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"} font-black text-[11px]">
                                                畢業 ${streakRight}/${PHONICS_MISTAKE_GRADUATE_STREAK}
                                            </span>
                                        </div>
                                    </div>

                                    <button type="button" onclick="phonicsSpeak('${escapeJs(item.word)}', false)"
                                        class="w-full py-2.5 px-3 rounded-2xl bg-slate-50 hover:bg-indigo-50/70 border border-slate-200/80 text-center transition space-y-1">
                                        <div class="leading-tight">${window.renderPhonicsMarkup(item.markup, false)}</div>
                                        <div class="text-xs font-bold text-slate-500">🔊 ${escapeHtml(item.zh)} · ${escapeHtml(item.soundHint)}</div>
                                    </button>
                                </div>

                                <div class="flex items-center justify-between gap-2 pt-1 border-t border-slate-100">
                                    <button type="button" onclick="phonicsSpeak('${escapeJs(item.word)}', true)"
                                        class="px-2.5 py-1 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 font-extrabold text-xs transition">
                                        更慢聽一次
                                    </button>
                                    <button type="button" onclick="removePhonicsMistake('${escapeJs(key)}')"
                                        class="px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-700 font-bold text-xs transition">
                                        已會移出
                                    </button>
                                </div>
                            </div>
                        `;
                    }).join("")}
                </div>
              `
        }
    `;
}

function renderPhonicsBlitzView(container) {
    renderActiveDrillUI(container, null);
}

// ==================== ACTIVE QUICK-TAP DRILL UI ====================
function renderActiveDrillUI(container, stageOrNull) {
    const q = phonicsQuiz;
    const isBlitz = q.source === "blitz" || q.mode === "blitz";
    const isMistakesDrill = q.source === "mistakes";
    const isListen = q.mode === "listen";
    const total = q.questions.length;

    const stageGroups = stageOrNull ? [...new Set(stageOrNull.rules.map(r => r.group).filter(Boolean))] : [];
    const groupScopeBarHtml = (stageOrNull && stageGroups.length > 1)
        ? `
            <div class="bg-white rounded-2xl p-3 border border-slate-200/80 shadow-2xs flex flex-wrap items-center gap-1.5">
                <span class="text-xs font-black text-slate-400 px-1">練習範圍：</span>
                <button type="button" onclick="startStageGroupDrill('${escapeJs(stageOrNull.id)}', null, '${q.mode}')"
                    class="px-3 py-1.5 rounded-xl border text-xs font-extrabold transition ${
                        !q.groupName
                            ? "bg-brand-600 text-white border-brand-600 shadow-2xs"
                            : "bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200"
                    }">
                    全部混考（拿關卡 ⭐）
                </button>
                ${stageGroups.map(g => {
                    const active = q.groupName === g;
                    const gst = getPhonicsGroupStatus(stageOrNull.id, g);
                    const doneMark = (q.mode === "listen" ? gst.listen > 0 : gst.decode > 0) ? " ✓" : "";
                    return `
                        <button type="button" onclick="startStageGroupDrill('${escapeJs(stageOrNull.id)}', '${escapeJs(g)}', '${q.mode}')"
                            class="px-3 py-1.5 rounded-xl border text-xs font-extrabold transition ${
                                active
                                    ? "bg-indigo-600 text-white border-indigo-600 shadow-2xs"
                                    : (doneMark
                                        ? "bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200"
                                        : "bg-white hover:bg-indigo-50 text-slate-700 border-slate-200")
                            }">
                            ${escapeHtml(g)}${doneMark}
                        </button>
                    `;
                }).join("")}
            </div>
          `
        : "";

    const topBar = isMistakesDrill
        ? `
            <div class="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200/80 shadow-xs flex flex-wrap items-center justify-between gap-2">
                <div class="flex items-center gap-2.5">
                    <button type="button" onclick="openPhonicsMistakes()"
                        class="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-xs sm:text-sm transition">
                        ← 回到錯題本
                    </button>
                    <h2 class="text-lg sm:text-xl font-black text-slate-800">
                        發音錯題特訓（${isListen ? "聽音抓積木" : "看字抓規則"}）
                    </h2>
                </div>
                <span class="px-3 py-1 rounded-full bg-rose-50 text-rose-700 font-black text-xs">
                    ${q.isRetry ? "本輪錯題再挑戰" : `連對 ${PHONICS_MISTAKE_GRADUATE_STREAK} 次自動畢業`}
                </span>
            </div>
          `
        : isBlitz
            ? `
                <div class="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200/80 shadow-xs flex flex-wrap items-center justify-between gap-2">
                    <div class="flex items-center gap-2.5">
                        <button type="button" onclick="backToPhonicsMap()"
                            class="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-xs sm:text-sm transition">
                            ← 關卡地圖
                        </button>
                        <h2 class="text-lg sm:text-xl font-black text-slate-800">
                            ${q.isRetry ? "大亂鬥・錯題重練" : "全範圍「陌生字快閃大亂鬥」"}
                        </h2>
                    </div>
                    <button type="button" onclick="startPhonicsBlitz()"
                        class="px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-brand-700 font-extrabold text-xs transition">
                        重新抽 10 題
                    </button>
                </div>
              `
            : renderStageHeaderBar(stageOrNull);

    // Completed summary screen!
    if (q.index >= total) {
        const pct = Math.round((q.correct / Math.max(1, total)) * 100);
        const passed = pct >= 80;
        const perfect = q.correct === total;
        const earnedCoins = q.coinsAwarded ?? 0;
        const missedList = q.missed || [];
        const graduatedList = q.graduatedWords || [];
        const remainingMistakes = getResolvedPhonicsMistakes().length;

        const badgeTitle = q.isRetry
            ? (perfect ? "⭐ 錯題全部收服成功" : "再練一次就全部記熟囉")
            : isMistakesDrill
                ? (perfect ? "⭐ 錯題特訓滿分過關" : "弱點越來越熟練囉")
                : q.groupName
                    ? (perfect ? `★ 分組小測滿分：${q.groupName}` : passed ? `✓ 分組小測熟練：${q.groupName}` : `分組練習中：${q.groupName}`)
                    : (perfect ? "🌟 滿分金星達成" : passed ? "⭐ 特訓達標過關" : "反應越來越快囉");

        const currentGroupIdx = (stageOrNull && q.groupName) ? stageGroups.indexOf(q.groupName) : -1;
        const nextGroupName = (currentGroupIdx >= 0 && currentGroupIdx < stageGroups.length - 1)
            ? stageGroups[currentGroupIdx + 1]
            : null;

        container.innerHTML = `
            ${topBar}
            ${groupScopeBarHtml}
            <div class="bg-white rounded-[2rem] p-6 sm:p-8 border-2 ${passed ? "border-emerald-300" : "border-amber-300"} shadow-md text-center space-y-5 max-w-2xl mx-auto">
                <div class="space-y-1">
                    <div class="text-xs font-black uppercase tracking-wider ${passed ? "text-emerald-600" : "text-amber-600"}">
                        ${badgeTitle}
                    </div>
                    <h3 class="text-2xl sm:text-3xl font-black text-slate-800">答對 ${q.correct} / ${total} 題（${pct} 分）</h3>
                    <p class="text-sm font-bold text-slate-500">最高連擊：${q.maxCombo} Combo</p>
                </div>

                ${graduatedList.length > 0
                    ? `<div class="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-black text-xs sm:text-sm">
                           本次有 ${graduatedList.length} 個字連續答對 ${PHONICS_MISTAKE_GRADUATE_STREAK} 次，從錯題本畢業（${escapeHtml(graduatedList.join("、"))}）！
                       </div>`
                    : ""
                }

                ${earnedCoins > 0
                    ? `<div class="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-amber-100 border border-amber-300 text-amber-900 font-black text-sm">
                           🪙 獲得 +${earnedCoins} 金幣
                       </div>`
                    : `<div class="text-xs font-bold text-slate-400">
                           ${q.isRetry && !perfect
                               ? "把剩下答錯的字全部重練寫對，可補領一次 +10 🪙 鼓勵金幣喔！"
                               : "今天這一關的金幣已經領過囉，挑戰其他關卡可再賺金幣。"}
                       </div>`
                }

                ${missedList.length > 0
                    ? `
                        <div class="text-left rounded-2xl bg-rose-50/70 border border-rose-200 p-4 space-y-3">
                            <div class="flex flex-wrap items-center justify-between gap-2">
                                <span class="text-xs sm:text-sm font-black text-rose-800">本輪錯題回顧（共 ${missedList.length} 題，已自動收進錯題本）</span>
                                <span class="text-[11px] font-bold text-rose-600">點單字可慢速再聽一次</span>
                            </div>
                            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                ${missedList.map(item => `
                                    <button type="button" onclick="phonicsSpeak('${escapeJs(item.word)}', false)"
                                        class="px-3.5 py-2.5 rounded-2xl bg-white hover:bg-rose-50 border border-rose-200/80 text-left flex items-center justify-between gap-2 transition">
                                        <div class="min-w-0">
                                            <div class="leading-tight">${window.renderPhonicsMarkup(item.markup, false)}</div>
                                            <div class="text-xs font-bold text-slate-500 mt-0.5 truncate">
                                                ${escapeHtml(item.pattern)}（${escapeHtml(item.soundHint)}）· ${escapeHtml(item.zh)}
                                            </div>
                                        </div>
                                        <span class="px-2.5 py-1.5 rounded-xl bg-sky-50 text-sky-700 font-extrabold text-xs shrink-0">🔊</span>
                                    </button>
                                `).join("")}
                            </div>
                        </div>
                      `
                    : ""
                }

                <div class="flex flex-wrap justify-center gap-2.5 pt-1">
                    ${missedList.length > 0
                        ? `<button type="button" onclick="retryPhonicsMissed()"
                               class="px-5 py-3 rounded-2xl bg-rose-600 hover:bg-rose-700 active:scale-95 text-white font-black text-sm shadow transition">
                               只重練這 ${missedList.length} 題錯題 →
                           </button>`
                        : ""
                    }
                    ${isMistakesDrill
                        ? `
                            <button type="button" onclick="openPhonicsMistakes()"
                                class="px-5 py-3 rounded-2xl bg-brand-600 hover:bg-brand-700 text-white font-extrabold text-sm shadow transition">
                                回到錯題本（剩 ${remainingMistakes} 題）
                            </button>
                            ${remainingMistakes > 0
                                ? `<button type="button" onclick="startPhonicsMistakesDrill('${q.mode}')"
                                       class="px-5 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-extrabold text-sm transition">
                                       再練一輪錯題
                                   </button>`
                                : ""
                            }
                          `
                        : `
                            <button type="button" onclick="${isBlitz ? "startPhonicsBlitz()" : `startStageGroupDrill('${escapeJs(stageOrNull.id)}', ${q.groupName ? `'${escapeJs(q.groupName)}'` : "null"}, '${q.mode}')`}"
                                class="px-5 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-extrabold text-sm transition">
                                ${q.groupName ? "再練一次這組" : "再玩一輪"}
                            </button>
                            ${q.groupName && stageOrNull
                                ? (isListen
                                    ? `<button type="button" onclick="startStageGroupDrill('${escapeJs(stageOrNull.id)}', '${escapeJs(q.groupName)}', 'decode')"
                                           class="px-5 py-3 rounded-2xl bg-brand-600 hover:bg-brand-700 text-white font-extrabold text-sm shadow transition">
                                           繼續這組「看字抓規則」 →
                                       </button>`
                                    : (nextGroupName
                                        ? `<button type="button" onclick="openPhonicsGroupCard('${escapeJs(stageOrNull.id)}', ${currentGroupIdx + 1})"
                                               class="px-5 py-3 rounded-2xl bg-brand-600 hover:bg-brand-700 text-white font-extrabold text-sm shadow transition">
                                               去規則卡看下一組：${escapeHtml(nextGroupName)} →
                                           </button>`
                                        : `<button type="button" onclick="startStageGroupDrill('${escapeJs(stageOrNull.id)}', null, 'listen')"
                                               class="px-5 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm shadow transition">
                                               全部熟了！挑戰全關混考拿 ⭐ →
                                           </button>`))
                                : (isListen && stageOrNull
                                    ? `<button type="button" onclick="switchPhonicsStageTab('decode')"
                                           class="px-5 py-3 rounded-2xl bg-brand-600 hover:bg-brand-700 text-white font-extrabold text-sm shadow transition">
                                           挑戰「看字抓規則」 →
                                       </button>`
                                    : (!isBlitz && stageOrNull
                                        ? `<button type="button" onclick="switchPhonicsStageTab('story')"
                                               class="px-5 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm shadow transition">
                                               挑戰「短文朗讀」 →
                                           </button>`
                                        : `<button type="button" onclick="backToPhonicsMap()"
                                               class="px-5 py-3 rounded-2xl bg-brand-600 hover:bg-brand-700 text-white font-extrabold text-sm shadow transition">
                                               回到關卡地圖 →
                                           </button>`))
                            }
                          `
                    }
                    <button type="button" onclick="openPetRoom()"
                        class="px-5 py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-900 font-extrabold text-sm shadow transition">
                        🐾 去寵物小屋
                    </button>
                </div>
            </div>
        `;
        return;
    }

    const curr = q.questions[q.index];
    const progressPct = Math.round(((q.index) / Math.max(1, total)) * 100);

    container.innerHTML = `
        ${topBar}
        ${groupScopeBarHtml}

        <div class="bg-white rounded-[2rem] p-5 sm:p-7 border border-slate-200/90 shadow-sm space-y-5 max-w-2xl mx-auto">
            <!-- Top Progress & Combo Row -->
            <div class="flex items-center justify-between gap-3">
                <div class="flex flex-wrap items-center gap-2">
                    <span class="px-3 py-1 rounded-full bg-slate-100 text-slate-700 font-black text-xs">第 ${q.index + 1} / ${total} 題</span>
                    ${q.groupName ? `<span class="px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 font-extrabold text-xs">${escapeHtml(q.groupName)}</span>` : ""}
                    ${q.isRetry ? `<span class="px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 font-extrabold text-xs">錯題重練</span>` : ""}
                    ${(isBlitz || isMistakesDrill) ? `<span class="px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 font-extrabold text-xs">${escapeHtml(curr.stageTitle)}</span>` : ""}
                </div>
                <div class="flex items-center gap-2">
                    ${q.combo >= 2
                        ? `<span class="px-3 py-1 rounded-full bg-orange-100 text-orange-700 font-black text-xs animate-pop">${q.combo} 連擊</span>`
                        : `<span class="text-xs font-bold text-slate-400">答對 ${q.correct} 題</span>`
                    }
                </div>
            </div>
            <div class="h-2 bg-slate-100 rounded-full overflow-hidden">
                <div class="h-full ${isListen ? "bg-sky-500" : "bg-amber-500"} rounded-full transition-all duration-300" style="width: ${progressPct}%"></div>
            </div>

            <!-- Question Prompt Stage -->
            ${isListen
                ? `
                    <div class="rounded-3xl bg-sky-50/70 border-2 border-sky-100 p-5 text-center space-y-3.5">
                        <div class="text-xs sm:text-sm font-extrabold text-sky-800">聽聽看這個單字，缺了哪一塊發音積木？</div>
                        <div class="flex items-center justify-center gap-2.5">
                            <button type="button" onclick="phonicsSpeak('${escapeJs(curr.word)}', false)"
                                class="px-5 py-3 rounded-2xl bg-sky-500 hover:bg-sky-600 active:scale-95 text-white font-black text-base shadow-md transition flex items-center gap-2">
                                <span class="text-xl">🔊</span><span>再聽一次</span>
                            </button>
                            <button type="button" onclick="phonicsSpeak('${escapeJs(curr.word)}', true)"
                                class="px-3.5 py-3 rounded-2xl bg-white hover:bg-sky-100 border-2 border-sky-200 text-sky-800 font-extrabold text-xs sm:text-sm transition">
                                更慢
                            </button>
                        </div>
                        <div id="phonics-word-display" class="pt-1 text-4xl sm:text-5xl font-black tracking-normal text-slate-800 flex items-center justify-center flex-wrap">
                            ${renderPhonicsBlank(curr.blank)}
                        </div>
                        <div class="text-xs font-bold text-slate-500">中文意思：${escapeHtml(curr.zh)}</div>
                    </div>
                  `
                : `
                    <div class="rounded-3xl bg-amber-50/60 border-2 border-amber-200/80 p-5 text-center space-y-2.5">
                        <div class="text-xs sm:text-sm font-extrabold text-amber-900">
                            先自己看字在心裡唸一次！這個字藏了哪個發音密碼？
                        </div>
                        <div id="phonics-word-display" class="py-1 text-5xl sm:text-6xl font-black tracking-wide text-slate-800">
                            ${escapeHtml(curr.word)}
                        </div>
                        <div id="phonics-decode-sub" class="text-xs font-bold text-amber-700/80">
                            點選下方正確的發音密碼，系統會馬上慢速唸出來幫你對答案！
                        </div>
                    </div>
                  `
            }

            <!-- Compact Tap Choices (4 or 5-in-a-row for Listen, clean 2x2 for Decode) -->
            <div id="phonics-options-grid" class="${isListen ? (curr.options.length === 4 ? "grid grid-cols-4 gap-2 sm:gap-2.5" : "grid grid-cols-5 gap-2 sm:gap-2.5") : "grid grid-cols-2 gap-2.5"}">
                ${curr.options.map((opt, idx) => `
                    <button type="button" id="phonics-opt-${idx}" onclick="answerPhonicsQuestion('${escapeJs(opt.key)}', ${idx})"
                        class="${isListen ? "py-3.5 px-1.5" : "p-3.5 sm:p-4"} rounded-2xl border-2 border-slate-200 bg-white hover:border-brand-400 hover:bg-indigo-50/50 active:scale-95 transition text-center flex flex-col items-center justify-center gap-1 shadow-2xs">
                        <span class="${isListen ? "text-xl sm:text-2xl" : "text-lg sm:text-xl"} font-black text-slate-800">${escapeHtml(opt.label)}</span>
                        ${opt.sub ? `<span class="text-[11px] sm:text-xs font-bold text-slate-500 leading-tight">${escapeHtml(opt.sub)}</span>` : ""}
                    </button>
                `).join("")}
            </div>

            <!-- Instant Feedback Strip (revealed after tapping) -->
            <div id="phonics-feedback-box" class="hidden rounded-2xl p-3.5 flex flex-col sm:flex-row items-center justify-between gap-2.5">
                <div id="phonics-feedback-text" class="text-sm font-extrabold"></div>
                <div class="flex items-center gap-2 shrink-0">
                    <button type="button" onclick="phonicsSpeak('${escapeJs(curr.word)}', false)"
                        class="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 font-extrabold text-xs">
                        🔊 再聽一次
                    </button>
                    <button type="button" onclick="nextPhonicsQuestion()"
                        class="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-black text-xs sm:text-sm shadow-xs">
                        下一題 →
                    </button>
                </div>
            </div>
        </div>
    `;
}

window.answerPhonicsQuestion = function(selectedKey, btnIdx) {
    if (phonicsQuiz.answered) return;
    phonicsQuiz.answered = true;

    const curr = phonicsQuiz.questions[phonicsQuiz.index];
    const isCorrect = selectedKey === curr.correctKey;

    // Style all option buttons (preserve compact padding!)
    const padCls = phonicsQuiz.mode === "listen" ? "py-3.5 px-1.5" : "p-3.5 sm:p-4";
    curr.options.forEach((opt, i) => {
        const el = document.getElementById(`phonics-opt-${i}`);
        if (!el) return;
        el.disabled = true;
        if (opt.key === curr.correctKey) {
            el.className = `${padCls} rounded-2xl border-2 border-emerald-500 bg-emerald-50 text-center flex flex-col items-center justify-center gap-1 shadow-sm scale-[1.03] transition`;
        } else if (i === btnIdx && !isCorrect) {
            el.className = `${padCls} rounded-2xl border-2 border-rose-400 bg-rose-50 text-center flex flex-col items-center justify-center gap-1 opacity-90 transition`;
        } else {
            el.className = `${padCls} rounded-2xl border-2 border-slate-100 bg-slate-50 text-center flex flex-col items-center justify-center gap-1 opacity-45 transition`;
        }
    });

    // Reveal full color-coded breakdown of the word!
    const displayEl = document.getElementById("phonics-word-display");
    if (displayEl) {
        displayEl.innerHTML = window.renderPhonicsMarkup(curr.markup, true);
    }
    const subEl = document.getElementById("phonics-decode-sub");
    if (subEl) {
        subEl.textContent = `${curr.word}（${curr.zh}）— ${curr.tip}`;
    }

    // Always speak the word slowly & clearly on reveal in decode/blitz mode (and gently re-speak on wrong in listen mode!)
    if (phonicsQuiz.mode !== "listen" || !isCorrect) {
        phonicsSpeak(curr.word, false);
    }

    const fbBox = document.getElementById("phonics-feedback-box");
    const fbText = document.getElementById("phonics-feedback-text");
    fbBox.classList.remove("hidden");

    if (isCorrect) {
        phonicsQuiz.correct++;
        phonicsQuiz.combo++;
        if (phonicsQuiz.combo > phonicsQuiz.maxCombo) phonicsQuiz.maxCombo = phonicsQuiz.combo;
        const mistakeStatus = recordPhonicsCorrectForMistakes(curr);
        if (mistakeStatus?.status === "graduated" && !phonicsQuiz.graduatedWords.includes(curr.word)) {
            phonicsQuiz.graduatedWords.push(curr.word);
        }
        playChime("pop");
        fbBox.className = "rounded-2xl p-4 bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row items-center justify-between gap-3";
        fbText.className = "text-sm font-extrabold text-emerald-800";
        const extraNote = mistakeStatus?.status === "graduated"
            ? ` · 連續答對 ${PHONICS_MISTAKE_GRADUATE_STREAK} 次，從錯題本畢業！`
            : mistakeStatus?.status === "progress"
                ? ` · 錯題本進度 ${mistakeStatus.streak}/${PHONICS_MISTAKE_GRADUATE_STREAK}（再連對 ${PHONICS_MISTAKE_GRADUATE_STREAK - mistakeStatus.streak} 次畢業）`
                : "";
        fbText.textContent = `答對了！${curr.word}（${curr.zh}）${extraNote}`;
        // Smooth auto-advance so reflex training feels snappy!
        const delayMs = phonicsQuiz.mode === "listen" ? 950 : 1550;
        phonicsQuiz.autoTimer = setTimeout(() => nextPhonicsQuestion(), delayMs);
    } else {
        phonicsQuiz.combo = 0;
        recordPhonicsMistake(curr);
        const key = phonicsMistakeKey(curr.ruleId, curr.word);
        if (!phonicsQuiz.missed.some(m => phonicsMistakeKey(m.ruleId, m.word) === key)) {
            phonicsQuiz.missed.push(curr);
        }
        fbBox.className = "rounded-2xl p-4 bg-rose-50 border border-rose-200 flex flex-col sm:flex-row items-center justify-between gap-3";
        fbText.className = "text-sm font-extrabold text-rose-700";
        fbText.textContent = `記住這個密碼：${curr.pattern}（${curr.soundHint}）· ${curr.word}（${curr.zh}）— 已加入發音錯題本`;
    }
};

window.nextPhonicsQuestion = function() {
    clearPhonicsTimer();
    phonicsQuiz.index++;
    phonicsQuiz.answered = false;

    // Check if drill just finished -> award stars & coins once!
    if (phonicsQuiz.index >= phonicsQuiz.questions.length) {
        const total = Math.max(1, phonicsQuiz.questions.length);
        const pct = Math.round((phonicsQuiz.correct / total) * 100);
        const perfect = phonicsQuiz.correct === total;
        const passed = pct >= 80;
        const isBlitz = phonicsQuiz.source === "blitz" || phonicsQuiz.mode === "blitz";
        const isMistakesDrill = phonicsQuiz.source === "mistakes";

        if (isMistakesDrill) {
            phonicsQuiz.coinsAwarded = passed ? awardPhonicsBonusCoins("mistakes::drill", 10) : 0;
        } else if (phonicsQuiz.isRetry) {
            const retrySuffix = phonicsQuiz.groupName
                ? `${phonicsQuiz.stageId}::${phonicsQuiz.groupName}::${phonicsQuiz.mode}::retry`
                : `${phonicsQuiz.stageId}::${phonicsQuiz.mode}::retry`;
            phonicsQuiz.coinsAwarded = perfect
                ? awardPhonicsBonusCoins(retrySuffix, 10)
                : 0;
        } else if (phonicsQuiz.groupName) {
            const level = perfect ? 2 : passed ? 1 : 0;
            phonicsQuiz.coinsAwarded = passed
                ? awardPhonicsGroupPass(phonicsQuiz.stageId, phonicsQuiz.groupName, phonicsQuiz.mode, level, 10)
                : 0;
        } else {
            const kind = isBlitz ? "blitz" : phonicsQuiz.mode;
            const coinReward = isBlitz
                ? (perfect ? 30 : passed ? 25 : 10)
                : (perfect ? 25 : passed ? 15 : 5);
            const level = perfect ? 2 : passed ? 1 : 0;
            phonicsQuiz.coinsAwarded = awardPhonicsStarAndCoins(phonicsQuiz.stageId, kind, level, coinReward);
        }

        if (perfect) {
            playChime("perfect");
            launchConfetti(100);
        } else if (passed) {
            playChime("pass");
            launchConfetti(60);
        }

        if (!phonicsQuiz.historyLogged && typeof recordPracticeHistory === "function") {
            phonicsQuiz.historyLogged = true;
            const stageObj = getStageById(phonicsQuiz.stageId);
            let bookTitle = "Phonics 特訓";
            let unitTitle = "";
            let histMode = phonicsQuiz.mode === "listen" ? "phonics-listen" : "phonics-decode";
            let histModeLabel = phonicsQuiz.mode === "listen" ? "Phonics 聽音" : "Phonics 看字";
            let histIsRetry = Boolean(phonicsQuiz.isRetry);

            if (isMistakesDrill) {
                unitTitle = "發音錯題本";
                histIsRetry = true;
            } else if (isBlitz) {
                unitTitle = "陌生字快閃大亂鬥";
                histMode = "phonics-blitz";
                histModeLabel = "Phonics 大亂鬥";
            } else if (phonicsQuiz.groupName) {
                bookTitle = stageObj ? `Phonics Lv.${stageObj.level}` : "Phonics 特訓";
                unitTitle = phonicsQuiz.groupName;
            } else {
                bookTitle = stageObj ? `Phonics Lv.${stageObj.level}` : "Phonics 特訓";
                unitTitle = stageObj ? `${stageObj.shortTitle}（全部混考）` : "全部混考";
            }

            recordPracticeHistory({
                bookId: "phonics-lab",
                bookTitle,
                unitId: phonicsQuiz.stageId || "",
                unitBadge: "",
                unitTitle,
                mode: histMode,
                modeLabel: histModeLabel,
                isRetry: histIsRetry,
                correct: phonicsQuiz.correct,
                total,
                score: pct
            });
        }

        renderPhonicsLab();
        return;
    }

    renderPhonicsLab();
    if (phonicsQuiz.mode === "listen") {
        const nextWord = phonicsQuiz.questions[phonicsQuiz.index]?.word;
        if (nextWord) setTimeout(() => phonicsSpeak(nextWord, false), 180);
    }
};


// ==================== TAB 4: DECODABLE STORY READER & STORY LIBRARY ====================
window.openPhonicsStoryLibrary = function() {
    clearPhonicsTimer();
    phonicsView = "stories";
    renderPhonicsLab();
    window.scrollTo({ top: 0, behavior: "smooth" });
};

window.openPhonicsStory = function(stageId, storyId) {
    clearPhonicsTimer();
    phonicsView = "stage";
    phonicsActiveStageId = stageId;
    phonicsStageTab = "story";
    phonicsStoryState.activeStoryId = storyId;
    phonicsStoryState.tappedWord = null;
    phonicsStoryState.activeSentenceIdx = -1;
    renderPhonicsLab();
    window.scrollTo({ top: 0, behavior: "smooth" });
};

window.selectStageStory = function(storyId) {
    stopPhonicsStoryAudio(false);
    phonicsStoryState.activeStoryId = storyId;
    phonicsStoryState.tappedWord = null;
    renderPhonicsLab();
};

window.togglePhonicsStoryHighlight = function() {
    phonicsStoryState.highlightOn = !phonicsStoryState.highlightOn;
    renderPhonicsLab();
};

window.togglePhonicsStoryZh = function() {
    phonicsStoryState.showZh = !phonicsStoryState.showZh;
    renderPhonicsLab();
};

window.stopPhonicsStoryPlayback = function() {
    stopPhonicsStoryAudio(true);
};

window.playPhonicsStorySentence = function(storyId, sentenceIdx) {
    const story = getStoryById(storyId);
    if (!story || !story.sentences[sentenceIdx]) return;
    if (!("speechSynthesis" in window)) {
        showToast("您的瀏覽器不支援語音朗讀功能。");
        return;
    }

    stopPhonicsStoryAudio(false);
    const runId = phonicsStoryState.playRunId;
    phonicsStoryState.activeSentenceIdx = sentenceIdx;
    renderPhonicsLab();

    const utt = new SpeechSynthesisUtterance(story.sentences[sentenceIdx].en);
    utt.lang = "en-US";
    utt.rate = slowSpeech ? 0.42 : 0.5;
    utt.onend = () => {
        if (phonicsStoryState.playRunId === runId) {
            phonicsStoryState.activeSentenceIdx = -1;
            renderPhonicsLab();
        }
    };
    utt.onerror = () => {
        if (phonicsStoryState.playRunId === runId) {
            phonicsStoryState.activeSentenceIdx = -1;
            renderPhonicsLab();
        }
    };
    window.speechSynthesis.speak(utt);
};

window.playPhonicsFullStory = function(storyId) {
    const story = getStoryById(storyId);
    if (!story || !story.sentences.length) return;
    if (!("speechSynthesis" in window)) {
        showToast("您的瀏覽器不支援語音朗讀功能。");
        return;
    }

    if (phonicsStoryState.playingFull) {
        stopPhonicsStoryAudio(true);
        return;
    }

    stopPhonicsStoryAudio(false);
    const runId = phonicsStoryState.playRunId;
    phonicsStoryState.playingFull = true;

    const speakStep = (idx) => {
        if (phonicsStoryState.playRunId !== runId) return;
        if (idx >= story.sentences.length) {
            phonicsStoryState.playingFull = false;
            phonicsStoryState.activeSentenceIdx = -1;
            renderPhonicsLab();
            return;
        }
        phonicsStoryState.activeSentenceIdx = idx;
        renderPhonicsLab();

        const utt = new SpeechSynthesisUtterance(story.sentences[idx].en);
        utt.lang = "en-US";
        utt.rate = slowSpeech ? 0.42 : 0.5;
        utt.onend = () => {
            if (phonicsStoryState.playRunId === runId) {
                setTimeout(() => speakStep(idx + 1), 280);
            }
        };
        utt.onerror = () => {
            if (phonicsStoryState.playRunId === runId) {
                phonicsStoryState.playingFull = false;
                phonicsStoryState.activeSentenceIdx = -1;
                renderPhonicsLab();
            }
        };
        window.speechSynthesis.speak(utt);
    };

    speakStep(0);
};

// Parse a single whitespace-separated token into punctuation + core word + lookup key
function parseStoryToken(rawToken, wordNotes) {
    const m = rawToken.match(/^([^A-Za-z]*)([A-Za-z]+(?:'[A-Za-z]+)?)([^A-Za-z]*)$/);
    if (!m) return null;
    const [, lead, core, trail] = m;
    const lowerCore = core.toLowerCase();
    let note = wordNotes?.[lowerCore] || null;
    let suffix = "";
    if (!note && /'s$/i.test(core)) {
        const stem = lowerCore.replace(/'s$/, "");
        if (wordNotes?.[stem]) {
            note = wordNotes[stem];
            suffix = core.slice(-2);
        }
    }
    return { lead, core, trail, note, suffix };
}

// Inline subtle phonics highlighting for story sentences (preserves original capitalization!)
function renderInlineStoryMarkup(markup, originalWord, suffix) {
    let adjusted = markup || originalWord;
    const firstChar = originalWord.charAt(0);
    if (firstChar && firstChar === firstChar.toUpperCase() && firstChar !== firstChar.toLowerCase()) {
        // Capitalize the very first letter inside markup if needed
        adjusted = adjusted.replace(/^(\{(?:hl|magic|silent):)?([a-z])/, (_, tag, ch) => `${tag || ""}${ch.toUpperCase()}`);
    }
    const safe = escapeHtml(adjusted);
    const html = safe
        .replace(/\{hl:([^}]+)\}/g, `<span class="px-0.5 rounded-md bg-brand-100/90 text-brand-700 border-b-2 border-brand-400">$1</span>`)
        .replace(/\{magic:([^}]+)\}/g, `<span class="px-0.5 rounded-md bg-amber-100 text-amber-700 border-b-2 border-amber-400">$1</span>`)
        .replace(/\{silent:([^}]+)\}/g, `<span class="px-0.5 rounded bg-slate-100 text-slate-400 line-through decoration-rose-400 decoration-2">$1</span>`);
    return html + escapeHtml(suffix || "");
}

window.tapPhonicsStoryWord = function(storyId, rawToken) {
    const story = getStoryById(storyId);
    if (!story) return;
    stopPhonicsStoryAudio(false);

    const parsed = parseStoryToken(rawToken, story.wordNotes || {});
    if (!parsed) return;

    phonicsSpeak(parsed.core, false);
    phonicsStoryState.tappedWord = {
        display: parsed.core,
        speakText: parsed.core,
        markup: parsed.note?.markup || null,
        zh: parsed.note?.zh || ""
    };
    renderPhonicsLab();
};

window.answerPhonicsStoryQuestion = function(stageId, storyId, qIdx, optIdx) {
    const story = getStoryById(storyId);
    if (!story || !story.questions[qIdx]) return;

    const q = story.questions[qIdx];
    const ansMap = phonicsStoryState.answers[storyId] || (phonicsStoryState.answers[storyId] = {});
    const wrongMap = phonicsStoryState.wrongAttempt[storyId] || (phonicsStoryState.wrongAttempt[storyId] = {});

    if (ansMap[qIdx] === q.answerIndex) return; // already solved!

    if (optIdx === q.answerIndex) {
        ansMap[qIdx] = optIdx;
        delete wrongMap[qIdx];
        playChime("pop");

        // Check if all comprehension questions in this story are now solved!
        const allSolved = story.questions.every((item, idx) => ansMap[idx] === item.answerIndex);
        if (allSolved) {
            const coins = awardPhonicsStoryComplete(stageId, storyId, 15);
            if (typeof recordPracticeHistory === "function") {
                const stageObj = getStageById(stageId);
                const qTotal = Math.max(1, story.questions.length);
                recordPracticeHistory({
                    bookId: "phonics-lab",
                    bookTitle: stageObj ? `Phonics Lv.${stageObj.level}` : "Phonics 特訓",
                    unitId: storyId,
                    unitBadge: "",
                    unitTitle: story.title,
                    mode: "phonics-story",
                    modeLabel: "Phonics 短文",
                    isRetry: false,
                    correct: qTotal,
                    total: qTotal,
                    score: 100
                });
            }
            playChime("perfect");
            launchConfetti(80);
            if (coins > 0) {
                showToast(`短文閱讀過關！獲得 ⭐ 與 +${coins} 🪙 金幣！`);
            } else {
                showToast("太棒了！短文兩題全對！");
            }
        }
    } else {
        wrongMap[qIdx] = optIdx;
    }
    renderPhonicsLab();
};

function renderStageStoryTab(container, stage) {
    const stories = getStoriesForStage(stage.id);
    if (!stories.length) {
        container.innerHTML = `${renderStageHeaderBar(stage)}<div class="bg-white rounded-3xl p-8 text-center text-slate-500 font-bold">這一關的短文正在準備中！</div>`;
        return;
    }

    // Ensure an active story belonging to this stage is selected
    let story = stories.find(s => s.id === phonicsStoryState.activeStoryId) || stories[0];
    phonicsStoryState.activeStoryId = story.id;

    const progress = getPhonicsProgress(stage.id);
    const ansMap = phonicsStoryState.answers[story.id] || {};
    const wrongMap = phonicsStoryState.wrongAttempt[story.id] || {};
    const isStoryCompleted = progress.stories.includes(story.id);
    const allSolvedNow = story.questions.every((item, idx) => ansMap[idx] === item.answerIndex);
    const otherStory = stories.find(s => s.id !== story.id) || null;

    // Tapped word helper bubble
    const tw = phonicsStoryState.tappedWord;
    const helperHtml = tw
        ? `
            <div class="rounded-2xl bg-indigo-50/90 border-2 border-indigo-200 px-4 py-3 flex flex-wrap items-center justify-between gap-2.5 animate-pop">
                <div class="flex flex-wrap items-center gap-2.5">
                    <span class="text-xs font-black text-indigo-500 uppercase">點讀拆解</span>
                    <span>${tw.markup ? window.renderPhonicsMarkup(tw.markup, false) : `<span class="text-xl sm:text-2xl font-black text-slate-800">${escapeHtml(tw.display)}</span>`}</span>
                    ${tw.zh ? `<span class="px-2.5 py-0.5 rounded-xl bg-white border border-indigo-200 text-indigo-900 font-extrabold text-xs sm:text-sm">${escapeHtml(tw.zh)}</span>` : `<span class="text-xs font-bold text-slate-500">（常見字）</span>`}
                </div>
                <div class="flex items-center gap-1.5">
                    <button type="button" onclick="phonicsSpeak('${escapeJs(tw.speakText)}', false)"
                        class="px-3 py-1.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-extrabold text-xs transition">
                        🔊 再聽一次
                    </button>
                    <button type="button" onclick="phonicsSpeak('${escapeJs(tw.speakText)}', true)"
                        class="px-2.5 py-1.5 rounded-xl bg-white hover:bg-indigo-100 border border-indigo-200 text-indigo-700 font-extrabold text-xs transition">
                        更慢
                    </button>
                </div>
            </div>
          `
        : `
            <div class="rounded-2xl bg-slate-50 border border-slate-200/80 px-4 py-2.5 text-xs sm:text-sm font-bold text-slate-500">
                先自己試著唸，遇到不會的字直接<strong>輕點文章裡的任何單字</strong>，就會慢速唸給你聽。
            </div>
          `;

    // Render interactive sentences
    const sentencesHtml = story.sentences.map((sent, sIdx) => {
        const isActiveSent = phonicsStoryState.activeSentenceIdx === sIdx;
        const tokens = sent.en.split(/\s+/).filter(Boolean);
        const wordsHtml = tokens.map(tok => {
            const parsed = parseStoryToken(tok, story.wordNotes || {});
            if (!parsed) return `<span>${escapeHtml(tok)}</span>`;
            const isTapped = tw && tw.display.toLowerCase() === parsed.core.toLowerCase();
            const innerHtml = (phonicsStoryState.highlightOn && parsed.note?.markup)
                ? renderInlineStoryMarkup(parsed.note.markup, parsed.core, parsed.suffix)
                : escapeHtml(parsed.core);

            return `<span class="inline-flex items-baseline">${escapeHtml(parsed.lead)}<button type="button" onclick="tapPhonicsStoryWord('${escapeJs(story.id)}', '${escapeJs(tok)}')" class="px-1 py-0.5 rounded-xl transition active:scale-95 ${
                isTapped
                    ? "bg-indigo-100 ring-2 ring-indigo-400 text-slate-900"
                    : "hover:bg-indigo-50/90 text-slate-800"
            }">${innerHtml}</button>${escapeHtml(parsed.trail)}</span>`;
        }).join(" ");

        return `
            <div class="rounded-2xl p-3.5 sm:p-4 border-2 transition ${
                isActiveSent
                    ? "border-amber-400 bg-amber-50/70 shadow-xs"
                    : "border-slate-100 bg-slate-50/50 hover:border-slate-200"
            }">
                <div class="flex items-start gap-3">
                    <button type="button" onclick="playPhonicsStorySentence('${escapeJs(story.id)}', ${sIdx})"
                        title="聽這一句"
                        class="mt-1 w-10 h-10 rounded-2xl shrink-0 flex items-center justify-center text-lg transition active:scale-95 ${
                            isActiveSent
                                ? "bg-amber-400 text-slate-900 shadow-xs"
                                : "bg-white border border-slate-200 hover:border-brand-300 text-brand-600 shadow-2xs"
                        }">
                        🔊
                    </button>
                    <div class="flex-1 space-y-1.5">
                        <div class="text-xl sm:text-2xl font-extrabold leading-[2.05] tracking-wide text-slate-800">
                            ${wordsHtml}
                        </div>
                        ${phonicsStoryState.showZh
                            ? `<div class="text-xs sm:text-sm font-bold text-slate-500 pl-1">${escapeHtml(sent.zh)}</div>`
                            : ""
                        }
                    </div>
                </div>
            </div>
        `;
    }).join("");

    // Render 2 comprehension questions
    const questionsHtml = story.questions.map((q, qIdx) => {
        const solvedOpt = ansMap[qIdx];
        const isSolved = solvedOpt === q.answerIndex;
        const wrongOpt = wrongMap[qIdx];

        return `
            <div class="rounded-2xl p-4 border-2 ${isSolved ? "border-emerald-300 bg-emerald-50/40" : "border-slate-200/80 bg-white"} space-y-3">
                <div class="flex items-start justify-between gap-2">
                    <div class="space-y-0.5">
                        <div class="font-black text-base sm:text-lg text-slate-800">${qIdx + 1}. ${escapeHtml(q.q)}</div>
                        <div class="text-xs font-bold text-slate-500">${escapeHtml(q.qZh)}</div>
                    </div>
                    <button type="button" onclick="phonicsSpeak('${escapeJs(q.q)}', false)"
                        class="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-indigo-100 text-slate-600 text-xs font-bold shrink-0">
                        🔊 唸題目
                    </button>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    ${q.options.map((opt, oIdx) => {
                        let btnCls = "border-slate-200 bg-slate-50/70 hover:border-brand-400 hover:bg-indigo-50/60 text-slate-800";
                        if (isSolved && oIdx === q.answerIndex) {
                            btnCls = "border-emerald-500 bg-emerald-100 text-emerald-900 shadow-xs";
                        } else if (isSolved) {
                            btnCls = "border-slate-100 bg-slate-50 text-slate-400 opacity-60";
                        } else if (wrongOpt === oIdx) {
                            btnCls = "border-rose-400 bg-rose-50 text-rose-700";
                        }
                        return `
                            <button type="button" onclick="answerPhonicsStoryQuestion('${escapeJs(stage.id)}', '${escapeJs(story.id)}', ${qIdx}, ${oIdx})"
                                ${isSolved ? "disabled" : ""}
                                class="py-3 px-3.5 rounded-2xl border-2 font-extrabold text-sm sm:text-base text-left sm:text-center transition active:scale-95 ${btnCls}">
                                ${escapeHtml(opt)}
                            </button>
                        `;
                    }).join("")}
                </div>
                ${wrongOpt !== undefined && !isSolved
                    ? `<div class="text-xs font-extrabold text-rose-600">再看看上面的短文，試試另一個答案。</div>`
                    : ""
                }
            </div>
        `;
    }).join("");

    container.innerHTML = `
        ${renderStageHeaderBar(stage)}

        <!-- Story Switcher Pills -->
        <div class="flex flex-wrap items-center gap-2">
            ${stories.map((st, idx) => {
                const active = st.id === story.id;
                const done = progress.stories.includes(st.id);
                return `
                    <button type="button" onclick="selectStageStory('${escapeJs(st.id)}')"
                        class="px-4 py-2.5 rounded-2xl border-2 font-extrabold text-xs sm:text-sm transition flex items-center gap-2 ${
                            active
                                ? "border-emerald-500 bg-emerald-50 text-emerald-900 shadow-xs"
                                : "border-slate-200 bg-white hover:border-emerald-300 text-slate-700"
                        }">
                        <span>故事 ${idx + 1}：${escapeHtml(st.title)}</span>
                        ${done ? `<span class="px-1.5 py-0.5 rounded-md bg-emerald-200/70 text-emerald-800 text-[10px] font-black">已讀</span>` : ""}
                    </button>
                `;
            }).join("")}
            <button type="button" onclick="openPhonicsStoryLibrary()"
                class="ml-auto px-3.5 py-2 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-xs transition">
                看全部 16 篇短文
            </button>
        </div>

        <!-- Main Decodable Story Card -->
        <div class="bg-white rounded-[2rem] p-5 sm:p-7 border border-slate-200/90 shadow-sm space-y-4">
            <div class="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <div class="flex flex-wrap items-center gap-2">
                        <h3 class="text-xl sm:text-2xl font-black text-slate-800">${escapeHtml(story.title)}</h3>
                        ${isStoryCompleted ? `<span class="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-black text-xs">已讀完</span>` : ""}
                    </div>
                    <div class="text-xs font-bold text-slate-500 mt-1">${escapeHtml(story.titleZh)} · 焦點：${escapeHtml(story.focusLabel)}</div>
                </div>

                <div class="flex flex-wrap items-center gap-2">
                    <button type="button" onclick="playPhonicsFullStory('${escapeJs(story.id)}')"
                        class="px-4 py-2 rounded-2xl font-extrabold text-xs sm:text-sm shadow-2xs transition active:scale-95 ${
                            phonicsStoryState.playingFull
                                ? "bg-rose-500 hover:bg-rose-600 text-white"
                                : "bg-emerald-600 hover:bg-emerald-700 text-white"
                        }">
                        ${phonicsStoryState.playingFull ? "停止朗讀" : "聽整篇示範"}
                    </button>
                    <button type="button" onclick="togglePhonicsStoryHighlight()"
                        class="px-3.5 py-2 rounded-2xl border-2 font-extrabold text-xs sm:text-sm transition ${
                            phonicsStoryState.highlightOn
                                ? "border-brand-300 bg-brand-50 text-brand-700"
                                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                        }">
                        ${phonicsStoryState.highlightOn ? "發音上色：開" : "繪本純黑字"}
                    </button>
                    <button type="button" onclick="togglePhonicsStoryZh()"
                        class="px-3.5 py-2 rounded-2xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-extrabold text-xs sm:text-sm transition">
                        ${phonicsStoryState.showZh ? "隱藏中文" : "顯示中文"}
                    </button>
                </div>
            </div>

            ${helperHtml}

            <div class="space-y-2.5">
                ${sentencesHtml}
            </div>
        </div>

        <!-- 2 Reading Comprehension Questions -->
        <div class="bg-white rounded-[2rem] p-5 sm:p-6 border border-slate-200/90 shadow-sm space-y-4">
            <div class="flex items-center justify-between gap-2">
                <h4 class="font-black text-base sm:text-lg text-slate-800">讀懂了嗎？（2 題閱讀小理解）</h4>
                <span class="text-xs font-extrabold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full">全對獲得 ⭐ ＋ 🪙 +15</span>
            </div>
            <div class="space-y-3">
                ${questionsHtml}
            </div>
            ${allSolvedNow
                ? `
                    <div class="rounded-2xl p-4 bg-gradient-to-r from-emerald-50 to-teal-50 border-2 border-emerald-300 flex flex-wrap items-center justify-between gap-3 animate-pop">
                        <div class="font-black text-emerald-900 text-sm sm:text-base">太棒了！你讀懂《${escapeHtml(story.title)}》了！</div>
                        <div class="flex flex-wrap items-center gap-2">
                            ${otherStory
                                ? `<button type="button" onclick="selectStageStory('${escapeJs(otherStory.id)}')"
                                       class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs sm:text-sm shadow-xs transition">
                                       讀下一篇：${escapeHtml(otherStory.title)} →
                                   </button>`
                                : ""
                            }
                            <button type="button" onclick="backToPhonicsMap()"
                                class="px-4 py-2 rounded-xl bg-white border border-emerald-300 text-emerald-800 font-extrabold text-xs sm:text-sm transition">
                                回到關卡地圖
                            </button>
                        </div>
                    </div>
                  `
                : ""
            }
        </div>
    `;
}

// ==================== FULL STORY LIBRARY VIEW (16 STORIES) ====================
function renderPhonicsStoryLibrary(container) {
    const { done, total } = countCompletedStoriesTotal();
    container.innerHTML = `
        <div class="bg-white rounded-3xl p-4 sm:p-6 border border-slate-200/80 shadow-xs flex flex-wrap items-center justify-between gap-3">
            <div class="space-y-1">
                <div class="flex items-center gap-2">
                    <span class="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-black text-xs">Decodable Readers</span>
                    <span class="text-xs font-extrabold text-slate-400">已讀完 ${done} / ${total} 篇</span>
                </div>
                <h1 class="text-xl sm:text-2xl font-black text-slate-800">分級自然發音短文書架</h1>
                <p class="text-xs sm:text-sm text-slate-500 font-medium">挑一篇故事先自己唸，卡住就點字聽發音，答對 2 題小理解拿星星與金幣。</p>
            </div>
            <button type="button" onclick="backToPhonicsMap()"
                class="px-4 py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-sm transition">
                ← 回發音關卡地圖
            </button>
        </div>

        <div class="space-y-4">
            ${phonicsData.stages.map(stage => {
                const stageStories = getStoriesForStage(stage.id);
                const doneList = getPhonicsProgress(stage.id).stories;
                const cleanTitle = stage.title.replace(/^Lv\.\d+\s*/i, "");
                return `
                    <div class="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200/90 shadow-2xs space-y-3">
                        <div class="flex items-center justify-between gap-2">
                            <div class="flex items-center gap-2">
                                <span class="px-2.5 py-0.5 rounded-lg bg-slate-800 text-white font-black text-xs">Lv.${stage.level}</span>
                                <h2 class="font-black text-base sm:text-lg text-slate-800">${escapeHtml(cleanTitle)}</h2>
                            </div>
                            <span class="text-xs font-extrabold text-slate-400">${doneList.length} / ${stageStories.length} 篇完成</span>
                        </div>
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            ${stageStories.map((st, idx) => {
                                const isDone = doneList.includes(st.id);
                                return `
                                    <button type="button" onclick="openPhonicsStory('${escapeJs(stage.id)}', '${escapeJs(st.id)}')"
                                        class="text-left p-4 rounded-2xl border-2 transition card-hover space-y-1 ${
                                            isDone
                                                ? "border-emerald-300 bg-emerald-50/40"
                                                : "border-slate-200 bg-slate-50/50 hover:border-emerald-400 hover:bg-emerald-50/20"
                                        }">
                                        <div class="flex items-center justify-between gap-2">
                                            <div class="font-black text-base text-slate-800 truncate">${idx + 1}. ${escapeHtml(st.title)}</div>
                                            <span class="px-2 py-0.5 rounded-lg text-[11px] font-black shrink-0 ${isDone ? "bg-emerald-100 text-emerald-700" : "bg-white border border-slate-200 text-slate-500"}">${isDone ? "已讀完" : "開始閱讀"}</span>
                                        </div>
                                        <div class="text-xs font-bold text-slate-500">${escapeHtml(st.titleZh)}</div>
                                        <div class="text-[11px] font-bold text-emerald-700 pt-0.5 truncate">焦點：${escapeHtml(st.focusLabel)}</div>
                                    </button>
                                `;
                            }).join("")}
                        </div>
                    </div>
                `;
            }).join("")}
        </div>
    `;
}
