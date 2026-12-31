import * as THREE from "three";
import { HOOGHLY_RIVER, KOLKATA_SPEC, sampleKolkataHeight } from "@/data/cities/kolkata";
import { ProceduralTexturePack } from "@/components/environment/proceduralTextures";
import { populateStreetProps } from "@/components/environment/cityBuilder";
import { AABBCollider, createBoxCollider } from "@/utils/collision";
import { makeCanvasTexture, ResourceTracker } from "@/utils/textures";

export interface SignalLightMesh {
  nodeId: string;
  ewGreen: THREE.MeshBasicMaterial;
  ewRed: THREE.MeshBasicMaterial;
  nsGreen: THREE.MeshBasicMaterial;
  nsRed: THREE.MeshBasicMaterial;
}

export interface KolkataCityHandle {
  group: THREE.Group;
  colliders: AABBCollider[];
  signals: Map<string, SignalLightMesh>;
  /** World tram position so audio can ring a bell when nearby */
  getTramPosition: () => { x: number; z: number };
  update: (dt: number, elapsed: number) => void;
}

function makeSignTexture(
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
      160,
      (ctx, w, h) => {
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = border;
        ctx.lineWidth = 14;
        ctx.strokeRect(7, 7, w - 14, h - 14);
        ctx.fillStyle = fg;
        ctx.font = "900 50px 'Trebuchet MS', sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(title, w / 2, h * 0.42);
        ctx.font = "700 34px 'Noto Sans Bengali', 'Trebuchet MS', sans-serif";
        ctx.fillText(sub, w / 2, h * 0.76);
      },
      { wrap: THREE.ClampToEdgeWrapping }
    )
  );
}

/** Builds a smooth analytic bridge deck mesh matching `sampleKolkataHeight`. */
function buildBridgeDeckMesh(
  centerX: number,
  centerZ: number,
  width: number,
  mat: THREE.Material,
  tracker: ResourceTracker
): THREE.Mesh {
  const segX = 28;
  const minX = -220;
  const maxX = -100;
  const halfW = width * 0.5;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segX; i++) {
    const t = i / segX;
    const x = minX + t * (maxX - minX);
    const y = sampleKolkataHeight(x, centerZ).height + 0.025;
    positions.push(x, y, centerZ - halfW, x, y, centerZ + halfW);
    uvs.push(t * 10, 0, t * 10, 1);
  }
  for (let i = 0; i < segX; i++) {
    const a = i * 2;
    indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }

  // Side deck skirts
  const addSkirt = (sideZ: number, flip: boolean) => {
    const base = positions.length / 3;
    for (let i = 0; i <= segX; i++) {
      const t = i / segX;
      const x = minX + t * (maxX - minX);
      const y = sampleKolkataHeight(x, centerZ).height + 0.025;
      positions.push(x, y - 0.85, sideZ, x, y, sideZ);
      uvs.push(t, 0, t, 1);
    }
    for (let i = 0; i < segX; i++) {
      const a = base + i * 2;
      if (flip) indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      else indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  };
  addSkirt(centerZ - halfW, true);
  addSkirt(centerZ + halfW, false);

  const geo = tracker.trackGeometry(new THREE.BufferGeometry());
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  void centerX;
  return mesh;
}

/**
 * Builds the complete recognizable low-poly Kolkata open-world city (640m × 640m):
 * Victoria Memorial, Howrah Bridge, Second Hooghly Bridge, Science City,
 * Alipore Zoo, Nicco Park, Park Street, New Market, Esplanade, Hooghly River,
 * animated heritage Tram, instanced colonial skyline, trees & traffic lights.
 */
export function buildKolkataCity(
  textures: ProceduralTexturePack,
  tracker: ResourceTracker
): KolkataCityHandle {
  const group = new THREE.Group();
  const colliders: AABBCollider[] = [];
  const signals = new Map<string, SignalLightMesh>();

  const trackGeo = <T extends THREE.BufferGeometry>(g: T) => tracker.trackGeometry(g);
  const trackMat = <T extends THREE.Material>(m: T) => tracker.trackMaterial(m);

  // --- Bright Kolkata Sky Dome ---
  const skyMat = trackMat(
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(KOLKATA_SPEC.palette.skyTop) },
        midColor: { value: new THREE.Color(KOLKATA_SPEC.palette.skyMid) },
        horizonColor: { value: new THREE.Color(KOLKATA_SPEC.palette.skyHorizon) },
        sunDir: { value: new THREE.Vector3(0.42, 0.56, 0.7).normalize() },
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
          col += vec3(1.0, 0.94, 0.74) * pow(sunDot, 42.0) * 0.5;
          col += vec3(1.0, 0.98, 0.88) * smoothstep(0.996, 0.999, sunDot) * 0.9;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );
  group.add(new THREE.Mesh(trackGeo(new THREE.SphereGeometry(520, 24, 14)), skyMat));

  // Soft distant clouds
  const cloudMat = trackMat(new THREE.MeshStandardMaterial({ color: "#fffdf8", roughness: 0.96 }));
  const cloudGeo = trackGeo(new THREE.DodecahedronGeometry(9, 1));
  const clouds: THREE.Group[] = [];
  for (let i = 0; i < 14; i++) {
    const cg = new THREE.Group();
    const a = (i / 14) * Math.PI * 2;
    const r = 210 + (i % 3) * 65;
    for (let j = 0; j < 3; j++) {
      const m = new THREE.Mesh(cloudGeo, cloudMat);
      m.position.set((j - 1) * 10, j === 1 ? 3 : 0, 0);
      m.scale.set(1.4, j === 1 ? 0.9 : 0.65, 1);
      cg.add(m);
    }
    cg.position.set(Math.cos(a) * r, 72 + (i % 3) * 16, Math.sin(a) * r);
    cg.rotation.y = a + Math.PI * 0.5;
    clouds.push(cg);
    group.add(cg);
  }

  // --- Landmasses East & West of the Hooghly River ---
  const sidewalkMat = trackMat(
    new THREE.MeshStandardMaterial({ map: textures.sidewalkTile, roughness: 0.88 })
  );
  textures.sidewalkTile.repeat.set(36, 36);

  const turfMat = trackMat(
    new THREE.MeshStandardMaterial({ map: textures.turfPattern, roughness: 0.95 })
  );

  // East Bank (main Kolkata: X = -124 .. +340)
  const eastW = 464;
  const eastLand = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(eastW, 680)), sidewalkMat);
  eastLand.rotation.x = -Math.PI * 0.5;
  eastLand.position.set(HOOGHLY_RIVER.maxX + eastW * 0.5, -0.02, 0);
  eastLand.receiveShadow = true;
  group.add(eastLand);

  // West Bank (Howrah side: X = -340 .. -196)
  const westW = 144;
  const westLand = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(westW, 680)), sidewalkMat);
  westLand.rotation.x = -Math.PI * 0.5;
  westLand.position.set(HOOGHLY_RIVER.minX - westW * 0.5, -0.02, 0);
  westLand.receiveShadow = true;
  group.add(westLand);

  // Hooghly River water surface + embankment walls
  const waterTex = tracker.trackTexture(
    makeCanvasTexture(256, 256, (ctx, w, h) => {
      ctx.fillStyle = "#2b82a1";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "rgba(180, 236, 255, 0.24)";
      for (let i = 0; i < 36; i++) {
        const rx = (i * 67) % w;
        const ry = (i * 41) % h;
        ctx.fillRect(rx, ry, 28 + (i % 4) * 10, 4);
      }
    }, { repeatX: 3, repeatY: 16 })
  );
  const waterMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: waterTex,
      roughness: 0.24,
      metalness: 0.28,
    })
  );
  const riverMesh = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(HOOGHLY_RIVER.width + 6, 700)),
    waterMat
  );
  riverMesh.rotation.x = -Math.PI * 0.5;
  riverMesh.position.set(HOOGHLY_RIVER.centerX, HOOGHLY_RIVER.waterY, 0);
  riverMesh.receiveShadow = true;
  group.add(riverMesh);

  // Concrete embankment quay walls along both riverbanks
  const quayMat = trackMat(new THREE.MeshStandardMaterial({ color: "#b6a895", roughness: 0.85 }));
  [HOOGHLY_RIVER.minX, HOOGHLY_RIVER.maxX].forEach((bx) => {
    const quay = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 3.2, 680)), quayMat);
    quay.position.set(bx, -1.2, 0);
    quay.receiveShadow = true;
    group.add(quay);
  });

  // Invisible safety river guardrails (gaps cleanly open at Z=-200 & Z=0 bridges!)
  const pushRiverRail = (bankX: number) => {
    // South of -200 bridge
    colliders.push(createBoxCollider(`rr_${bankX}_s`, bankX, -262, 2.2, 104, 4, 0, "wall"));
    // Between Z=-200 bridge and Z=0 bridge
    colliders.push(createBoxCollider(`rr_${bankX}_m`, bankX, -100, 2.2, 178, 4, 0, "wall"));
    // North of Z=0 bridge
    colliders.push(createBoxCollider(`rr_${bankX}_n`, bankX, 160, 2.2, 298, 4, 0, "wall"));
  };
  pushRiverRail(HOOGHLY_RIVER.minX);
  pushRiverRail(HOOGHLY_RIVER.maxX);

  // Perimeter city boundary walls
  const B = KOLKATA_SPEC.worldHalfSize - 10;
  colliders.push(createBoxCollider("bound-n", 0, B, B * 2.2, 4, 10, 0, "wall"));
  colliders.push(createBoxCollider("bound-s", 0, -B, B * 2.2, 4, 10, 0, "wall"));
  colliders.push(createBoxCollider("bound-e", B, 0, 4, B * 2.2, 10, 0, "wall"));
  colliders.push(createBoxCollider("bound-w", -B + 32, 0, 4, B * 2.2, 10, 0, "wall"));

  // --- Arterial Asphalt Road Network ---
  const asphaltMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: "#3d4452",
      roughness: 0.88,
      metalness: 0.04,
    })
  );
  const dashMat = trackMat(new THREE.MeshBasicMaterial({ color: "#fff7e6" }));
  const dividerMat = trackMat(new THREE.MeshBasicMaterial({ color: "#facc15" }));
  const tramRailMat = trackMat(new THREE.MeshStandardMaterial({ color: "#8c96a6", metalness: 0.72, roughness: 0.35 }));

  const dashMatrices: THREE.Matrix4[] = [];
  const divMatrices: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();

  const xRoads = [
    { x: -220, w: 17 },
    { x: -100, w: 19 },
    { x: 0, w: 20 },
    { x: 110, w: 18 },
    { x: 220, w: 21 },
  ];
  const zRoads = [
    { z: -200, w: 18 },
    { z: -100, w: 19 },
    { z: 0, w: 20 },
    { z: 100, w: 18 },
    { z: 200, w: 18 },
  ];

  // N-S asphalt strips
  xRoads.forEach((r) => {
    const road = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(r.w, 510)), asphaltMat);
    road.rotation.x = -Math.PI * 0.5;
    road.position.set(r.x, 0.02, -5);
    road.receiveShadow = true;
    group.add(road);

    for (let z = -230; z <= 220; z += 14) {
      // Skip intersection boxes cleanly
      if (zRoads.some((zr) => Math.abs(z - zr.z) < 12)) continue;
      dummy.position.set(r.x, 0.032, z);
      dummy.rotation.set(-Math.PI * 0.5, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      divMatrices.push(dummy.matrix.clone());

      [-r.w * 0.25, r.w * 0.25].forEach((off) => {
        dummy.position.set(r.x + off, 0.032, z);
        dummy.updateMatrix();
        dashMatrices.push(dummy.matrix.clone());
      });
    }
  });

  // E-W asphalt strips (split around river except bridge decks!)
  zRoads.forEach((r) => {
    const eastRoad = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(364, r.w)), asphaltMat);
    eastRoad.rotation.x = -Math.PI * 0.5;
    eastRoad.position.set(70, 0.022, r.z);
    eastRoad.receiveShadow = true;
    group.add(eastRoad);

    const westRoad = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(52, r.w)), asphaltMat);
    westRoad.rotation.x = -Math.PI * 0.5;
    westRoad.position.set(-224, 0.022, r.z);
    westRoad.receiveShadow = true;
    group.add(westRoad);

    for (let x = -92; x <= 230; x += 14) {
      if (xRoads.some((xr) => Math.abs(x - xr.x) < 12)) continue;
      dummy.position.set(x, 0.034, r.z);
      dummy.rotation.set(-Math.PI * 0.5, 0, Math.PI * 0.5);
      dummy.updateMatrix();
      divMatrices.push(dummy.matrix.clone());

      [-r.w * 0.25, r.w * 0.25].forEach((off) => {
        dummy.position.set(x, 0.034, r.z + off);
        dummy.updateMatrix();
        dashMatrices.push(dummy.matrix.clone());
      });
    }
  });

  const dashGeo = trackGeo(new THREE.PlaneGeometry(0.32, 4.8));
  const dashInst = new THREE.InstancedMesh(dashGeo, dashMat, dashMatrices.length);
  dashMatrices.forEach((m, i) => dashInst.setMatrixAt(i, m));
  group.add(dashInst);

  const divInst = new THREE.InstancedMesh(
    trackGeo(new THREE.PlaneGeometry(0.38, 6.2)),
    dividerMat,
    divMatrices.length
  );
  divMatrices.forEach((m, i) => divInst.setMatrixAt(i, m));
  group.add(divInst);

  // Heritage Tram Rails down Chowringhee Road (X=0, Z=-100..+100)
  [-0.95, 0.95].forEach((rx) => {
    const rail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.04, 210)), tramRailMat);
    rail.position.set(rx, 0.026, 0);
    group.add(rail);
  });

  // Animated Heritage Kolkata Yellow-Green Tram gliding along Chowringhee Rd!
  const tram = new THREE.Group();
  const tramBodyMat = trackMat(new THREE.MeshStandardMaterial({ color: "#eab308", roughness: 0.42 }));
  const tramStripeMat = trackMat(new THREE.MeshStandardMaterial({ color: "#15803d", roughness: 0.48 }));
  const tramRoofMat = trackMat(new THREE.MeshStandardMaterial({ color: "#fffbeb", roughness: 0.6 }));
  const tramGlassMat = trackMat(new THREE.MeshStandardMaterial({ color: "#93c5fd", roughness: 0.15, metalness: 0.4 }));
  const tramBox = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.5, 2.7, 11.5)), tramBodyMat);
  tramBox.position.y = 1.65;
  tramBox.castShadow = true;
  tram.add(tramBox);
  const tramBand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.56, 0.55, 11.56)), tramStripeMat);
  tramBand.position.y = 1.1;
  tram.add(tramBand);
  const tramRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.62, 0.35, 11.7)), tramRoofMat);
  tramRoof.position.y = 3.12;
  tram.add(tramRoof);
  const tramWin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.58, 0.88, 9.8)), tramGlassMat);
  tramWin.position.y = 2.2;
  tram.add(tramWin);
  // Pantograph arm on roof
  const panto = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 2.1, 6)), tramRailMat);
  panto.position.set(0, 4.1, 0);
  panto.rotation.x = 0.25;
  tram.add(panto);
  tram.position.set(0, 0, 42);
  group.add(tram);

  // --- LANDMARK 1: HOWRAH BRIDGE (Cantilever Steel Truss at Z = 0, X = -160) ---
  group.add(buildBridgeDeckMesh(-160, 0, 21, asphaltMat, tracker));
  const steelMat = trackMat(new THREE.MeshStandardMaterial({ color: "#7f8c9b", roughness: 0.42, metalness: 0.68 }));
  const steelDarkMat = trackMat(new THREE.MeshStandardMaterial({ color: "#52606d", roughness: 0.5, metalness: 0.62 }));
  const bridgeGroup = new THREE.Group();
  const deckY = 4.8;

  // Riverbank monumental concrete piers
  [-200, -120].forEach((px) => {
    [-11.2, 11.2].forEach((pz) => {
      const pier = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.5, 22, 3.6)), quayMat);
      pier.position.set(px, 8.5, pz);
      pier.castShadow = true;
      bridgeGroup.add(pier);
    });
  });

  // Iconic twin silver steel cantilever truss profiles on North & South sides (Z = ±10.6)
  [-10.6, 10.6].forEach((sideZ) => {
    // Low side guardrails following bridge deck
    const rail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(74, 1.35, 0.55)), steelDarkMat);
    rail.position.set(-160, deckY + 0.68, sideZ);
    bridgeGroup.add(rail);

    // Classic Howrah twin-peaked cantilever silhouette (2 tall main towers + sweeping curved chord!)
    const pts: Array<[number, number]> = [
      [-200, deckY + 2],
      [-190, deckY + 11],
      [-178, deckY + 24], // West tower peak
      [-168, deckY + 17],
      [-160, deckY + 13], // Mid span saddle
      [-152, deckY + 17],
      [-142, deckY + 24], // East tower peak
      [-130, deckY + 11],
      [-120, deckY + 2],
    ];

    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, y1] = pts[i];
      const [x2, y2] = pts[i + 1];
      const len = Math.hypot(x2 - x1, y2 - y1);
      const chord = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(len, 1.15, 0.9)), steelMat);
      chord.position.set((x1 + x2) * 0.5, (y1 + y2) * 0.5, sideZ);
      chord.rotation.z = Math.atan2(y2 - y1, x2 - x1);
      chord.castShadow = true;
      bridgeGroup.add(chord);
    }

    // Vertical hangers & X-diagonals down to the bridge deck
    for (let i = 0; i < pts.length; i++) {
      const [x, topY] = pts[i];
      const h = topY - deckY;
      const post = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.75, h, 0.75)), steelMat);
      post.position.set(x, deckY + h * 0.5, sideZ);
      bridgeGroup.add(post);
      if (i < pts.length - 1) {
        const [x2, topY2] = pts[i + 1];
        const dLen = Math.hypot(x2 - x, topY2 - deckY);
        const diag = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(dLen, 0.42, 0.42)), steelDarkMat);
        diag.position.set((x + x2) * 0.5, deckY + (topY2 - deckY) * 0.5, sideZ);
        diag.rotation.z = Math.atan2(topY2 - deckY, x2 - x);
        bridgeGroup.add(diag);
      }
    }
  });

  // Overhead cross-bracing portal beams between North & South trusses
  [-190, -178, -168, -160, -152, -142, -130].forEach((px) => {
    const py =
      px === -178 || px === -142
        ? deckY + 23.5
        : px === -168 || px === -152
        ? deckY + 16.5
        : px === -160
        ? deckY + 12.8
        : deckY + 11.2;
    const beam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 0.9, 22)), steelMat);
    beam.position.set(px, py, 0);
    bridgeGroup.add(beam);
  });

  // Bridge sign facing east Kolkata approach
  const howrahSign = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.5, 2.5, 11)),
    trackMat(new THREE.MeshBasicMaterial({ map: makeSignTexture("HOWRAH BRIDGE", "হাওড়া ব্রিজ", "#1e293b", "#facc15", "#94a3b8", tracker) }))
  );
  howrahSign.position.set(-120, deckY + 8.5, 0);
  bridgeGroup.add(howrahSign);
  group.add(bridgeGroup);

  // --- LANDMARK 1B: SECOND HOOGHLY CABLE-STAYED BRIDGE (at Z = -200) ---
  group.add(buildBridgeDeckMesh(-160, -200, 18.6, asphaltMat, tracker));
  const whiteSteel = trackMat(new THREE.MeshStandardMaterial({ color: "#f1f5f9", roughness: 0.35 }));
  [-192, -128].forEach((px) => {
    [-9.8, 9.8].forEach((pz) => {
      const pylon = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 36, 2.4)), whiteSteel);
      pylon.position.set(px, 16, -200 + pz);
      pylon.castShadow = true;
      group.add(pylon);
      // Fanning stay cables
      for (let c = 1; c <= 4; c++) {
        const tx = px + (px < -160 ? c * 7.5 : -c * 7.5);
        const topY = 30 - c * 2;
        const len = Math.hypot(tx - px, topY - deckY);
        const cable = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.08, len, 4)), whiteSteel);
        cable.position.set((px + tx) * 0.5, (topY + deckY) * 0.5, -200 + pz);
        cable.rotation.z = Math.atan2(tx - px, topY - deckY);
        group.add(cable);
      }
    });
    const crossbar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, 1.8, 21.6)), whiteSteel);
    crossbar.position.set(px, 26, -200);
    group.add(crossbar);
  });

  // --- LANDMARK 2: VICTORIA MEMORIAL (Center X=-50, Z=-150) ---
  const vmLawn = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(78, 78)), turfMat);
  vmLawn.rotation.x = -Math.PI * 0.5;
  vmLawn.position.set(-50, 0.015, -150);
  vmLawn.receiveShadow = true;
  group.add(vmLawn);

  // Reflecting pool facing East toward Chowringhee
  const pool = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(16, 0.2, 34)), waterMat);
  pool.position.set(-22, 0.06, -150);
  group.add(pool);

  // White Makrana marble palace silhouette
  const marbleMat = trackMat(new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.34, metalness: 0.06 }));
  const marbleTrimMat = trackMat(new THREE.MeshStandardMaterial({ color: "#e2e8f0", roughness: 0.48 }));
  const bronzeMat = trackMat(new THREE.MeshStandardMaterial({ color: "#b48a4e", roughness: 0.28, metalness: 0.72 }));

  const vm = new THREE.Group();
  vm.position.set(-54, 0, -150);
  const vmBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(36, 1.8, 52)), marbleTrimMat);
  vmBase.position.y = 0.9;
  vmBase.receiveShadow = true;
  vm.add(vmBase);

  const vmMain = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(26, 11.5, 42)), marbleMat);
  vmMain.position.y = 7.5;
  vmMain.castShadow = true;
  vmMain.receiveShadow = true;
  vm.add(vmMain);

  // Central drum + iconic towering white dome!
  const vmDrum = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(8.5, 9.2, 7.5, 16)), marbleMat);
  vmDrum.position.y = 16.5;
  vmDrum.castShadow = true;
  vm.add(vmDrum);

  const vmDome = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(8.6, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55)),
    marbleMat
  );
  vmDome.position.y = 19.8;
  vmDome.scale.set(1, 1.18, 1);
  vmDome.castShadow = true;
  vm.add(vmDome);

  // Golden Angel of Victory spire finial!
  const vmSpire = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.65, 4.6, 8)), bronzeMat);
  vmSpire.position.y = 31.8;
  vm.add(vmSpire);

  // 4 corner domed chhatris
  [
    [-11, -18],
    [11, -18],
    [-11, 18],
    [11, 18],
  ].forEach(([cx, cz]) => {
    const t = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(3.2, 3.6, 6.5, 8)), marbleMat);
    t.position.set(cx, 16.2, cz);
    vm.add(t);
    const cd = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(3.3, 12, 8)), marbleMat);
    cd.position.set(cx, 19.5, cz);
    vm.add(cd);
  });
  group.add(vm);
  colliders.push(createBoxCollider("victoria-memorial", -54, -150, 36, 52, 30, 0, "building"));

  // --- LANDMARK 3: SCIENCE CITY (Center X=165, Z=-50) ---
  const scLawn = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(42, 32)), turfMat);
  scLawn.rotation.x = -Math.PI * 0.5;
  scLawn.position.set(165, 0.015, -50);
  group.add(scLawn);

  const sc = new THREE.Group();
  sc.position.set(165, 0, -50);
  const scWallMat = trackMat(new THREE.MeshStandardMaterial({ color: "#e5c39c", roughness: 0.55 }));
  const scGlassMat = trackMat(new THREE.MeshStandardMaterial({ color: "#38bdf8", roughness: 0.14, metalness: 0.55 }));
  const scRoofMat = trackMat(new THREE.MeshStandardMaterial({ color: "#a16207", roughness: 0.42, metalness: 0.35 }));

  // Iconic grand curved Science City dome shell
  const scDome = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(17, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.52)),
    scRoofMat
  );
  scDome.scale.set(1.2, 0.72, 1.0);
  scDome.position.set(0, 1.2, 0);
  scDome.castShadow = true;
  sc.add(scDome);

  // Sweeping tilted modern convention tower
  const scTower = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(7.2, 9.2, 22, 16)), scWallMat);
  scTower.position.set(-16, 10, -8);
  scTower.rotation.z = -0.18;
  scTower.castShadow = true;
  sc.add(scTower);

  const scAtrium = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(18, 9, 10)), scGlassMat);
  scAtrium.position.set(16, 4.5, 10);
  sc.add(scAtrium);

  // Red-curbed decorative fountain plaza ring
  const fountainRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(6.5, 0.7, 8, 24)),
    trackMat(new THREE.MeshStandardMaterial({ color: "#e53935", roughness: 0.6 }))
  );
  fountainRing.rotation.x = Math.PI * 0.5;
  fountainRing.position.set(-4, 0.4, 22);
  sc.add(fountainRing);
  const fountainWater = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(6.2, 20)), waterMat);
  fountainWater.rotation.x = -Math.PI * 0.5;
  fountainWater.position.set(-4, 0.35, 22);
  sc.add(fountainWater);

  const scSign = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(16, 3.6, 0.7)),
    trackMat(new THREE.MeshBasicMaterial({ map: makeSignTexture("SCIENCE CITY", "সায়েন্স সিটি", "#0f172a", "#38bdf8", "#facc15", tracker) }))
  );
  scSign.position.set(-22, 5.2, 26);
  scSign.rotation.y = -0.4;
  sc.add(scSign);
  group.add(sc);
  colliders.push(createBoxCollider("science-city", 165, -50, 38, 28, 22, 0, "building"));

  // --- LANDMARK 4: ALIPORE ZOO ENTRANCE (X=55, Z=-242) ---
  const zooLawn = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(86, 68)), turfMat);
  zooLawn.rotation.x = -Math.PI * 0.5;
  zooLawn.position.set(55, 0.015, -245);
  group.add(zooLawn);

  const zooGreen = trackMat(new THREE.MeshStandardMaterial({ color: "#15803d", roughness: 0.65 }));
  const zooCream = trackMat(new THREE.MeshStandardMaterial({ color: "#fef3c7", roughness: 0.72 }));

  [-14, 14].forEach((ox) => {
    const pillar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.5, 9, 4.5)), zooCream);
    pillar.position.set(55 + ox, 4.5, -220);
    pillar.castShadow = true;
    group.add(pillar);
    colliders.push(createBoxCollider(`zoo-p-${ox}`, 55 + ox, -220, 4.5, 4.5, 9, 0, "pillar"));
  });
  const zooBeam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(34, 3.2, 2.2)), zooGreen);
  zooBeam.position.set(55, 8.6, -220);
  group.add(zooBeam);

  const zooSign = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(24, 5.2)),
    trackMat(new THREE.MeshBasicMaterial({ map: makeSignTexture("ALIPORE ZOO", "আলিপুর চিড়িয়াখানা", "#14532d", "#fef08a", "#4ade80", tracker), side: THREE.DoubleSide }))
  );
  zooSign.position.set(55, 11.4, -220);
  group.add(zooSign);

  // Back garden wall keeping zoo lush & off road
  const zooWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(82, 3.6, 2.5)), zooCream);
  zooWall.position.set(55, 1.8, -264);
  group.add(zooWall);

  // --- LANDMARK 5: NICCO PARK AMUSEMENT EXTERIOR (X=165, Z=150) ---
  const npColors = ["#3b82f6", "#facc15", "#f472b6", "#34d399"];
  const npGroup = new THREE.Group();
  npGroup.position.set(165, 0, 150);

  // Signature colourful stepped Nicco Park archway matching user's reference photo!
  [-16, -9, 9, 16].forEach((ox, idx) => {
    const h = idx === 1 || idx === 2 ? 15.5 : 11.5;
    const block = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(6.5, h, 4.5)),
      trackMat(new THREE.MeshStandardMaterial({ color: npColors[idx], roughness: 0.45 }))
    );
    block.position.set(ox, h * 0.5, -24);
    block.castShadow = true;
    npGroup.add(block);
  });
  const npTop = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(26, 4.6, 3.2)),
    trackMat(new THREE.MeshBasicMaterial({ map: makeSignTexture("NICCO PARK", "নিক্কো পার্ক", "#047857", "#fde047", "#38bdf8", tracker) }))
  );
  npTop.position.set(0, 14.2, -24);
  npGroup.add(npTop);

  // Giant Spinning Ferris Wheel inside Nicco Park!
  const ferris = new THREE.Group();
  ferris.position.set(0, 20, 8);
  const wheelRim = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(14, 0.75, 10, 24)),
    trackMat(new THREE.MeshStandardMaterial({ color: "#facc15", roughness: 0.35 }))
  );
  ferris.add(wheelRim);
  const gondolaColors = ["#ef4444", "#3b82f6", "#22c55e", "#ec4899", "#f97316", "#a855f7"];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const spoke = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.4, 28, 0.4)), whiteSteel);
    spoke.rotation.z = a;
    ferris.add(spoke);
    const pod = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.6, 2.2, 2.2)),
      trackMat(new THREE.MeshStandardMaterial({ color: gondolaColors[i % gondolaColors.length], roughness: 0.35 }))
    );
    pod.position.set(Math.cos(a) * 14, Math.sin(a) * 14, 0);
    ferris.add(pod);
  }
  npGroup.add(ferris);
  // Ferris support legs
  [-6, 6].forEach((lx) => {
    const leg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.4, 22, 1.4)), whiteSteel);
    leg.position.set(lx, 10.5, 6);
    leg.rotation.z = lx < 0 ? -0.25 : 0.25;
    npGroup.add(leg);
  });
  group.add(npGroup);
  colliders.push(createBoxCollider("nicco-park-gate", 165, 126, 38, 6, 16, 0, "building"));

  // --- LANDMARK 6: PARK STREET ARCH SIGN (Z=-100, X=0) ---
  const psSign = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(18, 3.2, 0.6)),
    trackMat(new THREE.MeshBasicMaterial({ map: makeSignTexture("PARK STREET", "পার্ক স্ট্রিট", "#7c2d12", "#fde68a", "#fb923c", tracker) }))
  );
  psSign.position.set(0, 9.2, -90);
  group.add(psSign);
  [-9.5, 9.5].forEach((px) => {
    const p = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 10.5, 1.1)), tramStripeMat);
    p.position.set(px, 5.25, -90);
    group.add(p);
  });

  // --- LANDMARK 7: NEW MARKET CLOCKTOWER (X=55, Z=-48) ---
  const nmTex = textures.facadePalette("#b93f32", "#fff2d6", 2);
  const nmRed = trackMat(new THREE.MeshStandardMaterial({ map: nmTex, roughness: 0.72 }));
  const nmGroup = new THREE.Group();
  nmGroup.position.set(55, 0, -48);
  const nmHall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(46, 12, 34)), nmRed);
  nmHall.position.y = 6;
  nmHall.castShadow = true;
  nmGroup.add(nmHall);
  const nmClockTower = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.5, 25, 8.5)), nmRed);
  nmClockTower.position.set(0, 12.5, 12);
  nmClockTower.castShadow = true;
  nmGroup.add(nmClockTower);
  const nmRoof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(6.8, 7, 4)), steelDarkMat);
  nmRoof.position.set(0, 28.5, 12);
  nmRoof.rotation.y = Math.PI * 0.25;
  nmGroup.add(nmRoof);
  const nmFace = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(2.4, 16)),
    trackMat(new THREE.MeshBasicMaterial({ map: textures.speedDial }))
  );
  nmFace.position.set(0, 20.5, 16.4);
  nmGroup.add(nmFace);
  const nmBanner = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(18, 3.4, 0.5)),
    trackMat(new THREE.MeshBasicMaterial({ map: makeSignTexture("NEW MARKET", "নিউ মার্কেট", "#7f1d1d", "#fef08a", "#fff", tracker) }))
  );
  nmBanner.position.set(0, 9.8, 17.5);
  nmGroup.add(nmBanner);
  group.add(nmGroup);
  colliders.push(createBoxCollider("new-market", 55, -48, 46, 34, 24, 0, "building"));

  // --- LANDMARK 8: ESPLANADE JUNCTION SIGN (X=0, Z=0) ---
  const espSign = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(15, 2.8, 0.6)),
    trackMat(new THREE.MeshBasicMaterial({ map: makeSignTexture("ESPLANADE", "এসপ্ল্যানেড", "#1e3a8a", "#fde047", "#ffffff", tracker) }))
  );
  espSign.position.set(0, 10.5, 14);
  group.add(espSign);

  // --- TRAFFIC SIGNAL POLES AT MAJOR INTERSECTIONS ---
  const poleMat = trackMat(new THREE.MeshStandardMaterial({ color: "#1f2937", roughness: 0.45, metalness: 0.6 }));
  const poleGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.24, 7.6, 8));
  const headGeo = trackGeo(new THREE.BoxGeometry(1.1, 2.4, 0.9));
  const bulbGeo = trackGeo(new THREE.CircleGeometry(0.32, 12));

  KOLKATA_SPEC.signalNodeIds.forEach((id) => {
    const node = KOLKATA_SPEC.nodes.find((n) => n.id === id);
    if (!node) return;
    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.set(node.x + 12, 3.8, node.z + 12);
    group.add(pole);
    const box = new THREE.Mesh(headGeo, poleMat);
    box.position.set(node.x + 12, 7.4, node.z + 12);
    group.add(box);

    const ewGreen = trackMat(new THREE.MeshBasicMaterial({ color: "#22c55e" }));
    const ewRed = trackMat(new THREE.MeshBasicMaterial({ color: "#450a0a" }));
    const nsGreen = trackMat(new THREE.MeshBasicMaterial({ color: "#052e16" }));
    const nsRed = trackMat(new THREE.MeshBasicMaterial({ color: "#ef4444" }));

    const ewG = new THREE.Mesh(bulbGeo, ewGreen);
    ewG.position.set(node.x + 12.56, 6.8, node.z + 12);
    ewG.rotation.y = Math.PI * 0.5;
    group.add(ewG);
    const ewR = new THREE.Mesh(bulbGeo, ewRed);
    ewR.position.set(node.x + 12.56, 7.9, node.z + 12);
    ewR.rotation.y = Math.PI * 0.5;
    group.add(ewR);

    const nsG = new THREE.Mesh(bulbGeo, nsGreen);
    nsG.position.set(node.x + 12, 6.8, node.z + 12.46);
    group.add(nsG);
    const nsR = new THREE.Mesh(bulbGeo, nsRed);
    nsR.position.set(node.x + 12, 7.9, node.z + 12.46);
    group.add(nsR);

    signals.set(id, { nodeId: id, ewGreen, ewRed, nsGreen, nsRed });
  });

  // --- INSTANCED COLONIAL KOLKATA SKYLINE (dense street-hugging blocks!) ---
  const bldgColors = KOLKATA_SPEC.palette.buildingColors;
  const buckets: THREE.Matrix4[][] = bldgColors.map(() => []);
  const bGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1));

  // Deterministic PRNG for clean repeatable city skyline
  let seed = 4207;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const isReserved = (x: number, z: number, pad = 20): boolean => {
    // Hooghly River
    if (x > HOOGHLY_RIVER.minX - 18 && x < HOOGHLY_RIVER.maxX + 18) return true;
    // Roads
    if (xRoads.some((r) => Math.abs(x - r.x) < r.w * 0.5 + pad)) return true;
    if (zRoads.some((r) => Math.abs(z - r.z) < r.w * 0.5 + pad)) return true;
    // Victoria Memorial gardens
    if (x > -95 && x < -6 && z > -196 && z < -104) return true;
    // Science City
    if (x > 118 && x < 214 && z > -94 && z < -4) return true;
    // Alipore Zoo
    if (x > 8 && x < 104 && z > -288 && z < -206) return true;
    // Nicco Park
    if (x > 122 && x < 212 && z > 108 && z < 194) return true;
    // New Market
    if (x > 18 && x < 92 && z > -82 && z < -12) return true;
    return false;
  };

  for (let gx = -268; gx <= 278; gx += 25) {
    for (let gz = -260; gz <= 260; gz += 25) {
      if (isReserved(gx, gz, 13)) continue;
      const w = 15 + rand() * 7;
      const d = 15 + rand() * 7;
      // Taller commercial towers around Esplanade/EM Bypass, lower colonial near Park St/Howrah
      const nearHub = Math.hypot(gx, gz) < 120 || gx > 195;
      const h = (nearHub ? 15 : 10) + rand() * (nearHub ? 28 : 15);
      const colorIdx = Math.floor(rand() * bldgColors.length);

      dummy.position.set(gx, h * 0.5, gz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(w, h, d);
      dummy.updateMatrix();
      buckets[colorIdx].push(dummy.matrix.clone());

      // Keep crisp solid AABB collision for buildings inside playable area!
      colliders.push(createBoxCollider(`b_${gx}_${gz}`, gx, gz, w, d, h, 0, "building"));
    }
  }

  buckets.forEach((mats, idx) => {
    if (mats.length === 0) return;
    const fTex = textures.facadePalette(bldgColors[idx], "#fff5e1", 3);
    const instMat = trackMat(new THREE.MeshStandardMaterial({ map: fTex, roughness: 0.78 }));
    const inst = new THREE.InstancedMesh(bGeo, instMat, mats.length);
    mats.forEach((m, i) => inst.setMatrixAt(i, m));
    inst.receiveShadow = true;
    inst.castShadow = false; // Huge mobile FPS boost on 160+ buildings!
    group.add(inst);
  });

  // --- INSTANCED TREES (Maidan, Alipore Zoo, Riverfront, Park Street!) ---
  const treeCoords: Array<[number, number]> = [];
  // Victoria Memorial lush gardens
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    treeCoords.push([-50 + Math.cos(a) * 34, -150 + Math.sin(a) * 34]);
  }
  // Alipore Zoo lush grove
  for (let x = 18; x <= 92; x += 14) {
    treeCoords.push([x, -234], [x, -252]);
  }
  // Riverfront Strand palms/neems
  for (let z = -220; z <= 220; z += 26) {
    if (Math.abs(z) < 18 || Math.abs(z + 200) < 18) continue;
    treeCoords.push([-115, z], [-204, z]);
  }
  // Science City & Nicco Park greens
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    treeCoords.push([165 + Math.cos(a) * 36, -50 + Math.sin(a) * 36]);
  }

  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.45, 0.6, 4.2, 6));
  const crownGeo = trackGeo(new THREE.DodecahedronGeometry(3.2, 1));
  const trunkInst = new THREE.InstancedMesh(
    trunkGeo,
    trackMat(new THREE.MeshStandardMaterial({ color: "#6f4e37", roughness: 0.9 })),
    treeCoords.length
  );
  const crownInst = new THREE.InstancedMesh(
    crownGeo,
    trackMat(new THREE.MeshStandardMaterial({ color: "#3d9946", roughness: 0.78 })),
    treeCoords.length
  );
  treeCoords.forEach(([tx, tz], i) => {
    const sc = 0.85 + (i % 3) * 0.22;
    dummy.position.set(tx, 2.1 * sc, tz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 5.2 * sc, tz);
    dummy.scale.set(sc * 1.1, sc * 0.95, sc * 1.1);
    dummy.updateMatrix();
    crownInst.setMatrixAt(i, dummy.matrix);
  });
  group.add(trunkInst);
  group.add(crownInst);

  // Add bustling Kolkata streetlamps & colourful street vendor umbrellas lining every avenue!
  populateStreetProps(
    group,
    xRoads.map((r) => r.x),
    zRoads.map((r) => r.z),
    (px, pz) => !isReserved(px, pz, 2),
    tracker
  );

  // Subtle bobbing country boats floating on the Hooghly River beneath Howrah Bridge!
  const boatMat = trackMat(new THREE.MeshStandardMaterial({ color: "#7c4a24", roughness: 0.78 }));
  const canopyMat = trackMat(new THREE.MeshStandardMaterial({ color: "#facc15", roughness: 0.5 }));
  const riverBoats: Array<{ g: THREE.Group; phase: number }> = [];
  for (let i = 0; i < 6; i++) {
    const bg = new THREE.Group();
    const hull = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 1.1, 7.6)), boatMat);
    bg.add(hull);
    const hood = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.1, 1.1, 3.2, 8, 1, false, 0, Math.PI)), canopyMat);
    hood.rotation.z = Math.PI * 0.5;
    hood.rotation.y = Math.PI * 0.5;
    hood.position.y = 0.6;
    bg.add(hood);
    bg.position.set(HOOGHLY_RIVER.centerX + (i % 2 === 0 ? -16 : 16), HOOGHLY_RIVER.waterY + 0.35, -160 + i * 58);
    riverBoats.push({ g: bg, phase: i * 1.3 });
    group.add(bg);
  }

  let tramZ = 40;
  let tramDir = 1;

  const update = (dt: number, elapsed: number) => {
    // Rotate Nicco Park Ferris Wheel smoothly
    ferris.rotation.z = elapsed * 0.35;

    // Gentle Hooghly River shimmer scroll & boat bobbing
    waterTex.offset.y = (elapsed * 0.04) % 1;
    riverBoats.forEach((b) => {
      b.g.position.y = HOOGHLY_RIVER.waterY + 0.35 + Math.sin(elapsed * 2.1 + b.phase) * 0.22;
    });

    // Slow drifting clouds
    for (let i = 0; i < clouds.length; i++) {
      clouds[i].position.x += Math.sin(elapsed * 0.02 + i) * dt * 0.5;
    }

    // Animated Kolkata heritage tram gliding smoothly down Chowringhee Road!
    tramZ += tramDir * 8.5 * dt;
    if (tramZ > 88) tramDir = -1;
    if (tramZ < -88) tramDir = 1;
    tram.position.set(0, 0.03, tramZ);
  };

  return {
    group,
    colliders,
    signals,
    getTramPosition: () => ({ x: 0, z: tramZ }),
    update,
  };
}
