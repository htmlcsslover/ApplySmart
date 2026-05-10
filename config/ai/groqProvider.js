// GitHub Pages cannot hide API keys. Use localStorage only for local MVP testing.
// For public usage, move this call behind a serverless proxy.
export async function generateJobsWithGroq(prompt) {
  const apiKey = localStorage.getItem("GROQ_API_KEY");
  const model = localStorage.getItem("GROQ_MODEL") || "llama-3.1-8b-instant";

  if (!apiKey) {
    throw new Error("Missing API key: GROQ_API_KEY");
  }

  const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages: [
        {
          role: "system",
          content: "Return strict JSON only. Do not wrap the response in markdown.",
        },
        {
          role: "user",
          content: prompt,
        },
      ],
      temperature: 0.2,
      response_format: { type: "json_object" },
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();

    if (response.status === 429) {
      throw new Error(`Groq rate limit error 429: ${errorText}`);
    }

    throw new Error(`Groq API error ${response.status}: ${errorText}`);
  }

  const data = await response.json();
  const text = data.choices?.[0]?.message?.content;

  if (!text) {
    throw new Error("Groq returned an empty job response.");
  }

  return text;
}

export async function analyzeWithGroq(prompt) {
  return generateJobsWithGroq(prompt);
}
