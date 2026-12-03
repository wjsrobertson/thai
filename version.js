// The app's version (2026-12-01, the user's request: "add a version increment to each commit", to tell
// whether an iPhone has picked up a push), as MAJOR.MINOR.N ("1.0.446", the user's call).
// tools/hooks/pre-commit sets N to the last commit's plus one; MAJOR.MINOR are changed by hand here.
// Settings → Updates shows it.
export const APP_VERSION = '1.0.539';
