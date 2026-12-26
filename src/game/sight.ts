import * as THREE from 'three';

/** What the camera can see this frame, so nobody outside the picture has to be posed or drawn. */
const view = new THREE.Frustum(), m = new THREE.Matrix4(), ball = new THREE.Sphere();
/** Call once a frame, after the camera's matrices are up to date. */
export function look(camera: THREE.Camera): void { view.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); }
/** Whether any part of a ball around this point is in the picture. */
export function inSight(x: number, y: number, z: number, r: number): boolean { ball.center.set(x, y, z); ball.radius = r; return view.intersectsSphere(ball); }
