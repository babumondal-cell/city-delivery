import { VehicleInput } from "@/systems/vehicle/scooterPhysics";

export interface TouchInputState {
  left: boolean;
  right: boolean;
  throttle: boolean;
  brake: boolean;
  drift: boolean;
  action: boolean;
}

export interface InputCallbacks {
  onFirstInteraction: () => void;
  onCameraPreset: () => void;
  onReset: () => void;
  onStartFromMenu: () => void;
  onWheelZoom: (delta: number) => void;
  onOrbitDrag: (dx: number, dy: number) => void;
}

/**
 * Unifies keyboard controls, multi-touch virtual buttons, wheel zoom, and mouse drag orbit.
 */
export class InputManager {
  private keys = new Set<string>();
  private touch: TouchInputState = {
    left: false,
    right: false,
    throttle: false,
    brake: false,
    drift: false,
    action: false,
  };
  private actionQueued = false;
  private dragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private canvas: HTMLElement | null = null;
  private callbacks: InputCallbacks;
  private getIsMenu: () => boolean;
  private getIsBlocked: () => boolean;

  constructor(
    callbacks: InputCallbacks,
    getIsMenu: () => boolean,
    getIsBlocked: () => boolean = () => false
  ) {
    this.callbacks = callbacks;
    this.getIsMenu = getIsMenu;
    this.getIsBlocked = getIsBlocked;
  }

  get isDragging(): boolean {
    return this.dragging;
  }

  setTouchControl(key: keyof TouchInputState, pressed: boolean): void {
    this.callbacks.onFirstInteraction();
    if (key === "action" && pressed) {
      this.actionQueued = true;
    }
    this.touch[key] = pressed;
  }

  clearTouchControls(): void {
    this.touch.left = false;
    this.touch.right = false;
    this.touch.throttle = false;
    this.touch.brake = false;
    this.touch.drift = false;
    this.touch.action = false;
  }

  getVehicleInput(): VehicleInput {
    const k = this.keys;
    const actionPressed = this.actionQueued;
    this.actionQueued = false;

    return {
      throttle: this.touch.throttle || k.has("KeyW") || k.has("ArrowUp"),
      brake: this.touch.brake || k.has("KeyS") || k.has("ArrowDown"),
      left: this.touch.left || k.has("KeyA") || k.has("ArrowLeft"),
      right: this.touch.right || k.has("KeyD") || k.has("ArrowRight"),
      drift: this.touch.drift || k.has("ShiftLeft") || k.has("ShiftRight"),
      actionPressed: actionPressed || this.touch.action,
    };
  }

  private handleKeyDown = (e: KeyboardEvent) => {
    // Don't hijack shortcuts if user interacts with a range input etc.
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) {
      return;
    }

    if (this.getIsBlocked()) {
      return;
    }

    if (
      e.code === "ArrowUp" ||
      e.code === "ArrowDown" ||
      e.code === "ArrowLeft" ||
      e.code === "ArrowRight" ||
      e.code === "Space"
    ) {
      e.preventDefault();
    }

    this.callbacks.onFirstInteraction();

    if (this.getIsMenu()) {
      if (e.code === "Enter" || e.code === "Space" || e.code === "KeyW" || e.code === "ArrowUp") {
        this.callbacks.onStartFromMenu();
      }
      return;
    }

    if (!e.repeat) {
      if (e.code === "Space") this.actionQueued = true;
      if (e.code === "KeyV") this.callbacks.onCameraPreset();
      if (e.code === "KeyR") this.callbacks.onReset();
    }

    this.keys.add(e.code);
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private handleBlur = () => {
    this.keys.clear();
    this.clearTouchControls();
    this.dragging = false;
  };

  private handleWheel = (e: WheelEvent) => {
    if (this.getIsMenu() || this.getIsBlocked()) return;
    e.preventDefault();
    this.callbacks.onWheelZoom(Math.sign(e.deltaY) * 0.65);
  };

  private handlePointerDown = (e: PointerEvent) => {
    if (e.pointerType === "touch") return; // Touch drags shouldn't hijack steering overlay
    this.callbacks.onFirstInteraction();
    this.dragging = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (!this.dragging) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.callbacks.onOrbitDrag(dx, dy);
  };

  private handlePointerUp = () => {
    this.dragging = false;
  };

  attach(canvas: HTMLElement): void {
    this.canvas = canvas;
    window.addEventListener("keydown", this.handleKeyDown, { passive: false });
    window.addEventListener("keyup", this.handleKeyUp);
    window.addEventListener("blur", this.handleBlur);
    canvas.addEventListener("wheel", this.handleWheel, { passive: false });
    canvas.addEventListener("pointerdown", this.handlePointerDown);
    window.addEventListener("pointermove", this.handlePointerMove);
    window.addEventListener("pointerup", this.handlePointerUp);
  }

  detach(): void {
    window.removeEventListener("keydown", this.handleKeyDown);
    window.removeEventListener("keyup", this.handleKeyUp);
    window.removeEventListener("blur", this.handleBlur);
    if (this.canvas) {
      this.canvas.removeEventListener("wheel", this.handleWheel);
      this.canvas.removeEventListener("pointerdown", this.handlePointerDown);
      this.canvas = null;
    }
    window.removeEventListener("pointermove", this.handlePointerMove);
    window.removeEventListener("pointerup", this.handlePointerUp);
  }
}
