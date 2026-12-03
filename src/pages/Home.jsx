import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { destinations } from "../data/places.js";
import DestinationCard from "../components/DestinationCard.jsx";
const popular = ["Munnar", "Hampi", "Jaisalmer", "Taj Mahal", "Pangong Lake", "Palolem Beach"].map((n) => destinations.find((d) => d.name === n));
export default function Home() {
  return <>
    <header className="bg-ink py-24 text-white"><div className="wrap">
      <motion.h1 initial={{ y: 20 }} animate={{ y: 0 }}>Discover the incredible beauty of India</motion.h1>
      <p className="my-6 max-w-xl">Explore breathtaking destinations, discover hidden gems and plan unforgettable journeys across India with Yuva Tourism.</p>
      <div className="flex flex-wrap gap-3"><Link className="btn btn-gold" to="/explore">Explore India</Link><Link className="btn btn-gold" to="/planner">Plan my trip</Link></div>
    </div></header>
    <section className="wrap py-16"><h2>Popular destinations</h2><div className="grid-cards">{popular.map((d) => <DestinationCard key={d.slug} d={d} />)}</div></section>
  </>;
}
