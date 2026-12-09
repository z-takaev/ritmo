export type LayoutRect = {
  x: number;
  y: number;
  width: number;
  height: number;
};
export type SpotlightRect = LayoutRect & { radius: number };
export type TourViewport = LayoutRect;

export function spotlightFrame(
  target: LayoutRect,
  viewport: TourViewport,
): SpotlightRect | null {
  if (
    ![
      target.x,
      target.y,
      target.width,
      target.height,
      viewport.x,
      viewport.y,
      viewport.width,
      viewport.height,
    ].every(Number.isFinite) ||
    target.width <= 0 ||
    target.height <= 0 ||
    viewport.width <= 0 ||
    viewport.height <= 0
  )
    return null;
  const left = Math.max(viewport.x, target.x - 6);
  const top = Math.max(viewport.y, target.y - 6);
  const right = Math.min(
    viewport.x + viewport.width,
    target.x + target.width + 6,
  );
  const bottom = Math.min(
    viewport.y + viewport.height,
    target.y + target.height + 6,
  );
  if (right - left < 16 || bottom - top < 16) return null;
  // Для большой сетки показываем верхнюю видимую часть, оставляя место пояснению.
  const height = Math.min(bottom - top, viewport.height * 0.38);
  return {
    x: left,
    y: top,
    width: right - left,
    height,
    radius: Math.min(16, height / 2, (right - left) / 2),
  };
}

export function tooltipPlacement(
  frame: SpotlightRect | null,
  viewport: TourViewport,
  measuredHeight: number,
) {
  const width = Math.min(360, viewport.width);
  const height = Math.min(measuredHeight, viewport.height);
  const x = Math.max(
    viewport.x,
    Math.min(
      (frame ? frame.x + frame.width / 2 : viewport.x + viewport.width / 2) -
        width / 2,
      viewport.x + viewport.width - width,
    ),
  );
  const below = frame
    ? viewport.y + viewport.height - (frame.y + frame.height) - 16
    : viewport.height;
  const above = frame ? frame.y - viewport.y - 16 : 0;
  const side = below >= height || below >= above ? "below" : "above";
  const availableHeight = Math.max(
    0,
    frame ? (side === "below" ? below : above) : viewport.height,
  );
  const y = frame
    ? side === "below"
      ? frame.y + frame.height + 16
      : frame.y - Math.min(height, availableHeight) - 16
    : viewport.y + (viewport.height - height) / 2;
  return {
    x,
    y: Math.max(viewport.y, y),
    width,
    maxHeight: availableHeight,
    side,
  };
}

export function spotlightBounds(
  frames: readonly SpotlightRect[],
): SpotlightRect | null {
  if (!frames.length) return null;
  const x = Math.min(...frames.map((frame) => frame.x));
  const y = Math.min(...frames.map((frame) => frame.y));
  return {
    x,
    y,
    width: Math.max(...frames.map((frame) => frame.x + frame.width)) - x,
    height: Math.max(...frames.map((frame) => frame.y + frame.height)) - y,
    radius: 0,
  };
}

export function spotlightBackdropAreas(
  width: number,
  height: number,
  frames: readonly SpotlightRect[],
): LayoutRect[] {
  const cuts = [
    ...new Set([
      0,
      height,
      ...frames.flatMap((frame) => [frame.y, frame.y + frame.height]),
    ]),
  ].sort((a, b) => a - b);
  const areas: LayoutRect[] = [];
  for (let index = 0; index < cuts.length - 1; index++) {
    const y = cuts[index],
      bottom = cuts[index + 1];
    const holes = frames
      .filter((frame) => frame.y < bottom && frame.y + frame.height > y)
      .sort((a, b) => a.x - b.x);
    let x = 0;
    for (const hole of holes) {
      if (hole.x > x)
        areas.push({ x, y, width: hole.x - x, height: bottom - y });
      x = Math.max(x, hole.x + hole.width);
    }
    if (x < width) areas.push({ x, y, width: width - x, height: bottom - y });
  }
  return areas.filter((area) => area.width > 0 && area.height > 0);
}

export function spotlightPath(
  width: number,
  height: number,
  value: SpotlightRect | readonly SpotlightRect[] | null,
) {
  const outer = `M0 0H${width}V${height}H0Z`;
  const frames = value === null ? [] : "x" in value ? [value] : value;
  return (
    outer +
    frames
      .map(
        ({ x, y, width: w, height: h, radius: r }) =>
          ` M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`,
      )
      .join("")
  );
}
