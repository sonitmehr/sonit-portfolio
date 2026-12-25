import React, { useLayoutEffect, useRef, useState } from "react";
import { SupercellIcon } from "./GamingIcons";
import "./ClashOfClansModal.css";

/** Open for as long as it is rendered. */
export default function ClashOfClansModal({ onClose, cocData, onRefresh }) {
  const [activeTab, setActiveTab] = useState("village");
  const [refreshing, setRefreshing] = useState(false);
  const dialogRef = useRef(null);
  const boxRef = useRef(null);
  const tabsRef = useRef(null);
  const bodyRef = useRef(null);

  // A native dialog keeps focus inside, and hands it back when closed.
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    // Otherwise it opens with a focus ring around the ✕.
    boxRef.current.focus({ preventScroll: true });
    document.body.style.overflow = "hidden";
    return () => {
      dialog.close();
      document.body.style.overflow = "";
    };
  }, []);

  const player = cocData;
  const clan = cocData.clanDetails || cocData.clan || null;
  const heroes = cocData.heroes || [];
  const heroEquipment = cocData.heroEquipment || [];
  const spells = cocData.spells || [];
  const achievements = cocData.achievements || [];

  const homeHeroes = heroes.filter((h) => h.village === "home");
  const builderHeroes = heroes.filter((h) => h.village === "builderBase");

  const epicEquipmentNames = new Set([
    "Giant Gauntlet",
    "Frozen Arrow",
    "Electro Boots",
    "Spiky Ball",
    "Fireball",
    "Magic Mirror",
    "Dark Crown",
    "Action Figure",
  ]);

  // The second part of a name is left out on phones.
  const tabs = [
    ["village", "🏰", "Village", "& Clan"],
    ["heroes", "👑", "Heroes", `& Equipment (${heroes.length})`],
    ["spells", "🧪", "Spells", "& Army"],
    [
      "achievements",
      "🏆",
      "Achievements",
      `(${achievements.filter((a) => a.stars === 3).length} Completed)`,
    ],
  ];

  // Every tab starts at its top. On phones the whole box scrolls, elsewhere only the body does.
  const showTab = (id) => {
    const box = boxRef.current;
    const body = bodyRef.current;
    setActiveTab(id);
    body.scrollTop = 0;
    box.scrollTop = Math.min(box.scrollTop, body.offsetTop - tabsRef.current.offsetHeight);
  };

  const handleRefreshClick = async () => {
    if (onRefresh && !refreshing) {
      setRefreshing(true);
      try {
        await onRefresh();
      } finally {
        setRefreshing(false);
      }
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="coc-modal-overlay"
      aria-label="Clash of Clans village"
      onClick={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div
        ref={boxRef}
        className="coc-modal-container"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button className="coc-modal-close" onClick={onClose} aria-label="Close modal">
          ✕
        </button>

        {/* Hero Header */}
        <header className="coc-modal-header">
          <div className="coc-modal-header-bg" />
          <div className="coc-modal-header-content">
            <div className="coc-header-badges">
              <span className="coc-tag-supercell">
                <SupercellIcon size={14} /> Supercell
              </span>
              <span className="coc-tag-live">
                <span className="coc-live-dot" /> Live API
              </span>
              <span className="coc-player-tag">{player.tag}</span>
            </div>

            <div className="coc-player-identity">
              <div className="coc-header-avatar-wrap">
                <img
                  src="/icons/gaming/coc/clash-of-clans-cover.jpg"
                  alt="Clash of Clans Barbarian King"
                  className="coc-header-avatar-img"
                  loading="lazy"
                />
              </div>
              <div className="coc-th-badge">
                <span className="coc-th-num">{player.townHallLevel || 16}</span>
                <span className="coc-th-label">TH</span>
              </div>
              <div className="coc-name-wrap">
                <h2 className="coc-player-name">{player.name || "BARB KING"}</h2>
                <div className="coc-subtitle-row">
                  <span className="coc-level-pill">⭐ Level {player.expLevel}</span>
                  <span className="coc-stars-pill">⚔️ {player.warStars?.toLocaleString()} War Stars</span>
                  {clan && (
                    <span className="coc-clan-pill">
                      🛡️ {clan.name} (Lv {clan.clanLevel})
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Quick Stat Bar */}
            <div className="coc-quick-stats">
              <div className="coc-quick-stat-box">
                <span className="coc-stat-label">Town Hall</span>
                <span className="coc-stat-val text-gold">Level {player.townHallLevel}</span>
                <span className="coc-stat-sub">Weapon Lv {player.townHallWeaponLevel || 1}</span>
              </div>
              <div className="coc-quick-stat-box">
                <span className="coc-stat-label">Builder Hall</span>
                <span className="coc-stat-val text-cyan">Level {player.builderHallLevel || 10}</span>
                <span className="coc-stat-sub">{player.builderBaseTrophies} 🏆 ({player.builderBaseLeague?.name || "Emerald"})</span>
              </div>
              <div className="coc-quick-stat-box">
                <span className="coc-stat-label">Best Trophies</span>
                <span className="coc-stat-val text-purple">{player.bestTrophies?.toLocaleString() || 5012} 🏆</span>
                <span className="coc-stat-sub">Legends Record</span>
              </div>
              <div className="coc-quick-stat-box">
                <span className="coc-stat-label">Capital Contribution</span>
                <span className="coc-stat-val text-orange">{player.clanCapitalContributions?.toLocaleString()}</span>
                <span className="coc-stat-sub">Capital Gold</span>
              </div>
            </div>
          </div>
        </header>

        {/* Tab Navigation */}
        <nav className="coc-modal-nav">
          <div ref={tabsRef} className="coc-tabs">
            {tabs.map(([id, icon, name, rest]) => (
              <button
                key={id}
                className={`coc-tab-btn ${activeTab === id ? "active" : ""}`}
                onClick={() => showTab(id)}
              >
                <span className="coc-tab-icon">{icon}</span> {name}
                <span className="coc-tab-rest"> {rest}</span>
              </button>
            ))}
          </div>

          <div className="coc-nav-actions">
            <a
              href={`https://link.clashofclans.com/en?action=OpenPlayerProfile&tag=${(player.tag || "").replace("#", "")}`}
              target="_blank"
              rel="noopener noreferrer"
              className="coc-deeplink-btn"
              title="Open player profile and live base directly in Clash of Clans"
            >
              ⚔️ Open in Game
            </a>

            {onRefresh && (
              <button
                className="coc-refresh-btn"
                onClick={handleRefreshClick}
                disabled={refreshing}
                title="Refresh live stats from Clash of Clans API"
              >
                {refreshing ? "🔄 Refreshing…" : "🔄 Refresh"}
              </button>
            )}
          </div>
        </nav>


        {/* Modal Body */}
        <main ref={bodyRef} className="coc-modal-body" tabIndex={0}>
          {/* TAB 1: HEROES & EQUIPMENT */}
          {activeTab === "heroes" && (
            <div className="coc-tab-pane">
              <div className="coc-section-heading">
                <h3>Home Village Heroes</h3>
                <span className="coc-section-desc">Upgraded heroes with active levels and maximum caps</span>
              </div>
              <div className="coc-heroes-grid">
                {homeHeroes.map((hero) => {
                  const isMax = hero.level === hero.maxLevel;
                  const pct = Math.round((hero.level / hero.maxLevel) * 100);
                  return (
                    <div key={hero.name} className={`coc-hero-card ${isMax ? "maxed" : ""}`}>
                      <div className="coc-hero-header">
                        <span className="coc-hero-name">{hero.name}</span>
                        <span className={`coc-hero-level ${isMax ? "max-level" : ""}`}>
                          Lv {hero.level} / {hero.maxLevel}
                        </span>
                      </div>
                      <div className="coc-progress-bar-wrap">
                        <div className="coc-progress-bar-fill hero-fill" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="coc-hero-sub">
                        {isMax ? "⭐ MAX LEVEL REACHED" : `${pct}% to max cap`}
                      </span>
                    </div>
                  );
                })}
              </div>

              {builderHeroes.length > 0 && (
                <>
                  <div className="coc-section-heading mt-6">
                    <h3>Builder Base Heroes</h3>
                    <span className="coc-section-desc">Mechanical champions of the second village</span>
                  </div>
                  <div className="coc-heroes-grid">
                    {builderHeroes.map((hero) => {
                      const isMax = hero.level === hero.maxLevel;
                      const pct = Math.round((hero.level / hero.maxLevel) * 100);
                      return (
                        <div key={hero.name} className={`coc-hero-card ${isMax ? "maxed" : ""}`}>
                          <div className="coc-hero-header">
                            <span className="coc-hero-name">{hero.name}</span>
                            <span className={`coc-hero-level ${isMax ? "max-level" : ""}`}>
                              Lv {hero.level} / {hero.maxLevel}
                            </span>
                          </div>
                          <div className="coc-progress-bar-wrap">
                            <div className="coc-progress-bar-fill builder-fill" style={{ width: `${pct}%` }} />
                          </div>
                          <span className="coc-hero-sub">
                            {isMax ? "⭐ MAX LEVEL REACHED" : `${pct}% to max cap`}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}

              {/* Hero Equipment */}
              <div className="coc-section-heading mt-6">
                <div className="coc-heading-with-badge">
                  <h3>Hero Equipment Arsenal</h3>
                  <span className="coc-epic-badge">✨ Epic & Common Gear</span>
                </div>
                <span className="coc-section-desc">Upgraded abilities and passive stats for battle</span>
              </div>
              <div className="coc-equipment-grid">
                {heroEquipment.map((eq) => {
                  const isEpic = epicEquipmentNames.has(eq.name);
                  const isMax = eq.level === eq.maxLevel;
                  const pct = Math.round((eq.level / eq.maxLevel) * 100);
                  return (
                    <div
                      key={eq.name}
                      className={`coc-eq-card ${isEpic ? "epic" : "common"} ${isMax ? "maxed" : ""}`}
                    >
                      <div className="coc-eq-header">
                        <span className="coc-eq-title">{eq.name}</span>
                        {isEpic && <span className="coc-eq-type">EPIC</span>}
                      </div>
                      <div className="coc-eq-level-row">
                        <span className="coc-eq-level">
                          Level {eq.level} <span className="coc-eq-max">/ {eq.maxLevel}</span>
                        </span>
                        {isMax && <span className="coc-eq-max-tag">MAX</span>}
                      </div>
                      <div className="coc-progress-bar-wrap">
                        <div
                          className={`coc-progress-bar-fill ${isEpic ? "epic-fill" : "common-fill"}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 1: VILLAGE & CLAN */}
          {activeTab === "village" && (
            <div className="coc-tab-pane">
              {/* 1. Town Hall 16 Base Layout Showcase */}
              <div className="coc-section-heading">
                <div className="coc-heading-with-badge">
                  <h3>🏰 Active Town Hall 16 Village Layout</h3>
                  <span className="coc-epic-badge">War & Trophy Layout</span>
                </div>
                <span className="coc-section-desc">
                  Current war & defense layout showing Giga Inferno weapon, monolith defense, and core compartments
                </span>
              </div>

              <div className="coc-base-showcase-box">
                <div className="coc-base-img-container">
                  <img
                    src="/icons/gaming/coc/clash-of-clans-base.webp"
                    alt="Town Hall 16 Village Base Layout"
                    className="coc-base-full-img"
                    loading="lazy"
                  />
                </div>
                <div className="coc-base-footer-bar">
                  <div className="coc-base-status-tag">
                    <span className="coc-dot-indicator green" /> TH16 War & Defense Layout
                  </div>
                  <span className="coc-base-hint">Level 218 • Lifetime Best: {player.bestTrophies?.toLocaleString() || "5,012"} 🏆</span>
                </div>
              </div>

              {/* 2. Village Highlights & Defense Records */}
              <div className="coc-section-heading mt-6">
                <h3>Base Defense & Records</h3>
                <span className="coc-section-desc">Home village milestones and builder base progression</span>
              </div>
              <div className="coc-village-grid">
                <div className="coc-village-card">
                  <h4>🏰 Home Village</h4>
                  <ul>
                    <li><strong>Town Hall:</strong> Level {player.townHallLevel}</li>
                    <li><strong>Giga Inferno / Weapon:</strong> Level {player.townHallWeaponLevel || 1}</li>
                    <li><strong>War Stars Earned:</strong> {player.warStars?.toLocaleString()} ⭐</li>
                    <li><strong>Lifetime Best Trophies:</strong> {player.bestTrophies?.toLocaleString()} 🏆 (Legends)</li>
                  </ul>
                </div>
                <div className="coc-village-card">
                  <h4>🔨 Builder Base</h4>
                  <ul>
                    <li><strong>Builder Hall:</strong> Level {player.builderHallLevel || 10}</li>
                    <li><strong>Current Trophies:</strong> {player.builderBaseTrophies?.toLocaleString()} 🏆</li>
                    <li><strong>Best Trophies:</strong> {player.bestBuilderBaseTrophies?.toLocaleString() || 5102} 🏆</li>
                    <li><strong>League:</strong> {player.builderBaseLeague?.name || "Emerald League III"}</li>
                  </ul>
                </div>
              </div>

              {/* 3. Clan Overview & War Records */}
              <div className="coc-section-heading mt-6">
                <div className="coc-heading-with-badge">
                  <h3>🛡️ Clan Overview & War Records</h3>
                </div>
                <span className="coc-section-desc">Active clan membership, league tier, and war contributions</span>
              </div>

              {clan ? (
                <div className="coc-clan-card">
                  <div className="coc-clan-header">
                    {clan.badgeUrls?.large && (
                      <img
                        src={clan.badgeUrls.large}
                        alt={clan.name}
                        className="coc-clan-badge-img"
                        loading="lazy"
                      />
                    )}
                    <div className="coc-clan-identity">
                      <div className="coc-clan-tag-row">
                        <span className="coc-clan-tag">{clan.tag}</span>
                        <span className="coc-clan-role">Role: {player.role?.toUpperCase()}</span>
                      </div>
                      <h3 className="coc-clan-title">{clan.name}</h3>
                      <p className="coc-clan-meta">
                        Level {clan.clanLevel} Clan • {clan.members || 46}/50 Members • {clan.warLeague?.name || "Master League III"}
                      </p>
                    </div>
                  </div>

                  {clan.description && (
                    <blockquote className="coc-clan-desc">{clan.description}</blockquote>
                  )}

                  <div className="coc-clan-stats-grid">
                    <div className="coc-clan-stat-item">
                      <span className="label">Clan War Wins</span>
                      <span className="value text-gold">{clan.warWins || 287} Wins</span>
                    </div>
                    <div className="coc-clan-stat-item">
                      <span className="label">War Win Streak</span>
                      <span className="value">{clan.warWinStreak || 0}</span>
                    </div>
                    <div className="coc-clan-stat-item">
                      <span className="label">War League</span>
                      <span className="value text-purple">{clan.warLeague?.name || "Master League III"}</span>
                    </div>
                    <div className="coc-clan-stat-item">
                      <span className="label">Clan Capital Contributions</span>
                      <span className="value text-orange">{player.clanCapitalContributions?.toLocaleString()}</span>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="coc-empty-text">No clan details available for this player.</p>
              )}

              {/* API Capabilities Note */}
              <div className="coc-api-notice-box">
                <span className="coc-api-notice-icon">ℹ️</span>
                <div className="coc-api-notice-content">
                  <h5>About Base Layout Pictures & Hero Skins</h5>
                  <p>
                    The official Supercell REST API delivers numerical progression metrics, levels, and battle data. It does not provide rendered image files of player base layouts or equipped hero skins. You can view the live base layout and equipped skins in-game via the <strong>Open in Game</strong> button above.
                  </p>
                </div>
              </div>
            </div>
          )}


          {/* TAB 3: SPELLS & ARMY */}
          {activeTab === "spells" && (
            <div className="coc-tab-pane">
              <div className="coc-section-heading">
                <h3>Spells Inventory</h3>
                <span className="coc-section-desc">Upgraded dark and elixir spells ready for war</span>
              </div>
              <div className="coc-spells-grid">
                {spells.map((spell) => {
                  const isMax = spell.level === spell.maxLevel;
                  const pct = Math.round((spell.level / spell.maxLevel) * 100);
                  return (
                    <div key={spell.name} className={`coc-spell-card ${isMax ? "maxed" : ""}`}>
                      <div className="coc-spell-header">
                        <span className="coc-spell-name">{spell.name}</span>
                        {isMax ? (
                          <span className="coc-max-pill">MAX Lv {spell.level}</span>
                        ) : (
                          <span className="coc-spell-level">
                            Lv {spell.level}/{spell.maxLevel}
                          </span>
                        )}
                      </div>
                      <div className="coc-progress-bar-wrap">
                        <div
                          className="coc-progress-bar-fill spell-fill"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Troops Highlights */}
              <div className="coc-section-heading mt-6">
                <h3>Army Troops & War Machines</h3>
                <span className="coc-section-desc">Summary of home village and builder base troops</span>
              </div>
              <div className="coc-army-summary-box">
                <p>
                  Total Troops Unlocked: <strong>{player.troops?.length || 62} troops</strong> across Home Village & Builder Base.
                </p>
                <div className="coc-troops-tags">
                  {player.troops
                    ?.filter((t) => t.level === t.maxLevel && t.village === "home")
                    .map((t) => (
                      <span key={t.name} className="coc-troop-tag max">
                        ⭐ {t.name} (MAX Lv {t.level})
                      </span>
                    ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: ACHIEVEMENTS */}
          {activeTab === "achievements" && (
            <div className="coc-tab-pane">
              <div className="coc-section-heading">
                <h3>Supercell Achievements</h3>
                <span className="coc-section-desc">Major milestones and 3-star achievements completed</span>
              </div>
              <div className="coc-achievements-list">
                {achievements
                  .filter((a) => a.stars === 3)
                  .map((ach) => (
                    <div key={ach.name} className="coc-ach-item">
                      <div className="coc-ach-stars">⭐⭐⭐</div>
                      <div className="coc-ach-info">
                        <h4 className="coc-ach-title">{ach.name}</h4>
                        <p className="coc-ach-desc">{ach.info}</p>
                        {ach.completionInfo && (
                          <span className="coc-ach-sub">{ach.completionInfo}</span>
                        )}
                      </div>
                      <div className="coc-ach-status">
                        <span className="coc-ach-done-badge">COMPLETED</span>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </main>
      </div>
    </dialog>
  );
}
