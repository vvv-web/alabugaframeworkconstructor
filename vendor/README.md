# Local Framework artifact

`alabuga-framework-1.4.0-inspector.1.tgz` is the current archive. It is built from upstream `1.4.0` commit `963447bb630dca038f0c48864072e59caba1a5f3` and adds optional website typography to text blocks in the editor and standalone HTML. [framework-inspector.patch](framework-inspector.patch) contains the text-style source changes. The archive is versioned as `1.4.0-inspector.1` because upstream `1.4.0` does not include that patch.

`alabuga-framework-1.4.0-grid.4.tgz` and `alabuga-framework-1.4.0-grid.4.inspector.1.tgz` remain for rollback. The `grid.4` archives are pre-release builds of the 1.4.0 grid work. No archive has been published to a registry; the test contour installs the current archive from `vendor/`.

Constructor imports only the package's public exports. The archive contains built JS, CSS, declarations, fonts and assets, not a copy of the Framework source tree. npm's package-lock.json pins its integrity and all workspaces consume the same archive. Docker copies `vendor/` before dependency installation.

To rebuild after reviewing changes in the sibling repository, run `npm run build` there and `npm pack --ignore-scripts --pack-destination ../alabugaframeworkconstructor/vendor`. Update the lockfile's archive integrity and rerun compatibility, build and grid checks. The implementation and design provenance are described in `docs/grid-standard-iteration.ru.md`.
