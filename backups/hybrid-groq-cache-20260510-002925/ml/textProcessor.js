export function normalizeText(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[\uFB01\uFB02]/g, (match) => (match === "\uFB01" ? "fi" : "fl"))
    .replace(/node\.js/g, "node")
    .replace(/react\.js/g, "react")
    .replace(/vue\.js/g, "vue")
    .replace(/restful/g, "rest")
    .replace(/[^\w+#\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function tokenizeText(text) {
  const normalizedText = normalizeText(text);

  if (!normalizedText) return [];

  return normalizedText.split(" ");
}

export function removeDuplicateWords(words) {
  return [...new Set((words || []).filter(Boolean))];
}
