export function normalizeText(text) {
  return String(text || "")
    .toLowerCase()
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
