// =====================================================================
// MIRACLESPROOF — Real-Time Three.js WebGL & Custom GLSL Shader Engine
// Features:
//   1. Volumetric obsidian nebula GLSL background with RGB edge aberration
//   2. Scroll-reactive 3D sculpted holographic metallic Cross (extruded
//      beveled Latin cross with custom Fresnel, iridescent chromatic
//      dispersion, scanlines & cursor-reactive specular key light)
//   3. Precision blueprint edge wireframe & soft volumetric core halo
//   4. Interactive 3D particle constellation with live connecting lines
//   5. Scroll-driven storytelling pose/color shifts & graceful fallback
// =====================================================================

import * as THREE from './vendor/three.module.min.js';

function createCrossGeometry() {
  // Proportions for a refined, slightly flared classic Latin Cross
  const shape = new THREE.Shape();
  const s = 0.24; // half-thickness of vertical/horizontal arms
  const topY = 1.95;
  const botY = -2.25;
  const armY = 0.62;
  const armHalfW = 1.42;
  const flare = 0.05; // gentle architectural flare at arm tips

  shape.moveTo(-s - flare, botY);
  shape.lineTo(s + flare, botY);
  shape.lineTo(s, armY - s);
  shape.lineTo(armHalfW, armY - s - flare);
  shape.lineTo(armHalfW, armY + s + flare);
  shape.lineTo(s, armY + s);
  shape.lineTo(s + flare, topY);
  shape.lineTo(-s - flare, topY);
  shape.lineTo(-s, armY + s);
  shape.lineTo(-armHalfW, armY + s + flare);
  shape.lineTo(-armHalfW, armY - s - flare);
  shape.lineTo(-s, armY - s);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.34,
    bevelEnabled: true,
    bevelThickness: 0.11,
    bevelSize: 0.075,
    bevelSegments: 5,
    curveSegments: 8
  });

  // Center depth around z = 0 and slightly shift vertically so optical center sits at origin
  geo.translate(0, 0.12, -0.17);
  geo.computeVertexNormals();
  return geo;
}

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

        vec2 corePos = vec2(mix(0.32 * aspect, -0.22 * aspect, sin(uScroll * 3.14159)), 0.06);
        float coreDist = length(p - corePos);
        float coreGlow = exp(-coreDist * coreDist * 2.0);

        vec3 base = vec3(0.022, 0.022, 0.032);
        vec3 col = base;
        col += accentA * cloud * 0.14;
        col += accentB * smoothstep(0.45, 0.95, n2) * 0.09;
        col += accentA * coreGlow * 0.22;
        col += mix(accentB, vec3(1.0), 0.2) * cursorGlow * 0.11;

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
  // 2. 3D SCULPTED HOLOGRAPHIC METALLIC CROSS (No Orbit Rings)
  // -------------------------------------------------------------------
  const crossGroup = new THREE.Group();
  scene.add(crossGroup);

  const crossGeo = createCrossGeometry();
  const crossMat = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: { value: 0 },
      uScroll: { value: 0 },
      uVel: { value: 0 },
      uTheme: { value: themeMix },
      uMouse: { value: new THREE.Vector2(0.0, 0.0) }
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vViewPos;
      varying vec3 vLocalPos;
      uniform float uTime;
      uniform float uScroll;
      void main() {
        vLocalPos = position;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPosition.xyz;
        vNormal = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      varying vec3 vLocalPos;
      uniform float uTime;
      uniform float uScroll;
      uniform float uTheme;
      uniform vec2 uMouse;

      void main() {
        vec3 N = normalize(vNormal);
        vec3 V = normalize(vViewPos);
        float fresnel = pow(1.0 - max(0.0, dot(N, V)), 2.15);

        // Cursor-reactive directional key light + warm rim fill
        vec3 L1 = normalize(vec3(uMouse.x * 2.6 + 0.9, uMouse.y * 2.2 + 1.0, 2.2));
        vec3 L2 = normalize(vec3(-1.8, -0.8, 1.1));
        vec3 H1 = normalize(L1 + V);

        float diff = max(0.0, dot(N, L1));
        float spec = pow(max(0.0, dot(N, H1)), 32.0);
        float fill = max(0.0, dot(N, L2));

        // Luminous sacred gold / ember / titanium-cyan iridescent shimmer
        vec3 ember = vec3(1.0, 0.34, 0.19);
        vec3 gold = vec3(0.98, 0.82, 0.44);
        vec3 cyan = vec3(0.42, 0.78, 0.98);
        vec3 tintA = mix(ember, cyan, smoothstep(0.35, 0.65, uScroll) * (1.0 - smoothstep(0.75, 0.96, uScroll)));

        // Radiating light wave traveling outward from the cross intersection (0, 0.74, 0)
        float distFromHeart = length(vLocalPos.xy - vec2(0.0, 0.74));
        float heartGlow = exp(-distFromHeart * distFromHeart * 1.45);
        float pulseWave = 0.5 + 0.5 * sin(distFromHeart * 4.6 - uTime * 2.2);

        vec3 baseMetal = vec3(0.11, 0.085, 0.072);
        vec3 col = baseMetal * (0.62 + diff * 0.92);
        col += mix(gold, tintA, 0.45 + 0.45 * sin(vLocalPos.y * 1.4 + uTime * 0.6)) * fresnel * 1.45;
        col += vec3(1.0, 0.95, 0.84) * spec * 1.3;
        col += gold * fill * 0.35;
        col += mix(gold, vec3(1.0, 0.9, 0.68), 0.35) * heartGlow * (0.48 + 0.24 * pulseWave);

        // Subtle futuristic holographic scanlines
        float scan = 0.94 + 0.06 * sin(vLocalPos.y * 38.0 - uTime * 2.4);
        col *= scan;

        float alpha = mix(0.84 + fresnel * 0.15, 0.42 + fresnel * 0.25, uTheme);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.98));
      }
    `
  });
  const crossMesh = new THREE.Mesh(crossGeo, crossMat);
  crossGroup.add(crossMesh);

  // Inner bright sacred gold edge-outline around the Cross bevels
  const edgesGeo = new THREE.EdgesGeometry(crossGeo, 26);
  const edgesMat = new THREE.LineBasicMaterial({
    color: 0xf4d58d,
    transparent: true,
    opacity: 0.48,
    blending: THREE.AdditiveBlending
  });
  const edgesMesh = new THREE.LineSegments(edgesGeo, edgesMat);
  crossGroup.add(edgesMesh);

  // Soft volumetric halo plane positioned behind the crossbeam intersection
  const haloGeo = new THREE.PlaneGeometry(6.8, 6.8);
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
        float core = exp(-d * d * 12.0);
        float aura = exp(-d * d * 4.5) * 0.42;

        // Soft horizontal & vertical sacred light rays (cross flare)
        float rayV = exp(-abs(p.x) * 32.0) * exp(-abs(p.y) * 4.2) * 0.32;
        float rayH = exp(-abs(p.y) * 32.0) * exp(-abs(p.x) * 4.2) * 0.28;
        float breathe = 0.92 + 0.08 * sin(uTime * 1.4);

        vec3 ember = vec3(1.0, 0.36, 0.2);
        vec3 gold = vec3(0.98, 0.80, 0.42);
        vec3 cyan = vec3(0.40, 0.76, 0.96);
        vec3 col = mix(gold, mix(ember, cyan, smoothstep(0.35, 0.65, uScroll)), 0.38);
        float edgeMask = smoothstep(0.5, 0.16, d);

        float alpha = (core * 0.42 + aura + rayV + rayH) * edgeMask * breathe * (1.0 - uTheme * 0.78);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.64));
      }
    `
  });
  const haloMesh = new THREE.Mesh(haloGeo, haloMat);
  haloMesh.position.set(0, 0.74, -0.35);
  crossGroup.add(haloMesh);

  // Subtle glowing sacred core node at the heart of the Cross
  const heartGemGeo = new THREE.OctahedronGeometry(0.16, 1);
  const heartGemMat = new THREE.MeshBasicMaterial({
    color: 0xffe6a6,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending
  });
  const heartGem = new THREE.Mesh(heartGemGeo, heartGemMat);
  heartGem.position.set(0, 0.74, 0.28);
  crossGroup.add(heartGem);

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
    opacity: 0.14,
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
  const _edgeCol = new THREE.Color();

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
      crossMat.uniforms.uVel.value = scrollVel;
      crossMat.uniforms.uTheme.value = themeMix;
      crossMat.uniforms.uMouse.value.set((mouse.x - 0.5) * 2.0, (mouse.y - 0.5) * 2.0);
      haloMat.uniforms.uTime.value = elapsed;
      haloMat.uniforms.uScroll.value = scrollNorm;
      haloMat.uniforms.uTheme.value = themeMix;
      starMat.uniforms.uTheme.value = themeMix;

      // Scroll-driven storytelling position & scale for the 3D Cross
      const wide = window.innerWidth >= 980;
      const targetX = wide ? Math.cos(scrollNorm * Math.PI * 1.15) * 0.55 - 0.12 : 0.0;
      const targetY = wide ? Math.sin(scrollNorm * Math.PI * 2.0) * 0.25 - 0.05 : 0.82 - scrollNorm * 1.15;
      const targetZ = wide ? -0.85 - Math.sin(scrollNorm * Math.PI) * 1.8 : -2.1 - Math.sin(scrollNorm * Math.PI) * 1.4;
      const scaleVal = (wide ? 0.86 : 0.72) * (1.0 - 0.14 * Math.sin(scrollNorm * Math.PI));

      crossGroup.position.x += (targetX + (mouse.x - 0.5) * 0.4 - crossGroup.position.x) * 0.05;
      crossGroup.position.y += (targetY + (mouse.y - 0.5) * 0.3 + Math.sin(elapsed * 0.9) * 0.08 - crossGroup.position.y) * 0.05;
      crossGroup.position.z += (targetZ - crossGroup.position.z) * 0.05;
      crossGroup.scale.setScalar(scaleVal);

      // Graceful upright reverent sway & subtle pointer tilt (keeps Cross unmistakably upright!)
      const swayY = Math.sin(elapsed * 0.34) * 0.28 + (mouse.x - 0.5) * 0.52 + Math.sin(scrollNorm * Math.PI * 2.0) * 0.32;
      const swayX = Math.sin(elapsed * 0.26) * 0.07 - (mouse.y - 0.5) * 0.22;
      const swayZ = Math.sin(elapsed * 0.22) * 0.035;
      crossGroup.rotation.y += (swayY - crossGroup.rotation.y) * 0.06;
      crossGroup.rotation.x += (swayX - crossGroup.rotation.x) * 0.06;
      crossGroup.rotation.z += (swayZ - crossGroup.rotation.z) * 0.06;

      // Gently spin the tiny golden heart gem at the intersection
      heartGem.rotation.y = elapsed * 0.9;
      heartGem.rotation.x = elapsed * 0.6;
      const gemScale = 0.92 + 0.16 * Math.sin(elapsed * 2.2);
      heartGem.scale.setScalar(gemScale);

      // Shift blueprint edge highlight gently between gold and cyan across scroll chapters
      _edgeCol.setHSL(
        0.11 + 0.42 * Math.max(0, Math.sin(scrollNorm * Math.PI) * 0.45),
        0.82,
        0.72
      );
      edgesMat.color.lerp(_edgeCol, 0.05);
      edgesMat.opacity = (0.42 + scrollVel * 0.14) * (1.0 - themeMix * 0.65);
      heartGemMat.opacity = 0.86 * (1.0 - themeMix * 0.68);
      lineMat.opacity = 0.15 * (1.0 - themeMix * 0.72);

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

    if (!reducedMotion) {
      window.requestAnimationFrame(renderFrame);
    }
  }

  renderFrame();
  return { dispose: () => { themeObserver.disconnect(); renderer.dispose(); } };
}
