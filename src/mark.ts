/*
 * The mark: a lowercase n that is also a horseshoe magnet. Its two tips are lit while the line lives, and red when it
 * doesn't. The files in public/ are drawn from here: pnpm card.
 */
export const MARK = {
  body: "M10.5 10H18v3.5c1.6-2.2 3.8-3.5 6.4-3.5 7.4 0 13.1 5.8 13.1 13.3v7.2h-8v-7a5.5 5.5 0 0 0-11 0v7h-8z",
  tips: "M10.5 32.5h8v6h-8zm19 0h8v6h-8z",
};
const TIPS = { lit: "#4a7cff", out: "#ff4b3e" };

/** The mark on its tile, as a file. `corner` is how round the tile is: 0 fills the square, for who cuts it themselves. */
export const tile = (line: keyof typeof TIPS = "lit", corner = 10) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="${corner}" fill="#070708"/><path fill="#ecebe6" d="${MARK.body}"/><path fill="${TIPS[line]}" d="${MARK.tips}"/></svg>`;

/** The icon of a dead line. It comes along with the page: when it is needed, nothing can be fetched. */
export const OUT_ICON = `data:image/svg+xml,${encodeURIComponent(tile("out"))}`;
