const KEY = 'momBday.v1';

function load() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}');
  } catch {
    return {};
  }
}

export const progress = load();

export function save(patch) {
  Object.assign(progress, patch);
  localStorage.setItem(KEY, JSON.stringify(progress));
}

export function resetProgress() {
  for (const k of Object.keys(progress)) delete progress[k];
  localStorage.removeItem(KEY);
}
