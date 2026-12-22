// State for automated tests (window.__slop) – only visible in development (from Starbugs).
import { DEV } from './config.js';

const status = { scene: 'init', milestones: [], errors: [], done: false };
if (DEV && typeof window !== 'undefined') window.__slop = status;

export function setStatus(patch) {
  Object.assign(status, patch);
}

export function milestone(name) {
  if (!status.milestones.includes(name)) status.milestones.push(name);
}
