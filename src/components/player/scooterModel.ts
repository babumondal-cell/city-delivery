import * as THREE from "three";
import { SCOOTER_PHYSICS, ScooterPalette } from "@/data/scooterConfig";
import { ProceduralTexturePack } from "@/components/environment/proceduralTextures";
import { ResourceTracker } from "@/utils/textures";

export interface ScooterRig {
  /** Placed at ground (x, y, z) rotated by heading yaw (+Y) */
  root: THREE.Group;
  /** Suspension/pitch/roll chassis pivot */
  bodyPivot: THREE.Group;
  /** Steering fork rotating around Y axis */
  steerPivot: THREE.Group;
  /** Wheel meshes spinning around X axis */
  frontWheelSpin: THREE.Group;
  rearWheelSpin: THREE.Group;
  /** Exact handlebar grip anchors (children of steerPivot) for rider hands */
  leftGripAnchor: THREE.Object3D;
  rightGripAnchor: THREE.Object3D;
  /** Mount point where the rider hips sit */
  riderMount: THREE.Group;
  /** Dynamic emissive materials */
  brakeLightMat: THREE.MeshStandardMaterial;
  headlightMat: THREE.MeshStandardMaterial;
  exhaustTip: THREE.Object3D;
  rearTireContact: THREE.Object3D;
  contactShadowMesh: THREE.Mesh;
  /** Action ring wave mesh (Space horn pulse) */
  hornRing: THREE.Mesh;
  hornRingMat: THREE.MeshBasicMaterial;
  /** Delivery box slight bounce group */
  deliveryBoxGroup: THREE.Group;
  /** Live paint customization updater (zero mesh rebuild!) */
  setColors: (bodyHex: string, creamHex?: string, boxAccentHex?: string) => void;
}

function buildWheel(
  radius: number,
  width: number,
  rimColor: string,
  tracker: ResourceTracker
): THREE.Group {
  const spinGroup = new THREE.Group();

  const tireMat = tracker.trackMaterial(
    new THREE.MeshStandardMaterial({
      color: "#22262e",
      roughness: 0.88,
      metalness: 0.05,
    })
  );
  const rimMat = tracker.trackMaterial(
    new THREE.MeshStandardMaterial({
      color: rimColor,
      roughness: 0.28,
      metalness: 0.72,
    })
  );
  const accentMat = tracker.trackMaterial(
    new THREE.MeshStandardMaterial({
      color: "#16213e",
      roughness: 0.45,
      metalness: 0.4,
    })
  );

  // Chunky rounded scooter tire
  const tireGeo = tracker.trackGeometry(new THREE.TorusGeometry(radius * 0.72, radius * 0.28, 12, 22));
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.rotation.y = Math.PI * 0.5;
  tire.castShadow = true;
  spinGroup.add(tire);

  // Inner tire sidewall cylinder so rim looks solid
  const hubCyl = new THREE.Mesh(
    tracker.trackGeometry(new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width * 0.7, 16)),
    rimMat
  );
  hubCyl.rotation.z = Math.PI * 0.5;
  spinGroup.add(hubCyl);

  // 5 alloy spokes (gives clear visual spin!)
  const spokeGeo = tracker.trackGeometry(new THREE.BoxGeometry(width * 0.76, radius * 0.88, radius * 0.14));
  for (let i = 0; i < 5; i++) {
    const spoke = new THREE.Mesh(spokeGeo, i === 0 ? accentMat : rimMat);
    spoke.rotation.x = (i / 5) * Math.PI * 2;
    spinGroup.add(spoke);
  }

  // Center axle cap
  const cap = new THREE.Mesh(
    tracker.trackGeometry(new THREE.CylinderGeometry(radius * 0.2, radius * 0.2, width * 0.96, 12)),
    accentMat
  );
  cap.rotation.z = Math.PI * 0.5;
  spinGroup.add(cap);

  return spinGroup;
}

/**
 * Builds a polished low-poly Indian step-through delivery scooter.
 * Local forward = +Z, left = +X, up = +Y.
 */
export function buildScooterRig(
  palette: ScooterPalette,
  textures: ProceduralTexturePack,
  tracker: ResourceTracker
): ScooterRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const trackGeo = <T extends THREE.BufferGeometry>(g: T) => tracker.trackGeometry(g);
  const trackMat = <T extends THREE.Material>(m: T) => tracker.trackMaterial(m);

  // Shared materials
  const bodyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: palette.body,
      roughness: 0.24,
      metalness: 0.18,
    })
  );
  const creamMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: palette.cream,
      roughness: 0.45,
      metalness: 0.05,
    })
  );
  const chromeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: "#d9e1ea",
      roughness: 0.18,
      metalness: 0.88,
    })
  );
  const darkMetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: "#2b303a",
      roughness: 0.6,
      metalness: 0.35,
    })
  );
  const rubberMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: "#1e2128",
      roughness: 0.9,
      metalness: 0.05,
    })
  );
  const seatMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: palette.seat,
      roughness: 0.68,
      metalness: 0.04,
    })
  );
  const amberMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: "#ff9f1c",
      emissive: "#ff8c00",
      emissiveIntensity: 0.4,
      roughness: 0.25,
    })
  );
  const headlightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: "#fffbe6",
      emissive: "#fff1a8",
      emissiveIntensity: 1.4,
      roughness: 0.12,
    })
  );
  const brakeLightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: "#ff3b30",
      emissive: "#e50000",
      emissiveIntensity: 0.7,
      roughness: 0.22,
    })
  );
  const mirrorGlassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: "#a8dadc",
      roughness: 0.08,
      metalness: 0.95,
    })
  );

  const wr = SCOOTER_PHYSICS.wheelRadius;
  const frontZ = 0.72;
  const rearZ = -0.66;

  // --- Soft contact shadow under scooter ---
  const contactShadowMesh = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(1.45, 2.55)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: textures.contactShadow,
        transparent: true,
        depthWrite: false,
        opacity: 0.8,
      })
    )
  );
  contactShadowMesh.rotation.x = -Math.PI * 0.5;
  contactShadowMesh.position.set(0, 0.025, 0.02);
  root.add(contactShadowMesh);

  // --- Expanding horn wave ring (Space action visual pulse) ---
  const hornRingMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: "#ffd166",
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  const hornRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.65, 0.88, 28)), hornRingMat);
  hornRing.rotation.x = -Math.PI * 0.5;
  hornRing.position.set(0, 0.55, 0.2);
  hornRing.visible = false;
  root.add(hornRing);

  // --- Rear wheel & swingarm ---
  const rearWheelSpin = buildWheel(wr, 0.16, palette.rim, tracker);
  rearWheelSpin.position.set(0, wr, rearZ);
  bodyPivot.add(rearWheelSpin);

  // Swingarm / engine block housing connecting floorboard to rear axle
  const engineBlock = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.22, 0.52)), darkMetalMat);
  engineBlock.position.set(0, wr + 0.03, rearZ + 0.25);
  bodyPivot.add(engineBlock);

  const rearTireContact = new THREE.Object3D();
  rearTireContact.position.set(0, 0.04, rearZ);
  bodyPivot.add(rearTireContact);

  // --- Sculpted Flat Floorboard ---
  const floorboard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.56, 0.09, 0.86)), bodyMat);
  floorboard.position.set(0, 0.28, 0.08);
  floorboard.castShadow = true;
  floorboard.receiveShadow = true;
  bodyPivot.add(floorboard);

  // Rubber foot mat on top of floorboard
  const footMat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.03, 0.72)), rubberMat);
  footMat.position.set(0, 0.335, 0.08);
  bodyPivot.add(footMat);

  // --- Swept Rear Side Body Cowls (beveled extruded teardrop silhouette!) ---
  const cowlShape = new THREE.Shape();
  cowlShape.moveTo(-0.32, 0.28);
  cowlShape.lineTo(0.25, 0.28);
  cowlShape.quadraticCurveTo(0.46, 0.34, 0.48, 0.62);
  cowlShape.quadraticCurveTo(0.42, 0.86, 0.05, 0.86);
  cowlShape.lineTo(-0.46, 0.78);
  cowlShape.quadraticCurveTo(-0.62, 0.68, -0.58, 0.44);
  cowlShape.quadraticCurveTo(-0.48, 0.30, -0.32, 0.28);

  const cowlGeo = trackGeo(
    new THREE.ExtrudeGeometry(cowlShape, {
      depth: 0.56,
      bevelEnabled: true,
      bevelThickness: 0.09,
      bevelSize: 0.06,
      bevelSegments: 3,
      curveSegments: 10,
    })
  );
  // Rotate so shape's X aligns with -Z (forward = +Z, rear = -Z) and extrusion depth centers along X
  cowlGeo.translate(0, 0, -0.28);
  cowlGeo.rotateY(-Math.PI * 0.5);
  const rearBody = new THREE.Mesh(cowlGeo, bodyMat);
  rearBody.position.set(0, 0.0, -0.46);
  rearBody.castShadow = true;
  rearBody.receiveShadow = true;
  bodyPivot.add(rearBody);

  // Cream retro side stripes on rear cowls
  const stripeGeo = trackGeo(new THREE.BoxGeometry(0.03, 0.075, 0.64));
  const stripeL = new THREE.Mesh(stripeGeo, creamMat);
  stripeL.position.set(0.365, 0.64, -0.54);
  stripeL.rotation.x = 0.08;
  bodyPivot.add(stripeL);
  const stripeR = stripeL.clone();
  stripeR.position.x = -0.365;
  bodyPivot.add(stripeR);

  // --- Sculpted Front Leg Shield / Apron ---
  const apronGroup = new THREE.Group();
  apronGroup.position.set(0, 0.34, 0.48);
  apronGroup.rotation.x = -0.24; // Raked stylishly backward

  const apronOuter = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.58, 0.66, 0.16)), bodyMat);
  apronOuter.position.set(0, 0.32, 0.02);
  apronOuter.castShadow = true;
  apronGroup.add(apronOuter);

  // Rounded front nose curve
  const apronNose = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.28, 0.29, 0.66, 14, 1, false, -Math.PI * 0.5, Math.PI)),
    bodyMat
  );
  apronNose.rotation.y = Math.PI * 0.5;
  apronNose.scale.set(0.52, 1, 1);
  apronNose.position.set(0, 0.32, 0.08);
  apronNose.castShadow = true;
  apronGroup.add(apronNose);

  // Cream inner shield trim facing rider
  const innerShield = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.50, 0.6, 0.06)), creamMat);
  innerShield.position.set(0, 0.32, -0.07);
  apronGroup.add(innerShield);

  // Chrome center nose tie + horn grille
  const chromeTie = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.09, 0.52, 0.05)), chromeMat);
  chromeTie.position.set(0, 0.31, 0.21);
  apronGroup.add(chromeTie);

  // Front amber turn signals
  const blinkerGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.06, 0.05));
  const fBlinkL = new THREE.Mesh(blinkerGeo, amberMat);
  fBlinkL.position.set(0.21, 0.45, 0.16);
  apronGroup.add(fBlinkL);
  const fBlinkR = fBlinkL.clone();
  fBlinkR.position.x = -0.21;
  apronGroup.add(fBlinkR);

  bodyPivot.add(apronGroup);

  // --- Contoured Padded Saddle Seat ---
  const seatBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.13, 0.72)), seatMat);
  seatBase.position.set(0, 0.89, -0.34);
  seatBase.castShadow = true;
  bodyPivot.add(seatBase);

  const seatRoundFront = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.13, 12)), seatMat);
  seatRoundFront.position.set(0, 0.89, -0.01);
  bodyPivot.add(seatRoundFront);

  const seatRoundRear = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.23, 0.23, 0.13, 12)), seatMat);
  seatRoundRear.position.set(0, 0.89, -0.68);
  bodyPivot.add(seatRoundRear);

  // Rear chrome passenger grab rail loop
  const grabBar = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.24, 0.022, 8, 18, Math.PI)),
    chromeMat
  );
  grabBar.rotation.x = Math.PI * 0.5;
  grabBar.rotation.z = Math.PI;
  grabBar.position.set(0, 0.90, -0.78);
  bodyPivot.add(grabBar);

  // --- Tail Light, Rear Blinkers & License Plate ---
  const tailHousing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.11, 0.12)), darkMetalMat);
  tailHousing.position.set(0, 0.72, -1.03);
  bodyPivot.add(tailHousing);

  const brakeLight = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.19, 0.08, 0.05)), brakeLightMat);
  brakeLight.position.set(0, 0.72, -1.08);
  bodyPivot.add(brakeLight);

  const rBlinkGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.055, 0.05));
  const rBlinkL = new THREE.Mesh(rBlinkGeo, amberMat);
  rBlinkL.position.set(0.18, 0.72, -1.05);
  bodyPivot.add(rBlinkL);
  const rBlinkR = rBlinkL.clone();
  rBlinkR.position.x = -0.18;
  bodyPivot.add(rBlinkR);

  // License plate tilted slightly under taillight
  const plateMesh = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.32, 0.12)),
    trackMat(new THREE.MeshStandardMaterial({ map: textures.licensePlate, roughness: 0.4 }))
  );
  plateMesh.rotation.y = Math.PI;
  plateMesh.rotation.x = 0.18;
  plateMesh.position.set(0, 0.55, -1.07);
  bodyPivot.add(plateMesh);

  // --- Exhaust Pipe on Right Side (-X) ---
  const muffler = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.068, 0.58, 12)), darkMetalMat);
  muffler.rotation.x = Math.PI * 0.5 - 0.14;
  muffler.position.set(-0.34, 0.31, -0.68);
  muffler.castShadow = true;
  bodyPivot.add(muffler);

  const heatShield = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.064, 0.064, 0.36, 10, 1, true, 0, Math.PI)),
    chromeMat
  );
  heatShield.rotation.x = Math.PI * 0.5 - 0.14;
  heatShield.rotation.z = Math.PI * 0.5;
  heatShield.position.set(-0.35, 0.32, -0.66);
  bodyPivot.add(heatShield);

  const exhaustTip = new THREE.Object3D();
  exhaustTip.position.set(-0.34, 0.36, -0.99);
  bodyPivot.add(exhaustTip);

  // Rear coiled suspension shock absorbers (visual mechanical polish!)
  const springGeo = trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 0.28, 8));
  [-0.22, 0.22].forEach((sx) => {
    const shock = new THREE.Mesh(springGeo, chromeMat);
    shock.position.set(sx, 0.39, -0.62);
    shock.rotation.x = 0.28;
    bodyPivot.add(shock);
    const coil = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.044, 0.012, 6, 12)),
      bodyMat
    );
    coil.rotation.x = Math.PI * 0.5 + 0.28;
    coil.position.set(sx, 0.42, -0.61);
    bodyPivot.add(coil);
  });

  // --- Rear Insulated Delivery Box (Signature iconic silhouette!) ---
  const rack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.56, 0.04, 0.54)), darkMetalMat);
  rack.position.set(0, 0.94, -0.96);
  bodyPivot.add(rack);

  const deliveryBoxGroup = new THREE.Group();
  deliveryBoxGroup.position.set(0, 1.24, -0.96);

  const sideMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.deliveryBoxSide, roughness: 0.4 }));
  const backMat = trackMat(new THREE.MeshStandardMaterial({ map: textures.deliveryBoxFront, roughness: 0.35 }));
  const boxTopMat = trackMat(new THREE.MeshStandardMaterial({ color: palette.boxAccent, roughness: 0.32 }));
  const boxBottomMat = trackMat(new THREE.MeshStandardMaterial({ color: palette.boxPrimary, roughness: 0.45 }));

  const boxMaterials = [sideMat, sideMat, boxTopMat, boxBottomMat, backMat, backMat];
  const parcelBox = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.54, 0.52, 0.48)), boxMaterials);
  parcelBox.castShadow = true;
  parcelBox.receiveShadow = true;
  deliveryBoxGroup.add(parcelBox);

  // Lid bevel rim
  const lid = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.58, 0.08, 0.52)), boxTopMat);
  lid.position.set(0, 0.25, 0);
  lid.castShadow = true;
  deliveryBoxGroup.add(lid);

  // Dark latch clasp facing back (-Z)
  const latch = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.09, 0.04)), darkMetalMat);
  latch.position.set(0, 0.21, -0.265);
  deliveryBoxGroup.add(latch);

  bodyPivot.add(deliveryBoxGroup);

  // --- Pivoting Front Steering Fork, Fender, Wheel & Handlebar ---
  const steerPivot = new THREE.Group();
  steerPivot.position.set(0, 0, frontZ);
  bodyPivot.add(steerPivot);

  const frontWheelSpin = buildWheel(wr, 0.145, palette.rim, tracker);
  frontWheelSpin.position.set(0, wr, 0);
  steerPivot.add(frontWheelSpin);

  // Curved front fender over wheel
  const fender = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(wr + 0.06, wr + 0.06, 0.22, 16, 1, false, -0.35, Math.PI * 0.62)),
    bodyMat
  );
  fender.rotation.z = Math.PI * 0.5;
  fender.rotation.y = Math.PI;
  fender.rotation.x = 0.05;
  fender.position.set(0, wr + 0.02, 0);
  fender.castShadow = true;
  steerPivot.add(fender);

  // Angled twin fork legs
  const forkLegGeo = trackGeo(new THREE.CylinderGeometry(0.026, 0.024, 0.72, 10));
  const forkL = new THREE.Mesh(forkLegGeo, chromeMat);
  forkL.position.set(0.11, 0.58, -0.09);
  forkL.rotation.x = -0.26;
  steerPivot.add(forkL);
  const forkR = forkL.clone();
  forkR.position.x = -0.11;
  steerPivot.add(forkR);

  // Steering stem column
  const stem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.062, 0.42, 12)), darkMetalMat);
  stem.position.set(0, 0.90, -0.18);
  stem.rotation.x = -0.26;
  steerPivot.add(stem);

  // Handlebar cowl & rounded headlight
  const cowl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.18, 0.2)), bodyMat);
  cowl.position.set(0, 1.07, -0.21);
  cowl.castShadow = true;
  steerPivot.add(cowl);

  const cowlSideL = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.09, 0.09, 0.16, 12)), bodyMat);
  cowlSideL.rotation.z = Math.PI * 0.5;
  cowlSideL.position.set(0.18, 1.07, -0.23);
  steerPivot.add(cowlSideL);
  const cowlSideR = cowlSideL.clone();
  cowlSideR.position.x = -0.18;
  steerPivot.add(cowlSideR);

  // Headlight chrome bezel + glowing lens
  const bezel = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.095, 0.018, 8, 18)), chromeMat);
  bezel.position.set(0, 1.07, -0.10);
  steerPivot.add(bezel);

  const headlight = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.088, 16)), headlightMat);
  headlight.position.set(0, 1.07, -0.095);
  steerPivot.add(headlight);

  // Subtle warm forward headlight beam cone for extra arcade polish
  const beamCone = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(0.55, 2.2, 12, 1, true)),
    trackMat(
      new THREE.MeshBasicMaterial({
        color: "#fff3b0",
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    )
  );
  beamCone.rotation.x = -Math.PI * 0.5 + 0.16;
  beamCone.position.set(0, 0.9, 1.05);
  steerPivot.add(beamCone);

  // Tiny speedometer dial facing rider (-Z)
  const dial = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(0.065, 16)),
    trackMat(new THREE.MeshBasicMaterial({ map: textures.speedDial }))
  );
  dial.rotation.y = Math.PI;
  dial.rotation.x = 0.55;
  dial.position.set(0, 1.15, -0.29);
  steerPivot.add(dial);

  // Handlebar tubes & rubber grips
  const barGeo = trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 0.72, 10));
  const bar = new THREE.Mesh(barGeo, chromeMat);
  bar.rotation.z = Math.PI * 0.5;
  bar.position.set(0, 1.08, -0.26);
  steerPivot.add(bar);

  const gripGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.16, 10));
  const gripL = new THREE.Mesh(gripGeo, rubberMat);
  gripL.rotation.z = Math.PI * 0.5;
  gripL.position.set(0.35, 1.08, -0.28);
  gripL.rotation.y = 0.16;
  steerPivot.add(gripL);

  const gripR = new THREE.Mesh(gripGeo, rubberMat);
  gripR.rotation.z = Math.PI * 0.5;
  gripR.position.set(-0.35, 1.08, -0.28);
  gripR.rotation.y = -0.16;
  steerPivot.add(gripR);

  // Brake levers
  const leverGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.016, 0.02));
  const leverL = new THREE.Mesh(leverGeo, chromeMat);
  leverL.position.set(0.32, 1.07, -0.21);
  steerPivot.add(leverL);
  const leverR = leverL.clone();
  leverR.position.x = -0.32;
  steerPivot.add(leverR);

  // Round retro side mirrors!
  const stalkGeo = trackGeo(new THREE.CylinderGeometry(0.01, 0.01, 0.22, 6));
  const mirrorHousingGeo = trackGeo(new THREE.CylinderGeometry(0.068, 0.068, 0.03, 14));
  const mirrorFaceGeo = trackGeo(new THREE.CircleGeometry(0.056, 14));

  const addMirror = (side: 1 | -1) => {
    const stalk = new THREE.Mesh(stalkGeo, chromeMat);
    stalk.position.set(side * 0.27, 1.21, -0.26);
    stalk.rotation.z = side * -0.38;
    steerPivot.add(stalk);

    const housing = new THREE.Mesh(mirrorHousingGeo, chromeMat);
    housing.rotation.x = Math.PI * 0.5;
    housing.position.set(side * 0.34, 1.31, -0.26);
    steerPivot.add(housing);

    const glass = new THREE.Mesh(mirrorFaceGeo, mirrorGlassMat);
    glass.rotation.y = Math.PI;
    glass.position.set(side * 0.34, 1.31, -0.278);
    steerPivot.add(glass);
  };
  addMirror(1);
  addMirror(-1);

  // Grip anchors for rider hands to track steering smoothly
  const leftGripAnchor = new THREE.Object3D();
  leftGripAnchor.position.set(0.35, 1.08, -0.29);
  steerPivot.add(leftGripAnchor);

  const rightGripAnchor = new THREE.Object3D();
  rightGripAnchor.position.set(-0.35, 1.08, -0.29);
  steerPivot.add(rightGripAnchor);

  // Rider mount right atop the front-mid saddle
  const riderMount = new THREE.Group();
  riderMount.position.set(0, 0.94, -0.28);
  bodyPivot.add(riderMount);

  return {
    root,
    bodyPivot,
    steerPivot,
    frontWheelSpin,
    rearWheelSpin,
    leftGripAnchor,
    rightGripAnchor,
    riderMount,
    brakeLightMat,
    headlightMat,
    exhaustTip,
    rearTireContact,
    contactShadowMesh,
    hornRing,
    hornRingMat,
    deliveryBoxGroup,
    setColors: (bodyHex: string, creamHex?: string, boxAccentHex?: string) => {
      bodyMat.color.set(bodyHex);
      if (creamHex) creamMat.color.set(creamHex);
      if (boxAccentHex) boxTopMat.color.set(boxAccentHex);
    },
  };
}
