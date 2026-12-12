// Pieces of the gaps answer that can be used before Claude has finished writing it.

/**
 * The finished objects of the top-level "gaps" array in a JSON document that is still
 * being written, e.g. `{"gaps":[{...},{...},{"type":"peo` gives the first two objects.
 * Strings are tracked, so braces and quotes inside them don't count. Objects that don't
 * parse are skipped. Pure: callers validate each object against their schema.
 */
export function completedGaps(partial: string): unknown[] {
  const found: unknown[] = [];
  let depth = 0; // 1 = inside the top-level object, 2 = inside one of its arrays, 3 = an object in that array
  let inString = false;
  let escaped = false;
  let stringStart = -1;
  let lastKey = ""; // last string seen at depth 1 (a key, once a ":" follows)
  let key = ""; // the depth-1 property whose value we are in
  let inGaps = false;
  let objectStart = -1;

  for (let i = 0; i < partial.length; i++) {
    const ch = partial[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') {
        inString = false;
        if (depth === 1) {
          try {
            lastKey = JSON.parse(partial.slice(stringStart, i + 1));
          } catch {
            lastKey = "";
          }
        }
      }
      continue;
    }
    switch (ch) {
      case '"':
        inString = true;
        stringStart = i;
        break;
      case ":":
        if (depth === 1) key = lastKey;
        break;
      case "[":
        if (depth === 1 && key === "gaps") inGaps = true;
        depth++;
        break;
      case "{":
        if (depth === 2 && inGaps) objectStart = i;
        depth++;
        break;
      case "}":
        depth--;
        if (depth === 2 && inGaps && objectStart >= 0) {
          try {
            found.push(JSON.parse(partial.slice(objectStart, i + 1)));
          } catch {
            /* not valid JSON: skip it */
          }
          objectStart = -1;
        }
        break;
      case "]":
        depth--;
        if (depth === 1) inGaps = false;
        break;
    }
  }
  return found;
}
