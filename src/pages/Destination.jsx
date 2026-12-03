import { Link, useParams } from "react-router-dom";
import { destinations } from "../data/places.js";
import Photo from "../components/Photo.jsx";
import Favorite from "../components/Favorite.jsx";
import Reviews from "../components/Reviews.jsx";
export default function Destination() {
  const { slug } = useParams();
  const d = destinations.find((x) => x.slug === slug);
  if (!d) return <main className="wrap py-16"><h2>Destination not found</h2><Link className="btn" to="/explore">Back to Explore</Link></main>;
  const near = destinations.filter((x) => x.state_slug === d.state_slug && x.slug !== slug);
  return <main className="wrap py-10">
    <div className="max-w-3xl"><Photo d={d} /></div>
    <h1 className="mt-6">{d.name}</h1>
    <p className="my-3">{d.state_name}, {d.region} India</p>
    <div className="flex flex-wrap gap-2"><Link className="btn" to={`/planner?place=${slug}`}>Add to my trip</Link><Favorite slug={slug} /></div>
    <h2 className="mt-10">More in {d.state_name}</h2>
    <ul>{near.map((n) => <li key={n.slug}><Link className="underline" to={`/destinations/${n.slug}`}>{n.name}</Link></li>)}</ul>
    <Reviews slug={slug} />
  </main>;
}
