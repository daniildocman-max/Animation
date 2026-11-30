import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null }, time: { value: 0 }, res: { value: new THREE.Vector2(1, 1) },
    vignette: { value: 0.32 }, grain: { value: 0.035 }, sat: { value: 1.08 }, contrast: { value: 1.12 },
    warm: { value: new THREE.Vector3(1.02, 1.0, 0.97) }, shadowTint: { value: new THREE.Vector3(0.93, 0.98, 1.08) },
    flash: { value: 0 }, fade: { value: 0 }, ca: { value: 0.0012 },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, vignette, grain, sat, contrast, flash, fade, ca; uniform vec2 res; uniform vec3 warm, shadowTint; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + time*13.17) * 43758.5453); }
    void main(){
      vec2 d = vUv - 0.5;
      vec3 c;
      c.r = texture2D(tDiffuse, vUv + d*ca).r; c.g = texture2D(tDiffuse, vUv).g; c.b = texture2D(tDiffuse, vUv - d*ca).b;
      float l = dot(c, vec3(0.299,0.587,0.114));
      c = mix(vec3(l), c, sat);
      c = (c - 0.5) * contrast + 0.5;
      c *= mix(shadowTint, warm, smoothstep(0.1, 0.8, l));
      float v = smoothstep(0.85, 0.2, length(d * vec2(0.9, 1.0)));
      c *= mix(1.0 - vignette, 1.0, v);
      c += (h(vUv*res) - 0.5) * grain;
      c = mix(c, vec3(1.0, 0.97, 0.9), flash);
      c = mix(c, vec3(0.0), fade);
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    }`,
};

export function makePost(renderer, scene, cam, W, H, Q) {
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt);
  composer.setPixelRatio(1); composer.setSize(W, H);
  composer.addPass(new RenderPass(scene, cam));
  const bokeh = new BokehPass(scene, cam, { focus: 8, aperture: 0.0006, maxblur: 0.006 });
  composer.addPass(bokeh);
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.32, 0.55, 0.88);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); grade.uniforms.res.value.set(W, H);
  composer.addPass(grade);
  return {
    composer, bokeh, bloom, grade,
    render(t, focusDist, aperture = 0.0006) {
      bokeh.uniforms.focus.value = focusDist; bokeh.uniforms.aperture.value = aperture * (W / 1080);
      bokeh.uniforms.maxblur.value = 0.006;
      grade.uniforms.time.value = t;
      composer.render();
    },
  };
}
