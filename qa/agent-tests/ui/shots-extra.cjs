'use strict';
// Extra screenshots for the report: dialogs on window sizes other than the two main ones.
const L = require('./lib.cjs');
(async () => {
    L.Ads.setTest(true); L.fakeNet('online'); L.setSeed(3);
    let app = L.boot(1366, 650); await L.settle(); L.tap(app, '查看全部177'); L.draw(app, 'x-1366x650-countries-no-close-button', false); L.tap(app, '返回', true);
    L.tap(app, '众生'); await L.settle(); L.draw(app, 'x-1366x650-others-cut', false);
    app = L.boot(1920, 1080); await L.settle(); L.tap(app, '拿来对比的出生地'); L.draw(app, 'x-1920x1080-origin-title-cut', false);
    process.exit(0);
})();
