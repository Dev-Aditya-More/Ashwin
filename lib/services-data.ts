export type Service = {
  slug: string;
  title: string;
  /** Search-facing <title>, phrased the way local customers search. */
  seoTitle: string;
  shortDescription: string;
  metaDescription: string;
  keywords: string[];
  intro: string[];
  included: string[];
  /** Questions customers ask, answered on the page. */
  faq?: { q: string; a: string }[];
};

export const services: Service[] = [
  {
    slug: "interior-design",
    title: "Interior Design",
    seoTitle: "Interior Designer in Sambhajinagar (Aurangabad)",
    shortDescription:
      "End-to-end interior solutions focused on comfort, material harmony, and refined visual appeal.",
    metaDescription:
      "Interior designer in Chhatrapati Sambhajinagar (Aurangabad): homes, flats, offices and shops designed and executed end-to-end by Ashwin Creations since 2016. Call +91 98229 90577.",
    keywords: [
      "interior designer in Sambhajinagar",
      "interior designer in Aurangabad",
      "home interior design Aurangabad",
      "flat interior design Sambhajinagar",
      "office interior designer Aurangabad",
    ],
    intro: [
      "Our interior design service covers everything from initial layout and material selection to lighting, furniture, and finishing details. Whether it's a home, office, or retail space, it has to work well for daily use first, and look good because of it.",
      "We design flats, bungalows, offices and shops in Chhatrapati Sambhajinagar (Aurangabad), and plan each project around its size and budget.",
    ],
    included: [
      "Space planning and layout design",
      "Material, finish, and colour palette selection",
      "Furniture, lighting, and decor sourcing guidance",
      "2D/3D visualisation of proposed interiors",
      "Coordination with site execution for a consistent finish",
    ],
  },
  {
    slug: "architectural-design",
    title: "Architectural Design",
    seoTitle: "Architect in Sambhajinagar (Aurangabad)",
    shortDescription:
      "Creative architectural solutions that blend form and function, creating visually striking and livable spaces.",
    metaDescription:
      "Architect in Chhatrapati Sambhajinagar (Aurangabad): bungalow, house and commercial building design, elevations and approval drawings by Ashwin Creations. Call +91 98229 90577.",
    keywords: [
      "architect in Sambhajinagar",
      "architect in Aurangabad",
      "house design Aurangabad",
      "bungalow elevation design Sambhajinagar",
      "commercial building architect Aurangabad",
    ],
    intro: [
      "Architectural design is where a project's structure and its aesthetic intent come together. We work through massing, elevation, and layout to arrive at a building design that holds up structurally and reads well visually, for both new builds and renovations.",
      "This service is typically the starting point for larger projects, feeding directly into civil planning and, later, interior design and site execution.",
    ],
    included: [
      "Building layout and floor plan design",
      "Elevation and facade design",
      "Structural coordination with civil planning",
      "Design drawings for approvals and construction",
      "Renovation and extension planning",
    ],
  },
  {
    slug: "civil-planning",
    title: "Civil Planning",
    seoTitle: "Civil Planning & House Plans in Sambhajinagar (Aurangabad)",
    shortDescription:
      "Thoughtful planning and design that balances structure, aesthetics, and functionality for modern living spaces.",
    metaDescription:
      "Civil planning in Chhatrapati Sambhajinagar (Aurangabad): house plans, site layout, structural coordination and approval drawings by Ashwin Creations. Call +91 98229 90577.",
    keywords: [
      "civil planning Aurangabad",
      "house plan Sambhajinagar",
      "construction planning Aurangabad",
      "site layout planning Sambhajinagar",
    ],
    intro: [
      "Civil planning covers the structural and technical groundwork a project needs before construction begins: site layout, load planning, and coordination between architectural intent and what's actually buildable.",
      "We handle this alongside architectural design so that the visual plan for a space and its structural plan are worked out together, rather than in separate silos.",
    ],
    included: [
      "Site layout and load planning",
      "Structural coordination with architectural drawings",
      "Technical documentation for construction",
      "Compliance-aware planning for approvals",
      "On-ground feasibility checks before execution",
    ],
  },
  {
    slug: "landscape-design",
    title: "Landscape Design",
    seoTitle: "Landscape & Garden Design in Sambhajinagar (Aurangabad)",
    shortDescription:
      "Creating harmonious outdoor spaces that blend nature, functionality, and aesthetics for a serene living experience.",
    metaDescription:
      "Landscape and garden design in Chhatrapati Sambhajinagar (Aurangabad): terraces, gardens, bungalow lawns and commercial outdoor spaces by Ashwin Creations. Call +91 98229 90577.",
    keywords: [
      "landscape designer Aurangabad",
      "garden design Sambhajinagar",
      "terrace garden Aurangabad",
      "landscaping Sambhajinagar",
    ],
    intro: [
      "Outdoor spaces are planned with the same care as interiors, balancing greenery, hardscaping, seating, and lighting so the space is usable year-round, not just decorative.",
      "This works well as a standalone service for existing properties, or as part of a larger residential or commercial project from the ground up.",
    ],
    included: [
      "Garden and outdoor layout planning",
      "Softscape (planting) and hardscape design",
      "Outdoor lighting and seating layout",
      "Water features and pathway design",
      "Coordination with civil work for terraces and podiums",
    ],
  },
  {
    slug: "space-planning",
    title: "Space Planning",
    seoTitle: "Space Planning & Home Layout Design in Sambhajinagar (Aurangabad)",
    shortDescription:
      "Efficient layouts that maximize usability while maintaining openness, flow, and elegance.",
    metaDescription:
      "Space planning in Chhatrapati Sambhajinagar (Aurangabad): furniture layouts and floor plans that make 1BHK–4BHK homes and offices work better. By Ashwin Creations. Call +91 98229 90577.",
    keywords: [
      "space planning Aurangabad",
      "home layout design Sambhajinagar",
      "office space planning Aurangabad",
      "furniture layout Sambhajinagar",
    ],
    intro: [
      "Space planning is about making a floor plan work as hard as possible: getting circulation, furniture placement, and room proportions right before any material or design decisions are made.",
      "It's especially valuable for smaller homes and offices where every square foot needs to earn its place, but applies equally to larger residential and commercial layouts.",
    ],
    included: [
      "Furniture and layout planning",
      "Circulation and flow analysis",
      "Zoning for multi-use spaces",
      "Storage and utility planning",
      "Layout options compared before finalising",
    ],
  },
  {
    slug: "site-execution",
    title: "Site Execution & Supervision",
    seoTitle: "Interior & Construction Site Execution in Sambhajinagar (Aurangabad)",
    shortDescription:
      "Careful on-site coordination to ensure quality, timelines, and design accuracy are maintained.",
    metaDescription:
      "Site execution and supervision in Chhatrapati Sambhajinagar (Aurangabad): Ashwin Creations manages contractors, quality and timelines so your project is built as designed. Call +91 98229 90577.",
    keywords: [
      "interior contractor Aurangabad",
      "turnkey interior Sambhajinagar",
      "construction supervision Aurangabad",
      "site execution Sambhajinagar",
    ],
    intro: [
      "A design is only as good as its execution. This service covers on-site coordination between contractors, vendors, and the design team, checking work against the approved plan at each stage rather than only at the end.",
      "It's what turns drawings and material boards into a finished, livable space that actually matches what was agreed.",
    ],
    included: [
      "On-site quality checks against approved design",
      "Contractor and vendor coordination",
      "Timeline tracking and progress updates",
      "Snag identification and resolution before handover",
      "Final handover walkthrough",
    ],
  },
  {
    slug: "aluminium-windows",
    title: "Aluminium Windows",
    seoTitle: "Aluminium Sliding Windows in Sambhajinagar (Aurangabad)",
    shortDescription:
      "Sliding, openable and fixed aluminium windows with mosquito net, measured on site and made to size.",
    metaDescription:
      "Aluminium sliding windows in Chhatrapati Sambhajinagar (Aurangabad): 2, 3 and 4 track, domal, system and casement windows with mosquito net. Call +91 98229 90577.",
    keywords: [
      "aluminium sliding window Aurangabad",
      "aluminium window Sambhajinagar",
      "domal window Aurangabad",
      "mosquito net window Sambhajinagar",
    ],
    intro: [
      "We make and fit aluminium windows for flats, bungalows, shops and offices in Chhatrapati Sambhajinagar. Every opening is measured on site first, so each window is made for its own wall.",
      "You choose the window type, the section, the glass and the colour. We help you match them to the room, the size of the opening and your budget, and give you an itemised estimate before work starts.",
    ],
    included: [
      "2 track, 3 track and 4 track sliding windows",
      "Domal, 18 x 60 series and system window sections",
      "Openable (casement) and fixed windows",
      "Sliding mosquito nets and louvers with net",
      "A choice of glass type and thickness",
      "Site measurement and fitting",
    ],
    faq: [
      {
        q: "What is the difference between a 2 track and a 3 track window?",
        a: "A 2 track window has two sliding glass shutters. A 3 track window has one more track, which is usually used for a sliding mosquito net, so you can keep the glass open and the net closed.",
      },
      {
        q: "How is the price of an aluminium window worked out?",
        a: "Windows are usually priced per square foot. The rate depends on the section, the number of tracks, the glass and the colour. Send us your rough sizes on WhatsApp to get started.",
      },
      {
        q: "Should I choose a sliding or an openable window?",
        a: "Sliding windows need no space to swing, so they suit balconies and small rooms. Openable windows let you open almost the whole opening for more air. We can suggest one for each room when we measure.",
      },
    ],
  },
  {
    slug: "glass-railing",
    title: "Glass & Steel Railings",
    seoTitle: "Glass Railing & SS Railing in Sambhajinagar (Aurangabad)",
    shortDescription:
      "Toughened glass and stainless steel railings for staircases, balconies and terraces.",
    metaDescription:
      "Glass railing and stainless steel railing in Chhatrapati Sambhajinagar (Aurangabad) for balconies and staircases: 12 mm toughened glass, 304 and 202 SS. Call +91 98229 90577.",
    keywords: [
      "glass railing Aurangabad",
      "balcony glass railing Sambhajinagar",
      "SS railing Aurangabad",
      "staircase railing Sambhajinagar",
    ],
    intro: [
      "A railing has to be safe first, and it is also one of the first things people notice on a balcony or a staircase. We make and fit toughened glass and stainless steel railings for homes and commercial buildings in Chhatrapati Sambhajinagar.",
      "Glass keeps the view and the light. Steel is easy to maintain and suits most budgets. We measure on site and help you pick the right one for the place.",
    ],
    included: [
      "Balcony railings in glass or steel",
      "Staircase railings for homes and offices",
      "12 mm toughened glass railings",
      "304 and 202 grade stainless steel railings",
      "Site measurement and fitting",
    ],
    faq: [
      {
        q: "Is a glass railing safe for a balcony?",
        a: "Railings use toughened glass, which is much stronger than ordinary glass of the same thickness. Correct fixing matters just as much as the glass, so we check the site before we suggest a design.",
      },
      {
        q: "What is the difference between 304 and 202 stainless steel?",
        a: "304 resists rust better, so it is the better choice for open balconies and terraces that get rain. 202 costs less and works well indoors, such as on a staircase.",
      },
      {
        q: "How is railing priced?",
        a: "Railing is usually priced by the running foot, which is the length of the railing. The rate depends on the material and the design.",
      },
    ],
  },
  {
    slug: "glass-partitions",
    title: "Glass Partitions & Doors",
    seoTitle: "Glass Partition, Glass Door & ACP Work in Sambhajinagar (Aurangabad)",
    shortDescription:
      "Glass and aluminium partitions, doors, glazing and ACP work for offices, shops and homes.",
    metaDescription:
      "Glass partitions, glass doors, aluminium partitions, glazing and ACP work in Chhatrapati Sambhajinagar (Aurangabad) for offices, shops and homes. Call +91 98229 90577.",
    keywords: [
      "glass partition Aurangabad",
      "office glass partition Sambhajinagar",
      "glass door Aurangabad",
      "ACP work Aurangabad",
    ],
    intro: [
      "Glass divides a space without making it dark. We make and fit glass and aluminium partitions, doors, glazing and ACP work for offices, shops, clinics and homes in Chhatrapati Sambhajinagar.",
      "If you are setting up a full office or shop, our interior team can plan the layout, furniture and lighting together with the glass work, so you deal with one team.",
    ],
    included: [
      "12 mm glass partitions and cabins",
      "Aluminium partitions",
      "Glass doors, aluminium doors and French doors",
      "Glazing for shop fronts and buildings",
      "Etched glass for privacy and design",
      "ACP work",
    ],
    faq: [
      {
        q: "Glass partition or aluminium partition: which should I choose?",
        a: "Full glass looks open and suits cabins and meeting rooms. An aluminium partition usually costs less, and it can combine glass with solid panels where you need privacy.",
      },
      {
        q: "Can a glass cabin be private?",
        a: "Yes. Etched or frosted glass, or a frosted band at eye level, blocks the view and still lets light through.",
      },
    ],
  },
];

export function getServiceBySlug(slug: string): Service | undefined {
  return services.find((s) => s.slug === slug);
}
