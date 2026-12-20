
const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.PROD ? "/api" : "http://localhost:5000/api");

let csrfToken = null;

async function readResponse(response) {
  const contentType = response.headers.get("content-type") || "";

  const payload = contentType.includes("application/json")
    ? await response.json()
    : { message: await response.text() };

  if (!response.ok) {
    const error = new Error(
      payload.message || payload.error || `Request failed (${response.status})`
    );
    error.status = response.status;
    error.payload = payload;
    throw error;
  }

  return payload;
}

export async function refreshCsrfToken() {
  const response = await fetch(`${API_BASE_URL}/auth/csrf-token`, {
    method: "GET",
    credentials: "include",
    headers: { Accept: "application/json" }
  });

  const payload = await readResponse(response);

  if (
    !payload ||
    typeof payload.csrfToken !== "string" ||
    !payload.csrfToken.trim()
  ) {
    throw new Error("The server did not return a valid CSRF token.");
  }

  csrfToken = payload.csrfToken;
  return csrfToken;
}

export async function apiRequest(path, options = {}) {
  const method = (options.method || "GET").toUpperCase();
  const headers = {
    Accept: "application/json",
    ...(options.headers || {})
  };

  if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
    if (!csrfToken) {
      await refreshCsrfToken();
    }

    headers["X-CSRF-Token"] = csrfToken;
  }

  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    method,
    headers,
    credentials: "include",
    body:
      options.body !== undefined
        ? JSON.stringify(options.body)
        : undefined
  });

  const payload = await readResponse(response);

  if (typeof payload?.csrfToken === "string") {
    csrfToken = payload.csrfToken;
  }

  return payload;
}

export function resetCsrfToken() {
  csrfToken = null;
}
