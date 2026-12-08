// ==================== VIRTUAL PET MODULE ====================
// Supports 4 adorable interactive SVG pets: hamster, cat, dog, rabbit
// Care actions: Snacks (coins), Scratching/Petting (free), Cleaning & Bubble Bath

window.PET_CATALOG = {
    hamster: {
        id: "hamster",
        emoji: "🐹",
        label: "黃金小倉鼠",
        defaultName: "麻糬",
        tagline: "圓滾滾大臉頰，最愛吃小餅乾！",
        badgeBg: "bg-amber-100 text-amber-800"
    },
    cat: {
        id: "cat",
        emoji: "🐱",
        label: "小橘貓",
        defaultName: "橘子",
        tagline: "愛撒嬌的虎斑貓，最喜歡抓抓下巴～",
        badgeBg: "bg-orange-100 text-orange-800"
    },
    dog: {
        id: "dog",
        emoji: "🐶",
        label: "小柴犬",
        defaultName: "豆豆",
        tagline: "活力滿滿的小柴，陪你一起背單字！",
        badgeBg: "bg-yellow-100 text-yellow-800"
    },
    rabbit: {
        id: "rabbit",
        emoji: "🐰",
        label: "小白兔",
        defaultName: "雪球",
        tagline: "長長軟軟的耳朵，跳跳跳超可愛！",
        badgeBg: "bg-pink-100 text-pink-800"
    },
    pig: {
        id: "pig",
        emoji: "🐷",
        label: "粉紅小豬",
        defaultName: "粉圓",
        tagline: "軟Q粉紅小豬鼻，最愛吃香甜鬆餅！",
        badgeBg: "bg-rose-100 text-rose-800"
    },
    panda: {
        id: "panda",
        emoji: "🐼",
        label: "萌萌貓熊",
        defaultName: "糰子",
        tagline: "圓圓黑眼圈胖貓熊，愛啃竹葉也愛餅乾！",
        badgeBg: "bg-slate-200 text-slate-800"
    }
};

window.PET_SNACKS = [
    {
        id: "cookie",
        emoji: "🍪",
        name: "香脆小餅乾",
        cost: 10,
        hunger: 18,
        happiness: 4,
        xp: 8,
        msg: "卡滋卡滋～小餅乾好好吃！"
    },
    {
        id: "pancake",
        emoji: "🍓",
        name: "草莓鬆餅",
        cost: 25,
        hunger: 36,
        happiness: 12,
        xp: 18,
        msg: "甜甜的草莓鬆餅，好幸福喔！"
    },
    {
        id: "sundae",
        emoji: "🍨",
        name: "豪華聖代",
        cost: 40,
        hunger: 55,
        happiness: 22,
        xp: 32,
        msg: "哇！！豪華聖代太讚了～最愛你！"
    }
];

window.BUBBLE_BATH_COST = 20;

let petMoodOverride = null; // null | 'happy' | 'eat' | 'bath'
let petMoodTimer = null;
let petSpeechOverride = null;
let petRubLastTs = 0;
let adoptSelectedSpecies = "hamster";

window.createDefaultPet = function(species, customName) {
    const info = window.PET_CATALOG[species] || window.PET_CATALOG.hamster;
    return {
        species: info.id,
        name: (customName || info.defaultName).trim().slice(0, 12) || info.defaultName,
        hunger: 80,
        happiness: 85,
        cleanliness: 88,
        dirtSpots: 0,
        xp: 0,
        level: 1,
        lastUpdateTs: Date.now(),
        dailyPetXpCount: 0,
        dailyPetXpDate: getTodayStr(),
        dailyCleanXpCount: 0,
        dailyCleanXpDate: getTodayStr()
    };
};

window.getPetXpNeeded = function(level) {
    return 40 + (Math.max(1, level) - 1) * 25;
};

// Gentle time-based decay: pet NEVER starves or gets sick
window.refreshPetStatus = function(pet) {
    if (!pet) return;
    const now = Date.now();
    const last = pet.lastUpdateTs || now;
    const elapsedHours = Math.max(0, (now - last) / 3600000);
    const periods = Math.floor(elapsedHours / 6);

    if (periods > 0) {
        pet.hunger = Math.max(25, (pet.hunger ?? 80) - periods * 8);
        pet.happiness = Math.max(30, (pet.happiness ?? 80) - periods * 6);
        pet.cleanliness = Math.max(30, (pet.cleanliness ?? 85) - periods * 8);
        pet.dirtSpots = Math.min(3, (pet.dirtSpots || 0) + Math.min(2, periods));
        pet.lastUpdateTs = now;
    }

    const today = getTodayStr();
    if (pet.dailyPetXpDate !== today) {
        pet.dailyPetXpDate = today;
        pet.dailyPetXpCount = 0;
    }
    if (pet.dailyCleanXpDate !== today) {
        pet.dailyCleanXpDate = today;
        pet.dailyCleanXpCount = 0;
    }
};

window.petNeedsAttention = function(pet) {
    if (!pet) return true;
    return pet.hunger < 55 || pet.happiness < 55 || pet.cleanliness < 60 || (pet.dirtSpots || 0) > 0;
};

window.addPetXp = function(pet, amount) {
    if (!pet || amount <= 0) return false;
    pet.xp = (pet.xp || 0) + amount;
    let leveledUp = false;
    while (pet.xp >= window.getPetXpNeeded(pet.level || 1)) {
        pet.xp -= window.getPetXpNeeded(pet.level || 1);
        pet.level = (pet.level || 1) + 1;
        leveledUp = true;
    }
    return leveledUp;
};

// ==================== ADORABLE INTERACTIVE SVG PETS ====================
window.renderPetSvg = function(species, mood = "idle", sizeClass = "w-44 h-44") {
    const isHappy = mood === "happy" || mood === "eat" || mood === "bath";
    const isHungry = mood === "hungry";

    // Shared cute eyes & mouth helpers
    const eyesHtml = isHappy
        ? `
            <path d="M68 104 Q78 93 88 104" fill="none" stroke="#1e293b" stroke-width="5.5" stroke-linecap="round"/>
            <path d="M112 104 Q122 93 132 104" fill="none" stroke="#1e293b" stroke-width="5.5" stroke-linecap="round"/>
          `
        : `
            <g class="pet-eye-blink">
                <circle cx="78" cy="102" r="10.5" fill="#1e293b"/>
                <circle cx="81.5" cy="98.5" r="3.8" fill="#ffffff"/>
                <circle cx="74.5" cy="105.5" r="1.8" fill="#ffffff" opacity="0.85"/>
                <circle cx="122" cy="102" r="10.5" fill="#1e293b"/>
                <circle cx="125.5" cy="98.5" r="3.8" fill="#ffffff"/>
                <circle cx="118.5" cy="105.5" r="1.8" fill="#ffffff" opacity="0.85"/>
            </g>
          `;

    const mouthHtml = mood === "eat"
        ? `<ellipse cx="100" cy="122" rx="8" ry="9" fill="#f43f5e"/><ellipse cx="100" cy="126" rx="5" ry="4" fill="#fda4af"/>`
        : isHappy
            ? `<path d="M90 118 Q100 130 110 118" fill="none" stroke="#1e293b" stroke-width="4" stroke-linecap="round"/>`
            : isHungry
                ? `<ellipse cx="100" cy="122" rx="5" ry="4" fill="none" stroke="#1e293b" stroke-width="3.5"/>`
                : `<path d="M91 118 Q95.5 123 100 118 Q104.5 123 109 118" fill="none" stroke="#1e293b" stroke-width="3.8" stroke-linecap="round"/>`;

    if (species === "hamster") {
        return `
        <svg viewBox="0 0 200 200" class="${sizeClass} select-none overflow-visible">
            <!-- Soft floor shadow -->
            <ellipse cx="100" cy="176" rx="56" ry="12" fill="#0f172a" opacity="0.10"/>
            <!-- Round little ears -->
            <circle cx="52" cy="64" r="21" fill="#f59e0b"/>
            <circle cx="52" cy="64" r="12" fill="#fecdd3"/>
            <circle cx="148" cy="64" r="21" fill="#f59e0b"/>
            <circle cx="148" cy="64" r="12" fill="#fecdd3"/>
            <!-- Chubby round golden body -->
            <ellipse cx="100" cy="116" rx="68" ry="62" fill="#fbbf24"/>
            <!-- Golden crown & cheek fur markings -->
            <path d="M36 104 Q48 56 100 54 Q152 56 164 104 Q146 84 128 92 Q114 78 100 90 Q86 78 72 92 Q54 84 36 104 Z" fill="#f59e0b"/>
            <!-- Fluffy white face & big chubby cheeks -->
            <ellipse cx="64" cy="120" rx="28" ry="23" fill="#fffbeb"/>
            <ellipse cx="136" cy="120" rx="28" ry="23" fill="#fffbeb"/>
            <ellipse cx="100" cy="134" rx="54" ry="42" fill="#fffdf5"/>
            <!-- Rosy puffed cheeks -->
            <ellipse cx="56" cy="118" rx="13" ry="8.5" fill="#fda4af" opacity="0.85"/>
            <ellipse cx="144" cy="118" rx="13" ry="8.5" fill="#fda4af" opacity="0.85"/>
            <!-- Tiny whiskers -->
            <g stroke="#d97706" stroke-width="2.2" stroke-linecap="round" opacity="0.6">
                <line x1="34" y1="114" x2="48" y2="117"/>
                <line x1="33" y1="124" x2="48" y2="123"/>
                <line x1="166" y1="114" x2="152" y2="117"/>
                <line x1="167" y1="124" x2="152" y2="123"/>
            </g>
            ${eyesHtml}
            <!-- Cute pink button nose -->
            <ellipse cx="100" cy="111" rx="5.5" ry="4" fill="#fb7185"/>
            ${mouthHtml}
            <!-- Tiny paws holding a cute sunflower seed -->
            <ellipse cx="76" cy="150" rx="11" ry="8" fill="#fde68a" stroke="#f59e0b" stroke-width="2.2"/>
            <ellipse cx="124" cy="150" rx="11" ry="8" fill="#fde68a" stroke="#f59e0b" stroke-width="2.2"/>
            <ellipse cx="100" cy="150" rx="9" ry="12" fill="#475569"/>
            <path d="M97 140 Q100 150 97 160 M103 140 Q100 150 103 160" stroke="#e2e8f0" stroke-width="2" fill="none"/>
            <!-- Little feet -->
            <ellipse cx="70" cy="172" rx="14" ry="8" fill="#fda4af"/>
            <ellipse cx="130" cy="172" rx="14" ry="8" fill="#fda4af"/>
        </svg>`;
    }

    if (species === "cat") {
        return `
        <svg viewBox="0 0 200 200" class="${sizeClass} select-none overflow-visible">
            <ellipse cx="100" cy="176" rx="54" ry="11" fill="#0f172a" opacity="0.10"/>
            <!-- Swishing cute tail -->
            <path d="M150 156 Q182 146 176 112 Q173 98 162 106" fill="none" stroke="#fb923c" stroke-width="14" stroke-linecap="round"/>
            <!-- Pointed cat ears -->
            <polygon points="48,92 42,40 86,66" fill="#fb923c" stroke="#fb923c" stroke-width="8" stroke-linejoin="round"/>
            <polygon points="52,82 48,50 76,68" fill="#fecdd3"/>
            <polygon points="152,92 158,40 114,66" fill="#fb923c" stroke="#fb923c" stroke-width="8" stroke-linejoin="round"/>
            <polygon points="148,82 152,50 124,68" fill="#fecdd3"/>
            <!-- Round cozy orange body -->
            <ellipse cx="100" cy="122" rx="62" ry="56" fill="#fb923c"/>
            <!-- Cream belly -->
            <ellipse cx="100" cy="144" rx="38" ry="30" fill="#fff7ed"/>
            <!-- Forehead tabby stripes -->
            <g stroke="#ea580c" stroke-width="5.5" stroke-linecap="round" opacity="0.85">
                <line x1="100" y1="68" x2="100" y2="83"/>
                <line x1="86" y1="71" x2="90" y2="83"/>
                <line x1="114" y1="71" x2="110" y2="83"/>
            </g>
            <!-- Rosy cheeks -->
            <ellipse cx="60" cy="116" rx="11" ry="7" fill="#fda4af" opacity="0.8"/>
            <ellipse cx="140" cy="116" rx="11" ry="7" fill="#fda4af" opacity="0.8"/>
            <!-- Whiskers -->
            <g stroke="#9a3412" stroke-width="2.4" stroke-linecap="round" opacity="0.55">
                <line x1="30" y1="108" x2="52" y2="112"/>
                <line x1="28" y1="120" x2="52" y2="119"/>
                <line x1="170" y1="108" x2="148" y2="112"/>
                <line x1="172" y1="120" x2="148" y2="119"/>
            </g>
            ${eyesHtml}
            <!-- Cute pink triangle nose -->
            <polygon points="95,109 105,109 100,115" fill="#fb7185"/>
            ${mouthHtml}
            <!-- Paws -->
            <ellipse cx="74" cy="169" rx="15" ry="10" fill="#fff7ed" stroke="#fb923c" stroke-width="3"/>
            <ellipse cx="126" cy="169" rx="15" ry="10" fill="#fff7ed" stroke="#fb923c" stroke-width="3"/>
        </svg>`;
    }

    if (species === "dog") {
        return `
        <svg viewBox="0 0 200 200" class="${sizeClass} select-none overflow-visible">
            <ellipse cx="100" cy="176" rx="54" ry="11" fill="#0f172a" opacity="0.10"/>
            <!-- Curly Shiba tail -->
            <circle cx="158" cy="144" r="18" fill="#eab308"/>
            <circle cx="156" cy="146" r="10" fill="#fef9c3"/>
            <!-- Perky Shiba triangular ears -->
            <polygon points="48,96 48,44 88,68" fill="#eab308" stroke="#eab308" stroke-width="8" stroke-linejoin="round"/>
            <polygon points="55,84 55,56 78,70" fill="#fef3c7"/>
            <polygon points="152,96 152,44 112,68" fill="#eab308" stroke="#eab308" stroke-width="8" stroke-linejoin="round"/>
            <polygon points="145,84 145,56 122,70" fill="#fef3c7"/>
            <!-- Plump Shiba body -->
            <ellipse cx="100" cy="120" rx="64" ry="57" fill="#eab308"/>
            <!-- Iconic cream Shiba face & chest mask -->
            <path d="M44 122 Q64 96 100 108 Q136 96 156 122 Q156 172 100 176 Q44 172 44 122 Z" fill="#fffbeb"/>
            <!-- Cute Shiba white eyebrow dots! -->
            <ellipse cx="78" cy="83" rx="8.5" ry="5.5" fill="#fffbeb"/>
            <ellipse cx="122" cy="83" rx="8.5" ry="5.5" fill="#fffbeb"/>
            <!-- Rosy cheeks -->
            <ellipse cx="58" cy="118" rx="11" ry="7" fill="#fda4af" opacity="0.75"/>
            <ellipse cx="142" cy="118" rx="11" ry="7" fill="#fda4af" opacity="0.75"/>
            ${eyesHtml}
            <!-- Cute dark nose -->
            <ellipse cx="100" cy="111" rx="7" ry="5" fill="#1e293b"/>
            ${mouthHtml}
            <!-- Red cute collar & gold bell -->
            <path d="M62 150 Q100 163 138 150" fill="none" stroke="#ef4444" stroke-width="7" stroke-linecap="round"/>
            <circle cx="100" cy="161" r="7.5" fill="#facc15" stroke="#d97706" stroke-width="2"/>
            <!-- Paws -->
            <ellipse cx="72" cy="171" rx="14" ry="9" fill="#fffbeb" stroke="#eab308" stroke-width="3"/>
            <ellipse cx="128" cy="171" rx="14" ry="9" fill="#fffbeb" stroke="#eab308" stroke-width="3"/>
        </svg>`;
    }

    if (species === "pig") {
        return `
        <svg viewBox="0 0 200 200" class="${sizeClass} select-none overflow-visible">
            <ellipse cx="100" cy="176" rx="56" ry="12" fill="#0f172a" opacity="0.10"/>
            <!-- Cute curly piggy tail -->
            <path d="M156 144 Q176 142 174 128 Q172 118 164 124 Q158 130 172 132" fill="none" stroke="#f472b6" stroke-width="6.5" stroke-linecap="round"/>
            <!-- Cute floppy pink piggy ears -->
            <path d="M46 88 Q34 46 78 58 Q82 76 62 90 Z" fill="#f472b6"/>
            <path d="M51 82 Q44 58 72 64 Z" fill="#fbcfe8"/>
            <path d="M154 88 Q166 46 122 58 Q118 76 138 90 Z" fill="#f472b6"/>
            <path d="M149 82 Q156 58 128 64 Z" fill="#fbcfe8"/>
            <!-- Plump pastel pink body -->
            <ellipse cx="100" cy="118" rx="66" ry="59" fill="#fbcfe8" stroke="#f9a8d4" stroke-width="2.5"/>
            <!-- Soft light-pink belly -->
            <ellipse cx="100" cy="144" rx="40" ry="29" fill="#fdf2f8"/>
            <!-- Rosy cheeks -->
            <ellipse cx="56" cy="116" rx="12" ry="8" fill="#fb7185" opacity="0.55"/>
            <ellipse cx="144" cy="116" rx="12" ry="8" fill="#fb7185" opacity="0.55"/>
            <!-- Eyes positioned slightly higher above piggy snout -->
            <g transform="translate(0, -6)">
                ${eyesHtml}
            </g>
            <!-- Iconic cute oval piggy snout -->
            <ellipse cx="100" cy="117" rx="22" ry="14.5" fill="#f472b6"/>
            <ellipse cx="100" cy="114" rx="16" ry="8" fill="#f9a8d4" opacity="0.55"/>
            <ellipse cx="92" cy="117" rx="3.8" ry="5.5" fill="#be185d"/>
            <ellipse cx="108" cy="117" rx="3.8" ry="5.5" fill="#be185d"/>
            <!-- Mouth below snout -->
            <g transform="translate(0, 16)">
                ${mouthHtml}
            </g>
            <!-- Cute little piggy trotters -->
            <ellipse cx="72" cy="171" rx="14" ry="9" fill="#f472b6"/>
            <ellipse cx="128" cy="171" rx="14" ry="9" fill="#f472b6"/>
        </svg>`;
    }

    if (species === "panda") {
        // Panda needs bright eyes inside its dark eye patches so expressions pop clearly!
        const pandaEyesHtml = isHappy
            ? `
                <path d="M68 102 Q77 92 86 102" fill="none" stroke="#ffffff" stroke-width="4.5" stroke-linecap="round"/>
                <path d="M114 102 Q123 92 132 102" fill="none" stroke="#ffffff" stroke-width="4.5" stroke-linecap="round"/>
              `
            : `
                <g class="pet-eye-blink">
                    <circle cx="77" cy="100" r="7.5" fill="#ffffff"/>
                    <circle cx="78.5" cy="99.5" r="4.2" fill="#0f172a"/>
                    <circle cx="80.2" cy="97.5" r="2" fill="#ffffff"/>
                    <circle cx="123" cy="100" r="7.5" fill="#ffffff"/>
                    <circle cx="121.5" cy="99.5" r="4.2" fill="#0f172a"/>
                    <circle cx="123.2" cy="97.5" r="2" fill="#ffffff"/>
                </g>
              `;

        return `
        <svg viewBox="0 0 200 200" class="${sizeClass} select-none overflow-visible">
            <ellipse cx="100" cy="176" rx="56" ry="12" fill="#0f172a" opacity="0.10"/>
            <!-- Iconic round black panda ears -->
            <circle cx="52" cy="64" r="21" fill="#1e293b"/>
            <circle cx="148" cy="64" r="21" fill="#1e293b"/>
            <!-- Chubby white panda body -->
            <ellipse cx="100" cy="118" rx="65" ry="59" fill="#ffffff" stroke="#e2e8f0" stroke-width="3.5"/>
            <!-- Cute black panda arms hugging front -->
            <ellipse cx="52" cy="144" rx="18" ry="24" transform="rotate(-26 52 144)" fill="#1e293b"/>
            <ellipse cx="148" cy="144" rx="18" ry="24" transform="rotate(26 148 144)" fill="#1e293b"/>
            <!-- Signature tilted black eye patches -->
            <ellipse cx="75" cy="102" rx="19" ry="15" transform="rotate(-18 75 102)" fill="#1e293b"/>
            <ellipse cx="125" cy="102" rx="19" ry="15" transform="rotate(18 125 102)" fill="#1e293b"/>
            ${pandaEyesHtml}
            <!-- Rosy cheeks -->
            <ellipse cx="56" cy="118" rx="11" ry="7" fill="#fda4af" opacity="0.85"/>
            <ellipse cx="144" cy="118" rx="11" ry="7" fill="#fda4af" opacity="0.85"/>
            <!-- Cute black nose -->
            <ellipse cx="100" cy="112" rx="7" ry="4.8" fill="#1e293b"/>
            ${mouthHtml}
            <!-- Cute little green bamboo sprout held on tummy -->
            <g transform="translate(100, 152)">
                <line x1="-14" y1="8" x2="14" y2="-4" stroke="#16a34a" stroke-width="4.5" stroke-linecap="round"/>
                <ellipse cx="12" cy="-7" rx="9" ry="4.5" transform="rotate(-28 12 -7)" fill="#4ade80"/>
                <ellipse cx="-2" cy="-2" rx="7" ry="3.8" transform="rotate(-48 -2 -2)" fill="#22c55e"/>
            </g>
            <!-- Round black feet with soft pink pads -->
            <ellipse cx="72" cy="171" rx="16" ry="10" fill="#1e293b"/>
            <ellipse cx="72" cy="172" rx="7" ry="4.5" fill="#fbcfe8" opacity="0.7"/>
            <ellipse cx="128" cy="171" rx="16" ry="10" fill="#1e293b"/>
            <ellipse cx="128" cy="172" rx="7" ry="4.5" fill="#fbcfe8" opacity="0.7"/>
        </svg>`;
    }

    // Default: rabbit
    return `
    <svg viewBox="0 0 200 200" class="${sizeClass} select-none overflow-visible">
        <ellipse cx="100" cy="177" rx="52" ry="11" fill="#0f172a" opacity="0.10"/>
        <!-- Fluffy round tail -->
        <circle cx="152" cy="154" r="15" fill="#ffffff" stroke="#e2e8f0" stroke-width="3"/>
        <!-- Long adorable bunny ears -->
        <ellipse cx="74" cy="48" rx="17" ry="42" transform="rotate(-8 74 48)" fill="#ffffff" stroke="#e2e8f0" stroke-width="3.5"/>
        <ellipse cx="74" cy="50" rx="9" ry="29" transform="rotate(-8 74 50)" fill="#fbcfe8"/>
        <ellipse cx="126" cy="48" rx="17" ry="42" transform="rotate(8 126 48)" fill="#ffffff" stroke="#e2e8f0" stroke-width="3.5"/>
        <ellipse cx="126" cy="50" rx="9" ry="29" transform="rotate(8 126 50)" fill="#fbcfe8"/>
        <!-- Soft white round bunny body -->
        <ellipse cx="100" cy="124" rx="60" ry="54" fill="#ffffff" stroke="#e2e8f0" stroke-width="3.5"/>
        <!-- Soft pastel belly -->
        <ellipse cx="100" cy="144" rx="34" ry="26" fill="#fdf2f8"/>
        <!-- Rosy cheeks -->
        <ellipse cx="60" cy="116" rx="12" ry="7.5" fill="#fda4af" opacity="0.85"/>
        <ellipse cx="140" cy="116" rx="12" ry="7.5" fill="#fda4af" opacity="0.85"/>
        ${eyesHtml}
        <!-- Cute pink bunny nose -->
        <ellipse cx="100" cy="111" rx="5.5" ry="4" fill="#f472b6"/>
        ${mouthHtml}
        <!-- Paws -->
        <ellipse cx="74" cy="171" rx="15" ry="9.5" fill="#ffffff" stroke="#e2e8f0" stroke-width="3"/>
        <ellipse cx="126" cy="171" rx="15" ry="9.5" fill="#ffffff" stroke="#e2e8f0" stroke-width="3"/>
    </svg>`;
};

// ==================== ADOPTION MODAL ====================
window.openAdoptModal = function() {
    adoptSelectedSpecies = "hamster";
    renderAdoptOptions();
    const nameInput = document.getElementById("adopt-pet-name");
    if (nameInput) nameInput.value = window.PET_CATALOG.hamster.defaultName;
    const titleEl = document.getElementById("adopt-modal-kid-name");
    if (titleEl) titleEl.textContent = getActiveProfileMeta().name;
    document.getElementById("pet-adopt-modal").classList.remove("hidden");
};

window.closeAdoptModal = function() {
    document.getElementById("pet-adopt-modal").classList.add("hidden");
};

window.selectAdoptSpecies = function(species) {
    adoptSelectedSpecies = species;
    const nameInput = document.getElementById("adopt-pet-name");
    if (nameInput) {
        const currentVal = nameInput.value.trim();
        const isDefault = Object.values(window.PET_CATALOG).some(p => p.defaultName === currentVal) || !currentVal;
        if (isDefault) {
            nameInput.value = window.PET_CATALOG[species].defaultName;
        }
    }
    renderAdoptOptions();
};

window.renderAdoptOptions = function() {
    const grid = document.getElementById("adopt-species-grid");
    if (!grid) return;
    grid.innerHTML = Object.values(window.PET_CATALOG).map(pet => {
        const selected = pet.id === adoptSelectedSpecies;
        return `
            <button type="button" onclick="selectAdoptSpecies('${pet.id}')"
                class="p-3 rounded-2xl border-2 text-center transition flex flex-col items-center gap-1.5 ${
                    selected
                        ? "border-brand-500 bg-brand-50/80 shadow-sm scale-[1.02]"
                        : "border-slate-200 bg-white hover:border-brand-200 hover:bg-slate-50"
                }">
                <div class="w-20 h-20 flex items-center justify-center">
                    ${window.renderPetSvg(pet.id, selected ? "happy" : "idle", "w-20 h-20")}
                </div>
                <div class="font-black text-sm text-slate-800">${pet.emoji} ${pet.label}</div>
                <div class="text-[11px] text-slate-500 leading-tight">${pet.tagline}</div>
            </button>
        `;
    }).join("");
};

window.confirmAdoptPet = function() {
    const profile = getActiveProfileState();
    const nameInput = document.getElementById("adopt-pet-name");
    const customName = nameInput ? nameInput.value.trim() : "";
    profile.pet = window.createDefaultPet(adoptSelectedSpecies, customName);
    saveAppStorage();
    closeAdoptModal();
    renderProfileHeaderUI();
    playChime("perfect");
    launchConfetti(85);
    showToast(`🎉 領養成功！「${profile.pet.name}」成為你的專屬學習夥伴囉！`);
    openPetRoom();
};

// ==================== PET ROOM MODAL ====================
window.openPetRoom = function() {
    const profile = getActiveProfileState();
    if (!profile.pet) {
        openAdoptModal();
        return;
    }
    window.refreshPetStatus(profile.pet);
    saveAppStorage();
    petMoodOverride = null;
    petSpeechOverride = null;
    renderPetRoom();
    document.getElementById("pet-room-modal").classList.remove("hidden");
};

window.closePetRoom = function() {
    document.getElementById("pet-room-modal").classList.add("hidden");
    renderProfileHeaderUI();
};

function getPetAutoSpeech(pet) {
    if (petSpeechOverride) return petSpeechOverride;
    if ((pet.dirtSpots || 0) > 0) return "地板有點餅乾屑，幫我掃一掃好嗎？🧹";
    if (pet.hunger < 45) return "肚子有點咕嚕叫了～想吃小零食 🍪";
    if (pet.happiness < 50) return "摸摸我的頭、幫我抓抓下巴吧 💕";
    if (pet.cleanliness < 55) return "洗個香香泡泡澡一定很舒服 🫧";
    return "今天一起努力背單字，賺更多金幣吧！🌟";
}

window.renderPetRoom = function() {
    const profile = getActiveProfileState();
    const pet = profile.pet;
    if (!pet) return;

    const info = window.PET_CATALOG[pet.species] || window.PET_CATALOG.hamster;
    const xpNeeded = window.getPetXpNeeded(pet.level || 1);
    const xpPct = Math.min(100, Math.round(((pet.xp || 0) / xpNeeded) * 100));

    document.getElementById("pet-room-owner").textContent = `${getActiveProfileMeta().name} 的寵物小屋`;
    document.getElementById("pet-room-name").textContent = pet.name;
    document.getElementById("pet-room-level").textContent = `Lv.${pet.level || 1}`;
    document.getElementById("pet-room-xp-text").textContent = `親密度 ${pet.xp || 0}/${xpNeeded}`;
    document.getElementById("pet-room-xp-bar").style.width = `${xpPct}%`;
    document.getElementById("pet-room-coins").textContent = profile.coins || 0;
    document.getElementById("pet-speech-bubble").textContent = getPetAutoSpeech(pet);

    const activeMood = petMoodOverride || (pet.hunger < 45 ? "hungry" : "idle");
    const stagePetEl = document.getElementById("pet-stage-character");
    stagePetEl.innerHTML = window.renderPetSvg(pet.species, activeMood, "w-44 h-44 sm:w-48 sm:h-48");
    stagePetEl.classList.toggle("pet-wiggle", activeMood === "happy" || activeMood === "eat" || activeMood === "bath");

    // Render floor crumbs / dirt spots
    const dirtContainer = document.getElementById("pet-dirt-layer");
    const spots = pet.dirtSpots || 0;
    const spotPositions = [
        "left-6 bottom-4",
        "right-8 bottom-6",
        "left-16 bottom-10"
    ];
    const spotIcons = ["🍪", "💨", "✨"];
    dirtContainer.innerHTML = Array.from({ length: spots }, (_, i) => `
        <button type="button" onclick="sweepSingleDirt(${i})" title="點一下掃乾淨！"
            class="absolute ${spotPositions[i % spotPositions.length]} w-11 h-11 rounded-full bg-amber-100/90 hover:bg-amber-200 border-2 border-amber-300 shadow-sm flex items-center justify-center text-lg active:scale-90 transition animate-bounce"
            style="animation-duration: ${2 + i * 0.4}s;">
            ${i === 1 ? "💨" : "🍪"}
        </button>
    `).join("");

    // Render 3 gentle status meters
    const setBar = (idPrefix, val) => {
        const clamped = Math.max(0, Math.min(100, Math.round(val)));
        document.getElementById(`pet-bar-${idPrefix}`).style.width = `${clamped}%`;
        document.getElementById(`pet-val-${idPrefix}`).textContent = `${clamped}%`;
    };
    setBar("hunger", pet.hunger);
    setBar("happy", pet.happiness);
    setBar("clean", pet.cleanliness);

    // Render snack buttons
    const snacksEl = document.getElementById("pet-snacks-grid");
    snacksEl.innerHTML = window.PET_SNACKS.map(s => {
        const canAfford = (profile.coins || 0) >= s.cost;
        return `
            <button type="button" onclick="feedPetSnack('${s.id}')"
                class="p-3 rounded-2xl border-2 text-left transition flex flex-col justify-between gap-1.5 ${
                    canAfford
                        ? "border-amber-200 bg-amber-50/70 hover:bg-amber-100/80 active:scale-95"
                        : "border-slate-200 bg-slate-50 opacity-60"
                }">
                <div class="flex items-center justify-between w-full">
                    <span class="text-2xl">${s.emoji}</span>
                    <span class="px-2 py-0.5 rounded-full text-xs font-black ${canAfford ? "bg-amber-400 text-slate-900" : "bg-slate-200 text-slate-500"}">
                        🪙 ${s.cost}
                    </span>
                </div>
                <div class="font-black text-xs sm:text-sm text-slate-800">${s.name}</div>
                <div class="text-[11px] font-bold text-slate-500">飽足 +${s.hunger} · 經驗 +${s.xp}</div>
            </button>
        `;
    }).join("");

    // Update clean & bath buttons
    const sweepBtn = document.getElementById("btn-pet-sweep");
    sweepBtn.textContent = spots > 0 ? `🧹 拿掃把打掃（${spots} 處餅乾屑 · 免費）` : "🧹 拿掃把打掃（目前很乾淨 ✨）";

    const bathBtn = document.getElementById("btn-pet-bath");
    const canBath = (profile.coins || 0) >= window.BUBBLE_BATH_COST;
    bathBtn.className = canBath
        ? "flex-1 px-4 py-3 rounded-2xl bg-sky-500 hover:bg-sky-600 active:scale-95 text-white font-extrabold text-xs sm:text-sm shadow-sm transition flex items-center justify-center gap-1.5"
        : "flex-1 px-4 py-3 rounded-2xl bg-slate-200 text-slate-500 font-extrabold text-xs sm:text-sm transition flex items-center justify-center gap-1.5";
};

function setTempPetMood(mood, speech, durationMs = 1500) {
    petMoodOverride = mood;
    petSpeechOverride = speech;
    if (petMoodTimer) clearTimeout(petMoodTimer);
    renderPetRoom();
    petMoodTimer = setTimeout(() => {
        petMoodOverride = null;
        petSpeechOverride = null;
        if (!document.getElementById("pet-room-modal").classList.contains("hidden")) {
            renderPetRoom();
        }
    }, durationMs);
}

function spawnPetEffect(emoji, count = 4) {
    const layer = document.getElementById("pet-fx-layer");
    if (!layer) return;
    for (let i = 0; i < count; i++) {
        const span = document.createElement("span");
        span.textContent = emoji;
        span.className = "pet-float-fx text-2xl sm:text-3xl select-none pointer-events-none";
        span.style.left = `${22 + Math.random() * 56}%`;
        span.style.top = `${28 + Math.random() * 34}%`;
        span.style.animationDelay = `${i * 0.08}s`;
        layer.appendChild(span);
        setTimeout(() => span.remove(), 1100);
    }
}

window.petScratchAction = function(fromPointerMove = false) {
    if (fromPointerMove) {
        const now = Date.now();
        if (now - petRubLastTs < 420) return;
        petRubLastTs = now;
    }
    const profile = getActiveProfileState();
    const pet = profile.pet;
    if (!pet) return;
    window.refreshPetStatus(pet);

    pet.happiness = Math.min(100, (pet.happiness || 70) + 8);
    let leveledUp = false;
    let speech = "呼嚕呼嚕～抓抓下巴好舒服 💕";
    if ((pet.dailyPetXpCount || 0) < 5) {
        pet.dailyPetXpCount = (pet.dailyPetXpCount || 0) + 1;
        leveledUp = window.addPetXp(pet, 5);
        speech = `好舒服喔！親密度 +5 💕（今日互動 ${pet.dailyPetXpCount}/5）`;
    }
    pet.lastUpdateTs = Date.now();
    saveAppStorage();

    playChime("pop");
    spawnPetEffect("💕", 4);
    if (leveledUp) {
        playChime("perfect");
        launchConfetti(80);
        setTempPetMood("happy", `🎉 耶！${pet.name} 升到 Lv.${pet.level} 囉！`, 2400);
    } else {
        setTempPetMood("happy", speech, 1400);
    }
    renderProfileHeaderUI();
};

window.feedPetSnack = function(snackId) {
    const profile = getActiveProfileState();
    const pet = profile.pet;
    const snack = window.PET_SNACKS.find(s => s.id === snackId);
    if (!pet || !snack) return;

    if ((profile.coins || 0) < snack.cost) {
        setTempPetMood("idle", `金幣還差 ${snack.cost - (profile.coins || 0)} 🪙，再去練幾題單字吧！`, 1800);
        return;
    }

    window.refreshPetStatus(pet);
    profile.coins -= snack.cost;
    pet.hunger = Math.min(100, (pet.hunger || 50) + snack.hunger);
    pet.happiness = Math.min(100, (pet.happiness || 50) + snack.happiness);
    // Eating snacks occasionally drops a cute cookie crumb to sweep!
    if ((pet.dirtSpots || 0) < 3 && Math.random() < 0.55) {
        pet.dirtSpots = (pet.dirtSpots || 0) + 1;
        pet.cleanliness = Math.max(30, (pet.cleanliness || 80) - 6);
    }
    const leveledUp = window.addPetXp(pet, snack.xp);
    pet.lastUpdateTs = Date.now();
    saveAppStorage();

    spawnPetEffect(snack.emoji, 4);
    spawnPetEffect("💕", 2);
    if (leveledUp) {
        playChime("perfect");
        launchConfetti(90);
        setTempPetMood("eat", `🎉 吃飽飽升級啦！${pet.name} 升到 Lv.${pet.level}！`, 2400);
    } else {
        playChime("pass");
        setTempPetMood("eat", snack.msg, 1600);
    }
    renderProfileHeaderUI();
};

window.sweepSingleDirt = function() {
    window.cleanPetFloor(1);
};

window.cleanPetFloor = function(maxCount = 3) {
    const profile = getActiveProfileState();
    const pet = profile.pet;
    if (!pet) return;
    window.refreshPetStatus(pet);

    const spots = pet.dirtSpots || 0;
    if (spots === 0 && (pet.cleanliness || 100) >= 95) {
        setTempPetMood("happy", "房間已經一塵不染、亮晶晶囉！✨", 1400);
        spawnPetEffect("✨", 3);
        return;
    }

    const swept = Math.min(spots, maxCount);
    pet.dirtSpots = Math.max(0, spots - swept);
    pet.cleanliness = Math.min(100, (pet.cleanliness || 60) + Math.max(12, swept * 16));
    let leveledUp = false;
    if ((pet.dailyCleanXpCount || 0) < 5) {
        pet.dailyCleanXpCount = (pet.dailyCleanXpCount || 0) + 1;
        leveledUp = window.addPetXp(pet, 5);
    }
    pet.lastUpdateTs = Date.now();
    saveAppStorage();

    playChime("pop");
    spawnPetEffect("✨", 5);
    if (leveledUp) {
        playChime("perfect");
        launchConfetti(80);
        setTempPetMood("happy", `🎉 打掃好乾淨！${pet.name} 升到 Lv.${pet.level}！`, 2400);
    } else {
        setTempPetMood("happy", "刷刷刷～謝謝你幫我把房間掃乾淨！✨", 1500);
    }
    renderProfileHeaderUI();
};

window.givePetBubbleBath = function() {
    const profile = getActiveProfileState();
    const pet = profile.pet;
    if (!pet) return;

    if ((profile.coins || 0) < window.BUBBLE_BATH_COST) {
        setTempPetMood("idle", `泡泡澡需要 ${window.BUBBLE_BATH_COST} 🪙，再去複習單字賺金幣喔！`, 1800);
        return;
    }

    window.refreshPetStatus(pet);
    profile.coins -= window.BUBBLE_BATH_COST;
    pet.dirtSpots = 0;
    pet.cleanliness = 100;
    pet.happiness = Math.min(100, (pet.happiness || 60) + 14);
    const leveledUp = window.addPetXp(pet, 20);
    pet.lastUpdateTs = Date.now();
    saveAppStorage();

    spawnPetEffect("🫧", 7);
    spawnPetEffect("✨", 3);
    if (leveledUp) {
        playChime("perfect");
        launchConfetti(90);
        setTempPetMood("bath", `🎉 洗香香升級囉！${pet.name} 升到 Lv.${pet.level}！`, 2400);
    } else {
        playChime("pass");
        setTempPetMood("bath", "泡泡澡好香好舒服～全身亮晶晶！🫧", 1800);
    }
    renderProfileHeaderUI();
};

window.promptRenamePet = function() {
    const profile = getActiveProfileState();
    if (!profile.pet) return;
    const area = document.getElementById("pet-rename-box");
    const input = document.getElementById("pet-rename-input");
    if (!area || !input) return;
    input.value = profile.pet.name;
    area.classList.remove("hidden");
    input.focus();
};

window.savePetRename = function() {
    const profile = getActiveProfileState();
    const area = document.getElementById("pet-rename-box");
    const input = document.getElementById("pet-rename-input");
    if (!profile.pet || !input) return;
    const nextName = input.value.trim().slice(0, 12);
    if (nextName) {
        profile.pet.name = nextName;
        saveAppStorage();
    }
    area.classList.add("hidden");
    renderPetRoom();
    renderProfileHeaderUI();
};
