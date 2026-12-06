import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { PointerOffset } from '../hooks/usePointerParallax';
import { smoothstep } from '../utils/math';
import type { WallDestination } from './WallPortalPage';

interface GallerySceneProps {
  pointerOffset: PointerOffset;
  isActive: boolean;
  prefersReducedMotion: boolean;
  scrollProgress: number;
  interactionEnabled: boolean;
  activePortalWall: WallDestination | null;
  portalProgress: number;
  onSelectWall?: (wall: WallDestination) => void;
  onReady?: () => void;
}

/**
 * Generates the gallery's centered framed display texture featuring
 * the bold BTW7N studio wordmark integrated onto a softly lit physical screen.
 */
function createScreenBrandTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 720;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Matte studio screen surface with subtle warm-grey architectural falloff
    const bgGrad = ctx.createRadialGradient(640, 340, 60, 640, 360, 740);
    bgGrad.addColorStop(0, '#efeeeb');
    bgGrad.addColorStop(0.65, '#dcdbd7');
    bgGrad.addColorStop(1, '#c5c4c0');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 1280, 720);

    // Subtle soft screen vignette near frame inner recess
    const vig = ctx.createRadialGradient(640, 360, 260, 640, 360, 760);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.16)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, 1280, 720);

    // Centered bold BTW7N mark rendered directly onto the screen surface
    ctx.fillStyle = '#121214';
    ctx.font = '600 132px "Inter", "Helvetica Neue", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('BTW7N', 640, 362);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/**
 * Generates an architectural wall-wash texture with monumental supergraphic
 * typography rendered directly into the 3D wall surface perspective.
 */
function createWallTypographyTexture(
  label: 'CREATE' | 'EXPERIENCES',
  side: 'left' | 'right',
): THREE.CanvasTexture {
  const W = 4096;
  const H = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Smooth dark ceiling shadow to luminous gallery wall gradient
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#09090b');
    grad.addColorStop(0.24, '#1b1b1f');
    grad.addColorStop(0.52, '#646569');
    grad.addColorStop(0.84, '#b8b9bd');
    grad.addColorStop(1, '#cecfd2');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Visible corridor wall window: z in [-14.2, -3.2], y in [0.42, 4.05]
    const uStart = side === 'left' ? 0.469 : 0.108;
    const uEnd = side === 'left' ? 0.892 : 0.531;
    const vTop = 0.467;
    const vBottom = 0.945;

    const boxX = uStart * W;
    const boxW = (uEnd - uStart) * W;
    const boxY = vTop * H;
    const boxH = (vBottom - vTop) * H;

    const baseFontPx = 360;
    ctx.font = `700 ${baseFontPx}px "Inter", "Helvetica Neue", Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const metrics = ctx.measureText(label);
    const measuredHeight =
      (metrics.actualBoundingBoxAscent || baseFontPx * 0.72) +
      (metrics.actualBoundingBoxDescent || 0);
    const scaleX = (boxW * 0.95) / Math.max(1, metrics.width);
    const scaleY = (boxH * 0.9) / Math.max(1, measuredHeight);

    ctx.save();
    ctx.translate(boxX + boxW / 2, boxY + boxH / 2);
    ctx.scale(scaleX, scaleY);
    ctx.fillStyle = 'rgba(11, 11, 13, 0.88)';
    ctx.fillText(label, 0, 0);
    ctx.restore();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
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
  texture.repeat.set(4, 11);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function GalleryScene({
  pointerOffset,
  isActive,
  prefersReducedMotion,
  scrollProgress,
  interactionEnabled,
  activePortalWall,
  portalProgress,
  onSelectWall,
  onReady,
}: GallerySceneProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const pointerRef = useRef(pointerOffset);
  const scrollRef = useRef(scrollProgress);
  const isActiveRef = useRef(isActive);
  const interactionEnabledRef = useRef(interactionEnabled);
  const activePortalWallRef = useRef(activePortalWall);
  const portalProgressRef = useRef(portalProgress);
  const raycastHoverRef = useRef<WallDestination | null>(null);
  const onSelectWallRef = useRef(onSelectWall);
  const onReadyRef = useRef(onReady);
  const startLoopRef = useRef<(() => void) | null>(null);
  const renderFrameRef = useRef<(() => void) | null>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  pointerRef.current = pointerOffset;
  scrollRef.current = scrollProgress;
  isActiveRef.current = isActive;
  interactionEnabledRef.current = interactionEnabled;
  activePortalWallRef.current = activePortalWall;
  portalProgressRef.current = portalProgress;
  onSelectWallRef.current = onSelectWall;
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
    renderer.domElement.style.touchAction = 'pan-y';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#060607');
    scene.fog = new THREE.Fog('#060607', 14, 29);

    const camera = new THREE.PerspectiveCamera(48, initW / initH, 0.1, 48);

    const disposables: Array<{ dispose: () => void }> = [];
    const track = <T extends { dispose: () => void }>(item: T): T => {
      disposables.push(item);
      return item;
    };

    // --- Architectural Gallery Corridor ---
    const corridorWidth = 8.4;
    const corridorHeight = 7.6;
    const corridorDepth = 26;
    const centerZ = -4;

    // 1. Reflective Dark Stone Tile Floor
    const reflectorGeo = track(new THREE.PlaneGeometry(corridorWidth, corridorDepth));
    const reflector = new Reflector(reflectorGeo, {
      clipBias: 0.003,
      textureWidth: Math.min(initW, 1024),
      textureHeight: Math.min(initH, 1024),
      color: 0x2a2a2d,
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
        opacity: 0.86,
        roughness: 0.42,
        metalness: 0.14,
      }),
    );
    const floorOverlay = new THREE.Mesh(floorOverlayGeo, floorOverlayMat);
    floorOverlay.rotation.x = -Math.PI / 2;
    floorOverlay.position.set(0, 0.003, centerZ);
    floorOverlay.receiveShadow = true;
    scene.add(floorOverlay);

    // 2. Crisp glowing white floor perimeter strips (separate mats for wall hover accent)
    const stripGeo = track(new THREE.BoxGeometry(0.032, 0.016, corridorDepth));
    const leftStripMat = track(new THREE.MeshBasicMaterial({ color: 0xf5f5f3 }));
    const rightStripMat = track(new THREE.MeshBasicMaterial({ color: 0xf5f5f3 }));
    const leftStrip = new THREE.Mesh(stripGeo, leftStripMat);
    leftStrip.position.set(-corridorWidth / 2 + 0.04, 0.012, centerZ);
    scene.add(leftStrip);

    const rightStrip = new THREE.Mesh(stripGeo, rightStripMat);
    rightStrip.position.set(corridorWidth / 2 - 0.04, 0.012, centerZ);
    scene.add(rightStrip);

    // 3. Smooth Linear-Washed Interactive Side Walls with Monumental Wall Typography
    // LEFT WALL = CREATE | RIGHT WALL = EXPERIENCES
    const leftWallTex = track(createWallTypographyTexture('CREATE', 'left'));
    const rightWallTex = track(createWallTypographyTexture('EXPERIENCES', 'right'));
    const wallGeo = track(new THREE.PlaneGeometry(corridorDepth, corridorHeight));

    const leftWallMat = track(
      new THREE.MeshStandardMaterial({
        map: leftWallTex,
        color: 0xd8d8d6,
        emissive: new THREE.Color(0xffffff),
        emissiveMap: leftWallTex,
        emissiveIntensity: 0,
        roughness: 0.92,
        metalness: 0.02,
      }),
    );

    const rightWallMat = track(
      new THREE.MeshStandardMaterial({
        map: rightWallTex,
        color: 0xd8d8d6,
        emissive: new THREE.Color(0xffffff),
        emissiveMap: rightWallTex,
        emissiveIntensity: 0,
        roughness: 0.92,
        metalness: 0.02,
      }),
    );

    const leftWall = new THREE.Mesh(wallGeo, leftWallMat);
    leftWall.rotation.y = Math.PI / 2;
    leftWall.position.set(-corridorWidth / 2, corridorHeight / 2, centerZ);
    leftWall.receiveShadow = true;
    leftWall.userData.wallDestination = 'create';
    scene.add(leftWall);

    const rightWall = new THREE.Mesh(wallGeo, rightWallMat);
    rightWall.rotation.y = -Math.PI / 2;
    rightWall.position.set(corridorWidth / 2, corridorHeight / 2, centerZ);
    rightWall.receiveShadow = true;
    rightWall.userData.wallDestination = 'experiences';
    scene.add(rightWall);

    const ceilingGeo = track(new THREE.PlaneGeometry(corridorWidth, corridorDepth));
    const darkMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x060608,
        roughness: 0.96,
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

    // 4. Framed Screen at Far End with Centered BTW7N Surface Display
    const frameGroup = new THREE.Group();
    frameGroup.position.set(0, 1.92, -13.95);

    const frameOuterGeo = track(new THREE.BoxGeometry(5.65, 3.45, 0.22));
    const frameOuterMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xe6e6e4,
        roughness: 0.52,
        metalness: 0.04,
      }),
    );
    const frameOuter = new THREE.Mesh(frameOuterGeo, frameOuterMat);
    frameGroup.add(frameOuter);

    const screenTexture = track(createScreenBrandTexture());
    const screenGeo = track(new THREE.PlaneGeometry(5.22, 3.04));
    const screenMat = track(
      new THREE.MeshStandardMaterial({
        map: screenTexture,
        roughness: 0.58,
        emissive: new THREE.Color('#ffffff'),
        emissiveMap: screenTexture,
        emissiveIntensity: 0.36,
      }),
    );
    const screenPlane = new THREE.Mesh(screenGeo, screenMat);
    screenPlane.position.z = 0.115;
    frameGroup.add(screenPlane);
    scene.add(frameGroup);

    // 5. Suspended Mechanical Crossbar, Long Drop Rod & Projector Body (z = -4.8)
    const rigZ = -4.8;
    const crossbarY = 5.45;
    const rigGroup = new THREE.Group();
    const blackMetalMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x16161a,
        roughness: 0.38,
        metalness: 0.52,
      }),
    );
    const darkHardwareMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x26262b,
        roughness: 0.35,
        metalness: 0.65,
      }),
    );

    // Wall-to-wall structural crossbar rail & wall mounting plates
    const crossbarGeo = track(new THREE.BoxGeometry(corridorWidth, 0.056, 0.056));
    const crossbar = new THREE.Mesh(crossbarGeo, blackMetalMat);
    crossbar.position.set(0, crossbarY, rigZ);
    rigGroup.add(crossbar);

    const wallBracketGeo = track(new THREE.BoxGeometry(0.08, 0.22, 0.22));
    for (const side of [-1, 1]) {
      const bracket = new THREE.Mesh(wallBracketGeo, darkHardwareMat);
      bracket.position.set(side * (corridorWidth / 2 - 0.04), crossbarY, rigZ);
      rigGroup.add(bracket);
    }

    // Twin ceiling hanger stanchions tying crossbar to dark ceiling
    const hangerHeight = corridorHeight - crossbarY;
    const hangerGeo = track(new THREE.CylinderGeometry(0.018, 0.018, hangerHeight, 10));
    for (const hx of [-2.4, 2.4]) {
      const hanger = new THREE.Mesh(hangerGeo, blackMetalMat);
      hanger.position.set(hx, crossbarY + hangerHeight / 2, rigZ);
      rigGroup.add(hanger);
    }

    // Central saddle clamp collar around the crossbar
    const clampGeo = track(new THREE.BoxGeometry(0.15, 0.11, 0.15));
    const clamp = new THREE.Mesh(clampGeo, darkHardwareMat);
    clamp.position.set(0, crossbarY, rigZ);
    rigGroup.add(clamp);

    // Long slender suspension rod descending cleanly to projector gimbal
    const rodLength = 2.34;
    const rodGeo = track(new THREE.CylinderGeometry(0.026, 0.026, rodLength, 16));
    const rod = new THREE.Mesh(rodGeo, blackMetalMat);
    rod.position.set(0, crossbarY - rodLength / 2, rigZ);
    rigGroup.add(rod);

    // Lower collar flange & U-shaped yoke bracket cradling projector chassis
    const lowerFlangeGeo = track(new THREE.CylinderGeometry(0.055, 0.055, 0.06, 16));
    const lowerFlange = new THREE.Mesh(lowerFlangeGeo, darkHardwareMat);
    lowerFlange.position.set(0, 3.1, rigZ);
    rigGroup.add(lowerFlange);

    const yokeBridgeGeo = track(new THREE.BoxGeometry(0.46, 0.036, 0.08));
    const yokeBridge = new THREE.Mesh(yokeBridgeGeo, darkHardwareMat);
    yokeBridge.position.set(0, 3.06, rigZ);
    rigGroup.add(yokeBridge);

    const yokeArmGeo = track(new THREE.BoxGeometry(0.032, 0.22, 0.07));
    for (const side of [-1, 1]) {
      const yokeArm = new THREE.Mesh(yokeArmGeo, darkHardwareMat);
      yokeArm.position.set(side * 0.214, 2.96, rigZ);
      rigGroup.add(yokeArm);
    }

    // Projector body, front optical bezel, barrel lens & rear vent louver
    const projGeo = track(new THREE.BoxGeometry(0.4, 0.16, 0.5));
    const projector = new THREE.Mesh(projGeo, blackMetalMat);
    projector.position.set(0, 2.86, rigZ);
    rigGroup.add(projector);

    const frontBezelGeo = track(new THREE.BoxGeometry(0.36, 0.12, 0.03));
    const frontBezel = new THREE.Mesh(frontBezelGeo, darkHardwareMat);
    frontBezel.position.set(0, 2.86, rigZ - 0.255);
    rigGroup.add(frontBezel);

    const barrelGeo = track(new THREE.CylinderGeometry(0.054, 0.062, 0.07, 20));
    const barrel = new THREE.Mesh(barrelGeo, darkHardwareMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 2.86, rigZ - 0.29);
    rigGroup.add(barrel);

    const opticGlassGeo = track(new THREE.CircleGeometry(0.042, 18));
    const opticGlassMat = track(
      new THREE.MeshBasicMaterial({ color: 0x263142 }),
    );
    const opticGlass = new THREE.Mesh(opticGlassGeo, opticGlassMat);
    opticGlass.rotation.y = Math.PI;
    opticGlass.position.set(0, 2.86, rigZ - 0.326);
    rigGroup.add(opticGlass);

    const indicatorGeo = track(new THREE.BoxGeometry(0.032, 0.014, 0.014));
    const indicatorMat = track(new THREE.MeshBasicMaterial({ color: 0xb85442 }));
    const indicator = new THREE.Mesh(indicatorGeo, indicatorMat);
    indicator.position.set(0.11, 2.81, rigZ + 0.255);
    rigGroup.add(indicator);
    scene.add(rigGroup);

    // 6. Six Concrete Cylindrical Floor Stools
    const stoolGeo = track(new THREE.CylinderGeometry(0.34, 0.34, 0.46, 28));
    const stoolSideMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x5c5d61,
        roughness: 0.85,
        metalness: 0.05,
      }),
    );
    const stoolTopMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x9e9fa3,
        roughness: 0.72,
        metalness: 0.05,
      }),
    );
    const shadowGeo = track(new THREE.CircleGeometry(0.46, 24));
    const shadowMat = track(
      new THREE.MeshBasicMaterial({
        color: 0x030304,
        transparent: true,
        opacity: 0.58,
      }),
    );

    const stoolCoords: Array<[number, number]> = [
      [-2.05, -6.9],
      [1.12, -6.95],
      [1.88, -6.85],
      [-0.58, -4.15],
      [-1.45, -10.1],
      [1.75, -10.3],
    ];

    const stoolGroup = new THREE.Group();
    scene.add(stoolGroup);

    for (const [sx, sz] of stoolCoords) {
      const stool = new THREE.Mesh(stoolGeo, [stoolSideMat, stoolTopMat, stoolSideMat]);
      stool.position.set(sx, 0.23, sz);
      stool.castShadow = true;
      stool.receiveShadow = true;
      stoolGroup.add(stool);

      const contact = new THREE.Mesh(shadowGeo, shadowMat);
      contact.rotation.x = -Math.PI / 2;
      contact.position.set(sx, 0.006, sz);
      stoolGroup.add(contact);
    }

    // --- Gallery Lighting (Smooth Architectural Wash + Overhead Rig Key) ---
    const ambient = new THREE.AmbientLight(0xffffff, 0.32);
    scene.add(ambient);

    const rigKeyLight = new THREE.DirectionalLight(0xf6f6f4, 1.35);
    rigKeyLight.position.set(0.6, 6.8, -1.5);
    rigKeyLight.target.position.set(0, 1.2, -7.2);
    scene.add(rigKeyLight);
    scene.add(rigKeyLight.target);

    const wallFillZ = [-2.5, -7.5, -12.0];
    for (const wz of wallFillZ) {
      const floorLinearFill = new THREE.PointLight(0xe4e4e8, 3.2, 13, 1.3);
      floorLinearFill.position.set(0, 1.35, wz);
      scene.add(floorLinearFill);
    }

    const artSpot = new THREE.SpotLight(0xfffaf6, 18, 15, Math.PI * 0.36, 0.78, 1.1);
    artSpot.position.set(0, 5.1, -9.2);
    artSpot.target.position.set(0, 1.92, -13.95);
    scene.add(artSpot);
    scene.add(artSpot.target);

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

    // 3D Raycasting on Left/Right Walls (occluded cleanly by screen, rig & stools)
    const raycaster = new THREE.Raycaster();
    const ndcPointer = new THREE.Vector2();
    const raycastTargets: THREE.Object3D[] = [
      leftWall,
      rightWall,
      frameGroup,
      rigGroup,
      stoolGroup,
    ];

    const pickWallAtEvent = (clientX: number, clientY: number): WallDestination | null => {
      if (!interactionEnabledRef.current) return null;
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;

      ndcPointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      ndcPointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndcPointer, camera);

      const hits = raycaster.intersectObjects(raycastTargets, true);
      if (hits.length === 0) return null;

      // Closest hit determines whether visitor is pointing at an exposed wall
      const firstHit = hits[0].object;
      const dest = firstHit.userData.wallDestination as WallDestination | undefined;
      return dest === 'experiences' || dest === 'create' ? dest : null;
    };

    let downPos: { x: number; y: number; wall: WallDestination | null } | null = null;

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const hitWall = pickWallAtEvent(e.clientX, e.clientY);
      renderer.domElement.style.cursor = hitWall ? 'pointer' : '';
      raycastHoverRef.current = hitWall;
    };

    const handlePointerLeave = () => {
      raycastHoverRef.current = null;
      renderer.domElement.style.cursor = '';
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (!interactionEnabledRef.current) return;
      const hitWall = pickWallAtEvent(e.clientX, e.clientY);
      downPos = { x: e.clientX, y: e.clientY, wall: hitWall };
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (!downPos || !interactionEnabledRef.current) {
        downPos = null;
        return;
      }
      const dx = e.clientX - downPos.x;
      const dy = e.clientY - downPos.y;
      const moved = Math.hypot(dx, dy);
      const releaseWall = pickWallAtEvent(e.clientX, e.clientY);
      if (moved < 9 && releaseWall && releaseWall === downPos.wall) {
        onSelectWallRef.current?.(releaseWall);
      }
      downPos = null;
    };

    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerleave', handlePointerLeave);
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    // Scroll-driven camera descent + smooth camera-into-wall portal transition
    let rafId: number | null = null;
    let currentCamX = 0;
    let currentLookX = 0;
    let leftIntensity = 0;
    let rightIntensity = 0;

    const baseWallColor = new THREE.Color(0xd8d8d6);
    const hoverWallColor = new THREE.Color(0xf2f2f0);
    const dimmedWallColor = new THREE.Color(0xaeadac);
    const portalDeepColor = new THREE.Color(0x09090b);

    const render = () => {
      const s = scrollRef.current;
      const descentT = prefersReducedMotion ? 1 : smoothstep(0.0, 0.36, s);

      // Gentle continuation push as gallery lifts to reveal black Belief panel
      const scrollPush = prefersReducedMotion ? 0 : smoothstep(0.36, 0.62, s);

      const portalWall = activePortalWallRef.current;
      const portalT = portalWall ? smoothstep(0, 1, portalProgressRef.current) : 0;

      const targetCamX =
        prefersReducedMotion || portalT > 0.01 ? 0 : pointerRef.current.x * 0.28;
      const targetLookX =
        prefersReducedMotion || portalT > 0.01 ? 0 : pointerRef.current.x * 0.14;
      currentCamX += (targetCamX - currentCamX) * 0.08;
      currentLookX += (targetLookX - currentLookX) * 0.08;

      // Overhead tilt (VIDEO 2 00:00) -> centered corridor eye-level (VIDEO 2 00:09)
      const baseCamY = 6.85 + (1.58 - 6.85) * descentT - scrollPush * 0.16;
      const baseCamZ = -2.5 + (3.8 - -2.5) * descentT - scrollPush * 0.65;
      const baseLookY = -0.2 + (1.72 - -0.2) * descentT;
      const baseLookZ = -9.2 + (-13.95 - -9.2) * descentT;

      if (portalWall && portalT > 0.001) {
        // Left Wall = Create (dir = -1), Right Wall = Experiences (dir = +1)
        const dir = portalWall === 'experiences' ? 1 : -1;
        const moveT = smoothstep(0, 0.85, portalT);
        const camX = currentCamX + (dir * 3.92 - currentCamX) * moveT;
        const camY = baseCamY + (1.85 - baseCamY) * moveT;
        const camZ = baseCamZ + (-4.8 - baseCamZ) * moveT;
        const lookX = currentLookX + (dir * 12.0 - currentLookX) * moveT;
        const lookY = baseLookY + (1.92 - baseLookY) * moveT;
        const lookZ = baseLookZ + (-5.6 - baseLookZ) * moveT;

        const targetFov = 48 + 10 * moveT;
        if (Math.abs(camera.fov - targetFov) > 0.05) {
          camera.fov = targetFov;
          camera.updateProjectionMatrix();
        }
        camera.position.set(camX, camY, camZ);
        camera.lookAt(lookX, lookY, lookZ);
      } else {
        if (Math.abs(camera.fov - 48) > 0.05) {
          camera.fov = 48;
          camera.updateProjectionMatrix();
        }
        camera.position.set(currentCamX, baseCamY, baseCamZ);
        camera.lookAt(currentLookX, baseLookY, baseLookZ);
      }

      // Synchronized wall hover feedback & portal transformation
      const activeHover =
        portalWall ?? (interactionEnabledRef.current ? raycastHoverRef.current : null);

      const targetLeft = activeHover === 'create' ? 1 : 0;
      const targetRight = activeHover === 'experiences' ? 1 : 0;
      leftIntensity += (targetLeft - leftIntensity) * (prefersReducedMotion ? 1 : 0.14);
      rightIntensity += (targetRight - rightIntensity) * (prefersReducedMotion ? 1 : 0.14);

      leftWallMat.color.copy(baseWallColor);
      rightWallMat.color.copy(baseWallColor);

      if (leftIntensity > 0.01) {
        leftWallMat.color.lerp(hoverWallColor, leftIntensity);
        rightWallMat.color.lerp(dimmedWallColor, leftIntensity * 0.72);
      } else if (rightIntensity > 0.01) {
        rightWallMat.color.lerp(hoverWallColor, rightIntensity);
        leftWallMat.color.lerp(dimmedWallColor, rightIntensity * 0.72);
      }

      leftWallMat.emissiveIntensity = leftIntensity * 0.095;
      rightWallMat.emissiveIntensity = rightIntensity * 0.095;
      leftStripMat.color.setHex(leftIntensity > 0.25 ? 0xffffff : 0xededeb);
      rightStripMat.color.setHex(rightIntensity > 0.25 ? 0xffffff : 0xededeb);

      // Deepen chosen wall face into destination canvas as camera crosses threshold
      if (portalWall && portalT > 0.36) {
        const wallDarkT = smoothstep(0.36, 0.9, portalT);
        const targetMat = portalWall === 'create' ? leftWallMat : rightWallMat;
        targetMat.color.lerp(portalDeepColor, wallDarkT);
        targetMat.emissiveIntensity *= 1 - wallDarkT;
      }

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
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerleave', handlePointerLeave);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);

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
  }, [
    isActive,
    prefersReducedMotion,
    scrollProgress,
    portalProgress,
    activePortalWall,
    interactionEnabled,
  ]);

  if (webglUnavailable) {
    return <div className="gallery-fallback" aria-hidden="true" />;
  }

  return <div ref={mountRef} className="gallery-canvas-mount" aria-hidden="true" />;
}
