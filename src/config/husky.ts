export function huskyPreCommit(): string {
  return ["pnpm check", "pnpm test", ""].join("\n");
}

export function huskyCommitMsg(): string {
  return ['pnpm exec commitlint --edit "$1"', ""].join("\n");
}
