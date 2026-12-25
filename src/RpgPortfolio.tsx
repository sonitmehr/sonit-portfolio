import { LazyMotion, MotionConfig, domAnimation } from 'framer-motion';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import CampaignHistory from './components/CampaignHistory';
import CharacterCard from './components/CharacterCard';
import EquippedGear from './components/EquippedGear';
import Inventory from './components/Inventory';
import Highlights from './components/Highlights';
import IntroPanel from './components/IntroPanel';
import QuestLog from './components/QuestLog';
import QuestModal from './components/QuestModal';
import RecruitModal from './components/RecruitModal';
import TrophyHall from './components/TrophyHall';
import { Icon } from './components/icons';
import { useGamingSummary } from './gaming/useGamingSummary';
import { usePortfolio } from './hooks/usePortfolio';
import { useScrollPlace } from './hooks/useScrollPlace';
import { useUiSounds } from './hooks/useUiSounds';
import { track } from './track';
import { isTodo, usableUrl } from './utils';
import './styles/theme.css';

const NAV = [
  ['quests', 'Work'],
  ['side-quests', 'Side Quests'],
  ['inventory', 'Inventory'],
  ['campaign', 'Campaign'],
  ['contact', 'Contact'],
];

export default function RpgPortfolio() {
  const data = usePortfolio();
  const gaming = useGamingSummary();
  useUiSounds();
  useScrollPlace();
  const location = useLocation();
  const navigate = useNavigate();
  const [recruitOpen, setRecruitOpen] = useState(false);

  // Quest modals are addressed by #quest-<id>, so a link can open one directly.
  const questId = location.hash.startsWith('#quest-') ? location.hash.slice(7) : undefined;
  const quest = data.quests.find((item) => item.id === questId);
  const openQuestId = quest?.id;
  const openedHere = useRef(false);

  useEffect(() => {
    if (!openQuestId) return;
    track('quest_open', { quest_id: openQuestId });
  }, [openQuestId]);

  const openQuest = (id: string) => {
    openedHere.current = true;
    navigate({ search: location.search, hash: `quest-${id}` });
  };
  const closeQuest = () => {
    if (openedHere.current) navigate(-1);
    else navigate({ search: location.search, hash: '' }, { replace: true });
    openedHere.current = false;
  };
  const showItem = (id: string) => {
    closeQuest();
    // After the modal has closed and restored focus and scrolling.
    setTimeout(() => {
      const slot = document.getElementById(`item-${id}`);
      slot?.scrollIntoView({ block: 'center' });
      // Focus shows the tooltip, so wait until the scroll event that hides it has fired.
      setTimeout(() => slot?.querySelector('button')?.focus({ preventScroll: true }), 100);
    }, 150);
  };

  // The page renders after the browser has looked for the hash target.
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (NAV.some(([section]) => section === id)) document.getElementById(id)?.scrollIntoView();
  }, []);

  const openRecruit = () => {
    setRecruitOpen(true);
    track('recruit_open');
  };
  const trophies = [...data.trophies];
  if (gaming.enabled && gaming.platinums > 0) {
    trophies.push({
      id: 'gaming',
      title: `${gaming.platinums} Platinum Trophies`,
      issuer: 'PlayStation',
      date: '',
      icon: '/icons/gaming/trophies/trophy-platinum.png',
      description: `${gaming.finished} games finished in all. See what I play.`,
      page: '/gaming',
    });
  }
  const resumeUrl = usableUrl(data.profile.resumeUrl);
  const onResume = () => track('resume_download');

  // Holding the logo for three seconds opens the admin area, as before.
  const press = useRef<number>();
  const endPress = useCallback(() => window.clearTimeout(press.current), []);
  const startPress = () => {
    endPress();
    press.current = window.setTimeout(() => {
      navigator.vibrate?.(50);
      navigate('/admin');
    }, 3000);
  };
  useEffect(() => endPress, [endPress]);

  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">
        <div className="rpg rpg-page">
          <header className="rpg-topbar">
            <a
              href="#top"
              className="rpg-logo"
              onClick={(event) => {
                event.preventDefault();
                window.scrollTo(0, 0);
              }}
              onPointerDown={startPress}
              onPointerUp={endPress}
              onPointerLeave={endPress}
              onPointerCancel={endPress}
              onContextMenu={(event) => event.preventDefault()}
              draggable={false}
            >
              SONIT.dev
            </a>
            <nav className="rpg-nav" aria-label="Sections">
              {NAV.map(([id, label]) => (
                <a key={id} href={`#${id}`}>
                  {label}
                </a>
              ))}
              <Link to="/blog">Blog</Link>
              {gaming.enabled && <Link to="/gaming">Gaming</Link>}
            </nav>
            <div className="flex gap-2">
              {resumeUrl && (
                <a
                  className="rpg-btn"
                  href={resumeUrl}
                  download
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={onResume}
                >
                  <span>
                    <span className="sr-only sm:not-sr-only">Download </span>Resume
                  </span>
                </a>
              )}
            </div>
          </header>

          <main className={`rpg-grid ${data.gear.length ? '' : 'rpg-no-gear'}`}>
            <div className="rpg-hero">
              <CharacterCard profile={data.profile} resumeUrl={resumeUrl} onResume={onResume} />
              <IntroPanel profile={data.profile} />
            </div>
            <Highlights items={data.profile.highlights} />
            <QuestLog
              id="quests"
              title="Work"
              quests={data.quests.filter((item) => item.group !== 'personal')}
              onOpen={openQuest}
            />
            <QuestLog
              id="side-quests"
              title="Side Quests"
              note="Personal projects"
              quests={data.quests.filter((item) => item.group === 'personal')}
              onOpen={openQuest}
            />
            <Inventory items={data.inventory} />
            {data.gear.length > 0 && <EquippedGear gear={data.gear} />}
            <CampaignHistory campaign={data.campaign} />
            <TrophyHall trophies={trophies} />
          </main>

          <footer id="contact" className="rpg-footer">
            <h2 className="rpg-title">Hiring, or building something?</h2>
            <div className="flex flex-wrap justify-center gap-3">
              <button type="button" className="rpg-btn rpg-btn-primary" onClick={openRecruit}>
                Contact Me
              </button>
              {!isTodo(data.profile.email) && (
                <a className="rpg-btn" href={`mailto:${data.profile.email}`}>
                  Email
                </a>
              )}
            </div>
            <ul className="flex flex-wrap justify-center gap-2">
              {data.profile.socials.map((social) => (
                <li key={social.label}>
                  <a
                    className="rpg-btn"
                    href={usableUrl(social.url)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Icon icon={social.icon} name={social.label} /> {social.label}
                  </a>
                </li>
              ))}
            </ul>
            <p className="text-sm text-muted">
              © {new Date().getFullYear()} {data.profile.name}
            </p>
          </footer>
        </div>

        {quest && (
          <QuestModal
            key={quest.id}
            quest={quest}
            inventory={data.inventory}
            onClose={closeQuest}
            onItem={showItem}
          />
        )}
        {recruitOpen && <RecruitModal onClose={() => setRecruitOpen(false)} />}
      </MotionConfig>
    </LazyMotion>
  );
}
