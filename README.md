# vector-sum-thinking MCP Server

An MCP server that exposes two tools for vector-sum decision analysis.

## How it helps you decide

Most decision frameworks collapse everything into a single number, losing the tension between competing forces. Vector-sum thinking keeps each force as a direction and magnitude, so you can see *where* the push-and-pull actually lives — not just the net score. The resultant shows how resolved the situation is: a low magnitude means forces nearly cancel, signaling genuine ambiguity rather than a clear answer. The EV axis gives you the simplified expected-value read, but the 2D diagram tells you when to trust it and when it misleads.

## Tools

### `vector_sum_thinking`
Computes a vector-sum analysis of positive and negative forces. Returns:
- `resultant` — combined vector `{x, y, mag}`
- `ev` — expected value (horizontal x-projection)
- `insight` — natural-language summary of the outcome
- `vectors` — each force with its computed angle and components

### `vector_sum_view`
Same inputs, but generates a self-contained HTML visualization and opens it in your default browser. Returns the path to the temp file.

## Setup

```bash
npm install
```

## Add to Claude Code

```bash
claude mcp add vector-sum-thinking node /absolute/path/to/vector-sum-thinking-tool/index.js
```

Or, if you want it available globally in all projects, use the `-s user` flag:

```bash
claude mcp add -s user vector-sum-thinking node /absolute/path/to/vector-sum-thinking-tool/index.js
```

## Example input

```json
{
  "positive_forces": [
    { "label": "Market fit", "magnitude": 80 },
    { "label": "Team", "magnitude": 65 }
  ],
  "negative_forces": [
    { "label": "Competition", "magnitude": 70 },
    { "label": "Burn rate", "magnitude": 40 }
  ]
}
```

## Colors

| Element | Color |
|---|---|
| Positive forces | `#34d399` |
| Negative forces | `#f87171` |
| Resultant | `#f97316` |
| Background | `#0d0d0d` |
| Grid | `#1c1c1c` |
