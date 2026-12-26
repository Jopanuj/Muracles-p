// =====================================================================
// MIRACLESPROOF — Real-Time Three.js WebGL & Custom GLSL Shader Engine
// Features:
//   1. Volumetric obsidian nebula GLSL background with RGB edge aberration
//   2. Scroll-morphing 3D holographic metallic relic core (custom Fresnel +
//      iridescent chromatic dispersion + cursor-reactive specular shader)
//   3. Dual counter-rotating sacred gyroscope rings
//   4. Interactive 3D particle constellation with live connecting lines
//   5. Scroll-driven storytelling color/pose morphing & graceful fallback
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
  camera.position.set(0, 0, 7.6);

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

        // Scroll-driven palette storytelling (no cliché purple!)
        vec3 ember = vec3(1.0, 0.30, 0.17);
        vec3 gold = vec3(0.92, 0.74, 0.38);
        vec3 titanium = vec3(0.32, 0.58, 0.78);
        vec3 accentA = mix(ember, titanium, smoothstep(0.32, 0.62, uScroll) * (1.0 - smoothstep(0.76, 0.95, uScroll)));
        vec3 accentB = mix(gold, vec3(0.98, 0.58, 0.32), smoothstep(0.55, 0.95, uScroll));

        // Cursor-reactive volumetric glow
        float cursorDist = length(p - m * 0.65);
        float cursorGlow = exp(-cursorDist * cursorDist * 2.8);

        // Hero-right volumetric core light shaft
        vec2 corePos = vec2(mix(0.34 * aspect, -0.25 * aspect, sin(uScroll * 3.14159)), 0.04);
        float coreDist = length(p - corePos);
        float coreGlow = exp(-coreDist * coreDist * 1.9);

        vec3 base = vec3(0.022, 0.022, 0.032);
        vec3 col = base;
        col += accentA * cloud * 0.14;
        col += accentB * smoothstep(0.45, 0.95, n2) * 0.09;
        col += accentA * coreGlow * 0.22;
        col += mix(accentB, vec3(1.0), 0.2) * cursorGlow * 0.11;

        // Subtle volumetric radial vignette
        float vig = smoothstep(1.35, 0.25, length((uv - 0.5) * vec2(1.05, 1.15)));
        col *= (0.58 + 0.42 * vig);
        return col;
      }

      void main() {
        // Subtle RGB chromatic aberration along outer edges + scroll velocity
        vec2 edge = vUv - 0.5;
        float dist = length(edge);
        float ab = (0.0018 + min(uVel, 1.0) * 0.0038) * dist;

        vec3 cR = sampleField(vUv + edge * ab, 0.018);
        vec3 cG = sampleField(vUv, 0.0);
        vec3 cB = sampleField(vUv - edge * ab, -0.018);
        vec3 darkCol = vec3(cR.r, cG.g, cB.b);

        // Subtle anti-banding film grain
        float grain = (hash(vUv * uResolution + fract(uTime) * 60.0) - 0.5) * 0.018;
        darkCol += grain;

        // Soft warm parchment light mode blend when toggled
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
  // 2. SCROLL-MORPHING 3D HOLOGRAPHIC METALLIC RELIC CORE
  // -------------------------------------------------------------------
  const relicGroup = new THREE.Group();
  scene.add(relicGroup);

  const coreGeo = new THREE.IcosahedronGeometry(1.42, isMobile ? 38 : 64);
  const coreMat = new THREE.ShaderMaterial({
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
      varying float vDisp;
      uniform float uTime;
      uniform float uScroll;

      float wave(vec3 p, float freq, float t) {
        return sin(p.x * freq + t) * cos(p.y * freq * 1.15 - t * 0.8) * sin(p.z * freq * 0.9 + t * 0.65);
      }

      void main() {
        vLocalPos = position;
        // Morph smoothly across scroll chapters: calm orb -> faceted sacred crystal -> harmonic ripple
        float freq = mix(2.2, 5.4, 0.5 + 0.5 * sin(uScroll * 6.28318));
        float amp = mix(0.09, 0.24, sin(uScroll * 3.14159));
        float w1 = wave(position, freq, uTime * 0.95);
        float w2 = wave(position + 1.7, freq * 1.9, -uTime * 1.25) * 0.35;
        float disp = (w1 + w2) * amp;
        vDisp = disp;

        vec3 newPos = position + normal * disp;
        vec4 mvPosition = modelViewMatrix * vec4(newPos, 1.0);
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
      varying float vDisp;
      uniform float uTime;
      uniform float uScroll;
      uniform float uTheme;
      uniform vec2 uMouse;

      void main() {
        vec3 N = normalize(vNormal);
        vec3 V = normalize(vViewPos);
        float fresnel = pow(1.0 - max(0.0, dot(N, V)), 2.8);

        // Cursor-reactive directional key light + cool rim fill
        vec3 L1 = normalize(vec3(uMouse.x * 2.4 + 0.8, uMouse.y * 2.0 + 0.9, 1.8));
        vec3 L2 = normalize(vec3(-1.6, -1.0, 0.9));
        vec3 H1 = normalize(L1 + V);

        float diff = max(0.0, dot(N, L1));
        float spec = pow(max(0.0, dot(N, H1)), 38.0);
        float fill = max(0.0, dot(N, L2));

        // Subtle holographic iridescent chromatic edge dispersion
        vec3 ember = vec3(1.0, 0.34, 0.2);
        vec3 gold = vec3(0.95, 0.78, 0.42);
        vec3 cyan = vec3(0.38, 0.76, 0.96);
        float irid = 0.5 + 0.5 * sin(vLocalPos.y * 3.0 + vLocalPos.x * 2.0 + uTime * 0.7 + uScroll * 4.5);

        vec3 tintA = mix(ember, cyan, smoothstep(0.35, 0.65, uScroll) * (1.0 - smoothstep(0.75, 0.96, uScroll)));
        vec3 rimCol = mix(tintA, gold, irid);
        vec3 darkGlass = vec3(0.045, 0.045, 0.062);

        // Subtle horizontal holographic scanlines
        float scan = 0.92 + 0.08 * sin(vLocalPos.y * 42.0 - uTime * 2.8);

        vec3 col = darkGlass * (0.65 + diff * 0.75);
        col += rimCol * fresnel * 1.35;
        col += vec3(1.0, 0.92, 0.82) * spec * 1.15;
        col += gold * fill * 0.24;
        col += tintA * max(0.0, vDisp * 2.2) * 0.32;
        col *= scan;

        // Chromatic metallic sheen boost on edges
        float alpha = mix(0.68 + fresnel * 0.3, 0.28 + fresnel * 0.22, uTheme);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.96));
      }
    `
  });
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  relicGroup.add(coreMesh);

  // Subtle holographic wireframe geodesic lattice overlaid on core
  const wireGeo = new THREE.IcosahedronGeometry(1.58, 2);
  const wireMat = new THREE.MeshBasicMaterial({
    color: 0xff5436,
    wireframe: true,
    transparent: true,
    opacity: 0.14
  });
  const wireMesh = new THREE.Mesh(wireGeo, wireMat);
  relicGroup.add(wireMesh);

  // Dual counter-rotating sacred gyroscope rings
  const ring1Geo = new THREE.TorusGeometry(2.18, 0.014, 16, 140);
  const ring1Mat = new THREE.MeshBasicMaterial({
    color: 0xe4bd68,
    transparent: true,
    opacity: 0.42
  });
  const ring1 = new THREE.Mesh(ring1Geo, ring1Mat);
  ring1.rotation.x = Math.PI * 0.36;
  relicGroup.add(ring1);

  const ring2Geo = new THREE.TorusGeometry(2.58, 0.01, 16, 140);
  const ring2Mat = new THREE.MeshBasicMaterial({
    color: 0xff5436,
    transparent: true,
    opacity: 0.28
  });
  const ring2 = new THREE.Mesh(ring2Geo, ring2Mat);
  ring2.rotation.y = Math.PI * 0.3;
  ring2.rotation.x = -Math.PI * 0.22;
  relicGroup.add(ring2);

  // Tiny orbiting glowing beacon nodes along the rings
  const beaconGeo = new THREE.SphereGeometry(0.048, 12, 12);
  const beacon1 = new THREE.Mesh(beaconGeo, new THREE.MeshBasicMaterial({ color: 0xf4d58d }));
  beacon1.position.set(2.18, 0, 0);
  ring1.add(beacon1);
  const beacon2 = new THREE.Mesh(beaconGeo, new THREE.MeshBasicMaterial({ color: 0xff5436 }));
  beacon2.position.set(-2.58, 0, 0);
  ring2.add(beacon2);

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

  // Constellation dynamic line segments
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

  // Sync light/dark theme toggle automatically via MutationObserver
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
  const _wireCol = new THREE.Color();

  function renderFrame() {
    if (!paused) {
      const elapsed = clock.getElapsedTime();

      // Smooth damped interpolation
      mouse.x += (mouse.tx - mouse.x) * 0.055;
      mouse.y += (mouse.ty - mouse.y) * 0.055;
      scrollNorm += (targetScrollNorm - scrollNorm) * 0.06;
      scrollVel *= 0.91;
      themeMix += (targetThemeMix - themeMix) * 0.06;

      // Update uniforms
      bgMat.uniforms.uTime.value = elapsed;
      bgMat.uniforms.uScroll.value = scrollNorm;
      bgMat.uniforms.uVel.value = scrollVel;
      bgMat.uniforms.uTheme.value = themeMix;
      bgMat.uniforms.uMouse.value.set(mouse.x, mouse.y);

      coreMat.uniforms.uTime.value = elapsed;
      coreMat.uniforms.uScroll.value = scrollNorm;
      coreMat.uniforms.uVel.value = scrollVel;
      coreMat.uniforms.uTheme.value = themeMix;
      coreMat.uniforms.uMouse.value.set((mouse.x - 0.5) * 2.0, (mouse.y - 0.5) * 2.0);
      starMat.uniforms.uTheme.value = themeMix;

      // Scroll-driven storytelling position & scale for the 3D relic
      const wide = window.innerWidth >= 980;
      const targetX = wide ? Math.cos(scrollNorm * Math.PI * 1.15) * 2.35 : 0.0;
      const targetY = wide ? Math.sin(scrollNorm * Math.PI * 2.0) * 0.38 : 1.05 - scrollNorm * 1.4;
      const targetZ = wide ? -0.6 - Math.sin(scrollNorm * Math.PI) * 2.4 : -2.6 - Math.sin(scrollNorm * Math.PI) * 1.6;
      const scaleVal = (wide ? 0.96 : 0.68) * (1.0 - 0.16 * Math.sin(scrollNorm * Math.PI));

      relicGroup.position.x += (targetX + (mouse.x - 0.5) * 0.45 - relicGroup.position.x) * 0.05;
      relicGroup.position.y += (targetY + (mouse.y - 0.5) * 0.35 - relicGroup.position.y) * 0.05;
      relicGroup.position.z += (targetZ - relicGroup.position.z) * 0.05;
      relicGroup.scale.setScalar(scaleVal);

      // Smooth multi-axis holographic rotation
      coreMesh.rotation.y = elapsed * 0.22 + scrollNorm * 3.8;
      coreMesh.rotation.x = Math.sin(elapsed * 0.18) * 0.28 + scrollNorm * 1.4;
      wireMesh.rotation.y = -elapsed * 0.14 - scrollNorm * 2.2;
      wireMesh.rotation.z = elapsed * 0.08;
      ring1.rotation.z = elapsed * 0.32 + scrollNorm * 2.6;
      ring1.rotation.x = Math.PI * 0.36 + Math.sin(scrollNorm * Math.PI) * 0.55;
      ring2.rotation.z = -elapsed * 0.24 - scrollNorm * 3.0;
      ring2.rotation.y = Math.PI * 0.3 + Math.cos(scrollNorm * Math.PI) * 0.45;

      // Subtle wireframe color shift across scroll chapters
      _wireCol.setHSL(
        0.02 + 0.52 * Math.max(0, Math.sin(scrollNorm * Math.PI) * 0.45),
        0.85,
        0.6
      );
      wireMat.color.lerp(_wireCol, 0.05);
      wireMat.opacity = (0.14 + scrollVel * 0.08) * (1.0 - themeMix * 0.65);
      ring1Mat.opacity = 0.42 * (1.0 - themeMix * 0.65);
      ring2Mat.opacity = 0.28 * (1.0 - themeMix * 0.65);
      lineMat.opacity = 0.15 * (1.0 - themeMix * 0.72);

      // Move 3D constellation particles + cursor gentle shift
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

      // Build constellation links between nearby particles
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
