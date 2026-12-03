import { imageMap, imageCredits } from "../data/imageMap.js";
export default function Photo({ d }) {
  const src = imageMap[d.slug];
  const c = imageCredits[d.slug];
  return src
    ? <figure><img src={src} alt={`${d.name}, ${d.state_name}`} loading="lazy" className="aspect-[4/3] w-full object-cover" />
      {c && <figcaption className="px-2 text-sm text-muted">Photo: <a className="underline" href={c.page}>{c.author}</a>, {c.licence}</figcaption>}</figure>
    : <div className="flex aspect-[4/3] items-center justify-center bg-ink p-4 text-center text-sm text-white">Photo not yet added: {d.name}</div>;
}
