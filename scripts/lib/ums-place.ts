/** Where each product of umsdental.com belongs on our site. Pure, so it can be tested. */

/** Clinic devices: shown in Setup your clinic, not on the Dentists page. */
export const CLINIC: Record<string, string> = {
  "dental-units": "dental-units",
  "autoclaves-and-water-distiller": "autoclaves",
  "x-ray-units": "x-ray-machines",
  "x-ray-sensors-and-holders": "x-ray-machines",
  loupe: "loupes",
  "ultrasonic-scalers-and-polisher": "ultrasonic",
  "endo-motor-and-apex": "apex-rotary",
};
/** Accessories filed under a clinic section on UMS: not devices. */
const ACCESSORY = /\btips?\b|spare|powder|file holder|hand scaler/i;

/** Types the Dentists page needs for this catalogue. parent = a type under an existing one. */
export const NEW_TYPES: { slug: string; name: string; parent?: string }[] = [
  { slug: "bonding-etch", name: "Acid Etch & Bonding" },
  { slug: "cements-liners", name: "Cements, Liners & Core" },
  { slug: "impression-lab", name: "Impression & Lab" },
  { slug: "anesthesia-needles", name: "Anesthesia & Needles" },
  { slug: "surgery-implants", name: "Surgery & Implants" },
  { slug: "perio-instruments", name: "Perio Instruments" },
  { slug: "ortho-supplies", name: "Orthodontic Supplies" },
  { slug: "whitening-prevention", name: "Whitening & Prevention" },
  { slug: "infection-control", name: "Sterilization & Infection Control" },
  { slug: "endo-manual-files", name: "Manual Files", parent: "endodontic-supplies" },
  { slug: "endo-rotary-files", name: "Rotary Files", parent: "endodontic-supplies" },
  { slug: "endo-gutta-paper", name: "Gutta Percha & Paper Points", parent: "endodontic-supplies" },
  { slug: "endo-sealers", name: "Sealers & MTA", parent: "endodontic-supplies" },
  { slug: "endo-irrigation", name: "Irrigation & Medication", parent: "endodontic-supplies" },
];

/** UMS category → our type. The first line that fits wins, so precise ones come first. */
const TYPES: [string, string[]][] = [
  ["endo-rotary-files", ["rotary-files"]],
  ["endo-manual-files", ["manual-files", "k-files", "h-files", "d-finder-and-c-files", "gates-glidden-and-pesso-reamer", "paste-carriers-and-barbed-broach", "spreaders"]],
  ["endo-gutta-paper", ["gutta-percha-and-solvents", "paper-points"]],
  ["endo-sealers", ["sealers", "mta-set"]],
  ["endo-irrigation", ["medication-and-irrigation"]],
  ["composites", ["composite"]],
  ["bonding-etch", ["acid-etch-and-bonding-agents"]],
  ["matrices", ["matrix-material-and-wedges"]],
  ["isolation", ["rubber-dam-set", "retractors-and-cap", "retractor"]],
  ["fixed-prosthodontics", ["titanium-and-gold-posts", "fiber-posts-and-drills", "gingival-retractor", "temporary-crown", "crown-cutter", "crowns"]],
  ["cements-liners", ["glass-ionomer-and-cements", "permanent-cements", "temporary-cement", "powder-and-liquid", "base-liner", "capsules", "core-build-up-material", "temporary-filling", "amalgams"]],
  ["surgery-implants", ["elevators", "extraction-forceps", "bone-files-and-curettes", "sutures-and-blades", "surgical-bur", "scissors-and-needle-holder", "artery-and-tissue-forceps", "implant", "hemostatic-agents"]],
  ["perio-instruments", ["perio-probe-and-scalers-and-curettes"]],
  ["ortho-supplies", ["orthodontics", "pliers-and-instruments", "elastics-and-o-ties-and-power-chain", "mirror-and-contrastor", "adhesives-and-strips"]],
  ["polishing", ["finishing-and-polishing-stones", "finishing-and-polishing", "cleaning-and-polishing"]],
  ["burs", ["diamond-bur-and-stone-high-speed", "diamond-bur-and-stone", "carbide-bur-high", "carbide-bur", "endo-z-and-endo-access-bur"]],
  ["equipment", ["light-cure-devices", "ultrasonic-cleaner-and-sealing-machine", "compressors", "amalgamators", "bleaching-devices", "intraoral-camera-and-scanner", "laser-devices", "obturation-system-and-gutta-percha-cutter", "services-and-spare-parts", "spare-parts", "for-units", "for-ultrasonic-scaler", "for-apex-and-rotary"]],
  ["handpieces", ["micromotors", "contra-high-speed", "contra-high-speed-with-led", "contra-low-speed", "air-motors-and-straight", "electric-motor", "oil-and-accessories", "coupling", "hand-pieces-burs-stones", "high-speed", "low-speed"]],
  ["anesthesia-needles", ["anesthesia-and-needle"]],
  ["whitening-prevention", ["bleaching-kits", "hygiene-and-prevention", "caries-detectors", "brushes-and-accessories"]],
  ["infection-control", ["sterilization-roll-and-pouches", "disinfection", "gloves-mask-and-wear-protection", "wrapping-and-sleeves"]],
  ["radiology", ["x-ray-films-and-materials"]],
  ["casts-teeth", ["dummy-head-and-cast"]],
  ["impression-lab", ["impression-material", "tray-and-accessories", "wax", "consumables-laboratory", "instruments-laboratory", "pro-instrument", "provisional-relining-materials", "occlusal-adjustment-materials", "equipment-laboratory", "laboratory"]],
  ["boxes-organizers", ["dental-box-and-torch"]],
  ["disposables", ["disposables-and-accessories", "cottons-and-gauze", "napkins-and-cups"]],
  ["hand-instruments", ["diagnosis", "instruments"]],
  ["operative-instruments", ["res-instruments"]],
  ["endodontic-supplies", ["endo-instruments", "endodontics"]],
  ["disposables", ["consumables", "oral-care-system"]],
];

/** For products UMS left without a category: read from the name. Clinic sections first. */
const BY_NAME: [string, RegExp][] = [
  ["autoclaves", /^autoclave/i],
  ["dental-units", /dental unite?\b/i],
  ["x-ray-machines", /sensor|x-?ray (unit|portable)|mini ray/i],
  ["apex-rotary", /apex locator|epex locator|endo motor/i],
  ["ultrasonic", /ultrasonic scaler|built in scaler/i],
  ["ortho-supplies", /ortho|bracket|crimpable|power chain|separator|\bplier/i],
  ["endo-rotary-files", /rotary|x file/i],
  ["endo-manual-files", /k file|h file/i],
  ["endo-gutta-paper", /gutta/i],
  ["endo-sealers", /sealer/i],
  ["endodontic-supplies", /endo ice/i],
  ["polishing", /polish|finishing|air ?abrasion|aluminum oxide/i],
  ["burs", /\bburs?\b|\bstone for\b|acrylic stone|round high speed/i],
  ["handpieces", /micromotor|contra|oil spray|connector/i],
  ["equipment", /compressor|suction/i],
  ["matrices", /matri|strips/i],
  ["isolation", /rubber dam|retractor/i],
  ["bonding-etch", /bond/i],
  ["cements-liners", /cement|ionomer|equia|amalgam|core\b/i],
  ["composites", /composite|bulk fill|beautifil/i],
  ["impression-lab", /elite hd|wax|soft ?liner|articulating|solvant/i],
  ["casts-teeth", /cast|nissan/i],
  ["radiology", /films?\b/i],
  ["infection-control", /sterilization/i],
  ["anesthesia-needles", /needle|anesthe/i],
  ["whitening-prevention", /whitening|crystal/i],
  ["boxes-organizers", /dental box/i],
  ["ortho-supplies", /wire/i],
  ["equipment", /trolley|cabinet|cerec station|space pack/i],
  ["fixed-prosthodontics", /(polyester|molar) crown/i],
  ["surgery-implants", /alvogel|alvocure|hemostop/i],
  ["perio-instruments", /perio|pocket|glucosite/i],
  ["hand-instruments", /chip syringe/i],
];

const SPECIALTY: Record<string, string> = {
  restorative: "restorative", endodontics: "endodontics", prosthetics: "prosthodontics", orthodontics: "orthodontics",
  "perio-and-surgery": "periodontics", "perio-probe-and-scalers-and-curettes": "periodontics", implant: "implantology",
};
const TYPE_SPECIALTY: Record<string, string> = {
  composites: "restorative", "bonding-etch": "restorative", matrices: "restorative", polishing: "restorative", "operative-instruments": "restorative",
  "endodontic-supplies": "endodontics", "endo-manual-files": "endodontics", "endo-rotary-files": "endodontics", "endo-gutta-paper": "endodontics", "endo-sealers": "endodontics", "endo-irrigation": "endodontics",
  "fixed-prosthodontics": "prosthodontics", "impression-lab": "prosthodontics", "ortho-supplies": "orthodontics",
  "perio-instruments": "periodontics", "surgery-implants": "oral-surgery", "anesthesia-needles": "oral-surgery",
};

export type Place = { clinic: boolean; categories: string[]; specialties: string[] };

export function place(name: string, umsCategories: string[]): Place | null {
  const has = new Set(umsCategories);
  const sections = ACCESSORY.test(name) ? [] : [...new Set(umsCategories.map((c) => CLINIC[c]).filter(Boolean))];
  if (sections.length) return { clinic: true, categories: sections, specialties: [] };
  const type = TYPES.find(([, from]) => from.some((c) => has.has(c)))?.[0]
    ?? (umsCategories.some((c) => CLINIC[c]) ? "equipment" : undefined)
    ?? BY_NAME.find(([, re]) => re.test(name))?.[0];
  if (!type) return null;
  if (Object.values(CLINIC).includes(type)) return { clinic: true, categories: [type], specialties: [] };
  const specialties = [...new Set([...umsCategories.map((c) => SPECIALTY[c]), TYPE_SPECIALTY[type]].filter(Boolean))];
  return { clinic: false, categories: [type], specialties: specialties.length ? specialties : ["general"] };
}

/** The university years (1–5) UMS files a product under. */
export const yearsOf = (umsCategories: string[]) =>
  [...new Set(umsCategories.flatMap((c) => c.match(/^year-([1-5])\b/)?.[1] ?? []))].map(Number).sort();

/** Only under years: for students. Years and anything else: for both. */
export function audienceOf(umsCategories: string[]): "student" | "dentist" | "both" {
  if (!yearsOf(umsCategories).length) return "dentist";
  return umsCategories.every((c) => /^year-|^uncategorized$/.test(c)) ? "student" : "both";
}
