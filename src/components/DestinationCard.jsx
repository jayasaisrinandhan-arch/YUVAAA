import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import Photo from "./Photo.jsx";
import Favorite from "./Favorite.jsx";
export default function DestinationCard({ d }) {
  return (
    <motion.article initial={{ y: 12 }} animate={{ y: 0 }} className="min-w-0 border border-ink/20">
      <Photo d={d} />
      <div className="p-4">
        <h3>{d.name}</h3>
        <p className="text-muted">{d.state_name}, {d.region} India</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link className="btn" to={`/destinations/${d.slug}`}>Explore</Link>
          <Favorite slug={d.slug} />
        </div>
      </div>
    </motion.article>
  );
}
