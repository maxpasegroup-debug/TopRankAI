import {
  animalLabel,
  control,
  type SkillBoard,
  type Turn,
  type Playfield,
} from "./types";
import { crossings, directions, groups, region, waterPath } from "./rules";

const pipeShapes: Record<number, string> = {
  3: "└",
  5: "│",
  6: "┌",
  9: "┘",
  10: "─",
  12: "┐",
};
export function field(b: SkillBoard, t: Turn): Playfield {
  const c = t.cells,
    n = c.length;
  const cell = (face: string, i: number, label = face, disabled = false) =>
    control(face, label, t.picked.includes(i), disabled);
  const square = (i: number) =>
    "row " +
    (Math.floor(i / b.columns) + 1) +
    ", column " +
    ((i % b.columns) + 1);
  const art = (i: number) => b.art[i];
  switch (b.game) {
    case "pairs":
      return {
        board: c.map((v, i) => {
          const face = v < 0 ? art(~v) : t.picked.includes(i) ? art(v) : "🍃";
          return cell(
            face,
            i,
            (v < 0 ? "Matched " : face === "🍃" ? "Turn over " : "") +
              animalLabel(face) +
              " · " +
              square(i),
            v < 0,
          );
        }),
        status: c.filter((v) => v < 0).length / 2 + " / " + n / 2 + " pairs",
      };
    case "frogs":
      return {
        board: c.map((v, i) =>
          cell(
            ["🪷", "🐸→", "←🐸"][v],
            i,
            ["Empty pad", "Right-facing frog", "Left-facing frog"][v] +
              ", pad " +
              (i + 1),
          ),
        ),
        goal: "← frogs on the left · right-facing frogs → on the right",
      };
    case "towers":
      return {
        columns: 3,
        board: [0, 1, 2].map((p) =>
          cell(
            c
              .flatMap((v, i) => (v === p ? ["🐚 " + (i + 1)] : []))
              .join("\n") || "Empty",
            p,
            "Tower " + (p + 1),
          ),
        ),
        goal: "🏁 Tower " + (b.target + 1) + " · shell 1 is smallest",
      };
    case "burrow":
    case "parcel":
    case "ice": {
      const ice = b.game === "ice",
        parcel = b.game === "parcel";
      const faces = [
        "·",
        ice ? "🧊" : parcel ? "🧱" : "🌿",
        ice ? "🐧" : parcel ? "🦊" : "🐭",
        "📦",
      ];
      const target = ice ? "🐟" : parcel ? "🏁" : "🧀";
      return {
        board: c.map((v, i) =>
          control(
            v === 0 && i === b.target ? target : faces[v],
            (v === 1
              ? "Wall"
              : v === 2
                ? "Player"
                : v === 3
                  ? "Crate"
                  : i === b.target
                    ? "Goal"
                    : "Open") +
              " · " +
              square(i),
            i === b.target,
            v === 1 || ice,
          ),
        ),
        tools: ice
          ? directions.map((d, i) =>
              control(
                d,
                ["Glide up", "Glide right", "Glide down", "Glide left"][i],
              ),
            )
          : undefined,
      };
    }
    case "slide":
      return {
        board: c.map((v, i) =>
          cell(
            v < 0 ? "·" : art(v),
            i,
            v < 0 ? "Empty slot" : animalLabel(art(v)) + " stamp",
          ),
        ),
        goal:
          "Postcard\n" +
          Array.from({length:b.goal.length / b.columns}, (_, row) => row * b.columns)
            .map((i) =>
              b.goal
                .slice(i, i + b.columns)
                .map((v) => (v < 0 ? "▫️" : art(v)))
                .join(" "),
            )
            .join("\n"),
      };
    case "fireflies":
      return {
        board: c.map((v, i) =>
          control(
            v ? "🌟" : "🌑",
            "Ring " + (Math.floor(i/b.columns)+1) + ", star " + (i%b.columns+1) + (v ? ", lit" : ", dark"),
            Boolean(v),
          ),
        ),
        status: c.filter(Boolean).length + " / " + n + " lit",
      };
    case "flood": {
      const reef = region(c, b.columns);
      return {
        board: c.map((v, i) =>
          control(
            (i === 0 ? "⚑" : "") + art(v),
            square(i) + ", " + art(v) + (i === 0 ? ", starting flag" : ""),
            reef.includes(i),
            true,
          ),
        ),
        tools: b.art.map((v) => control(v, "Change reef to " + v)),
        status: reef.length + " / " + n + " reef squares",
      };
    }
    case "strings":
      return {
        board: c.map((v, i) =>
          cell(
            ["🌻", "🌷", "🪻", "🌸", "🌹", "🌼", "🌺", "🪷"][v],
            i,
            "Swap flower " + (v + 1),
          ),
        ),
        status: crossings(c) + " crossings",
      };
    case "jars":
      return {
        columns: 2,
        board: c.map((v, i) =>
          control(
            v + " / " + b.goal[i] + " L",
            (i ? "Jug B, " : "Jug A, ") + v + " of " + b.goal[i] + " litres",
            false,
            true,
          ),
        ),
        tools: [
          "Fill A",
          "Fill B",
          "Empty A",
          "Empty B",
          "Pour A → B",
          "Pour B → A",
        ].map((s) => control(s)),
        goal: "Measure " + b.target + " L",
      };
    case "shells":
      return {
        columns: 3,
        board: [1, 2, 3].map((v, i) =>
          cell("🐚".repeat(v), i, "Take " + v, v > c[0]),
        ),
        status: "Choose how many to take.",
      };
    case "roost":
      return {
        board: groups(c, b.target).map((s, i) =>
          cell(
            s.map(art).reverse().join("\n") || "🪹",
            i,
            "Perch " +
              (i + 1) +
              ", " + (s.length ? s.map(v=>animalLabel(art(v))).join(", ") + ", move the last bird" : "empty"),
          ),
        ),
        goal: "Move the rightmost bird · " + b.target + " per perch",
      };
    case "queens":
      return {
        board: c.map((v, i) =>
          control(
            v ? "👑" : "·",
            square(i) + (v ? ", crown" : ""),
            Boolean(v),
            Boolean(b.cells[i]),
          ),
        ),
        status: c.filter(Boolean).length + " / " + b.columns + " crowns",
      };
    case "pipes": {
      const water = waterPath(b, c);
      return {
        board: c.map((v, i) =>
          control(
            (i === b.goal[0] ? "💧" : i === b.target ? "🌱" : "") +
              (pipeShapes[v] || "·"),
            "Pipe at " + square(i),
            water.includes(i),
            !v,
          ),
        ),
        goal: "💧 In on the left · 🌱 out on the right",
      };
    }
    case "scale":
      return {
        board: c.map((v, i) => cell("🦪 " + (v + 1), i, "Pearl " + (i + 1))),
        tools: [
          control("Identify pearl", "Identify pearl", t.picked[0] === -1),
        ],
        goal:
          t.picked[0] === -1
            ? "Tap your suspect"
            : t.picked.length
              ? "Now tap the second pearl"
              : "Tap two pearls to weigh them",
      };
    case "recipe":
      return {
        columns: 2,
        board: c.map((v, i) => {
          const needs = b.art
            .filter((_, j) => b.goal[i] & (1 << j))
            .join(" + ");
          return control(
            (v ? "✓ " : "") +
              art(i) +
              "\n" +
              (needs ? "After " + needs : "Ready to start"),
            art(i),
            Boolean(v),
            Boolean(v),
          );
        }),
        status: c.filter(Boolean).length + " / " + n + " jobs done",
      };
    case "flipstack":
      return {
        columns: 1,
        board: c.map((v, i) =>
          cell(String(v), i, "Flip top " + (i + 1) + ", pancake " + v, i === 0),
        ),
        goal: "Smallest on top",
      };
    case "trio":
      return {
        board: c.map((v, i) =>
          cell(
            art(v % 3).repeat(1 + Math.floor(v / 3)),
            i,
            1 + Math.floor(v / 3) + " " + animalLabel(art(v % 3)),
          ),
        ),
        status: "Tap a swarm again to release it.",
      };
    case "domino":
      return {
        board: c.map((v, i) =>
          control(
            v < 0 ? "✓" : art(Math.floor(v / 10)) + " │ " + art(v % 10),
            v < 0 ? "Used domino " + (i + 1) : animalLabel(art(Math.floor(v / 10))) + " and " + animalLabel(art(v % 10)),
            false,
            v < 0,
          ),
        ),
        goal: "Trail  " + [b.target, ...t.picked].map(art).join(" → "),
        status: c.filter((v) => v >= 0).length + " tiles left",
      };
  }
}
