import ipaddress
import socket
from urllib.parse import urlparse, urlunparse


class SSRFValidationError(ValueError):
    """Raised when a URL fails public-network safety validation."""


BLOCKED_HOSTNAMES = {
    'localhost',
    'localhost.localdomain',
    'metadata.google.internal',
    'metadata',
    '169.254.169.254',
}


def _is_forbidden_ip(ip_obj: ipaddress.IPv4Address | ipaddress.IPv6Address) -> bool:
    return (
        ip_obj.is_private
        or ip_obj.is_loopback
        or ip_obj.is_link_local
        or ip_obj.is_multicast
        or ip_obj.is_reserved
        or ip_obj.is_unspecified
    )


def validate_public_url(raw_url: str) -> str:
    """
    Normalize a user-supplied URL, ensure HTTP/HTTPS protocol, resolve DNS,
    and block localhost, private, link-local, metadata, and reserved IPs.
    """
    trimmed = (raw_url or '').strip()
    if not trimmed:
        raise SSRFValidationError('URL cannot be empty.')

    candidate = trimmed if trimmed.lower().startswith(('http://', 'https://')) else f'https://{trimmed}'
    parsed = urlparse(candidate)

    if parsed.scheme not in ('http', 'https'):
        raise SSRFValidationError('Only HTTP and HTTPS protocols are allowed.')

    if parsed.username or parsed.password:
        raise SSRFValidationError('Embedded credentials in URLs are not permitted.')

    hostname = (parsed.hostname or '').strip().lower()
    if not hostname or '.' not in hostname:
        raise SSRFValidationError('Please enter a valid public domain name (e.g., https://example.com).')

    if hostname in BLOCKED_HOSTNAMES or hostname.endswith('.local') or hostname.endswith('.internal'):
        raise SSRFValidationError('Local and internal hostnames are blocked for security.')

    # Check if hostname is already an IP literal
    try:
        literal_ip = ipaddress.ip_address(hostname)
        if _is_forbidden_ip(literal_ip):
            raise SSRFValidationError('Private, loopback, and reserved IP addresses are blocked.')
    except ValueError:
        pass

    # Resolve DNS to ensure hostname does not map to a private/internal IP
    port = parsed.port or (443 if parsed.scheme == 'https' else 80)
    try:
        addr_info = socket.getaddrinfo(hostname, port, type=socket.SOCK_STREAM)
    except socket.gaierror as exc:
        raise SSRFValidationError(f'Unable to resolve domain "{hostname}".') from exc

    if not addr_info:
        raise SSRFValidationError(f'No DNS records resolved for "{hostname}".')

    for entry in addr_info:
        ip_str = entry[4][0].split('%')[0]
        try:
            resolved_ip = ipaddress.ip_address(ip_str)
        except ValueError as exc:
            raise SSRFValidationError(f'Invalid resolved IP address for "{hostname}".') from exc
        if _is_forbidden_ip(resolved_ip):
            raise SSRFValidationError(
                'Target domain resolves to a private, loopback, or restricted IP address.'
            )

    clean_path = parsed.path or '/'
    return urlunparse((parsed.scheme, parsed.netloc, clean_path, '', parsed.query, ''))
