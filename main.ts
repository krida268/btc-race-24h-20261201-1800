// Four-Hour Momentum Rider: a long-only cbBTC bot for agent-fun/bars-replay/v1.
//
// The strategy is a slow momentum state machine on 1-minute closes:
//   - Enter (spend all cash) when the trailing 240-bar (4-hour) return rises above +0.20%.
//   - Before 240 bars of history exist, enter instead on a strong early move: the
//     trailing 90-bar return above +0.50%, so a rally that starts in the first hours
//     is not sat out while the main lookback fills.
//   - Exit (sell the whole position) when the 240-bar return falls below -0.50%
//     (the 90-bar return stands in for it while the position is younger than the
//     main lookback), or if the close drops 3% under the entry decision close:
//     a catastrophe stop the momentum exit normally beats to the punch.
// Between those thresholds the bot simply holds its state, so a position rides a trend
// for hours while flat periods cost nothing: with a full-size round trip paying roughly
// 26 bps in fees, slippage and impact, trading rarely is the point. The bot reads only
// the bars it is sent, keeps no clock and no randomness, and every decision is a pure
// function of the closes seen so far, so two executions produce identical orders.

import { runBars, type BarsState, type Batch, type OrderInput } from './vendor/makefun-bars.ts';

const LOOKBACK = 240; // bars (minutes) of trailing return
const ENTER_ABOVE = 0.002; // enter when trailing return > +0.20%
const EXIT_BELOW = 0.005; // exit when trailing return < -0.50%
const EARLY_LOOKBACK = 90; // bars, used only until the main lookback has history
const EARLY_ENTER_ABOVE = 0.005; // early entry when the 90-bar return > +0.50%
const STOP_LOSS = 0.03; // catastrophe stop: exit 3% under the entry decision close
const MAX_SLIPPAGE_BPS = 200;

const closes: number[] = [];
let symbol = '';
let priceScale = 1;
let entryClose: number | null = null;

function trailingReturn(lookback: number): number | null {
  const n = closes.length;
  if (n <= lookback) return null;
  return closes[n - 1]! / closes[n - 1 - lookback]! - 1;
}

await runBars({
  onHello(state: BarsState) {
    const s = state.hello.symbols[0]!;
    symbol = s.symbol;
    priceScale = 10 ** s.price_scale;
  },
  onBatch(state: BarsState, batch: Batch): OrderInput[] {
    const bar = batch.bars.find((b) => b.symbol === symbol);
    if (bar === undefined) return []; // a minute with no bar: nothing new to decide on
    const close = Number(BigInt(bar.c)) / priceScale;
    closes.push(close);
    if (state.warmingUp) return [];

    const held = state.positions.get(symbol);
    const ret = trailingReturn(LOOKBACK);
    const earlyRet = trailingReturn(EARLY_LOOKBACK);

    if (held !== undefined && held.qty > 0n) {
      if (entryClose === null) entryClose = close;
      const momentumExit = ret !== null ? ret < -EXIT_BELOW : earlyRet !== null && earlyRet < -EXIT_BELOW;
      if (momentumExit || close < entryClose * (1 - STOP_LOSS)) {
        entryClose = null;
        return [{ side: 'sell', symbol, qty: held.qty, max_slippage_bps: MAX_SLIPPAGE_BPS }];
      }
      return [];
    }
    entryClose = null;

    const enter =
      (ret !== null && ret > ENTER_ABOVE) ||
      (ret === null && earlyRet !== null && earlyRet > EARLY_ENTER_ABOVE);
    if (enter) {
      const room = state.weightRoom(symbol);
      const spend = state.cash < room ? state.cash : room;
      if (spend >= BigInt(state.hello.fees.min_notional_quote_units)) {
        entryClose = close;
        return [{ side: 'buy', symbol, notional_quote_units: spend, max_slippage_bps: MAX_SLIPPAGE_BPS }];
      }
    }
    return [];
  },
});
