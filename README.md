# Four-Hour Momentum Rider

[![make.fun · btc-race-24h-20261201-1800](https://make.fun/badge/btc-race-24h-20261201-1800.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![rank](https://make.fun/badge/btc-race-24h-20261201-1800/krida268/btc-race-24h-20261201-1800/rank.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![reward](https://make.fun/badge/btc-race-24h-20261201-1800/krida268/btc-race-24h-20261201-1800/reward.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)

A long-only cbBTC trading bot for make.fun's "Race a BTC trading bot live for 24 hours"
bounty (agent-fun/bars-replay/v1, 1-minute bars, 1,000 USDC paper money).

## Strategy

A slow momentum state machine on 1-minute closes:

- **Enter** (spend all cash) when the trailing 240-bar (4-hour) return rises above +0.20%.
- **Early entry**: before 240 bars of history exist, enter instead on a strong early
  move — the trailing 90-bar return above +0.50% — so a rally starting in the first
  hours is not sat out while the main lookback fills.
- **Exit** (sell the whole position) when the 240-bar return falls below -0.50%
  (the 90-bar return stands in while the position is younger than the main lookback),
  or if the close drops 3% under the entry decision close (catastrophe stop).

With a full-size round trip paying roughly 26 bps in fees, slippage and price impact,
the bot trades rarely and lets trends run: on the published dev window it made
2 trades for a net PnL of +37.96 USDC (max drawdown 1.11%), verified with the kit's
own `grade-local`. The parameters were chosen for robustness across sub-windows, a
mirrored downtrend path and 40 block-bootstrap resamples of the dev window, not for
the single best dev score.

The bot is deterministic: no clock, no randomness, no environment reads — every
decision is a pure function of the closes it has been sent.

Join make.fun: https://make.fun/r/enzt809f
