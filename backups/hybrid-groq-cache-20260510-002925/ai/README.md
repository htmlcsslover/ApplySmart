# External AI Disabled

This version uses a fully local browser-based matching engine.

- It does not call external AI APIs.
- It works on GitHub Pages.
- It costs $0.
- User data stays in the browser through LocalStorage.
- No API keys are required.

The old `config/ai` files are compatibility wrappers only. New matching logic lives in `config/ml/`.

Use:

```js
import { analyzeResumeLocal, recommendRolesLocal } from "../ml/mlService.js";
```

Compatibility import:

```js
import { analyzeResumeAgainstJob } from "./config/ai/aiService.js";
```

Both paths run local JavaScript only.
