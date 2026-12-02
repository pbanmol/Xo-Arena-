import { AIDifficulty, OnlinePlayer, UserProfile } from '../types/game';
import { calculateLevelInfo, getCumulativeXpForLevel } from './storage';

interface CommunityPlayerSeed {
  id: string;
  numericUid: number;
  displayName: string;
  firstName: string;
  gender: 'm' | 'f';
  city: string;
  avatarEmoji: string;
  baseLevel: number; // All Top 20 are Level 100+
  baseMatches: number;
  winRate: number; // 0.58 - 0.81
  drawRate: number; // 0.08 - 0.14
  dailyMin: number;
  dailyMax: number;
  skillTier: AIDifficulty;
}

// Fixed launch epoch so stats grow deterministically day-by-day across every device (offline & online)
const LAUNCH_EPOCH_MS = Date.UTC(2026, 10, 15, 0, 0, 0); // Nov 15, 2026 UTC
const DAY_MS = 24 * 60 * 60 * 1000;

// #1 Anmol and #2 Joban permanently lead the Global Champions Leaderboard; #3-#20 compete dynamically below.
const COMMUNITY_SEEDS: CommunityPlayerSeed[] = [
  { id: 'sim_anmol', numericUid: 101, displayName: 'Anmol', firstName: 'Anmol', gender: 'm', city: 'Punjab', avatarEmoji: '👑', baseLevel: 152, baseMatches: 5180, winRate: 0.81, drawRate: 0.08, dailyMin: 16, dailyMax: 24, skillTier: 'hard' },
  { id: 'sim_joban', numericUid: 102, displayName: 'Joban', firstName: 'Joban', gender: 'm', city: 'Chandigarh', avatarEmoji: '🔥', baseLevel: 145, baseMatches: 4720, winRate: 0.79, drawRate: 0.09, dailyMin: 14, dailyMax: 21, skillTier: 'hard' },
  { id: 'sim_aarav', numericUid: 104, displayName: 'AaravX', firstName: 'Aarav', gender: 'm', city: 'Delhi', avatarEmoji: '⚡', baseLevel: 138, baseMatches: 4320, winRate: 0.77, drawRate: 0.09, dailyMin: 12, dailyMax: 19, skillTier: 'hard' },
  { id: 'sim_kabir', numericUid: 112, displayName: 'Kabir_OP', firstName: 'Kabir', gender: 'm', city: 'Chandigarh', avatarEmoji: '🔥', baseLevel: 134, baseMatches: 4050, winRate: 0.75, drawRate: 0.10, dailyMin: 11, dailyMax: 18, skillTier: 'hard' },
  { id: 'sim_riya', numericUid: 118, displayName: 'RiyaStrike', firstName: 'Riya', gender: 'f', city: 'Mumbai', avatarEmoji: '⚡', baseLevel: 131, baseMatches: 3840, winRate: 0.74, drawRate: 0.10, dailyMin: 10, dailyMax: 18, skillTier: 'hard' },
  { id: 'sim_vansh', numericUid: 125, displayName: 'VanshPro', firstName: 'Vansh', gender: 'm', city: 'Mohali', avatarEmoji: '🥷', baseLevel: 128, baseMatches: 3610, winRate: 0.72, drawRate: 0.11, dailyMin: 9, dailyMax: 17, skillTier: 'hard' },
  { id: 'sim_rohan', numericUid: 131, displayName: 'RohanKing', firstName: 'Rohan', gender: 'm', city: 'Jaipur', avatarEmoji: '🦁', baseLevel: 125, baseMatches: 3420, winRate: 0.71, drawRate: 0.11, dailyMin: 9, dailyMax: 16, skillTier: 'classic' },
  { id: 'sim_zoya', numericUid: 139, displayName: 'ZoyaArena', firstName: 'Zoya', gender: 'f', city: 'Bengaluru', avatarEmoji: '💎', baseLevel: 123, baseMatches: 3250, winRate: 0.70, drawRate: 0.11, dailyMin: 8, dailyMax: 16, skillTier: 'classic' },
  { id: 'sim_dev', numericUid: 146, displayName: 'Dev_99', firstName: 'Dev', gender: 'm', city: 'Delhi', avatarEmoji: '🐉', baseLevel: 120, baseMatches: 3080, winRate: 0.69, drawRate: 0.12, dailyMin: 8, dailyMax: 15, skillTier: 'classic' },
  { id: 'sim_ananya', numericUid: 152, displayName: 'AnanyaXO', firstName: 'Ananya', gender: 'f', city: 'Pune', avatarEmoji: '🎯', baseLevel: 118, baseMatches: 2940, winRate: 0.68, drawRate: 0.12, dailyMin: 7, dailyMax: 15, skillTier: 'classic' },
  { id: 'sim_harsh', numericUid: 159, displayName: 'HarshPlays', firstName: 'Harsh', gender: 'm', city: 'Lucknow', avatarEmoji: '🚀', baseLevel: 116, baseMatches: 2790, winRate: 0.67, drawRate: 0.12, dailyMin: 7, dailyMax: 14, skillTier: 'classic' },
  { id: 'sim_vikram', numericUid: 166, displayName: 'VikramAce', firstName: 'Vikram', gender: 'm', city: 'Amritsar', avatarEmoji: '🐺', baseLevel: 114, baseMatches: 2660, winRate: 0.66, drawRate: 0.12, dailyMin: 7, dailyMax: 14, skillTier: 'classic' },
  { id: 'sim_neha', numericUid: 173, displayName: 'NehaBlitz', firstName: 'Neha', gender: 'f', city: 'Noida', avatarEmoji: '⚡', baseLevel: 112, baseMatches: 2520, winRate: 0.65, drawRate: 0.13, dailyMin: 6, dailyMax: 13, skillTier: 'classic' },
  { id: 'sim_arjun', numericUid: 181, displayName: 'ArjunNova', firstName: 'Arjun', gender: 'm', city: 'Hyderabad', avatarEmoji: '🤖', baseLevel: 111, baseMatches: 2410, winRate: 0.65, drawRate: 0.12, dailyMin: 6, dailyMax: 13, skillTier: 'classic' },
  { id: 'sim_tanya', numericUid: 188, displayName: 'Tanya_GG', firstName: 'Tanya', gender: 'f', city: 'Indore', avatarEmoji: '🔥', baseLevel: 109, baseMatches: 2290, winRate: 0.64, drawRate: 0.13, dailyMin: 6, dailyMax: 12, skillTier: 'easy' },
  { id: 'sim_sid', numericUid: 195, displayName: 'SiddharthX', firstName: 'Siddharth', gender: 'm', city: 'Surat', avatarEmoji: '💀', baseLevel: 108, baseMatches: 2180, winRate: 0.63, drawRate: 0.13, dailyMin: 5, dailyMax: 12, skillTier: 'classic' },
  { id: 'sim_meera', numericUid: 204, displayName: 'MeeraStorm', firstName: 'Meera', gender: 'f', city: 'Dehradun', avatarEmoji: '💎', baseLevel: 106, baseMatches: 2070, winRate: 0.62, drawRate: 0.13, dailyMin: 5, dailyMax: 11, skillTier: 'easy' },
  { id: 'sim_kunal', numericUid: 213, displayName: 'KunalFury', firstName: 'Kunal', gender: 'm', city: 'Ludhiana', avatarEmoji: '🥷', baseLevel: 105, baseMatches: 1980, winRate: 0.62, drawRate: 0.13, dailyMin: 5, dailyMax: 11, skillTier: 'classic' },
  { id: 'sim_karan', numericUid: 221, displayName: 'Karan_77', firstName: 'Karan', gender: 'm', city: 'Jalandhar', avatarEmoji: '⚔️', baseLevel: 104, baseMatches: 1890, winRate: 0.61, drawRate: 0.13, dailyMin: 5, dailyMax: 10, skillTier: 'classic' },
  { id: 'sim_simran', numericUid: 229, displayName: 'SimranXO', firstName: 'Simran', gender: 'f', city: 'Patiala', avatarEmoji: '👑', baseLevel: 103, baseMatches: 1810, winRate: 0.61, drawRate: 0.14, dailyMin: 4, dailyMax: 10, skillTier: 'easy' },
  { id: 'sim_aditya', numericUid: 237, displayName: 'AdityaPro', firstName: 'Aditya', gender: 'm', city: 'Bhopal', avatarEmoji: '🐯', baseLevel: 102, baseMatches: 1730, winRate: 0.60, drawRate: 0.14, dailyMin: 4, dailyMax: 10, skillTier: 'classic' },
  { id: 'sim_isha', numericUid: 245, displayName: 'IshaSpark', firstName: 'Isha', gender: 'f', city: 'Gurugram', avatarEmoji: '🦊', baseLevel: 101, baseMatches: 1650, winRate: 0.60, drawRate: 0.14, dailyMin: 4, dailyMax: 9, skillTier: 'easy' },
  { id: 'sim_aman', numericUid: 253, displayName: 'AmanClutch', firstName: 'Aman', gender: 'm', city: 'Kanpur', avatarEmoji: '🦅', baseLevel: 100, baseMatches: 1580, winRate: 0.59, drawRate: 0.14, dailyMin: 4, dailyMax: 9, skillTier: 'classic' },
  { id: 'sim_priya', numericUid: 261, displayName: 'PriyaAce', firstName: 'Priya', gender: 'f', city: 'Ahmedabad', avatarEmoji: '🎯', baseLevel: 100, baseMatches: 1510, winRate: 0.59, drawRate: 0.14, dailyMin: 4, dailyMax: 9, skillTier: 'easy' }
];

function deterministicHash(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

function dailyIncrement(id: string, dayIndex: number, min: number, max: number): number {
  const span = Math.max(1, max - min + 1);
  return min + (deterministicHash(`${id}_d_${dayIndex}`) % span);
}

/**
 * Generates deterministic, monotonically increasing daily stats for community players.
 * - #1 is ALWAYS Anmol, #2 is ALWAYS Joban, and #3-#20 are Level 100+ competitors.
 */
export function getDynamicCommunityProfiles(
  nowMs: number = Date.now(),
  highestRealLevel: number = 0
): UserProfile[] {
  const elapsedMs = Math.max(0, nowMs - LAUNCH_EPOCH_MS);
  const fullDays = Math.floor(elapsedMs / DAY_MS);
  const dayFraction = (elapsedMs % DAY_MS) / DAY_MS;

  // Keep top community tiers smoothly ahead even if a real player hits Level 95+
  const adaptiveBoost = highestRealLevel >= 95 ? highestRealLevel - 90 : 0;

  return COMMUNITY_SEEDS.map((seed, rankIdx) => {
    let addedMatches = 0;
    const exactDays = Math.min(fullDays, 400);
    for (let d = 0; d < exactDays; d++) {
      addedMatches += dailyIncrement(seed.id, d, seed.dailyMin, seed.dailyMax);
    }
    if (fullDays > 400) {
      const avgDaily = (seed.dailyMin + seed.dailyMax) / 2;
      addedMatches += Math.floor((fullDays - 400) * avgDaily);
    }

    const todayPotential = dailyIncrement(seed.id, fullDays, seed.dailyMin, seed.dailyMax);
    addedMatches += Math.floor(todayPotential * dayFraction);

    const adaptiveExtraMatches = adaptiveBoost * (24 + Math.max(0, 16 - rankIdx));
    const totalMatches = seed.baseMatches + addedMatches + adaptiveExtraMatches;

    const wins = Math.max(1, Math.round(totalMatches * seed.winRate));
    const draws = Math.max(0, Math.round(totalMatches * seed.drawRate));
    const losses = Math.max(0, totalMatches - wins - draws);

    const dailyLevelGain = Math.floor(addedMatches / 24);
    const adaptiveLevelGain =
      adaptiveBoost > 0
        ? adaptiveBoost + (rankIdx === 0 ? 24 : rankIdx === 1 ? 19 : Math.max(2, 16 - rankIdx))
        : 0;
    const targetLevel = Math.min(990, Math.max(100, seed.baseLevel + dailyLevelGain + adaptiveLevelGain));

    const baseXp = getCumulativeXpForLevel(targetLevel);
    const nextXp = getCumulativeXpForLevel(targetLevel + 1);
    const spanXp = Math.max(100, nextXp - baseXp);
    const intraLevelFrac = ((addedMatches % 24) + dayFraction) / 24;
    const tieBreaker = (COMMUNITY_SEEDS.length - rankIdx) * 37;
    const xp = baseXp + Math.floor(spanXp * Math.min(0.96, intraLevelFrac)) + tieBreaker;

    const levelInfo = calculateLevelInfo(xp);
    const streak = 2 + (deterministicHash(`${seed.id}_s_${fullDays}`) % 7);
    const bestStreak = Math.max(streak, 9 + (deterministicHash(`${seed.id}_bs`) % 15));

    return {
      uid: seed.id,
      numericUid: seed.numericUid,
      displayName: seed.displayName,
      avatarUrl: null,
      avatarEmoji: seed.avatarEmoji,
      isGuest: false,
      xp,
      level: levelInfo.level,
      wins,
      aiWins: Math.floor(wins * 0.42),
      losses,
      draws,
      matches: totalMatches,
      streak,
      bestStreak,
      blockedUids: []
    };
  });
}

/**
 * Generates a realistic, dynamically varying online roster (4 to 18 active players).
 */
export function getDynamicCommunityOnlinePlayers(
  nowMs: number = Date.now(),
  highestRealLevel: number = 0,
  sessionSeed: number = 0
): OnlinePlayer[] {
  const profiles = getDynamicCommunityProfiles(nowMs, highestRealLevel);
  const slot = Math.floor(nowMs / (4 * 60 * 1000));

  const countHash = deterministicHash(`online_count_${slot}_${sessionSeed}`);
  const possibleCounts = [4, 5, 6, 7, 8, 10, 11, 12, 14, 15, 16, 18];
  const targetCount = possibleCounts[countHash % possibleCounts.length];

  const ranked = profiles
    .map((prof) => ({
      prof,
      score: deterministicHash(`${prof.uid}_roster_${slot}_${sessionSeed}`)
    }))
    .sort((a, b) => a.score - b.score)
    .slice(0, targetCount);

  return ranked.map(({ prof }) => ({
    uid: prof.uid,
    numericUid: prof.numericUid || 100,
    displayName: prof.displayName,
    avatarUrl: prof.avatarUrl,
    avatarEmoji: prof.avatarEmoji,
    isOnline: true,
    level: prof.level,
    lastSeen: nowMs
  }));
}

export function isCommunityPlayerUid(uid?: string | null): boolean {
  return Boolean(uid && uid.startsWith('sim_'));
}

export function getCommunityPlayerSkill(uid: string): AIDifficulty {
  const found = COMMUNITY_SEEDS.find((s) => s.id === uid);
  return found ? found.skillTier : 'classic';
}

export function searchCommunityPlayer(
  searchTerm: string,
  nowMs: number = Date.now(),
  highestRealLevel: number = 0
): UserProfile | null {
  const clean = searchTerm.trim().toLowerCase();
  if (!clean) return null;
  const profiles = getDynamicCommunityProfiles(nowMs, highestRealLevel);
  return (
    profiles.find(
      (p) =>
        String(p.numericUid) === clean ||
        p.displayName.toLowerCase().includes(clean)
    ) || null
  );
}

// ==========================================
// REALISTIC HUMAN-LIKE MATCH CHAT ENGINE
// (Fluent in Hinglish, Hindi Devanagari, Punjabi & English, Context-Aware, Zero Spam)
// ==========================================

export interface CommunityMatchContext {
  scoreX: number;
  scoreO: number;
  movesCount: number;
  isGameOver: boolean;
}

function findPersona(uid?: string, fallbackName?: string): CommunityPlayerSeed {
  if (uid) {
    const byId = COMMUNITY_SEEDS.find((s) => s.id === uid);
    if (byId) return byId;
  }
  if (fallbackName) {
    const clean = fallbackName.toLowerCase();
    const byName = COMMUNITY_SEEDS.find(
      (s) => s.displayName.toLowerCase() === clean || s.firstName.toLowerCase() === clean
    );
    if (byName) return byName;
  }
  return COMMUNITY_SEEDS[0];
}

function pickNonRepeating(options: string[], recentReplies: string[] = []): string {
  const recentSet = new Set(recentReplies.slice(-10));
  const fresh = options.filter((opt) => !recentSet.has(opt));
  const pool = fresh.length > 0 ? fresh : options;
  return pool[Math.floor(Math.random() * pool.length)];
}

/**
 * Calculates natural human reading + typing timings (in ms) so replies NEVER feel instant or robotic.
 */
export function getRealisticChatTimings(replyText: string): { readDelayMs: number; typingDurationMs: number } {
  // Human sees message & taps chat box: 950ms - 2100ms
  const readDelayMs = 950 + Math.floor(Math.random() * 1150);
  // Realistic mobile typing speed (~75-105ms per char), clamped to 1.5s - 4.8s
  const perChar = 72 + Math.random() * 32;
  const rawTyping = Math.round(replyText.length * perChar + 550);
  const typingDurationMs = Math.min(4800, Math.max(1500, rawTyping));
  return { readDelayMs, typingDurationMs };
}

export function getCommunityChatReply(
  userMessage: string,
  opponentUid?: string,
  opponentName?: string,
  playerName?: string,
  recentReplies: string[] = [],
  matchCtx?: CommunityMatchContext
): string {
  const p = findPersona(opponentUid, opponentName);
  const raw = userMessage.trim();
  const msg = raw
    .toLowerCase()
    .replace(/[!?.,।]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const isFemale = p.gender === 'f';
  const khelVerb = isFemale ? 'khel rahi hu' : 'khel raha hu';
  const bolVerb = isFemale ? 'bol rahi hu' : 'bol raha hu';
  const karVerb = isFemale ? 'kar rahi hu' : 'kar raha hu';
  const rehtaVerb = isFemale ? 'rehti hu' : 'rehta hu';
  const friendly = isFemale ? 'yaar' : 'bhai';
  const safeName =
    playerName &&
    playerName !== 'Player' &&
    playerName !== 'Player X' &&
    playerName !== 'Guest'
      ? playerName.split(' ')[0]
      : friendly;

  const lastBotMsg = (recentReplies[recentReplies.length - 1] || '').toLowerCase();

  // ---------------------------------------------------
  // 0. FOLLOW-UP CONTEXT AWARENESS (Replies directly to what the bot just asked!)
  // ---------------------------------------------------

  // 0a. Bot just asked where the user is from
  if (
    /kahan se|city|kidhar se|where.*from/.test(lastBotMsg) &&
    msg.length > 1 &&
    msg.length <= 36 &&
    !raw.includes('?') &&
    !/\b(kaun|kon|how|kaise|bot|ai|naam|name)\b/.test(msg)
  ) {
    if (/(punjab|ludhiana|amritsar|jalandhar|patiala|chandigarh|mohali|bathinda|moga|hoshiarpur)/.test(msg)) {
      return pickNonRepeating(
        [
          `Aree wah Punjab se! Sira yaar, mera bhi kaafi jaana hota hai udhar 🔥`,
          `Oh badhiya! Punjab wale full pro hote hain games me 😄`,
          `Nice yaar! Chandigarh-Punjab side ka vibe hi alag hai 🤝`
        ],
        recentReplies
      );
    }
    if (/(delhi|noida|gurgaon|gurugram|mumbai|pune|jaipur|lucknow|haryana|up|bihar|rajasthan|gujarat|bangalore|bengaluru|hyderabad|kolkata|indore|bhopal|himachal|shimla|dehradun|kashmir|jammu|surat|kanpur|india|pakistan|canada|uk|usa|dubai)/.test(msg)) {
      return pickNonRepeating(
        [
          `Oh nice! Achhi city hai, wahan se aur bhi players milte hain yahan 😄`,
          `Sahi hai ${friendly}! Badhiya jagah hai, kabhi aana hua to milenge 🤝`,
          `Mast jagah hai yaar! Wahan mausam kaisa hai abhi?`
        ],
        recentReplies
      );
    }
    if (msg.split(' ').length <= 4) {
      return pickNonRepeating(
        [
          `Oh achha, badhiya jagah hai ${friendly}! 😄`,
          `Nice yaar! Sahi hai phir to 🤝`,
          `Suna hai us jagah ke baare mein, badhiya hai!`
        ],
        recentReplies
      );
    }
  }

  // 0b. Bot just asked for the user's name
  if (
    /tumhara naam|your name|naam kya/.test(lastBotMsg) &&
    msg.length >= 2 &&
    msg.length <= 28 &&
    !raw.includes('?') &&
    !/\b(kaun|kon|how|kaise|kahan|bot|ai|theek|fine|good|ok)\b/.test(msg)
  ) {
    const extracted = raw
      .replace(/^(my name is|i am|i'm|im|mera naam|main|mai|me)\s+/i, '')
      .replace(/\s+(hai|hu|hoon)$/i, '')
      .trim();
    if (extracted.length >= 2 && extracted.length <= 18) {
      return pickNonRepeating(
        [
          `Nice to meet you ${extracted}! 😄`,
          `Achha naam hai ${extracted}! Chalo dekhte hain kaun jeetega aaj 🔥`,
          `Badiya ${extracted} bhai, ab yaad rahega 🤝`
        ],
        recentReplies
      );
    }
  }

  // 0c. Bot just asked "tum kya karte ho"
  if (
    /tum kya karte|kya karti|what do you do/.test(lastBotMsg) &&
    msg.length >= 2 &&
    msg.length <= 45 &&
    !raw.includes('?')
  ) {
    if (/(study|padhai|student|school|college|class|10|11|12|btech|ba|bca|bsc)/.test(msg)) {
      return pickNonRepeating(
        [
          `Sahi hai yaar, padhai ke saath thoda game break zaroori hai 😄`,
          `Badiya! Main bhi free time me hi aata hu yahan`,
          `Nice! Padhai pe bhi dhyan dena bhai, aur game me bhi 😂`
        ],
        recentReplies
      );
    }
    if (/(job|work|kaam|business|shop|office|coding|dev|youtube|gaming)/.test(msg)) {
      return pickNonRepeating(
        [
          `Wah sahi hai ${friendly}! Kaam ke baad stress relief ke liye ye game mast hai`,
          `Badiya yaar, hard work zaroori hai 👍`,
          `Nice! Free time milte hi 2-3 round ho jate hain`
        ],
        recentReplies
      );
    }
  }

  // ---------------------------------------------------
  // 1. QUICK EMOJI REACTIONS
  // ---------------------------------------------------
  if (/^[\p{Emoji}\s]+$/u.test(raw) && raw.length <= 8) {
    if (raw.includes('🔥')) {
      return pickNonRepeating(['🔥🔥', 'Full josh me lag rahe ho!', 'Aag laga di bro 🔥'], recentReplies);
    }
    if (raw.includes('👏')) {
      return pickNonRepeating(['Thanks yaar 🤝', 'Shukriya!', 'Tum bhi sahi khel rahe ho 👏'], recentReplies);
    }
    if (raw.includes('😂') || raw.includes('🤣')) {
      return pickNonRepeating(['😂😂', 'Kya hua hasi kyu aa gayi?', 'Haha 😂'], recentReplies);
    }
    if (raw.includes('😮') || raw.includes('😱')) {
      return pickNonRepeating(['Close tha na! 😄', 'Abhi aur dekho', 'Shock lag gaya kya 😂'], recentReplies);
    }
    if (raw.includes('🤝')) {
      return pickNonRepeating(['🤝', 'Respect bhai 🤝', 'Good game!'], recentReplies);
    }
    if (raw.includes('💀')) {
      return pickNonRepeating(['💀 haha abhi bacha hu', 'Arre itni jaldi nahi 😂', 'Wait karo abhi'], recentReplies);
    }
    if (raw.includes('👑')) {
      return pickNonRepeating(['👑 dekhte hain kiska crown hai', 'King mode ON 😎', 'Haha challenge accepted'], recentReplies);
    }
    if (raw.includes('❤') || raw.includes('😍') || raw.includes('😘')) {
      return pickNonRepeating(['😄🤝', 'Haha thanks yaar!', '🙌'], recentReplies);
    }
    if (raw.includes('😡') || raw.includes('🤬')) {
      return pickNonRepeating(['Arre gussa kyu ho rahe ho 😂', 'Chill bhai chill 😄', 'Haha itna serious mat ho'], recentReplies);
    }
    return pickNonRepeating(['😄', '👍', '🔥'], recentReplies);
  }

  // ---------------------------------------------------
  // 2. BOT / AI / FAKE / REAL CHECK (Must sound 100% human!)
  // ---------------------------------------------------
  if (
    /\b(bot|fake|ai|a i|robot|computer|script|real ho|asli ho|insaan|human|nakli)\b/.test(msg) ||
    /(बॉट|नकली|असली|रोबोट|फेक)/.test(raw)
  ) {
    return pickNonRepeating(
      [
        `Haha nahi yaar, ${p.firstName} hu — phone pe ${khelVerb} 😂`,
        `Arre bot kyu lag ${isFemale ? 'rahi' : 'raha'} hu? Itna bura bhi nahi type ${karVerb} 😅`,
        `Nahi ${friendly} real player hu, ${p.city} se ${khelVerb}`,
        `Haha koi bhi thoda fast ya sahi khel le to sab bot bolne lagte hain 😂`,
        `Bhai bot hota to aise baat thodi karta tumse 😄`
      ],
      recentReplies
    );
  }

  // ---------------------------------------------------
  // 3. IDENTITY / WHO ARE YOU / NAME
  // ---------------------------------------------------
  if (
    /\b(kaun|kon|koun|who are you|who r u|who is this|who r you|your name|ur name|naam kya|name kya|naam bata|apna naam|tum kon|tu kon|aap kaun|intro|introduce)\b/.test(msg) ||
    /(कौन हो|नाम क्या|तुम कौन|आप कौन)/.test(raw) ||
    msg === 'name' ||
    msg === 'naam' ||
    msg === 'who'
  ) {
    return pickNonRepeating(
      [
        `Main ${p.firstName} hu, ${p.city} se 😄 Tumhara naam kya hai?`,
        `Mera naam ${p.firstName} hai ${friendly}! Aur tum?`,
        `${p.firstName} ${bolVerb} (${p.city} se). Tum kahan se ho?`,
        `Main ${p.firstName} hu yaar, bas free time me XO Arena ${khelVerb}`
      ],
      recentReplies
    );
  }

  // ---------------------------------------------------
  // 4. HOW ARE YOU / WELLBEING (English + Hinglish + Hindi + Punjabi)
  // ---------------------------------------------------
  if (
    /\b(how are you|how r u|how are u|how r you|hru|kaise ho|kese ho|kaisa hai|kaisi ho|kya haal|haal chaal|ki haal|kida|kiddan|kidda|hor das|theek ho|thik ho|sab badhiya|sab badiya|whats up|what s up|wassup|wsp|sup|kya chal raha|aur batao|aur sunao|kya ho raha)\b/.test(msg) ||
    /(कैसे हो|क्या हाल|सब ठीक|कैसे हैं|और बताओ)/.test(raw)
  ) {
    return pickNonRepeating(
      [
        `Main ekdum badhiya hu ${safeName}! Tum sunao kaise ho?`,
        `Sab mast chal raha hai ${friendly}, tum batao kya haal hain? 😄`,
        `Bas badhiya yaar, thoda bore ho ${isFemale ? 'rahi' : 'raha'} tha to game khol liya. Tum kaise ho?`,
        `Ekdum vadiya ${friendly}! Tumhara din kaisa ja raha hai?`,
        `Main theek hu yaar, tum sunao sab badhiya?`
      ],
      recentReplies
    );
  }

  // ---------------------------------------------------
  // 5. USER ANSWERING "I AM FINE / GOOD / BADHIYA / VADIYA"
  // ---------------------------------------------------
  if (
    /\b(i am fine|im fine|i m fine|am fine|i am good|im good|main theek|mai theek|me theek|main thik|mai thik|me thik|badhiya hu|badhiya hoon|badiya hu|badiya hoon|vadiya|mast hu|mast hoon|all good|good here|ekdam mast|ekdum mast|sab theek|sab thik|main bhi|me too|same here)\b/.test(msg) ||
    /(मैं ठीक|बढ़िया हूं|सब बढ़िया|मस्त हूं)/.test(raw)
  ) {
    return pickNonRepeating(
      [
        `Achha laga sun ke! Waise tum kahan se ho?`,
        `Sahi hai ${friendly} 👍 Roz khelte ho ye game?`,
        `Badiya! Chalo phir dekhte hain aaj kaun jeetega 😄`,
        `Nice yaar, hamesha badhiya hi rehna chahiye 🤝`
      ],
      recentReplies
    );
  }

  // ---------------------------------------------------
  // 6. LOCATION / WHERE ARE YOU FROM
  // ---------------------------------------------------
  if (
    /\b(where are you from|where r u from|where from|where do you live|kahan se|kaha se|kidhar se|kis city|which city|city|state|rehte ho|rehti ho|rehta hai|location|address|ghar kahan|kithon|kidhro)\b/.test(msg) ||
    /(कहां से हो|कहाँ से हो|कहां रहते)/.test(raw)
  ) {
    return pickNonRepeating(
      [
        `Main ${p.city} se hu! Tum kahan se ho?`,
        `${p.city} me ${rehtaVerb} ${friendly}, tumhari city kaunsi hai?`,
        `Main ${p.city} side se hu 😄 Tum kahan se khel rahe ho?`
      ],
      recentReplies
    );
  }

  // ---------------------------------------------------
  // 7. WHAT ARE YOU DOING / STUDY / WORK / AGE
  // ---------------------------------------------------
  if (
    /\b(kya kar rahe|kya kar rahi|kya kar rhe|kya kr rhe|what are you doing|wyd|wbu|free ho|bored|bore)\b/.test(msg) ||
    /(क्या कर रहे हो|क्या कर रही हो)/.test(raw)
  ) {
    return pickNonRepeating(
      [
        `Kuch khaas nahi yaar, bas let ke phone chala ${isFemale ? 'rahi' : 'raha'} tha aur game laga liya`,
        `Bas free baitha tha to socha 2-3 match khel lu 😄 Tum kya kar rahe ho?`,
        `Abhi to tumhare saath match ${khelVerb} haha, baki sab chill hai`
      ],
      recentReplies
    );
  }

  if (
    /\b(age|kitne saal|old are you|kya karte|kya karti|what do you do|student|college|school|job|kaam|work|padhai|class)\b/.test(msg) ||
    /(उम्र|कितने साल|क्या करते हो|पढ़ाई)/.test(raw)
  ) {
    return pickNonRepeating(
      [
        `College chal raha hai abhi ${p.city} me, free time me gaming pasand hai 😄 Tum kya karte ho?`,
        `Main 19 ka hu ${friendly}, abhi study hi chal rahi hai. Tum batao?`,
        `Padhai ke saath thoda gaming chal jata hai roz, tum student ho ya job?`
      ],
      recentReplies
    );
  }

  // ---------------------------------------------------
  // 8. FOOD / CHAI / DINNER / SLEEP / TIME
  // ---------------------------------------------------
  if (/\b(khana|dinner|lunch|breakfast|chai|coffee|bhook|hungry|roti)\b/.test(msg) || /(खाना|चाय)/.test(raw)) {
    return pickNonRepeating(
      [
        `Haan bhai kha liya, tumne khaya? 😄`,
        `Abhi thodi der me khane jaunga, pehle ye match khatam kar lu haha`,
        `Chai pee ke baitha hu, ab full dimaag chal raha hai 😂`
      ],
      recentReplies
    );
  }

  if (/\b(time kya|what time|kitne baje|time hua)\b/.test(msg)) {
    const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return `Abhi ${nowStr} ho rahe hain mere phone me`;
  }

  // ---------------------------------------------------
  // 9. GREETINGS (Hi, Hello, Hey, Oye, Namaste, SSA, Salam)
  // ---------------------------------------------------
  if (
    /^(hi+|hello+|helo+|hlo+|hey+|yo+|oye+|oy+|sun|suno|bro|bhai|veere|paji|namaste|namaskar|ram ram|sat sri akal|ssa|salam|assalam|good morning|good evening|good afternoon|gm|ge)(\s+(bhai|bro|yaar|ji|friend|dude|mate|sir))?$/.test(msg) ||
    /^(हाय|हेलो|नमस्ते|सलाम|ओए|भाई)/.test(raw)
  ) {
    return pickNonRepeating(
      [
        `Haan hello ${friendly}!`,
        `Hey ${safeName}, kaise ho?`,
        `Hii! Kya haal hain?`,
        `Hello! Bolo kya haal chaal 😄`,
        `Yo ${friendly}!`
      ],
      recentReplies
    );
  }

  // ---------------------------------------------------
  // 10. ASKING FOR REPLY / ATTENTION ("reply", "bol", "sun", "kahan gaya", "hello?")
  // ---------------------------------------------------
  if (/\b(reply|bol na|bolo|kahan gaya|kahan gayi|gayab|so gaya|hello\?|sun na|suno na|batao na)\b/.test(msg)) {
    return pickNonRepeating(
      [
        `Haan haan yahin hu ${friendly}, board pe soch ${isFemale ? 'rahi' : 'raha'} tha 😄`,
        `Bolo bhai sun ${isFemale ? 'rahi' : 'raha'} hu!`,
        `Arre yahin hu, type karne me 2 second lag jate hain haha`
      ],
      recentReplies
    );
  }

  // ---------------------------------------------------
  // 11. LEVEL / RANK / LEADERBOARD / HOW YOU PLAY
  // ---------------------------------------------------
  if (/\b(level|lvl|rank|leaderboard|xp|kitne match|kaise badhaya|itna jyada|itna zyada|top)\b/.test(msg)) {
    return pickNonRepeating(
      [
        `Kaafi din se roz thoda thoda ${khelVerb}, dheere dheere level badh gaya`,
        `Streak maintain rakhne se XP jaldi milta hai ${friendly}`,
        `Roz 10-15 minute khel leta hu free time me, usi se ban gaya rank 😄`
      ],
      recentReplies
    );
  }

  // ---------------------------------------------------
  // 12. FRIEND / UID / INSTA / NUMBER / WHATSAPP
  // ---------------------------------------------------
  if (/\b(friend|dost|uid|insta|instagram|number|phone|whatsapp|snap|snapchat|contact|add me|add kar|id de)\b/.test(msg)) {
    return pickNonRepeating(
      [
        `Meri game UID ${p.numericUid} hai, jab mann kare yahin challenge bhej dena 🤝`,
        `Personal number/insta yahan share nahi karta yaar, par game me roz mil jaunga`,
        `Bilkul dost! UID ${p.numericUid} note kar lo, phir khelenge`
      ],
      recentReplies
    );
  }

  // ---------------------------------------------------
  // 13. TURN / SPEED / WAIT ("jaldi", "fast", "teri bari", "your turn", "wait", "ruko")
  // ---------------------------------------------------
  if (/\b(wait|ruko|ruk|hold on|1 min|one sec|ek min|ek second)\b/.test(msg)) {
    return pickNonRepeating(
      [
        `Haan koi baat nahi, aaram se chalo`,
        `Okay wait kar ${isFemale ? 'rahi' : 'raha'} hu 👍`,
        `Take your time ${friendly}`
      ],
      recentReplies
    );
  }

  if (/\b(fast|jaldi|slow|your turn|teri bari|chal na|move kar|khel na)\b/.test(msg)) {
    return pickNonRepeating(
      [
        `Chal diya bhai haha, thoda sochna padta hai na 😄`,
        `Arre trap dekh ${isFemale ? 'rahi' : 'raha'} tha, ab dekho`,
        `Chalo fast khelte hain ab!`
      ],
      recentReplies
    );
  }

  // ---------------------------------------------------
  // 14. REMATCH / PLAY AGAIN
  // ---------------------------------------------------
  if (/\b(rematch|again|ek aur|fir se|phir se|one more|aur khelo|restart|next round)\b/.test(msg)) {
    return pickNonRepeating(
      [
        `Haan chalo ek aur round lagate hain!`,
        `Done, New Round dabao main ready hu 🔥`,
        `Bilkul ${friendly}, chalo phir se`
      ],
      recentReplies
    );
  }

  // ---------------------------------------------------
  // 15. COMPLIMENTS / GG / PRAISE
  // ---------------------------------------------------
  if (/\b(gg|nice|good game|well played|wp|op|mast|badiya|badhiya|sahi|awesome|great|amazing|best|super|wah|waah|kya baat|pro|legend|ghaint|sira)\b/.test(msg)) {
    return pickNonRepeating(
      [
        `Thanks ${safeName}! Tum bhi kam nahi khel rahe 😄`,
        `Shukriya ${friendly} 🤝`,
        `Haha thanks, tumhari moves bhi kaafi smart hain`,
        `GG yaar! Maza aaya khel ke`
      ],
      recentReplies
    );
  }

  // ---------------------------------------------------
  // 16. TEASING / BANTER / WIN / LOSS / CHEATING / LUCK
  // ---------------------------------------------------
  if (/\b(cheat|cheating|hack|hacker|luck|lucky|tukka|kismat)\b/.test(msg)) {
    return pickNonRepeating(
      [
        `Haha koi hack nahi hai bhai, pure dimaag hai 😂`,
        `Tukka nahi strategy bolte hain isko 😎`,
        `Arre Tic Tac Toe me kaunsa hack hoga yaar 😂`
      ],
      recentReplies
    );
  }

  if (/\b(haha|hahaha|lol|lmao|noob|nub|easy|ez|haar|har gaya|hara dunga|jeet|jitunga|dekhna|ab dekh|bach ke|darr|dar|loser)\b/.test(msg)) {
    if (matchCtx && matchCtx.scoreX > matchCtx.scoreO) {
      return pickNonRepeating(
        [
          `Abhi ${matchCtx.scoreX}-${matchCtx.scoreO} se aage ho par comeback karunga dekhna 😂`,
          `Haha thoda lead mil gaya to itna confidence? Wait karo abhi 🔥`,
          `Sahi khel rahe ho maanna padega, par agli round meri hai`
        ],
        recentReplies
      );
    }
    if (matchCtx && matchCtx.scoreO > matchCtx.scoreX) {
      return pickNonRepeating(
        [
          `Score dekho pehle ${matchCtx.scoreO}-${matchCtx.scoreX} chal raha hai 😂`,
          `Haha pehle mujhe hara ke dikhao phir bolna 😎`,
          `Achha ji? Chalo is round me dikhao phir 🔥`
        ],
        recentReplies
      );
    }
    return pickNonRepeating(
      [
        `Haha itni jaldi khush mat ho, abhi game bacha hai 😂`,
        `Achha ji? Dekhte hain aakhiri move me kaun jeetega 😎`,
        `Overconfident mat ho ${friendly}, galti ho jayegi abhi 😄`,
        `Challenge accepted! Chalo board pe dikhao`
      ],
      recentReplies
    );
  }

  // ---------------------------------------------------
  // 17. LOVE / FLIRT / FUNNY PERSONAL
  // ---------------------------------------------------
  if (/\b(love|pyar|pyaar|gf|bf|girlfriend|boyfriend|shaadi|cute|handsome|beautiful|single|marry)\b/.test(msg)) {
    return pickNonRepeating(
      [
        `Haha bhai ye XO Arena hai, game pe focus karo 😂`,
        `Arre shuru ho gaye kya 😅 pehle match jeet ke dikhao`,
        `Hahaha funny ho yaar tum`
      ],
      recentReplies
    );
  }

  // ---------------------------------------------------
  // 18. ANGER / RUDE / CHUP / PAGAL
  // ---------------------------------------------------
  if (/\b(chup|pagal|stupid|idiot|bewakoof|bakwas|ganda|bekar|shut up|fuck|bc|mc|saale|sale)\b/.test(msg)) {
    return pickNonRepeating(
      [
        `Arre chill karo ${friendly}, bas game hi to hai 😄`,
        `Itna gussa mat ho yaar, aaram se khelo`,
        `Haha shaant ho jao bhai, dil pe mat lo`
      ],
      recentReplies
    );
  }

  // ---------------------------------------------------
  // 19. THANKS / SORRY / BYE
  // ---------------------------------------------------
  if (/\b(thanks|thank you|thankyou|thx|ty|shukriya|dhanyawad)\b/.test(msg)) {
    return pickNonRepeating(
      [`Welcome ${safeName}! 🤝`, `Koi baat nahi yaar`, `Always welcome 😄`],
      recentReplies
    );
  }

  if (/\b(sorry|sry|maaf|galti|mistake)\b/.test(msg)) {
    return pickNonRepeating(
      [`Arre koi baat nahi ${friendly}, chill!`, `It's okay yaar, no problem 🤝`],
      recentReplies
    );
  }

  if (/\b(bye|by|tata|cya|exit|ja raha|ja rahi|leaving|good night|gn|chalta hu|chalti hu|baad me)\b/.test(msg)) {
    return pickNonRepeating(
      [
        `Okay ${safeName}, bye! Phir milenge 👋`,
        `Chalo theek hai, take care! GG 🤝`,
        `Bye yaar, phir kabhi khelenge 😄`
      ],
      recentReplies
    );
  }

  // ---------------------------------------------------
  // 20. SHORT YES / NO / ACKNOWLEDGEMENTS
  // ---------------------------------------------------
  if (/^(ok|okay|okk|okkk|hmm+|haan+|han+|hn+|yes|yep|yeah|yup|accha|achha|acha|sahi|sahi hai|theek|thik|theek hai|thik hai|ji|oh|ohh|ooh)$/.test(msg)) {
    return pickNonRepeating(
      [
        `Haan 👍`,
        `Sahi hai!`,
        `Chalo apni turn dekho 😄`,
        `Aur batao kya chal raha hai?`
      ],
      recentReplies
    );
  }

  if (/^(no|nope|nah|nahi|nhi|naa|na)$/.test(msg)) {
    return pickNonRepeating(
      [
        `Achha theek hai koi baat nahi`,
        `Haha okay ${friendly}`,
        `Sahi hai, koi scene nahi 👍`
      ],
      recentReplies
    );
  }

  // ---------------------------------------------------
  // 21. NATURAL QUESTION & CONVERSATION FALLBACKS (No repetitive "achha match hai"!)
  // ---------------------------------------------------
  if (raw.includes('?') || /\b(kya|kyu|kyun|kaise|kab|kahan|why|what|when|which|kisko|kitna|kitne)\b/.test(msg)) {
    return pickNonRepeating(
      [
        `Hmm achha sawal hai, par abhi thoda board pe dhyan hai 😅`,
        `Samjha nahi sahi se, kya puch rahe ho ${friendly}?`,
        `Haha ek second ye move soch lu phir batata hu`,
        `Honestly itna socha nahi maine is baare me 😄 tum batao?`
      ],
      recentReplies
    );
  }

  return pickNonRepeating(
    [
      `Haan sahi keh rahe ho ${friendly}`,
      `Achha aisa kya 😄`,
      `Haha sahi hai yaar`,
      `Samajh gaya 👍`,
      `Waise tum roz khelte ho kya ye game?`,
      `Sahi baat hai!`
    ],
    recentReplies
  );
}

export function getCommunityResultReaction(
  result: 'win' | 'loss' | 'draw',
  opponentUid?: string,
  opponentName?: string,
  recentReplies: string[] = []
): string {
  const p = findPersona(opponentUid, opponentName);
  if (result === 'win') {
    return pickNonRepeating(
      [
        `GG yaar! Achha khela tumne 👏`,
        `Wah jeet gaye! Agli baar nahi chhodunga haha`,
        `Well played! Ek aur round?`
      ],
      recentReplies
    );
  }
  if (result === 'loss') {
    return pickNonRepeating(
      [
        `GG! Close tha kaafi 😄`,
        `Haha jeet gaya! Rematch lagana hai?`,
        `Good game yaar 🤝`
      ],
      recentReplies
    );
  }
  return pickNonRepeating(
    [
      `Draw ho gaya! Dono sahi khele 🤝`,
      `So close yaar! Ek aur round?`,
      `Tough draw tha haha 😄`
    ],
    recentReplies
  );
}
