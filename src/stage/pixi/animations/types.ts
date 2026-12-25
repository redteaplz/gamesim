export type LegMode = 'standing' | 'walking' | 'seated';

export interface CrewmateRigPose {
  /** Horizontal offset relative to ground anchor (unscaled px) */
  offsetX: number;
  /** Vertical offset relative to ground anchor (unscaled px, negative = up) */
  offsetY: number;
  /** Airborne jump height (unscaled px, >= 0, affects shadow shrink) */
  jumpHeight: number;
  /** Squash & stretch scale */
  scaleX: number;
  scaleY: number;
  /** Torso lean rotation (radians) */
  rotation: number;
  /** Smooth gaze/body direction in [-1, 1] */
  lookX: number;
  lookY: number;
  /** Whether torso/knees/backpack adopt seated posture */
  isSittingPosture: boolean;
  /** Leg animation state */
  legMode: LegMode;
  /** Walk phase angle (radians) when legMode === 'walking' */
  walkCycle: number;
  /** Subtle seated knee tap phase (seconds) when legMode === 'seated' */
  idleTime: number;
  /** Hat spring vertical offset & rotation */
  hatOffsetY: number;
  hatRotation: number;
  /** Shadow opacity multiplier */
  shadowAlpha: number;
}
