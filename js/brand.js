/* The Great Designer world around every 2D page: the grain ground, light on glass, and the footer with its scene and the Effects switch. */
import { createSpotlight } from '../vendor/great-designer-ds/dist/effects/index.js';
import { createEffectsSwitch } from './effects.js';
import { createFooterScene } from './footer-scene.js';
import { createGrainGround } from './grain-ground.js';

createSpotlight();
createGrainGround();
const footer = document.querySelector('.site-footer');
createFooterScene(footer);
const controls = Object.assign(document.createElement('div'), { className: 'footer__controls' });
controls.append(createEffectsSwitch());
footer.append(controls);
