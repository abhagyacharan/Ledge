import type { ShareRow } from "./cards";

/** The share picture: 4:5, the size social apps like. Drawn by hand on a canvas (no library). */
export const SHARE_WIDTH = 1080;
export const SHARE_HEIGHT = 1350;

// A picture looks the same whatever theme the app is in: the dark card of the dashboard look.
const BG = "#15181a";
const INK = "#f2f4f1";
const SOFT = "#aeb4ae";
const EDGE = "#ffffff1f";
const ACCENT = "#f58445";

function fontFamilies() {
  const style = getComputedStyle(document.documentElement);
  const pick = (name: string, fallback: string) => {
    const value = style.getPropertyValue(name).trim();
    return value ? `${value}, ${fallback}` : fallback;
  };
  return {
    display: pick("--font-bricolage", "system-ui, sans-serif"),
    body: pick("--font-sans", "system-ui, sans-serif"),
    mono: pick("--font-plex-mono", "ui-monospace, monospace"),
  };
}

/** Makes sure the three typefaces are ready before drawing, so the picture never uses a fallback. */
async function loadFonts(f: ReturnType<typeof fontFamilies>) {
  try {
    await Promise.all([
      document.fonts.load(`600 80px ${f.display}`),
      document.fonts.load(`500 40px ${f.body}`),
      document.fonts.load(`500 36px ${f.mono}`),
    ]);
  } catch {
    // Fall back to system fonts: the picture is still readable.
  }
}

/** Shrinks `text` with an ellipsis until it fits `maxWidth`. */
function fit(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let out = text;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) out = out.slice(0, -1);
  return `${out}…`;
}

export async function drawShareCard(
  canvas: HTMLCanvasElement,
  input: { year: number; rows: ShareRow[] },
): Promise<void> {
  const families = fontFamilies();
  await loadFonts(families);
  canvas.width = SHARE_WIDTH;
  canvas.height = SHARE_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const pad = 88;

  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, SHARE_WIDTH, SHARE_HEIGHT);

  // A soft orange glow in the corner, the one flourish.
  const glow = ctx.createRadialGradient(SHARE_WIDTH, 0, 0, SHARE_WIDTH, 0, 760);
  glow.addColorStop(0, "rgba(245,132,69,0.34)");
  glow.addColorStop(1, "rgba(245,132,69,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, SHARE_WIDTH, SHARE_HEIGHT);

  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = SOFT;
  ctx.font = `500 34px ${families.mono}`;
  ctx.fillText("LEDGE", pad, 130);

  ctx.fillStyle = INK;
  ctx.font = `600 150px ${families.display}`;
  ctx.fillText(String(input.year), pad, 300);
  ctx.font = `600 62px ${families.display}`;
  ctx.fillText("in review", pad, 372);

  const top = 470;
  const rowH = 98;
  input.rows.forEach((row, i) => {
    const y = top + i * rowH;
    ctx.strokeStyle = EDGE;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pad, y);
    ctx.lineTo(SHARE_WIDTH - pad, y);
    ctx.stroke();
    ctx.fillStyle = SOFT;
    ctx.font = `500 32px ${families.body}`;
    ctx.textAlign = "left";
    ctx.fillText(fit(ctx, row.label, 400), pad, y + 62);
    ctx.fillStyle = INK;
    ctx.font = `500 38px ${families.mono}`;
    ctx.textAlign = "right";
    ctx.fillText(fit(ctx, row.value, 520), SHARE_WIDTH - pad, y + 62);
  });
  ctx.textAlign = "left";

  ctx.fillStyle = ACCENT;
  ctx.fillRect(pad, SHARE_HEIGHT - 150, 64, 8);
  ctx.fillStyle = SOFT;
  ctx.font = `500 30px ${families.body}`;
  ctx.fillText("My year, kept in Ledge", pad, SHARE_HEIGHT - 84);
}

export function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}
