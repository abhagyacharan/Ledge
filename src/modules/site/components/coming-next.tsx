import type { CSSProperties, ReactNode } from "react";
import { BrandTile } from "@/components/shell/brand";
import { AFTER_THAT, NEXT_UP, type AfterPicture, type NextPicture } from "../content";
import { Ico } from "./icons";

/**
 * What's coming, in colour (O, 2027-01-01: the ruled list looked too plain). The next three are
 * posters in orange, turmeric and coriander, each with a small picture of the feature at work; the
 * five after that are drawn from the same square dots as the hero. The pictures play once as they
 * scroll in and again on hover; without motion they show their last frame.
 */
export function ComingNext() {
  return (
    <section className="sec" id="next" aria-labelledby="h-next">
      <div className="wrap">
        <h2 className="h-sec" id="h-next">
          Coming next.
        </h2>
        <ul className="posters">
          {NEXT_UP.map((item) => (
            <li key={item.title} className={`poster p-${item.picture} rv`}>
              <div className="po-pic" aria-hidden="true">
                {PICTURES[item.picture]}
              </div>
              <div>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </div>
            </li>
          ))}
        </ul>
        <h3 className="after-h">After that</h3>
        <ul className="after">
          {AFTER_THAT.map((item) => (
            <li key={item.title} className="rv">
              <Pixels rows={PIXELS[item.picture]} />
              <div>
                <h4>{item.title}</h4>
                <p>{item.text}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const STATEMENT = [
  { payee: "Rent", amount: "8,000", known: false },
  { payee: "Gym", amount: "999", known: false },
  { payee: "Fresh Mart", amount: "640", known: true },
  { payee: "Metro card", amount: "500", known: false },
] as const;

const PICTURES: Record<NextPicture, ReactNode> = {
  // The message, with what Ledge reads picked out, and the entry it becomes.
  sms: (
    <>
      <div className="sms">
        <span className="po-k">Message from your bank</span>
        <p>
          <mark>Rs 640.00</mark> paid from A/c XX21 to <mark>Fresh Mart</mark> on{" "}
          <mark>13 Nov</mark> by UPI.
        </p>
      </div>
      <div className="slip">
        <div>
          <span className="po-k">To review</span>
          <b>Fresh Mart</b>
        </div>
        <span className="money">₹640</span>
        <span className="ok">
          <Ico name="check" size="s" />
        </span>
      </div>
    </>
  ),
  // Anything shared from another app lands on Ledge.
  share: (
    <>
      <div className="msg">
        Electricity bill <span className="money">₹1,180</span>, due Friday
      </div>
      <div className="share-to">
        <i />
        <i />
        <span className="lt">
          <BrandTile className="size-14" />
        </span>
        <i />
      </div>
    </>
  ),
  // New rows are ticked; the one Ledge already has is skipped.
  statement: (
    <div className="csv">
      <span className="po-k">november.csv</span>
      {STATEMENT.map((row) => (
        <div key={row.payee} className={row.known ? "r known" : "r"}>
          <span className="tk">
            <Ico name={row.known ? "minus" : "check"} size="xs" />
          </span>
          <span>{row.payee}</span>
          <span className="money">{row.amount}</span>
        </div>
      ))}
    </div>
  ),
};

/**
 * Pictures on a grid of squares, one letter a square: o orange, y turmeric, g green, i ink,
 * "-" an empty square, "." nothing.
 */
const PIXELS: Record<AfterPicture, readonly string[]> = {
  worth: [
    "...............g",
    ".............ggg",
    ".............ggg",
    "..........gggggg",
    "......gg..gggggg",
    "......gggggggggg",
    "...ggggggggggggg",
    "gggggggggggggggg",
    "oooooooooo------",
  ],
  day: [
    "....y...........",
    ".y.....y...ii...",
    "...yyy....ii....",
    "..yyyyy..ii.....",
    "y.yyyyy.yii.....",
    "..yyyyy..ii.....",
    "...yyy...iii...i",
    ".y.....y..iiiii.",
    "....y......iii..",
  ],
  habits: [
    "--g-gg-ggg-ggggg",
    "-g-gg-gg-ggg-ggg",
    "g--g-ggg-ggggggg",
    "--gg-g-gggg-gggg",
    "-g--ggg-gg-ggggo",
    "---g-g-gg-ggg---",
    "--g--gg-ggg-g---",
  ],
  past: [
    "..i........i....",
    "oooooooooooooo..",
    "oooooooooooooo..",
    "--------------..",
    "--------------..",
    "----yy--------..",
    "----yy--------..",
    "--------------..",
    "--------------..",
  ],
  week: [
    "o.o.-.o.o.o.o...",
    "................",
    "g.g.g.g.-.g.g...",
    "................",
    "y.-.y.-.y.y.y...",
    "................",
    "i.i.i.i.i.-.i...",
  ],
};

const CELL = 10;

/** One column is one group, so a hover can run through the picture from left to right. */
function Pixels({ rows }: { rows: readonly string[] }) {
  const cols = Array.from({ length: rows[0].length }, (_, x) => rows.map((row) => row[x]));
  return (
    <svg
      className="px"
      viewBox={`0 0 ${cols.length * CELL} ${9 * CELL}`}
      aria-hidden="true"
      shapeRendering="crispEdges"
    >
      {cols.map((col, x) => (
        <g key={x} style={{ "--c": x } as CSSProperties}>
          {col.map((kind, y) =>
            kind === "." ? null : (
              <rect
                key={y}
                className={`k-${kind === "-" ? "e" : kind}`}
                x={x * CELL}
                y={(y + 9 - rows.length) * CELL}
                width={CELL - 2}
                height={CELL - 2}
              />
            ),
          )}
        </g>
      ))}
    </svg>
  );
}
