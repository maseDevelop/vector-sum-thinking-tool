import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { writeFileSync, mkdirSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { execSync } from "child_process";

const DEG = Math.PI / 180;

function distributeAngles(count, minDeg, maxDeg) {
  if (count === 1) return [(minDeg + maxDeg) / 2];
  return Array.from({ length: count }, (_, i) =>
    minDeg + (i / (count - 1)) * (maxDeg - minDeg)
  );
}

function computeVectors(positiveForces, negativeForces) {
  const posAngles = distributeAngles(
    positiveForces.length,
    15,
    155
  );
  const negAngles = distributeAngles(
    negativeForces.length,
    205,
    340
  );

  const vectors = [];

  let rx = 0;
  let ry = 0;

  positiveForces.forEach((f, i) => {
    const angleDeg = posAngles[i];
    const angleRad = angleDeg * DEG;
    const vx = f.magnitude * Math.cos(angleRad);
    const vy = f.magnitude * Math.sin(angleRad);
    rx += vx;
    ry += vy;
    vectors.push({
      label: f.label,
      magnitude: f.magnitude,
      angleDeg,
      type: "positive",
      x: vx,
      y: vy,
    });
  });

  negativeForces.forEach((f, i) => {
    const angleDeg = negAngles[i];
    const angleRad = angleDeg * DEG;
    const vx = f.magnitude * Math.cos(angleRad);
    const vy = f.magnitude * Math.sin(angleRad);
    rx += vx;
    ry += vy;
    vectors.push({
      label: f.label,
      magnitude: f.magnitude,
      angleDeg,
      type: "negative",
      x: vx,
      y: vy,
    });
  });

  const mag = Math.sqrt(rx * rx + ry * ry);
  const resultant = { x: rx, y: ry, mag };
  const ev = rx;

  return { vectors, resultant, ev };
}

function buildInsight(resultant, ev, allVectors) {
  const { mag, y: ry } = resultant;
  const total = allVectors.reduce((s, v) => s + v.magnitude, 0);

  if (total === 0) return "Add some forces to begin.";

  if (mag < 8) {
    return "The forces nearly cancel — this decision is genuinely ambiguous. You need more information or to shift one of the forces.";
  }

  const ratio = mag / total;
  const strength = ratio > 0.5 ? "strongly" : ratio > 0.25 ? "moderately" : "weakly";
  const dir = ry >= 0 ? "net-positive" : "net-negative";
  const evSign = ev >= 0 ? "positive" : "negative";
  const evAgrees = (ry >= 0) === (ev >= 0);

  let insight = `Resultant: ${Math.round(mag)} (${strength} ${dir}). `;

  if (!evAgrees && mag > 10) {
    insight += `EV reads ${evSign} — opposite to the full vector direction. A single-number analysis misleads here.`;
  } else if (Math.abs(ry) > 25 && mag > 10) {
    insight += `EV loses significant vertical information. There's more going on than the single number shows.`;
  } else {
    insight += `EV roughly agrees with the net vector, but the dimensional view shows where the tension lives.`;
  }

  return insight;
}

function toolVectorSumThinking({ positive_forces, negative_forces }) {
  const { vectors, resultant, ev } = computeVectors(
    positive_forces,
    negative_forces
  );
  const insight = buildInsight(resultant, ev, vectors);
  const score = Math.round(resultant.mag);
  return { score, resultant, ev, insight, vectors };
}

function generateHtml(positive_forces, negative_forces) {
  const { vectors, resultant, ev } = computeVectors(
    positive_forces,
    negative_forces
  );
  const insight = buildInsight(resultant, ev, vectors);

  const W = 600;
  const H = 500;
  const cx = W / 2;
  const cy = H / 2;
  const scale = 2.2;

  const POS_COLOR = "#34d399";
  const NEG_COLOR = "#f87171";
  const RES_COLOR = "#f97316";
  const BG = "#0d0d0d";
  const GRID = "#1c1c1c";

  function arrow(x1, y1, x2, y2, color, label, strokeWidth = 2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.sqrt(dx * dx + dy * dy);
    if (len < 1) return "";
    const ux = dx / len;
    const uy = dy / len;
    const headLen = 10;
    const headAngle = 0.4;
    const ax1 = x2 - headLen * (ux * Math.cos(headAngle) - uy * Math.sin(headAngle));
    const ay1 = y2 - headLen * (uy * Math.cos(headAngle) + ux * Math.sin(headAngle));
    const ax2 = x2 - headLen * (ux * Math.cos(-headAngle) - uy * Math.sin(-headAngle));
    const ay2 = y2 - headLen * (uy * Math.cos(-headAngle) + ux * Math.sin(-headAngle));

    const lx = x2 + ux * 12;
    const ly = y2 + uy * 12;

    return `
      <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="${strokeWidth}" stroke-linecap="round"/>
      <polygon points="${x2},${y2} ${ax1},${ay1} ${ax2},${ay2}" fill="${color}"/>
      <text x="${lx}" y="${ly}" fill="${color}" font-size="11" text-anchor="middle" dominant-baseline="middle" font-family="monospace">${label}</text>
    `;
  }

  // Grid lines
  const gridLines = [];
  for (let x = 0; x <= W; x += 40) {
    gridLines.push(`<line x1="${x}" y1="0" x2="${x}" y2="${H}" stroke="${GRID}" stroke-width="1"/>`);
  }
  for (let y = 0; y <= H; y += 40) {
    gridLines.push(`<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="${GRID}" stroke-width="1"/>`);
  }

  // Axes
  const axes = `
    <line x1="0" y1="${cy}" x2="${W}" y2="${cy}" stroke="#2a2a2a" stroke-width="1.5"/>
    <line x1="${cx}" y1="0" x2="${cx}" y2="${H}" stroke="#2a2a2a" stroke-width="1.5"/>
  `;

  // Force arrows (SVG y is flipped)
  const forceArrows = vectors.map((v) => {
    const x2 = cx + v.x * scale;
    const y2 = cy - v.y * scale;
    const color = v.type === "positive" ? POS_COLOR : NEG_COLOR;
    return arrow(cx, cy, x2, y2, color, v.label);
  }).join("");

  // Resultant arrow
  const rx2 = cx + resultant.x * scale;
  const ry2 = cy - resultant.y * scale;
  const resultantArrow = arrow(cx, cy, rx2, ry2, RES_COLOR, "R", 3);

  // EV line (vertical strip indicator)
  const evX = cx + ev * scale;
  const evLine = `
    <line x1="${evX}" y1="${H - 50}" x2="${evX}" y2="${H - 10}" stroke="${RES_COLOR}" stroke-width="2.5" stroke-dasharray="4,3"/>
    <text x="${evX}" y="${H - 55}" fill="${RES_COLOR}" font-size="11" text-anchor="middle" font-family="monospace">EV=${ev.toFixed(1)}</text>
  `;

  // EV strip background
  const evStrip = `
    <rect x="0" y="${H - 30}" width="${W}" height="30" fill="#111"/>
    <line x1="0" y1="${H - 30}" x2="${W}" y2="${H - 30}" stroke="#222" stroke-width="1"/>
    <text x="${cx}" y="${H - 12}" fill="#888" font-size="11" text-anchor="middle" font-family="monospace">Expected Value axis  |  mag=${resultant.mag.toFixed(1)}</text>
    <line x1="${evX}" y1="${H - 30}" x2="${evX}" y2="${H}" stroke="${RES_COLOR}" stroke-width="2.5"/>
  `;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<title>Vector Sum Thinking</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: ${BG}; color: #ccc; font-family: monospace; display: flex; flex-direction: column; align-items: center; padding: 24px; min-height: 100vh; }
  h1 { color: #f97316; font-size: 1.1rem; margin-bottom: 16px; letter-spacing: 0.05em; }
  .canvas-wrap { border: 1px solid #222; border-radius: 6px; overflow: hidden; margin-bottom: 16px; }
  .legend { display: flex; gap: 20px; font-size: 12px; margin-bottom: 12px; }
  .legend span { display: flex; align-items: center; gap: 6px; }
  .dot { width: 10px; height: 10px; border-radius: 50%; display: inline-block; }
  .insight { max-width: ${W}px; background: #111; border: 1px solid #222; border-radius: 6px; padding: 14px 18px; font-size: 13px; line-height: 1.6; color: #bbb; }
  .insight strong { color: #f97316; }
</style>
</head>
<body>
<h1>Vector Sum Thinking</h1>
<div class="legend">
  <span><span class="dot" style="background:${POS_COLOR}"></span>Positive forces</span>
  <span><span class="dot" style="background:${NEG_COLOR}"></span>Negative forces</span>
  <span><span class="dot" style="background:${RES_COLOR}"></span>Resultant</span>
</div>
<div class="canvas-wrap">
<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
  <rect width="${W}" height="${H}" fill="${BG}"/>
  ${gridLines.join("")}
  ${axes}
  ${forceArrows}
  ${resultantArrow}
  ${evLine}
  ${evStrip}
</svg>
</div>
<div class="insight"><strong>Insight:</strong> ${insight}</div>
</body>
</html>`;

  return html;
}

function openFile(filePath) {
  const platform = process.platform;
  if (platform === "darwin") execSync(`open "${filePath}"`);
  else if (platform === "linux") execSync(`xdg-open "${filePath}"`);
  else execSync(`start "" "${filePath}"`);
}

const server = new Server(
  { name: "vector-sum-thinking", version: "1.0.0" },
  { capabilities: { tools: {} } }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: "vector_sum_thinking",
      description:
        "Compute a vector-sum analysis of positive and negative forces. Returns resultant vector, expected value (EV), insight text, and all individual force vectors with angles.",
      inputSchema: {
        type: "object",
        properties: {
          positive_forces: {
            type: "array",
            description: "Forces acting in a positive/favorable direction.",
            items: {
              type: "object",
              properties: {
                label: { type: "string", description: "Name of the force." },
                magnitude: {
                  type: "number",
                  description: "Strength of the force, 0–100.",
                },
              },
              required: ["label", "magnitude"],
            },
          },
          negative_forces: {
            type: "array",
            description: "Forces acting in a negative/unfavorable direction.",
            items: {
              type: "object",
              properties: {
                label: { type: "string", description: "Name of the force." },
                magnitude: {
                  type: "number",
                  description: "Strength of the force, 0–100.",
                },
              },
              required: ["label", "magnitude"],
            },
          },
        },
        required: ["positive_forces", "negative_forces"],
      },
    },
    {
      name: "vector_sum_view",
      description:
        "Generate a visual HTML diagram of the vector-sum analysis and open it in the default browser. Returns the path to the generated file.",
      inputSchema: {
        type: "object",
        properties: {
          positive_forces: {
            type: "array",
            description: "Forces acting in a positive/favorable direction.",
            items: {
              type: "object",
              properties: {
                label: { type: "string" },
                magnitude: { type: "number" },
              },
              required: ["label", "magnitude"],
            },
          },
          negative_forces: {
            type: "array",
            description: "Forces acting in a negative/unfavorable direction.",
            items: {
              type: "object",
              properties: {
                label: { type: "string" },
                magnitude: { type: "number" },
              },
              required: ["label", "magnitude"],
            },
          },
        },
        required: ["positive_forces", "negative_forces"],
      },
    },
  ],
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  if (name === "vector_sum_thinking") {
    const result = toolVectorSumThinking(args);
    return {
      content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
    };
  }

  if (name === "vector_sum_view") {
    const html = generateHtml(args.positive_forces, args.negative_forces);
    const dir = tmpdir();
    const filePath = join(dir, `vector-sum-${Date.now()}.html`);
    writeFileSync(filePath, html, "utf8");
    openFile(filePath);
    return {
      content: [
        {
          type: "text",
          text: `Vector diagram opened in browser. File saved to: ${filePath}`,
        },
      ],
    };
  }

  throw new Error(`Unknown tool: ${name}`);
});

const transport = new StdioServerTransport();
await server.connect(transport);
