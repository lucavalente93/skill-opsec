/* Vertical lettering shared by the hero and banner canvases. */
(function (g) {
  'use strict';

  function drawSopsMark(ctx, { left, top, side, ink, background }) {
    const letters = 'SOPS';
    const x = left + side * 0.075;
    const firstBaseline = top + side * 0.2;
    const lineHeight = side * 0.23;

    ctx.save();
    ctx.font = `400 ${side * 0.13}px "Helvetica Neue", Arial, sans-serif`;
    ctx.fillStyle = ink;
    ctx.strokeStyle = background;
    ctx.lineWidth = side * 0.02;
    ctx.lineJoin = 'round';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    for (let i = 0; i < letters.length; i++) {
      const y = firstBaseline + i * lineHeight;
      // Soften the ASCII immediately around each letter's outline.
      ctx.globalAlpha = 0.82;
      ctx.strokeText(letters[i], x, y);
      ctx.globalAlpha = 1;
      ctx.fillText(letters[i], x, y);
    }
    ctx.restore();
  }

  g.drawSopsMark = drawSopsMark;
})(window);
