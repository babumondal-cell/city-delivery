import * as THREE from "three";
import {
  ARENA_HALF_SIZE,
  CROSS_ROAD_WIDTH,
  LOOP_CORNER_RADIUS,
  LOOP_HALF_EXTENT,
  LOOP_ROAD_WIDTH,
  PLAZA_RADIUS,
  RampSpec,
  TEST_CONES,
  TEST_RAMPS,
} from "@/data/testArenaConfig";
import { ProceduralTexturePack } from "@/components/environment/proceduralTextures";
import { ResourceTracker } from "@/utils/textures";

export interface DynamicCone {
  id: string;
  mesh: THREE.Group;
  homeX: number;
  homeZ: number;
  x: number;
  z: number;
  vx: number;
  vz: number;
  tiltX: number;
  tiltZ: number;
  tiltVX: number;
  tiltVZ: number;
}

export interface TestArenaHandle {
  group: THREE.Group;
  cones: DynamicCone[];
  update: (dt: number, elapsed: number) => void;
}

/**
 * Helper to create a rounded rectangle THREE.Shape centered at (0,0).
 */
function makeRoundedRectShape(halfW: number, halfH: number, radius: number): THREE.Shape {
  const s = new THREE.Shape();
  const r = Math.min(radius, halfW, halfH);
  s.moveTo(-halfW + r, -halfH);
  s.lineTo(halfW - r, -halfH);
  s.quadraticCurveTo(halfW, -halfH, halfW, -halfH + r);
  s.lineTo(halfW, halfH - r);
  s.quadraticCurveTo(halfW, halfH, halfW - r, halfH);
  s.lineTo(-halfW + r, halfH);
  s.quadraticCurveTo(-halfW, halfH, -halfW, halfH - r);
  s.lineTo(-halfW, -halfH + r);
  s.quadraticCurveTo(-halfW, -halfH, -halfW + r, -halfH);
  return s;
}

/**
 * Generates a driveable ramp mesh whose top vertices match `sampleSingleRamp` exactly.
 */
function buildRampMesh(
  ramp: RampSpec,
  textures: ProceduralTexturePack,
  tracker: ResourceTracker
): THREE.Mesh {
  const segU = 14;
  const geom = tracker.trackGeometry(new THREE.BufferGeometry());
  const halfL = ramp.length * 0.5;
  const halfW = ramp.width * 0.5;

  const evalH = (t: number) =>
    ramp.kind === "bump"
      ? ramp.height * 0.5 * (1 - Math.cos(t * Math.PI * 2))
      : ramp.height * Math.pow(t, 1.3);

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Map local (u along travel, v across) to world offsets around (ramp.x, ramp.z)
  const toLocal = (u: number, v: number, h: number): [number, number, number] => {
    if (ramp.direction === "posZ") return [v, h, u];
    if (ramp.direction === "negZ") return [-v, h, -u];
    if (ramp.direction === "posX") return [u, h, -v];
    return [-u, h, v];
  };

  // Top surface
  for (let i = 0; i <= segU; i++) {
    const t = i / segU;
    const u = -halfL + t * ramp.length;
    const h = evalH(t);
    const [lx0, ly0, lz0] = toLocal(u, -halfW, h);
    const [lx1, ly1, lz1] = toLocal(u, halfW, h);
    positions.push(lx0, ly0, lz0, lx1, ly1, lz1);
    uvs.push(0, 1 - t, 1, 1 - t);
  }
  for (let i = 0; i < segU; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, c, b, b, c, d);
  }

  // Side walls (vertical skirts down to y=0)
  const addSkirt = (sideV: number, flip: boolean) => {
    const baseIdx = positions.length / 3;
    for (let i = 0; i <= segU; i++) {
      const t = i / segU;
      const u = -halfL + t * ramp.length;
      const h = evalH(t);
      const [bx, by, bz] = toLocal(u, sideV, 0);
      const [tx, ty, tz] = toLocal(u, sideV, h);
      positions.push(bx, by, bz, tx, ty, tz);
      uvs.push(t, 0, t, 1);
    }
    for (let i = 0; i < segU; i++) {
      const a = baseIdx + i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      if (flip) indices.push(a, c, b, b, c, d);
      else indices.push(a, b, c, b, d, c);
    }
  };
  addSkirt(-halfW, false);
  addSkirt(halfW, true);

  // Back lip wall for launch ramps
  if (ramp.kind === "launch") {
    const baseIdx = positions.length / 3;
    const [blx, bly, blz] = toLocal(halfL, -halfW, 0);
    const [brx, bry, brz] = toLocal(halfL, halfW, 0);
    const [tlx, tly, tlz] = toLocal(halfL, -halfW, ramp.height);
    const [trx, try_, trz] = toLocal(halfL, halfW, ramp.height);
    positions.push(blx, bly, blz, brx, bry, brz, tlx, tly, tlz, trx, try_, trz);
    uvs.push(0, 0, 1, 0, 0, 1, 1, 1);
    indices.push(baseIdx, baseIdx + 1, baseIdx + 2, baseIdx + 1, baseIdx + 3, baseIdx + 2);
  }

  geom.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();

  const mat = tracker.trackMaterial(
    new THREE.MeshStandardMaterial({
      map: ramp.kind === "launch" ? textures.rampChevron : undefined,
      color: ramp.kind === "launch" ? "#ffffff" : "#ffb703",
      roughness: 0.65,
      metalness: 0.06,
      side: THREE.DoubleSide,
    })
  );

  const mesh = new THREE.Mesh(geom, mat);
  mesh.position.set(ramp.x, 0.005, ramp.z);
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  return mesh;
}

/** Stylized green-and-yellow parked Indian auto-rickshaw prop! */
function buildAutoRickshawProp(tracker: ResourceTracker): THREE.Group {
  const g = new THREE.Group();
  const trackGeo = <T extends THREE.BufferGeometry>(geo: T) => tracker.trackGeometry(geo);
  const trackMat = <T extends THREE.Material>(m: T) => tracker.trackMaterial(m);

  const greenMat = trackMat(new THREE.MeshStandardMaterial({ color: "#159a48", roughness: 0.32 }));
  const yellowMat = trackMat(new THREE.MeshStandardMaterial({ color: "#ffd000", roughness: 0.35 }));
  const blackMat = trackMat(new THREE.MeshStandardMaterial({ color: "#1f242d", roughness: 0.85 }));
  const glassMat = trackMat(new THREE.MeshStandardMaterial({ color: "#7cc6e8", roughness: 0.15, metalness: 0.5 }));
  const lightMat = trackMat(new THREE.MeshStandardMaterial({ color: "#fff5b8", emissive: "#ffe477", emissiveIntensity: 0.6 }));

  // Lower green body shell
  const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.38, 0.58, 2.35)), greenMat);
  base.position.set(0, 0.56, -0.1);
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  // Curved front nose
  const nose = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.22, 0.72, 0.52)), greenMat);
  nose.position.set(0, 0.66, 1.05);
  nose.castShadow = true;
  g.add(nose);

  // Bright yellow side stripe band
  const band = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.42, 0.14, 2.38)), yellowMat);
  band.position.set(0, 0.84, -0.1);
  g.add(band);

  // Yellow canopy roof
  const roof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.36, 0.24, 2.25)), yellowMat);
  roof.position.set(0, 1.78, -0.12);
  roof.castShadow = true;
  g.add(roof);

  // Rear yellow back hood
  const back = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.36, 0.96, 0.26)), yellowMat);
  back.position.set(0, 1.28, -1.14);
  back.castShadow = true;
  g.add(back);

  // Cabin pillars & windshield
  const pillarGeo = trackGeo(new THREE.BoxGeometry(0.1, 0.92, 0.1));
  [
    [0.6, 1.28, 0.85],
    [-0.6, 1.28, 0.85],
    [0.6, 1.28, -0.12],
    [-0.6, 1.28, -0.12],
  ].forEach(([px, py, pz]) => {
    const p = new THREE.Mesh(pillarGeo, blackMat);
    p.position.set(px, py, pz);
    g.add(p);
  });

  const windshield = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.12, 0.54, 0.06)), glassMat);
  windshield.position.set(0, 1.32, 0.86);
  windshield.rotation.x = -0.12;
  g.add(windshield);

  // Headlights
  const hlGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 12));
  [-0.36, 0.36].forEach((hx) => {
    const hl = new THREE.Mesh(hlGeo, lightMat);
    hl.rotation.x = Math.PI * 0.5;
    hl.position.set(hx, 0.72, 1.32);
    g.add(hl);
  });

  // 3 rubber wheels (1 front, 2 rear!)
  const wheelGeo = trackGeo(new THREE.CylinderGeometry(0.27, 0.27, 0.18, 14));
  [
    [0, 0.27, 1.04],
    [0.66, 0.27, -0.78],
    [-0.66, 0.27, -0.78],
  ].forEach(([wx, wy, wz]) => {
    const w = new THREE.Mesh(wheelGeo, blackMat);
    w.rotation.z = Math.PI * 0.5;
    w.position.set(wx, wy, wz);
    w.castShadow = true;
    g.add(w);
  });

  return g;
}

/** Stylized low-poly Indian Neem / Marigold Tree */
function buildTree(
  x: number,
  z: number,
  scale: number,
  variant: "neem" | "marigold",
  tracker: ResourceTracker
): THREE.Group {
  const g = new THREE.Group();
  const trackGeo = <T extends THREE.BufferGeometry>(geo: T) => tracker.trackGeometry(geo);
  const trackMat = <T extends THREE.Material>(m: T) => tracker.trackMaterial(m);

  const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: "#7b5338", roughness: 0.9 }));
  const leafColor = variant === "neem" ? "#3b9a47" : "#f4a124";
  const leafHi = variant === "neem" ? "#57bd5d" : "#ffc542";
  const leafMat1 = trackMat(new THREE.MeshStandardMaterial({ color: leafColor, roughness: 0.78 }));
  const leafMat2 = trackMat(new THREE.MeshStandardMaterial({ color: leafHi, roughness: 0.75 }));

  const trunk = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.34, 2.3, 8)), trunkMat);
  trunk.position.y = 1.15;
  trunk.castShadow = true;
  g.add(trunk);

  const puffs: Array<[number, number, number, number, THREE.MeshStandardMaterial]> = [
    [0, 3.0, 0, 1.55, leafMat1],
    [0.85, 2.7, 0.45, 1.05, leafMat2],
    [-0.85, 2.75, -0.35, 1.1, leafMat2],
    [0.2, 3.85, -0.25, 1.0, leafMat2],
  ];
  puffs.forEach(([px, py, pz, r, mat]) => {
    const p = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(r, 1)), mat);
    p.position.set(px, py, pz);
    p.castShadow = true;
    p.receiveShadow = true;
    g.add(p);
  });

  g.position.set(x, 0, z);
  g.scale.setScalar(scale);
  return g;
}

/**
 * Builds the sunny Indian-inspired neighborhood test circuit and sky dome.
 */
export function buildTestArena(
  textures: ProceduralTexturePack,
  tracker: ResourceTracker
): TestArenaHandle {
  const group = new THREE.Group();
  const trackGeo = <T extends THREE.BufferGeometry>(g: T) => tracker.trackGeometry(g);
  const trackMat = <T extends THREE.Material>(m: T) => tracker.trackMaterial(m);

  // --- Bright sunny sky dome shader ---
  const skyGeo = trackGeo(new THREE.SphereGeometry(280, 28, 16));
  const skyMat = trackMat(
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color("#1f80e5") },
        midColor: { value: new THREE.Color("#6bc5ff") },
        horizonColor: { value: new THREE.Color("#ffebd2") },
        sunDir: { value: new THREE.Vector3(0.45, 0.52, 0.72).normalize() },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 horizonColor;
        uniform vec3 sunDir;
        varying vec3 vWorldPos;
        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.24, h));
          col = mix(col, topColor, smoothstep(0.24, 0.85, h));
          float sunDot = max(dot(dir, sunDir), 0.0);
          col += vec3(1.0, 0.94, 0.72) * pow(sunDot, 48.0) * 0.55;
          col += vec3(1.0, 0.98, 0.88) * smoothstep(0.996, 0.999, sunDot) * 0.9;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );
  group.add(new THREE.Mesh(skyGeo, skyMat));

  // --- Soft drifting low-poly clouds ---
  const clouds: THREE.Group[] = [];
  const cloudMat = trackMat(new THREE.MeshStandardMaterial({ color: "#fffdf8", roughness: 0.95 }));
  const cloudGeo = trackGeo(new THREE.DodecahedronGeometry(4.5, 1));
  for (let i = 0; i < 10; i++) {
    const cg = new THREE.Group();
    const angle = (i / 10) * Math.PI * 2;
    const rad = 85 + (i % 3) * 28;
    for (let j = 0; j < 3; j++) {
      const m = new THREE.Mesh(cloudGeo, cloudMat);
      m.position.set((j - 1) * 4.8, j === 1 ? 1.4 : 0, 0);
      m.scale.set(1.25, j === 1 ? 0.88 : 0.62, 0.9);
      cg.add(m);
    }
    cg.position.set(Math.cos(angle) * rad, 34 + (i % 3) * 7, Math.sin(angle) * rad);
    cg.rotation.y = angle + Math.PI * 0.5;
    clouds.push(cg);
    group.add(cg);
  }

  // --- Base sunny turf ground plane ---
  const turf = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(ARENA_HALF_SIZE * 2.5, ARENA_HALF_SIZE * 2.5)),
    trackMat(new THREE.MeshStandardMaterial({ map: textures.turfPattern, roughness: 0.95 }))
  );
  turf.rotation.x = -Math.PI * 0.5;
  turf.position.y = -0.02;
  turf.receiveShadow = true;
  group.add(turf);

  // --- Perimeter raised sandstone sidewalks framing outer loop ---
  const sidewalkMat = trackMat(
    new THREE.MeshStandardMaterial({ map: textures.sidewalkTile, roughness: 0.86 })
  );
  const swRing = makeRoundedRectShape(ARENA_HALF_SIZE, ARENA_HALF_SIZE, 2);
  const swHole = makeRoundedRectShape(
    LOOP_HALF_EXTENT + LOOP_ROAD_WIDTH * 0.5,
    LOOP_HALF_EXTENT + LOOP_ROAD_WIDTH * 0.5,
    LOOP_CORNER_RADIUS + LOOP_ROAD_WIDTH * 0.5
  );
  swRing.holes.push(swHole);
  const swMesh = new THREE.Mesh(trackGeo(new THREE.ShapeGeometry(swRing, 18)), sidewalkMat);
  swMesh.rotation.x = -Math.PI * 0.5;
  swMesh.position.y = 0.08;
  swMesh.receiveShadow = true;
  group.add(swMesh);

  // Sidewalk curb lip along perimeter edge
  const asphaltMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.asphalt,
      roughness: 0.88,
      metalness: 0.04,
    })
  );

  // --- Main Rounded-Rectangle Outer Loop Asphalt ---
  const outerLoopShape = makeRoundedRectShape(
    LOOP_HALF_EXTENT + LOOP_ROAD_WIDTH * 0.5,
    LOOP_HALF_EXTENT + LOOP_ROAD_WIDTH * 0.5,
    LOOP_CORNER_RADIUS + LOOP_ROAD_WIDTH * 0.5
  );
  const innerLoopHole = makeRoundedRectShape(
    LOOP_HALF_EXTENT - LOOP_ROAD_WIDTH * 0.5,
    LOOP_HALF_EXTENT - LOOP_ROAD_WIDTH * 0.5,
    Math.max(2, LOOP_CORNER_RADIUS - LOOP_ROAD_WIDTH * 0.5)
  );
  outerLoopShape.holes.push(innerLoopHole);
  const loopGeo = trackGeo(new THREE.ShapeGeometry(outerLoopShape, 24));
  // Normalize UVs for consistent asphalt grain scale
  const posAttr = loopGeo.attributes.position;
  const uvArr = new Float32Array(posAttr.count * 2);
  for (let i = 0; i < posAttr.count; i++) {
    uvArr[i * 2] = posAttr.getX(i) * 0.02;
    uvArr[i * 2 + 1] = posAttr.getY(i) * 0.02;
  }
  loopGeo.setAttribute("uv", new THREE.BufferAttribute(uvArr, 2));
  const loopRoad = new THREE.Mesh(loopGeo, asphaltMat);
  loopRoad.rotation.x = -Math.PI * 0.5;
  loopRoad.position.y = 0.01;
  loopRoad.receiveShadow = true;
  group.add(loopRoad);

  // --- Inner Cross Boulevards (N-S & E-W) ---
  const crossGeo = trackGeo(new THREE.PlaneGeometry(CROSS_ROAD_WIDTH, LOOP_HALF_EXTENT * 2 + 2));
  const crossNS = new THREE.Mesh(crossGeo, asphaltMat);
  crossNS.rotation.x = -Math.PI * 0.5;
  crossNS.position.y = 0.012;
  crossNS.receiveShadow = true;
  group.add(crossNS);

  const crossEW = new THREE.Mesh(crossGeo, asphaltMat);
  crossEW.rotation.x = -Math.PI * 0.5;
  crossEW.rotation.z = Math.PI * 0.5;
  crossEW.position.y = 0.014;
  crossEW.receiveShadow = true;
  group.add(crossEW);

  // --- Crisp Road Lane Markings (Instanced white dashes + yellow edge strips) ---
  const dashMat = trackMat(new THREE.MeshBasicMaterial({ color: "#fff8eb" }));
  const yellowLineMat = trackMat(new THREE.MeshBasicMaterial({ color: "#ffc300" }));
  const dashGeo = trackGeo(new THREE.PlaneGeometry(0.32, 3.2));
  const dashTransforms: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();

  const addDash = (x: number, z: number, rotY: number) => {
    dummy.position.set(x, 0.022, z);
    dummy.rotation.set(-Math.PI * 0.5, 0, rotY);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    dashTransforms.push(dummy.matrix.clone());
  };

  // Outer loop straight dashes
  for (let p = -28; p <= 28; p += 7) {
    addDash(p, LOOP_HALF_EXTENT, Math.PI * 0.5);
    addDash(p, -LOOP_HALF_EXTENT, Math.PI * 0.5);
    addDash(LOOP_HALF_EXTENT, p, 0);
    addDash(-LOOP_HALF_EXTENT, p, 0);
  }
  // Cross road dashes (skip central plaza)
  for (let p = -40; p <= -14; p += 6.5) {
    addDash(0, p, 0);
    addDash(0, -p, 0);
    addDash(p, 0, Math.PI * 0.5);
    addDash(-p, 0, Math.PI * 0.5);
  }
  const dashInst = new THREE.InstancedMesh(dashGeo, dashMat, dashTransforms.length);
  dashTransforms.forEach((m, i) => dashInst.setMatrixAt(i, m));
  dashInst.instanceMatrix.needsUpdate = true;
  group.add(dashInst);

  // Zebra crosswalk bars near central plaza
  const zebraGeo = trackGeo(new THREE.PlaneGeometry(0.8, 2.8));
  const zMat4: THREE.Matrix4[] = [];
  for (let lane = -4.5; lane <= 4.5; lane += 1.8) {
    [13.8, -13.8].forEach((offset) => {
      dummy.position.set(lane, 0.024, offset);
      dummy.rotation.set(-Math.PI * 0.5, 0, 0);
      dummy.updateMatrix();
      zMat4.push(dummy.matrix.clone());

      dummy.position.set(offset, 0.024, lane);
      dummy.rotation.set(-Math.PI * 0.5, 0, Math.PI * 0.5);
      dummy.updateMatrix();
      zMat4.push(dummy.matrix.clone());
    });
  }
  const zebraInst = new THREE.InstancedMesh(zebraGeo, dashMat, zMat4.length);
  zMat4.forEach((m, i) => zebraInst.setMatrixAt(i, m));
  zebraInst.instanceMatrix.needsUpdate = true;
  group.add(zebraInst);

  // Inner yellow road edge lines along N-S and E-W straights
  const edgeLineNS = trackGeo(new THREE.PlaneGeometry(0.22, 26));
  [
    [-CROSS_ROAD_WIDTH * 0.5 + 0.5, -27],
    [CROSS_ROAD_WIDTH * 0.5 - 0.5, -27],
    [-CROSS_ROAD_WIDTH * 0.5 + 0.5, 27],
    [CROSS_ROAD_WIDTH * 0.5 - 0.5, 27],
  ].forEach(([lx, lz]) => {
    const l = new THREE.Mesh(edgeLineNS, yellowLineMat);
    l.rotation.x = -Math.PI * 0.5;
    l.position.set(lx, 0.023, lz);
    group.add(l);
  });

  // --- Signature Red-and-White Racing Curbs on Outer Loop Borders ---
  const curbRedMat = trackMat(new THREE.MeshStandardMaterial({ color: "#e53935", roughness: 0.65 }));
  const curbWhiteMat = trackMat(new THREE.MeshStandardMaterial({ color: "#fff8eb", roughness: 0.65 }));
  const curbBlockGeo = trackGeo(new THREE.BoxGeometry(0.6, 0.16, 2.5));
  const redCurbs: THREE.Matrix4[] = [];
  const whiteCurbs: THREE.Matrix4[] = [];
  let cToggle = 0;

  const pushCurb = (x: number, z: number, rotY: number) => {
    dummy.position.set(x, 0.08, z);
    dummy.rotation.set(0, rotY, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    if (cToggle++ % 2 === 0) redCurbs.push(dummy.matrix.clone());
    else whiteCurbs.push(dummy.matrix.clone());
  };

  // Straight outer edges
  const outerE = LOOP_HALF_EXTENT + LOOP_ROAD_WIDTH * 0.5 + 0.3;
  for (let p = -28; p <= 28; p += 2.6) {
    pushCurb(outerE, p, 0);
    pushCurb(-outerE, p, 0);
    pushCurb(p, outerE, Math.PI * 0.5);
    pushCurb(p, -outerE, Math.PI * 0.5);
  }
  // Curved corners
  const cornerCenters: Array<[number, number, number]> = [
    [30, 30, 0],
    [-30, 30, Math.PI * 0.5],
    [-30, -30, Math.PI],
    [30, -30, Math.PI * 1.5],
  ];
  const outerR = LOOP_CORNER_RADIUS + LOOP_ROAD_WIDTH * 0.5 + 0.3;
  cornerCenters.forEach(([cx, cz, startA]) => {
    for (let i = 0; i <= 14; i++) {
      const a = startA + (i / 14) * (Math.PI * 0.5);
      pushCurb(cx + Math.cos(a) * outerR, cz + Math.sin(a) * outerR, -a);
    }
  });

  const redInst = new THREE.InstancedMesh(curbBlockGeo, curbRedMat, redCurbs.length);
  redCurbs.forEach((m, i) => redInst.setMatrixAt(i, m));
  redInst.receiveShadow = true;
  group.add(redInst);

  const whiteInst = new THREE.InstancedMesh(curbBlockGeo, curbWhiteMat, whiteCurbs.length);
  whiteCurbs.forEach((m, i) => whiteInst.setMatrixAt(i, m));
  whiteInst.receiveShadow = true;
  group.add(whiteInst);

  // --- Central Bazaar Delivery Hub Medallion ---
  const plazaMesh = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(PLAZA_RADIUS, 48)),
    trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.plazaMedallion,
        roughness: 0.72,
      })
    )
  );
  plazaMesh.rotation.x = -Math.PI * 0.5;
  plazaMesh.position.y = 0.025;
  plazaMesh.receiveShadow = true;
  group.add(plazaMesh);

  // Checkered start line right under the Bazaar Arch
  const startStrip = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(CROSS_ROAD_WIDTH - 0.6, 2.8)),
    trackMat(new THREE.MeshStandardMaterial({ map: textures.checkeredStrip, roughness: 0.75 }))
  );
  startStrip.rotation.x = -Math.PI * 0.5;
  startStrip.position.set(0, 0.026, -17);
  startStrip.receiveShadow = true;
  group.add(startStrip);

  // --- Iconic Bazaar Welcome Arch spanning N-S boulevard at z = -17 ---
  const archGroup = new THREE.Group();
  const terraMat = trackMat(new THREE.MeshStandardMaterial({ color: "#d96b43", roughness: 0.68 }));
  const goldMat = trackMat(new THREE.MeshStandardMaterial({ color: "#ffb703", roughness: 0.36 }));
  const creamMat = trackMat(new THREE.MeshStandardMaterial({ color: "#fff2d6", roughness: 0.62 }));
  const tealDomeMat = trackMat(new THREE.MeshStandardMaterial({ color: "#2a9d8f", roughness: 0.32 }));

  [-9.0, 9.0].forEach((px) => {
    const pillar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.0, 7.2, 2.0)), terraMat);
    pillar.position.set(px, 3.6, -17);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    archGroup.add(pillar);

    const cap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.5, 0.45, 2.5)), creamMat);
    cap.position.set(px, 7.35, -17);
    archGroup.add(cap);

    const miniDome = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.85, 14, 10)), tealDomeMat);
    miniDome.position.set(px, 7.9, -17);
    miniDome.scale.set(1, 0.85, 1);
    miniDome.castShadow = true;
    archGroup.add(miniDome);

    const spire = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.18, 0.9, 8)), goldMat);
    spire.position.set(px, 8.95, -17);
    archGroup.add(spire);
  });

  // Overhead crossbeam + bold dual-sided sign
  const beam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(18.8, 0.75, 1.35)), terraMat);
  beam.position.set(0, 6.7, -17);
  beam.castShadow = true;
  archGroup.add(beam);

  const bannerMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.bazaarBanner, roughness: 0.4 }));
  const bannerBox = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.5, 2.1, 0.4)), bannerMat);
  bannerBox.position.set(0, 7.65, -17);
  bannerBox.castShadow = true;
  archGroup.add(bannerBox);

  // Festive hanging marigold garland orbs underneath arch!
  const garlandGeo = trackGeo(new THREE.SphereGeometry(0.32, 8, 8));
  const orangeMarigold = trackMat(new THREE.MeshStandardMaterial({ color: "#ff7b00", roughness: 0.6 }));
  const yellowMarigold = trackMat(new THREE.MeshStandardMaterial({ color: "#ffd000", roughness: 0.6 }));
  for (let i = -7; i <= 7; i++) {
    const x = i * 1.02;
    const sag = Math.cos((i / 7.5) * Math.PI * 0.5) * 0.9;
    const bead = new THREE.Mesh(garlandGeo, Math.abs(i) % 2 === 0 ? orangeMarigold : yellowMarigold);
    bead.position.set(x, 6.2 - sag * 0.75, -16.4);
    archGroup.add(bead);
    const beadBack = bead.clone();
    beadBack.position.z = -17.6;
    archGroup.add(beadBack);
  }
  group.add(archGroup);

  // --- Driveable Ramps & Speed Bumps ---
  TEST_RAMPS.forEach((ramp) => {
    group.add(buildRampMesh(ramp, textures, tracker));
  });

  // --- NE Heritage Chhatri Courtyard (x=25, z=25) ---
  const chhatri = new THREE.Group();
  chhatri.position.set(25, 0, 25);
  const sandMat = trackMat(new THREE.MeshStandardMaterial({ color: "#e5b47c", roughness: 0.72 }));
  const plinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.4, 1.0, 10.4)), sandMat);
  plinth.position.y = 0.5;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  chhatri.add(plinth);

  const deck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.8, 0.35, 8.8)), terraMat);
  deck.position.y = 1.15;
  chhatri.add(deck);

  [
    [-3.4, -3.4],
    [3.4, -3.4],
    [-3.4, 3.4],
    [3.4, 3.4],
  ].forEach(([cx, cz]) => {
    const col = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.4, 0.48, 3.9, 10)), creamMat);
    col.position.set(cx, 3.25, cz);
    col.castShadow = true;
    chhatri.add(col);
  });

  const roofSlab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.4, 0.55, 8.4)), sandMat);
  roofSlab.position.y = 5.45;
  roofSlab.castShadow = true;
  chhatri.add(roofSlab);

  const dome = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(2.9, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55)), tealDomeMat);
  dome.position.y = 5.65;
  dome.scale.set(1, 1.12, 1);
  dome.castShadow = true;
  chhatri.add(dome);

  const finial = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.32, 1.4, 8)), goldMat);
  finial.position.y = 9.5;
  chhatri.add(finial);
  group.add(chhatri);

  // --- SW Chai Stop Tea Stall & Parked Green-Yellow Auto-Rickshaw ---
  const stall = new THREE.Group();
  stall.position.set(-26, 0, -22);
  const stallBody = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(6.0, 3.2, 4.4)),
    trackMat(new THREE.MeshStandardMaterial({ color: "#f6e7c1", roughness: 0.7 }))
  );
  stallBody.position.y = 1.6;
  stallBody.castShadow = true;
  stallBody.receiveShadow = true;
  stall.add(stallBody);

  const awning = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(6.4, 0.25, 2.2)),
    trackMat(new THREE.MeshStandardMaterial({ map: textures.awnings[2], roughness: 0.65 }))
  );
  awning.position.set(0, 2.6, 2.65);
  awning.rotation.x = 0.28;
  awning.castShadow = true;
  stall.add(awning);

  const stallSign = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(3.8, 1.0, 0.25)),
    trackMat(new THREE.MeshStandardMaterial({ map: textures.teaStallSign, roughness: 0.4 }))
  );
  stallSign.position.set(0, 3.85, 2.1);
  stall.add(stallSign);
  group.add(stall);

  // Parked green-and-yellow auto-rickshaw bay next to Chai Stop!
  const bayMat = trackMat(new THREE.MeshBasicMaterial({ color: "#ffe082" }));
  const bayBorder = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.8, 2.5)), bayMat);
  bayBorder.rotation.x = -Math.PI * 0.5;
  bayBorder.position.set(-17.5, 0.018, -26.5);
  group.add(bayBorder);

  const rickshaw = buildAutoRickshawProp(tracker);
  rickshaw.position.set(-17.5, 0, -26.5);
  rickshaw.rotation.y = Math.PI * 0.5; // Facing east toward main boulevard
  group.add(rickshaw);

  // --- SE Practice Road Barriers ---
  const barrierMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.curbStripe, roughness: 0.6 }));
  const b1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.4, 1.05, 0.85)), barrierMat);
  b1.position.set(24, 0.525, -34);
  b1.castShadow = true;
  b1.receiveShadow = true;
  group.add(b1);

  const b2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.85, 1.05, 6.4)), barrierMat);
  b2.position.set(34, 0.525, -24);
  b2.castShadow = true;
  b2.receiveShadow = true;
  group.add(b2);

  // --- Decorative Colorful Low-Rise Indian Buildings lining Perimeter ---
  const paletteDefs: Array<[string, string]> = [
    ["#e76f51", "#fff0d6"], // Terracotta
    ["#457b9d", "#f1faee"], // Cerulean blue
    ["#f4a261", "#fefae0"], // Marigold ochre
    ["#2a9d8f", "#fff4df"], // Mint teal
    ["#d65a7e", "#fff0f3"], // Jaipur pink
    ["#e9c46a", "#1d3557"], // Warm turmeric
  ];

  const roofTankMat = trackMat(new THREE.MeshStandardMaterial({ color: "#2b303a", roughness: 0.5 }));
  const tankGeo = trackGeo(new THREE.CylinderGeometry(0.75, 0.75, 1.2, 10));

  const addBuilding = (x: number, z: number, w: number, d: number, h: number, idx: number, rotY: number) => {
    const [base, trim] = paletteDefs[idx % paletteDefs.length];
    const stories = h > 11 ? 3 : 2;
    const fTex = textures.facadePalette(base, trim, stories);
    const sideMat = trackMat(new THREE.MeshStandardMaterial({ map: fTex, roughness: 0.78 }));
    const roofMat = trackMat(new THREE.MeshStandardMaterial({ color: trim, roughness: 0.88 }));

    const bMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(w, h, d)),
      [sideMat, sideMat, roofMat, roofMat, sideMat, sideMat]
    );
    bMesh.position.set(x, h * 0.5, z);
    bMesh.rotation.y = rotY;
    bMesh.castShadow = true;
    bMesh.receiveShadow = true;
    group.add(bMesh);

    // Parapet trim lip
    const parapet = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.5, 0.6, d + 0.5)), roofMat);
    parapet.position.set(x, h + 0.25, z);
    parapet.rotation.y = rotY;
    group.add(parapet);

    // Striped shop awning facing inward toward street
    const awMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.awnings[idx % textures.awnings.length], roughness: 0.68 }));
    const aw = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w * 0.72, 0.18, 2.1)), awMat);
    const inDirX = -Math.sin(rotY);
    const inDirZ = -Math.cos(rotY);
    aw.position.set(x + inDirX * (d * 0.5 + 0.8), 3.3, z + inDirZ * (d * 0.5 + 0.8));
    aw.rotation.y = rotY;
    aw.rotation.x = 0.28;
    aw.castShadow = true;
    group.add(aw);

    // Iconic rooftop water tank on alternating buildings
    if (idx % 2 === 0) {
      const tank = new THREE.Mesh(tankGeo, roofTankMat);
      tank.position.set(x + (idx % 3 - 1) * 1.6, h + 0.9, z);
      group.add(tank);
    }
  };

  let bIdx = 0;
  // North row (+Z)
  for (let x = -54; x <= 54; x += 18) {
    addBuilding(x, 70, 14.5, 11, 9 + (bIdx % 3) * 3.5, bIdx++, 0);
  }
  // South row (-Z)
  for (let x = -54; x <= 54; x += 18) {
    addBuilding(x, -70, 14.5, 11, 9.5 + (bIdx % 3) * 3.2, bIdx++, Math.PI);
  }
  // East row (+X)
  for (let z = -52; z <= 52; z += 17.5) {
    addBuilding(70, z, 14, 11, 10 + (bIdx % 3) * 3.4, bIdx++, Math.PI * 0.5);
  }
  // West row (-X)
  for (let z = -52; z <= 52; z += 17.5) {
    addBuilding(-70, z, 14, 11, 8.8 + (bIdx % 3) * 3.6, bIdx++, -Math.PI * 0.5);
  }

  // --- Streetlight Poles around Central Boulevard & Outer Corners ---
  const poleMat = trackMat(new THREE.MeshStandardMaterial({ color: "#2d3748", roughness: 0.45, metalness: 0.6 }));
  const lampGlowMat = trackMat(new THREE.MeshStandardMaterial({ color: "#fff6cc", emissive: "#ffe082", emissiveIntensity: 0.8 }));
  const poleGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.16, 6.2, 8));
  const armGeo = trackGeo(new THREE.BoxGeometry(1.6, 0.14, 0.14));
  const bulbGeo = trackGeo(new THREE.BoxGeometry(0.65, 0.16, 0.36));

  const addStreetlight = (x: number, z: number, rotY: number) => {
    const sg = new THREE.Group();
    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.y = 3.1;
    pole.castShadow = true;
    sg.add(pole);

    const arm = new THREE.Mesh(armGeo, poleMat);
    arm.position.set(0.7, 6.1, 0);
    sg.add(arm);

    const bulb = new THREE.Mesh(bulbGeo, lampGlowMat);
    bulb.position.set(1.25, 5.95, 0);
    sg.add(bulb);

    sg.position.set(x, 0, z);
    sg.rotation.y = rotY;
    group.add(sg);
  };

  [
    [13.5, 13.5, -Math.PI * 0.75],
    [-13.5, 13.5, -Math.PI * 0.25],
    [13.5, -13.5, Math.PI * 0.75],
    [-13.5, -13.5, Math.PI * 0.25],
    [57.5, -24, Math.PI],
    [57.5, 24, Math.PI],
    [-57.5, -24, 0],
    [-57.5, 24, 0],
    [24, 57.5, -Math.PI * 0.5],
    [-24, 57.5, -Math.PI * 0.5],
    [24, -57.5, Math.PI * 0.5],
    [-24, -57.5, Math.PI * 0.5],
  ].forEach(([lx, lz, lr]) => addStreetlight(lx, lz, lr));

  // Decorative Traffic Signal Pole at NE corner of Plaza
  const sigGroup = new THREE.Group();
  const sPole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.18, 5.2, 8)), poleMat);
  sPole.position.y = 2.6;
  sigGroup.add(sPole);
  const sBox = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.55, 1.4, 0.45)), poleMat);
  sBox.position.set(0, 5.2, 0);
  sigGroup.add(sBox);
  const lightColors = ["#ef476f", "#ffd166", "#06d6a0"];
  lightColors.forEach((col, i) => {
    const bulb = new THREE.Mesh(
      trackGeo(new THREE.CircleGeometry(0.16, 12)),
      trackMat(new THREE.MeshBasicMaterial({ color: col }))
    );
    bulb.position.set(0, 5.62 - i * 0.42, -0.24);
    bulb.rotation.y = Math.PI;
    sigGroup.add(bulb);
  });
  sigGroup.position.set(10.5, 0, 10.5);
  sigGroup.rotation.y = Math.PI * 0.25;
  group.add(sigGroup);

  // --- Stylized Trees (matching collider positions + outer sidewalk greenery) ---
  group.add(buildTree(-32, -31, 1.15, "neem", tracker));
  group.add(buildTree(15.5, -34, 1.0, "marigold", tracker));
  group.add(buildTree(-14.5, 34, 1.08, "marigold", tracker));
  group.add(buildTree(34, 15.5, 1.12, "neem", tracker));
  group.add(buildTree(-34, 24, 1.0, "neem", tracker));
  group.add(buildTree(24, 34, 0.96, "marigold", tracker));
  group.add(buildTree(60.5, 42, 1.2, "neem", tracker));
  group.add(buildTree(-60.5, 42, 1.15, "marigold", tracker));
  group.add(buildTree(60.5, -42, 1.15, "marigold", tracker));
  group.add(buildTree(-60.5, -42, 1.2, "neem", tracker));

  // --- Interactive Knockable Slalom Traffic Cones ---
  const coneOrangeMat = trackMat(new THREE.MeshStandardMaterial({ color: "#ff6d00", roughness: 0.45 }));
  const coneStripeMat = trackMat(new THREE.MeshStandardMaterial({ color: "#fff8eb", roughness: 0.35 }));
  const coneBaseGeo = trackGeo(new THREE.BoxGeometry(0.56, 0.08, 0.56));
  const coneBodyGeo = trackGeo(new THREE.ConeGeometry(0.24, 0.78, 12));
  const coneBandGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.16, 0.16, 12));

  const cones: DynamicCone[] = TEST_CONES.map((spec) => {
    const cg = new THREE.Group();
    const base = new THREE.Mesh(coneBaseGeo, coneOrangeMat);
    base.position.y = 0.04;
    base.castShadow = true;
    cg.add(base);

    const body = new THREE.Mesh(coneBodyGeo, coneOrangeMat);
    body.position.y = 0.46;
    body.castShadow = true;
    cg.add(body);

    const band = new THREE.Mesh(coneBandGeo, coneStripeMat);
    band.position.y = 0.48;
    cg.add(band);

    cg.position.set(spec.x, 0, spec.z);
    group.add(cg);

    return {
      id: spec.id,
      mesh: cg,
      homeX: spec.x,
      homeZ: spec.z,
      x: spec.x,
      z: spec.z,
      vx: 0,
      vz: 0,
      tiltX: 0,
      tiltZ: 0,
      tiltVX: 0,
      tiltVZ: 0,
    };
  });

  const update = (dt: number, elapsed: number) => {
    // Gentle cloud drift
    for (let i = 0; i < clouds.length; i++) {
      clouds[i].position.x += Math.sin(elapsed * 0.03 + i) * dt * 0.35;
    }

    // Spring-damper wobbly cone physics
    for (let i = 0; i < cones.length; i++) {
      const c = cones[i];
      // Slide & damp horizontal impulse
      c.x += c.vx * dt;
      c.z += c.vz * dt;
      c.vx *= Math.exp(-5.5 * dt);
      c.vz *= Math.exp(-5.5 * dt);

      // Gentle return-to-upright wobble spring
      const k = 42;
      const d = 6.5;
      c.tiltVX += (-c.tiltX * k - c.tiltVX * d) * dt;
      c.tiltVZ += (-c.tiltZ * k - c.tiltVZ * d) * dt;
      c.tiltX += c.tiltVX * dt;
      c.tiltZ += c.tiltVZ * dt;

      // Very soft drift back home when still so players always have fresh slalom gates
      if (Math.hypot(c.vx, c.vz) < 0.05) {
        c.x += (c.homeX - c.x) * Math.min(1, dt * 0.5);
        c.z += (c.homeZ - c.z) * Math.min(1, dt * 0.5);
      }

      c.mesh.position.set(c.x, 0, c.z);
      c.mesh.rotation.set(c.tiltX, 0, c.tiltZ);
    }
  };

  return { group, cones, update };
}
