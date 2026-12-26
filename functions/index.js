/**
 * Firebase Cloud Functions — Sonit Portfolio Gaming Sync
 *
 * Functions:
 *   syncSteamGames      — Scheduled, every morning at 06:00 IST
 *   syncPSNGames        — Scheduled, every morning at 06:15 IST
 *   triggerGamingSync   — HTTPS Callable (admin on-demand from any device)
 *   savePsnLogin        — HTTPS Callable (admin saves a new PlayStation login)
 */

const { isDeepStrictEqual } = require("node:util");
const { onSchedule } = require("firebase-functions/v2/scheduler");
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const { defineString } = require("firebase-functions/params");
const fetch = (...args) => import("node-fetch").then(({ default: f }) => f(...args));

// PSN API imports
const {
  exchangeNpssoForCode,
  exchangeCodeForAccessToken,
  exchangeRefreshTokenForAuthTokens,
  getUserTitles,
  getUserPlayedGames,
} = require("psn-api");

initializeApp();
const FIRESTORE_DATABASE_ID = process.env.FIRESTORE_DATABASE_ID;
const db = FIRESTORE_DATABASE_ID ? getFirestore(FIRESTORE_DATABASE_ID) : getFirestore();

// ── Environment params ─────────────────────────────────────────────────────
const STEAM_API_KEY = defineString("STEAM_API_KEY");
const STEAM_ID = defineString("STEAM_ID");
const ADMIN_UID = defineString("ADMIN_UID");

// ── The sync's own records ─────────────────────────────────────────────────
// The PlayStation login. firestore.rules let no browser read it, not even the admin's.
const psnLogin = db.doc("secrets/psn");
// How the last syncs went and how long the login lasts, for Admin > Gaming.
const syncStatus = db.doc("userStats/gamingSync");

// ── Helpers ────────────────────────────────────────────────────────────────
function parsePlayDuration(durationStr) {
  if (!durationStr) return { hours: 0, minutes: 0 };
  const h = (durationStr.match(/(\d+)H/) || [])[1] || 0;
  const m = (durationStr.match(/(\d+)M/) || [])[1] || 0;
  const hours = parseInt(h, 10);
  const minutes = parseInt(m, 10);
  return {
    hours: Math.round((hours + minutes / 60) * 10) / 10,
    minutes: hours * 60 + minutes,
  };
}

function cleanTitle(str) {
  return (str || "")
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/[™®©]/g, "")
    .replace(/\s*\([^)]*\)/g, " ")
    .replace(/\s*ps[45].*$/i, "")
    .replace(/\s+trophies\s*$/i, "")
    .replace(/[:\-–—_]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeTitle(str) {
  return cleanTitle(str);
}

const PSN_TITLE_ALIASES = {
  "marvel's spider man remastered": "marvel's spider man",
  "assassin's creed ii": "assassin's creed the ezio collection",
  "little nightmares enhanced edition": "little nightmares",
  "five nights at freddys help wanted": "five nights at freddy's vr help wanted",
};

function matchPlayInfo(trophyTitleName, playMap) {
  const cleaned = cleanTitle(trophyTitleName);
  if (playMap.has(cleaned)) return playMap.get(cleaned);
  const alias = PSN_TITLE_ALIASES[cleaned];
  if (alias && playMap.has(alias)) return playMap.get(alias);
  for (const [key, val] of playMap.entries()) {
    if (key.length > 5 && (cleaned.startsWith(key) || key.startsWith(cleaned))) {
      return val;
    }
  }
  return null;
}

const toIso = (time) => (time ? new Date(time).toISOString() : null);

/** By hours. Older PlayStation games have none, so their trophies stand in. */
function getDifficulty({ playtimeHours, achievementsUnlocked: unlocked }) {
  const hours = Number(playtimeHours) || (unlocked >= 50 ? 50 : unlocked >= 20 ? 25 : 5);
  if (hours >= 50) return { difficulty: "epic", xpValue: 500 };
  if (hours >= 20) return { difficulty: "challenging", xpValue: 250 };
  if (hours <= 5) return { difficulty: "casual", xpValue: 50 };
  return { difficulty: "moderate", xpValue: 100 };
}

const isFinished = (game) =>
  game?.trophies?.platinum > 0 ||
  (game?.achievementsTotal > 0 && game.achievementsUnlocked === game.achievementsTotal);

/**
 * Saves the games that changed, so "Recently Updated" in the admin keeps its meaning.
 * Finishing a game marks it as completed, and its difficulty follows its hours,
 * but neither overrules what the admin has set since.
 */
async function saveGames(games, stored) {
  const now = FieldValue.serverTimestamp();
  const changed = [];
  for (const { id, ...game } of games) {
    const before = stored.get(id);
    if (isFinished(game) && !isFinished(before)) game.status = "completed";
    const { difficulty, xpValue } = before ?? {};
    if (!before || isDeepStrictEqual({ difficulty, xpValue }, getDifficulty(before))) {
      Object.assign(game, getDifficulty(game));
    }
    if (Object.keys(game).some((key) => !isDeepStrictEqual(game[key], before?.[key]))) {
      changed.push({
        ref: db.collection("gamingProgress").doc(id),
        data: { ...game, lastSyncedAt: now, updatedAt: now, ...(before ? {} : { createdAt: now }) },
      });
    }
  }

  const BATCH_SIZE = 400;
  for (let i = 0; i < changed.length; i += BATCH_SIZE) {
    const batch = db.batch();
    // Merging keeps whatever only the admin knows.
    changed.slice(i, i + BATCH_SIZE).forEach(({ ref, data }) => batch.set(ref, data, { merge: true }));
    await batch.commit();
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Steam Sync Logic
// ─────────────────────────────────────────────────────────────────────────────
async function doSteamSync() {
  const steamKey = STEAM_API_KEY.value();
  const steamId = STEAM_ID.value();

  if (!steamKey || !steamId) {
    throw new Error("Missing STEAM_API_KEY or STEAM_ID environment variables.");
  }

  // 1. Fetch owned games
  const ownedUrl = `https://api.steampowered.com/IPlayerService/GetOwnedGames/v0001/?key=${steamKey}&steamid=${steamId}&format=json&include_appinfo=1&include_played_free_games=1`;
  const ownedRes = await fetch(ownedUrl).catch(() => {
    throw new Error("Steam could not be reached."); // The original message contains the key.
  });
  if (!ownedRes.ok) {
    throw new Error(`Steam API error: HTTP ${ownedRes.status}`);
  }
  const ownedData = await ownedRes.json();
  const rawGames = ownedData.response?.games || [];

  // Pre-fetch existing Steam documents to safeguard against overwriting user curation (isPublic, status, notes, rating, etc.)
  const existingSnaps = await db.collection("gamingProgress").where("platform", "==", "steam").get();
  const existingMap = new Map();
  existingSnaps.forEach((doc) => existingMap.set(doc.id, doc.data()));

  // 2. Build game objects
  const games = rawGames.map((g) => {
    const hours = Math.round((g.playtime_forever / 60) * 10) / 10;
    const docId = `steam_${g.appid}`;
    const existing = existingMap.get(docId);

    const safeHours = Math.max(hours, Number(existing?.playtimeHours) || 0);
    const safeMinutes = Math.max(g.playtime_forever, Number(existing?.playtimeMinutes) || 0);

    return {
      id: docId,
      steamAppId: g.appid,
      title: existing?.title || g.name,
      platform: "steam",
      genre: existing?.genre || "",
      playtimeHours: safeHours,
      playtimeMinutes: safeMinutes,
      lastPlayedAt: toIso(g.rtime_last_played * 1000) ?? existing?.lastPlayedAt ?? null,
      coverArtUrl: existing?.coverArtUrl || `https://steamcdn-a.akamaihd.net/steam/apps/${g.appid}/header.jpg`,
      status: existing?.status || (safeHours > 0 ? "in_progress" : "not_started"),
      priority: existing?.priority || (safeHours >= 20 ? "high" : "medium"),
      achievementsTotal: Number(existing?.achievementsTotal) || 0,
      achievementsUnlocked: Number(existing?.achievementsUnlocked) || 0,
      trophies: existing?.trophies || { platinum: 0, gold: 0, silver: 0, bronze: 0 },
      rating: existing?.rating ?? null,
      personalNotes: existing?.personalNotes || "",
      isPublic: existing ? Boolean(existing.isPublic) : false,
      order: existing?.order ?? 99,
    };
  });

  // 3. Fetch achievements in parallel for played games
  await Promise.allSettled(
    games.map(async (game) => {
      if (game.playtimeMinutes > 0) {
        try {
          const achUrl = `https://api.steampowered.com/ISteamUserStats/GetPlayerAchievements/v0001/?appid=${game.steamAppId}&key=${steamKey}&steamid=${steamId}`;
          const achRes = await fetch(achUrl);
          if (achRes.ok) {
            const achData = await achRes.json();
            const stats = achData.playerstats;
            if (stats && Array.isArray(stats.achievements)) {
              game.achievementsTotal = stats.achievements.length;
              game.achievementsUnlocked = stats.achievements.filter(
                (a) => a.achieved === 1
              ).length;
            }
          }
        } catch {
          // Ignore — game may have no achievements or restricted stats
        }
      }
    })
  );

  // 4. Save to Firestore
  await saveGames(games, existingMap);

  return { synced: games.length, platform: "steam" };
}

// ─────────────────────────────────────────────────────────────────────────────
// PSN Sync Logic
// ─────────────────────────────────────────────────────────────────────────────

/** Signs in with the login a browser gets at PlayStation, which Sony calls NPSSO. */
async function signInToPsn(npsso) {
  const code = await exchangeNpssoForCode(npsso).catch((err) => {
    throw /NPSSO/.test(err.message) ? new Error("PlayStation doesn't accept this login.") : err;
  });
  const auth = await exchangeCodeForAccessToken(code);
  if (!auth.accessToken) throw new Error("PlayStation gave no access.");
  return auth;
}

/**
 * Each sign-in can be refreshed for ten days before the login is needed again.
 * Fewer sign-ins are safer: Sony is said to cancel a login that is used too often.
 */
async function getPsnAccessToken() {
  const { npsso, refreshToken } = (await psnLogin.get()).data() ?? {};
  if (!npsso) throw new Error("No PlayStation login is saved.");

  const refreshed = await exchangeRefreshTokenForAuthTokens(refreshToken);
  if (refreshed.accessToken) return refreshed.accessToken;

  const auth = await signInToPsn(npsso);
  await psnLogin.update({ refreshToken: auth.refreshToken ?? null });
  return auth.accessToken;
}

async function doPSNSync() {
  // 1. Authenticate
  const accessToken = await getPsnAccessToken();

  // Pre-fetch existing PSN documents to safeguard against overwriting non-zero playtimes
  const existingSnaps = await db.collection("gamingProgress").where("platform", "==", "psn").get();
  const existingMap = new Map();
  existingSnaps.forEach((doc) => existingMap.set(doc.id, doc.data()));

  // 2. Fetch played games (contains exact playtime & durations) and trophy titles in parallel
  const [playedRes, titlesRes] = await Promise.all([
    getUserPlayedGames({ accessToken }, "me", { limit: 100 }).catch((err) => {
      console.error("[PSN Sync] getUserPlayedGames error:", err?.message || err);
      return { titles: [] };
    }),
    getUserTitles({ accessToken }, "me", { limit: 200 }),
  ]);

  const playedTitles = playedRes.titles || [];
  const allTitles = titlesRes.trophyTitles;
  // The library passes PlayStation's errors on as a normal answer.
  if (!allTitles) {
    throw new Error(titlesRes.error?.message || "PlayStation sent no trophy list.");
  }

  // 3. Build lookup map from played games (playtime, playCount, categories, dates)
  const playMap = new Map();
  for (const item of playedTitles) {
    const parsed = parsePlayDuration(item.playDuration);
    const cleaned = cleanTitle(item.name || item.localizedName);
    playMap.set(cleaned, {
      playtimeHours: parsed.hours,
      playtimeMinutes: parsed.minutes,
      playCount: item.playCount || 0,
      firstPlayed: item.firstPlayedDateTime || null,
      // Newest first, so a PS5 game played after its PS4 version counts.
      lastPlayed: playMap.get(cleaned)?.lastPlayed || item.lastPlayedDateTime || null,
      category: item.category || "",
      imageUrl: item.imageUrl || item.localizedImageUrl || "",
      genres: item.concept?.genres?.join(", ") || "",
    });
  }

  // 4. Build game objects
  const games = allTitles.map((title) => {
    const npCommunicationId = title.npCommunicationId;
    const docId = `psn_${npCommunicationId}`;

    const playInfo = matchPlayInfo(title.trophyTitleName, playMap) || {};
    let hours = playInfo.playtimeHours || 0;
    let minutes = playInfo.playtimeMinutes || Math.round(hours * 60);
    let playCount = playInfo.playCount || 0;
    let genre = playInfo.genres || "";

    // Safeguard: If playInfo returned 0 hours, preserve existing valid playtime in DB
    const existing = existingMap.get(docId);
    if (hours === 0 && existing && (Number(existing.playtimeHours) > 0 || Number(existing.playtimeMinutes) > 0)) {
      hours = Number(existing.playtimeHours) || Math.round((Number(existing.playtimeMinutes) / 60) * 10) / 10;
      minutes = Number(existing.playtimeMinutes) || Math.round(hours * 60);
      playCount = Number(existing.playCount) || playCount;
      if (!genre && existing.genre) genre = existing.genre;
    }

    // PlayStation's list already has the trophy counts.
    const { platinum, gold, silver, bronze } = title.definedTrophies;
    const {
      platinum: earnedPlatinum,
      gold: earnedGold,
      silver: earnedSilver,
      bronze: earnedBronze,
    } = title.earnedTrophies;
    const totalTrophies = platinum + gold + silver + bronze;
    const earnedTrophies = earnedPlatinum + earnedGold + earnedSilver + earnedBronze;
    const completionPct = totalTrophies > 0 ? Math.round((earnedTrophies / totalTrophies) * 100) : 0;

    const defaultStatus = (earnedTrophies > 0 || hours > 0) ? "in_progress" : "not_started";

    return {
      id: docId,
      psnCommunicationId: npCommunicationId,
      title: existing?.title || title.trophyTitleName,
      platform: "psn",
      genre: existing?.genre || genre,
      playtimeHours: Math.max(hours, Number(existing?.playtimeHours) || 0),
      playtimeMinutes: Math.max(minutes, Number(existing?.playtimeMinutes) || 0),
      playCount: Math.max(playCount, Number(existing?.playCount) || 0),
      lastPlayedAt: toIso(playInfo.lastPlayed) ?? existing?.lastPlayedAt ?? null,
      coverArtUrl: existing?.coverArtUrl || title.trophyTitleIconUrl || playInfo.imageUrl || "",
      status: existing?.status || defaultStatus,
      priority: existing?.priority || ((completionPct >= 50 || hours >= 20) ? "high" : "medium"),
      achievementsTotal: totalTrophies,
      achievementsUnlocked: earnedTrophies,
      trophies: {
        platinum: earnedPlatinum,
        gold: earnedGold,
        silver: earnedSilver,
        bronze: earnedBronze,
      },
      trophyTotals: { platinum, gold, silver, bronze },
      rating: existing?.rating ?? null,
      personalNotes: existing?.personalNotes || "",
      isPublic: existing ? Boolean(existing.isPublic) : false,
      order: existing?.order ?? 99,
    };
  });

  // 5. Save to Firestore
  await saveGames(games, existingMap);

  return { synced: games.length, platform: "psn" };
}

// ─────────────────────────────────────────────────────────────────────────────
// Exported Cloud Functions
// ─────────────────────────────────────────────────────────────────────────────

const LIMITS = { timeoutSeconds: 540, memory: "512MiB" };
const CALLABLE = {
  ...LIMITS,
  enforceAppCheck: false, // Set to true once App Check is confirmed working
};
const SYNCS = { steam: doSteamSync, psn: doPSNSync };

/** Runs a sync and notes how it went, for Admin > Gaming. */
async function runSync(platform) {
  try {
    const result = await SYNCS[platform]();
    const outcome = { syncedAt: new Date().toISOString(), error: null };
    await syncStatus.set({ [platform]: outcome }, { merge: true });
    return result;
  } catch (err) {
    await syncStatus.set({ [platform]: { error: err.message } }, { merge: true });
    throw err;
  }
}

const everyMorning = (schedule, platform) =>
  onSchedule({ ...LIMITS, schedule, timeZone: "Asia/Kolkata" }, async () => {
    const { synced } = await runSync(platform);
    console.log(`[${platform}] ${synced} games synced.`);
  });

// Early enough that last night's games are on the site when the day starts.
exports.syncSteamGames = everyMorning("0 6 * * *", "steam");
exports.syncPSNGames = everyMorning("15 6 * * *", "psn");

function requireAdmin(request) {
  if (!request.auth || request.auth.uid !== ADMIN_UID.value()) {
    throw new HttpsError("permission-denied", "Only the admin can do this.");
  }
}

/**
 * HTTPS Callable: triggerGamingSync
 * On-demand trigger — callable from the Admin UI on any device.
 * Only the admin UID is allowed.
 *
 * Client usage:
 *   const fn = httpsCallable(functions, 'triggerGamingSync');
 *   const result = await fn({ platform: 'steam' | 'psn' | 'both' });
 */
exports.triggerGamingSync = onCall(CALLABLE, async (request) => {
  requireAdmin(request);
  const platform = request.data?.platform || "both";
  const results = {};
  for (const name of Object.keys(SYNCS)) {
    if (platform !== name && platform !== "both") continue;
    results[name] = await runSync(name).catch((err) => ({ error: err.message }));
  }
  return { success: true, results };
});

/**
 * HTTPS Callable: savePsnLogin
 * Saves the PlayStation login pasted in Admin > Gaming and syncs with it.
 * Sony ends every login after about 60 days, and only signing in again gives a new one.
 */
exports.savePsnLogin = onCall(CALLABLE, async (request) => {
  requireAdmin(request);
  const page = String(request.data?.page ?? "").slice(0, 5000);
  const npsso = /(?<![\w-])[\w-]{64}(?![\w-])/.exec(page)?.[0];
  if (!npsso) {
    throw new HttpsError(
      "invalid-argument",
      "There is no login in this text. Sign in at PlayStation first, then open the login page again and copy all of it."
    );
  }
  const auth = await signInToPsn(npsso).catch((err) => {
    throw new HttpsError("failed-precondition", `${err.message} Sign in there again and copy the page once more.`);
  });

  // The page also says how many seconds the login has left.
  const seconds = Number(/expires_in\D+(\d+)/.exec(page)?.[1]) || 60 * 24 * 60 * 60;
  const loginUntil = new Date(Date.now() + seconds * 1000).toISOString();
  await psnLogin.set({ npsso, refreshToken: auth.refreshToken ?? null, savedAt: new Date().toISOString() });
  await syncStatus.set({ psn: { loginUntil, error: null } }, { merge: true });

  return runSync("psn").catch((err) => ({ error: err.message }));
});

// messages.js, which emails the owner about contact form messages, is not exported yet: its
// secrets SMTP_USER and SMTP_PASS don't exist, and without them Firebase deploys nothing here.
