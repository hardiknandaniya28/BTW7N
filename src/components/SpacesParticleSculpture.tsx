import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { clamp } from '../utils/math';
import {
  buildSpacesParticleAttributes,
  evaluateChoreographyCycle,
  getSpacesParticleTier,
} from '../utils/spacesParticles';

interface SpacesParticleSculptureProps {
  isVisible: boolean;
  prefersReducedMotion: boolean;
}

const PARTICLE_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uShellReveal;
  uniform float uMouseActive;
  uniform vec3 uMouseLocal;
  uniform float uMotionScale;

  attribute float aSeed;
  attribute float aRole;
  attribute vec4 aParam;
  attribute float aSize;
  attribute float aTone;

  varying float vAlpha;
  varying float vTone;

  void main() {
    vec3 pos = position;
    float alpha = 1.0;

    if (aRole < 0.5) {
      // Role 0: Opposing symmetric humanoid silhouettes with calm fluid ripple
      float side = aParam.x;
      float vNorm = aParam.y;
      float phase = aSeed * 6.2831853 + vNorm * 5.0;
      float ripple = sin(uTime * 1.45 + phase) * 0.022 * uMotionScale;
      float drift = cos(uTime * 1.05 + phase * 1.3) * 0.018 * uMotionScale;
      pos.x += ripple * (-side * 0.7 + 0.3);
      pos.z += drift;
      pos.y += sin(uTime * 0.9 + aSeed * 12.0) * 0.012 * uMotionScale;
      alpha = 0.64;
    } else if (aRole < 1.5) {
      // Role 1: Seamless streaming fabric/thought ribbons behind head & shoulders
      float side = aParam.x;
      float flowSpeed = 0.11 + aSeed * 0.06;
      float flowT = fract(aParam.y + uTime * flowSpeed * uMotionScale);
      float yBand = aParam.z;
      float zBand = aParam.w;

      float spread = 0.13 + 0.48 * pow(flowT, 1.15);
      float arch = 0.28 * sin(flowT * 2.25) - 0.1 * flowT * flowT;
      float wave = sin(flowT * 5.8 - uTime * 2.1 * uMotionScale + aSeed * 6.28) * 0.055 * flowT;
      float waveZ = cos(flowT * 4.4 - uTime * 1.7 * uMotionScale + yBand * 3.1) * 0.065 * flowT;

      pos.x = side * (1.18 + flowT * 1.98);
      pos.y = 0.58 + yBand * (0.18 + 0.36 * flowT) + arch + wave;
      pos.z = zBand * spread + waveZ;

      float birth = smoothstep(0.0, 0.1, flowT);
      float tail = 1.0 - smoothstep(0.55, 1.0, flowT);
      alpha = birth * tail * 0.86;
    } else if (aRole < 2.5) {
      // Role 2: Surrounding 3D spherical particle shell
      float ph = aSeed * 6.2831853;
      float breathe = 1.0 + 0.024 * sin(uTime * 0.75 * uMotionScale + pos.y * 1.4 + ph);
      pos *= breathe;
      pos.x += sin(uTime * 0.45 * uMotionScale + ph) * 0.025;
      pos.z += cos(uTime * 0.4 * uMotionScale + ph) * 0.025;
      alpha = uShellReveal * 0.62;
    } else {
      // Role 3: Subtle interior dust motes
      float tShift = uTime * 0.35 * uMotionScale + aSeed * 6.2831853;
      pos.y += sin(tShift) * 0.06;
      pos.x += cos(tShift * 0.8) * 0.04;
      alpha = 0.36;
    }

    // Gentle cursor / touch fluid field
    float highlight = 0.0;
    if (uMouseActive > 0.005) {
      vec3 toParticle = pos - uMouseLocal;
      float dist = length(toParticle);
      float influence = smoothstep(1.55, 0.0, dist) * uMouseActive;
      if (influence > 0.001) {
        vec3 dir = dist > 0.001 ? toParticle / dist : vec3(0.0, 1.0, 0.0);
        // Liquid swirl + gentle radial displacement without harsh scattering
        vec3 swirl = vec3(-dir.z, dir.y * 0.25, dir.x);
        float fieldScale = aRole > 1.5 && aRole < 2.5 ? 0.14 : 0.22;
        pos += (dir * 0.65 + swirl * 0.55) * influence * fieldScale;
        highlight = influence * 0.28;
      }
    }

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float depthScale = 9.4 / max(1.6, -mvPosition.z);
    gl_PointSize = clamp(aSize * depthScale * uPixelRatio, 1.0, 5.2);

    vAlpha = clamp(alpha + highlight * 0.35, 0.0, 1.0);
    vTone = clamp(aTone + highlight, 0.18, 1.0);
  }
`;

const PARTICLE_FRAGMENT_SHADER = /* glsl */ `
  varying float vAlpha;
  varying float vTone;

  void main() {
    vec2 c = gl_PointCoord - vec2(0.5);
    float r = length(c);
    if (r > 0.5) discard;

    // Crisp luminous core with delicate silver falloff
    float core = smoothstep(0.5, 0.06, r);
    float intensity = pow(core, 1.45) * vAlpha * vTone;
    vec3 silverWhite = mix(vec3(0.78, 0.8, 0.84), vec3(1.0), vTone);

    gl_FragColor = vec4(silverWhite, intensity);
  }
`;

const FOCAL_STAR_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FOCAL_STAR_FRAGMENT = /* glsl */ `
  uniform float uPulse;
  varying vec2 vUv;

  void main() {
    vec2 p = vUv - vec2(0.5);
    float d = length(p);
    // Subtle crisp 4-point axial rays + soft center point
    float hRay = exp(-abs(p.y) * 52.0) * exp(-abs(p.x) * 8.5);
    float vRay = exp(-abs(p.x) * 52.0) * exp(-abs(p.y) * 8.5);
    float core = exp(-d * 18.0) * 0.7;
    float radialCut = 1.0 - smoothstep(0.28, 0.5, d);

    float alpha = clamp((hRay + vRay + core) * radialCut * (0.7 + 0.25 * uPulse), 0.0, 0.92);
    if (alpha < 0.005) discard;

    gl_FragColor = vec4(vec3(0.95, 0.96, 0.99), alpha);
  }
`;

/**
 * Interactive GPU particle sculpture inside the BTW7N SPACES media cell:
 * two opposing flowing particle silhouettes surrounded by an evolving 3D
 * particle dome with cursor fluid response and damped click/touch drag orbit.
 */
export function SpacesParticleSculpture({
  isVisible,
  prefersReducedMotion,
}: SpacesParticleSculptureProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [contextLost, setContextLost] = useState(false);

  const visibleRef = useRef(isVisible);
  visibleRef.current = isVisible;

  const reducedMotionRef = useRef(prefersReducedMotion);
  reducedMotionRef.current = prefersReducedMotion;

  const contextLostRef = useRef(false);
  const resumeLoopRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const initialW = Math.max(1, container.clientWidth);
    const initialH = Math.max(1, container.clientHeight);
    const isMobileViewport = window.innerWidth < 768;
    const tier = getSpacesParticleTier(
      isMobileViewport,
      navigator.hardwareConcurrency || 8,
      prefersReducedMotion,
    );

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: false,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    const applyPixelRatio = () =>
      Math.min(window.devicePixelRatio || 1, tier.maxPixelRatio);

    renderer.setPixelRatio(applyPixelRatio());
    renderer.setSize(initialW, initialH, false);
    renderer.setClearColor(0x000000, 1);

    const canvas = renderer.domElement;
    canvas.className = 'spaces-sculpture-canvas';
    canvas.setAttribute('aria-label', 'Interactive 3D particle sculpture');
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000000);

    const camera = new THREE.PerspectiveCamera(42, initialW / initialH, 0.1, 45);
    camera.position.set(0, 0.08, 4.4);
    camera.lookAt(0, 0.04, 0);

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    // Build GPU particle system BufferGeometry
    const attrs = buildSpacesParticleAttributes(tier);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(attrs.positions, 3));
    geometry.setAttribute('aSeed', new THREE.BufferAttribute(attrs.seeds, 1));
    geometry.setAttribute('aRole', new THREE.BufferAttribute(attrs.roles, 1));
    geometry.setAttribute('aParam', new THREE.BufferAttribute(attrs.params, 4));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(attrs.sizes, 1));
    geometry.setAttribute('aTone', new THREE.BufferAttribute(attrs.tones, 1));

    const uniforms = {
      uTime: { value: 0 },
      uPixelRatio: { value: applyPixelRatio() },
      uShellReveal: { value: 0.25 },
      uMouseActive: { value: 0 },
      uMouseLocal: { value: new THREE.Vector3(0, 0, 0) },
      uMotionScale: { value: prefersReducedMotion ? 0 : 1 },
    };

    const particleMaterial = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: PARTICLE_VERTEX_SHADER,
      fragmentShader: PARTICLE_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const particleCloud = new THREE.Points(geometry, particleMaterial);
    particleCloud.frustumCulled = false;
    rootGroup.add(particleCloud);

    // Subtle central 4-point focal glare positioned between the opposing silhouettes
    const focalUniforms = { uPulse: { value: 0.5 } };
    const focalGeometry = new THREE.PlaneGeometry(0.46, 0.46);
    const focalMaterial = new THREE.ShaderMaterial({
      uniforms: focalUniforms,
      vertexShader: FOCAL_STAR_VERTEX,
      fragmentShader: FOCAL_STAR_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const focalStar = new THREE.Mesh(focalGeometry, focalMaterial);
    focalStar.position.set(0, 0.24, 0);
    rootGroup.add(focalStar);

    // Interaction state (no React state re-renders inside render loop)
    let isPointerInside = false;
    let isDragging = false;
    let activePointerId: number | null = null;
    let lastClientX = 0;
    let lastClientY = 0;
    const ndcPointer = new THREE.Vector2(0, 0);
    const targetMouseLocal = new THREE.Vector3(0, 0, 0);
    const smoothedMouseLocal = new THREE.Vector3(0, 0, 0);
    const raycaster = new THREE.Raycaster();
    const interactionPlane = new THREE.Plane();
    const planeCenter = new THREE.Vector3(0, 0.12, 0);
    const cameraForward = new THREE.Vector3();
    const hitPoint = new THREE.Vector3();
    const invRootQuat = new THREE.Quaternion();

    let targetYaw = 0;
    let targetPitch = 0;
    let currentYaw = 0;
    let currentPitch = 0;
    let mouseStrength = 0;

    let inViewport = true;
    let rafId: number | null = null;
    let lastFrameMs = performance.now();
    let elapsedSec = 0;
    let disposed = false;

    const updateNdcFromClient = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      ndcPointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      ndcPointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerEnter = (e: PointerEvent) => {
      isPointerInside = true;
      updateNdcFromClient(e.clientX, e.clientY);
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      isPointerInside = true;
      isDragging = true;
      activePointerId = e.pointerId;
      lastClientX = e.clientX;
      lastClientY = e.clientY;
      updateNdcFromClient(e.clientX, e.clientY);
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture unavailable in synthetic test events
      }
      canvas.style.touchAction = 'none';
      canvas.style.cursor = 'grabbing';
    };

    const onPointerMove = (e: PointerEvent) => {
      isPointerInside = true;
      updateNdcFromClient(e.clientX, e.clientY);

      if (isDragging && e.pointerId === activePointerId) {
        const dx = e.clientX - lastClientX;
        const dy = e.clientY - lastClientY;
        lastClientX = e.clientX;
        lastClientY = e.clientY;

        targetYaw = clamp(targetYaw + dx * 0.0085, -1.65, 1.65);
        targetPitch = clamp(targetPitch + dy * 0.0065, -0.78, 0.78);
      }
    };

    const endDrag = (e: PointerEvent) => {
      if (e.pointerId === activePointerId) {
        isDragging = false;
        activePointerId = null;
        try {
          if (canvas.hasPointerCapture(e.pointerId)) {
            canvas.releasePointerCapture(e.pointerId);
          }
        } catch {
          // Ignore release failure
        }
        canvas.style.touchAction = 'pan-y';
        canvas.style.cursor = 'grab';
      }
      if (e.pointerType === 'touch') {
        isPointerInside = false;
      }
    };

    const onPointerLeave = () => {
      if (!isDragging) {
        isPointerInside = false;
      }
    };

    // Prevent accidental scroll only while visitor actively drags/touches sculpture
    const onTouchMove = (e: TouchEvent) => {
      if (isDragging && e.cancelable) {
        e.preventDefault();
      }
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLostRef.current = true;
      setContextLost(true);
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const onContextRestored = () => {
      contextLostRef.current = false;
      setContextLost(false);
      scheduleLoop();
    };

    canvas.addEventListener('pointerenter', onPointerEnter);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);
    canvas.addEventListener('pointerleave', onPointerLeave);
    canvas.addEventListener('touchmove', onTouchMove, { passive: false });
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    const resize = () => {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      const dpr = applyPixelRatio();
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      uniforms.uPixelRatio.value = dpr;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);

    const io = new IntersectionObserver(
      (entries) => {
        inViewport = entries[0]?.isIntersecting ?? true;
        if (inViewport) scheduleLoop();
      },
      { threshold: 0.01 },
    );
    io.observe(container);

    const renderFrame = (nowMs: number) => {
      if (disposed) return;

      const shouldRun =
        visibleRef.current &&
        inViewport &&
        document.visibilityState !== 'hidden' &&
        !contextLostRef.current;

      if (!shouldRun) {
        rafId = null;
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastFrameMs) / 1000));
      lastFrameMs = nowMs;

      const isReduced = reducedMotionRef.current;
      if (!isReduced) {
        elapsedSec += dt;
      }

      const cycle = evaluateChoreographyCycle(elapsedSec, isReduced);
      uniforms.uTime.value = elapsedSec;
      uniforms.uShellReveal.value = cycle.shellReveal;
      uniforms.uMotionScale.value = isReduced ? 0 : 1;
      focalUniforms.uPulse.value = cycle.flowPulse;

      // Damped click/touch orbit return gently toward default orientation after release
      if (!isDragging) {
        const decay = 1 - Math.exp(-dt * 1.45);
        targetYaw += (0 - targetYaw) * decay;
        targetPitch += (0 - targetPitch) * decay;
      }

      const rotLerp = 1 - Math.exp(-dt * (isDragging ? 14 : 6.5));
      currentYaw += (targetYaw - currentYaw) * rotLerp;
      currentPitch += (targetPitch - currentPitch) * rotLerp;

      // Subtle cursor orientation bias when hovering
      const hoverYaw =
        isPointerInside && !isReduced ? ndcPointer.x * 0.12 : 0;
      const hoverPitch =
        isPointerInside && !isReduced ? -ndcPointer.y * 0.07 : 0;

      rootGroup.rotation.y = currentYaw + cycle.idleYaw + hoverYaw;
      rootGroup.rotation.x = clamp(
        currentPitch + cycle.idlePitch + hoverPitch,
        -0.88,
        0.88,
      );

      // Smoothly advance camera distance through spatial pullback stages
      const camLerp = 1 - Math.exp(-dt * 5.0);
      camera.position.z += (cycle.cameraZ - camera.position.z) * camLerp;
      camera.position.y = Math.sin(elapsedSec * 0.31) * (isReduced ? 0 : 0.08);
      camera.lookAt(0, 0.06, 0);

      // Update view-aligned cursor interaction point in rootGroup local space
      const desiredStrength = isPointerInside && !isReduced ? 1 : 0;
      mouseStrength += (desiredStrength - mouseStrength) * (1 - Math.exp(-dt * 7.5));
      uniforms.uMouseActive.value = mouseStrength;

      if (mouseStrength > 0.01) {
        camera.getWorldDirection(cameraForward);
        interactionPlane.setFromNormalAndCoplanarPoint(
          cameraForward,
          planeCenter,
        );
        raycaster.setFromCamera(ndcPointer, camera);
        if (raycaster.ray.intersectPlane(interactionPlane, hitPoint)) {
          targetMouseLocal.copy(hitPoint);
          rootGroup.worldToLocal(targetMouseLocal);
        }
        const mLerp = 1 - Math.exp(-dt * 12.0);
        smoothedMouseLocal.lerp(targetMouseLocal, mLerp);
        uniforms.uMouseLocal.value.copy(smoothedMouseLocal);
      }

      // Billboard the subtle cross glare to face camera smoothly
      invRootQuat.copy(rootGroup.quaternion).invert();
      focalStar.quaternion.copy(camera.quaternion).premultiply(invRootQuat);

      renderer.render(scene, camera);
      rafId = window.requestAnimationFrame(renderFrame);
    };

    const scheduleLoop = () => {
      if (
        disposed ||
        rafId !== null ||
        !visibleRef.current ||
        !inViewport ||
        document.visibilityState === 'hidden' ||
        contextLostRef.current
      ) {
        return;
      }
      lastFrameMs = performance.now();
      rafId = window.requestAnimationFrame(renderFrame);
    };
    resumeLoopRef.current = scheduleLoop;

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        scheduleLoop();
      } else if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    // Draw initial crisp frame immediately & start animation loop if visible
    const initialCycle = evaluateChoreographyCycle(0, prefersReducedMotion);
    uniforms.uShellReveal.value = initialCycle.shellReveal;
    camera.position.z = initialCycle.cameraZ;
    renderer.render(scene, camera);
    scheduleLoop();

    return () => {
      disposed = true;
      resumeLoopRef.current = null;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      canvas.removeEventListener('pointerenter', onPointerEnter);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', endDrag);
      canvas.removeEventListener('pointercancel', endDrag);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      canvas.removeEventListener('touchmove', onTouchMove);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);

      geometry.dispose();
      particleMaterial.dispose();
      focalGeometry.dispose();
      focalMaterial.dispose();
      renderer.dispose();
      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
    };
  }, [prefersReducedMotion]);

  // Trigger render loop resume cleanly whenever section scrolls back into view
  useEffect(() => {
    if (isVisible) {
      resumeLoopRef.current?.();
    }
  }, [isVisible]);

  return (
    <div
      ref={containerRef}
      className="spaces-sculpture-mount"
      data-webgl-context={contextLost ? 'lost' : 'active'}
    />
  );
}
