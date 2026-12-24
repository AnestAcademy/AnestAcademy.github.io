import { EXAM_COUNTS } from "./exam-counts.js";

export const TAU = 2 * Math.PI;

export const EXAM_CATALOG = [
  {
    id: "CCDV-P", vendor: "Anthropic", name: "Claude Certified Developer",
    level: "Professional", shape: "sphere", star: "blue", live3d: "iceMoon", orbitPlanetScale: .86,
    planetSrc: "./assets/images/planet-ccdv-ice.jpg", orbitPlanetSrc: "./assets/images/planet-ccdv-ice.jpg", portraitGlow: "126 220 255"
  },
  {
    id: "CCAR-F", vendor: "Anthropic", name: "Claude Certified Architect",
    level: "Foundations", shape: "crystal", star: "rose", orbitPlanetScale: .82,
    planetSrc: "./assets/images/planet-ccar.jpg", orbitPlanetSrc: "./assets/images/planet-ccar.png", portraitGlow: "255 138 184"
  },
  {
    id: "GH-600", vendor: "Microsoft", name: "Developing in Agentic AI Systems",
    level: "Intermediate", shape: "octahedron", star: "gold", orbitPlanetScale: .94,
    planetSrc: "./assets/images/planet-gh600.jpg", orbitPlanetSrc: "./assets/images/planet-gh600.png", portraitGlow: "255 212 104"
  },
  {
    id: "AB-620", vendor: "Microsoft", name: "Designing and Building Integrated AI Agent Solutions in Copilot Studio",
    level: "Associate", shape: "ringed", star: "amber", orbitPlanetScale: 1.04,
    planetSrc: "./assets/images/planet-ab620.jpg", orbitPlanetSrc: "./assets/images/planet-ab620.png", portraitGlow: "255 154 88"
  },
  {
    id: "AB-731", vendor: "Microsoft", name: "AI Transformation Leader",
    level: "Beginner", shape: "cube", star: "violet", ringed: true, live3d: "ringed", orbitPlanetScale: 1,
    planetSrc: "./assets/images/planet-ab731.jpg", orbitPlanetSrc: "./assets/images/planet-ab731.png", planetScale: .86, portraitGlow: "198 138 255",
    disabled: true
  }
];

export const EXAMS = EXAM_CATALOG.map(exam => ({
  ...exam,
  questions: EXAM_COUNTS[exam.id] ?? 0
}));

// Registry of decorative cosmic planets controlled by the right slide-out settings drawer.
export const COSMIC_PLANETS = [
  {
    id: "vespera-107b",
    name: "Vespera-107b",
    subtitle: "Evaporating Hot Jupiter · Ionized gas tail",
    orbitLabel: "Dashed comet orbit",
    defaultVisible: false,
    live3d: "evap",
    thumbSrc: "./assets/images/planet-vespera.jpg",
    swatchBg: "radial-gradient(circle at 30% 28%, #efe6ff 0%, #8a64d8 36%, #2b1854 74%, #150b2e 100%)",
    swatchAccent: "radial-gradient(circle at 64% 66%, rgba(255, 168, 62, .95) 0%, rgba(255, 110, 24, .45) 36%, transparent 66%)",
    swatchGlow: "rgba(74, 224, 255, .58)"
  },
  {
    id: "ignis-55e",
    name: "Ignis-55e",
    subtitle: "Cracked Lava World · Molten rifts",
    orbitLabel: "Gold dashed orbit",
    defaultVisible: false,
    live3d: "lava",
    thumbSrc: "./assets/images/planet-ignis.jpg",
    swatchBg: "radial-gradient(circle at 30% 28%, #4c3b38 0%, #241718 52%, #0e0809 100%)",
    swatchAccent: "radial-gradient(circle at 60% 62%, rgba(255, 134, 24, .92) 0%, rgba(212, 42, 8, .48) 38%, transparent 70%)",
    swatchGlow: "rgba(255, 118, 36, .62)"
  },
  {
    id: "aurelia-prime",
    name: "Aurelia Prime",
    subtitle: "Ecumenopolis · Night city lights",
    orbitLabel: "Gold dashed orbit",
    defaultVisible: false,
    live3d: "ecumenopolis",
    thumbSrc: "./assets/images/planet-aurelia.jpg",
    swatchBg: "radial-gradient(circle at 30% 28%, #b8c4d6 0%, #4e5a6e 48%, #10131e 88%)",
    swatchAccent: "radial-gradient(circle at 72% 68%, rgba(255, 200, 92, .88) 0%, rgba(255, 152, 42, .35) 38%, transparent 70%)",
    swatchGlow: "rgba(255, 198, 102, .56)"
  },
  {
    id: "kaelus-x",
    name: "Kaelus-X",
    subtitle: "Shattered Planet · Exposed plasma core",
    orbitLabel: "Gold dashed orbit",
    defaultVisible: false,
    live3d: "shattered",
    thumbSrc: "./assets/images/planet-kaelus.jpg",
    swatchBg: "radial-gradient(circle at 50% 50%, #78ecff 0%, #5838b8 38%, #24242b 68%, #0e0e14 100%)",
    swatchAccent: "radial-gradient(circle at 50% 50%, rgba(92, 224, 255, .85) 0%, rgba(146, 86, 255, .42) 38%, transparent 72%)",
    swatchGlow: "rgba(96, 188, 255, .66)"
  }
];
