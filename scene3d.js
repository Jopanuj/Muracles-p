// =====================================================================
// MIRACLESPROOF — Real-Time Three.js WebGL & Custom GLSL Shader Engine
// Features:
//   1. Volumetric obsidian nebula GLSL background with RGB edge aberration
//   2. Real Saint Thomas Cross (Mar Thoma Sliba) 3D holographic metallic
//      centerpiece with relief-driven specular sheen, depth extrusion
//      layer, seamless volumetric cross-flare halo & upright scroll sway
//   3. Interactive 3D particle constellation with live connecting lines
//   4. Scroll-driven storytelling palette shifts & graceful CSS fallback
// =====================================================================

import * as THREE from './vendor/three.module.min.js';

export function initWebGLScene() {
  const canvas = document.getElementById('webgl-canvas');
  if (!canvas) return null;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isMobile = window.matchMedia('(max-width: 820px)').matches;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !isMobile,
      alpha: false,
      powerPreference: 'high-performance'
    });
  } catch {
    document.documentElement.classList.add('no-webgl');
    return null;
  }

  const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.4 : 1.75);
  renderer.setPixelRatio(dpr);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.setClearColor(0x050508, 1);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(44, window.innerWidth / Math.max(1, window.innerHeight), 0.1, 100);
  camera.position.set(0, 0, 8.2);

  // Shared reactive state (smoothly lerped inside rAF)
  const mouse = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };
  let scrollNorm = 0;
  let targetScrollNorm = 0;
  let scrollVel = 0;
  let prevScrollY = window.scrollY || 0;
  let themeMix = document.documentElement.getAttribute('data-theme') === 'light' ? 1.0 : 0.0;
  let targetThemeMix = themeMix;

  // -------------------------------------------------------------------
  // 1. FULL-SCREEN VOLUMETRIC OBSIDIAN NEBULA SHADER (Background Quad)
  // -------------------------------------------------------------------
  const bgGeo = new THREE.PlaneGeometry(2, 2);
  const bgMat = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uScroll: { value: 0 },
      uVel: { value: 0 },
      uTheme: { value: themeMix },
      uMouse: { value: new THREE.Vector2(0.5, 0.5) },
      uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.999, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      uniform float uTime;
      uniform float uScroll;
      uniform float uVel;
      uniform float uTheme;
      uniform vec2 uMouse;
      uniform vec2 uResolution;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.52;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = rot * p * 2.04;
          a *= 0.5;
        }
        return v;
      }

      vec3 sampleField(vec2 uv, float shift) {
        float aspect = uResolution.x / max(1.0, uResolution.y);
        vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
        vec2 m = (uMouse - 0.5) * vec2(aspect, 1.0);

        float t = uTime * 0.14;
        float n1 = fbm(p * 1.45 + vec2(t + shift, -uScroll * 1.35));
        float n2 = fbm(p * 2.4 - vec2(t * 0.7, uScroll * 0.9 - n1 * 0.6));
        float cloud = smoothstep(0.22, 0.88, n1 * 0.65 + n2 * 0.45);

        vec3 ember = vec3(1.0, 0.30, 0.17);
        vec3 gold = vec3(0.92, 0.74, 0.38);
        vec3 titanium = vec3(0.32, 0.58, 0.78);
        vec3 accentA = mix(ember, titanium, smoothstep(0.32, 0.62, uScroll) * (1.0 - smoothstep(0.76, 0.95, uScroll)));
        vec3 accentB = mix(gold, vec3(0.98, 0.58, 0.32), smoothstep(0.55, 0.95, uScroll));

        float cursorDist = length(p - m * 0.65);
        float cursorGlow = exp(-cursorDist * cursorDist * 2.8);

        vec2 corePos = vec2(mix(0.05 * aspect, -0.18 * aspect, sin(uScroll * 3.14159)), 0.04);
        float coreDist = length(p - corePos);
        float coreGlow = exp(-coreDist * coreDist * 2.1);

        vec3 base = vec3(0.022, 0.022, 0.032);
        vec3 col = base;
        col += accentA * cloud * 0.14;
        col += accentB * smoothstep(0.45, 0.95, n2) * 0.09;
        col += accentA * coreGlow * 0.20;
        col += mix(accentB, vec3(1.0), 0.2) * cursorGlow * 0.10;

        float vig = smoothstep(1.35, 0.25, length((uv - 0.5) * vec2(1.05, 1.15)));
        col *= (0.58 + 0.42 * vig);
        return col;
      }

      void main() {
        vec2 edge = vUv - 0.5;
        float dist = length(edge);
        float ab = (0.0018 + min(uVel, 1.0) * 0.0038) * dist;

        vec3 cR = sampleField(vUv + edge * ab, 0.018);
        vec3 cG = sampleField(vUv, 0.0);
        vec3 cB = sampleField(vUv - edge * ab, -0.018);
        vec3 darkCol = vec3(cR.r, cG.g, cB.b);

        float grain = (hash(vUv * uResolution + fract(uTime) * 60.0) - 0.5) * 0.018;
        darkCol += grain;

        vec3 lightCol = mix(vec3(0.97, 0.95, 0.92), vec3(0.93, 0.89, 0.82), vUv.y);
        vec3 finalCol = mix(darkCol, lightCol, uTheme * 0.94);

        gl_FragColor = vec4(finalCol, 1.0);
      }
    `
  });
  const bgMesh = new THREE.Mesh(bgGeo, bgMat);
  bgMesh.frustumCulled = false;
  bgMesh.renderOrder = -10;
  scene.add(bgMesh);

  // -------------------------------------------------------------------
  // 2. SAINT THOMAS CROSS (MAR THOMA SLIBA) 3D HOLOGRAPHIC EMBLEM
  // -------------------------------------------------------------------
  const crossGroup = new THREE.Group();
  scene.add(crossGroup);

  const texLoader = new THREE.TextureLoader();
  let crossReady = false;
  const crossTex = texLoader.load('./assets/st-thomas-cross.png?v=20261226n', (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    crossReady = true;
    crossMat.uniforms.uReady.value = 1.0;
    depthMat.uniforms.uReady.value = 1.0;
  });

  // Preserve exact aspect ratio of cropped st-thomas-cross.png (372 x 511)
  const crossW = 3.85;
  const crossH = crossW * (511 / 372);
  const crossGeo = new THREE.PlaneGeometry(crossW, crossH, 1, 1);

  const crossMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTex: { value: crossTex },
      uReady: { value: 0.0 },
      uTime: { value: 0 },
      uScroll: { value: 0 },
      uTheme: { value: themeMix },
      uMouse: { value: new THREE.Vector2(0.0, 0.0) }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      uniform sampler2D uTex;
      uniform float uReady;
      uniform float uTime;
      uniform float uScroll;
      uniform float uTheme;
      uniform vec2 uMouse;

      void main() {
        if (uReady < 0.5) discard;
        vec4 tex = texture2D(uTex, vUv);
        if (tex.a < 0.04) discard;

        // Relief luminance gives genuine sculptural shading to the Cross
        float lum = dot(tex.rgb, vec3(0.299, 0.587, 0.114));

        // Sweeping diagonal metallic sheen reacting gently to time & cursor
        float sheenAxis = vUv.x * 0.72 + vUv.y * 0.68 - uMouse.x * 0.25 - uMouse.y * 0.18;
        float sweep = sin((sheenAxis * 4.2) - uTime * 0.85) * 0.5 + 0.5;
        float glint = pow(sweep, 7.0);

        // Sacred metallic ivory -> warm antique gold -> ember/cyan edge accent
        vec3 darkShade = vec3(0.28, 0.21, 0.17);
        vec3 ivory = vec3(0.99, 0.96, 0.90);
        vec3 gold = vec3(0.96, 0.79, 0.44);
        vec3 ember = vec3(1.0, 0.36, 0.20);
        vec3 cyan = vec3(0.42, 0.78, 0.96);
        vec3 scrollTint = mix(ember, cyan, smoothstep(0.32, 0.64, uScroll) * (1.0 - smoothstep(0.75, 0.96, uScroll)));

        // Subtle holographic scanlines
        float scan = 0.95 + 0.05 * sin(vUv.y * 170.0 - uTime * 2.2);

        // Highlight dove & cross heart softly
        float heartDist = length(vUv - vec2(0.5, 0.58));
        float heartPulse = exp(-heartDist * heartDist * 7.5) * (0.16 + 0.08 * sin(uTime * 1.8));

        vec3 darkModeCol = mix(darkShade, ivory, smoothstep(0.18, 0.95, lum));
        darkModeCol = mix(darkModeCol, gold, 0.28 + glint * 0.42);
        darkModeCol += scrollTint * (1.0 - lum) * 0.18;
        darkModeCol += vec3(1.0, 0.92, 0.72) * (glint * 0.38 + heartPulse);
        darkModeCol *= scan;

        // Warm antique bronze watermark tint in Light (parchment) mode
        vec3 lightModeCol = mix(vec3(0.38, 0.24, 0.14), vec3(0.68, 0.46, 0.22), lum);

        // Smoothly dim Cross behind reading sections below the hero for crisp legibility
        float scrollDim = mix(1.0, 0.36, smoothstep(0.05, 0.22, uScroll));

        vec3 finalCol = mix(darkModeCol, lightModeCol, uTheme);
        float alpha = tex.a * mix(0.60, 0.28, uTheme) * scrollDim;
        gl_FragColor = vec4(finalCol, clamp(alpha, 0.0, 0.82));
      }
    `
  });
  const crossMesh = new THREE.Mesh(crossGeo, crossMat);
  crossMesh.position.z = 0.08;
  crossGroup.add(crossMesh);

  // Stacked dark-gold back relief layers create real 3D carved thickness on tilt
  const depthMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTex: { value: crossTex },
      uReady: { value: 0.0 },
      uScroll: { value: 0 },
      uTheme: { value: themeMix }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      uniform sampler2D uTex;
      uniform float uReady;
      uniform float uScroll;
      uniform float uTheme;
      void main() {
        if (uReady < 0.5) discard;
        float a = texture2D(uTex, vUv).a;
        if (a < 0.06) discard;
        float scrollDim = mix(1.0, 0.25, smoothstep(0.05, 0.22, uScroll));
        vec3 col = mix(vec3(0.55, 0.28, 0.14), vec3(0.45, 0.32, 0.20), uTheme);
        gl_FragColor = vec4(col, a * mix(0.32, 0.10, uTheme) * scrollDim);
      }
    `
  });
  for (let i = 1; i <= 3; i++) {
    const layer = new THREE.Mesh(crossGeo, depthMat);
    layer.position.z = 0.08 - i * 0.065;
    layer.scale.setScalar(1.0 + i * 0.004);
    crossGroup.add(layer);
  }

  // Seamless radial volumetric halo (smooth radial edgeMask eliminates any seam!)
  const haloGeo = new THREE.PlaneGeometry(7.6, 7.6);
  const haloMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uScroll: { value: 0 },
      uTheme: { value: themeMix }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      uniform float uTime;
      uniform float uScroll;
      uniform float uTheme;
      void main() {
        vec2 p = vUv - 0.5;
        float d = length(p);
        float core = exp(-d * d * 13.0);
        float aura = exp(-d * d * 5.2) * 0.38;

        // Soft vertical & horizontal sacred light flare behind the Cross intersection
        float rayV = exp(-abs(p.x) * 34.0) * exp(-abs(p.y) * 5.2) * 0.22;
        float rayH = exp(-abs(p.y) * 34.0) * exp(-abs(p.x) * 5.2) * 0.20;
        float breathe = 0.92 + 0.08 * sin(uTime * 1.35);

        // Smooth circular fade to exact 0.0 well inside the plane border
        float edgeMask = smoothstep(0.48, 0.14, d);

        vec3 ember = vec3(1.0, 0.36, 0.20);
        vec3 gold = vec3(0.98, 0.80, 0.42);
        vec3 cyan = vec3(0.40, 0.76, 0.96);
        vec3 col = mix(gold, mix(ember, cyan, smoothstep(0.35, 0.65, uScroll)), 0.36);

        float alpha = (core * 0.44 + aura + rayV + rayH) * edgeMask * breathe * (1.0 - uTheme * 0.82);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.58));
      }
    `
  });
  const haloMesh = new THREE.Mesh(haloGeo, haloMat);
  haloMesh.position.set(0, 0.28, -0.35);
  crossGroup.add(haloMesh);

  // -------------------------------------------------------------------
  // 3. INTERACTIVE 3D PARTICLE CONSTELLATION + LIVE CONNECTING LINES
  // -------------------------------------------------------------------
  const PARTICLE_COUNT = isMobile ? 64 : 115;
  const MAX_LINK_DIST = isMobile ? 2.15 : 2.2;
  const positions = new Float32Array(PARTICLE_COUNT * 3);
  const velocities = new Float32Array(PARTICLE_COUNT * 3);
  const colors = new Float32Array(PARTICLE_COUNT * 3);

  const palette = [
    new THREE.Color(0xf4d58d),
    new THREE.Color(0xff5436),
    new THREE.Color(0xdde6f2)
  ];

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 16;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 10;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 8 - 1.5;

    velocities[i * 3] = (Math.random() - 0.5) * 0.008;
    velocities[i * 3 + 1] = (Math.random() - 0.5) * 0.008;
    velocities[i * 3 + 2] = (Math.random() - 0.5) * 0.004;

    const c = palette[i % palette.length];
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const starMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uDpr: { value: dpr },
      uTheme: { value: themeMix }
    },
    vertexShader: /* glsl */ `
      attribute vec3 color;
      varying vec3 vColor;
      uniform float uDpr;
      void main() {
        vColor = color;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp((28.0 / max(1.0, -mv.z)) * uDpr, 1.5, 9.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec3 vColor;
      uniform float uTheme;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float glow = smoothstep(0.5, 0.0, d);
        gl_FragColor = vec4(vColor, glow * mix(0.82, 0.25, uTheme));
      }
    `
  });
  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);

  const maxLines = PARTICLE_COUNT * 4;
  const linePositions = new Float32Array(maxLines * 6);
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
  lineGeo.setDrawRange(0, 0);
  const lineMat = new THREE.LineBasicMaterial({
    color: 0xe4bd68,
    transparent: true,
    opacity: 0.13,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const lines = new THREE.LineSegments(lineGeo, lineMat);
  scene.add(lines);

  // -------------------------------------------------------------------
  // 4. EVENT LISTENERS (Pointer, Scroll, Theme, Resize, Visibility)
  // -------------------------------------------------------------------
  function onPointerMove(e) {
    mouse.tx = e.clientX / Math.max(1, window.innerWidth);
    mouse.ty = 1.0 - e.clientY / Math.max(1, window.innerHeight);
  }
  window.addEventListener('pointermove', onPointerMove, { passive: true });

  function onScroll() {
    const y = window.scrollY || 0;
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    targetScrollNorm = Math.min(1, Math.max(0, y / max));
    scrollVel = Math.min(1.5, Math.abs(y - prevScrollY) / 48);
    prevScrollY = y;
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  function onResize() {
    const w = window.innerWidth;
    const h = Math.max(1, window.innerHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    bgMat.uniforms.uResolution.value.set(w, h);
  }
  window.addEventListener('resize', onResize, { passive: true });

  const themeObserver = new MutationObserver(() => {
    targetThemeMix = document.documentElement.getAttribute('data-theme') === 'light' ? 1.0 : 0.0;
  });
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  let paused = false;
  document.addEventListener('visibilitychange', () => {
    paused = document.hidden;
  });

  // -------------------------------------------------------------------
  // 5. ANIMATION LOOP (Scroll-Driven Storytelling & 60 FPS Smoothness)
  // -------------------------------------------------------------------
  const clock = new THREE.Clock();

  function renderFrame() {
    if (!paused) {
      const elapsed = clock.getElapsedTime();

      mouse.x += (mouse.tx - mouse.x) * 0.055;
      mouse.y += (mouse.ty - mouse.y) * 0.055;
      scrollNorm += (targetScrollNorm - scrollNorm) * 0.06;
      scrollVel *= 0.91;
      themeMix += (targetThemeMix - themeMix) * 0.06;

      bgMat.uniforms.uTime.value = elapsed;
      bgMat.uniforms.uScroll.value = scrollNorm;
      bgMat.uniforms.uVel.value = scrollVel;
      bgMat.uniforms.uTheme.value = themeMix;
      bgMat.uniforms.uMouse.value.set(mouse.x, mouse.y);

      crossMat.uniforms.uTime.value = elapsed;
      crossMat.uniforms.uScroll.value = scrollNorm;
      crossMat.uniforms.uTheme.value = themeMix;
      crossMat.uniforms.uMouse.value.set((mouse.x - 0.5) * 2.0, (mouse.y - 0.5) * 2.0);
      depthMat.uniforms.uTheme.value = themeMix;
      depthMat.uniforms.uScroll.value = scrollNorm;
      haloMat.uniforms.uTime.value = elapsed;
      haloMat.uniforms.uScroll.value = scrollNorm;
      haloMat.uniforms.uTheme.value = themeMix;
      starMat.uniforms.uTheme.value = themeMix;

      // Center Saint Thomas Cross majestically in hero gap on desktop & dead center on mobile
      const wide = window.innerWidth >= 980;
      const targetX = wide ? Math.sin(scrollNorm * Math.PI * 1.5) * 0.55 - 0.12 : 0.0;
      const targetY = wide ? Math.sin(scrollNorm * Math.PI * 2.0) * 0.22 - 0.05 : 0.42 - scrollNorm * 0.55;
      const targetZ = wide ? -0.95 - Math.sin(scrollNorm * Math.PI) * 1.4 : -2.1 - Math.sin(scrollNorm * Math.PI) * 1.1;
      const scaleVal = (wide ? 0.96 : 0.80) * (1.0 - 0.10 * Math.sin(scrollNorm * Math.PI));

      crossGroup.position.x += (targetX + (mouse.x - 0.5) * 0.35 - crossGroup.position.x) * 0.05;
      crossGroup.position.y += (targetY + (mouse.y - 0.5) * 0.28 + Math.sin(elapsed * 0.85) * 0.07 - crossGroup.position.y) * 0.05;
      crossGroup.position.z += (targetZ - crossGroup.position.z) * 0.05;
      crossGroup.scale.setScalar(scaleVal);

      // Gentle reverent 3D tilt showing off stacked relief thickness
      const swayY = Math.sin(elapsed * 0.36) * 0.18 + (mouse.x - 0.5) * 0.34;
      const swayX = Math.sin(elapsed * 0.28) * 0.05 - (mouse.y - 0.5) * 0.16;
      const swayZ = Math.sin(elapsed * 0.22) * 0.02;
      crossGroup.rotation.y += (swayY - crossGroup.rotation.y) * 0.06;
      crossGroup.rotation.x += (swayX - crossGroup.rotation.x) * 0.06;
      crossGroup.rotation.z += (swayZ - crossGroup.rotation.z) * 0.06;

      lineMat.opacity = 0.13 * (1.0 - themeMix * 0.72);

      // Move 3D constellation particles
      const posAttr = starGeo.getAttribute('position');
      const arr = posAttr.array;
      for (let i = 0; i < PARTICLE_COUNT; i++) {
        const idx = i * 3;
        arr[idx] += velocities[idx];
        arr[idx + 1] += velocities[idx + 1];
        arr[idx + 2] += velocities[idx + 2];

        if (arr[idx] > 8.2 || arr[idx] < -8.2) velocities[idx] *= -1;
        if (arr[idx + 1] > 5.2 || arr[idx + 1] < -5.2) velocities[idx + 1] *= -1;
        if (arr[idx + 2] > 2.0 || arr[idx + 2] < -6.0) velocities[idx + 2] *= -1;
      }
      posAttr.needsUpdate = true;

      let lineVertexIdx = 0;
      const maxD2 = MAX_LINK_DIST * MAX_LINK_DIST;
      for (let i = 0; i < PARTICLE_COUNT && lineVertexIdx < maxLines * 6; i++) {
        const ax = arr[i * 3];
        const ay = arr[i * 3 + 1];
        const az = arr[i * 3 + 2];
        for (let j = i + 1; j < PARTICLE_COUNT && lineVertexIdx < maxLines * 6; j++) {
          const dx = ax - arr[j * 3];
          const dy = ay - arr[j * 3 + 1];
          const dz = az - arr[j * 3 + 2];
          if (dx * dx + dy * dy + dz * dz < maxD2) {
            linePositions[lineVertexIdx++] = ax;
            linePositions[lineVertexIdx++] = ay;
            linePositions[lineVertexIdx++] = az;
            linePositions[lineVertexIdx++] = arr[j * 3];
            linePositions[lineVertexIdx++] = arr[j * 3 + 1];
            linePositions[lineVertexIdx++] = arr[j * 3 + 2];
          }
        }
      }
      lineGeo.setDrawRange(0, lineVertexIdx / 3);
      lineGeo.getAttribute('position').needsUpdate = true;

      stars.rotation.y = (mouse.x - 0.5) * 0.14 + scrollNorm * 0.25;
      stars.rotation.x = (mouse.y - 0.5) * 0.08;
      lines.rotation.copy(stars.rotation);

      renderer.render(scene, camera);
    }

    if (!reducedMotion || !crossReady) {
      window.requestAnimationFrame(renderFrame);
    }
  }

  renderFrame();
  return { dispose: () => { themeObserver.disconnect(); renderer.dispose(); } };
}
