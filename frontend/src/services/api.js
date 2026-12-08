// Centralized HTTP API utility for MediSlot frontend

const BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api/v1";

export class ApiError extends Error {
  constructor(message, status = 0, data = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

async function request(endpoint, { method = "GET", body, token, signal } = {}) {
  const headers = {};

  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${BASE_URL}${endpoint}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (err) {
    // Re-throw AbortError so useEffect cleanup can ignore cancelled requests
    if (err?.name === "AbortError") {
      throw err;
    }
    throw new ApiError(
      "Unable to reach the server. Please check your connection and try again.",
      0
    );
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const serverMessage =
      payload?.message || `Request failed with status ${response.status}.`;
    throw new ApiError(serverMessage, response.status, payload);
  }

  return payload;
}

export function apiGet(endpoint, options = {}) {
  return request(endpoint, { ...options, method: "GET" });
}

export function apiPost(endpoint, body, options = {}) {
  return request(endpoint, { ...options, method: "POST", body });
}

export function apiPatch(endpoint, body, options = {}) {
  return request(endpoint, { ...options, method: "PATCH", body });
}

export function apiDelete(endpoint, options = {}) {
  return request(endpoint, { ...options, method: "DELETE" });
}
