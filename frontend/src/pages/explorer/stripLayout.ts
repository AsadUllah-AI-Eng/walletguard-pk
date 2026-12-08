export const MIN_CARD_WIDTH_PX = 232;
/** Width of the arrow between two cards; matches w-12 on ChainStrip's <Connector>. */
export const CONNECTOR_WIDTH_PX = 48;

/**
 * Card width that fits a whole number of cards (and the connectors between them) exactly into
 * the visible width. Scrolled to either end, no card is then cut in half.
 */
export function fittedCardWidth(visibleWidth: number, blockCount: number): number {
  const fitting = Math.floor((visibleWidth + CONNECTOR_WIDTH_PX) / (MIN_CARD_WIDTH_PX + CONNECTOR_WIDTH_PX));
  const shown = Math.min(Math.max(fitting, 1), Math.max(blockCount, 1));
  return (visibleWidth - (shown - 1) * CONNECTOR_WIDTH_PX) / shown;
}
