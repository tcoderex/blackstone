import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CARD_BY_ID } from '../data/catalog';
import { AnimationEvent } from '../types/game';

interface Arena3DProps {
  boardImage: string;
  cardBackImage: string;
  vfxColorHex: string;
  playerDeckCount: number;
  enemyDeckCount: number;
  playerMana: number;
  playerMaxMana: number;
  animationEvents: AnimationEvent[];
  onAnimationsConsumed: () => void;
}

interface FlyingCardAnim {
  mesh: THREE.Group;
  elapsed: number;
  duration: number;
  start: THREE.Vector3;
  ctrl: THREE.Vector3;
  end: THREE.Vector3;
  startRot: THREE.Euler;
  endRot: THREE.Euler;
}

interface PortalAnim {
  group: THREE.Group;
  elapsed: number;
  duration: number;
  color: THREE.Color;
}

interface ParticleState {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  size: number;
  color: THREE.Color;
}

// Pre-allocated scratch math objects (zero GC in render loop)
const _v3A = new THREE.Vector3();
const _v3B = new THREE.Vector3();
const _v3C = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function Arena3D({
  boardImage,
  cardBackImage,
  vfxColorHex,
  playerDeckCount,
  enemyDeckCount,
  playerMana,
  playerMaxMana,
  animationEvents,
  onAnimationsConsumed,
}: Arena3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const propsRef = useRef({
    boardImage,
    cardBackImage,
    vfxColorHex,
    playerDeckCount,
    enemyDeckCount,
    playerMana,
    playerMaxMana,
    onAnimationsConsumed,
  });
  propsRef.current = {
    boardImage,
    cardBackImage,
    vfxColorHex,
    playerDeckCount,
    enemyDeckCount,
    playerMana,
    playerMaxMana,
    onAnimationsConsumed,
  };

  const sceneApiRef = useRef<{
    enqueueEvents: (evs: AnimationEvent[]) => void;
    updateTextures: (boardUrl: string, cardBackUrl: string) => void;
    updateDecksAndMana: (pDeck: number, eDeck: number, mana: number, maxMana: number) => void;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b0910);
    scene.fog = new THREE.FogExp2(0x0b0910, 0.022);

    // Studio PBR Environment
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Camera pitched dramatically over the 3D card table
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    const baseCamPos = new THREE.Vector3(0, 12.6, 4.4);
    const baseLookAt = new THREE.Vector3(0, 0, 0.25);
    camera.position.copy(baseCamPos);
    camera.lookAt(baseLookAt);

    // Lighting rig (warm tavern candlelight key + cool arcane fill + rim)
    const hemi = new THREE.HemisphereLight(0x7c8cff, 0x261710, 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffdfb0, 1.85);
    keyLight.position.set(-4, 14, 6);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -10;
      keyLight.shadow.camera.right = 10;
      keyLight.shadow.camera.top = 7;
      keyLight.shadow.camera.bottom = -7;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(0x9333ea, 2.2, 24);
    rimLight.position.set(6, 5, -4);
    scene.add(rimLight);

    // Procedural wood grain texture for surrounding tavern tabletop
    const woodCanvas = document.createElement('canvas');
    woodCanvas.width = 256;
    woodCanvas.height = 256;
    const wCtx = woodCanvas.getContext('2d')!;
    wCtx.fillStyle = '#241712';
    wCtx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 3) {
      wCtx.fillStyle = y % 6 === 0 ? 'rgba(65, 39, 24, 0.45)' : 'rgba(15, 9, 6, 0.35)';
      wCtx.fillRect(0, y, 256, 2);
    }
    const woodTex = new THREE.CanvasTexture(woodCanvas);
    woodTex.colorSpace = THREE.SRGBColorSpace;
    woodTex.wrapS = THREE.RepeatWrapping;
    woodTex.wrapT = THREE.RepeatWrapping;
    woodTex.repeat.set(6, 4);

    const tableMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(36, 24),
      new THREE.MeshStandardMaterial({
        map: woodTex,
        roughness: 0.78,
        metalness: 0.08,
      }),
    );
    tableMesh.rotation.x = -Math.PI / 2;
    tableMesh.position.y = -0.15;
    tableMesh.receiveShadow = true;
    scene.add(tableMesh);

    // Texture Loader with cache + seamless board socket cleaner
    const loader = new THREE.TextureLoader();
    const texCache = new Map<string, THREE.Texture>();
    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    function buildCleanBoardTexture(img: HTMLImageElement): THREE.CanvasTexture {
      const c = document.createElement('canvas');
      c.width = img.naturalWidth || 1331;
      c.height = img.naturalHeight || 736;
      const ctx = c.getContext('2d')!;
      ctx.drawImage(img, 0, 0, c.width, c.height);

      const W = c.width;
      const H = c.height;

      // Helper: clone a clean source patch from the board itself with soft edge feathering
      const clonePatch = (
        sx: number,
        sy: number,
        sw: number,
        sh: number,
        dx: number,
        dy: number,
        dw: number,
        dh: number,
        radius = 8,
      ) => {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(dx * W, dy * H, dw * W, dh * H, radius);
        ctx.clip();
        ctx.drawImage(
          img,
          sx * W,
          sy * H,
          sw * W,
          sh * H,
          dx * W,
          dy * H,
          dw * W,
          dh * H,
        );
        ctx.restore();
      };

      // Helper: paint recessed carved obsidian/bronze Hero arch socket (strictly inside stone arch)
      const paintHeroArchSocket = (cx: number, topY: number, w: number, h: number) => {
        const x = (cx - w / 2) * W;
        const y = topY * H;
        const pw = w * W;
        const ph = h * H;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(x, y + ph);
        ctx.lineTo(x, y + ph * 0.42);
        ctx.quadraticCurveTo(x, y, x + pw / 2, y);
        ctx.quadraticCurveTo(x + pw, y, x + pw, y + ph * 0.42);
        ctx.lineTo(x + pw, y + ph);
        ctx.closePath();

        const g = ctx.createRadialGradient(
          x + pw / 2,
          y + ph * 0.48,
          4,
          x + pw / 2,
          y + ph * 0.5,
          Math.max(pw, ph) * 0.65,
        );
        g.addColorStop(0, '#1a1322');
        g.addColorStop(0.78, '#110d17');
        g.addColorStop(1, '#261d18');
        ctx.fillStyle = g;
        ctx.fill();
        ctx.restore();
      };

      // Helper: paint recessed socket strictly inside the circular Hero Power wood ring
      const paintPowerSocket = (cx: number, cy: number, rx: number) => {
        const px = cx * W;
        const py = cy * H;
        const r = rx * W;
        ctx.save();
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        const g = ctx.createRadialGradient(px, py, 2, px, py, r);
        g.addColorStop(0, '#16111d');
        g.addColorStop(0.85, '#100c15');
        g.addColorStop(1, '#2b2019');
        ctx.fillStyle = g;
        ctx.fill();
        ctx.restore();
      };

      // 1. Top Hero Arch + Power Ring + small baked "30" & "2"
      paintHeroArchSocket(0.500, 0.095, 0.078, 0.168);
      paintPowerSocket(0.585, 0.210, 0.027);
      clonePatch(0.546, 0.118, 0.022, 0.044, 0.573, 0.128, 0.026, 0.048, 8);
      clonePatch(0.544, 0.232, 0.018, 0.036, 0.526, 0.232, 0.024, 0.042, 8);

      // 2. Bottom Hero Arch + Power Ring + small baked "30" & "2"
      paintHeroArchSocket(0.500, 0.668, 0.078, 0.168);
      paintPowerSocket(0.585, 0.768, 0.027);
      clonePatch(0.546, 0.684, 0.022, 0.044, 0.573, 0.688, 0.026, 0.048, 8);
      clonePatch(0.544, 0.808, 0.018, 0.036, 0.526, 0.808, 0.024, 0.044, 8);

      // 3. Clean top "10/10" oval and paint sleek dark metallic recess under bottom 3D mana tray
      clonePatch(0.556, 0.030, 0.052, 0.052, 0.610, 0.030, 0.052, 0.054, 8);
      ctx.save();
      ctx.fillStyle = '#1b1822';
      ctx.beginPath();
      ctx.roundRect(0.625 * W, 0.902 * H, 0.232 * W, 0.050 * H, 10);
      ctx.fill();
      ctx.strokeStyle = '#4e4139';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      // 4. Seamlessly patch the right-bridge baked green END TURN pill using clean sandstone/stone rim
      clonePatch(0.240, 0.394, 0.062, 0.104, 0.746, 0.394, 0.068, 0.104, 16);
      clonePatch(0.162, 0.394, 0.034, 0.104, 0.804, 0.394, 0.056, 0.104, 12);

      // 5. Clean baked flat deck stubs on far right edge so real 3D card stacks sit cleanly
      clonePatch(0.865, 0.265, 0.045, 0.132, 0.815, 0.258, 0.052, 0.142, 6);
      clonePatch(0.865, 0.520, 0.045, 0.140, 0.815, 0.515, 0.052, 0.148, 6);

      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = maxAniso;
      return tex;
    }

    function getTexture(url: string, cleanBoard = false): THREE.Texture {
      const key = cleanBoard ? `clean:${url}` : url;
      if (texCache.has(key)) return texCache.get(key)!;
      if (cleanBoard) {
        const placeholder = new THREE.Texture();
        texCache.set(key, placeholder);
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          const cleaned = buildCleanBoardTexture(img);
          boardMat.map = cleaned;
          boardMat.needsUpdate = true;
          texCache.set(key, cleaned);
        };
        img.src = url;
        return placeholder;
      }
      const tex = loader.load(url, () => {
        tex.needsUpdate = true;
      });
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = maxAniso;
      texCache.set(key, tex);
      return tex;
    }

    // Main 3D Arena Slab (UV-mapped with user's high-res arena board!)
    const boardMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: getTexture(propsRef.current.boardImage, true),
      roughness: 0.52,
      metalness: 0.12,
    });
    const boardBezelMat = new THREE.MeshStandardMaterial({
      color: 0x3b2c26,
      roughness: 0.45,
      metalness: 0.65,
    });

    const boardGroup = new THREE.Group();
    const boardMesh = new THREE.Mesh(
      new THREE.BoxGeometry(15.6, 0.18, 8.78),
      [boardBezelMat, boardBezelMat, boardMat, boardBezelMat, boardBezelMat, boardBezelMat],
    );
    boardMesh.position.y = 0;
    boardMesh.receiveShadow = true;
    boardGroup.add(boardMesh);
    scene.add(boardGroup);

    // Sculpted 3D Bronze Deck Trays & Mana Tray
    const bronzeMat = new THREE.MeshStandardMaterial({
      color: 0x5c4738,
      roughness: 0.36,
      metalness: 0.72,
    });
    const trayMat = new THREE.MeshStandardMaterial({
      color: 0x16121b,
      roughness: 0.65,
      metalness: 0.25,
    });

    const buildDeckPedestal = (x: number, z: number) => {
      const g = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.08, 1.58), bronzeMat);
      base.position.set(0, 0.11, 0);
      const recess = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.04, 1.44), trayMat);
      recess.position.set(0, 0.14, 0);
      g.add(base, recess);
      g.position.set(x, 0, z);
      scene.add(g);
    };
    buildDeckPedestal(5.45, 1.15);
    buildDeckPedestal(5.45, -1.25);

    const manaTray = new THREE.Mesh(new THREE.BoxGeometry(3.25, 0.06, 0.44), bronzeMat);
    manaTray.position.set(3.7, 0.1, 3.85);
    scene.add(manaTray);

    // 3D Deck Stacks (Seated inside sculpted bronze deck trays)
    const deckSideMat = new THREE.MeshStandardMaterial({
      color: 0xcab998,
      roughness: 0.8,
      metalness: 0.05,
    });
    const deckBackMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: getTexture(propsRef.current.cardBackImage),
      roughness: 0.42,
      metalness: 0.35,
    });

    const playerDeckMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.38, 1.34),
      [deckSideMat, deckSideMat, deckBackMat, deckSideMat, deckSideMat, deckSideMat],
    );
    playerDeckMesh.position.set(5.45, 0.32, 1.15);
    playerDeckMesh.castShadow = true;
    scene.add(playerDeckMesh);

    const enemyDeckMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.38, 1.34),
      [deckSideMat, deckSideMat, deckBackMat, deckSideMat, deckSideMat, deckSideMat],
    );
    enemyDeckMesh.position.set(5.45, 0.32, -1.25);
    enemyDeckMesh.castShadow = true;
    scene.add(enemyDeckMesh);

    // 3D Mana Crystals along bottom-right tray
    const manaGems: THREE.Mesh[] = [];
    const gemGeo = new THREE.OctahedronGeometry(0.125, 0);
    const activeGemMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.95,
      roughness: 0.16,
      metalness: 0.25,
    });
    const spentGemMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.6,
      metalness: 0.4,
    });
    for (let i = 0; i < 10; i += 1) {
      const gem = new THREE.Mesh(gemGeo, activeGemMat);
      gem.position.set(2.35 + i * 0.3, 0.21, 3.85);
      gem.scale.set(0.85, 1.35, 0.85);
      scene.add(gem);
      manaGems.push(gem);
    }

    // Pre-allocated Pooled InstancedMesh Particle Ring Buffer (Zero GC!)
    const MAX_PARTICLES = 180;
    const particleGeo = new THREE.OctahedronGeometry(0.08, 0);
    const particleMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const particleInstanced = new THREE.InstancedMesh(particleGeo, particleMat, MAX_PARTICLES);
    particleInstanced.frustumCulled = false;
    scene.add(particleInstanced);

    const particles: ParticleState[] = Array.from({ length: MAX_PARTICLES }, () => ({
      active: false,
      pos: new THREE.Vector3(0, -20, 0),
      vel: new THREE.Vector3(),
      life: 0,
      maxLife: 1,
      size: 1,
      color: new THREE.Color(0xa855f7),
    }));
    let particleCursor = 0;

    function spawnParticles(
      origin: THREE.Vector3,
      count: number,
      colorHex: number | string,
      speed = 2.4,
      upward = 1.6,
    ) {
      for (let i = 0; i < count; i += 1) {
        const p = particles[particleCursor];
        particleCursor = (particleCursor + 1) % MAX_PARTICLES;
        p.active = true;
        p.pos.copy(origin);
        p.vel.set(
          (Math.random() - 0.5) * speed * 2,
          Math.random() * upward + 0.5,
          (Math.random() - 0.5) * speed * 2,
        );
        p.life = 0;
        p.maxLife = 0.45 + Math.random() * 0.45;
        p.size = 0.55 + Math.random() * 0.85;
        p.color.set(colorHex);
      }
    }

    // Active 3D Flying Cards, Summoning Portals & Spell/Attack Projectiles
    interface ProjectileAnim {
      mesh: THREE.Group;
      elapsed: number;
      duration: number;
      start: THREE.Vector3;
      ctrl: THREE.Vector3;
      end: THREE.Vector3;
      color: string;
    }
    const flyingCards: FlyingCardAnim[] = [];
    const portals: PortalAnim[] = [];
    const projectiles: ProjectileAnim[] = [];
    let cameraTrauma = 0;
    let hitstopTimer = 0;

    function slotToWorld(side: 'player' | 'enemy', slotIndex: number): THREE.Vector3 {
      const clamped = Math.max(0, Math.min(6, slotIndex));
      const x = (clamped - 3) * 1.12;
      const z = side === 'player' ? 0.92 : -0.92;
      return new THREE.Vector3(x, 0.18, z);
    }

    function createFlyingCard(cardId: string, side: 'player' | 'enemy') {
      const def = CARD_BY_ID[cardId];
      const frontUrl = def?.cardImage ?? '/assets/extracted/cards/cursed_footman.png';
      const group = new THREE.Group();
      const frontMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: getTexture(frontUrl),
        roughness: 0.35,
        metalness: 0.2,
      });
      const cardMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.84, 0.03, 1.18),
        [deckSideMat, deckSideMat, frontMat, deckBackMat, deckSideMat, deckSideMat],
      );
      cardMesh.castShadow = true;
      group.add(cardMesh);
      scene.add(group);

      const start =
        side === 'player'
          ? new THREE.Vector3(5.45, 0.62, 1.15)
          : new THREE.Vector3(5.45, 0.62, -1.25);
      const end =
        side === 'player'
          ? new THREE.Vector3(0.0, 2.0, 3.4)
          : new THREE.Vector3(0.0, 1.4, -3.3);
      const ctrl = new THREE.Vector3(
        (start.x + end.x) * 0.5 + 0.5,
        3.2,
        (start.z + end.z) * 0.5,
      );

      flyingCards.push({
        mesh: group,
        elapsed: 0,
        duration: 0.62,
        start,
        ctrl,
        end,
        startRot: new THREE.Euler(Math.PI, 0, 0),
        endRot: new THREE.Euler(side === 'player' ? 0.42 : Math.PI, 0, 0),
      });
    }

    function createSummonPortal(worldPos: THREE.Vector3, colorHex: string) {
      const group = new THREE.Group();
      group.position.copy(worldPos);
      group.position.y = 0.18;

      const c = new THREE.Color(colorHex);
      const ringMat = new THREE.MeshBasicMaterial({
        color: c,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      const outerRing = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.85, 32), ringMat);
      outerRing.rotation.x = -Math.PI / 2;
      group.add(outerRing);

      const innerRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.46, 0.048, 12, 32),
        ringMat.clone(),
      );
      innerRing.rotation.x = Math.PI / 2;
      group.add(innerRing);

      scene.add(group);
      portals.push({ group, elapsed: 0, duration: 0.85, color: c });
      spawnParticles(worldPos, 24, colorHex, 2.8, 2.5);
      cameraTrauma = Math.min(1, cameraTrauma + 0.3);
      hitstopTimer = 0.038;
    }

    function createSpellProjectile(
      start: THREE.Vector3,
      end: THREE.Vector3,
      colorHex: string,
      duration = 0.38,
    ) {
      const group = new THREE.Group();
      const c = new THREE.Color(colorHex);
      const core = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.18, 1),
        new THREE.MeshBasicMaterial({ color: 0xffffff }),
      );
      const halo = new THREE.Mesh(
        new THREE.SphereGeometry(0.3, 12, 12),
        new THREE.MeshBasicMaterial({
          color: c,
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
        }),
      );
      group.add(core, halo);
      group.position.copy(start);
      scene.add(group);

      const ctrl = new THREE.Vector3(
        (start.x + end.x) * 0.5,
        Math.max(start.y, end.y) + 1.8,
        (start.z + end.z) * 0.5,
      );
      projectiles.push({ mesh: group, elapsed: 0, duration, start, ctrl, end, color: colorHex });
    }

    sceneApiRef.current = {
      updateTextures(boardUrl: string, cardBackUrl: string) {
        boardMat.map = getTexture(boardUrl, true);
        boardMat.needsUpdate = true;
        deckBackMat.map = getTexture(cardBackUrl);
        deckBackMat.needsUpdate = true;
      },
      updateDecksAndMana(pDeck: number, eDeck: number, mana: number, maxMana: number) {
        const pScale = Math.max(0.08, pDeck / 20);
        playerDeckMesh.visible = pDeck > 0;
        playerDeckMesh.scale.y = pScale;
        playerDeckMesh.position.y = 0.16 + 0.19 * pScale;

        const eScale = Math.max(0.08, eDeck / 20);
        enemyDeckMesh.visible = eDeck > 0;
        enemyDeckMesh.scale.y = eScale;
        enemyDeckMesh.position.y = 0.16 + 0.19 * eScale;

        for (let i = 0; i < 10; i += 1) {
          manaGems[i].visible = i < maxMana;
          manaGems[i].material = i < mana ? activeGemMat : spentGemMat;
        }
      },
      enqueueEvents(evs: AnimationEvent[]) {
        const drawCount = evs.filter((e) => e.type === 'draw').length;
        const skipBulkDeal = drawCount >= 4;
        for (const ev of evs) {
          if (ev.type === 'draw') {
            if (!skipBulkDeal) {
              createFlyingCard(ev.cardId, ev.side);
            }
          } else if (ev.type === 'summon') {
            const pos = slotToWorld(ev.side, ev.slotIndex);
            createSummonPortal(pos, propsRef.current.vfxColorHex || '#a855f7');
          } else if (ev.type === 'attack') {
            const attackerPos = new THREE.Vector3(
              0,
              0.35,
              ev.attackerSide === 'player' ? 1.15 : -1.15,
            );
            const targetPos =
              ev.targetType === 'hero'
                ? new THREE.Vector3(0, 0.35, ev.attackerSide === 'player' ? -2.9 : 2.9)
                : new THREE.Vector3(
                    (Math.random() - 0.5) * 2.2,
                    0.3,
                    ev.attackerSide === 'player' ? -0.95 : 0.95,
                  );
            createSpellProjectile(attackerPos, targetPos, '#f97316', 0.24);
            cameraTrauma = Math.min(1, cameraTrauma + 0.45);
            hitstopTimer = 0.05;
          } else if (ev.type === 'spell') {
            const start = new THREE.Vector3(0, 0.5, ev.side === 'player' ? 3.2 : -3.2);
            const end = new THREE.Vector3(0, 0.35, ev.side === 'player' ? -1.4 : 1.4);
            createSpellProjectile(start, end, ev.color || '#a855f7', 0.38);
          } else if (ev.type === 'power') {
            const start = new THREE.Vector3(1.15, 0.35, ev.side === 'player' ? 2.85 : -2.85);
            const end = new THREE.Vector3(
              0,
              0.35,
              ev.targetType === 'hero' ? (ev.side === 'player' ? -2.9 : 2.9) : (ev.side === 'player' ? -1.0 : 1.0),
            );
            createSpellProjectile(start, end, '#f43f5e', 0.34);
          } else if (ev.type === 'death') {
            const pos = new THREE.Vector3(
              (Math.random() - 0.5) * 3,
              0.25,
              ev.side === 'player' ? 0.9 : -0.9,
            );
            spawnParticles(pos, 18, '#2dd4bf', 2.2, 2.8);
          }
        }
      },
    };

    // Resize listener
    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    // Pre-warm shaders on GPU
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Animation loop with Software WebGL afterDraw pacing
    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let ambientTimer = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(rawDt, 0.05);

      // Hitstop pauses flying/portal simulation briefly while camera shake decays
      let simDt = dt;
      if (hitstopTimer > 0) {
        hitstopTimer = Math.max(0, hitstopTimer - dt);
        simDt = dt * 0.18;
      }

      // Subtle ambient candlelight/void embers
      ambientTimer += dt;
      if (ambientTimer > 0.28) {
        ambientTimer = 0;
        _v3A.set((Math.random() - 0.5) * 11, 0.18, (Math.random() - 0.5) * 6);
        spawnParticles(_v3A, 1, propsRef.current.vfxColorHex || '#a855f7', 0.4, 0.9);
      }

      // Spin mana gems gently
      for (let i = 0; i < manaGems.length; i += 1) {
        if (manaGems[i].visible) {
          manaGems[i].rotation.y += simDt * 1.1;
        }
      }

      // Advance flying card arcs
      for (let i = flyingCards.length - 1; i >= 0; i -= 1) {
        const fc = flyingCards[i];
        fc.elapsed += simDt;
        const t = Math.min(1, fc.elapsed / fc.duration);
        const inv = 1 - t;
        _v3A.copy(fc.start).multiplyScalar(inv * inv);
        _v3B.copy(fc.ctrl).multiplyScalar(2 * inv * t);
        _v3C.copy(fc.end).multiplyScalar(t * t);
        fc.mesh.position.copy(_v3A).add(_v3B).add(_v3C);

        fc.mesh.rotation.x = THREE.MathUtils.lerp(fc.startRot.x, fc.endRot.x, t);
        fc.mesh.rotation.z = Math.sin(t * Math.PI) * 0.25;

        if (Math.random() < 0.75) {
          spawnParticles(fc.mesh.position, 2, propsRef.current.vfxColorHex || '#a855f7', 0.45, 0.4);
        }

        if (t >= 1) {
          scene.remove(fc.mesh);
          flyingCards.splice(i, 1);
        }
      }

      // Advance 3D spell & attack projectiles
      for (let i = projectiles.length - 1; i >= 0; i -= 1) {
        const pr = projectiles[i];
        pr.elapsed += simDt;
        const t = Math.min(1, pr.elapsed / pr.duration);
        const inv = 1 - t;
        _v3A.copy(pr.start).multiplyScalar(inv * inv);
        _v3B.copy(pr.ctrl).multiplyScalar(2 * inv * t);
        _v3C.copy(pr.end).multiplyScalar(t * t);
        pr.mesh.position.copy(_v3A).add(_v3B).add(_v3C);
        pr.mesh.rotation.y += simDt * 12;

        spawnParticles(pr.mesh.position, 2, pr.color, 0.75, 0.5);

        if (t >= 1) {
          createSummonPortal(pr.end, pr.color);
          scene.remove(pr.mesh);
          projectiles.splice(i, 1);
        }
      }

      // Advance summon/impact portals
      for (let i = portals.length - 1; i >= 0; i -= 1) {
        const p = portals[i];
        p.elapsed += simDt;
        const t = Math.min(1, p.elapsed / p.duration);
        const s = Math.sin(t * Math.PI) * 1.25;
        p.group.scale.set(s, s, s);
        p.group.rotation.y += simDt * 4.5;
        if (t >= 1) {
          scene.remove(p.group);
          portals.splice(i, 1);
        }
      }

      // Update pooled particles
      for (let i = 0; i < MAX_PARTICLES; i += 1) {
        const p = particles[i];
        if (!p.active) {
          _scale.set(0, 0, 0);
          _v3A.set(0, -50, 0);
          _mat4.compose(_v3A, _quat, _scale);
          particleInstanced.setMatrixAt(i, _mat4);
          continue;
        }
        p.life += dt;
        if (p.life >= p.maxLife) {
          p.active = false;
          continue;
        }
        p.pos.addScaledVector(p.vel, dt);
        p.vel.y -= 1.6 * dt;
        const fade = 1 - p.life / p.maxLife;
        const s = p.size * fade;
        _scale.set(s, s, s);
        _mat4.compose(p.pos, _quat, _scale);
        particleInstanced.setMatrixAt(i, _mat4);
        particleInstanced.setColorAt(i, p.color);
      }
      particleInstanced.instanceMatrix.needsUpdate = true;
      if (particleInstanced.instanceColor) particleInstanced.instanceColor.needsUpdate = true;

      // Decaying trauma camera shake
      if (cameraTrauma > 0) {
        cameraTrauma = Math.max(0, cameraTrauma - dt * 2.2);
        const shake = cameraTrauma * cameraTrauma;
        camera.position.set(
          baseCamPos.x + (Math.random() - 0.5) * 0.32 * shake,
          baseCamPos.y + (Math.random() - 0.5) * 0.2 * shake,
          baseCamPos.z + (Math.random() - 0.5) * 0.2 * shake,
        );
      } else {
        camera.position.copy(baseCamPos);
      }
      camera.lookAt(baseLookAt);

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      texCache.forEach((t) => t.dispose());
      woodTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  useEffect(() => {
    sceneApiRef.current?.updateTextures(boardImage, cardBackImage);
  }, [boardImage, cardBackImage]);

  useEffect(() => {
    sceneApiRef.current?.updateDecksAndMana(
      playerDeckCount,
      enemyDeckCount,
      playerMana,
      playerMaxMana,
    );
  }, [playerDeckCount, enemyDeckCount, playerMana, playerMaxMana]);

  useEffect(() => {
    if (animationEvents.length > 0) {
      sceneApiRef.current?.enqueueEvents(animationEvents);
      onAnimationsConsumed();
    }
  }, [animationEvents, onAnimationsConsumed]);

  return (
    <div
      ref={mountRef}
      data-testid="arena-webgl-viewport"
      className="fixed inset-0 z-0 overflow-hidden bg-[#0b0910]"
    />
  );
}
