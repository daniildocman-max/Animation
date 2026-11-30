import * as THREE from 'three';
const P = new URLSearchParams(location.search);
const W = +P.get('w') || 540, H = +P.get('h') || 960, Q = P.get('q') || 'draft';
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W, H); renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);
// ?story=stories/my_story -> loads src/stories/my_story.js (default: src/story.js, the Darwin Award film)
const mod = P.get('test') ? await import('./test.js') : await import('./' + (P.get('story') || 'story') + '.js');
const app = await mod.init(renderer, W, H, Q);
window.renderFrame = async (t) => { app.render(t); };
window.READY = true;
