import type { Profile } from '../types';

/** Who I am and what I like to do. Falls back to the tagline without a headline. */
export default function IntroPanel({ profile }: { profile: Profile }) {
  return (
    <section aria-labelledby="intro-title" className="area-intro px-1 py-6">
      <h2 id="intro-title" className="rpg-headline">
        {profile.headline || profile.tagline}
      </h2>
      {profile.bio && <p className="rpg-bio">{profile.bio}</p>}
    </section>
  );
}
