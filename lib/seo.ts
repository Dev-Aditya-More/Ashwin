// Single source of truth for the business's name, address and phone (NAP).
// Google cross-checks these against the Google Business Profile, so keep them
// identical to what's listed there.

export const SITE_URL = "https://ashwincreations.com";

export const BUSINESS = {
  name: "Ashwin Creations",
  alternateNames: ["Ashwin", "Ashwin Interiors", "Ashwin Enterprises"],
  phone: "+919822990577",
  email: "vikas@ashwincreations.com",
  foundingYear: "2016",
  address: {
    streetAddress:
      "10, Ghole Complex, Near Mhaske Petrol Pump, Beed Bypass Road",
    addressLocality: "Chhatrapati Sambhajinagar",
    addressRegion: "Maharashtra",
    postalCode: "431010",
    addressCountry: "IN",
  },
  // Approximate — replace with the exact pin from the Google Business Profile.
  geo: { latitude: 19.8762, longitude: 75.3433 },
  sameAs: [
    "https://www.instagram.com/ashwin__creations/",
    "https://www.facebook.com/1040255155841760?ref=PROFILE_EDIT_xav_ig_profile_page_web",
  ],
};

// Landscape project photo used for link previews (WhatsApp, Facebook, etc.)
export const OG_IMAGE = {
  url: "/gallery/living-room-01.jpeg",
  width: 1280,
  height: 960,
  alt: "Living room interior designed by Ashwin Creations, Chhatrapati Sambhajinagar",
};

export const BUSINESS_ID = `${SITE_URL}/#business`;

// People still search "Aurangabad" far more than the new city name.
export const AREA_SERVED = [
  {
    "@type": "City",
    name: "Chhatrapati Sambhajinagar",
    alternateName: "Aurangabad",
  },
  { "@type": "State", name: "Maharashtra" },
];

export const businessJsonLd = {
  "@context": "https://schema.org",
  "@type": "HomeAndConstructionBusiness",
  "@id": BUSINESS_ID,
  name: BUSINESS.name,
  alternateName: BUSINESS.alternateNames,
  url: SITE_URL,
  logo: `${SITE_URL}/ashwin-creations-logo.png`,
  image: [`${SITE_URL}${OG_IMAGE.url}`, `${SITE_URL}/gallery/bedroom-09.jpeg`],
  telephone: BUSINESS.phone,
  email: BUSINESS.email,
  foundingDate: BUSINESS.foundingYear,
  priceRange: "₹₹₹",
  description:
    "Interior design, architectural design, civil planning and site execution in Chhatrapati Sambhajinagar (Aurangabad), Maharashtra. Established 2016.",
  address: { "@type": "PostalAddress", ...BUSINESS.address },
  geo: { "@type": "GeoCoordinates", ...BUSINESS.geo },
  areaServed: AREA_SERVED,
  knowsAbout: [
    "Interior design",
    "Architectural design",
    "Civil planning",
    "Landscape design",
    "Space planning",
    "Site execution",
  ],
  openingHoursSpecification: [
    {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: [
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
      ],
      opens: "09:00",
      closes: "18:00",
    },
  ],
  sameAs: BUSINESS.sameAs,
};

export const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": `${SITE_URL}/#website`,
  name: BUSINESS.name,
  alternateName: [...BUSINESS.alternateNames, "ashwincreations.com"],
  url: SITE_URL,
  publisher: { "@id": BUSINESS_ID },
};
