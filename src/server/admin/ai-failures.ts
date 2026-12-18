// Older logs can contain provider messages. Display only known, non-sensitive categories.
export function failureLabel(value: string | null) {
  const http = value?.match(/\bHTTP (\d{3})\b/);
  if (http) {
    const status = Number(http[1]);
    const label =
      status === 400
        ? "Request rejected"
        : status === 401 || status === 403
          ? "Access denied"
          : status === 429
            ? "Rate or quota limit"
            : status >= 500
              ? "Provider unavailable"
              : "Provider error";
    const field = value?.match(
      /\b(?:max_output_tokens|response_format|reasoning\.effort|text\.format|tool_choice|max_tool_calls|tools|model)\b/,
    )?.[0];
    return label + " (HTTP " + status + ")" + (field ? " · " + field : "");
  }
  if (
    value &&
    [
      "Output token limit reached",
      "Response schema mismatch",
      "Invalid JSON",
      "Uncited official document",
      "Empty response",
      "Missing provider usage",
      "Transport or response error",
      "Interrupted or incomplete stream",
      "Provider timeout",
      "Unexpected provider response",
    ].includes(value)
  )
    return value;
  if (/incomplete|invalid/i.test(value ?? ""))
    return "Incomplete or invalid response";
  return "Cause not recorded";
}
