// What Google Maps gives out: short links from its Share button, and the addresses of its website.
const FORMATS = [
  /^https:\/\/maps\.app\.goo\.gl\/\w/i,
  /^https:\/\/goo\.gl\/maps\/\w/i,
  /^https:\/\/maps\.google(\.[a-z]{2,3}){1,2}\/./i,
  // No route ("dir"): it shows where you started. No "embed": it only works inside another page.
  /^https:\/\/(www\.)?google(\.[a-z]{2,3}){1,2}\/maps(?!\/(dir|embed))[/?]./i,
];

/** The link to a place on Google Maps in a pasted text, or '' without one. */
export function findMapsLink(text = '') {
  // Word by word: shared texts can have the name of the place in front of the link.
  const links = text.split(/\s+/).map((word) => word.replace(/^(https?:\/\/)?/i, 'https://'));
  return links.find((link) => FORMATS.some((format) => format.test(link))) ?? '';
}
