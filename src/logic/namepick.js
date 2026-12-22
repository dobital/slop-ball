// Name entry as on an arcade machine (controller): ↑/↓ changes the letter at
// the position, ←/→ the position – moving right past the end adds a new space
// –, delete removes the letter at the position. State: { letters, pos }.

export const NAME_CHARS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜÉÈÀÇ0123456789 '];

export const newPick = () => ({ letters: [' '], pos: 0 });

export function pickStep(state, action, max) {
  const letters = [...state.letters];
  let pos = state.pos;
  const n = NAME_CHARS.length;
  if (action === 'up' || action === 'down') {
    const i = NAME_CHARS.indexOf(letters[pos]);
    letters[pos] = NAME_CHARS[(i + (action === 'up' ? 1 : -1) + n) % n];
  } else if (action === 'left') {
    pos = Math.max(0, pos - 1);
  } else if (action === 'right') {
    if (pos < letters.length - 1) pos++;
    else if (letters.length < max) {
      letters.push(' ');
      pos++;
    }
  } else if (action === 'delete') {
    if (letters.length === 1) return newPick();
    letters.splice(pos, 1);
    pos = Math.max(0, Math.min(pos - 1, letters.length - 1));
  }
  return { letters, pos };
}

// at the last possible position (the name has the maximum length)
export const pickAtEnd = (state, max) => state.pos >= max - 1;

// finished name (spaces at the edges removed)
export const pickedName = (state) => state.letters.join('').trim();
