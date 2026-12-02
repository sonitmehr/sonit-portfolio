import type { Portfolio } from '../types';
import { formatRange, isTodo, issued, newestFirst, usableUrl } from '../utils';

interface Props {
  data: Portfolio;
  onExit: () => void;
}

/** The same data as a plain, printable résumé. */
export default function RecruiterMode({ data, onExit }: Props) {
  const { profile } = data;
  const tools = data.inventory.filter((item) => !item.learning);
  return (
    <div className="resume">
      <div className="resume-actions">
        <button type="button" onClick={onExit}>
          Exit Recruiter Mode
        </button>
        <button type="button" onClick={() => window.print()}>
          Print or save as PDF
        </button>
      </div>
      <main>
        <header>
          <h1>{profile.name}</h1>
          <p>
            <strong>{profile.class}</strong>
            {!isTodo(profile.location) && `, ${profile.location}`}
            {profile.openToWork && ' (open to work)'}
          </p>
          <p>{profile.tagline}</p>
          <ul className="resume-links">
            {!isTodo(profile.email) && (
              <li>
                <a href={`mailto:${profile.email}`}>{profile.email}</a>
              </li>
            )}
            {profile.socials.map((social) => (
              <li key={social.label}>
                <a href={usableUrl(social.url)}>{social.url.replace(/^https?:\/\/(www\.)?/, '')}</a>
              </li>
            ))}
          </ul>
        </header>

        <section aria-labelledby="r-experience">
          <h2 id="r-experience">Experience and education</h2>
          {newestFirst(data.campaign).map((entry) => (
            <article key={entry.id}>
              <h3>
                {entry.title}, {entry.org}
              </h3>
              <p>{formatRange(entry.start, entry.end)}</p>
              <ul>
                {entry.highlights.map((highlight) => (
                  <li key={highlight}>{highlight}</li>
                ))}
              </ul>
            </article>
          ))}
        </section>

        <section aria-labelledby="r-projects">
          <h2 id="r-projects">Projects</h2>
          {[...data.quests]
            .sort((a, b) => a.order - b.order)
            .map((quest) => (
              <article key={quest.id}>
                <h3>{quest.title}</h3>
                <p>{quest.summary}</p>
                <ul>
                  <li>Problem: {quest.boss}</li>
                  <li>Approach: {quest.strategy}</li>
                  {quest.loot.map((loot) => (
                    <li key={loot}>Result: {loot}</li>
                  ))}
                </ul>
                <p>
                  {[quest.liveUrl, quest.repoUrl].map(usableUrl).map(
                    (url) =>
                      url && (
                        <a key={url} href={url}>
                          {url.replace(/^https?:\/\/(www\.)?/, '')}{' '}
                        </a>
                      ),
                  )}
                </p>
              </article>
            ))}
        </section>

        <section aria-labelledby="r-skills">
          <h2 id="r-skills">Skills</h2>
          <p>{data.stats.map((stat) => `${stat.name} (${stat.tier})`).join(', ')}</p>
          <p>Tools: {tools.map((item) => item.name).join(', ')}</p>
        </section>

        {data.gear.length > 0 && (
          <section aria-labelledby="r-certs">
            <h2 id="r-certs">Certifications</h2>
            <ul>
              {data.gear.map((gear) => (
                <li key={gear.id}>
                  {gear.name}, {issued(gear)}
                </li>
              ))}
            </ul>
          </section>
        )}

        {data.trophies.length > 0 && (
          <section aria-labelledby="r-awards">
            <h2 id="r-awards">Awards</h2>
            <ul>
              {data.trophies.map((trophy) => (
                <li key={trophy.id}>
                  {trophy.title}, {issued(trophy)}. {trophy.description}
                </li>
              ))}
            </ul>
          </section>
        )}

        {data.passives.length > 0 && (
          <section aria-labelledby="r-strengths">
            <h2 id="r-strengths">Strengths</h2>
            <ul>
              {data.passives.map((passive) => (
                <li key={passive.id}>
                  {passive.name}: {passive.effect}
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </div>
  );
}
