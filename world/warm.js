// A graphics card learns each kind of drawing (a soft gradient, a round picture, a blurred shadow) the first time it is asked for one, and the page
// stands still for up to a fifth of a second. On a first visit that fell under the visitor's wheel, section after section. Here it learns them
// ahead, one at a time, while nobody scrolls: the same kinds, 64 pixels wide, too faint to be seen. The browser remembers them for the next visit.
export function warm(picture) {
  const pic = `url("${picture}") 0 0 / 200px`, five = "oklch(.8 .1 80 / .5), oklch(.8 .1 80 / .3) 10%, oklch(.8 .1 80 / .2) 30%, oklch(.8 .1 80 / .1) 60%, oklch(.8 .1 80 / 0)";
  const kinds = [
    "border-radius: 9px; background: linear-gradient(#123, #456 40%, #789)", "background: linear-gradient(#123, #456 40%, #789)", `background: linear-gradient(${five})`, `background: radial-gradient(${five})`,
    `border-radius: 9px; background: ${pic}`, `background: ${pic}; filter: drop-shadow(5px 9px 5px #0008)`, `background: ${pic}; mask: linear-gradient(#0000, #000 22%)`, `background: radial-gradient(${five}); mix-blend-mode: screen`,
    "border-radius: 9px; background: #345; box-shadow: 0 1px 1px #0005, 0 18px 34px -12px #0008, inset 0 22px 34px -18px #0009", `color: #fff; text-shadow: 0 1px 6px #000, 0 0 24px #000; display: list-item; list-style: inside "ش"`, "background: #345; filter: blur(1.5px)", "",
  ];
  const box = document.createElement("div"); box.setAttribute("aria-hidden", "true");
  box.style.cssText = "position: fixed; left: 0; top: 0; width: 320px; height: 240px; opacity: .008; pointer-events: none; z-index: 99; contain: strict";
  document.body.append(box);
  let i = 0;
  const next = () => {
    if (i === kinds.length) { setTimeout(() => box.remove(), 500); return; }
    const d = document.createElement("div"); d.style.cssText = `position: absolute; left: ${i % 4 * 80 + 8}px; top: ${(i >> 2) * 80 + 8}px; width: 64px; height: 64px; ${kinds[i]}`;
    if (!kinds[i]) d.innerHTML = '<svg viewBox="0 0 64 64" width="64" height="64" fill="none" stroke="#b3202c" stroke-width="3" stroke-linecap="round"><path d="M4 9C20 60 40 -10 60 50"/></svg>';
    box.append(d); i++; setTimeout(next, 120);
  };
  next();
}
