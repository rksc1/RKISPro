import styles from "../home.module.css";
import Link from "next/link";
import { StickyNavbar } from "@/components/landing/StickyNavbar";
import { FooterSection } from "@/components/landing/FooterSection";
import { ArrowRight } from "lucide-react";

interface IndustrialService {
  id: string;
  title: string;
  category: string;
  description: string;
  machinery: string[];
  materials: string[];
  rfqCategory: string;
}

const detailedServices: IndustrialService[] = [
  {
    id: "gates-railings-grills",
    title: "Gates, Railings & Window Safety Grills",
    category: "Home & Architectural Fabrication",
    description: "Custom sliding main gates, stainless steel balcony railings with toughened glass fittings, staircase railings, and window safety grills. Hand-drawn sketches, mobile photos, and on-site measurements supported.",
    machinery: ["MIG & ARC Welding Stations", "Section Benders & Pipe Notchers", "Buffing & Mirror Polish Bays"],
    materials: ["Mild Steel (IS 2062)", "Stainless Steel (SS 304 / 202)", "Wrought Iron & Toughened Glass"],
    rfqCategory: "Fabrication",
  },
  {
    id: "roof-sheds-structures",
    title: "Roof Sheds, Trusses & Steel Mezzanines",
    category: "Shed & Roof Structures",
    description: "Fabrication and on-site erection of factory sheds, godown roofs, vehicle parking canopies, structural steel staircases, and mezzanine storage floors. Built using certified primary steel sections.",
    machinery: ["Heavy Section Cutters", "Mobile Welding Inverters", "Hydraulic Pipe Benders"],
    materials: ["Tata / Jindal Hollow Steel Tubes", "Color Coated Roofing Sheets", "Polycarbonate Sheets"],
    rfqCategory: "Fabrication",
  },
  {
    id: "commercial-trolleys-racks",
    title: "Warehouse Racks, Heavy Trolleys & Frames",
    category: "Commercial & Storage Fabrication",
    description: "Custom industrial storage racks, heavy-duty material handling trolleys, mobile tool carts, factory workbenches, and machine base frames. Powder coated or primer finished.",
    machinery: ["Sheet Shearing Machines", "Punching & Drilling Presses", "Industrial Powder Coating"],
    materials: ["Heavy MS Channels & Angles", "Perforated & Chequered Sheets", "Nylon & PU Castor Wheels"],
    rfqCategory: "Fabrication",
  },
  {
    id: "structural-fab",
    title: "Heavy MS & Structural Fabrication",
    category: "Structural Fabrication",
    description: "End-to-end heavy steel fabrication for factory mezzanines, crane gantries, equipment base skids, and storage silos. Backed by automated submerged arc welding (SAW) and ultrasonic weld testing.",
    machinery: ["10T EOT Cranes", "Automated SAW & MIG Stations", "Hydraulic Shearing & Section Bending"],
    materials: ["IS 2062 Mild Steel (SAIL / Tata)", "Galvanized Sections", "High-Tensile Plates"],
    rfqCategory: "Fabrication",
  },
  {
    id: "cnc-machining",
    title: "Precision CNC Machining & VMC Milling",
    category: "Precision Machining",
    description: "High-precision turning, milling, and multi-axis machining for critical automotive, aerospace, and hydraulic components. Every batch is inspected via NABL-accredited Coordinate Measuring Machines (CMM).",
    machinery: ["3-Axis & 4-Axis Haas / Mazak VMCs", "CNC Turning Centers", "NABL CMM Inspection Arms"],
    materials: ["Aluminium 6061 / 7075", "Alloy Steel EN19 / EN24", "Delrin & Brass", "SS 304 / 316"],
    rfqCategory: "Machining",
  },
  {
    id: "ss-vessels",
    title: "SS 304 / 316 Sanitary Vessels & Reactors",
    category: "Stainless Steel Fabrication",
    description: "Sanitary grade storage tanks, chemical reactors, dimple cooling jackets, and piping manifolds for food, dairy, and pharmaceutical plants. Testing pressure, material grade and certificate requirements are agreed for each job.",
    machinery: ["Automated Orbital TIG Welding", "Plate Rolling Machines (up to 16mm)", "Electropolishing Bays"],
    materials: ["SS 304 / 304L", "SS 316 / 316L (Jindal Stainless)", "Titanium & Hastelloy on request"],
    rfqCategory: "Fabrication",
  },
  {
    id: "sheet-metal",
    title: "Fiber Laser Cutting & CNC Press Brakes",
    category: "Sheet Metal Works",
    description: "High-speed laser cutting, CNC multi-axis bending, and sheet metal enclosures. Optimized CAD/DXF nesting minimizes material scrap and guarantees rapid prototype to production batch dispatch.",
    machinery: ["12kW Fiber Laser Systems", "150T CNC Hydraulic Press Brakes", "PEM Nut Insertion Machines"],
    materials: ["CRCA Steel", "Galvanized Iron (GI)", "Aluminium 5052", "Stainless Steel"],
    rfqCategory: "Fabrication",
  },
  {
    id: "heavy-lathe",
    title: "Heavy Lathe Turning & Pinion Shafts",
    category: "Lathe & Turning",
    description: "Heavy-duty turning, deep hole boring, internal splines, and dynamic balancing for industrial drive shafts, rollers, and pinions. Heat treatment and surface hardening up to 55 HRC.",
    machinery: ["Heavy Duty Lathes (3.5m bed)", "Horizontal Boring Machines", "Dynamic Balancing Rig ISO 1940"],
    materials: ["Carbon Steels EN8 / EN9", "Case Hardening Steels 20MnCr5", "Cast Iron GG25"],
    rfqCategory: "Machining",
  },
  {
    id: "emergency-repair",
    title: "Emergency Breakdown & Line Boring",
    category: "Industrial Maintenance",
    description: "Emergency on-site field maintenance for machine breakdowns, hydraulic cylinder overhauls, in-situ line boring, and electrical VFD panel repairs. Site access, equipment availability and response time are confirmed during review.",
    machinery: ["Portable Line Boring Rigs", "Hydraulic Power Packs", "Vibration Analyzers & Thermal Cameras"],
    materials: ["Polyurethane Seals", "Hard Chrome Plated Rods", "Schneider / Siemens Switchgear"],
    rfqCategory: "Repair",
  },
];

export default function ServicesPage() {
 return <>
<StickyNavbar />
<main className={styles.home}>
<div className={styles.shell}>
 <header className={styles.serviceHero}>
<p className={styles.region}>Bilaspur &amp; Raipur / Fabrication capabilities</p>
<h1>Made to fit the job.</h1>
<p className={styles.intro}>From a replacement shaft to a workshop shed, start with the part you need. We review the drawing, material and inspection requirements before matching a workshop.</p>
<Link className={styles.primary} href="/customer/request/new">Send your requirement <ArrowRight size={18}/>
</Link>
</header>
 <nav className={styles.serviceNav} aria-label="Fabrication services">
{detailedServices.map(item=>
<a key={item.id} href={"#"+item.id}>{item.title}</a>)}</nav>
 
{detailedServices.map(item=>
<section id={item.id} key={item.id} className={styles.section}>
<div>
<p className={styles.region}>{item.category}</p>
<h2>{item.title}</h2>
</div>
<div>
<p>{item.description}</p>
<dl className={styles.checks}>
<div>
<dt>Processes &amp; equipment</dt>
<dd>{item.machinery.join(" / ")}</dd>
</div>
<div>
<dt>Materials to specify</dt>
<dd>{item.materials.join(" / ")}</dd>
</div>
<div>
<dt>What to send</dt>
<dd>A drawing, sketch or photo, quantity, required dimensions and delivery location. Tolerance and lead time are confirmed during review.</dd>
</div>
</dl>
<Link className={styles.serviceLink} href={"/customer/request/new?serviceType="+encodeURIComponent(item.rfqCategory)+"&projectTitle="+encodeURIComponent(item.title)}>Request this work <ArrowRight size={18}/>
</Link>
</div>
</section>)}
 </div>
</main>
<FooterSection />
</>;
}
