const API_BASE_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

export async function apiRequest(endpoint, options = {}) {
    const token = localStorage.getItem("ekia_token");
    const headers = new Headers(options.headers || {});

    if (token) {
        headers.set("Authorization", `Bearer ${token}`);
    }

    // Only set JSON content-type when body is not FormData
    if (!(options.body instanceof FormData) && !headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
    }

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        ...options,
        headers,
    });

    if (response.status === 401 && endpoint !== "/api/v1/auth/login") {
        localStorage.removeItem("ekia_token");
        window.dispatchEvent(new Event("ekia:unauthorized"));
    }

    const contentType = response.headers.get("content-type") || "";
    const data = contentType.includes("application/json")
        ? await response.json()
        : await response.text();

    if (!response.ok) {
        const message =
            typeof data === "object" && data?.detail
                ? Array.isArray(data.detail)
                    ? data.detail.map((err) => err.msg).join(", ")
                    : data.detail
                : `Request failed with status ${response.status}`;
        throw new Error(message);
    }

    return data;
}