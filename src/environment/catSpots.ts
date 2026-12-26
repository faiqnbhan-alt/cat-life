import * as THREE from 'three';
import { CAT_IDS } from '../game/types';

/** Where each cat is drawn this frame, and which way it faces. Grass and curtains make room. */
export const catSpots = { value: CAT_IDS.map(() => new THREE.Vector4(0, -9, 0, 0)) };
