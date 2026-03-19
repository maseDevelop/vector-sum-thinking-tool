---
name: vector-sum-thinking
description: This skill should be used when the user wants to analyze a decision, situation, or problem using vector-sum thinking — weighing "positive" and "negative" forces with magnitudes, computing a resultant vector and expected value, or visualizing the outcome as a force diagram. Activate when the user mentions "vector sum", "force diagram", "positive forces", "negative forces", "EV", "pros and cons with magnitudes", or asks to "visualize a decision".
version: 1.0.0
---

# Vector Sum Thinking Skill

This skill guides Claude in using the `vector_sum_thinking` and `vector_sum_view` MCP tools to analyze decisions or situations as a field of competing forces.

## When This Skill Applies

- User wants to weigh pros/cons with numeric magnitudes
- User describes a decision and wants a structured breakdown
- User asks for a force diagram or vector visualization
- User mentions EV (expected value), resultant, or net direction
- User says "run vector sum" or "show me the vector view"

## Workflow

### Step 1 — Gather forces
If the user hasn't provided structured forces yet, help them identify:
- **Positive forces**: factors pushing toward a favorable outcome (label + magnitude 0–100)
- **Negative forces**: factors pushing toward an unfavorable outcome (label + magnitude 0–100)

Keep labels short (1–3 words). Magnitude reflects both likelihood and impact.

### Step 2 — Run the analysis
Call `vector_sum_thinking` with the structured forces. Present the result clearly:
- **Resultant magnitude** — how strong the net signal is
- **EV (x-projection)** — expected value in the horizontal direction
- **Insight** — the natural-language summary
- **Individual vectors** — each force with its angle

### Step 3 — Visualize (optional)
If the user wants a visual, call `vector_sum_view` with the same inputs. It will open a self-contained HTML diagram in the browser.

## Angle Conventions

| Zone | Degrees | Meaning |
|---|---|---|
| Positive forces | 15°–155° | Upper half-plane (favorable) |
| Negative forces | 205°–340° | Lower half-plane (unfavorable) |
| Resultant | Computed | Net direction |

Forces are evenly distributed within their zones. The x-axis is the EV axis — rightward = positive outcome.

## Interpretation Guide

| Magnitude | Strength label |
|---|---|
| > 60 | strongly |
| 30–60 | moderately |
| < 30 | weakly |
| < 8 | nearly cancel — situation in tension |

## Example Prompt Flow

User: "Should I take this job offer?"

1. Elicit forces: salary bump (+70), interesting work (+60), long commute (-50), risky company (-40), leaving great team (-30)
2. Call `vector_sum_thinking`
3. Summarize: "The net signal is moderately positive (EV=+18). The commute and company risk are significant headwinds, but they don't fully offset the financial and intellectual upside."
4. Offer to call `vector_sum_view` for a visual.
