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
        id: "gingerbread",
        emoji: "🎄",
        name: "聖誕薑餅人",
        cost: 15,
        hunger: 25,
        happiness: 15,
        xp: 15,
        msg: "聖誕薑餅人香香甜甜的～聖誕節快樂！🎄"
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
window.NEW_YEAR_GIFT_COINS = 200;

window.PET_OUTFITS = [
    {
        id: "santa-hat",
        slot: "hat",
        emoji: "🎅",
        name: "聖誕老公公帽",
        cost: 30,
        desc: "經典紅白絨毛聖誕帽"
    },
    {
        id: "reindeer",
        slot: "hat",
        emoji: "🦌",
        name: "麋鹿鹿角髮箍",
        cost: 35,
        desc: "可愛小鹿角＋紅果果"
    },
    {
        id: "gift-bow",
        slot: "hat",
        emoji: "🎀",
        name: "聖誕金鈴蝴蝶結",
        cost: 20,
        desc: "大紅蝴蝶結＋小金鈴"
    },
    {
        id: "scarf",
        slot: "neck",
        emoji: "🧣",
        name: "紅綠聖誕圍巾",
        cost: 25,
        desc: "可與帽子同時穿戴！"
    }
];

window.PET_ROOMS = [
    {
        id: "taipei-101",
        emoji: "🎆",
        name: "台北 101 煙火",
        cost: 50,
        desc: "跨年夜空＋台北 101 動態煙火"
    },
    {
        id: "cozy",
        emoji: "🏠",
        name: "溫馨小房間",
        cost: 0,
        desc: "原本的陽光小屋"
    },
    {
        id: "xmas-cabin",
        emoji: "🎄",
        name: "聖誕小木屋",
        cost: 50,
        desc: "暖木牆＋發光聖誕樹＋花圈"
    },
    {
        id: "snow-night",
        emoji: "❄️",
        name: "夢幻雪夜星空",
        cost: 50,
        desc: "星空飄雪＋可愛小雪人"
    }
];

let petMoodOverride = null; // null | 'happy' | 'eat' | 'bath'
let petMoodTimer = null;
let petSpeechOverride = null;
let petRubLastTs = 0;
let adoptSelectedSpecies = "hamster";
let petRoomActiveTab = "care"; // 'care' | 'xmas'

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
        ownedItems: ["cozy"],
        equippedHat: null,
        equippedNeck: null,
        equippedRoom: "cozy",
        lastUpdateTs: Date.now(),
        dailyPetXpCount: 0,
        dailyPetXpDate: getTodayStr(),
        dailyCleanXpCount: 0,
        dailyCleanXpDate: getTodayStr()
    };
};

window.ensurePetChristmasFields = function(pet) {
    if (!pet) return;
    if (!Array.isArray(pet.ownedItems)) pet.ownedItems = ["cozy"];
    if (!pet.ownedItems.includes("cozy")) pet.ownedItems.push("cozy");
    if (pet.equippedHat === undefined) pet.equippedHat = null;
    if (pet.equippedNeck === undefined) pet.equippedNeck = null;
    if (!pet.equippedRoom) pet.equippedRoom = "cozy";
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

window.petNeedsAttention = function(pet, profile) {
    if (profile && !profile.claimedNewYearWish2026) return true;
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

// ==================== CHRISTMAS OUTFIT SVG OVERLAYS ====================
function renderPetOutfitOverlay(species, equip) {
    if (!equip) return "";
    const hat = equip.equippedHat || null;
    const neck = equip.equippedNeck || null;
    if (!hat && !neck) return "";

    const hatOffsetY = {
        hamster: -4,
        cat: 5,
        dog: 2,
        pig: 0,
        panda: 0,
        rabbit: 9
    }[species] ?? 0;

    let overlay = "";

    // Cozy red-and-green knit Christmas scarf
    if (neck === "scarf") {
        overlay += `
        <g>
            <!-- Hanging scarf tail on right -->
            <path d="M122 142 L138 142 L144 171 L126 171 Z" fill="#dc2626" stroke="#991b1b" stroke-width="2" stroke-linejoin="round"/>
            <line x1="125" y1="152" x2="140" y2="152" stroke="#16a34a" stroke-width="4.5"/>
            <line x1="126" y1="162" x2="142" y2="162" stroke="#fef08a" stroke-width="3"/>
            <!-- Fringe -->
            <g stroke="#fef08a" stroke-width="2.2" stroke-linecap="round">
                <line x1="128" y1="171" x2="128" y2="177"/>
                <line x1="135" y1="171" x2="135" y2="177"/>
                <line x1="142" y1="171" x2="142" y2="177"/>
            </g>
            <!-- Main scarf wrap around neck -->
            <path d="M54 134 Q100 154 146 134 Q148 148 140 151 Q100 168 60 151 Q52 148 54 134 Z" fill="#dc2626" stroke="#991b1b" stroke-width="2.2" stroke-linejoin="round"/>
            <!-- Green stripes on scarf -->
            <path d="M72 142 Q76 148 74 155" stroke="#16a34a" stroke-width="5.5" stroke-linecap="round" fill="none"/>
            <path d="M100 146 Q100 153 100 160" stroke="#16a34a" stroke-width="5.5" stroke-linecap="round" fill="none"/>
            <path d="M126 142 Q124 148 126 155" stroke="#16a34a" stroke-width="5.5" stroke-linecap="round" fill="none"/>
            <!-- Little gold knot -->
            <ellipse cx="128" cy="144" rx="9" ry="7" fill="#ef4444" stroke="#991b1b" stroke-width="2"/>
        </g>`;
    }

    // Christmas Headgear
    if (hat === "santa-hat") {
        overlay += `
        <g transform="translate(0, ${hatOffsetY})">
            <!-- Red velvet hat body tilted playfully to the right -->
            <path d="M62 64 Q82 14 138 26 Q152 32 152 48 Q138 42 126 45 Q134 54 138 64 Z" fill="#dc2626" stroke="#991b1b" stroke-width="2.5" stroke-linejoin="round"/>
            <!-- Subtle bright red highlight -->
            <path d="M76 54 Q92 26 124 31" fill="none" stroke="#f87171" stroke-width="4" stroke-linecap="round" opacity="0.65"/>
            <!-- Fluffy white trim band -->
            <rect x="56" y="55" width="88" height="17" rx="8.5" fill="#ffffff" stroke="#e2e8f0" stroke-width="2.5"/>
            <!-- Fluffy white pom-pom -->
            <circle cx="152" cy="48" r="11" fill="#ffffff" stroke="#e2e8f0" stroke-width="2.5"/>
        </g>`;
    } else if (hat === "reindeer") {
        overlay += `
        <g transform="translate(0, ${hatOffsetY})">
            <!-- Red headband arc -->
            <path d="M64 68 Q100 48 136 68" fill="none" stroke="#dc2626" stroke-width="6.5" stroke-linecap="round"/>
            <!-- Left Antler -->
            <path d="M76 58 L64 26 M69 40 L52 34 M72 34 L80 22" fill="none" stroke="#92400e" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/>
            <!-- Right Antler -->
            <path d="M124 58 L136 26 M131 40 L148 34 M128 34 L120 22" fill="none" stroke="#92400e" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/>
            <!-- Holly leaves & red berries at center -->
            <ellipse cx="92" cy="57" rx="9" ry="4.5" transform="rotate(-22 92 57)" fill="#16a34a"/>
            <ellipse cx="108" cy="57" rx="9" ry="4.5" transform="rotate(22 108 57)" fill="#16a34a"/>
            <circle cx="97" cy="58" r="4" fill="#ef4444"/>
            <circle cx="103" cy="58" r="4" fill="#ef4444"/>
            <circle cx="100" cy="53" r="4" fill="#dc2626"/>
        </g>`;
    } else if (hat === "gift-bow") {
        overlay += `
        <g transform="translate(0, ${hatOffsetY})">
            <!-- Festive big red bow + golden jingle bell -->
            <path d="M100 58 C78 38 62 48 66 64 C70 76 86 72 100 62 Z" fill="#ef4444" stroke="#b91c1c" stroke-width="2.2"/>
            <path d="M100 58 C122 38 138 48 134 64 C130 76 114 72 100 62 Z" fill="#ef4444" stroke="#b91c1c" stroke-width="2.2"/>
            <path d="M95 62 L84 78 L94 74 Z" fill="#dc2626"/>
            <path d="M105 62 L116 78 L106 74 Z" fill="#dc2626"/>
            <circle cx="100" cy="61" r="8" fill="#facc15" stroke="#d97706" stroke-width="2.2"/>
            <circle cx="97.5" cy="58.5" r="2.2" fill="#fef9c3"/>
        </g>`;
    }

    return overlay;
}

// ==================== ADORABLE INTERACTIVE SVG PETS ====================
window.renderPetSvg = function(species, mood = "idle", sizeClass = "w-44 h-44", equip = null) {
    const isHappy = mood === "happy" || mood === "eat" || mood === "bath";
    const isHungry = mood === "hungry";
    const outfitSvg = renderPetOutfitOverlay(species, equip);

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
            ${outfitSvg}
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
            ${outfitSvg}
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
            ${outfitSvg}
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
            ${outfitSvg}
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
            ${outfitSvg}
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
        ${outfitSvg}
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
    if (pet.equippedRoom === "taipei-101") {
        return "新年新希望！台北 101 的跨年煙火好漂亮喔！🎆✨";
    }
    if (pet.equippedRoom === "xmas-cabin" || pet.equippedRoom === "snow-night" || pet.equippedHat || pet.equippedNeck) {
        return "好喜歡我的節慶小屋與打扮喔！✨";
    }
    return "今天一起努力背單字，賺更多金幣吧！🌟";
}

function renderFireworkBurstSvg(colorMain, colorAccent) {
    return `
        <svg viewBox="0 0 80 80" class="w-full h-full">
            <g stroke="${colorMain}" stroke-width="2.6" stroke-linecap="round">
                <line x1="40" y1="40" x2="40" y2="8"/>
                <line x1="40" y1="40" x2="40" y2="72"/>
                <line x1="40" y1="40" x2="8" y2="40"/>
                <line x1="40" y1="40" x2="72" y2="40"/>
                <line x1="40" y1="40" x2="17" y2="17"/>
                <line x1="40" y1="40" x2="63" y2="63"/>
                <line x1="40" y1="40" x2="63" y2="17"/>
                <line x1="40" y1="40" x2="17" y2="63"/>
            </g>
            <g stroke="${colorAccent}" stroke-width="2" stroke-linecap="round" opacity="0.9">
                <line x1="40" y1="40" x2="28" y2="12"/>
                <line x1="40" y1="40" x2="52" y2="12"/>
                <line x1="40" y1="40" x2="68" y2="28"/>
                <line x1="40" y1="40" x2="68" y2="52"/>
                <line x1="40" y1="40" x2="52" y2="68"/>
                <line x1="40" y1="40" x2="28" y2="68"/>
                <line x1="40" y1="40" x2="12" y2="52"/>
                <line x1="40" y1="40" x2="12" y2="28"/>
            </g>
            <g fill="${colorAccent}">
                <circle cx="40" cy="6" r="2.8"/><circle cx="40" cy="74" r="2.8"/>
                <circle cx="6" cy="40" r="2.8"/><circle cx="74" cy="40" r="2.8"/>
                <circle cx="15" cy="15" r="2.6"/><circle cx="65" cy="65" r="2.6"/>
                <circle cx="65" cy="15" r="2.6"/><circle cx="15" cy="65" r="2.6"/>
            </g>
            <circle cx="40" cy="40" r="5" fill="#ffffff" opacity="0.95"/>
        </svg>
    `;
}

function renderRoomBackdrop(roomId) {
    if (roomId === "taipei-101") {
        // Taipei 101 New Year's Eve Night Skyline + Animated Fireworks
        return {
            stageClass: "relative rounded-3xl bg-gradient-to-b from-slate-950 via-indigo-950 to-violet-950 border-2 border-amber-400/50 pt-3 pb-3.5 px-4 flex flex-col items-center overflow-hidden select-none",
            tipClass: "text-amber-200/90",
            rugHtml: `<div class="absolute bottom-2.5 w-64 h-12 rounded-full bg-indigo-900/80 border-2 border-amber-300/65 shadow-inner pointer-events-none"></div>`,
            decorHtml: `
                <!-- Twinkling Night Stars -->
                <div class="absolute top-3 left-6 text-amber-200 text-xs pointer-events-none animate-pulse">✦</div>
                <div class="absolute top-5 left-28 text-sky-200 text-[10px] pointer-events-none animate-pulse">✦</div>
                <div class="absolute top-3 right-28 text-amber-100 text-xs pointer-events-none animate-pulse">✦</div>
                <div class="absolute top-7 right-6 text-pink-200 text-xs pointer-events-none animate-pulse">✦</div>

                <!-- Animated Fireworks Bursts in Night Sky & Around Taipei 101 -->
                <div class="pet-firework w-20 h-20 top-2 left-3 pointer-events-none" style="animation-delay: 0s;">
                    ${renderFireworkBurstSvg("#facc15", "#fef08a")}
                </div>
                <div class="pet-firework w-16 h-16 top-12 left-14 pointer-events-none" style="animation-delay: -1.1s; animation-duration: 3.1s;">
                    ${renderFireworkBurstSvg("#f472b6", "#fbcfe8")}
                </div>
                <div class="pet-firework w-20 h-20 top-1 right-16 pointer-events-none" style="animation-delay: -0.6s; animation-duration: 2.6s;">
                    ${renderFireworkBurstSvg("#38bdf8", "#bae6fd")}
                </div>
                <div class="pet-firework w-14 h-14 top-14 right-3 pointer-events-none" style="animation-delay: -1.8s; animation-duration: 2.9s;">
                    ${renderFireworkBurstSvg("#34d399", "#fde047")}
                </div>
                <div class="pet-firework w-14 h-14 top-20 right-24 pointer-events-none" style="animation-delay: -2.2s; animation-duration: 3.3s;">
                    ${renderFireworkBurstSvg("#fb7185", "#fef08a")}
                </div>

                <!-- Left City Skyline Silhouette with Warm Lit Windows -->
                <svg viewBox="0 0 150 90" class="absolute left-0 bottom-0 w-36 sm:w-44 h-24 pointer-events-none opacity-90">
                    <rect x="6" y="34" width="24" height="56" rx="2" fill="#1e1b4b"/>
                    <rect x="34" y="48" width="22" height="42" rx="2" fill="#312e81"/>
                    <rect x="60" y="26" width="26" height="64" rx="2" fill="#1e1b4b"/>
                    <rect x="90" y="54" width="24" height="36" rx="2" fill="#312e81"/>
                    <g fill="#fde047" opacity="0.85">
                        <rect x="11" y="42" width="4" height="4"/><rect x="20" y="42" width="4" height="4"/>
                        <rect x="11" y="52" width="4" height="4"/><rect x="20" y="60" width="4" height="4"/>
                        <rect x="39" y="56" width="4" height="4"/><rect x="47" y="64" width="4" height="4"/>
                        <rect x="65" y="34" width="5" height="4"/><rect x="75" y="34" width="5" height="4"/>
                        <rect x="65" y="44" width="5" height="4"/><rect x="75" y="52" width="5" height="4"/>
                        <rect x="65" y="62" width="5" height="4"/><rect x="95" y="62" width="4" height="4"/>
                        <rect x="104" y="62" width="4" height="4"/>
                    </g>
                </svg>

                <!-- Iconic Taipei 101 Tower on Right -->
                <svg viewBox="0 0 120 220" class="absolute right-2 sm:right-5 bottom-0 w-24 sm:w-28 h-52 pointer-events-none drop-shadow-[0_0_12px_rgba(250,204,21,0.35)]">
                    <!-- Spire & Blinking Beacon -->
                    <line x1="60" y1="8" x2="60" y2="34" stroke="#cbd5e1" stroke-width="2.6" stroke-linecap="round"/>
                    <circle cx="60" cy="8" r="3.5" fill="#facc15" class="pet-tower-beacon"/>
                    <rect x="52" y="30" width="16" height="10" rx="1.5" fill="#475569" stroke="#38bdf8" stroke-width="1"/>
                    <rect x="46" y="40" width="28" height="9" rx="1.5" fill="#334155" stroke="#38bdf8" stroke-width="1"/>

                    <!-- 8 Iconic Pagoda / Bamboo Tiers -->
                    <polygon points="40,49 80,49 75,65 45,65" fill="#0f766e" stroke="#5eead4" stroke-width="1.2"/>
                    <polygon points="39,65 81,65 76,81 44,81" fill="#115e59" stroke="#5eead4" stroke-width="1.2"/>
                    <polygon points="38,81 82,81 77,97 43,97" fill="#0f766e" stroke="#5eead4" stroke-width="1.2"/>
                    <polygon points="37,97 83,97 78,113 42,113" fill="#115e59" stroke="#5eead4" stroke-width="1.2"/>
                    <polygon points="36,113 84,113 79,129 41,129" fill="#0f766e" stroke="#5eead4" stroke-width="1.2"/>
                    <polygon points="35,129 85,129 80,145 40,145" fill="#115e59" stroke="#5eead4" stroke-width="1.2"/>
                    <polygon points="34,145 86,145 81,161 39,161" fill="#0f766e" stroke="#5eead4" stroke-width="1.2"/>
                    <polygon points="33,161 87,161 82,177 38,177" fill="#115e59" stroke="#5eead4" stroke-width="1.2"/>

                    <!-- Decorative Golden Medallions & Glowing Floor Lights -->
                    <g fill="#facc15" opacity="0.92">
                        <rect x="48" y="55" width="24" height="2.2" rx="1"/>
                        <rect x="47" y="71" width="26" height="2.2" rx="1"/>
                        <rect x="46" y="87" width="28" height="2.2" rx="1"/>
                        <rect x="45" y="103" width="30" height="2.2" rx="1"/>
                        <rect x="44" y="119" width="32" height="2.2" rx="1"/>
                        <rect x="43" y="135" width="34" height="2.2" rx="1"/>
                        <rect x="42" y="151" width="36" height="2.2" rx="1"/>
                        <rect x="41" y="167" width="38" height="2.2" rx="1"/>
                    </g>

                    <!-- Ruyi / Coin Ornament on Lower Tower -->
                    <circle cx="60" cy="177" r="6" fill="#f59e0b" stroke="#fef08a" stroke-width="1.4"/>
                    <rect x="57.5" y="174.5" width="5" height="5" fill="#115e59"/>

                    <!-- Wide Tapered Base -->
                    <polygon points="34,177 86,177 95,220 25,220" fill="#134e4a" stroke="#5eead4" stroke-width="1.2"/>
                    <g fill="#fde047" opacity="0.75">
                        <rect x="42" y="188" width="6" height="5" rx="1"/><rect x="57" y="188" width="6" height="5" rx="1"/><rect x="72" y="188" width="6" height="5" rx="1"/>
                        <rect x="38" y="199" width="6" height="5" rx="1"/><rect x="57" y="199" width="6" height="5" rx="1"/><rect x="76" y="199" width="6" height="5" rx="1"/>
                    </g>

                    <!-- Side Fireworks Sparks Shooting Out of Taipei 101 -->
                    <g stroke="#facc15" stroke-width="2" stroke-linecap="round" opacity="0.85">
                        <line x1="36" y1="88" x2="18" y2="78"/>
                        <line x1="84" y1="88" x2="102" y2="78"/>
                        <line x1="34" y1="120" x2="14" y2="112"/>
                        <line x1="86" y1="120" x2="106" y2="112"/>
                        <line x1="32" y1="152" x2="15" y2="146"/>
                        <line x1="88" y1="152" x2="105" y2="146"/>
                    </g>
                    <g fill="#f472b6">
                        <circle cx="16" cy="77" r="2.2"/><circle cx="104" cy="77" r="2.2"/>
                        <circle cx="12" cy="111" r="2.4"/><circle cx="108" cy="111" r="2.4"/>
                        <circle cx="13" cy="145" r="2.2"/><circle cx="107" cy="145" r="2.2"/>
                    </g>
                </svg>
            `
        };
    }

    if (roomId === "xmas-cabin") {
        // Warm wooden cabin with string lights, glowing Christmas tree, snow window + wreath
        return {
            stageClass: "relative rounded-3xl border-2 border-amber-700/40 pt-3 pb-3.5 px-4 flex flex-col items-center overflow-hidden select-none xmas-cabin-bg",
            tipClass: "text-amber-100/90",
            rugHtml: `<div class="absolute bottom-3 w-64 h-12 rounded-full bg-red-600/80 border-2 border-amber-300/80 shadow-inner pointer-events-none"></div>`,
            decorHtml: `
                <!-- Festive String Lights along cabin roof -->
                <svg viewBox="0 0 400 42" class="absolute top-0 inset-x-0 w-full h-10 pointer-events-none">
                    <path d="M0 10 Q100 32 200 12 Q300 32 400 10" fill="none" stroke="#451a03" stroke-width="2.5"/>
                    <circle cx="42" cy="18" r="5" fill="#ef4444"/><circle cx="88" cy="23" r="5" fill="#facc15"/>
                    <circle cx="138" cy="20" r="5" fill="#22c55e"/><circle cx="186" cy="14" r="5" fill="#38bdf8"/>
                    <circle cx="236" cy="18" r="5" fill="#ef4444"/><circle cx="286" cy="23" r="5" fill="#facc15"/>
                    <circle cx="336" cy="20" r="5" fill="#22c55e"/><circle cx="378" cy="14" r="5" fill="#f472b6"/>
                </svg>
                <!-- Glowing Christmas Tree on Left -->
                <svg viewBox="0 0 110 155" class="absolute left-2 sm:left-4 bottom-4 w-24 sm:w-28 h-36 pointer-events-none drop-shadow">
                    <rect x="46" y="126" width="18" height="22" rx="3" fill="#78350f"/>
                    <polygon points="55,20 20,70 90,70" fill="#15803d"/>
                    <polygon points="55,46 14,100 96,100" fill="#166534"/>
                    <polygon points="55,74 8,130 102,130" fill="#14532d"/>
                    <!-- Gold Star Topper -->
                    <polygon points="55,5 59,15 70,15 61,21 64,31 55,25 46,31 49,21 40,15 51,15" fill="#facc15"/>
                    <!-- Ornaments -->
                    <circle cx="44" cy="56" r="4.5" fill="#ef4444"/><circle cx="67" cy="62" r="4.5" fill="#facc15"/>
                    <circle cx="36" cy="86" r="5" fill="#38bdf8"/><circle cx="58" cy="84" r="4.5" fill="#f472b6"/>
                    <circle cx="74" cy="92" r="4.5" fill="#ef4444"/><circle cx="30" cy="116" r="5" fill="#facc15"/>
                    <circle cx="54" cy="114" r="5" fill="#ef4444"/><circle cx="78" cy="118" r="4.5" fill="#38bdf8"/>
                    <!-- Tiny Gift Boxes under tree -->
                    <rect x="16" y="130" width="20" height="18" rx="3" fill="#ef4444"/><rect x="24" y="130" width="4" height="18" fill="#facc15"/>
                    <rect x="74" y="133" width="18" height="15" rx="3" fill="#38bdf8"/><rect x="81" y="133" width="4" height="15" fill="#ffffff"/>
                </svg>
                <!-- Snowy Cabin Window + Christmas Wreath on Right -->
                <div class="absolute top-8 right-4 sm:right-5 w-16 h-16 rounded-2xl bg-sky-900/90 border-4 border-amber-200 shadow-inner pointer-events-none overflow-hidden">
                    <div class="absolute top-2 left-2 w-1.5 h-1.5 rounded-full bg-white"></div>
                    <div class="absolute top-5 right-3 w-1.5 h-1.5 rounded-full bg-white"></div>
                    <div class="absolute bottom-0 inset-x-0 h-3 bg-white/90 rounded-t-full"></div>
                    <div class="absolute inset-x-0 top-1/2 h-1 bg-amber-200"></div>
                    <div class="absolute inset-y-0 left-1/2 w-1 bg-amber-200"></div>
                </div>
                <div class="absolute top-[98px] right-7 sm:right-8 text-2xl pointer-events-none drop-shadow">🎀</div>
            `
        };
    }

    if (roomId === "snow-night") {
        // Dreamy starry snowy night with moon, snowman, and falling snowflakes
        return {
            stageClass: "relative rounded-3xl bg-gradient-to-b from-slate-900 via-indigo-950 to-sky-900 border-2 border-indigo-400/40 pt-3 pb-3.5 px-4 flex flex-col items-center overflow-hidden select-none",
            tipClass: "text-sky-100/85",
            rugHtml: `<div class="absolute -bottom-6 inset-x-0 h-20 rounded-[50%] bg-gradient-to-t from-sky-100 to-white pointer-events-none"></div>`,
            decorHtml: `
                <!-- Twinkling Stars & Crescent Moon -->
                <div class="absolute top-3 left-5 text-yellow-200 text-2xl pointer-events-none">🌙</div>
                <div class="absolute top-4 left-24 text-yellow-100 text-xs pointer-events-none animate-pulse">✦</div>
                <div class="absolute top-6 right-20 text-yellow-100 text-sm pointer-events-none animate-pulse">✦</div>
                <div class="absolute top-3 right-8 text-yellow-200 text-xs pointer-events-none">✨</div>
                <!-- Animated Falling Snowflakes -->
                <div class="absolute inset-0 pointer-events-none overflow-hidden">
                    <span class="pet-snow text-white/80 text-sm" style="left:12%; animation-duration:5.5s;">❄</span>
                    <span class="pet-snow text-white/70 text-xs" style="left:28%; animation-duration:7s; animation-delay:-2s;">❄</span>
                    <span class="pet-snow text-white/85 text-base" style="left:48%; animation-duration:6s; animation-delay:-1s;">❄</span>
                    <span class="pet-snow text-white/70 text-xs" style="left:68%; animation-duration:6.5s; animation-delay:-3s;">❄</span>
                    <span class="pet-snow text-white/80 text-sm" style="left:86%; animation-duration:5.8s; animation-delay:-1.5s;">❄</span>
                </div>
                <!-- Cute Snowman on Right -->
                <svg viewBox="0 0 80 110" class="absolute right-3 sm:right-5 bottom-3 w-16 sm:w-20 h-24 pointer-events-none drop-shadow">
                    <circle cx="40" cy="82" r="24" fill="#ffffff" stroke="#bae6fd" stroke-width="2"/>
                    <circle cx="40" cy="48" r="17" fill="#ffffff" stroke="#bae6fd" stroke-width="2"/>
                    <rect x="27" y="20" width="26" height="14" rx="2" fill="#1e293b"/>
                    <rect x="21" y="32" width="38" height="4.5" rx="2" fill="#dc2626"/>
                    <circle cx="34" cy="45" r="2.2" fill="#1e293b"/><circle cx="46" cy="45" r="2.2" fill="#1e293b"/>
                    <polygon points="40,48 53,51 40,53" fill="#f97316"/>
                    <path d="M26 62 Q40 68 54 62" stroke="#dc2626" stroke-width="5" stroke-linecap="round" fill="none"/>
                    <circle cx="40" cy="76" r="2.5" fill="#1e293b"/><circle cx="40" cy="86" r="2.5" fill="#1e293b"/>
                </svg>
                <!-- Snowy Pine Tree on Left -->
                <svg viewBox="0 0 80 120" class="absolute left-2 sm:left-4 bottom-4 w-16 sm:w-20 h-28 pointer-events-none">
                    <rect x="34" y="96" width="12" height="18" fill="#78350f"/>
                    <polygon points="40,16 14,56 66,56" fill="#0f766e"/>
                    <polygon points="40,42 10,82 70,82" fill="#115e59"/>
                    <polygon points="40,66 6,102 74,102" fill="#134e4a"/>
                    <polygon points="40,16 28,35 40,30 52,35" fill="#ffffff" opacity="0.9"/>
                </svg>
            `
        };
    }

    // Default cozy room
    return {
        stageClass: "relative rounded-3xl bg-gradient-to-b from-sky-50 via-amber-50/40 to-amber-100/70 border border-amber-200/70 pt-3 pb-3.5 px-4 flex flex-col items-center overflow-hidden select-none",
        tipClass: "text-amber-800/70",
        rugHtml: `<div class="absolute bottom-3 w-64 h-12 rounded-full bg-rose-200/45 border border-rose-200/60 pointer-events-none"></div>`,
        decorHtml: `
            <div class="absolute top-3 right-5 w-14 h-14 rounded-2xl bg-sky-200/60 border-4 border-white/90 shadow-inner pointer-events-none">
                <div class="absolute inset-x-0 top-1/2 h-1 bg-white/80"></div>
                <div class="absolute inset-y-0 left-1/2 w-1 bg-white/80"></div>
            </div>
        `
    };
}

window.switchPetRoomTab = function(tab) {
    petRoomActiveTab = tab;
    renderPetRoom();
};

window.claimNewYearGift = function() {
    const profile = getActiveProfileState();
    if (!profile || profile.claimedNewYearWish2026) return;
    profile.claimedNewYearWish2026 = true;
    profile.coins = (profile.coins || 0) + window.NEW_YEAR_GIFT_COINS;
    saveAppStorage();
    playChime("perfect");
    launchConfetti(120);
    spawnPetEffect("🎆", 4);
    spawnPetEffect("✨", 3);
    spawnPetEffect("🪙", 3);
    petRoomActiveTab = "xmas";
    setTempPetMood("happy", `🎆 新年新希望！收到 +${window.NEW_YEAR_GIFT_COINS} 金幣，快去看看台北 101 煙火背景！✨`, 2800);
    renderProfileHeaderUI();
};

window.buyOrTogglePetOutfit = function(itemId) {
    const profile = getActiveProfileState();
    const pet = profile.pet;
    const item = window.PET_OUTFITS.find(o => o.id === itemId);
    if (!pet || !item) return;
    window.ensurePetChristmasFields(pet);

    const owned = pet.ownedItems.includes(item.id);
    if (!owned) {
        if ((profile.coins || 0) < item.cost) {
            setTempPetMood("idle", `還差 ${item.cost - (profile.coins || 0)} 🪙，再去練幾題單字就能買囉！`, 1800);
            return;
        }
        profile.coins -= item.cost;
        pet.ownedItems.push(item.id);
        if (item.slot === "hat") pet.equippedHat = item.id;
        if (item.slot === "neck") pet.equippedNeck = item.id;
        saveAppStorage();
        playChime("perfect");
        spawnPetEffect(item.emoji, 4);
        spawnPetEffect("✨", 3);
        setTempPetMood("happy", `哇！換上「${item.name}」好有聖誕氣氛喔！🎄`, 2000);
        renderProfileHeaderUI();
        return;
    }

    // Already owned -> toggle equip / unequip
    if (item.slot === "hat") {
        pet.equippedHat = pet.equippedHat === item.id ? null : item.id;
    } else if (item.slot === "neck") {
        pet.equippedNeck = pet.equippedNeck === item.id ? null : item.id;
    }
    saveAppStorage();
    playChime("pop");
    const isNowOn = pet.equippedHat === item.id || pet.equippedNeck === item.id;
    setTempPetMood("happy", isNowOn ? `戴上「${item.name}」囉！好不好看？✨` : `先把「${item.name}」收起來囉！`, 1500);
    renderProfileHeaderUI();
};

window.buyOrSelectPetRoom = function(roomId) {
    const profile = getActiveProfileState();
    const pet = profile.pet;
    const room = window.PET_ROOMS.find(r => r.id === roomId);
    if (!pet || !room) return;
    window.ensurePetChristmasFields(pet);

    const owned = room.cost === 0 || pet.ownedItems.includes(room.id);
    if (!owned) {
        if ((profile.coins || 0) < room.cost) {
            setTempPetMood("idle", `「${room.name}」需要 ${room.cost} 🪙，再去背單字賺金幣喔！`, 1800);
            return;
        }
        profile.coins -= room.cost;
        pet.ownedItems.push(room.id);
        pet.equippedRoom = room.id;
        saveAppStorage();
        playChime("perfect");
        launchConfetti(75);
        spawnPetEffect(room.emoji, 5);
        const roomMsg = room.id === "taipei-101"
            ? "搬進「台北 101 煙火」夜景啦！新年新希望，跨年快樂！🎆✨"
            : `搬進「${room.name}」啦！好有節慶氣氛喔！✨`;
        setTempPetMood("happy", roomMsg, 2200);
        renderProfileHeaderUI();
        return;
    }

    pet.equippedRoom = room.id;
    saveAppStorage();
    playChime("pop");
    setTempPetMood("happy", `切換到「${room.name}」囉！✨`, 1500);
};

window.renderPetRoom = function() {
    const profile = getActiveProfileState();
    const pet = profile.pet;
    if (!pet) return;
    window.ensurePetChristmasFields(pet);

    const xpNeeded = window.getPetXpNeeded(pet.level || 1);
    const xpPct = Math.min(100, Math.round(((pet.xp || 0) / xpNeeded) * 100));

    document.getElementById("pet-room-owner").textContent = `${getActiveProfileMeta().name} 的寵物小屋`;
    document.getElementById("pet-room-name").textContent = pet.name;
    document.getElementById("pet-room-level").textContent = `Lv.${pet.level || 1}`;
    document.getElementById("pet-room-xp-text").textContent = `親密度 ${pet.xp || 0}/${xpNeeded}`;
    document.getElementById("pet-room-xp-bar").style.width = `${xpPct}%`;
    document.getElementById("pet-room-coins").textContent = profile.coins || 0;
    document.getElementById("pet-speech-bubble").textContent = getPetAutoSpeech(pet);

    // New Year's Wish 200-coin gift banner (once per kid!)
    const giftBanner = document.getElementById("pet-newyear-gift-banner");
    if (giftBanner) {
        giftBanner.classList.toggle("hidden", Boolean(profile.claimedNewYearWish2026));
    }

    // Apply room backdrop theme
    const roomStyle = renderRoomBackdrop(pet.equippedRoom || "cozy");
    const stageEl = document.getElementById("pet-room-stage");
    if (stageEl) stageEl.className = roomStyle.stageClass;
    const decorEl = document.getElementById("pet-room-decor");
    if (decorEl) decorEl.innerHTML = roomStyle.decorHtml + roomStyle.rugHtml;
    const tipEl = document.getElementById("pet-room-tip");
    if (tipEl) tipEl.className = `relative z-10 mt-1 text-[11px] font-bold ${roomStyle.tipClass}`;

    const activeMood = petMoodOverride || (pet.hunger < 45 ? "hungry" : "idle");
    const stagePetEl = document.getElementById("pet-stage-character");
    stagePetEl.innerHTML = window.renderPetSvg(pet.species, activeMood, "w-36 h-36 sm:w-40 sm:h-40", pet);
    stagePetEl.classList.toggle("pet-wiggle", activeMood === "happy" || activeMood === "eat" || activeMood === "bath");

    // Render floor crumbs / dirt spots
    const dirtContainer = document.getElementById("pet-dirt-layer");
    const spots = pet.dirtSpots || 0;
    const spotPositions = [
        "left-6 bottom-4",
        "right-8 bottom-6",
        "left-16 bottom-10"
    ];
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

    // Tab switcher styling
    const isCare = petRoomActiveTab === "care";
    document.getElementById("pet-panel-care").classList.toggle("hidden", !isCare);
    document.getElementById("pet-panel-xmas").classList.toggle("hidden", isCare);
    document.getElementById("btn-pet-tab-care").className = isCare
        ? "py-2.5 px-3 rounded-xl text-xs sm:text-sm font-black bg-white text-brand-700 shadow-xs transition"
        : "py-2.5 px-3 rounded-xl text-xs sm:text-sm font-extrabold text-slate-600 hover:text-slate-900 transition";
    document.getElementById("btn-pet-tab-xmas").className = !isCare
        ? "py-2.5 px-3 rounded-xl text-xs sm:text-sm font-black bg-gradient-to-r from-indigo-600 via-violet-600 to-amber-500 text-white shadow-xs transition"
        : "py-2.5 px-3 rounded-xl text-xs sm:text-sm font-extrabold text-indigo-700 hover:text-indigo-900 transition";

    // Render compact 2-line/single-row snack buttons (no 3rd description line)
    const snacksEl = document.getElementById("pet-snacks-grid");
    snacksEl.innerHTML = window.PET_SNACKS.map(s => {
        const canAfford = (profile.coins || 0) >= s.cost;
        const isXmasSnack = s.id === "gingerbread";
        return `
            <button type="button" onclick="feedPetSnack('${s.id}')"
                class="px-3 py-2 rounded-2xl border-2 text-left transition flex items-center justify-between gap-2 ${
                    canAfford
                        ? (isXmasSnack
                            ? "border-red-200 bg-red-50/70 hover:bg-red-100/80 active:scale-95"
                            : "border-amber-200 bg-amber-50/70 hover:bg-amber-100/80 active:scale-95")
                        : "border-slate-200 bg-slate-50 opacity-60"
                }">
                <div class="flex items-center gap-2 min-w-0">
                    <span class="text-xl shrink-0">${s.emoji}</span>
                    <span class="font-black text-xs sm:text-sm text-slate-800 truncate">${s.name}</span>
                </div>
                <span class="px-2 py-0.5 rounded-full text-[11px] font-black shrink-0 ${canAfford ? "bg-amber-400 text-slate-900" : "bg-slate-200 text-slate-500"}">
                    🪙 ${s.cost}
                </span>
            </button>
        `;
    }).join("");

    // Render compact Christmas Outfits Shop (no 3rd description line)
    const outfitsEl = document.getElementById("pet-xmas-outfits-grid");
    if (outfitsEl) {
        outfitsEl.innerHTML = window.PET_OUTFITS.map(item => {
            const owned = pet.ownedItems.includes(item.id);
            const equipped = pet.equippedHat === item.id || pet.equippedNeck === item.id;
            const canAfford = (profile.coins || 0) >= item.cost;
            const badgeHtml = equipped
                ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500 text-white shrink-0">✅ 穿戴中</span>`
                : owned
                    ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-black bg-indigo-100 text-indigo-700 shrink-0">穿戴</span>`
                    : `<span class="px-2 py-0.5 rounded-full text-[11px] font-black shrink-0 ${canAfford ? "bg-amber-400 text-slate-900" : "bg-slate-200 text-slate-500"}">🪙 ${item.cost}</span>`;

            return `
                <button type="button" onclick="buyOrTogglePetOutfit('${item.id}')"
                    class="px-3 py-2 rounded-2xl border-2 text-left transition flex items-center justify-between gap-1.5 ${
                        equipped
                            ? "border-emerald-400 bg-emerald-50/80 shadow-xs"
                            : owned
                                ? "border-indigo-200 bg-white hover:bg-indigo-50/50 active:scale-95"
                                : canAfford
                                    ? "border-red-200 bg-red-50/50 hover:bg-red-100/70 active:scale-95"
                                    : "border-slate-200 bg-slate-50 opacity-60"
                    }">
                    <div class="flex items-center gap-1.5 min-w-0">
                        <span class="text-xl shrink-0">${item.emoji}</span>
                        <span class="font-black text-xs text-slate-800 truncate">${item.name}</span>
                    </div>
                    ${badgeHtml}
                </button>
            `;
        }).join("");
    }

    // Render compact Holiday Rooms Shop (2x2 single-row cards, Taipei 101 featured first!)
    const roomsEl = document.getElementById("pet-xmas-rooms-grid");
    if (roomsEl) {
        roomsEl.innerHTML = window.PET_ROOMS.map(room => {
            const owned = room.cost === 0 || pet.ownedItems.includes(room.id);
            const equipped = (pet.equippedRoom || "cozy") === room.id;
            const canAfford = (profile.coins || 0) >= room.cost;
            const isFeaturedNewYear = room.id === "taipei-101";
            const badgeHtml = equipped
                ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500 text-white shrink-0">✅ 使用中</span>`
                : owned
                    ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-black bg-sky-100 text-sky-700 shrink-0">切換</span>`
                    : `<span class="px-2 py-0.5 rounded-full text-[11px] font-black shrink-0 ${canAfford ? "bg-amber-400 text-slate-900" : "bg-slate-200 text-slate-500"}">🪙 ${room.cost}</span>`;

            return `
                <button type="button" onclick="buyOrSelectPetRoom('${room.id}')"
                    class="px-3 py-2 rounded-2xl border-2 text-left transition flex items-center justify-between gap-1.5 ${
                        equipped
                            ? "border-emerald-400 bg-emerald-50/80 shadow-xs"
                            : owned
                                ? "border-sky-200 bg-white hover:bg-sky-50/60 active:scale-95"
                                : canAfford
                                    ? (isFeaturedNewYear
                                        ? "border-indigo-300 bg-indigo-50/75 hover:bg-indigo-100/80 active:scale-95"
                                        : "border-amber-200 bg-amber-50/60 hover:bg-amber-100/80 active:scale-95")
                                    : "border-slate-200 bg-slate-50 opacity-60"
                    }">
                    <div class="flex items-center gap-1.5 min-w-0">
                        <span class="text-xl shrink-0">${room.emoji}</span>
                        <span class="font-black text-xs text-slate-800 truncate">${room.name}</span>
                    </div>
                    ${badgeHtml}
                </button>
            `;
        }).join("");
    }

    // Update clean & bath buttons
    const sweepBtn = document.getElementById("btn-pet-sweep");
    sweepBtn.textContent = spots > 0 ? `🧹 打掃 (${spots} 處)` : "🧹 打掃 (乾淨 ✨)";

    const bathBtn = document.getElementById("btn-pet-bath");
    const canBath = (profile.coins || 0) >= window.BUBBLE_BATH_COST;
    bathBtn.className = canBath
        ? "px-3 py-2.5 rounded-2xl bg-sky-500 hover:bg-sky-600 active:scale-95 text-white font-extrabold text-xs shadow-sm transition flex items-center justify-center gap-1"
        : "px-3 py-2.5 rounded-2xl bg-slate-200 text-slate-500 font-extrabold text-xs transition flex items-center justify-center gap-1";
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
