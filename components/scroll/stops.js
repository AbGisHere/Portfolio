/**
 * Where the scroll comes to rest: progress along a stretch where the camera
 * holds still for a while (the camera's own keyframes hold there:
 * ../gradient/deskCamera.js DESK_PATH, CONTACT_PATH). (0.6.19) They place
 * the viewpoints the scroll glides between (./viewpoints.js) and the
 * house's loading holds (./houseReadiness.js).
 *
 * - desk .025: the end of the pull-back, the sun half set behind the ridges.
 * - desk .5: the top-down shot over the desk.
 * - contact .02: (0.4.0) the reading position, the laptop's screen.
 * - contact .96: (0.4.0) straight down over the pool: the contact hold.
 */
export const DESK_STOPS = [0.025, 0.5];
/** (0.5.3) Under the 3D opening the pull-back's hold is gone: the path
 * comes out of the mist straight down onto the desk
 * (../gradient/deskCamera.js DESK_PATH_3D). */
export const DESK_STOPS_3D = [0.5];
export const CONTACT_STOPS = [0.02, 0.96];
