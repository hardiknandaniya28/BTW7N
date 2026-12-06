import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { PointerOffset } from '../hooks/usePointerParallax';
import { smoothstep } from '../utils/math';

interface GallerySceneProps {
  pointerOffset: PointerOffset;
  isActive: boolean;
  prefersReducedMotion: boolean;
  scrollProgress: number;
  entranceProgress: number;
  onReady?: () => void;
}

/**
 * Generates a high-resolution procedural botanical pink rose painting
 * on a soft studio gallery canvas, matching the framed artwork at the corridor end.
 */
function createPinkRoseTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 640;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Soft off-white / light grey gallery studio background
    const bgGrad = ctx.createRadialGradient(512, 300, 40, 512, 320, 580);
    bgGrad.addColorStop(0, '#e6e5e3');
    bgGrad.addColorStop(0.65, '#dad9d7');
    bgGrad.addColorStop(1, '#c4c3c1');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 1024, 640);

    // Subtle stem & dark foliage descending cleanly
    ctx.save();
    ctx.strokeStyle = '#263326';
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(510, 355);
    ctx.quadraticCurveTo(504, 490, 516, 640);
    ctx.stroke();

    // Soft muted leaves
    ctx.fillStyle = 'rgba(42, 56, 40, 0.72)';
    ctx.beginPath();
    ctx.ellipse(455, 480, 56, 22, -0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(566, 520, 52, 20, 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Layered concentric rose petals from outer pale blush to deep crimson core
    const cx = 512;
    const cy = 285;
    const rings = [
      { count: 9, radiusX: 118, radiusY: 84, dist: 92, colorA: '#e79ab3', colorB: '#c8537b' },
      { count: 8, radiusX: 96, radiusY: 72, dist: 64, colorA: '#de7194', colorB: '#b12f5c' },
      { count: 7, radiusX: 74, radiusY: 56, dist: 42, colorA: '#cf4874', colorB: '#8e1940' },
      { count: 6, radiusX: 50, radiusY: 40, dist: 22, colorA: '#b82956', colorB: '#6c0d2c' },
      { count: 5, radiusX: 28, radiusY: 22, dist: 8, colorA: '#8f133b', colorB: '#47061b' },
    ];

    rings.forEach((ring, rIdx) => {
      for (let i = 0; i < ring.count; i++) {
        const angle =
          (i / ring.count) * Math.PI * 2 + rIdx * 0.45 + Math.sin(i * 2.1 + rIdx) * 0.14;
        const px = cx + Math.cos(angle) * ring.dist;
        const py = cy + Math.sin(angle) * ring.dist * 0.78;

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(angle + Math.PI * 0.5);

        const grad = ctx.createRadialGradient(0, -ring.radiusY * 0.25, 6, 0, 0, ring.radiusX);
        grad.addColorStop(0, ring.colorA);
        grad.addColorStop(0.7, ring.colorB);
        grad.addColorStop(1, 'rgba(92, 10, 38, 0.85)');

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(0, ring.radiusY * 0.45);
        ctx.bezierCurveTo(
          -ring.radiusX,
          ring.radiusY * 0.2,
          -ring.radiusX * 0.9,
          -ring.radiusY,
          0,
          -ring.radiusY * 0.85,
        );
        ctx.bezierCurveTo(
          ring.radiusX * 0.9,
          -ring.radiusY,
          ring.radiusX,
          ring.radiusY * 0.2,
          0,
          ring.radiusY * 0.45,
        );
        ctx.closePath();
        ctx.fill();

        // Delicate bright rim on outer petal edge
        ctx.strokeStyle = 'rgba(255, 224, 234, 0.28)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.restore();
      }
    });

    // Subtle soft studio vignette around artwork edge
    const vig = ctx.createRadialGradient(512, 320, 180, 512, 320, 620);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.22)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, 1024, 640);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/**
 * Generates a subtle dark charcoal architectural stone tile grid texture
 * with fine seams, semi-transparent so the underlying Reflector shows through.
 */
function createFloorTileTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#141416';
    ctx.fillRect(0, 0, 512, 512);

    // Fine mineral speckle
    for (let i = 0; i < 2400; i++) {
      const x = (i * 73) % 512;
      const y = (i * 197) % 512;
      const shade = 18 + (i % 16);
      ctx.fillStyle = `rgb(${shade},${shade},${shade + 2})`;
      ctx.fillRect(x, y, 2, 2);
    }

    // Tile seam lines
    ctx.strokeStyle = '#070708';
    ctx.lineWidth = 3;
    ctx.strokeRect(1.5, 1.5, 509, 509);
    ctx.beginPath();
    ctx.moveTo(256, 0);
    ctx.lineTo(256, 512);
    ctx.moveTo(0, 256);
    ctx.lineTo(512, 256);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 8);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function GalleryScene({
  pointerOffset,
  isActive,
  prefersReducedMotion,
  scrollProgress,
  entranceProgress,
  onReady,
}: GallerySceneProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const pointerRef = useRef(pointerOffset);
  const scrollRef = useRef(scrollProgress);
  const entranceRef = useRef(entranceProgress);
  const isActiveRef = useRef(isActive);
  const onReadyRef = useRef(onReady);
  const startLoopRef = useRef<(() => void) | null>(null);
  const renderFrameRef = useRef<(() => void) | null>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  pointerRef.current = pointerOffset;
  scrollRef.current = scrollProgress;
  entranceRef.current = entranceProgress;
  isActiveRef.current = isActive;
  onReadyRef.current = onReady;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;
    let disposed = false;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      const fallbackRaf = window.requestAnimationFrame(() => {
        if (!disposed) onReadyRef.current?.();
      });
      return () => {
        disposed = true;
        window.cancelAnimationFrame(fallbackRaf);
      };
    }

    const getSize = () => ({
      w: container.clientWidth || window.innerWidth,
      h: container.clientHeight || window.innerHeight,
    });

    const { w: initW, h: initH } = getSize();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(initW, initH);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#060607');
    scene.fog = new THREE.Fog('#060607', 11, 24);

    const camera = new THREE.PerspectiveCamera(46, initW / initH, 0.1, 45);

    const disposables: Array<{ dispose: () => void }> = [];
    const track = <T extends { dispose: () => void }>(item: T): T => {
      disposables.push(item);
      return item;
    };

    // --- Architectural Gallery Corridor ---
    const corridorWidth = 8.4;
    const corridorHeight = 5.5;
    const corridorDepth = 22;
    const centerZ = -5;

    // 1. Reflective Dark Stone Floor
    const reflectorGeo = track(new THREE.PlaneGeometry(corridorWidth, corridorDepth));
    const reflector = new Reflector(reflectorGeo, {
      clipBias: 0.003,
      textureWidth: Math.min(initW, 1024),
      textureHeight: Math.min(initH, 1024),
      color: 0x3a3a3d,
    });
    reflector.rotation.x = -Math.PI / 2;
    reflector.position.set(0, 0, centerZ);
    scene.add(reflector);

    const tileTexture = track(createFloorTileTexture());
    const floorOverlayGeo = track(new THREE.PlaneGeometry(corridorWidth, corridorDepth));
    const floorOverlayMat = track(
      new THREE.MeshStandardMaterial({
        map: tileTexture,
        transparent: true,
        opacity: 0.78,
        roughness: 0.36,
        metalness: 0.18,
      }),
    );
    const floorOverlay = new THREE.Mesh(floorOverlayGeo, floorOverlayMat);
    floorOverlay.rotation.x = -Math.PI / 2;
    floorOverlay.position.set(0, 0.003, centerZ);
    floorOverlay.receiveShadow = true;
    scene.add(floorOverlay);

    // 2. Crisp glowing white floor perimeter strips
    const stripGeo = track(new THREE.BoxGeometry(0.032, 0.015, corridorDepth));
    const stripMat = track(new THREE.MeshBasicMaterial({ color: 0xf4f4f2 }));
    const leftStrip = new THREE.Mesh(stripGeo, stripMat);
    leftStrip.position.set(-corridorWidth / 2 + 0.04, 0.012, centerZ);
    scene.add(leftStrip);

    const rightStrip = new THREE.Mesh(stripGeo, stripMat);
    rightStrip.position.set(corridorWidth / 2 - 0.04, 0.012, centerZ);
    scene.add(rightStrip);

    // 3. Illuminated White Gallery Side Walls & Dark Ceiling / Back Wall
    const wallGeo = track(new THREE.PlaneGeometry(corridorDepth, corridorHeight));
    const wallMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xd0d0ce,
        roughness: 0.9,
        metalness: 0.02,
      }),
    );

    const leftWall = new THREE.Mesh(wallGeo, wallMat);
    leftWall.rotation.y = Math.PI / 2;
    leftWall.position.set(-corridorWidth / 2, corridorHeight / 2, centerZ);
    leftWall.receiveShadow = true;
    scene.add(leftWall);

    const rightWall = new THREE.Mesh(wallGeo, wallMat);
    rightWall.rotation.y = -Math.PI / 2;
    rightWall.position.set(corridorWidth / 2, corridorHeight / 2, centerZ);
    rightWall.receiveShadow = true;
    scene.add(rightWall);

    const ceilingGeo = track(new THREE.PlaneGeometry(corridorWidth, corridorDepth));
    const darkMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x070708,
        roughness: 0.95,
      }),
    );
    const ceiling = new THREE.Mesh(ceilingGeo, darkMat);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, corridorHeight, centerZ);
    scene.add(ceiling);

    const backWallGeo = track(new THREE.PlaneGeometry(corridorWidth, corridorHeight));
    const backWall = new THREE.Mesh(backWallGeo, darkMat);
    backWall.position.set(0, corridorHeight / 2, -15.2);
    scene.add(backWall);

    // 4. Framed Pink Rose Artwork at the Far End
    const frameGroup = new THREE.Group();
    frameGroup.position.set(0, 1.85, -13.95);

    const frameOuterGeo = track(new THREE.BoxGeometry(5.65, 3.45, 0.2));
    const frameOuterMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xe6e6e4,
        roughness: 0.52,
        metalness: 0.04,
      }),
    );
    const frameOuter = new THREE.Mesh(frameOuterGeo, frameOuterMat);
    frameGroup.add(frameOuter);

    const roseTexture = track(createPinkRoseTexture());
    const artGeo = track(new THREE.PlaneGeometry(5.22, 3.04));
    const artMat = track(
      new THREE.MeshStandardMaterial({
        map: roseTexture,
        roughness: 0.65,
        emissive: new THREE.Color('#ffffff'),
        emissiveMap: roseTexture,
        emissiveIntensity: 0.34,
      }),
    );
    const artPlane = new THREE.Mesh(artGeo, artMat);
    artPlane.position.z = 0.105;
    frameGroup.add(artPlane);
    scene.add(frameGroup);

    // 5. Suspended Vertical Black Rig & Ceiling Projector
    const rigGroup = new THREE.Group();
    const blackMetalMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x101012,
        roughness: 0.42,
        metalness: 0.35,
      }),
    );

    const crossbarGeo = track(new THREE.BoxGeometry(corridorWidth, 0.05, 0.05));
    const crossbar = new THREE.Mesh(crossbarGeo, blackMetalMat);
    crossbar.position.set(0, 4.72, -4.3);
    rigGroup.add(crossbar);

    const rodGeo = track(new THREE.CylinderGeometry(0.024, 0.024, 1.32, 12));
    const rod = new THREE.Mesh(rodGeo, blackMetalMat);
    rod.position.set(0, 4.06, -4.3);
    rigGroup.add(rod);

    const projGeo = track(new THREE.BoxGeometry(0.38, 0.16, 0.46));
    const projector = new THREE.Mesh(projGeo, blackMetalMat);
    projector.position.set(0, 3.36, -4.3);
    rigGroup.add(projector);

    const lensGeo = track(new THREE.BoxGeometry(0.14, 0.03, 0.04));
    const lensMat = track(new THREE.MeshBasicMaterial({ color: 0xb85442 }));
    const lens = new THREE.Mesh(lensGeo, lensMat);
    lens.position.set(0, 3.32, -4.54);
    rigGroup.add(lens);
    scene.add(rigGroup);

    // 6. Six Small Cylindrical Floor Stools
    const stoolGeo = track(new THREE.CylinderGeometry(0.3, 0.3, 0.48, 28));
    const stoolSideMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x454549,
        roughness: 0.85,
        metalness: 0.05,
      }),
    );
    const stoolTopMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x8d8d91,
        roughness: 0.72,
        metalness: 0.05,
      }),
    );
    const shadowGeo = track(new THREE.CircleGeometry(0.42, 24));
    const shadowMat = track(
      new THREE.MeshBasicMaterial({
        color: 0x030304,
        transparent: true,
        opacity: 0.55,
      }),
    );

    const stoolCoords: Array<[number, number]> = [
      [-1.72, -4.5],
      [-2.38, -7.2],
      [-1.32, -9.8],
      [1.76, -4.9],
      [1.18, -7.6],
      [1.92, -8.1],
    ];

    for (const [sx, sz] of stoolCoords) {
      const stool = new THREE.Mesh(stoolGeo, [stoolSideMat, stoolTopMat, stoolSideMat]);
      stool.position.set(sx, 0.24, sz);
      stool.castShadow = true;
      stool.receiveShadow = true;
      scene.add(stool);

      const contact = new THREE.Mesh(shadowGeo, shadowMat);
      contact.rotation.x = -Math.PI / 2;
      contact.position.set(sx, 0.006, sz);
      scene.add(contact);
    }

    // --- Gallery Lighting ---
    const ambient = new THREE.AmbientLight(0xffffff, 0.16);
    scene.add(ambient);

    const wallZPositions = [-2.2, -5.8, -9.4, -12.6];
    for (const wz of wallZPositions) {
      for (const side of [-1, 1]) {
        const spot = new THREE.SpotLight(0xffffff, 18, 12, Math.PI * 0.28, 0.82, 1.4);
        spot.position.set(side * 2.3, 4.9, wz);
        spot.target.position.set(side * 4.2, 2.2, wz);
        scene.add(spot);
        scene.add(spot.target);
      }
    }

    const artSpot = new THREE.SpotLight(0xfff8f4, 24, 14, Math.PI * 0.34, 0.75, 1.1);
    artSpot.position.set(0, 4.4, -9.8);
    artSpot.target.position.set(0, 1.9, -13.9);
    scene.add(artSpot);
    scene.add(artSpot.target);

    const floorBounce = new THREE.PointLight(0xdcdce2, 2.4, 14, 1.5);
    floorBounce.position.set(0, 2.2, -6.5);
    scene.add(floorBounce);

    const handleResize = () => {
      const { w, h } = getSize();
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(w, h);
      reflector.getRenderTarget().setSize(Math.min(w, 1024), Math.min(h, 1024));
      render();
    };
    window.addEventListener('resize', handleResize);

    // Camera sweeps overhead -> symmetrical corridor during auto entrance (0 -> 1),
    // then pushes subtly forward as visitor scrolls into black Belief panel
    let rafId: number | null = null;
    let currentCamX = 0;
    let currentLookX = 0;

    const render = () => {
      const introT = prefersReducedMotion ? 1 : smoothstep(0.02, 1, entranceRef.current);

      // Subtle scroll push enhances depth as gallery lifts into top bar
      const scrollPush = prefersReducedMotion ? 0 : smoothstep(0.02, 0.38, scrollRef.current);

      const targetCamX = prefersReducedMotion ? 0 : pointerRef.current.x * 0.28;
      const targetLookX = prefersReducedMotion ? 0 : pointerRef.current.x * 0.14;
      currentCamX += (targetCamX - currentCamX) * 0.08;
      currentLookX += (targetLookX - currentLookX) * 0.08;

      // Overhead tilt -> centered symmetrical corridor eye-level
      const camY = 3.92 + (1.72 - 3.92) * introT - scrollPush * 0.22;
      const camZ = 1.45 + (2.8 - 1.45) * introT - scrollPush * 0.8;
      const lookY = -0.85 + (1.68 - -0.85) * introT;
      const lookZ = -5.8 + (-13.95 - -5.8) * introT;

      camera.position.set(currentCamX, camY, camZ);
      camera.lookAt(currentLookX, lookY, lookZ);

      renderer.render(scene, camera);
    };

    renderFrameRef.current = render;
    render();

    const readyRafId = window.requestAnimationFrame(() => {
      if (!disposed) {
        onReadyRef.current?.();
      }
    });

    const startLoop = () => {
      if (rafId !== null || document.hidden || !isActiveRef.current || prefersReducedMotion) {
        return;
      }
      const loop = () => {
        if (document.hidden || !isActiveRef.current) {
          rafId = null;
          return;
        }
        render();
        rafId = window.requestAnimationFrame(loop);
      };
      rafId = window.requestAnimationFrame(loop);
    };
    startLoopRef.current = startLoop;

    const onVisibilityChange = () => {
      if (!document.hidden && isActiveRef.current && !prefersReducedMotion) {
        startLoop();
      }
    };

    if (isActiveRef.current && !prefersReducedMotion) {
      startLoop();
    }
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      disposed = true;
      startLoopRef.current = null;
      renderFrameRef.current = null;
      window.cancelAnimationFrame(readyRafId);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('visibilitychange', onVisibilityChange);

      for (const item of disposables) {
        item.dispose();
      }
      reflector.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [prefersReducedMotion]);

  useEffect(() => {
    renderFrameRef.current?.();
    if (isActive && !prefersReducedMotion && !document.hidden) {
      startLoopRef.current?.();
    }
  }, [isActive, prefersReducedMotion, scrollProgress, entranceProgress]);

  if (webglUnavailable) {
    return <div className="gallery-fallback" aria-hidden="true" />;
  }

  return <div ref={mountRef} className="gallery-canvas-mount" aria-hidden="true" />;
}
