// Portfolio categories and photos. Order = display order; each category has its own
// indexable page at /portfolio/<slug>, so the text below is what Google reads for it.
export type GalleryCategory = {
  slug: string;
  /** Short name for filter chips and photo tags. */
  label: string;
  blurb: string;
  /** <h1> on the category page. */
  heading: string;
  /** <title> (the layout appends the brand). */
  seoTitle: string;
  /** Meta description, after the photo count: "28 photos of …". */
  metaDescription: string;
  /** Describes one photo, used in image alt text. */
  photoAlt: string;
  intro: string[];
  /** "What we build" list. */
  highlights: string[];
  /** Service pages this kind of work belongs to (first = main one). */
  services: string[];
};
export type GalleryImage = { src: string; category: string; width: number; height: number };

export const GALLERY_CATEGORIES: GalleryCategory[] = [
  {
    slug: "living-room",
    label: "Living Rooms",
    blurb: "Sofa sets, centre tables, cove lighting and complete living spaces",
    heading: "Living Room Interior Designs",
    seoTitle: "Living Room Interior Design in Sambhajinagar (Aurangabad) – Photos",
    metaDescription:
      "living rooms we have designed and furnished in Chhatrapati Sambhajinagar (Aurangabad): sofa sets, centre tables, false ceilings with cove lighting and curtains.",
    photoAlt: "Living room interior with sofa set and false ceiling",
    intro: [
      "The living room is the first thing guests see and the room the family uses most, so it has to look good and still be easy to live in. These are living rooms from homes and flats we have completed in Chhatrapati Sambhajinagar.",
      "Most of them combine a custom sofa layout, a centre table, a false ceiling with cove lighting and curtains chosen to match the upholstery. Where the room also holds the TV, see our TV units page for those walls in detail.",
    ],
    highlights: [
      "L-shaped and facing sofa layouts sized to the room",
      "Glass-top and solid centre tables",
      "False ceilings with warm or coloured cove lighting",
      "Curtains and cushions matched to the sofa fabric",
      "Study and display units built into lounge spaces",
    ],
    services: ["interior-design", "space-planning"],
  },
  {
    slug: "bedroom",
    label: "Bedrooms",
    blurb: "Beds with upholstered headboards, side tables, dressers and ceilings",
    heading: "Bedroom Interior Designs",
    seoTitle: "Bedroom Interior Design in Sambhajinagar (Aurangabad) – Photos",
    metaDescription:
      "bedrooms we have designed and built in Chhatrapati Sambhajinagar (Aurangabad): beds with upholstered headboards, side tables, dressers, wardrobes and false ceilings.",
    photoAlt: "Bedroom interior with upholstered headboard bed",
    intro: [
      "A good bedroom is calm, has storage where you need it and lighting you can actually sleep with. These are master, guest and children's bedrooms from projects we have completed in Chhatrapati Sambhajinagar.",
      "Almost every one has a bed made to measure with a padded headboard, side tables built into the same design and a false ceiling with soft cove lighting. Wardrobes and dressers from the same rooms are on the wardrobes page.",
    ],
    highlights: [
      "Made-to-measure beds with padded and panelled headboards",
      "Side tables and back panels designed as one unit",
      "Dressers and mirror units",
      "False ceilings, wallpaper and textured feature walls",
      "Twin-bed layouts for children's and guest rooms",
    ],
    services: ["interior-design", "space-planning"],
  },
  {
    slug: "modular-kitchen",
    label: "Kitchens & Dining",
    blurb: "Modular kitchens, acrylic shutters and dining setups",
    heading: "Modular Kitchen & Dining Designs",
    seoTitle: "Modular Kitchen Design in Sambhajinagar (Aurangabad) – Photos",
    metaDescription:
      "modular kitchens and dining areas we have built in Chhatrapati Sambhajinagar (Aurangabad): L-shaped kitchens, gloss acrylic shutters, tall units and crockery storage.",
    photoAlt: "Modular kitchen with gloss shutters",
    intro: [
      "A kitchen is used several times a day, every day, so the layout and the materials matter more here than anywhere else in the house. These are modular kitchens and dining areas from homes we have completed in Chhatrapati Sambhajinagar.",
      "They include L-shaped layouts, gloss acrylic and laminate shutters, overhead and tall storage units, and dining tables with crockery units built into the same space.",
    ],
    highlights: [
      "L-shaped and straight modular kitchen layouts",
      "Gloss acrylic and laminate shutters",
      "Overhead cabinets, tall units and loft storage",
      "Crockery units with glass fronts",
      "Dining tables and dining-area storage",
    ],
    services: ["interior-design", "site-execution"],
  },
  {
    slug: "wardrobe",
    label: "Wardrobes & Storage",
    blurb: "Sliding and hinged wardrobes, lofts and display storage",
    heading: "Wardrobe & Storage Designs",
    seoTitle: "Wardrobe Design in Sambhajinagar (Aurangabad) – Sliding & Hinged",
    metaDescription:
      "wardrobes and storage units we have built in Chhatrapati Sambhajinagar (Aurangabad): sliding and hinged wardrobes, lofts, dresser units and display storage.",
    photoAlt: "Floor-to-ceiling wardrobe with loft",
    intro: [
      "Most homes run out of storage before they run out of space. A wardrobe built to the full height of the wall, with a loft above, holds far more than a free-standing one and looks cleaner too.",
      "These are wardrobes and storage units from bedrooms we have completed in Chhatrapati Sambhajinagar, including sliding and hinged doors, two-tone and grooved finishes and units that combine a wardrobe with a dresser and mirror.",
    ],
    highlights: [
      "Sliding and hinged door wardrobes",
      "Full-height units with lofts",
      "Two-tone, grooved and textured laminate finishes",
      "Wardrobes combined with dresser and mirror",
      "Glass-front display and corner storage",
    ],
    services: ["interior-design", "space-planning"],
  },
  {
    slug: "tv-unit",
    label: "TV Units & Feature Walls",
    blurb: "TV units, wall panelling, wallpaper and cladding",
    heading: "TV Unit & Feature Wall Designs",
    seoTitle: "TV Unit & Wall Panel Design in Sambhajinagar (Aurangabad) – Photos",
    metaDescription:
      "TV units and feature walls we have designed in Chhatrapati Sambhajinagar (Aurangabad): wall-mounted TV units, wooden and textured panelling, fluted columns and cladding.",
    photoAlt: "TV unit with wall panelling",
    intro: [
      "The TV wall is usually the focal point of a living room or bedroom, which makes it the best place to spend on a feature finish. These are TV units and feature walls from projects we have completed in Chhatrapati Sambhajinagar.",
      "They range from simple floating TV units with a back panel to full walls in textured laminate, wood-look panels, fluted columns, wallpaper and stone-look cladding.",
    ],
    highlights: [
      "Floating and wall-mounted TV units",
      "Wood-look and textured back panels",
      "Fluted and slatted columns",
      "Wallpaper and stone-look wall cladding",
      "Open shelves and display niches",
    ],
    services: ["interior-design"],
  },
  {
    slug: "pooja-unit",
    label: "Pooja Units & Jali Work",
    blurb: "Mandir units, CNC jali partitions and backlit panels",
    heading: "Pooja Unit & Jali Designs",
    seoTitle: "Pooja Unit (Mandir) & Jali Design in Sambhajinagar (Aurangabad)",
    metaDescription:
      "pooja units and jali work we have designed in Chhatrapati Sambhajinagar (Aurangabad): home mandir units, CNC-cut jali partitions and doors, and backlit Om panels.",
    photoAlt: "Pooja unit with CNC jali and backlit panel",
    intro: [
      "A pooja space needs to feel special while fitting into a modern home, often in a corner of the living room or next to the kitchen. These are pooja units and jali work from homes we have completed in Chhatrapati Sambhajinagar.",
      "They include mandir units with drawers and backlit panels, CNC-cut jali partitions that separate a space without closing it off, jali doors and bell details.",
    ],
    highlights: [
      "Home mandir units with storage drawers",
      "CNC-cut jali partitions and screens",
      "Jali doors for pooja and crockery units",
      "Backlit Om and pattern panels",
      "Hanging bell and brass details",
    ],
    services: ["interior-design"],
  },
  {
    slug: "curtains-blinds",
    label: "Curtains & Blinds",
    blurb: "Curtains, sheers and roman blinds",
    heading: "Curtains & Blinds",
    seoTitle: "Curtains & Blinds in Sambhajinagar (Aurangabad) – Photos",
    metaDescription:
      "curtains and blinds we have fitted in Chhatrapati Sambhajinagar (Aurangabad): eyelet and pleated curtains, printed and plain fabrics, sheers and roman blinds.",
    photoAlt: "Curtains fitted in a finished room",
    intro: [
      "Curtains finish a room. The right fabric and fold make a space feel complete, and the wrong ones can undo good furniture. These are curtains and blinds from rooms we have finished in Chhatrapati Sambhajinagar.",
      "We pick the fabric, colour and stitching style together with the rest of the room, so the curtains match the sofa, bed and walls instead of being an afterthought.",
    ],
    highlights: [
      "Eyelet and pinch-pleat curtains",
      "Printed, textured and plain fabrics",
      "Sheer and blackout combinations",
      "Roman blinds for smaller windows",
      "Fabric matched to sofa and bed upholstery",
    ],
    services: ["interior-design"],
  },
];

export const getGalleryCategory = (slug: string) => GALLERY_CATEGORIES.find((c) => c.slug === slug);

export const GALLERY_IMAGES: GalleryImage[] = [
  { src: "/gallery/living-room-01.jpeg", category: "living-room", width: 1280, height: 960 },
  { src: "/gallery/living-room-02.jpeg", category: "living-room", width: 1280, height: 960 },
  { src: "/gallery/living-room-03.jpeg", category: "living-room", width: 1280, height: 960 },
  { src: "/gallery/living-room-04.jpeg", category: "living-room", width: 960, height: 1280 },
  { src: "/gallery/living-room-05.jpeg", category: "living-room", width: 1280, height: 960 },
  { src: "/gallery/living-room-06.jpeg", category: "living-room", width: 1280, height: 960 },
  { src: "/gallery/living-room-07.jpeg", category: "living-room", width: 1280, height: 960 },
  { src: "/gallery/living-room-08.jpeg", category: "living-room", width: 1280, height: 960 },
  { src: "/gallery/living-room-09.jpeg", category: "living-room", width: 960, height: 1280 },
  { src: "/gallery/living-room-10.jpeg", category: "living-room", width: 1280, height: 960 },
  { src: "/gallery/living-room-11.jpeg", category: "living-room", width: 1200, height: 1600 },
  { src: "/gallery/living-room-12.jpeg", category: "living-room", width: 1280, height: 960 },
  { src: "/gallery/living-room-13.jpeg", category: "living-room", width: 1280, height: 960 },
  { src: "/gallery/living-room-14.jpeg", category: "living-room", width: 1600, height: 1200 },
  { src: "/gallery/living-room-15.jpeg", category: "living-room", width: 1600, height: 1200 },
  { src: "/gallery/living-room-16.jpeg", category: "living-room", width: 1600, height: 1200 },
  { src: "/gallery/living-room-17.jpeg", category: "living-room", width: 1600, height: 1200 },
  { src: "/gallery/living-room-18.jpeg", category: "living-room", width: 1600, height: 1200 },
  { src: "/gallery/living-room-19.jpeg", category: "living-room", width: 1600, height: 1200 },
  { src: "/gallery/living-room-20.jpeg", category: "living-room", width: 1280, height: 960 },
  { src: "/gallery/living-room-21.jpeg", category: "living-room", width: 1280, height: 960 },
  { src: "/gallery/living-room-22.jpeg", category: "living-room", width: 1200, height: 1600 },
  { src: "/gallery/living-room-23.jpeg", category: "living-room", width: 1280, height: 960 },
  { src: "/gallery/living-room-24.jpeg", category: "living-room", width: 1280, height: 960 },
  { src: "/gallery/living-room-25.jpeg", category: "living-room", width: 1200, height: 1600 },
  { src: "/gallery/living-room-26.jpeg", category: "living-room", width: 1600, height: 1200 },
  { src: "/gallery/living-room-27.jpeg", category: "living-room", width: 1600, height: 1200 },
  { src: "/gallery/living-room-28.jpeg", category: "living-room", width: 1600, height: 1200 },
  { src: "/gallery/bedroom-01.jpeg", category: "bedroom", width: 1280, height: 960 },
  { src: "/gallery/bedroom-02.jpeg", category: "bedroom", width: 960, height: 1280 },
  { src: "/gallery/bedroom-03.jpeg", category: "bedroom", width: 960, height: 1280 },
  { src: "/gallery/bedroom-04.jpeg", category: "bedroom", width: 960, height: 1280 },
  { src: "/gallery/bedroom-05.jpeg", category: "bedroom", width: 960, height: 1280 },
  { src: "/gallery/bedroom-06.jpeg", category: "bedroom", width: 1280, height: 960 },
  { src: "/gallery/bedroom-07.jpeg", category: "bedroom", width: 1280, height: 960 },
  { src: "/gallery/bedroom-08.jpeg", category: "bedroom", width: 960, height: 1280 },
  { src: "/gallery/bedroom-09.jpeg", category: "bedroom", width: 960, height: 1280 },
  { src: "/gallery/bedroom-10.jpeg", category: "bedroom", width: 960, height: 1280 },
  { src: "/gallery/bedroom-11.jpeg", category: "bedroom", width: 1200, height: 1600 },
  { src: "/gallery/bedroom-12.jpeg", category: "bedroom", width: 1280, height: 960 },
  { src: "/gallery/bedroom-13.jpeg", category: "bedroom", width: 1280, height: 960 },
  { src: "/gallery/bedroom-14.jpeg", category: "bedroom", width: 1280, height: 960 },
  { src: "/gallery/bedroom-15.jpeg", category: "bedroom", width: 1280, height: 960 },
  { src: "/gallery/bedroom-16.jpeg", category: "bedroom", width: 1280, height: 960 },
  { src: "/gallery/bedroom-17.jpeg", category: "bedroom", width: 960, height: 1280 },
  { src: "/gallery/bedroom-18.jpeg", category: "bedroom", width: 960, height: 1280 },
  { src: "/gallery/bedroom-19.jpeg", category: "bedroom", width: 960, height: 1280 },
  { src: "/gallery/bedroom-20.jpeg", category: "bedroom", width: 960, height: 1280 },
  { src: "/gallery/bedroom-21.jpeg", category: "bedroom", width: 960, height: 1280 },
  { src: "/gallery/bedroom-22.jpeg", category: "bedroom", width: 1200, height: 1600 },
  { src: "/gallery/bedroom-23.jpeg", category: "bedroom", width: 960, height: 1280 },
  { src: "/gallery/bedroom-24.jpeg", category: "bedroom", width: 1280, height: 960 },
  { src: "/gallery/bedroom-25.jpeg", category: "bedroom", width: 720, height: 1280 },
  { src: "/gallery/bedroom-26.jpeg", category: "bedroom", width: 1280, height: 960 },
  { src: "/gallery/bedroom-27.jpeg", category: "bedroom", width: 1280, height: 960 },
  { src: "/gallery/bedroom-28.jpeg", category: "bedroom", width: 1280, height: 960 },
  { src: "/gallery/bedroom-29.jpeg", category: "bedroom", width: 1280, height: 960 },
  { src: "/gallery/kitchen-01.jpeg", category: "modular-kitchen", width: 1280, height: 960 },
  { src: "/gallery/kitchen-02.jpeg", category: "modular-kitchen", width: 1280, height: 960 },
  { src: "/gallery/kitchen-03.jpeg", category: "modular-kitchen", width: 1280, height: 960 },
  { src: "/gallery/kitchen-04.jpeg", category: "modular-kitchen", width: 1280, height: 960 },
  { src: "/gallery/kitchen-05.jpeg", category: "modular-kitchen", width: 960, height: 1280 },
  { src: "/gallery/kitchen-06.jpeg", category: "modular-kitchen", width: 1280, height: 960 },
  { src: "/gallery/wardrobe-01.jpeg", category: "wardrobe", width: 960, height: 1280 },
  { src: "/gallery/wardrobe-02.jpeg", category: "wardrobe", width: 960, height: 1280 },
  { src: "/gallery/wardrobe-03.jpeg", category: "wardrobe", width: 1280, height: 960 },
  { src: "/gallery/wardrobe-04.jpeg", category: "wardrobe", width: 1280, height: 960 },
  { src: "/gallery/wardrobe-05.jpeg", category: "wardrobe", width: 1200, height: 1600 },
  { src: "/gallery/wardrobe-06.jpeg", category: "wardrobe", width: 1200, height: 1600 },
  { src: "/gallery/tv-unit-01.jpeg", category: "tv-unit", width: 1280, height: 960 },
  { src: "/gallery/tv-unit-02.jpeg", category: "tv-unit", width: 1280, height: 960 },
  { src: "/gallery/tv-unit-03.jpeg", category: "tv-unit", width: 1600, height: 900 },
  { src: "/gallery/tv-unit-04.jpeg", category: "tv-unit", width: 1280, height: 960 },
  { src: "/gallery/tv-unit-05.jpeg", category: "tv-unit", width: 1156, height: 867 },
  { src: "/gallery/tv-unit-06.jpeg", category: "tv-unit", width: 867, height: 1156 },
  { src: "/gallery/tv-unit-07.jpeg", category: "tv-unit", width: 1280, height: 960 },
  { src: "/gallery/tv-unit-08.jpeg", category: "tv-unit", width: 1280, height: 960 },
  { src: "/gallery/pooja-jali-01.jpeg", category: "pooja-unit", width: 867, height: 1156 },
  { src: "/gallery/pooja-jali-02.jpeg", category: "pooja-unit", width: 960, height: 1280 },
  { src: "/gallery/pooja-jali-03.jpeg", category: "pooja-unit", width: 1280, height: 960 },
  { src: "/gallery/pooja-jali-04.jpeg", category: "pooja-unit", width: 960, height: 1280 },
  { src: "/gallery/pooja-jali-05.jpeg", category: "pooja-unit", width: 867, height: 1156 },
  { src: "/gallery/pooja-jali-06.jpeg", category: "pooja-unit", width: 899, height: 1599 },
  { src: "/gallery/curtains-01.jpeg", category: "curtains-blinds", width: 960, height: 1280 },
  { src: "/gallery/curtains-02.jpeg", category: "curtains-blinds", width: 960, height: 1280 },
  { src: "/gallery/curtains-03.jpeg", category: "curtains-blinds", width: 1600, height: 1200 },
  { src: "/gallery/curtains-04.jpeg", category: "curtains-blinds", width: 960, height: 1280 },
  { src: "/gallery/curtains-05.jpeg", category: "curtains-blinds", width: 960, height: 1280 },
  { src: "/gallery/curtains-06.jpeg", category: "curtains-blinds", width: 1280, height: 960 },
  { src: "/gallery/curtains-07.jpeg", category: "curtains-blinds", width: 1200, height: 1600 },
  { src: "/gallery/curtains-08.jpeg", category: "curtains-blinds", width: 1200, height: 1600 },
  { src: "/gallery/curtains-09.jpeg", category: "curtains-blinds", width: 1600, height: 1200 },
  { src: "/gallery/curtains-10.jpeg", category: "curtains-blinds", width: 960, height: 1280 },
  { src: "/gallery/curtains-11.jpeg", category: "curtains-blinds", width: 1280, height: 960 },
  { src: "/gallery/curtains-12.jpeg", category: "curtains-blinds", width: 1280, height: 960 },
  { src: "/gallery/curtains-13.jpeg", category: "curtains-blinds", width: 960, height: 1280 },
];
