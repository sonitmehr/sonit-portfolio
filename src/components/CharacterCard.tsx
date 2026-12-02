import type { Profile } from '../types';
import { isTodo, usableUrl } from '../utils';
import Avatar3D from './Avatar3D';
import { track } from '../track';

interface Props {
  profile: Profile;
  resumeUrl?: string;
  onResume: () => void;
}

export default function CharacterCard({ profile, resumeUrl, onResume }: Props) {
  const coverLetterUrl = usableUrl(profile.coverLetterUrl);
  const facts = [{ label: 'Based in', value: profile.location }, ...(profile.facts ?? [])].filter(
    (fact) => !isTodo(fact.value),
  );
  return (
    <section aria-labelledby="character-title" className="rpg-panel area-character p-5">
      <div className="rpg-card-head flex items-start gap-5 lg:flex-col lg:items-stretch">
        <Avatar3D
          key={profile.avatarModelUrl}
          name={profile.name}
          imageUrl={profile.avatarImageUrl}
          modelUrl={profile.avatarModelUrl}
        />
        <div className="min-w-0 flex-1">
          {profile.openToWork && <p className="rpg-open mb-2">Open to Work</p>}
          <h1 id="character-title" className="rpg-name">
            {profile.name}
          </h1>
          <p className="rpg-position mt-2 text-lg">{profile.position || profile.class}</p>
        </div>
      </div>
      <dl className="rpg-facts mt-5">
        {facts.map((fact) => (
          <div key={fact.label}>
            <dt>{fact.label}</dt>
            <dd>{fact.value}</dd>
          </div>
        ))}
      </dl>
      <div className="rpg-actions mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
        {resumeUrl && (
          <a
            className="rpg-btn"
            href={resumeUrl}
            download
            target="_blank"
            rel="noopener noreferrer"
            onClick={onResume}
          >
            Download Resume
          </a>
        )}
        {coverLetterUrl && (
          <a
            className="rpg-btn"
            href={coverLetterUrl}
            download
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => track('cover_letter_download')}
          >
            Download Cover Letter
          </a>
        )}
      </div>
    </section>
  );
}
