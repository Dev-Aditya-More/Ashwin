const config = {
  plugins: {
    "@tailwindcss/postcss": {},
    // Tailwind v4 wraps every style in @layer, which Chrome < 99 (older Android phones) ignores entirely —
    // the site then shows with no styles. This flattens the layers into plain CSS with the same cascade.
    "@csstools/postcss-cascade-layers": {},
  },
};

export default config;
