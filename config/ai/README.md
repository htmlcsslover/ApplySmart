# Hybrid Groq + Local ML

This app uses a hybrid Groq + Local ML architecture.

- Groq is only used when generating new job suggestions.
- Generated jobs are cached in LocalStorage under `APPLYSMART_GENERATED_JOBS`.
- Local ML handles repeated scoring, role recommendations, missing skills, and resume insights.
- This reduces API usage and keeps the MVP $0-friendly.
- GitHub Pages cannot hide API keys, so Groq keys should only be used locally unless a serverless proxy is added later.

LocalStorage keys:

- `APPLYSMART_RESUME_ANALYSIS`
- `APPLYSMART_GENERATED_JOBS`
- `APPLYSMART_ML_RESULTS`

Set a local Groq key for testing:

```js
localStorage.setItem("GROQ_API_KEY", "your_groq_key_here");
```

Do not commit API keys.
