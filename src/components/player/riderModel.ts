import * as THREE from "three";
import {
  AnimationPreviewState,
  CHARACTER_MAP,
  CharacterCustomization,
  CharacterSpec,
} from "@/data/characters";
import { ScooterPalette } from "@/data/scooterConfig";
import { ResourceTracker } from "@/utils/textures";

export interface RiderPoseParams {
  steerRatio: number; // -1 (right) .. +1 (left)
  speedRatio: number; // 0 .. 1+
  isDrifting: boolean;
  accelInput: number; // -1..1
  brakeInput: boolean;
  bumpOffset: number;
  time: number;
  actionTimer: number; // 0..1 wave / punch timer
  leftGripInBody: THREE.Vector3;
  rightGripInBody: THREE.Vector3;
  /** Optional explicit override used by Garage animation preview turntable */
  previewState?: AnimationPreviewState;
  standingMode?: boolean;
}

export interface RiderRig {
  root: THREE.Group;
  torsoPivot: THREE.Group;
  headPivot: THREE.Group;
  leftShoulder: THREE.Group;
  rightShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightElbow: THREE.Group;
  /** Hip pivot groups (rotation.x = 0 is straight vertical standing thigh; negative raises thigh forward for riding) */
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  /** Knee pivot groups (rotation.x = 0 is straight leg; positive bends shin backward naturally) */
  leftKnee: THREE.Group;
  rightKnee: THREE.Group;
  /** Ankle pivot groups (keeps shoe sole flat on ground/floorboard) */
  leftAnkle: THREE.Group;
  rightAnkle: THREE.Group;
  /** Straight-leg vertical distance from pelvis root center to bottom of shoe sole */
  standingHipHeight: number;
  /** Explicitly clears every riding/crash joint rotation into a clean upright neutral standing pose */
  resetSkeletonPose: () => void;
  updatePose: (params: RiderPoseParams) => void;
}

/**
 * Unified customizable stylized 3D character rig supporting all parody archetypes,
 * cosmetic slots (helmet, hair, top style, pants, shoes, glasses, accessories),
 * and all 11 animation states: idle, sitting, steering, acceleration, braking,
 * turning, drifting, punching, falling, victory, defeat.
 */
export function buildCharacterRig(
  spec: CharacterSpec,
  custom: CharacterCustomization,
  tracker: ResourceTracker
): RiderRig {
  const root = new THREE.Group();
  const trackGeo = <T extends THREE.BufferGeometry>(g: T) => tracker.trackGeometry(g);
  const trackMat = <T extends THREE.Material>(m: T) => tracker.trackMaterial(m);

  // Body build scaling (gentle width tweaks keep skeleton aligned on scooter!)
  const torsoWidth =
    spec.bodyBuild === "broad" ? 1.16 : spec.bodyBuild === "compact" ? 1.05 : spec.bodyBuild === "slender" ? 0.94 : 1.04;

  // Shared cosmetic materials
  const skinMat = trackMat(new THREE.MeshStandardMaterial({ color: spec.skinColor, roughness: 0.58 }));
  const shirtMat = trackMat(new THREE.MeshStandardMaterial({ color: custom.shirtColor, roughness: 0.58 }));
  const jacketMat = trackMat(new THREE.MeshStandardMaterial({ color: custom.jacketColor, roughness: 0.42 }));
  const pantsMat = trackMat(new THREE.MeshStandardMaterial({ color: custom.pantsColor, roughness: 0.72 }));
  const hairMat = trackMat(new THREE.MeshStandardMaterial({ color: custom.hairColor, roughness: 0.75 }));
  const helmetMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: custom.helmetColor,
      roughness: 0.18,
      metalness: custom.helmet === "gold_crown" ? 0.72 : 0.1,
    })
  );
  const shoeMat = trackMat(new THREE.MeshStandardMaterial({ color: custom.shoesColor, roughness: 0.5 }));
  const soleMat = trackMat(new THREE.MeshStandardMaterial({ color: "#fff8eb", roughness: 0.72 }));
  const darkMat = trackMat(new THREE.MeshStandardMaterial({ color: "#1d222b", roughness: 0.55 }));
  const chromeMat = trackMat(new THREE.MeshStandardMaterial({ color: "#d7e0ea", roughness: 0.2, metalness: 0.88 }));
  const goldMat = trackMat(new THREE.MeshStandardMaterial({ color: "#fbbf24", roughness: 0.22, metalness: 0.82 }));
  const gloveMat = trackMat(new THREE.MeshStandardMaterial({ color: "#2b303a", roughness: 0.62 }));
  const visorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: "#1b263b",
      roughness: 0.08,
      metalness: 0.65,
      transparent: true,
      opacity: 0.8,
    })
  );

  // Determine torso base material based on outfit style
  const mainTopMat =
    custom.topStyle === "puffer_vest" ||
    custom.topStyle === "leather_jacket"
      ? jacketMat
      : shirtMat;
  const sleeveMat =
    custom.topStyle === "leather_jacket" ? jacketMat : custom.topStyle === "fitted_tee" ? skinMat : shirtMat;

  // --- Pelvis / seated hips ---
  const pelvisMat =
    custom.topStyle === "kurta" || custom.topStyle === "monk_tunic" || custom.topStyle === "saree_wrap"
      ? shirtMat
      : pantsMat;
  const pelvis = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36 * torsoWidth, 0.16, 0.28)), pelvisMat);
  pelvis.position.set(0, 0.04, 0);
  pelvis.castShadow = true;
  root.add(pelvis);

  // Saree drape / Kurta skirt apron
  if (custom.topStyle === "kurta" || custom.topStyle === "monk_tunic" || custom.topStyle === "saree_wrap") {
    const skirt = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.19 * torsoWidth, 0.24 * torsoWidth, 0.34, 12)),
      shirtMat
    );
    skirt.position.set(0, -0.05, 0.03);
    skirt.scale.set(1, 1, 0.82);
    skirt.castShadow = true;
    root.add(skirt);

    if (custom.topStyle === "saree_wrap") {
      // Decorative green/accent saree border stripe
      const border = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.236 * torsoWidth, 0.245 * torsoWidth, 0.075, 12)),
        jacketMat
      );
      border.position.set(0, -0.18, 0.03);
      border.scale.set(1, 1, 0.83);
      root.add(border);
    }
  }

  // --- Articulated 3-joint Legs (Hip -> Knee -> Ankle -> Flat Foot) ---
  // In neutral (0, 0, 0) rotation, legs hang straight vertically downward — a true standing human skeleton!
  // Exact straight drop from hip pivot (y=0) to shoe sole bottom: 0.34 (thigh) + 0.34 (shin) + 0.095 (foot) = 0.775m.
  const THIGH_LEN = 0.34;
  const SHIN_LEN = 0.34;
  const STANDING_HIP_HEIGHT = 0.775;

  const makeLeg = (side: 1 | -1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.145, 0, 0);

    const thigh = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.082, 0.22, 6, 10)), pantsMat);
    thigh.position.set(0, -THIGH_LEN * 0.5, 0);
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -THIGH_LEN, 0);
    hip.add(knee);

    const shin = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.072, 0.22, 6, 10)), pantsMat);
    shin.position.set(0, -SHIN_LEN * 0.5, 0);
    shin.castShadow = true;
    knee.add(shin);

    const ankle = new THREE.Group();
    ankle.position.set(0, -SHIN_LEN, 0);
    knee.add(ankle);

    // Footwear style (Sneakers / Sandals / Boots) — sole bottom rests flush at y = -0.095
    if (custom.shoesStyle === "boots") {
      const boot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.138, 0.14, 0.25)), shoeMat);
      boot.position.set(0, -0.025, 0.055);
      boot.castShadow = true;
      ankle.add(boot);
    } else if (custom.shoesStyle === "sandals") {
      const foot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.125, 0.056, 0.22)), skinMat);
      foot.position.set(0, -0.044, 0.048);
      ankle.add(foot);
      const strap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.132, 0.032, 0.08)), shoeMat);
      strap.position.set(0, -0.02, 0.06);
      ankle.add(strap);
      const sole = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.134, 0.026, 0.24)), shoeMat);
      sole.position.set(0, -0.082, 0.05);
      ankle.add(sole);
    } else {
      const shoe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.13, 0.078, 0.24)), shoeMat);
      shoe.position.set(0, -0.024, 0.05);
      shoe.castShadow = true;
      ankle.add(shoe);
      const sole = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.136, 0.032, 0.25)), soleMat);
      sole.position.set(0, -0.079, 0.05);
      ankle.add(sole);
    }

    return { hip, knee, ankle };
  };

  const leftLegObj = makeLeg(1);
  const rightLegObj = makeLeg(-1);
  const leftLeg = leftLegObj.hip;
  const rightLeg = rightLegObj.hip;
  const leftKnee = leftLegObj.knee;
  const rightKnee = rightLegObj.knee;
  const leftAnkle = leftLegObj.ankle;
  const rightAnkle = rightLegObj.ankle;
  root.add(leftLeg);
  root.add(rightLeg);

  // --- Articulated Torso ---
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.09, 0.02);
  root.add(torsoPivot);

  if (custom.topStyle === "puffer_vest") {
    const bandRadii = [0.2, 0.23, 0.22, 0.17];
    const bandHeights = [0.1, 0.22, 0.34, 0.45];
    for (let i = 0; i < bandRadii.length; i++) {
      const band = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(bandRadii[i], 14, 10)), mainTopMat);
      band.scale.set(torsoWidth, 0.48, 0.84);
      band.position.set(0, bandHeights[i], 0);
      band.castShadow = true;
      torsoPivot.add(band);
    }
    const zipper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.03, 0.38, 0.03)), darkMat);
    zipper.position.set(0, 0.28, 0.185);
    torsoPivot.add(zipper);
  } else {
    const chest = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.19 * torsoWidth, 0.17 * torsoWidth, 0.49, 14)),
      mainTopMat
    );
    chest.scale.set(1.06, 1, 0.78);
    chest.position.set(0, 0.27, 0);
    chest.castShadow = true;
    torsoPivot.add(chest);

    const shoulders = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.195 * torsoWidth, 14, 10)),
      mainTopMat
    );
    shoulders.scale.set(1.12, 0.52, 0.76);
    shoulders.position.set(0, 0.46, 0);
    shoulders.castShadow = true;
    torsoPivot.add(shoulders);

    if (custom.topStyle === "saree_wrap") {
      // Diagonal pallu sash across chest!
      const sash = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.13, 0.58, 0.31)), jacketMat);
      sash.position.set(-0.02, 0.27, 0.01);
      sash.rotation.z = 0.56;
      torsoPivot.add(sash);
    }
    if (custom.topStyle === "leather_jacket") {
      const lapel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.44, 0.05)), shirtMat);
      lapel.position.set(0, 0.29, 0.145);
      torsoPivot.add(lapel);
    }
    if (custom.topStyle === "hoodie") {
      const hood = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.15, 12, 10)), jacketMat);
      hood.position.set(0, 0.49, -0.14);
      hood.scale.set(1.15, 0.75, 0.8);
      torsoPivot.add(hood);
    }
  }

  // Collar
  const collar = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.115, 0.036, 8, 16)), mainTopMat);
  collar.rotation.x = Math.PI * 0.5;
  collar.position.set(0, 0.51, 0);
  torsoPivot.add(collar);

  // Accessories on torso
  if (custom.accessory === "cream_shawl") {
    const shawl = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.52, 0.34)), jacketMat);
    shawl.position.set(-0.14 * torsoWidth, 0.29, 0.01);
    shawl.rotation.z = -0.06;
    shawl.castShadow = true;
    torsoPivot.add(shawl);
  }
  if (custom.accessory === "gold_chain") {
    const chain = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.12, 0.014, 6, 18, Math.PI * 1.15)), goldMat);
    chain.position.set(0, 0.41, 0.14);
    chain.rotation.x = 0.72;
    chain.rotation.z = -Math.PI * 0.075;
    torsoPivot.add(chain);
  }
  if (custom.accessory === "badge_pin") {
    const badge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.065, 0.065, 0.025)), goldMat);
    badge.position.set(0.11, 0.36, 0.155);
    torsoPivot.add(badge);
  }

  // --- Head, Hair, Facial Hair, Glasses, Helmet ---
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.56, 0.02);
  torsoPivot.add(headPivot);

  const neck = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.068, 0.075, 0.1, 10)), skinMat);
  neck.position.set(0, 0.02, 0);
  headPivot.add(neck);

  const head = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.185, 16, 14)), skinMat);
  head.position.set(0, 0.21, 0.01);
  head.castShadow = true;
  headPivot.add(head);

  // Cute ears
  [-1, 1].forEach((s) => {
    const ear = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.042, 8, 8)), skinMat);
    ear.position.set(s * 0.175, 0.205, -0.01);
    headPivot.add(ear);
  });

  // Eyes & brows
  const eyeGeo = trackGeo(new THREE.SphereGeometry(0.02, 8, 8));
  [-1, 1].forEach((s) => {
    const eye = new THREE.Mesh(eyeGeo, darkMat);
    eye.position.set(s * 0.065, 0.218, 0.176);
    headPivot.add(eye);

    const brow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.056, 0.015, 0.018)), hairMat);
    brow.position.set(s * 0.065, 0.258, 0.174);
    brow.rotation.z = spec.mustache === "thick" ? -s * 0.14 : 0;
    headPivot.add(brow);
  });

  // Forehead Tilak dot accessory
  if (custom.accessory === "tilak_dot") {
    const tilak = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.02, 8, 8)), trackMat(new THREE.MeshBasicMaterial({ color: "#dc2626" })));
    tilak.position.set(0, 0.278, 0.182);
    tilak.scale.set(1, 1.35, 0.45);
    headPivot.add(tilak);
  }

  // Mustache / Beard
  if (spec.mustache === "thick") {
    [-1, 1].forEach((s) => {
      const m = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.068, 0.032, 0.032)), hairMat);
      m.position.set(s * 0.034, 0.16, 0.185);
      m.rotation.z = -s * 0.18;
      headPivot.add(m);
    });
  } else if (spec.mustache === "pencil") {
    const m = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.095, 0.014, 0.02)), hairMat);
    m.position.set(0, 0.162, 0.184);
    headPivot.add(m);
  }

  if (spec.beard === "white_trimmed") {
    const whiteBeardMat = trackMat(new THREE.MeshStandardMaterial({ color: "#e5e7eb", roughness: 0.78 }));
    const beard = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.188, 14, 10, 0, Math.PI * 2, Math.PI * 0.56, Math.PI * 0.44)),
      whiteBeardMat
    );
    beard.position.set(0, 0.195, 0.025);
    beard.scale.set(0.95, 0.9, 0.98);
    headPivot.add(beard);
    const chin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.07, 0.08)), whiteBeardMat);
    chin.position.set(0, 0.09, 0.135);
    headPivot.add(chin);
  } else if (spec.beard === "stubble") {
    const stubbleMat = trackMat(new THREE.MeshStandardMaterial({ color: "#3d332d", roughness: 0.9 }));
    const stub = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.187, 12, 8, -Math.PI * 0.4, Math.PI * 0.8, Math.PI * 0.62, Math.PI * 0.3)),
      stubbleMat
    );
    stub.position.set(0, 0.198, 0.018);
    stub.rotation.y = Math.PI * 0.5;
    headPivot.add(stub);
  }

  // Hair styles (shown cleanly whenever no full helmet covers the crown)
  const buildHair = () => {
    if (custom.hair === "shaved") return;
    if (custom.hair === "short_swoop" || custom.hair === "side_part") {
      const cap = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.196, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.54)),
        hairMat
      );
      cap.position.set(0, 0.23, -0.015);
      cap.rotation.x = -0.18;
      headPivot.add(cap);

      const front = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.065, 0.11)), hairMat);
      front.position.set(custom.hair === "side_part" ? 0.03 : 0, 0.34, 0.12);
      front.rotation.z = custom.hair === "side_part" ? -0.12 : 0.06;
      headPivot.add(front);
    } else if (custom.hair === "white_swept") {
      const cap = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.198, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.56)),
        hairMat
      );
      cap.position.set(0, 0.235, -0.02);
      cap.rotation.x = -0.22;
      headPivot.add(cap);
    } else if (custom.hair === "bun") {
      const cap = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.196, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.58)),
        hairMat
      );
      cap.position.set(0, 0.23, -0.015);
      headPivot.add(cap);
      const bun = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.09, 10, 10)), hairMat);
      bun.position.set(0, 0.24, -0.2);
      headPivot.add(bun);
    } else if (custom.hair === "ponytail") {
      const cap = new THREE.Mesh(
        trackGeo(new THREE.SphereGeometry(0.195, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.55)),
        hairMat
      );
      cap.position.set(0, 0.23, -0.015);
      headPivot.add(cap);
      const tail = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.075, 0.26, 8)), hairMat);
      tail.position.set(0, 0.16, -0.22);
      tail.rotation.x = 0.65;
      headPivot.add(tail);
    } else if (custom.hair === "spiky") {
      for (let i = -2; i <= 2; i++) {
        const spike = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.055, 0.14, 6)), hairMat);
        spike.position.set(i * 0.06, 0.39, 0.02 - Math.abs(i) * 0.02);
        spike.rotation.z = -i * 0.2;
        headPivot.add(spike);
      }
    }
  };

  if (custom.helmet === "none" || custom.helmet === "gold_crown") {
    buildHair();
  }

  // Helmet / Headgear options
  if (
    custom.helmet === "lime_classic" ||
    custom.helmet === "saffron_race" ||
    custom.helmet === "neon_pink" ||
    custom.helmet === "royal_blue"
  ) {
    const helmetShell = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.228, 18, 16, 0, Math.PI * 2, 0, Math.PI * 0.68)),
      helmetMat
    );
    helmetShell.position.set(0, 0.24, -0.015);
    helmetShell.rotation.x = -0.14;
    helmetShell.scale.set(1, 1.02, 1.08);
    helmetShell.castShadow = true;
    headPivot.add(helmetShell);

    const stripe = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.229, 0.024, 6, 18, Math.PI * 0.72)),
      soleMat
    );
    stripe.rotation.y = Math.PI * 0.5;
    stripe.rotation.z = Math.PI * 0.16;
    stripe.position.set(0, 0.24, -0.015);
    headPivot.add(stripe);

    const rim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.215, 0.02, 8, 22)), darkMat);
    rim.rotation.x = Math.PI * 0.5 - 0.14;
    rim.position.set(0, 0.155, -0.015);
    headPivot.add(rim);

    const visor = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.232, 16, 10, -Math.PI * 0.38, Math.PI * 0.76, Math.PI * 0.36, Math.PI * 0.22)),
      visorMat
    );
    visor.position.set(0, 0.245, 0.02);
    visor.rotation.y = Math.PI * 0.5;
    headPivot.add(visor);
  } else if (custom.helmet === "gold_crown") {
    const base = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.19, 0.175, 0.08, 12)), goldMat);
    base.position.set(0, 0.38, 0);
    headPivot.add(base);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const pt = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.045, 0.12, 6)), goldMat);
      pt.position.set(Math.cos(a) * 0.14, 0.46, Math.sin(a) * 0.14);
      headPivot.add(pt);
    }
  } else if (custom.helmet === "cop_cap") {
    buildHair();
    const crown = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.19, 0.1, 14)), helmetMat);
    crown.position.set(0, 0.37, 0);
    headPivot.add(crown);
    const brim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.025, 0.16)), darkMat);
    brim.position.set(0, 0.33, 0.16);
    brim.rotation.x = 0.18;
    headPivot.add(brim);
    const emblem = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.028, 8, 8)), goldMat);
    emblem.position.set(0, 0.38, 0.2);
    headPivot.add(emblem);
  }

  // Glasses / Sunglasses
  if (custom.glasses !== "none") {
    const lensMat =
      custom.glasses === "rimless" || custom.glasses === "round_nerd"
        ? trackMat(new THREE.MeshStandardMaterial({ color: "#93c5fd", transparent: true, opacity: 0.45, roughness: 0.1 }))
        : trackMat(new THREE.MeshStandardMaterial({ color: "#111827", roughness: 0.12, metalness: 0.72 }));
    const frameMat = custom.glasses === "aviators" ? chromeMat : darkMat;

    [-1, 1].forEach((s) => {
      const lx = s * 0.068;
      if (custom.glasses === "round_nerd") {
        const ring = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.048, 0.008, 6, 14)), frameMat);
        ring.position.set(lx, 0.218, 0.186);
        headPivot.add(ring);
        const lens = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.045, 14)), lensMat);
        lens.position.set(lx, 0.218, 0.187);
        headPivot.add(lens);
      } else {
        const lens = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.088, 0.056, 0.014)), lensMat);
        lens.position.set(lx, 0.218, 0.188);
        headPivot.add(lens);
        if (custom.glasses !== "rimless") {
          const rim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.096, 0.064, 0.01)), frameMat);
          rim.position.set(lx, 0.218, 0.185);
          headPivot.add(rim);
        }
      }
    });
    const bridge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.012, 0.014)), frameMat);
    bridge.position.set(0, 0.228, 0.19);
    headPivot.add(bridge);
  }

  // --- Articulated Arms ---
  const makeArm = (side: 1 | -1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * (0.23 * torsoWidth), 0.41, 0.01);

    const upperArm = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.062, 0.19, 6, 8)), sleeveMat);
    upperArm.rotation.x = Math.PI * 0.5;
    upperArm.position.set(0, 0, 0.13);
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(0, 0, 0.25);
    shoulder.add(elbow);

    const forearmMat =
      custom.topStyle === "leather_jacket" || custom.topStyle === "hoodie" ? sleeveMat : skinMat;
    const forearm = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.052, 0.2, 6, 8)), forearmMat);
    forearm.rotation.x = Math.PI * 0.5;
    forearm.position.set(0, 0, 0.12);
    forearm.castShadow = true;
    elbow.add(forearm);

    // Iconic silver wrist bracelet on right arm (`-1`)!
    if (custom.accessory === "silver_bracelet" && side === -1) {
      const brace = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.056, 0.012, 8, 14)), chromeMat);
      brace.position.set(0, 0, 0.18);
      elbow.add(brace);
    }

    const handMat = custom.helmet === "none" ? skinMat : gloveMat;
    const glove = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.06, 10, 10)), handMat);
    glove.position.set(0, 0, 0.25);
    elbow.add(glove);

    return { shoulder, elbow };
  };

  const leftArm = makeArm(1);
  const rightArm = makeArm(-1);
  torsoPivot.add(leftArm.shoulder);
  torsoPivot.add(rightArm.shoulder);

  const scratchTarget = new THREE.Vector3();
  const scratchOrigin = new THREE.Vector3();
  const targetL = new THREE.Vector3();
  const targetR = new THREE.Vector3();

  const aimArmAt = (shoulder: THREE.Group, elbow: THREE.Group, targetInTorso: THREE.Vector3) => {
    scratchOrigin.copy(shoulder.position);
    scratchTarget.subVectors(targetInTorso, scratchOrigin);
    const dist = Math.max(0.18, scratchTarget.length());
    const yaw = Math.atan2(scratchTarget.x, scratchTarget.z);
    const horiz = Math.hypot(scratchTarget.x, scratchTarget.z);
    const pitch = -Math.atan2(scratchTarget.y, horiz);
    const reachRatio = Math.min(1, dist / 0.52);
    const bend = (1 - reachRatio) * 0.55;
    shoulder.rotation.set(pitch - bend * 0.45, yaw, 0);
    elbow.rotation.set(bend * 0.85, 0, 0);
  };

  const resetSkeletonPose = () => {
    torsoPivot.position.set(0, 0.09, 0.02);
    torsoPivot.rotation.set(0, 0, 0);
    headPivot.rotation.set(0, 0, 0);
    leftLeg.position.set(0.145, 0, 0);
    rightLeg.position.set(-0.145, 0, 0);
    leftLeg.rotation.set(0, 0, 0);
    rightLeg.rotation.set(0, 0, 0);
    leftKnee.rotation.set(0, 0, 0);
    rightKnee.rotation.set(0, 0, 0);
    leftAnkle.rotation.set(0, 0, 0);
    rightAnkle.rotation.set(0, 0, 0);
    leftArm.shoulder.rotation.set(1.48, 0.06, -0.14);
    rightArm.shoulder.rotation.set(1.48, -0.06, 0.14);
    leftArm.elbow.rotation.set(-0.18, 0, 0);
    rightArm.elbow.rotation.set(-0.18, 0, 0);
  };

  // Start seated riding constants (right-handed Y-up: -X hip raises thigh forward +Z, +X knee bends shin back down)
  const RIDE_HIP_X = -1.32;
  const RIDE_KNEE_X = 1.46;
  const RIDE_ANKLE_X = -0.14;

  const setLegPose = (standing: boolean, driftLean: number, steer: number, t: number, mode?: AnimationPreviewState) => {
    if (standing) {
      // True straight upright standing skeleton (hips, knees & ankles straight vertically!)
      leftLeg.position.set(0.145, 0, 0);
      rightLeg.position.set(-0.145, 0, 0);
      leftLeg.rotation.set(0, 0, 0);
      rightLeg.rotation.set(0, 0, 0);
      leftKnee.rotation.set(0, 0, 0);
      rightKnee.rotation.set(0, 0, 0);
      leftAnkle.rotation.set(0, 0, 0);
      rightAnkle.rotation.set(0, 0, 0);

      if (mode === "victory") {
        const bounce = Math.abs(Math.sin(t * 7)) * 0.08;
        root.position.y = bounce;
        leftKnee.rotation.x = Math.max(0, Math.sin(t * 7)) * 0.14;
        rightKnee.rotation.x = Math.max(0, Math.sin(t * 7)) * 0.14;
      } else if (mode === "falling") {
        leftLeg.rotation.set(-0.42, 0, -0.24);
        rightLeg.rotation.set(0.32, 0, 0.22);
        leftKnee.rotation.set(0.55, 0, 0);
        rightKnee.rotation.set(0.35, 0, 0);
      } else {
        root.position.y = 0;
      }
    } else {
      // Proper bent seated scooter riding pose (thighs forward, shins down, feet flat on floorboard!)
      leftLeg.position.set(0.175, 0, 0.04);
      rightLeg.position.set(-0.175, 0, 0.04);
      leftLeg.rotation.set(RIDE_HIP_X, 0, driftLean && steer > 0.25 ? -0.2 : 0);
      rightLeg.rotation.set(RIDE_HIP_X, 0, driftLean && steer < -0.25 ? 0.2 : 0);
      leftKnee.rotation.set(RIDE_KNEE_X, 0, 0);
      rightKnee.rotation.set(RIDE_KNEE_X, 0, 0);
      leftAnkle.rotation.set(RIDE_ANKLE_X, 0, 0);
      rightAnkle.rotation.set(RIDE_ANKLE_X, 0, 0);
    }
  };

  const updatePose = ({
    steerRatio,
    speedRatio,
    isDrifting,
    accelInput,
    brakeInput,
    bumpOffset,
    time,
    actionTimer,
    leftGripInBody,
    rightGripInBody,
    previewState,
    standingMode,
  }: RiderPoseParams) => {
    const mode = previewState;
    const breath = Math.sin(time * 3.1) * 0.012;

    if (standingMode && mode) {
      setLegPose(true, 0, 0, time, mode);
      torsoPivot.rotation.set(0, 0, 0);
      headPivot.rotation.set(0, 0, 0);
      torsoPivot.position.set(0, 0.09 + breath, 0.02);

      // Default relaxed standing arms down by sides
      leftArm.shoulder.rotation.set(1.38, 0.08, -0.18);
      leftArm.elbow.rotation.set(-0.22, 0, 0);
      rightArm.shoulder.rotation.set(1.38, -0.08, 0.18);
      rightArm.elbow.rotation.set(-0.22, 0, 0);

      if (mode === "victory") {
        if (spec.victoryStyle === "double_wave") {
          leftArm.shoulder.rotation.set(-2.35, 0.15, Math.sin(time * 9) * 0.24 - 0.15);
          rightArm.shoulder.rotation.set(-2.35, -0.15, -Math.sin(time * 9) * 0.24 + 0.15);
          leftArm.elbow.rotation.set(-0.4, 0, 0);
          rightArm.elbow.rotation.set(-0.4, 0, 0);
          headPivot.rotation.y = Math.sin(time * 3.2) * 0.26;
        } else if (spec.victoryStyle === "salute") {
          rightArm.shoulder.rotation.set(-1.95, 0.45, 0.2);
          rightArm.elbow.rotation.set(-1.45, 0, 0);
          headPivot.rotation.x = -0.08;
        } else if (spec.victoryStyle === "cool_nod") {
          leftArm.shoulder.rotation.set(0.3, -0.35, -0.45);
          rightArm.shoulder.rotation.set(0.3, 0.35, 0.45);
          headPivot.rotation.x = Math.sin(time * 4) * 0.14;
        } else if (spec.victoryStyle === "thumbs_up") {
          rightArm.shoulder.rotation.set(-1.45, 0.2, 0.1);
          rightArm.elbow.rotation.set(-0.7, 0, 0);
          leftArm.shoulder.rotation.set(0.85, 0, -0.25);
        } else {
          rightArm.shoulder.rotation.set(-2.6 + Math.sin(time * 10) * 0.22, 0, 0.15);
          rightArm.elbow.rotation.set(-0.35, 0, 0);
          torsoPivot.rotation.z = Math.sin(time * 5) * 0.08;
        }
      } else if (mode === "defeat") {
        torsoPivot.rotation.x = 0.28;
        headPivot.rotation.x = 0.22;
        headPivot.rotation.y = Math.sin(time * 6) * 0.28;
        if (spec.defeatStyle === "facepalm") {
          rightArm.shoulder.rotation.set(-1.95, 0.35, 0.1);
          rightArm.elbow.rotation.set(-1.25, 0, 0);
        } else if (spec.defeatStyle === "shrug") {
          leftArm.shoulder.rotation.set(0.65, 0, -0.82);
          rightArm.shoulder.rotation.set(0.65, 0, 0.82);
          leftArm.elbow.rotation.set(-1.05, 0, 0);
          rightArm.elbow.rotation.set(-1.05, 0, 0);
        } else {
          torsoPivot.rotation.z = Math.sin(time * 3.5) * 0.14;
        }
      } else if (mode === "punching") {
        const j = Math.sin(time * 14);
        torsoPivot.rotation.y = j * 0.35;
        rightArm.shoulder.rotation.set(-0.15 - Math.max(0, j) * 0.3, -0.1, 0);
        rightArm.elbow.rotation.set(0.1, 0, 0);
        leftArm.shoulder.rotation.set(0.45, 0.3, -0.35);
      } else if (mode === "falling") {
        torsoPivot.rotation.set(-0.55, Math.sin(time * 7) * 0.22, 0.26);
        leftArm.shoulder.rotation.set(-2.2, 0.35, -0.45);
        rightArm.shoulder.rotation.set(-2.1, -0.35, 0.45);
      } else {
        // idle / standing showcase subtle sway
        torsoPivot.rotation.y = Math.sin(time * 1.4) * 0.08;
        headPivot.rotation.y = Math.sin(time * 1.9) * 0.12;
      }
      return;
    }

    // --- Scooter Riding / Seated Animation States ---
    setLegPose(false, isDrifting ? 1 : 0, steerRatio, time);

    const roadBuzz = Math.sin(time * 24) * 0.008 * Math.min(1, speedRatio);
    let forwardLean =
      0.16 +
      speedRatio * 0.24 +
      (accelInput > 0 ? 0.08 : 0) +
      (brakeInput ? -0.14 : 0) +
      bumpOffset * 0.35;
    let sideLean = -steerRatio * (0.14 + speedRatio * 0.16 + (isDrifting ? 0.14 : 0));

    if (mode === "acceleration") forwardLean = 0.42 + Math.sin(time * 14) * 0.02;
    if (mode === "braking") forwardLean = -0.06;
    if (mode === "turning") sideLean = -Math.sin(time * 2.5) * 0.34;
    if (mode === "drifting") {
      sideLean = -0.42;
      forwardLean = 0.3;
    }
    if (mode === "falling") {
      forwardLean = -0.45;
      sideLean = Math.sin(time * 8) * 0.4;
    }
    if (mode === "defeat") {
      forwardLean = 0.36;
    }

    torsoPivot.rotation.set(forwardLean, steerRatio * 0.18, sideLean);
    torsoPivot.position.set(0, 0.09 + breath + roadBuzz - bumpOffset * 0.12, 0.02);
    headPivot.rotation.set(
      mode === "defeat" ? 0.25 : -forwardLean * 0.58,
      mode === "defeat" ? Math.sin(time * 6) * 0.3 : steerRatio * 0.34,
      -sideLean * 0.52
    );

    const riderBaseY = 0.94 + torsoPivot.position.y;
    const riderBaseZ = -0.28 + torsoPivot.position.z;

    targetL.set(leftGripInBody.x, leftGripInBody.y - riderBaseY, leftGripInBody.z - riderBaseZ);
    targetR.set(rightGripInBody.x, rightGripInBody.y - riderBaseY, rightGripInBody.z - riderBaseZ);
    targetL.applyEuler(new THREE.Euler(-torsoPivot.rotation.x, -torsoPivot.rotation.y, -torsoPivot.rotation.z));
    targetR.applyEuler(new THREE.Euler(-torsoPivot.rotation.x, -torsoPivot.rotation.y, -torsoPivot.rotation.z));

    aimArmAt(leftArm.shoulder, leftArm.elbow, targetL);

    if (mode === "victory") {
      rightArm.shoulder.rotation.set(-2.35, -0.15, Math.sin(time * 9) * 0.22);
      rightArm.elbow.rotation.set(-0.55, 0, 0);
    } else if (mode === "punching" || actionTimer > 0.02) {
      const swing = mode === "punching" ? Math.sin(time * 16) : 1;
      if (mode === "punching") {
        rightArm.shoulder.rotation.set(-0.25 - Math.max(0, swing) * 0.35, -0.12, 0);
        rightArm.elbow.rotation.set(0.08, 0, 0);
      } else {
        // Cheerful raised wave on horn (`Space`)
        rightArm.shoulder.rotation.set(-2.35, -0.2, -0.35);
        rightArm.elbow.rotation.set(-0.65, 0, 0);
      }
    } else if (mode === "falling") {
      rightArm.shoulder.rotation.set(-2.2, -0.4, 0.4);
      rightArm.elbow.rotation.set(-0.2, 0, 0);
    } else {
      aimArmAt(rightArm.shoulder, rightArm.elbow, targetR);
    }
  };

  return {
    root,
    torsoPivot,
    headPivot,
    leftShoulder: leftArm.shoulder,
    rightShoulder: rightArm.shoulder,
    leftElbow: leftArm.elbow,
    rightElbow: rightArm.elbow,
    leftLeg,
    rightLeg,
    leftKnee,
    rightKnee,
    leftAnkle,
    rightAnkle,
    standingHipHeight: STANDING_HIP_HEIGHT,
    resetSkeletonPose,
    updatePose,
  };
}

/** Backwards-compatible wrapper used anywhere passing only ScooterPalette */
export function buildRiderRig(palette: ScooterPalette, tracker: ResourceTracker): RiderRig {
  const spec = CHARACTER_MAP.raju_rush;
  return buildCharacterRig(spec, { ...spec.defaults, helmetColor: palette.helmet, jacketColor: palette.vest }, tracker);
}
