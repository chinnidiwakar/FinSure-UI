# Taste

## UI & Design

- In category lists and selectors, wants hue paired with a matching outline icon (bus for transport, basket for groceries, utensils for food) rather than bare color dots/squares — color is welcome, but never color alone. Confidence: 0.75
- Expects semantic colors to be applied symmetrically and everywhere: if liabilities/credit-card balances render red, then assets/income must render green — leaving positives as plain text "breaks the immersion". Same for investments: holdings colored by P&L (gainers green, losers red, balance-only/stale neutral), including secondary surfaces like the sidebar; never leave values black when the gain/loss data is available. Confidence: 0.8
- Money amounts should carry direction in both color and sign, applied consistently everywhere: inflows green with "+", outflows red with "−", and neutral/unchanged aggregates left in default (black) text. Confidence: 0.7
- Light-mode hover states must be clearly perceptible; a barely-there tonal step is treated as a bug ("so small I can't even notice it's been hovered"). Confidence: 0.6
- Wants product UI to feel premium and sophisticated rather than like a template or cheap knockoff — explicitly rejects "cheap copy" aesthetics; believes the accumulation of small details (tokens, radii, hairlines, typography, focus states) is what creates that premium feel. Confidence: 0.85
