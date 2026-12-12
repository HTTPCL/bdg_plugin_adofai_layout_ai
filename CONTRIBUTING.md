# Contributing

Thanks for improving the BDG exporter.

## Before opening an issue

- Confirm the bug reproduces with a minimal BDG project (two or three marker groups).
- Include the plugin version, BDG version, ADOFAI Layout AI version, operating system, and whether the local `adofai-layout` command is on PATH.
- Do not attach third-party charts, audio or personal project files unless you have the right to share them. A synthetic marker layout is usually enough.

## Pull requests

1. Keep the plugin self-contained; do not add network downloads or automatic dependency installation.
2. Keep `main.js` free of shell string concatenation. Use argv arrays.
3. Add or update tests under `test/`.
4. Run:

   ```powershell
   node --test test/plugin.test.js
   node --check main.js
   node --check renderer.js
   ```

5. Describe the user-visible behavior change and any new failure mode.

## Scope

The plugin is an exporter, not a general ADOFAI Layout AI plugin API. Changes that require new backend behavior should be proposed in the main project repository first.

## License

By contributing, you agree that your contribution is licensed under the MIT License in this repository. Third-party charts, audio and derived data are not covered by that license.
