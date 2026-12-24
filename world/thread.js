// The red thread on the wall: it hangs from a nail at each end of every sill, and runs as far as he has come.
const NS = "http://www.w3.org/2000/svg";

/** Draws it into an empty <svg>. Returns what moves it: (c), where he is, in metres along the wall. seen: the last of the wall that ever shows. */
export function dress(svg, places, long, seen) {
  if (!places.length) return () => {};
  const LOW = 0.135, nails = places.flatMap((p) => [p.at - p.half - 0.3, p.at + p.half + 0.3]), make = (tag, at) => { const el = document.createElementNS(NS, tag); for (const k in at) el.setAttribute(k, at[k]); return el; };
  if (matchMedia("(max-aspect-ratio: 17/20)").matches) nails.push(seen - 0.14);        // on a phone it falls at the page's edge, beside the words
  const ends = [-0.2, ...nails, long + 0.2], sag = (a, b) => 0.02 + (b - a) * 0.03;
  svg.setAttribute("viewBox", `0 -2 ${long} 3`); svg.setAttribute("preserveAspectRatio", "none");
  let d = `M${ends[0]} ${LOW}`; for (let i = 1; i < ends.length; i++) { const a = ends[i - 1], b = ends[i]; d += `Q${(a + b) / 2} ${LOW + sag(a, b) * 2} ${b} ${LOW}`; }
  const under = make("path", { d, class: "under" }), line = make("path", { d }), tail = nails.at(-1), drop = make("path", { d: `M${tail} ${LOW}L${tail} 3`, "stroke-dasharray": "0 9" }), cut = make("clipPath", { id: "come" }), box = make("rect", { x: -1, y: -2, width: 1, height: 3 }), all = make("g", { "clip-path": "url(#come)" });
  cut.append(box); all.append(under, line); svg.replaceChildren(cut, all, drop, ...nails.map((x) => make("circle", { cx: x, cy: LOW - 0.004, r: 0.017 })));
  const move = (c) => {
    const end = Math.min(Math.max((c - move.end + 0.5) / 0.5, 0), 1) || 0;          // at the end of the road it runs on to the last nail, and down the page
    box.setAttribute("width", (1 + c + Math.min(end * 2, 1) * (tail - c)).toFixed(4));
    drop.setAttribute("stroke-dasharray", `${(Math.max(end * 2 - 1, 0) * 3).toFixed(3)} 9`);
  };
  move.end = Infinity; move.tail = tail; return move;
}
