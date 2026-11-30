"""Narrow, credential-free same-origin gateway for browser InsForge sessions."""
from http.cookies import SimpleCookie

import httpx
from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import Response

router = APIRouter()
PLATFORM = "https://w93up4vk.us-east.insforge.app"
AUTH_PATHS = {
    "api/auth/public-config", "api/auth/users", "api/auth/sessions",
    "api/auth/sessions/current", "api/auth/refresh", "api/auth/logout",
    "api/auth/email/send-verification", "api/auth/email/verify",
    "api/auth/email/send-reset-password", "api/auth/email/exchange-reset-password-token",
    "api/auth/email/reset-password",
}
OAUTH_METHODS = {
    "api/auth/oauth/github": "GET",
    "api/auth/oauth/google": "GET",
    "api/auth/oauth/exchange": "POST",
}
ALLOWED = AUTH_PATHS | OAUTH_METHODS.keys() | {"api/database/records/repository_inspections", "functions/inspect-repository"}


@router.api_route("/api/auth/{auth_path:path}", methods=["GET", "POST"], include_in_schema=False)
@router.api_route("/api/database/records/repository_inspections", methods=["GET", "POST", "PATCH", "DELETE"], include_in_schema=False)
@router.post("/functions/inspect-repository", include_in_schema=False)
async def platform_proxy(request: Request):
    path = request.url.path.lstrip("/")
    if path not in ALLOWED:
        raise HTTPException(404, "Unknown platform route")
    if path in OAUTH_METHODS and request.method != OAUTH_METHODS[path]:
        raise HTTPException(405, "Method not allowed", headers={"Allow": OAUTH_METHODS[path]})
    if len(request.url.query) > 4096:
        raise HTTPException(413, "Query too large")
    origin = request.headers.get("origin")
    # The public origin remains HTTPS after the edge terminates TLS.
    expected_origin = request.app.state.public_origin or str(request.base_url).rstrip("/")
    # Mutations are first-party only. InsForge separately validates the JWT/CSRF.
    if request.method != "GET" and origin and origin != expected_origin:
        raise HTTPException(403, "Cross-origin request rejected")
    body = bytearray()
    async for chunk in request.stream():
        body.extend(chunk)
        if len(body) > 16384:
            raise HTTPException(413, "Request too large")
    headers = {key: value for key, value in request.headers.items() if key.lower() in {
        "authorization", "content-type", "cookie", "x-csrf-token", "apikey", "prefer", "accept", "accept-profile", "content-profile"
    }}
    target = f"{PLATFORM}/{path}"
    if request.url.query:
        target += f"?{request.url.query}"
    try:
        async with httpx.AsyncClient(timeout=35, follow_redirects=False) as client:
            async with client.stream(request.method, target, content=bytes(body), headers=headers) as upstream:
                payload = bytearray()
                async for chunk in upstream.aiter_bytes():
                    payload.extend(chunk)
                    if len(payload) > 4 * 1024 * 1024:
                        raise HTTPException(502, "Response too large")
                result = Response(bytes(payload), status_code=upstream.status_code, headers={
                    "Content-Type": upstream.headers.get("content-type", "application/json"),
                    "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff",
                })
                for header in upstream.headers.get_list("set-cookie"):
                    cookies = SimpleCookie(); cookies.load(header)
                    for cookie in cookies.values():
                        cookie["domain"] = ""
                        cookie["path"] = "/"
                        result.headers.append("set-cookie", cookie.OutputString())
                return result
    except httpx.HTTPError:
        raise HTTPException(502, "InsForge is temporarily unavailable") from None
