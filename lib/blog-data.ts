// Blog posts. Photos are referenced by their gallery file name without extension
// ("kitchen-01" → /gallery/kitchen-01.jpeg) so captions stay tied to real project photos.

export type BlogPhoto = { photo: string; caption: string };

export type BlogSection = {
  heading: string;
  body: string[];
  /** One large photo under the text. */
  image?: BlogPhoto;
  /** A grid of photos under the text (for idea lists). */
  gallery?: BlogPhoto[];
  /** Highlighted tip box. */
  tip?: string;
  /** "See more" link, usually to a portfolio category. */
  link?: { href: string; label: string };
};

export type BlogPost = {
  slug: string;
  title: string;
  /** Meta description and listing summary. */
  description: string;
  /** First published (YYYY-MM-DD). */
  date: string;
  /** Last rewritten (YYYY-MM-DD). */
  updated?: string;
  /** Short label shown on cards: Budget, Ideas, Materials… */
  tag: string;
  cover: BlogPhoto;
  /** Service page this article leads to. */
  service: { slug: string; label: string };
  /** Opening paragraphs. */
  intro: string[];
  /** "In short" box at the top. */
  takeaways: string[];
  sections: BlogSection[];
  faq?: { q: string; a: string }[];
};

export const photoSrc = (photo: string) => `/gallery/${photo}.jpeg`;

export const posts: BlogPost[] = [
  {
    slug: "pooja-unit-designs-for-modern-flats",
    title: "Pooja Unit Designs for Modern Flats: 6 Ideas From Real Homes",
    description:
      "No separate pooja room? These mandir units and jali designs from homes in Chhatrapati Sambhajinagar (Aurangabad) fit a corner, a wall or even the kitchen.",
    date: "2026-12-11",
    tag: "Ideas",
    cover: { photo: "pooja-jali-01", caption: "Backlit Om panel framed by a CNC jali arch and brass bells" },
    service: { slug: "interior-design", label: "Interior Design" },
    intro: [
      "Most new flats in Sambhajinagar don't come with a pooja room. You get a corner, a wall, or if you're lucky a small niche next to the kitchen, and you still want the mandir to feel like the most special spot in the house.",
      "The good news is that a dedicated room isn't needed. Here are six pooja setups we've designed and built for clients, and why each one works.",
    ],
    takeaways: [
      "You don't need a separate room. A well-designed unit in a corner or wall works.",
      "Backlighting does more for the feel of a mandir than any expensive material.",
      "CNC jali lets you mark off the pooja area without closing it in.",
      "Always plan drawers for diyas, agarbatti and pooja items, or they end up on the floor.",
    ],
    sections: [
      {
        heading: "1. The backlit Om wall",
        body: [
          "If your pooja area is a passage or an open corner, make the wall itself the mandir. A backlit panel with an Om or lotus pattern glows softly in the evening and becomes the focal point of the whole space.",
          "Here we framed it with a CNC jali arch overhead and hung brass bells along the edge, so it feels like you're stepping into a temple rather than walking past a wall.",
        ],
        image: { photo: "pooja-jali-01", caption: "Backlit Om panel with a jali arch and bells" },
        tip: "Ask for warm white LEDs (around 3000K) behind the panel. Cool white makes a mandir look like a shop display.",
      },
      {
        heading: "2. The classic mandir unit with storage",
        body: [
          "A free-standing temple from the market rarely fits the space properly. A built-in unit can be sized exactly to the wall, with a raised platform for the idols, a framed backdrop and drawers below.",
          "This one uses a warm mustard back panel inside a white frame, with a jali screen on the side for privacy.",
        ],
        image: { photo: "pooja-jali-02", caption: "Built-in mandir with drawers, framed backdrop and jali side screen" },
      },
      {
        heading: "3. The kitchen-corner mandir",
        body: [
          "In many flats the only free corner is in or next to the kitchen, and that's fine, as long as the mandir is clearly its own space. Here the pooja unit sits beside the modular kitchen with its own backdrop and jali, so it reads as a separate area.",
        ],
        image: { photo: "pooja-jali-03", caption: "Pooja unit built next to an L-shaped modular kitchen" },
        tip: "Keep the mandir away from the hob. Smoke and grease will stain a light backdrop within months.",
      },
      {
        heading: "4. Jali doors you can close",
        body: [
          "If the pooja area is in the living room and you want to close it when guests visit, jali doors are the answer. They hide the clutter but keep the diya visible through the pattern.",
          "We built this double-door unit with carved jali panels, so the diya still glows through when the doors are shut.",
        ],
        image: { photo: "pooja-jali-04", caption: "Double jali doors with a carved panel above" },
      },
      {
        heading: "5 & 6. Small details that make it feel finished",
        body: [
          "A row of hanging brass bells, a backlit jali corner or a single patterned panel can lift a simple setup. These cost little compared to the unit itself but are what people notice first.",
        ],
        gallery: [
          { photo: "pooja-jali-05", caption: "Brass bells along a jali partition" },
          { photo: "pooja-jali-06", caption: "Backlit jali corner with cove lighting" },
        ],
        link: { href: "/portfolio/pooja-unit", label: "See all our pooja unit and jali work" },
      },
    ],
    faq: [
      {
        q: "Can I have a pooja unit in a small 1BHK or 2BHK flat?",
        a: "Yes. A wall-mounted or corner unit only needs a few feet of wall. The key is planning it with the rest of the interior so it doesn't look added on later.",
      },
      {
        q: "What material is best for a pooja unit?",
        a: "For the carcass, the same good-quality plywood as your other furniture. For the backdrop, laminate, CNC-cut MDF jali or a backlit acrylic panel all work well. Avoid materials that discolour with heat near the diya.",
      },
      {
        q: "Which direction should the pooja unit face?",
        a: "Many families follow Vastu and prefer the idols facing east or west. Tell us your preference at the planning stage and we design the layout around it.",
      },
    ],
  },
  {
    slug: "bedroom-design-ideas-sambhajinagar",
    title: "12 Bedroom Designs From Real Sambhajinagar Homes (Steal These Ideas)",
    description:
      "Real bedrooms we've designed in Chhatrapati Sambhajinagar (Aurangabad): padded headboards, false ceilings, wallpaper and colour ideas you can use in your own home.",
    date: "2026-12-11",
    tag: "Ideas",
    cover: { photo: "bedroom-01", caption: "Chevron padded headboard with cove-lit ceiling and wardrobe" },
    service: { slug: "interior-design", label: "Interior Design" },
    intro: [
      "Pinterest bedrooms look great until you realise they were shot in a 20-foot room with floor-to-ceiling windows. These are real bedrooms in real Sambhajinagar flats and bungalows, with ordinary room sizes and windows where the builder put them.",
      "We've grouped them by the one idea that makes each room work, so you can borrow just the part you like.",
    ],
    takeaways: [
      "The headboard is the easiest way to give a bedroom personality.",
      "A false ceiling with cove lighting changes the mood more than anything else in the room.",
      "One feature wall (wallpaper or texture) is enough. Don't do all four.",
      "Plan side tables, wardrobe and dresser together so they match.",
    ],
    sections: [
      {
        heading: "Headboards that do the talking",
        body: [
          "A padded headboard is the single biggest upgrade for a bedroom. It's comfortable to lean against, it hides a plain wall and it sets the style of the whole room. Chevron, diamond-tufted and vertical channel patterns are the ones our clients pick most.",
        ],
        gallery: [
          { photo: "bedroom-01", caption: "Chevron headboard that extends into side panels" },
          { photo: "bedroom-03", caption: "Diamond-tufted grey headboard" },
          { photo: "bedroom-10", caption: "Diamond tufting against a wood-look wall" },
          { photo: "bedroom-08", caption: "Horizontal channel headboard on a textured wall" },
        ],
        tip: "Take the headboard panel up past the side tables and across the wall. It makes the bed look custom-built instead of bought.",
      },
      {
        heading: "Ceilings that set the mood",
        body: [
          "Most people forget to look up, but the ceiling is what you see last thing at night. Cove lighting gives a soft glow without a harsh tube light, and a contrast panel or coloured ceiling adds depth.",
        ],
        gallery: [
          { photo: "bedroom-02", caption: "Profile light lines framing a textured ceiling" },
          { photo: "bedroom-29", caption: "White diamond panel set into a dark textured ceiling" },
          { photo: "bedroom-17", caption: "Soft lavender ceiling panel" },
          { photo: "bedroom-18", caption: "Teal ceiling picking up the curtain colour" },
        ],
        tip: "Ask for the cove lights on a separate switch from the main lights. You'll use them every single night.",
      },
      {
        heading: "One feature wall, done properly",
        body: [
          "Wallpaper or a textured finish on the wall behind the bed adds character without overwhelming the room. Keep the other three walls plain so it stands out.",
        ],
        gallery: [
          { photo: "bedroom-07", caption: "Floral wallpaper with a pink-beige padded headboard" },
          { photo: "bedroom-15", caption: "Textured wallpaper behind a geometric headboard" },
          { photo: "bedroom-11", caption: "Checkerboard ceiling detail above a chevron headboard" },
        ],
      },
      {
        heading: "Twin beds for kids and guests",
        body: [
          "For children's rooms and guest rooms, two single beds in an L-shape save floor space and still look designed. A shared padded backrest ties them together.",
        ],
        image: { photo: "bedroom-13", caption: "Twin beds in an L-shape with one continuous channel backrest" },
        link: { href: "/portfolio/bedroom", label: "See all bedroom photos" },
      },
    ],
    faq: [
      {
        q: "Is a padded headboard hard to keep clean?",
        a: "Not if you choose the right fabric. Suede-finish and leatherette fabrics can be wiped clean and hold up well in daily use.",
      },
      {
        q: "Do I need a false ceiling in every bedroom?",
        a: "No. If the ceiling height is low or the budget is tight, cove lighting along just one side, or a simple border, gives a similar effect for less.",
      },
    ],
  },
  {
    slug: "what-decides-interior-design-cost-sambhajinagar",
    title: "Where Your Interior Budget Actually Goes (and Where People Waste It)",
    description:
      "What really decides home interior cost in Chhatrapati Sambhajinagar (Aurangabad): carpentry, materials, ceilings and lighting, plus where to save and where never to cut corners.",
    date: "2026-11-26",
    updated: "2026-12-11",
    tag: "Budget",
    cover: { photo: "kitchen-01", caption: "Gloss acrylic modular kitchen with dining" },
    service: { slug: "interior-design", label: "Interior Design" },
    intro: [
      "Two families buy identical 2BHK flats in the same building. One spends almost twice as much on interiors as the other, and honestly, the cheaper one might look better.",
      "The difference is rarely the designer's fee. It's where the money goes. After years of quoting and building homes in Sambhajinagar, here's what actually drives the number on your quotation.",
    ],
    takeaways: [
      "Carpentry (kitchen, wardrobes, TV unit, beds) is usually the biggest part of the bill.",
      "The finish you pick (laminate, acrylic, veneer) moves the price more than the design does.",
      "Ceilings, lighting and painting are cheap to plan early and expensive to add later.",
      "Never save on hardware or the board inside your kitchen.",
    ],
    sections: [
      {
        heading: "Carpentry is the big one",
        body: [
          "Kitchen, wardrobes, TV unit, beds, pooja unit: everything built to measure is priced by size, and it adds up to most of the total. A full-height wardrobe with a loft costs more than a 7-foot one, but it also holds a lot more.",
          "This is why two quotations for the same flat can look so different. One might include lofts everywhere and the other none.",
        ],
        image: { photo: "wardrobe-02", caption: "Full-height wardrobe with loft: more material, much more storage" },
        tip: "Ask for the carpentry listed room by room with sizes. It's the only way to compare two quotations fairly.",
      },
      {
        heading: "The finish changes the price more than the design",
        body: [
          "The same kitchen layout can be done in laminate, gloss acrylic or veneer, and the price changes a lot between them. Acrylic gives that mirror-like shine in the photo above, while a good matte laminate looks just as clean and hides fingerprints better.",
          "Pick the finish based on how the room is used. A family with young kids may be happier with laminate shutters than with acrylic they have to wipe every day.",
        ],
        link: { href: "/blog/choosing-materials-for-wardrobes-and-kitchens", label: "Laminate vs acrylic vs veneer: our full comparison" },
      },
      {
        heading: "Ceilings and lighting: decide early",
        body: [
          "False ceilings, cove lighting and profile lights are separate line items, and they're where people most often say “let's add it later”. Later usually means breaking finished work, repainting and paying twice.",
        ],
        image: { photo: "living-room-04", caption: "Wooden slat ceiling panel planned along with the sofa layout" },
        tip: "Even if you skip the false ceiling now, get the electrical points and wiring for it done during the main work.",
      },
      {
        heading: "Where you can save",
        body: [
          "Loose furniture like chairs and side tables can be bought later. Decorative wallpaper can go on one wall instead of three. Curtains can be simpler in rooms you rarely use. Simple shapes cost less than complicated profiles and often age better.",
        ],
      },
      {
        heading: "Where you should never save",
        body: [
          "Hinges, drawer channels and soft-close fittings get used thousands of times. Cheap ones sag within a year and make even expensive shutters look bad.",
          "In the kitchen, the board under the sink and around the hob takes the most water and heat. Use moisture-resistant board there, even if you save elsewhere.",
        ],
        image: { photo: "kitchen-06", caption: "Laminate kitchen with tall storage: hardware is where quality shows" },
      },
    ],
    faq: [
      {
        q: "How much does a 2BHK interior cost in Sambhajinagar?",
        a: "It depends mostly on how much carpentry you want and the finishes you choose. Call or WhatsApp us with your flat size and the rooms you want done, and we'll give you a measured, itemised estimate.",
      },
      {
        q: "Is it cheaper to hire a carpenter directly?",
        a: "The labour may be cheaper, but you take on design, material buying, quality checks and coordination yourself. Mistakes in measurement or material often cost more than the savings.",
      },
    ],
  },
  {
    slug: "how-to-plan-a-home-interior-step-by-step",
    title: "Planning a Home Interior? Do It in This Order (or Pay Twice)",
    description:
      "The right order for planning a flat or house interior, from layout and budget to materials, site work and handover, so you don't break and redo finished work.",
    date: "2026-11-27",
    updated: "2026-12-11",
    tag: "Planning",
    cover: { photo: "living-room-01", caption: "Living room with TV wall, cove ceiling and L-shaped sofa" },
    service: { slug: "space-planning", label: "Space Planning" },
    intro: [
      "Almost every interior horror story we hear comes down to one thing: doing the steps in the wrong order. The electrician comes after the wardrobe is fixed. The AC point ends up behind the TV unit. The sofa arrives and doesn't fit the wall it was bought for.",
      "Here's the order we follow on every project. It works for a 1BHK as well as a bungalow.",
    ],
    takeaways: [
      "Layout first, colours last.",
      "Fix the budget before you fall in love with finishes.",
      "Electrical and plumbing points must be final before any carpentry starts.",
      "Approve drawings in writing so everyone builds the same thing.",
    ],
    sections: [
      {
        heading: "Step 1: Measure and plan the layout",
        body: [
          "Start with how you'll use each room, not how it will look. Where does the TV go? Which wall gets the wardrobe? Where will you sit to read? A proper measured layout answers these before anyone talks about colours.",
        ],
        image: { photo: "living-room-02", caption: "Sofa layout planned around the room's windows and doors" },
      },
      {
        heading: "Step 2: Set the budget, room by room",
        body: [
          "Split your budget by room and by item: kitchen, wardrobes, ceiling, lighting, furniture. This stops one room from eating everything, and tells you early where you need simpler finishes.",
        ],
        link: { href: "/blog/what-decides-interior-design-cost-sambhajinagar", label: "Where your interior budget actually goes" },
      },
      {
        heading: "Step 3: Lock electrical and plumbing points",
        body: [
          "TV wall, bedside switches, AC points, kitchen appliances, geyser, cove lights. Mark every point on the drawing before work starts. Moving a point after carpentry means cutting finished panels.",
        ],
        image: { photo: "tv-unit-04", caption: "TV unit with wiring, shelves and console planned together" },
        tip: "Stand in each room and imagine a normal day: where you charge your phone, where you switch off the light from bed. Add points for those spots.",
      },
      {
        heading: "Step 4: Choose materials and finishes",
        body: [
          "Now pick boards, laminates, acrylics, wallpaper and fabrics. Look at samples in daylight in the actual room if you can. Colours change a lot between a showroom and your flat.",
        ],
      },
      {
        heading: "Step 5: Approve drawings, then build",
        body: [
          "Get final drawings for each unit with sizes and materials, and sign off on them. This one step prevents most arguments on site. Then civil work, electrical, false ceiling, carpentry, painting and finishing go in that order.",
        ],
        image: { photo: "bedroom-04", caption: "Ceiling, headboard and side tables built to one approved drawing" },
      },
      {
        heading: "Step 6: Handover with a checklist",
        body: [
          "Before final payment, open every drawer and shutter, switch on every light and check every tap. Make a list of small fixes and get them done before you move in. Once the furniture is in, nobody wants to come back for a hinge.",
        ],
        link: { href: "/portfolio", label: "See finished homes in our portfolio" },
      },
    ],
  },
  {
    slug: "choosing-materials-for-wardrobes-and-kitchens",
    title: "Laminate vs Acrylic vs Veneer: What We'd Pick for Your Kitchen and Wardrobes",
    description:
      "Honest comparison of laminate, acrylic and veneer finishes for modular kitchens and wardrobes in Indian homes, with photos of real projects and what to choose for daily use.",
    date: "2026-11-28",
    updated: "2026-12-11",
    tag: "Materials",
    cover: { photo: "kitchen-02", caption: "Two-tone gloss crockery units over a dining table" },
    service: { slug: "interior-design", label: "Interior Design" },
    intro: [
      "Every client asks the same question at the material stage: “Acrylic looks so nice, but will it last?” The honest answer is: it depends on who's using the kitchen.",
      "Here's how the three most common finishes actually behave after a few years of Indian cooking, kids and monsoon humidity.",
    ],
    takeaways: [
      "Laminate: tough, easy to maintain, best value. The safe choice for most families.",
      "Acrylic: stunning gloss, but shows fingerprints and fine scratches.",
      "Veneer: real wood look, needs polish and care.",
      "The board inside matters more than the finish outside.",
    ],
    sections: [
      {
        heading: "Laminate: the workhorse",
        body: [
          "Laminate handles heat, scratches and cleaning well, and it comes in hundreds of colours and textures, including wood and stone looks that are hard to tell from the real thing. For a family kitchen that gets used three times a day, it's what we recommend most often.",
        ],
        image: { photo: "kitchen-06", caption: "Laminate kitchen in grey and wood tones" },
      },
      {
        heading: "Acrylic: the showstopper",
        body: [
          "Acrylic gives a deep, mirror-like gloss that makes a kitchen look premium. The trade-off is that it shows fingerprints, and fine scratches catch the light. It's great for overhead cabinets and wardrobes, which get touched less than the lower kitchen shutters.",
        ],
        image: { photo: "kitchen-01", caption: "Dark gloss acrylic kitchen" },
        tip: "Mix them: acrylic for the top cabinets where it shows, laminate for the bottom ones that take the daily wear.",
      },
      {
        heading: "Wardrobes: where you can have fun",
        body: [
          "Wardrobes get far less abuse than kitchens, so this is the place for two-tone designs, grooves, open display sections and glossy finishes.",
        ],
        gallery: [
          { photo: "wardrobe-01", caption: "Grey and white sliding wardrobe with line detailing" },
          { photo: "wardrobe-05", caption: "Dark gloss wardrobe with a display section" },
          { photo: "wardrobe-03", caption: "White and textured-grey sliding wardrobe" },
          { photo: "wardrobe-02", caption: "Grooved white shutters with a contrast loft" },
        ],
        link: { href: "/portfolio/wardrobe", label: "See all our wardrobe designs" },
      },
      {
        heading: "What's inside counts more",
        body: [
          "The finish is only the skin. The board underneath decides whether the unit lasts. In the kitchen, especially under the sink, use moisture-resistant board. Good hinges and channels keep doors aligned for years.",
        ],
        link: { href: "/portfolio/modular-kitchen", label: "See our modular kitchens" },
      },
    ],
    faq: [
      {
        q: "Which is better for a kitchen, laminate or acrylic?",
        a: "For most families, laminate on the lower cabinets and either laminate or acrylic on the upper cabinets. It gives you the look where it shows and durability where it's needed.",
      },
      {
        q: "Does acrylic get scratched easily?",
        a: "It shows fine scratches more than laminate does, especially in dark colours. Cleaning with a soft cloth and avoiding abrasive scrubbers keeps it looking new much longer.",
      },
    ],
  },
  {
    slug: "questions-to-ask-before-hiring-an-interior-designer",
    title: "7 Questions to Ask Before You Hire an Interior Designer",
    description:
      "Seven questions to ask any interior designer in Sambhajinagar (Aurangabad) before you pay an advance, covering past work, quotations, timelines, payments and warranty.",
    date: "2026-11-29",
    updated: "2026-12-11",
    tag: "Hiring",
    cover: { photo: "living-room-03", caption: "Finished living room with feature TV wall" },
    service: { slug: "site-execution", label: "Site Execution" },
    intro: [
      "Every designer's Instagram looks amazing. The difference between a good one and a painful one only shows up three months into the project, when the deadline has passed and the quotation has quietly grown.",
      "These seven questions, asked at the first meeting, will tell you most of what you need to know.",
    ],
    takeaways: [
      "Ask to see finished homes, not just renders.",
      "Insist on a measured, itemised quotation.",
      "Get the timeline and payment schedule in writing.",
      "Ask who you call after handover.",
    ],
    sections: [
      {
        heading: "1. “Can I see homes you've actually finished?”",
        body: [
          "3D renders are easy. Real photos of finished homes, ideally of a similar size and budget to yours, show what the team can actually deliver. Even better: ask if you can speak to a past client.",
        ],
        link: { href: "/portfolio", label: "Our finished projects" },
      },
      {
        heading: "2. “Is the quotation measured and itemised?”",
        body: [
          "A good quotation lists every unit with its size, material and finish. A one-line “2BHK interior: ₹X” is a warning sign. It leaves room for “that wasn't included” later.",
        ],
      },
      {
        heading: "3. “What is not included?”",
        body: [
          "Electrical work, painting, false ceilings, loose furniture, curtains: some designers include them, some don't. Knowing upfront saves an awkward conversation and a surprise bill.",
        ],
      },
      {
        heading: "4. “Who will be on site every day?”",
        body: [
          "Design is half the job. Ask whether the people who draw your home are the same people who build it, and who supervises the carpenters daily.",
        ],
        image: { photo: "tv-unit-01", caption: "Design and site work by the same team: the finish matches the drawing" },
      },
      {
        heading: "5. “When will it be finished, in writing?”",
        body: [
          "A start date, a finish date and what happens if the schedule slips. If a designer won't commit to a date on paper, they probably won't meet it in person either.",
        ],
      },
      {
        heading: "6. “How are payments linked to progress?”",
        body: [
          "Payments should follow completed stages of work, not dates on a calendar. Be careful of large advances before any work has started.",
        ],
        tip: "Keep the last payment for after the snag list (small fixes) is complete. It's the best way to make sure they get done.",
      },
      {
        heading: "7. “Who do I call after handover?”",
        body: [
          "A hinge needs adjusting, a drawer sticks, a light stops working. Ask what warranty they give on carpentry and fittings, and who actually picks up the phone six months later.",
        ],
      },
    ],
  },
];

export const getPost = (slug: string) => posts.find((p) => p.slug === slug);

/** Rough reading time at ~200 words a minute. */
export function readMinutes(post: BlogPost): number {
  const text = [
    ...post.intro,
    ...post.takeaways,
    ...post.sections.flatMap((s) => [s.heading, ...s.body, s.tip ?? ""]),
    ...(post.faq ?? []).flatMap((f) => [f.q, f.a]),
  ].join(" ");
  return Math.max(1, Math.round(text.split(/\s+/).length / 200));
}
