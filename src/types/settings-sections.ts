export interface LandingPillarItem {
  id: string;
  badge: string;
  title: string;
  description: string;
  icon?: string;
  image?: string;
  imageAlt?: string;
  link?: string;
  order: number;
}

export interface LandingPillarsSectionData {
  sectionTitle: string;
  sectionSubtitle: string;
  sectionBadge?: string;
  actionText?: string;
  actionLink?: string;
  items: LandingPillarItem[];
}

export const DEFAULT_LANDING_PILLARS: LandingPillarsSectionData = {
  sectionTitle: "From Bioresource to Bioproduct",
  sectionSubtitle:
    "At BTIB Lab in Jahangirnagar University, we turn local biological resources into practical solutions for the environment, agriculture, and everyday life.",
  sectionBadge: "Core Research Pillars",
  actionText: "Our story & mission",
  actionLink: "/about",
  items: [
    {
      id: "pillar-1",
      badge: "Our Motto",
      icon: "compass",
      title: "Bioresource to Bioproduct",
      description:
        "We take natural resources found across Bangladesh and turn them into useful products for farming, industry, and healthcare.",
      image: "/images/pillars/bioresource-to-bioproduct.jpg",
      imageAlt: "Bioresource to Bioproduct benchtop lab setup",
      link: "/about",
      order: 1,
    },
    {
      id: "pillar-2",
      badge: "Field Discovery",
      icon: "target",
      title: "Local Microbe Discovery",
      description:
        "We collect, identify, and study helpful bacteria, fungi, and microalgae from rivers, wetlands, and soils across Bangladesh.",
      image: "/images/pillars/indigenous-bioprospecting.jpg",
      imageAlt: "Microbial Culture and Lab Screening",
      link: "/research",
      order: 2,
    },
    {
      id: "pillar-3",
      badge: "Process Lab",
      icon: "flask",
      title: "Fermentation & Bioprocessing",
      description:
        "We study how microbes grow and produce useful enzymes, fine-tuning temperature, oxygen, and nutrients in automated bioreactors.",
      image: "/images/pillars/bioprocess-kinetics.jpg",
      imageAlt: "Cleanroom Pilot Fermentation Suite",
      link: "/equipment",
      order: 3,
    },
    {
      id: "pillar-4",
      badge: "Real-World Use",
      icon: "layers",
      title: "Sustainable Bioproducts",
      description:
        "We bring lab discoveries into the real world — from our 250L Liquid-Tree air purifier on campus to compostable bioplastics.",
      image: "/images/pillars/circular-bioeconomy.jpg",
      imageAlt: "250L Urban Liquid-Tree Photobioreactor Column",
      link: "/projects",
      order: 4,
    },
  ],
};

export interface FacultyLeadershipContentData {
  name: string;
  title: string;
  email: string;
  photoUrl?: string;
  department: string;
  institution: string;
  address: string;
  kicker: string;
  subKicker: string;
  heading: string;
  philosophy: string;
  quote: string;
  quoteAuthor?: string;
  supervisoryFields: string[];
}

export const DEFAULT_FACULTY_LEADERSHIP: FacultyLeadershipContentData = {
  name: "Prof. Mohammad Shahedur Rahman",
  title: "Principal Investigator & Professor",
  email: "rahmanms@bgeju.edu.bd",
  photoUrl: "/images/team/shahedur-rahman.jpg",
  department: "Department of Biotechnology & Genetic Engineering",
  institution: "Jahangirnagar University",
  address: "Savar, Dhaka-1342, Bangladesh",
  kicker: "Faculty Leadership",
  subKicker: "RESEARCH DIRECTION",
  heading: "Academic Direction & Research Philosophy",
  philosophy:
    "Professor Rahman leads the Bioresources Technology and Industrial Biotechnology Laboratory in the Department of Biotechnology & Genetic Engineering. His team studies local microbes, fermentation processes, and microalgae systems while mentoring B.Sc., M.Sc., and Ph.D. students in hands-on lab research.",
  quote:
    "Our goal is simple: take Bangladesh's rich biological resources and turn them into practical tools that help our environment, industry, and community.",
  quoteAuthor: "Prof. Mohammad Shahedur Rahman",
  supervisoryFields: [
    "Microbial Enzyme Kinetics",
    "Microalgae Photobioreactors",
    "Bionanotechnology",
    "Translational Bioprocesses",
    "Biopolymer Matrices",
  ],
};

export interface ResearchCapabilityItem {
  id: string;
  title: string;
  description: string;
  order: number;
}

export interface ResearchCapabilitiesSectionData {
  sectionTitle: string;
  sectionSubtitle: string;
  items: ResearchCapabilityItem[];
}

export const DEFAULT_RESEARCH_CAPABILITIES: ResearchCapabilitiesSectionData = {
  sectionTitle: "Lab Capabilities & Equipment",
  sectionSubtitle:
    "Everything we need under one roof — from growing local microbes to testing fermentation and purifying finished bioproducts.",
  items: [
    {
      id: "cap-1",
      title: "Fermentation Monitoring",
      description:
        "Real-time tracking of growth rate, oxygen use, and yield inside our stirred-tank bioreactors.",
      order: 1,
    },
    {
      id: "cap-2",
      title: "Photobioreactor Design",
      description:
        "Controlling airflow, light levels, and algae density to capture CO2 and produce clean oxygen efficiently.",
      order: 2,
    },
    {
      id: "cap-3",
      title: "Enzyme Immobilization",
      description:
        "Attaching enzymes onto natural chitosan beads so they stay stable under heat and can be reused for 20+ cycles.",
      order: 3,
    },
    {
      id: "cap-4",
      title: "Local Strain Screening",
      description:
        "Testing bacteria and fungi collected from Bangladesh's wetlands and soils for useful enzymes and natural antimicrobials.",
      order: 4,
    },
  ],
};

export interface LiquidTreeInnovationData {
  badge: string;
  locationBadge: string;
  title: string;
  description: string;
  microalgaeSpecies: string;
  volumetricCapacity: string;
  treesEquivalent: string;
  coverImage: string;
  unitTag: string;
  dossierLink: string;
}

export const DEFAULT_LIQUID_TREE_INNOVATION: LiquidTreeInnovationData = {
  badge: "Flagship Project",
  locationBadge: "Campus Unit · Savar",
  title: "250L Liquid-Tree Microalgae Photobioreactor",
  description:
    "Bangladesh's first outdoor microalgae air-purifying column, built right on the Jahangirnagar University campus. Inside the 250-liter tank, living Chlorella vulgaris algae absorb carbon dioxide from the air and release fresh oxygen — doing the work of two mature 10-year-old trees.",
  microalgaeSpecies: "Chlorella vulgaris",
  volumetricCapacity: "250 Liters",
  treesEquivalent: "2 mature trees",
  coverImage: "/images/domains/algae-carbon.jpg",
  unitTag: "Active Unit #01 · JU Campus",
  dossierLink: "/projects/liquid-tree-photobioreactor",
};

export interface HomepageGalleryPreviewItem {
  id: string;
  title: string;
  tag: string;
  photo: string;
  alt: string;
  order: number;
}

export interface HomepageSectionsData {
  disciplinesTitle: string;
  disciplinesSubtitle: string;
  disciplinesLinkText: string;
  disciplinesLinkHref: string;

  projectsTitle: string;
  projectsSubtitle: string;
  projectsLinkText: string;
  projectsLinkHref: string;

  galleryTitle: string;
  gallerySubtitle: string;
  galleryLinkText: string;
  galleryLinkHref: string;
  galleryCards: HomepageGalleryPreviewItem[];
}

export const DEFAULT_HOMEPAGE_SECTIONS: HomepageSectionsData = {
  disciplinesTitle: "Core Research Disciplines",
  disciplinesSubtitle:
    "From finding helpful microbes in nature to running pilot bioreactors, our work connects basic biology with practical everyday solutions.",
  disciplinesLinkText: "View all 8 divisions",
  disciplinesLinkHref: "/research",

  projectsTitle: "Flagship Research & Field Work",
  projectsSubtitle:
    "See how our lab turns ideas into working prototypes, cleaner processes, and sustainable materials.",
  projectsLinkText: "View all active projects",
  projectsLinkHref: "/projects",

  galleryTitle: "Inside the Laboratory",
  gallerySubtitle:
    "Real photos from our bioreactor runs, microbial cultures, and student research benches.",
  galleryLinkText: "View photo gallery",
  galleryLinkHref: "/gallery",
  galleryCards: [
    {
      id: "preview-1",
      title: "Liquid-Tree Outdoor Column",
      tag: "Pilot Facility",
      photo: "/images/liquid-tree.jpg",
      alt: "250-Liter Liquid-Tree photobioreactor column deployed outdoors at Jahangirnagar University",
      order: 1,
    },
    {
      id: "preview-2",
      title: "Cleanroom Bioprocessing Suite",
      tag: "Pilot Cleanroom",
      photo: "/images/facilities/cleanroom-pilot.jpg",
      alt: "Cleanroom pilot fermentation facility with stainless steel bioreactor trains",
      order: 2,
    },
    {
      id: "preview-3",
      title: "Automated Stirred-Tank Bioreactor",
      tag: "Fermentation Kinetics",
      photo: "/images/fermentation.jpg",
      alt: "Sartorius benchtop fermenter with telemetry display",
      order: 3,
    },
    {
      id: "preview-4",
      title: "Biodegradable Composite Matrices",
      tag: "Biomaterials",
      photo: "/images/bioplastics.jpg",
      alt: "Petri dish testing of starch-chitosan composite biodegradable films",
      order: 4,
    },
  ],
};

export interface AboutMilestoneItem {
  id: string;
  year: string;
  title: string;
  tag: string;
  description: string;
  order: number;
}

export interface AboutMilestonesSectionData {
  sectionTitle: string;
  sectionSubtitle: string;
  items: AboutMilestoneItem[];
}

export const DEFAULT_ABOUT_MILESTONES: AboutMilestonesSectionData = {
  sectionTitle: "Our Journey Since 2012",
  sectionSubtitle:
    "How BTIB Lab grew from a small microbial collection project into an active biotechnology research hub at Jahangirnagar University.",
  items: [
    {
      id: "m-1",
      year: "2012",
      title: "Lab Founded at JU",
      tag: "Established",
      description:
        "Started by Professor Mohammad Shahedur Rahman in the Department of Biotechnology & Genetic Engineering. Early work focused on collecting and studying useful bacteria from wetlands and rivers across Bangladesh.",
      order: 1,
    },
    {
      id: "m-2",
      year: "2016",
      title: "Fermentation & Bioreactor Setup",
      tag: "Expansion",
      description:
        "Added automated 5-liter Sartorius bioreactors so students and researchers could closely control oxygen, pH, and growth conditions for enzyme production.",
      order: 2,
    },
    {
      id: "m-3",
      year: "2019",
      title: "Reusable Enzyme Breakthrough",
      tag: "Research Milestone",
      description:
        "Developed immobilized enzyme beads for making high-fructose corn syrup (HFCS) and other food and industrial products more efficiently.",
      order: 3,
    },
    {
      id: "m-4",
      year: "2021",
      title: "Water Cleanup & Genomic Testing",
      tag: "Public Service",
      description:
        "Built microbial filters to remove toxic chromium from Savar industrial wastewater and supported national SARS-CoV-2 genome sequencing efforts.",
      order: 4,
    },
    {
      id: "m-5",
      year: "2024",
      title: "250L Liquid-Tree Launch",
      tag: "Flagship Project",
      description:
        "Built and launched Bangladesh's first 250-liter outdoor microalgae column on campus, capturing carbon dioxide and producing clean oxygen equal to two mature trees.",
      order: 5,
    },
    {
      id: "m-6",
      year: "2026",
      title: "Bioplastics & Pilot Scale-Up",
      tag: "Current Focus",
      description:
        "Expanding work on compostable plastics made from farm waste, natural biofertilizers, and pilot-scale production for local industries.",
      order: 6,
    },
  ],
};

export interface AboutAchievementItem {
  id: string;
  metric: string;
  label: string;
  detail: string;
  iconKey: "calendar" | "flask" | "award" | "users" | "cpu" | "microscope" | "layers" | "sparkles";
  order: number;
}

export interface AboutAchievementsSectionData {
  sectionTitle: string;
  sectionSubtitle: string;
  items: AboutAchievementItem[];
}

export const DEFAULT_ABOUT_ACHIEVEMENTS: AboutAchievementsSectionData = {
  sectionTitle: "Research Impact at a Glance",
  sectionSubtitle: "A quick look at our students, published papers, and campus projects.",
  items: [
    {
      id: "ach-1",
      iconKey: "calendar",
      metric: "2012",
      label: "Year Founded",
      detail: "Over 14 years of hands-on biotechnology research at Jahangirnagar University.",
      order: 1,
    },
    {
      id: "ach-2",
      iconKey: "flask",
      metric: "250 L",
      label: "Liquid-Tree Unit",
      detail: "Bangladesh's first outdoor microalgae column for cleaner campus air.",
      order: 2,
    },
    {
      id: "ach-3",
      iconKey: "award",
      metric: "15+",
      label: "Published Papers",
      detail: "Peer-reviewed studies in international journals indexed in PubMed, Elsevier, and Springer.",
      order: 3,
    },
    {
      id: "ach-4",
      iconKey: "users",
      metric: "50+",
      label: "Graduates & Scholars",
      detail: "B.Sc., M.Sc., and Ph.D. alumni now working in universities and biotech labs worldwide.",
      order: 4,
    },
  ],
};

export interface AboutFacilityItem {
  id: string;
  title: string;
  description: string;
  iconKey: "flask" | "cpu" | "microscope" | "layers" | "sparkles";
  order: number;
}

export interface AboutFacilitiesSectionData {
  sectionTitle: string;
  sectionSubtitle: string;
  items: AboutFacilityItem[];
}

export const DEFAULT_ABOUT_FACILITIES: AboutFacilitiesSectionData = {
  sectionTitle: "Lab Spaces & Core Facilities",
  sectionSubtitle: "Dedicated rooms for growing microbes, running bioreactors, and testing new materials.",
  items: [
    {
      id: "fac-1",
      iconKey: "flask",
      title: "Fermentation Cleanroom",
      description:
        "Automated stirred-tank bioreactors with digital controls for oxygen, mixing speed, pH, and nutrient feeding.",
      order: 1,
    },
    {
      id: "fac-2",
      iconKey: "cpu",
      title: "Liquid-Tree Outdoor Yard",
      description:
        "Pilot-scale algae columns growing Chlorella vulgaris to capture CO2, harvest biomass, and freshen campus air.",
      order: 2,
    },
    {
      id: "fac-3",
      iconKey: "microscope",
      title: "Microbial Culture & -80°C Bank",
      description:
        "Ultra-low-temperature freezer collection preserving bacteria, fungi, and microalgae gathered across Bangladesh.",
      order: 3,
    },
    {
      id: "fac-4",
      iconKey: "layers",
      title: "Biomaterials Testing Bench",
      description:
        "Instruments to measure strength, breakdown rate, and water resistance of compostable bioplastics and edible films.",
      order: 4,
    },
  ],
};
