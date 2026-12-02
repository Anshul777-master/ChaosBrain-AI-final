"""URL validation helpers for outbound website checks.

This is a defense-in-depth SSRF guard, not a substitute for network egress
firewalling in production. Redirects are intentionally not followed.
"""
from __future__ import annotations

import ipaddress
import socket
from urllib.parse import urlparse


class UnsafeTargetError(ValueError):
    pass


def validate_public_http_url(raw: str) -> str:
    value = (raw or "").strip()
    if not value:
        raise UnsafeTargetError("URL is required.")
    if not value.startswith(("http://", "https://")):
        value = "https://" + value

    parsed = urlparse(value)
    if parsed.scheme not in {"http", "https"} or not parsed.hostname:
        raise UnsafeTargetError("Enter a valid http/https URL.")
    if parsed.username or parsed.password:
        raise UnsafeTargetError("URLs containing credentials are not allowed.")
    try:
        port = parsed.port
    except ValueError as exc:
        raise UnsafeTargetError("Invalid URL port.") from exc
    if port is not None and not (1 <= port <= 65535):
        raise UnsafeTargetError("Invalid URL port.")

    host = parsed.hostname.rstrip(".").lower()
    if host in {"localhost", "localhost.localdomain"} or host.endswith(".localhost") or host.endswith(".local"):
        raise UnsafeTargetError("Local and private network targets are not allowed.")

    try:
        addresses = [ipaddress.ip_address(host)]
    except ValueError:
        try:
            records = socket.getaddrinfo(host, parsed.port or (443 if parsed.scheme == "https" else 80), type=socket.SOCK_STREAM)
        except socket.gaierror as exc:
            raise UnsafeTargetError("The target hostname could not be resolved.") from exc
        addresses = []
        for record in records:
            try:
                addresses.append(ipaddress.ip_address(record[4][0].split("%", 1)[0]))
            except ValueError:
                continue

    if not addresses:
        raise UnsafeTargetError("The target hostname has no valid IP address.")
    if any(not ip.is_global for ip in addresses):
        raise UnsafeTargetError("Private, loopback, link-local and reserved IP addresses are not allowed.")
    return value
