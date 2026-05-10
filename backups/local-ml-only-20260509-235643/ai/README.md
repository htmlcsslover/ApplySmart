# Groq + Local Resume Analysis

This project uses Groq as the only real AI provider. Local browser logic handles resume parsing, skill extraction, and role recommendation at $0.

## Cost And Hosting Notes

- Groq has free usage, but rate limits apply.
- If Groq is missing a key, rate-limited, offline, or returns an API error, `aiService.js` uses local fallback logic.
- Do not commit API keys.
- GitHub Pages cannot hide API keys because all frontend files are public.
- For public AI usage later, move Groq calls to a serverless function such as Netlify Functions, Vercel Functions, Supabase Edge Functions, or Cloudflare Workers.
- Local role recommendation is always $0 and runs fully in the browser.

## Local Groq Key

For local testing only:

```js
localStorage.setItem("GROQ_API_KEY", "your_groq_key_here");
```

Optional model override:

```js
localStorage.setItem("GROQ_MODEL", "llama-3.1-8b-instant");
```

## Usage

```js
import { analyzeResumeAgainstJob } from "./config/ai/aiService.js";

const result = await analyzeResumeAgainstJob({
  resumeText,
  jobDescription,
});

console.log(result);
```

If importing from a file inside `page/`, use:

```js
import { analyzeResumeAgainstJob } from "../config/ai/aiService.js";
```

## Related Modules

- `config/resume/resumeUpload.js` handles file input.
- `config/resume/resumeParser.js` extracts clean text and skills.
- `config/resume/resumeStorage.js` saves resume data in LocalStorage.
- `config/ml/roleRecommender.js` recommends roles locally.
