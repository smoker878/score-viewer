export const securityHeaders = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    "Content-Security-Policy-Report-Only":
        "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'",
} as const;

export function withSecurityHeaders(response: Response, request: Request) {
    const headers = new Headers(response.headers);
    for (const [key, value] of Object.entries(securityHeaders))
        headers.set(key, value);
    if (new URL(request.url).protocol === "https:") {
        headers.set("Strict-Transport-Security", "max-age=31536000");
    }
    return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers,
    });
}
