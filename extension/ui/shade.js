// The artwork has no outlines: a shape stands out by the light on it. Write
// fill="shade(<any colour>)" in a drawing and pass the drawing through
// shaded(), which gives each such colour a gradient, lit from the top left.
//
// The light is in proportion to the colour, so at night there is little of it.
//
// A gradient's id comes from its colour, so drawings on one page can't clash:
// the same id is always the same gradient.

// A shape's edge, for where two of the same colour meet: a little deeper.
export const edge = (colour) => `color-mix(in oklab, ${colour} 78%, #3a1232)`;
// Small lines that are drawn, not edges: mouths, brows, tails.
export const LINE = "#4a2238";

export function shaded(markup) {
  const made = new Map();
  const body = markup.replace(/fill="shade\((.*?)\)"/g, (_, colour) => {
    const id = `lit-${colour.replace(/[^a-z0-9]+/gi, "-")}`;
    made.set(
      id,
      `<linearGradient id="${id}" x1="0.25" y1="0" x2="0.6" y2="1"><stop offset="0" style="stop-color:oklab(from ${colour} calc(l * 1.07) a calc(b + 0.012))"/><stop offset="0.5" style="stop-color:${colour}"/><stop offset="1" style="stop-color:color-mix(in oklab, ${colour} 84%, #4a1f52)"/></linearGradient>`
    );
    return `fill="url(#${id})"`;
  });
  // Inside the <svg> if the drawing has its own, or they'd not be gradients at all.
  const at = /^<svg[^>]*>/.exec(body)?.[0].length ?? 0;
  return `${body.slice(0, at)}<defs>${[...made.values()].join("")}</defs>${body.slice(at)}`;
}
