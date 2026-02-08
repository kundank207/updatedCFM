const BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.trim() ||
  "http://localhost:8080";

type AuthData = {
  token: string;
};

export const authFetch = async (
  url: string,
  options: RequestInit = {}
): Promise<Response> => {
  // Build final URL
  const finalUrl = url.startsWith("http")
    ? url
    : `${BASE_URL}${url}`;

  // Read auth from localStorage
  let token: string | null = null;

  try {
    const raw = localStorage.getItem("courseflow_auth");
    if (raw) {
      const parsed: AuthData = JSON.parse(raw);
      token = parsed.token || null;
    }
  } catch {
    console.warn("Invalid auth data in localStorage");
  }

  // Build headers safely
  const headers: HeadersInit = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  // Debug (remove in production if you want)
  console.log("[authFetch]", finalUrl);

  // Make request
  const response = await fetch(finalUrl, {
    ...options,
    headers,
    credentials: "include",
  });

  // Handle common auth errors centrally
  if (response.status === 401) {
    console.warn("Unauthorized (401)");
    // optional: logout / redirect
  }

  if (response.status === 403) {
    console.warn("Forbidden (403)");
  }

  return response;
};
