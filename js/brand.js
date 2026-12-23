/* The Great Designer world around every 2D page: the grain ground, light on glass, and the footer with its scene and Orange scale. */
import { createSpotlight } from '../vendor/great-designer-ds/dist/effects/index.js';
import { createOrangeScaleButton } from './effects.js';
import { createFireflies } from './fireflies.js';
import { createFooterScene } from './footer-scene.js';
import { createResolutionButton } from './full-resolution.js';
import { createGrainGround } from './grain-ground.js';

createSpotlight();
createGrainGround();
const footer = document.querySelector('.site-footer');
createFooterScene(footer);
// Back to top and Orange scale stand side by side, the same size, with the choice of quality under both.
const pair = Object.assign(document.createElement('div'), { className: 'footer__pair' });
footer.querySelector('#backToTop')?.after(pair);
pair.append(...[footer.querySelector('#backToTop'), createOrangeScaleButton(), createResolutionButton()].filter(Boolean));
createFireflies();
