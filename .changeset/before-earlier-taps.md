---
"tapable": patch
---

Keep a tap behind the taps registered earlier whose `before` names it. Before, `hook.tap({ name: "a", before: "b" })`, `hook.tap({ name: "b", before: "c" })`, `hook.tap("c")` ran `b, a, c`, now `a, b, c` (#168). A `before` naming a tap that doesn't exist still puts the tap first.
