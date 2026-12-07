# @miolo/ui

Miolo's look: design tokens and the components every window and module shares.

`styles.css` is Arc's token sheet (`foundation.css`) (uiarc.dev, free tier, MIT), minus the
relative-colour chart series block that Bun's CSS parser rejects (the fixed fallback series stay).

`src/components/arc/` holds Arc's free components, unchanged (drawer, segmented control,
input, button). They are third-party code: the linter skips that folder, and they are updated by
copying a newer version, not edited.
