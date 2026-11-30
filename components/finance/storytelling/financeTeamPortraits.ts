export function financeTeamPortrait(
  raw: string,
): { id: string; name: string; src: string } | null {
  const value = raw.toLowerCase().replace(/^(staff_|skillpack:)/, "");
  const match = value.match(
    /^(finn|eli|ava|clara|nora|quinn|sarah|cole)(?:$|[-_])/,
  );
  if (!match) return null;
  const id = match[1];
  return {
    id,
    name: id.charAt(0).toUpperCase() + id.slice(1),
    src: `/finance-workspace/team/${id==="finn"?"finn-centered":id}-96.webp`,
  };
}
