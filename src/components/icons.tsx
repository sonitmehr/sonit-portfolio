import {
  siAndroid,
  siCplusplus,
  siDart,
  siDocker,
  siExpress,
  siFigma,
  siFirebase,
  siFlutter,
  siGit,
  siGithub,
  siGooglecloud,
  siGooglemaps,
  siHtml5,
  siJavascript,
  siKotlin,
  siMongodb,
  siMysql,
  siNextdotjs,
  siNodedotjs,
  siPostgresql,
  siPython,
  siReact,
  siRedux,
  siSupabase,
  siSwift,
  siTailwindcss,
  siTypescript,
  siVite,
  siYoutube,
  siC,
  siCodechef,
  siCodeforces,
  siCss,
  siDjango,
  siElectron,
  siFlask,
  siGithubactions,
  siGnubash,
  siJira,
  siLeetcode,
  siLinux,
  siOpenjdk,
  siRust,
  siVuedotjs,
} from 'simple-icons';

// Named imports keep the bundle to these icons. Import another one here to make
// its slug available to seed.json and Firestore.
const ICONS = [
  siC,
  siCodechef,
  siCodeforces,
  siCss,
  siDjango,
  siElectron,
  siFlask,
  siGithubactions,
  siGnubash,
  siJira,
  siLeetcode,
  siLinux,
  siOpenjdk,
  siRust,
  siVuedotjs,
  siAndroid,
  siCplusplus,
  siDart,
  siDocker,
  siExpress,
  siFigma,
  siFirebase,
  siFlutter,
  siGit,
  siGithub,
  siGooglecloud,
  siGooglemaps,
  siHtml5,
  siJavascript,
  siKotlin,
  siMongodb,
  siMysql,
  siNextdotjs,
  siNodedotjs,
  siPostgresql,
  siPython,
  siReact,
  siRedux,
  siSupabase,
  siSwift,
  siTailwindcss,
  siTypescript,
  siVite,
  siYoutube,
];
const PATHS = new Map(ICONS.map((icon) => [icon.slug, icon.path]));

export function Icon({ icon, name }: { icon: string; name: string }) {
  if (icon.startsWith('/')) return <img src={icon} alt="" width={28} height={28} loading="lazy" />;
  const path = PATHS.get(icon);
  if (path) {
    return (
      <svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden="true">
        <path d={path} />
      </svg>
    );
  }
  return (
    <span aria-hidden="true" className="font-display font-bold">
      {icon === 'linkedin' ? 'in' : name.slice(0, 2)}
    </span>
  );
}
