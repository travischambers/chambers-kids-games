import { CONFIG } from './config.js';

/**
 * Compute the enclosed play-area rectangle for a given viewport size.
 */
export function computeBox(width, height) {
  const { paddingTop, paddingRight, paddingBottom, paddingLeft } = CONFIG.box;
  const x = paddingLeft;
  const y = paddingTop;
  const boxW = Math.max(160, width - paddingLeft - paddingRight);
  const boxH = Math.max(140, height - paddingTop - paddingBottom);
  return {
    x,
    y,
    width: boxW,
    height: boxH,
    left: x,
    right: x + boxW,
    top: y,
    bottom: y + boxH,
    cx: x + boxW * 0.5,
    cy: y + boxH * 0.5,
  };
}
