---
"tapable": patch
---

Expose the exports as `default`, so that `import tapable from "tapable"` compiled to CommonJS is no longer `undefined`.
