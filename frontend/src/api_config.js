// Centralized API configuration for X-SCALE Support
// Handles both HTTP and HTTPS environments with explicit protocol

const getApiBaseUrl = () => {
    if (typeof window === "undefined") {
        return "http://backend:5000/api";
    }

    return "/api";
};

export const API_BASE_URL = getApiBaseUrl();
console.log("[API Config] Using base URL:", API_BASE_URL);

export default { API_BASE_URL };
