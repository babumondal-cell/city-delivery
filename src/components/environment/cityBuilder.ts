import * as THREE from "three";
import { CitySpec } from "@/data/cities/types";
import { sampleCityHeight } from "@/data/cities/allPlayableSpecs";
import { buildKolkataCity, SignalLightMesh } from "@/components/environment/kolkataCity";
import { ProceduralTexturePack } from "@/components/environment/proceduralTextures";
import { AABBCollider, createBoxCollider } from "@/utils/collision";
import { makeCanvasTexture, ResourceTracker } from "@/utils/textures";

export interface BuiltCityWorld {
  group: THREE.Group;
  colliders: AABBCollider[];
  signals: Map<string, SignalLightMesh>;
  getTramPosition: () => { x: number; z: number } | null;
  update: (dt: number, elapsed: number) => void;
}

function makeLandmarkSign(
  title: string,
  sub: string,
  bg: string,
  fg: string,
  border: string,
  tracker: ResourceTracker
): THREE.CanvasTexture {
  return tracker.trackTexture(
    makeCanvasTexture(
      512,
      144,
      (ctx, w, h) => {
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = border;
        ctx.lineWidth = 12;
        ctx.strokeRect(6, 6, w - 12, h - 12);
        ctx.fillStyle = fg;
        ctx.font = "900 44px 'Trebuchet MS', sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(title, w / 2, sub ? h * 0.4 : h * 0.5);
        if (sub) {
          ctx.font = "700 30px 'Trebuchet MS', sans-serif";
          ctx.fillText(sub, w / 2, h * 0.74);
        }
      },
      { wrap: THREE.ClampToEdgeWrapping }
    )
  );
}

/**
 * Adds bustling street-level props along roads (streetlamps, awnings, bus stops,
 * street vendor umbrellas & benches) using InstancedMesh so cities feel ALIVE with tiny draw calls!
 */
export function populateStreetProps(
  group: THREE.Group,
  xs: number[],
  zs: number[],
  validFn: (x: number, z: number) => boolean,
  tracker: ResourceTracker
): void {
  const tg = <T extends THREE.BufferGeometry>(g: T) => tracker.trackGeometry(g);
  const tm = <T extends THREE.Material>(m: T) => tracker.trackMaterial(m);
  const dummy = new THREE.Object3D();

  const lampPositions: Array<[number, number]> = [];
  const umbrellaPositions: Array<[number, number]> = [];

  xs.forEach((rx) => {
    for (let z = -220; z <= 220; z += 44) {
      if (zs.some((rz) => Math.abs(z - rz) < 18)) continue;
      if (validFn(rx + 12.2, z)) lampPositions.push([rx + 12.2, z]);
      if (validFn(rx - 12.2, z + 22)) lampPositions.push([rx - 12.2, z + 22]);
      if (z % 88 === 0 && validFn(rx + 13.8, z + 10)) umbrellaPositions.push([rx + 13.8, z + 10]);
    }
  });
  zs.forEach((rz) => {
    for (let x = -220; x <= 220; x += 48) {
      if (xs.some((rx) => Math.abs(x - rx) < 18)) continue;
      if (validFn(x, rz + 12.2)) lampPositions.push([x, rz + 12.2]);
      if (x % 96 === 0 && validFn(x + 10, rz - 13.8)) umbrellaPositions.push([x + 10, rz - 13.8]);
    }
  });

  if (lampPositions.length > 0) {
    const poleMat = tm(new THREE.MeshStandardMaterial({ color: "#2d3748", metalness: 0.6, roughness: 0.45 }));
    const bulbMat = tm(new THREE.MeshBasicMaterial({ color: "#fff3b0" }));
    const poleInst = new THREE.InstancedMesh(tg(new THREE.CylinderGeometry(0.14, 0.2, 7.2, 6)), poleMat, lampPositions.length);
    const bulbInst = new THREE.InstancedMesh(tg(new THREE.SphereGeometry(0.42, 8, 8)), bulbMat, lampPositions.length);
    lampPositions.forEach(([x, z], i) => {
      dummy.position.set(x, 3.6, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poleInst.setMatrixAt(i, dummy.matrix);
      dummy.position.set(x, 7.3, z);
      dummy.updateMatrix();
      bulbInst.setMatrixAt(i, dummy.matrix);
    });
    group.add(poleInst, bulbInst);
  }

  if (umbrellaPositions.length > 0) {
    const umbColors = ["#ef4444", "#facc15", "#0ea5e9", "#ec4899"];
    const umbMat = tm(new THREE.MeshStandardMaterial({ color: "#ff9f1c", roughness: 0.55 }));
    const standMat = tm(new THREE.MeshStandardMaterial({ color: "#78350f", roughness: 0.85 }));
    const coneInst = new THREE.InstancedMesh(tg(new THREE.ConeGeometry(2.1, 1.0, 8)), umbMat, umbrellaPositions.length);
    const postInst = new THREE.InstancedMesh(tg(new THREE.CylinderGeometry(0.08, 0.1, 2.8, 6)), standMat, umbrellaPositions.length);
    const col = new THREE.Color();
    umbrellaPositions.forEach(([x, z], i) => {
      dummy.position.set(x, 1.4, z);
      dummy.updateMatrix();
      postInst.setMatrixAt(i, dummy.matrix);
      dummy.position.set(x, 2.9, z);
      dummy.updateMatrix();
      coneInst.setMatrixAt(i, dummy.matrix);
      col.set(umbColors[i % umbColors.length]);
      coneInst.setColorAt(i, col);
    });
    if (coneInst.instanceColor) coneInst.instanceColor.needsUpdate = true;
    group.add(postInst, coneInst);
  }
}

/**
 * Unified builder for ALL 7 playable Indian cities!
 * - Kolkata delegates to its rich bespoke `kolkataCity.ts` world.
 * - Delhi, Mumbai, Bengaluru, Chennai, Hyderabad, and Jaipur each build their own
 *   unique water/coast/lake geography, recognizable 3D landmarks, architectural skyline,
 *   local traffic signals, streetlamps, awnings & vendor stalls.
 */
export function buildCityWorld(
  spec: CitySpec,
  textures: ProceduralTexturePack,
  tracker: ResourceTracker
): BuiltCityWorld {
  if (spec.id === "kolkata") {
    const kol = buildKolkataCity(textures, tracker);
    return {
      group: kol.group,
      colliders: kol.colliders,
      signals: kol.signals,
      getTramPosition: kol.getTramPosition,
      update: kol.update,
    };
  }

  const group = new THREE.Group();
  const colliders: AABBCollider[] = [];
  const signals = new Map<string, SignalLightMesh>();
  const tg = <T extends THREE.BufferGeometry>(g: T) => tracker.trackGeometry(g);
  const tm = <T extends THREE.Material>(m: T) => tracker.trackMaterial(m);
  const dummy = new THREE.Object3D();

  // --- City-Specific Sky Dome ---
  const skyMat = tm(
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(spec.palette.skyTop) },
        midColor: { value: new THREE.Color(spec.palette.skyMid) },
        horizonColor: { value: new THREE.Color(spec.palette.skyHorizon) },
        sunDir: { value: new THREE.Vector3(0.45, 0.55, 0.68).normalize() },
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
          vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.28, h));
          col = mix(col, topColor, smoothstep(0.28, 0.85, h));
          float sunDot = max(dot(dir, sunDir), 0.0);
          col += vec3(1.0, 0.94, 0.72) * pow(sunDot, 42.0) * 0.5;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );
  group.add(new THREE.Mesh(tg(new THREE.SphereGeometry(520, 22, 12)), skyMat));

  // Water texture shared for Mumbai Arabian Sea, Chennai Bay of Bengal, Hyderabad Hussain Sagar
  const waterTex = tracker.trackTexture(
    makeCanvasTexture(
      256,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = spec.palette.riverColor;
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = "rgba(215, 245, 255, 0.28)";
        for (let i = 0; i < 42; i++) {
          ctx.fillRect((i * 59) % w, (i * 43) % h, 26 + (i % 4) * 10, 4);
        }
      },
      { repeatX: 6, repeatY: 12 }
    )
  );
  const waterMat = tm(new THREE.MeshStandardMaterial({ map: waterTex, roughness: 0.22, metalness: 0.28 }));
  const sandMat = tm(new THREE.MeshStandardMaterial({ color: "#f6d58e", roughness: 0.94 }));
  const sidewalkMat = tm(new THREE.MeshStandardMaterial({ map: textures.sidewalkTile, roughness: 0.88 }));
  const turfMat = tm(new THREE.MeshStandardMaterial({ map: textures.turfPattern, roughness: 0.94 }));
  const asphaltMat = tm(new THREE.MeshStandardMaterial({ color: spec.palette.asphalt, roughness: 0.88 }));
  const whiteMat = tm(new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.36 }));
  const redStoneMat = tm(new THREE.MeshStandardMaterial({ color: "#b84b39", roughness: 0.72 }));
  const sandstoneMat = tm(new THREE.MeshStandardMaterial({ color: "#d4a373", roughness: 0.68 }));
  const goldMat = tm(new THREE.MeshStandardMaterial({ color: "#eab308", roughness: 0.3, metalness: 0.5 }));
  const glassMat = tm(new THREE.MeshStandardMaterial({ color: "#38bdf8", roughness: 0.14, metalness: 0.68 }));

  // Base ground
  const basePlane = new THREE.Mesh(tg(new THREE.PlaneGeometry(700, 700)), sidewalkMat);
  basePlane.rotation.x = -Math.PI * 0.5;
  basePlane.position.y = -0.04;
  basePlane.receiveShadow = true;
  group.add(basePlane);

  // Perimeter city walls
  const B = spec.worldHalfSize - 6;
  colliders.push(createBoxCollider("b_n", 0, B, B * 2.2, 4, 10, 0, "wall"));
  colliders.push(createBoxCollider("b_s", 0, -B, B * 2.2, 4, 10, 0, "wall"));
  colliders.push(createBoxCollider("b_e", B, 0, 4, B * 2.2, 10, 0, "wall"));
  colliders.push(createBoxCollider("b_w", -B, 0, 4, B * 2.2, 10, 0, "wall"));

  // City-specific coastal/lake geography
  if (spec.id === "mumbai") {
    const sea = new THREE.Mesh(tg(new THREE.PlaneGeometry(250, 700)), waterMat);
    sea.rotation.x = -Math.PI * 0.5;
    sea.position.set(-217, -1.65, 0);
    group.add(sea);
    // Juhu Beach golden sand curve at North coast
    const beach = new THREE.Mesh(tg(new THREE.PlaneGeometry(110, 170)), sandMat);
    beach.rotation.x = -Math.PI * 0.5;
    beach.position.set(-142, 0.01, 195);
    group.add(beach);
    // Colorful Juhu umbrellas
    const uc = ["#ef4444", "#facc15", "#0ea5e9", "#ec4899"];
    for (let i = 0; i < 8; i++) {
      const u = new THREE.Mesh(
        tg(new THREE.ConeGeometry(2.8, 1.3, 8)),
        tm(new THREE.MeshStandardMaterial({ color: uc[i % 4], roughness: 0.5 }))
      );
      u.position.set(-116 - (i % 2) * 14, 2.2, 132 + i * 14);
      group.add(u);
    }
    // Seawall rail along Marine Drive (leaves Sea Link gap at Z=0 & Z=95)
    colliders.push(createBoxCollider("mb_sea_s", -92, -120, 2.5, 220, 3, 0, "wall"));
    colliders.push(createBoxCollider("mb_sea_m", -92, 47.5, 2.5, 70, 3, 0, "wall"));
  } else if (spec.id === "chennai") {
    const bay = new THREE.Mesh(tg(new THREE.PlaneGeometry(220, 700)), waterMat);
    bay.rotation.x = -Math.PI * 0.5;
    bay.position.set(272, -1.65, 0);
    group.add(bay);
    const marina = new THREE.Mesh(tg(new THREE.PlaneGeometry(48, 560)), sandMat);
    marina.rotation.x = -Math.PI * 0.5;
    marina.position.set(139, 0.01, 0);
    group.add(marina);
    colliders.push(createBoxCollider("ch_sea", 162, 0, 2.5, 560, 3, 0, "wall"));
  } else if (spec.id === "hyderabad") {
    // Central Hussain Sagar Lake!
    const lake = new THREE.Mesh(tg(new THREE.CircleGeometry(78, 36)), waterMat);
    lake.rotation.x = -Math.PI * 0.5;
    lake.scale.set(1.12, 0.9, 1);
    lake.position.set(0, -1.35, 0);
    group.add(lake);
    // Tank Bund scenic lakeside causeways (flush with surrounding roads at y=0.25!)
    const ewCause = new THREE.Mesh(tg(new THREE.BoxGeometry(182, 1.8, 21)), asphaltMat);
    ewCause.position.set(0, -0.65, 0);
    group.add(ewCause);
    const nsCause = new THREE.Mesh(tg(new THREE.BoxGeometry(21, 1.8, 182)), asphaltMat);
    nsCause.position.set(0, -0.65, 0);
    group.add(nsCause);
    // Iconic towering stone monolith statue in Hussain Sagar!
    const ped = new THREE.Mesh(tg(new THREE.CylinderGeometry(7, 9, 5, 12)), whiteMat);
    ped.position.set(-28, 1.5, 28);
    group.add(ped);
    const stat = new THREE.Mesh(tg(new THREE.CylinderGeometry(2.4, 3.8, 22, 10)), tm(new THREE.MeshStandardMaterial({ color: "#cbd5e1", roughness: 0.5 })));
    stat.position.set(-28, 15, 28);
    group.add(stat);
  }

  // --- Connected Road Network + Markings from CitySpec ---
  const nodeMap = new Map(spec.nodes.map((n) => [n.id, n]));
  const dashGeo = tg(new THREE.PlaneGeometry(0.35, 4.6));
  const dashMat = tm(new THREE.MeshBasicMaterial({ color: "#fff7e6" }));
  const divMat = tm(new THREE.MeshBasicMaterial({ color: "#facc15" }));
  const dashes: THREE.Matrix4[] = [];
  const divs: THREE.Matrix4[] = [];

  spec.segments.forEach((seg) => {
    const a = nodeMap.get(seg.from);
    const b = nodeMap.get(seg.to);
    if (!a || !b) return;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz);
    const cx = (a.x + b.x) * 0.5;
    const cz = (a.z + b.z) * 0.5;
    const isEW = Math.abs(dx) > Math.abs(dz);
    const deckY = seg.isBridge ? seg.peakY ?? 4.2 : 0.02;

    const isMumbaiSeaRamp = spec.id === "mumbai" && seg.isBridge && isEW;
    if (isMumbaiSeaRamp) {
      // Elevated flat sea span (x: -175..-101) + smooth east approach ramp (x: -101..-75) rising LEFT!
      const flatDeck = new THREE.Mesh(tg(new THREE.BoxGeometry(74, 1.2, seg.width)), asphaltMat);
      flatDeck.position.set(-138, deckY - 0.6, cz);
      flatDeck.receiveShadow = true;
      group.add(flatDeck);

      const ramp = new THREE.Mesh(tg(new THREE.BoxGeometry(27, 0.9, seg.width)), asphaltMat);
      ramp.position.set(-88, 1.8, cz);
      ramp.rotation.z = -Math.atan2(4.5, 26); // Right side (-75) = 0, Left side (-101) = 4.5!
      ramp.receiveShadow = true;
      group.add(ramp);
    } else {
      const road = new THREE.Mesh(
        tg(new THREE.BoxGeometry(isEW ? len + seg.width : seg.width, seg.isBridge ? 0.6 : 0.04, isEW ? seg.width : len + seg.width)),
        asphaltMat
      );
      road.position.set(cx, seg.isBridge ? Math.max(0.02, deckY - 0.3) : 0.02, cz);
      road.receiveShadow = true;
      group.add(road);
    }

    const steps = Math.floor(len / 14);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const mx = a.x + dx * t;
      const mz = a.z + dz * t;
      const my = Math.max(0.045, sampleCityHeight(spec.id, mx, mz).height + 0.04);
      dummy.position.set(mx, my, mz);
      dummy.rotation.set(-Math.PI * 0.5, 0, isEW ? Math.PI * 0.5 : 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      divs.push(dummy.matrix.clone());
      [-seg.width * 0.25, seg.width * 0.25].forEach((off) => {
        dummy.position.set(isEW ? mx : mx + off, my, isEW ? mz + off : mz);
        dummy.updateMatrix();
        dashes.push(dummy.matrix.clone());
      });
    }
  });

  if (dashes.length) {
    const di = new THREE.InstancedMesh(dashGeo, dashMat, dashes.length);
    dashes.forEach((m, i) => di.setMatrixAt(i, m));
    group.add(di);
  }
  if (divs.length) {
    const dvi = new THREE.InstancedMesh(tg(new THREE.PlaneGeometry(0.4, 6)), divMat, divs.length);
    divs.forEach((m, i) => dvi.setMatrixAt(i, m));
    group.add(dvi);
  }

  // --- Signal Poles ---
  const poleMat = tm(new THREE.MeshStandardMaterial({ color: "#1f2937", metalness: 0.6 }));
  spec.signalNodeIds.forEach((id) => {
    const n = nodeMap.get(id);
    if (!n) return;
    const pole = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.18, 0.24, 7.6, 8)), poleMat);
    pole.position.set(n.x + 11.5, 3.8, n.z + 11.5);
    group.add(pole);
    const ewGreen = tm(new THREE.MeshBasicMaterial({ color: "#22c55e" }));
    const ewRed = tm(new THREE.MeshBasicMaterial({ color: "#450a0a" }));
    const nsGreen = tm(new THREE.MeshBasicMaterial({ color: "#052e16" }));
    const nsRed = tm(new THREE.MeshBasicMaterial({ color: "#ef4444" }));
    const bg = tg(new THREE.CircleGeometry(0.32, 10));
    const m1 = new THREE.Mesh(bg, ewGreen);
    m1.position.set(n.x + 12.0, 6.8, n.z + 11.5);
    m1.rotation.y = Math.PI * 0.5;
    const m2 = new THREE.Mesh(bg, ewRed);
    m2.position.set(n.x + 12.0, 7.6, n.z + 11.5);
    m2.rotation.y = Math.PI * 0.5;
    const m3 = new THREE.Mesh(bg, nsGreen);
    m3.position.set(n.x + 11.5, 6.8, n.z + 12.0);
    const m4 = new THREE.Mesh(bg, nsRed);
    m4.position.set(n.x + 11.5, 7.6, n.z + 12.0);
    group.add(m1, m2, m3, m4);
    signals.set(id, { nodeId: id, ewGreen, ewRed, nsGreen, nsRed });
  });

  // --- City-Specific Iconic 3D Landmarks ---
  let animatedSpinner: THREE.Object3D | null = null;
  const boats: Array<{ mesh: THREE.Object3D; baseY: number; phase: number }> = [];

  if (spec.id === "delhi") {
    // 1. INDIA GATE (Grand sandstone arch spanning Kartavya Path!)
    const ig = new THREE.Group();
    ig.position.set(0, 0, 0);
    [-12, 12].forEach((px) => {
      const pier = new THREE.Mesh(tg(new THREE.BoxGeometry(9, 24, 10)), sandstoneMat);
      pier.position.set(px, 12, 0);
      pier.castShadow = true;
      ig.add(pier);
      colliders.push(createBoxCollider(`ig_${px}`, px, 0, 9, 10, 24, 0, "building"));
    });
    const topArch = new THREE.Mesh(tg(new THREE.BoxGeometry(34, 8, 11)), sandstoneMat);
    topArch.position.set(0, 28, 0);
    ig.add(topArch);
    const igCap = new THREE.Mesh(tg(new THREE.BoxGeometry(36, 2.2, 12.5)), redStoneMat);
    igCap.position.set(0, 33, 0);
    ig.add(igCap);
    group.add(ig);

    // 2. CONNAUGHT PLACE (4 curved white Georgian colonnade blocks leaving N/S/E/W roads open!)
    for (let q = 0; q < 4; q++) {
      const startA = q * Math.PI * 0.5 + 0.34;
      const arc = new THREE.Mesh(
        tg(new THREE.TorusGeometry(28, 4.6, 8, 12, Math.PI * 0.5 - 0.68)),
        whiteMat
      );
      arc.rotation.x = Math.PI * 0.5;
      arc.rotation.z = startA;
      arc.position.set(0, 5.2, 95);
      arc.scale.set(1, 1, 1.35);
      group.add(arc);
    }
    // Green inner park disc
    const cpPark = new THREE.Mesh(tg(new THREE.CircleGeometry(14, 24)), turfMat);
    cpPark.rotation.x = -Math.PI * 0.5;
    cpPark.position.set(0, 0.06, 95);
    group.add(cpPark);

    // 3. RED FORT
    const rf = new THREE.Group();
    rf.position.set(142, 0, 142);
    const rfBase = new THREE.Mesh(tg(new THREE.BoxGeometry(44, 14, 34)), redStoneMat);
    rfBase.position.set(0, 7, 0);
    rfBase.castShadow = true;
    rf.add(rfBase);
    [-16, 16].forEach((tx) => {
      const tower = new THREE.Mesh(tg(new THREE.CylinderGeometry(4.5, 5.2, 22, 10)), redStoneMat);
      tower.position.set(tx, 11, 15);
      rf.add(tower);
      const dome = new THREE.Mesh(tg(new THREE.SphereGeometry(4.6, 12, 8)), whiteMat);
      dome.position.set(tx, 23, 15);
      rf.add(dome);
    });
    const rfSign = new THREE.Mesh(
      tg(new THREE.BoxGeometry(16, 3.2, 0.6)),
      tm(new THREE.MeshBasicMaterial({ map: makeLandmarkSign("RED FORT", "लाल किला", "#7f1d1d", "#fef08a", "#fff", tracker) }))
    );
    rfSign.position.set(0, 11, 17.5);
    rf.add(rfSign);
    group.add(rf);
    colliders.push(createBoxCollider("red_fort", 142, 142, 44, 34, 24, 0, "building"));

    // 4. QUTUB MINAR (Tall tapering fluted sandstone tower!)
    const qm = new THREE.Group();
    qm.position.set(-142, 0, -142);
    const tower = new THREE.Mesh(tg(new THREE.CylinderGeometry(3.4, 7.6, 56, 14)), redStoneMat);
    tower.position.y = 28;
    qm.add(tower);
    [14, 28, 42].forEach((by, i) => {
      const bal = new THREE.Mesh(tg(new THREE.TorusGeometry(6.8 - i * 1.15, 0.7, 6, 16)), whiteMat);
      bal.rotation.x = Math.PI * 0.5;
      bal.position.y = by;
      qm.add(bal);
    });
    group.add(qm);
    colliders.push(createBoxCollider("qutub_minar", -142, -142, 16, 16, 56, 0, "building"));

    // 5. LOTUS TEMPLE (Blooming white marble petals over blue pool!)
    const lt = new THREE.Group();
    lt.position.set(142, 0, -142);
    const ltPool = new THREE.Mesh(tg(new THREE.CircleGeometry(24, 24)), waterMat);
    ltPool.rotation.x = -Math.PI * 0.5;
    ltPool.position.y = 0.08;
    lt.add(ltPool);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const petal = new THREE.Mesh(tg(new THREE.ConeGeometry(6.2, 22, 6)), whiteMat);
      petal.position.set(Math.cos(a) * 8.5, 9, Math.sin(a) * 8.5);
      petal.rotation.z = -Math.cos(a) * 0.34;
      petal.rotation.x = Math.sin(a) * 0.34;
      lt.add(petal);
    }
    group.add(lt);
    colliders.push(createBoxCollider("lotus_temple", 142, -142, 26, 26, 22, 0, "building"));
  } else if (spec.id === "mumbai") {
    // 1. GATEWAY OF INDIA
    const gw = new THREE.Group();
    gw.position.set(-98, 0, -145);
    const gwBody = new THREE.Mesh(tg(new THREE.BoxGeometry(10, 22, 26)), sandstoneMat);
    gwBody.position.set(0, 11, 0);
    gwBody.castShadow = true;
    gw.add(gwBody);
    const gwArch = new THREE.Mesh(tg(new THREE.BoxGeometry(10.8, 12, 11)), waterMat);
    gwArch.position.set(0, 6, 0);
    gw.add(gwArch);
    const gwDome = new THREE.Mesh(tg(new THREE.SphereGeometry(6.5, 14, 10)), sandstoneMat);
    gwDome.position.set(0, 23, 0);
    gw.add(gwDome);
    group.add(gw);
    colliders.push(createBoxCollider("gateway", -98, -145, 12, 26, 26, 0, "building"));

    // 2. BANDRA-WORLI SEA LINK (Soaring white cable-stayed V-pylons!)
    [-125].forEach((px) => {
      [0, 95].forEach((pz) => {
        const pylonL = new THREE.Mesh(tg(new THREE.BoxGeometry(2.6, 48, 2.4)), whiteMat);
        pylonL.position.set(px, 24, pz - 11);
        pylonL.rotation.x = 0.14;
        const pylonR = new THREE.Mesh(tg(new THREE.BoxGeometry(2.6, 48, 2.4)), whiteMat);
        pylonR.position.set(px, 24, pz + 11);
        pylonR.rotation.x = -0.14;
        group.add(pylonL, pylonR);
        for (let c = 1; c <= 5; c++) {
          const len = 18 + c * 6;
          const cable = new THREE.Mesh(tg(new THREE.CylinderGeometry(0.11, 0.11, len, 4)), whiteMat);
          cable.position.set(px - c * 4.5, 22 - c * 2, pz - 9);
          cable.rotation.z = -0.58;
          group.add(cable);
        }
      });
    });

    // 3. CST TERMINUS (Victorian Gothic dome & twin spires)
    const cst = new THREE.Group();
    cst.position.set(60, 0, -48);
    const cstBody = new THREE.Mesh(tg(new THREE.BoxGeometry(42, 16, 26)), sandstoneMat);
    cstBody.position.set(0, 8, 0);
    cstBody.castShadow = true;
    cst.add(cstBody);
    const cstDome = new THREE.Mesh(tg(new THREE.SphereGeometry(8.5, 14, 10)), redStoneMat);
    cstDome.position.set(0, 20, 0);
    cst.add(cstDome);
    [-17, 17].forEach((sx) => {
      const sp = new THREE.Mesh(tg(new THREE.ConeGeometry(3.2, 16, 8)), redStoneMat);
      sp.position.set(sx, 22, 10);
      cst.add(sp);
    });
    group.add(cst);
    colliders.push(createBoxCollider("cst", 60, -48, 42, 26, 26, 0, "building"));

    // Bobbing boats in Arabian Sea!
    for (let i = 0; i < 6; i++) {
      const boat = new THREE.Mesh(tg(new THREE.BoxGeometry(3.2, 1.4, 8.5)), whiteMat);
      boat.position.set(-125 - (i % 2) * 32, -0.9, -150 + i * 48);
      group.add(boat);
      boats.push({ mesh: boat, baseY: -0.9, phase: i * 1.1 });
    }
  } else if (spec.id === "bengaluru") {
    // 1. VIDHANA SOUDHA
    const vs = new THREE.Group();
    vs.position.set(-45, 0, 45);
    const vsBody = new THREE.Mesh(tg(new THREE.BoxGeometry(46, 15, 30)), whiteMat);
    vsBody.position.set(0, 7.5, 0);
    vsBody.castShadow = true;
    vs.add(vsBody);
    const vsDome = new THREE.Mesh(tg(new THREE.SphereGeometry(9, 16, 12)), whiteMat);
    vsDome.position.set(0, 19, 0);
    vsDome.scale.set(1, 1.15, 1);
    vs.add(vsDome);
    const vsSpire = new THREE.Mesh(tg(new THREE.ConeGeometry(1.1, 6, 8)), goldMat);
    vsSpire.position.set(0, 31, 0);
    vs.add(vsSpire);
    group.add(vs);
    colliders.push(createBoxCollider("vidhana", -45, 45, 46, 30, 26, 0, "building"));

    // 2. CUBBON PARK lawn & bandstand
    const cub = new THREE.Mesh(tg(new THREE.PlaneGeometry(68, 68)), turfMat);
    cub.rotation.x = -Math.PI * 0.5;
    cub.position.set(-45, 0.02, -45);
    group.add(cub);
    const gaz = new THREE.Mesh(tg(new THREE.ConeGeometry(7, 5, 8)), whiteMat);
    gaz.position.set(-45, 6.5, -45);
    group.add(gaz);

    // 3. LALBAGH GLASS HOUSE
    const lg = new THREE.Mesh(tg(new THREE.CylinderGeometry(11, 11, 34, 14, 1, false, 0, Math.PI)), glassMat);
    lg.rotation.z = Math.PI * 0.5;
    lg.rotation.y = Math.PI * 0.5;
    lg.position.set(45, 0.5, -135);
    group.add(lg);
    colliders.push(createBoxCollider("lalbagh", 45, -135, 34, 22, 12, 0, "building"));

    // 4. UB CITY champagne skyscrapers
    [[135, 135, 58, 18], [154, 126, 44, 16], [122, 148, 36, 15]].forEach(([x, z, h, w]) => {
      const tw = new THREE.Mesh(tg(new THREE.BoxGeometry(w, h, w)), tm(new THREE.MeshStandardMaterial({ color: "#e9d8a6", metalness: 0.45, roughness: 0.25 })));
      tw.position.set(x, h * 0.5, z);
      group.add(tw);
      colliders.push(createBoxCollider(`ub_${x}`, x, z, w, w, h, 0, "building"));
    });

    // 5. Elevated MG Road Metro Viaduct + grounded support piers!
    const metro = new THREE.Mesh(tg(new THREE.BoxGeometry(360, 1.8, 7.5)), whiteMat);
    metro.position.set(0, 12.5, 0);
    group.add(metro);
    [-135, -45, 45, 135].forEach((px) => {
      const pier = new THREE.Mesh(tg(new THREE.CylinderGeometry(1.1, 1.35, 12.5, 10)), whiteMat);
      pier.position.set(px, 6.25, 0);
      group.add(pier);
    });
  } else if (spec.id === "chennai") {
    // 1. KAPALEESHWARAR TEMPLE (Multi-tiered rainbow Dravidian Gopuram!)
    const gopColors = ["#f97316", "#ec4899", "#eab308", "#14b8a6", "#ef4444", "#3b82f6"];
    const kt = new THREE.Group();
    kt.position.set(-30, 0, -135);
    for (let t = 0; t < 6; t++) {
      const w = 22 - t * 2.8;
      const d = 14 - t * 1.5;
      const tier = new THREE.Mesh(
        tg(new THREE.BoxGeometry(w, 5.2, d)),
        tm(new THREE.MeshStandardMaterial({ color: gopColors[t], roughness: 0.5 }))
      );
      tier.position.set(0, 2.6 + t * 5.2, 0);
      kt.add(tier);
    }
    const kalash = new THREE.Mesh(tg(new THREE.BoxGeometry(9, 2.4, 4)), goldMat);
    kalash.position.set(0, 33.5, 0);
    kt.add(kalash);
    const tank = new THREE.Mesh(tg(new THREE.PlaneGeometry(34, 24)), waterMat);
    tank.rotation.x = -Math.PI * 0.5;
    tank.position.set(0, 0.08, 26);
    kt.add(tank);
    group.add(kt);
    colliders.push(createBoxCollider("kapaleeshwarar", -30, -135, 24, 16, 32, 0, "building"));

    // 2. CHENNAI CENTRAL (Brick-red clocktower station!)
    const cc = new THREE.Group();
    cc.position.set(-120, 0, 45);
    const ccBody = new THREE.Mesh(tg(new THREE.BoxGeometry(40, 14, 24)), redStoneMat);
    ccBody.position.set(0, 7, 0);
    ccBody.castShadow = true;
    cc.add(ccBody);
    const ccClock = new THREE.Mesh(tg(new THREE.BoxGeometry(8, 26, 8)), redStoneMat);
    ccClock.position.set(0, 13, 8);
    cc.add(ccClock);
    const ccSpire = new THREE.Mesh(tg(new THREE.ConeGeometry(5.5, 7, 4)), whiteMat);
    ccSpire.position.set(0, 29, 8);
    cc.add(ccSpire);
    group.add(cc);
    colliders.push(createBoxCollider("chennai_central", -120, 45, 40, 24, 28, 0, "building"));

    // 3. MARINA BEACH LIGHTHOUSE
    const lh = new THREE.Mesh(tg(new THREE.CylinderGeometry(2.6, 4.4, 38, 12)), whiteMat);
    lh.position.set(145, 19, -20);
    group.add(lh);
    const lhBand = new THREE.Mesh(tg(new THREE.CylinderGeometry(3.2, 3.6, 10, 12)), redStoneMat);
    lhBand.position.set(145, 24, -20);
    group.add(lhBand);

    // 4. FORT ST. GEORGE
    const fg = new THREE.Mesh(tg(new THREE.BoxGeometry(36, 12, 26)), whiteMat);
    fg.position.set(60, 6, 135);
    group.add(fg);
    colliders.push(createBoxCollider("fort_st_george", 60, 135, 36, 26, 12, 0, "building"));
  } else if (spec.id === "hyderabad") {
    // 1. CHARMINAR (Iconic square cream monument with 4 towering minarets!)
    const cm = new THREE.Group();
    cm.position.set(-45, 0, -135);
    const body = new THREE.Mesh(tg(new THREE.BoxGeometry(22, 16, 22)), tm(new THREE.MeshStandardMaterial({ color: "#fef3c7", roughness: 0.55 })));
    body.position.y = 8;
    cm.add(body);
    [[-10, -10], [10, -10], [-10, 10], [10, 10]].forEach(([mx, mz]) => {
      const m = new THREE.Mesh(tg(new THREE.CylinderGeometry(2.4, 3.1, 36, 10)), whiteMat);
      m.position.set(mx, 18, mz);
      cm.add(m);
      const dome = new THREE.Mesh(tg(new THREE.SphereGeometry(2.8, 10, 8)), whiteMat);
      dome.position.set(mx, 36.5, mz);
      cm.add(dome);
    });
    group.add(cm);
    colliders.push(createBoxCollider("charminar", -45, -135, 24, 24, 34, 0, "building"));

    // 2. GOLCONDA FORT hill battlements
    const gf = new THREE.Mesh(tg(new THREE.ConeGeometry(34, 24, 7)), sandstoneMat);
    gf.position.set(-135, 12, -45);
    group.add(gf);
    const gfWall = new THREE.Mesh(tg(new THREE.BoxGeometry(36, 8, 22)), sandstoneMat);
    gfWall.position.set(-135, 22, -45);
    group.add(gfWall);
    colliders.push(createBoxCollider("golconda", -135, -45, 42, 42, 24, 0, "building"));

    // 3. HITEC CITY Cyber Tower
    const ct = new THREE.Mesh(tg(new THREE.CylinderGeometry(16, 16, 36, 18)), glassMat);
    ct.position.set(135, 18, 135);
    group.add(ct);
    colliders.push(createBoxCollider("hitec", 135, 135, 34, 34, 36, 0, "building"));
  } else if (spec.id === "jaipur") {
    const pinkMat = tm(new THREE.MeshStandardMaterial({ color: "#e07a6d", roughness: 0.62 }));
    const pinkDeep = tm(new THREE.MeshStandardMaterial({ color: "#c95f4e", roughness: 0.66 }));

    // 1. HAWA MAHAL (Stepped 5-story honeycomb pink sandstone facade facing Badi Chaupar!)
    const hm = new THREE.Group();
    hm.position.set(45, 0, 24);
    for (let floor = 0; floor < 5; floor++) {
      const w = 32 - floor * 4.2;
      const tier = new THREE.Mesh(tg(new THREE.BoxGeometry(w, 5.2, 8 - floor * 0.6)), floor % 2 === 0 ? pinkMat : pinkDeep);
      tier.position.set(0, 2.6 + floor * 5.2, 0);
      hm.add(tier);
      // Cream window arch dots
      for (let x = -w * 0.38; x <= w * 0.38; x += 4.2) {
        const win = new THREE.Mesh(tg(new THREE.BoxGeometry(1.8, 2.6, 0.5)), whiteMat);
        win.position.set(x, 2.6 + floor * 5.2, -(8 - floor * 0.6) * 0.5 - 0.1);
        hm.add(win);
      }
    }
    group.add(hm);
    colliders.push(createBoxCollider("hawa_mahal", 45, 24, 32, 10, 28, 0, "building"));

    // 2. CITY PALACE (Peacock-teal gate & chhatris)
    const cp = new THREE.Mesh(tg(new THREE.BoxGeometry(40, 14, 28)), pinkMat);
    cp.position.set(-45, 7, 45);
    group.add(cp);
    const gate = new THREE.Mesh(tg(new THREE.BoxGeometry(12, 10, 2)), tm(new THREE.MeshStandardMaterial({ color: "#14b8a6", roughness: 0.4 })));
    gate.position.set(-45, 5, 30.8);
    group.add(gate);
    colliders.push(createBoxCollider("city_palace", -45, 45, 40, 28, 18, 0, "building"));

    // 3. ALBERT HALL MUSEUM (west of Johari Bazaar so X=0 road stays clear!)
    const ah = new THREE.Mesh(tg(new THREE.BoxGeometry(44, 14, 24)), sandstoneMat);
    ah.position.set(-45, 7, -135);
    group.add(ah);
    [-14, 0, 14].forEach((dx) => {
      const dm = new THREE.Mesh(tg(new THREE.SphereGeometry(5.5, 12, 10)), whiteMat);
      dm.position.set(-45 + dx, 15.5, -135);
      group.add(dm);
    });
    colliders.push(createBoxCollider("albert_hall", -45, -135, 44, 24, 22, 0, "building"));

    // 4. AMER FORT hilltop ramparts
    const af = new THREE.Mesh(tg(new THREE.BoxGeometry(48, 28, 32)), sandstoneMat);
    af.position.set(135, 14, 135);
    group.add(af);
    colliders.push(createBoxCollider("amer_fort", 135, 135, 48, 32, 28, 0, "building"));
  }

  // --- Dense Street-Hugging City Buildings (InstancedMesh, low draw calls!) ---
  const xs = Array.from(new Set(spec.nodes.map((n) => n.x)));
  const zs = Array.from(new Set(spec.nodes.map((n) => n.z)));
  const bldgColors = spec.palette.buildingColors;
  const buckets: THREE.Matrix4[][] = bldgColors.map(() => []);
  const bGeo = tg(new THREE.BoxGeometry(1, 1, 1));

  let seed = 9187 + spec.id.charCodeAt(0) * 131;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const canPlace = (x: number, z: number, pad = 16): boolean => {
    if (xs.some((rx) => Math.abs(x - rx) < 10.5 + pad * 0.6)) return false;
    if (zs.some((rz) => Math.abs(z - rz) < 10.5 + pad * 0.6)) return false;
    if (spec.landmarks.some((lm) => Math.hypot(x - lm.x, z - lm.z) < 38)) return false;
    if (spec.id === "mumbai" && x < -84) return false;
    if (spec.id === "chennai" && x > 108) return false;
    if (spec.id === "hyderabad" && Math.hypot(x * 0.9, z * 1.1) < 92) return false;
    return true;
  };

  for (let gx = -240; gx <= 240; gx += 26) {
    for (let gz = -240; gz <= 240; gz += 26) {
      if (!canPlace(gx, gz, 14)) continue;
      const w = 15 + rand() * 7;
      const d = 15 + rand() * 7;
      const h = (spec.id === "bengaluru" || spec.id === "mumbai" ? 16 : 10) + rand() * (spec.id === "bengaluru" ? 36 : 22);
      const ci = Math.floor(rand() * bldgColors.length);
      dummy.position.set(gx, h * 0.5, gz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(w, h, d);
      dummy.updateMatrix();
      buckets[ci].push(dummy.matrix.clone());
      colliders.push(createBoxCollider(`cb_${gx}_${gz}`, gx, gz, w, d, h, 0, "building"));
    }
  }

  buckets.forEach((mats, idx) => {
    if (!mats.length) return;
    const fTex = textures.facadePalette(bldgColors[idx], "#fff5e1", 3);
    const inst = new THREE.InstancedMesh(bGeo, tm(new THREE.MeshStandardMaterial({ map: fTex, roughness: 0.76 })), mats.length);
    mats.forEach((m, i) => inst.setMatrixAt(i, m));
    inst.receiveShadow = true;
    group.add(inst);
  });

  // --- Trees (pink flowering tabebuias in Bengaluru, palms in Mumbai/Chennai!) ---
  const treeCoords: Array<[number, number]> = [];
  xs.forEach((rx) => {
    for (let z = -220; z <= 220; z += 34) {
      if (zs.some((rz) => Math.abs(z - rz) < 16)) continue;
      if (canPlace(rx + 14.5, z, 4)) treeCoords.push([rx + 14.5, z]);
      if (canPlace(rx - 14.5, z + 17, 4)) treeCoords.push([rx - 14.5, z + 17]);
    }
  });
  if (treeCoords.length) {
    const trunkInst = new THREE.InstancedMesh(
      tg(new THREE.CylinderGeometry(0.42, 0.56, 4.4, 6)),
      tm(new THREE.MeshStandardMaterial({ color: "#6f4e37", roughness: 0.9 })),
      treeCoords.length
    );
    const crownInst = new THREE.InstancedMesh(
      tg(new THREE.DodecahedronGeometry(3.0, 1)),
      tm(new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.78 })),
      treeCoords.length
    );
    const c1 = new THREE.Color(spec.palette.treeColor);
    const c2 = new THREE.Color(spec.palette.treeAltColor);
    treeCoords.forEach(([tx, tz], i) => {
      const sc = 0.85 + (i % 3) * 0.2;
      dummy.position.set(tx, 2.2 * sc, tz);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);
      dummy.position.set(tx, 5.2 * sc, tz);
      dummy.scale.set(sc * 1.12, sc * 0.92, sc * 1.12);
      dummy.updateMatrix();
      crownInst.setMatrixAt(i, dummy.matrix);
      crownInst.setColorAt(i, i % 3 === 0 ? c2 : c1);
    });
    if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
    group.add(trunkInst, crownInst);
  }

  // Dense streetlamps & vendor umbrellas!
  populateStreetProps(group, xs, zs, (px, pz) => canPlace(px, pz, 2), tracker);

  void animatedSpinner;
  const update = (_dt: number, elapsed: number) => {
    waterTex.offset.y = (elapsed * 0.04) % 1;
    for (const b of boats) {
      b.mesh.position.y = b.baseY + Math.sin(elapsed * 2 + b.phase) * 0.25;
    }
  };

  return {
    group,
    colliders,
    signals,
    getTramPosition: () => null,
    update,
  };
}
