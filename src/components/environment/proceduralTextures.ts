import * as THREE from "three";
import { makeCanvasTexture, ResourceTracker } from "@/utils/textures";

export interface ProceduralTexturePack {
  asphalt: THREE.CanvasTexture;
  sidewalkTile: THREE.CanvasTexture;
  plazaMedallion: THREE.CanvasTexture;
  checkeredStrip: THREE.CanvasTexture;
  curbStripe: THREE.CanvasTexture;
  rampChevron: THREE.CanvasTexture;
  deliveryBoxFront: THREE.CanvasTexture;
  deliveryBoxSide: THREE.CanvasTexture;
  licensePlate: THREE.CanvasTexture;
  speedDial: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  smokePuff: THREE.CanvasTexture;
  awnings: THREE.CanvasTexture[];
  facadePalette: (baseColor: string, trimColor: string, stories: number) => THREE.CanvasTexture;
  turfPattern: THREE.CanvasTexture;
  bazaarBanner: THREE.CanvasTexture;
  teaStallSign: THREE.CanvasTexture;
}

export function createProceduralTextures(tracker: ResourceTracker): ProceduralTexturePack {
  const track = <T extends THREE.Texture>(t: T): T => tracker.trackTexture(t);

  // Subtle sunlit warm-charcoal asphalt with gentle grain
  const asphalt = track(
    makeCanvasTexture(
      512,
      512,
      (ctx, w, h) => {
        ctx.fillStyle = "#3c4352";
        ctx.fillRect(0, 0, w, h);

        // Soft mottled aggregate
        let seed = 1337;
        const rand = () => {
          seed = (seed * 16807) % 2147483647;
          return (seed - 1) / 2147483646;
        };

        for (let i = 0; i < 4200; i++) {
          const x = rand() * w;
          const y = rand() * h;
          const s = 1 + rand() * 2.5;
          const v = 50 + Math.floor(rand() * 32);
          ctx.fillStyle = `rgba(${v}, ${v + 4}, ${v + 12}, 0.45)`;
          ctx.fillRect(x, y, s, s);
        }
        // Subtle darker wear streaks
        ctx.fillStyle = "rgba(28, 32, 42, 0.14)";
        ctx.fillRect(w * 0.2, 0, w * 0.12, h);
        ctx.fillRect(w * 0.68, 0, w * 0.12, h);
      },
      { repeatX: 10, repeatY: 10 }
    )
  );

  // Warm Indian sandstone/terracotta sidewalk paving
  const sidewalkTile = track(
    makeCanvasTexture(
      256,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = "#ecd7ba";
        ctx.fillRect(0, 0, w, h);
        const step = 64;
        for (let y = 0; y < h; y += step) {
          for (let x = 0; x < w; x += step) {
            const alt = ((x + y) / step) % 2 === 0;
            ctx.fillStyle = alt ? "#f1dec3" : "#e3caa7";
            ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
            ctx.strokeStyle = "#caa984";
            ctx.lineWidth = 3;
            ctx.strokeRect(x + 1.5, y + 1.5, step - 3, step - 3);
          }
        }
      },
      { repeatX: 18, repeatY: 18 }
    )
  );

  // Sunny grass/courtyard turf
  const turfPattern = track(
    makeCanvasTexture(
      256,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = "#6bbf59";
        ctx.fillRect(0, 0, w, h);
        const sq = 32;
        for (let y = 0; y < h; y += sq) {
          for (let x = 0; x < w; x += sq) {
            ctx.fillStyle = ((x + y) / sq) % 2 === 0 ? "#65b953" : "#73c960";
            ctx.fillRect(x, y, sq, sq);
          }
        }
        // Subtle flecks
        ctx.fillStyle = "rgba(255, 224, 130, 0.35)";
        for (let i = 0; i < 36; i++) {
          ctx.beginPath();
          ctx.arc((i * 73) % w, (i * 139) % h, 2, 0, Math.PI * 2);
          ctx.fill();
        }
      },
      { repeatX: 14, repeatY: 14 }
    )
  );

  // Central delivery hub circular medallion
  const plazaMedallion = track(
    makeCanvasTexture(
      512,
      512,
      (ctx, w, h) => {
        const cx = w / 2;
        const cy = h / 2;
        ctx.clearRect(0, 0, w, h);

        // Sandstone base circle
        ctx.fillStyle = "#f2dec0";
        ctx.beginPath();
        ctx.arc(cx, cy, 248, 0, Math.PI * 2);
        ctx.fill();

        // Outer red-white ring
        const segs = 24;
        for (let i = 0; i < segs; i++) {
          const a0 = (i / segs) * Math.PI * 2;
          const a1 = ((i + 1) / segs) * Math.PI * 2;
          ctx.fillStyle = i % 2 === 0 ? "#e53935" : "#fff8eb";
          ctx.beginPath();
          ctx.arc(cx, cy, 246, a0, a1);
          ctx.arc(cx, cy, 224, a1, a0, true);
          ctx.closePath();
          ctx.fill();
        }

        // Inner warm ring
        ctx.fillStyle = "#ff9f1c";
        ctx.beginPath();
        ctx.arc(cx, cy, 198, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#fff6e5";
        ctx.beginPath();
        ctx.arc(cx, cy, 174, 0, Math.PI * 2);
        ctx.fill();

        // Decorative marigold mandala spokes
        ctx.save();
        ctx.translate(cx, cy);
        for (let i = 0; i < 12; i++) {
          ctx.rotate((Math.PI * 2) / 12);
          ctx.fillStyle = i % 2 === 0 ? "#ffd166" : "#f4a261";
          ctx.beginPath();
          ctx.moveTo(0, -166);
          ctx.quadraticCurveTo(20, -120, 0, -90);
          ctx.quadraticCurveTo(-20, -120, 0, -166);
          ctx.fill();
        }
        ctx.restore();

        // Center compass circle & bold parcel hub emblem
        ctx.fillStyle = "#1d3557";
        ctx.beginPath();
        ctx.arc(cx, cy, 86, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#ff9f1c";
        ctx.beginPath();
        ctx.arc(cx, cy, 74, 0, Math.PI * 2);
        ctx.fill();

        // Stylized parcel cube icon
        ctx.fillStyle = "#fff8eb";
        ctx.strokeStyle = "#16213e";
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.roundRect(cx - 34, cy - 30, 68, 60, 10);
        ctx.fill();
        ctx.stroke();

        // Cross tape on parcel
        ctx.fillStyle = "#e53935";
        ctx.fillRect(cx - 8, cy - 28, 16, 56);
        ctx.fillRect(cx - 32, cy - 8, 64, 16);
      },
      { wrap: THREE.ClampToEdgeWrapping }
    )
  );

  // Start / finish checkered strip
  const checkeredStrip = track(
    makeCanvasTexture(
      512,
      128,
      (ctx, w, h) => {
        const size = 32;
        for (let y = 0; y < h; y += size) {
          for (let x = 0; x < w; x += size) {
            const dark = ((x + y) / size) % 2 === 0;
            ctx.fillStyle = dark ? "#16213e" : "#fff8eb";
            ctx.fillRect(x, y, size, size);
          }
        }
        // Bright saffron trim borders
        ctx.fillStyle = "#ff9f1c";
        ctx.fillRect(0, 0, w, 10);
        ctx.fillRect(0, h - 10, w, 10);
      },
      { wrap: THREE.ClampToEdgeWrapping }
    )
  );

  // Classic red-and-white racing curb stripe (matches reference bottom-left!)
  const curbStripe = track(
    makeCanvasTexture(
      256,
      64,
      (ctx, w, h) => {
        ctx.fillStyle = "#fff8eb";
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = "#e53935";
        ctx.fillRect(0, 0, w * 0.5, h);
      },
      { repeatX: 6, repeatY: 1 }
    )
  );

  // Bright yellow/orange arcade chevrons for jump ramps
  const rampChevron = track(
    makeCanvasTexture(
      256,
      512,
      (ctx, w, h) => {
        ctx.fillStyle = "#2b3648";
        ctx.fillRect(0, 0, w, h);
        // Side hazard stripes
        ctx.fillStyle = "#ffb703";
        ctx.fillRect(0, 0, 22, h);
        ctx.fillRect(w - 22, 0, 22, h);
        // Glowing directional chevrons pointing toward +V (ramp crest)
        ctx.strokeStyle = "#ffd166";
        ctx.lineWidth = 24;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        for (let y = 70; y < h; y += 112) {
          ctx.beginPath();
          ctx.moveTo(48, y + 40);
          ctx.lineTo(w / 2, y - 28);
          ctx.lineTo(w - 48, y + 40);
          ctx.stroke();
        }
      },
      { wrap: THREE.ClampToEdgeWrapping }
    )
  );

  // Delivery box back graphic (vibrant saffron & emblem like concept art!)
  const deliveryBoxFront = track(
    makeCanvasTexture(
      256,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = "#ff9f1c";
        ctx.fillRect(0, 0, w, h);
        // Outer red border
        ctx.strokeStyle = "#e53935";
        ctx.lineWidth = 22;
        ctx.strokeRect(11, 11, w - 22, h - 22);
        // Reflective white corner strips
        ctx.fillStyle = "#fff8eb";
        ctx.fillRect(26, 206, w - 52, 18);
        // Bold parcel lightning badge
        ctx.fillStyle = "#16213e";
        ctx.beginPath();
        ctx.arc(w / 2, h / 2 - 12, 62, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffca28";
        ctx.beginPath();
        ctx.arc(w / 2, h / 2 - 12, 52, 0, Math.PI * 2);
        ctx.fill();
        // Lightning bolt
        ctx.fillStyle = "#e53935";
        ctx.beginPath();
        ctx.moveTo(w / 2 + 8, h / 2 - 50);
        ctx.lineTo(w / 2 - 22, h / 2 - 6);
        ctx.lineTo(w / 2 + 2, h / 2 - 6);
        ctx.lineTo(w / 2 - 12, h / 2 + 28);
        ctx.lineTo(w / 2 + 24, h / 2 - 18);
        ctx.lineTo(w / 2 + 0, h / 2 - 18);
        ctx.closePath();
        ctx.fill();
      },
      { wrap: THREE.ClampToEdgeWrapping }
    )
  );

  const deliveryBoxSide = track(
    makeCanvasTexture(
      256,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = "#f4511e";
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = "#ffca28";
        ctx.fillRect(0, 96, w, 46);
        ctx.fillStyle = "#16213e";
        ctx.font = "900 38px 'Trebuchet MS', sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("RUSH!", w / 2, 120);
        ctx.fillStyle = "#fff8eb";
        ctx.fillRect(24, 200, w - 48, 16);
      },
      { wrap: THREE.ClampToEdgeWrapping }
    )
  );

  const licensePlate = track(
    makeCanvasTexture(
      256,
      96,
      (ctx, w, h) => {
        ctx.fillStyle = "#ffd166";
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = "#16213e";
        ctx.lineWidth = 8;
        ctx.strokeRect(4, 4, w - 8, h - 8);
        ctx.fillStyle = "#16213e";
        ctx.font = "900 34px 'Trebuchet MS', monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("DL 04 DR 1", w / 2, h / 2 + 2);
      },
      { wrap: THREE.ClampToEdgeWrapping }
    )
  );

  const speedDial = track(
    makeCanvasTexture(
      128,
      128,
      (ctx, w, h) => {
        ctx.fillStyle = "#1d2a44";
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, 60, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#fff8eb";
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, 48, Math.PI * 0.75, Math.PI * 2.25);
        ctx.stroke();
        ctx.strokeStyle = "#e53935";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(w / 2, h / 2);
        ctx.lineTo(w / 2 + 28, h / 2 - 22);
        ctx.stroke();
      },
      { wrap: THREE.ClampToEdgeWrapping }
    )
  );

  const contactShadow = track(
    makeCanvasTexture(
      128,
      128,
      (ctx, w, h) => {
        const g = ctx.createRadialGradient(w / 2, h / 2, 8, w / 2, h / 2, w / 2);
        g.addColorStop(0, "rgba(18, 24, 40, 0.56)");
        g.addColorStop(0.6, "rgba(18, 24, 40, 0.25)");
        g.addColorStop(1, "rgba(18, 24, 40, 0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      },
      { wrap: THREE.ClampToEdgeWrapping }
    )
  );

  const smokePuff = track(
    makeCanvasTexture(
      64,
      64,
      (ctx, w, h) => {
        const g = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
        g.addColorStop(0, "rgba(255, 255, 255, 0.95)");
        g.addColorStop(0.55, "rgba(245, 245, 250, 0.55)");
        g.addColorStop(1, "rgba(255, 255, 255, 0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      },
      { wrap: THREE.ClampToEdgeWrapping }
    )
  );

  const makeAwning = (a: string, b: string) =>
    track(
      makeCanvasTexture(
        128,
        128,
        (ctx, w, h) => {
          const stripes = 6;
          const sw = w / stripes;
          for (let i = 0; i < stripes; i++) {
            ctx.fillStyle = i % 2 === 0 ? a : b;
            ctx.fillRect(i * sw, 0, sw + 1, h);
          }
          ctx.fillStyle = "rgba(0,0,0,0.12)";
          ctx.fillRect(0, h - 18, w, 18);
        },
        { repeatX: 2, repeatY: 1 }
      )
    );

  const awnings = [
    makeAwning("#e53935", "#fff4df"),
    makeAwning("#2a9d8f", "#fff4df"),
    makeAwning("#ff9f1c", "#fff4df"),
    makeAwning("#3a86ff", "#fff4df"),
  ];

  // Cache facade textures per color/trim/stories key
  const facadeCache = new Map<string, THREE.CanvasTexture>();
  const facadePalette = (baseColor: string, trimColor: string, stories: number) => {
    const key = `${baseColor}|${trimColor}|${stories}`;
    const existing = facadeCache.get(key);
    if (existing) return existing;

    const tex = track(
      makeCanvasTexture(
        256,
        256,
        (ctx, w, h) => {
          ctx.fillStyle = baseColor;
          ctx.fillRect(0, 0, w, h);

          // Ground floor shop band
          ctx.fillStyle = trimColor;
          ctx.fillRect(0, h - 72, w, 72);

          // Roll-up shutter door hints
          ctx.fillStyle = "rgba(22, 33, 62, 0.24)";
          ctx.fillRect(22, h - 62, 86, 62);
          ctx.fillRect(148, h - 62, 86, 62);
          ctx.strokeStyle = "rgba(255,255,255,0.28)";
          ctx.lineWidth = 2;
          for (let y = h - 54; y < h; y += 9) {
            ctx.beginPath();
            ctx.moveTo(22, y);
            ctx.lineTo(108, y);
            ctx.moveTo(148, y);
            ctx.lineTo(234, y);
            ctx.stroke();
          }

          // Upper floor windows
          const upperStories = Math.max(1, stories - 1);
          const bandH = (h - 86) / upperStories;
          for (let row = 0; row < upperStories; row++) {
            const by = 14 + row * bandH;
            // Decorative floor ledge stripe
            ctx.fillStyle = trimColor;
            ctx.fillRect(0, by + bandH - 12, w, 8);

            for (let col = 0; col < 3; col++) {
              const wx = 26 + col * 76;
              const wy = by + 10;
              const ww = 50;
              const wh = Math.min(46, bandH - 30);

              // Frame
              ctx.fillStyle = "#fff8eb";
              ctx.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);
              // Glass with diagonal sky reflection
              const wg = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
              wg.addColorStop(0, "#4ea8de");
              wg.addColorStop(0.55, "#1d3557");
              wg.addColorStop(1, "#2a547e");
              ctx.fillStyle = wg;
              ctx.fillRect(wx, wy, ww, wh);
              // Window cross mullions
              ctx.fillStyle = "#fff8eb";
              ctx.fillRect(wx + ww / 2 - 2, wy, 4, wh);
              ctx.fillRect(wx, wy + wh * 0.55, ww, 3);
            }
          }
        },
        { wrap: THREE.ClampToEdgeWrapping }
      )
    );
    facadeCache.set(key, tex);
    return tex;
  };

  const bazaarBanner = track(
    makeCanvasTexture(
      512,
      128,
      (ctx, w, h) => {
        ctx.fillStyle = "#e53935";
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = "#ffd166";
        ctx.lineWidth = 10;
        ctx.strokeRect(8, 8, w - 16, h - 16);
        // Inner navy ribbon
        ctx.fillStyle = "#16213e";
        ctx.fillRect(22, 22, w - 44, h - 44);
        ctx.fillStyle = "#ffd166";
        ctx.font = "900 44px 'Trebuchet MS', sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("CITY DELIVERY RUSH", w / 2, h / 2 + 2);
      },
      { wrap: THREE.ClampToEdgeWrapping }
    )
  );

  const teaStallSign = track(
    makeCanvasTexture(
      256,
      96,
      (ctx, w, h) => {
        ctx.fillStyle = "#ff9f1c";
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = "#16213e";
        ctx.lineWidth = 8;
        ctx.strokeRect(4, 4, w - 8, h - 8);
        ctx.fillStyle = "#16213e";
        ctx.font = "900 34px 'Trebuchet MS', sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("CHAI STOP", w / 2, h / 2 + 2);
      },
      { wrap: THREE.ClampToEdgeWrapping }
    )
  );

  return {
    asphalt,
    sidewalkTile,
    plazaMedallion,
    checkeredStrip,
    curbStripe,
    rampChevron,
    deliveryBoxFront,
    deliveryBoxSide,
    licensePlate,
    speedDial,
    contactShadow,
    smokePuff,
    awnings,
    facadePalette,
    turfPattern,
    bazaarBanner,
    teaStallSign,
  };
}
