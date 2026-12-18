function collapseHyphens(value: string): string {
  let output = "";
  let previousWasHyphen = false;
  for (const character of value) {
    if (character === "-") {
      if (!previousWasHyphen) {
        output += "-";
        previousWasHyphen = true;
      }
      continue;
    }
    output += character;
    previousWasHyphen = false;
  }
  return output;
}

function trimEdgeHyphens(value: string): string {
  let start = 0;
  let end = value.length;
  while (start < end && value[start] === "-") {
    start += 1;
  }
  while (end > start && value[end - 1] === "-") {
    end -= 1;
  }
  return value.slice(start, end);
}

export function slugifyBasic(value: string): string {
  const trimmed = value.trim();
  const lower = trimmed.toLowerCase();
  const withHyphens = lower.replaceAll(/[\s_]+/gu, "-");
  const stripped = withHyphens.replaceAll(/[^a-z0-9-]+/gu, "");
  return trimEdgeHyphens(collapseHyphens(stripped));
}