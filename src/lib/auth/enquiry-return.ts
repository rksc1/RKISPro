const enquiryPath = "/customer/request/new";
const allowed = ["serviceType", "materialType", "quantity", "budgetRange", "projectTitle", "category"];

export function enquiryReturn(value: unknown) {
  if (typeof value !== "string" || value.length > 2000) return null;
  const [path, query] = value.split("?", 2);
  if (path !== enquiryPath) return null;
  const original = new URLSearchParams(query);
  const selected = new URLSearchParams();
  for (const key of allowed) {
    const field = original.get(key);
    if (field && field.length <= 240) selected.set(key, field);
  }
  return selected.size ? `${enquiryPath}?${selected}` : enquiryPath;
}

export function enquiryLink(path: string, next: string | null) {
  return next ? `${path}${path.includes("?") ? "&" : "?"}next=${encodeURIComponent(next)}` : path;
}
