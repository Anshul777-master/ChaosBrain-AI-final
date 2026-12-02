import pytest
from app.services.url_safety import validate_public_http_url, UnsafeTargetError


@pytest.mark.parametrize("url", [
    "http://127.0.0.1",
    "http://10.0.0.5",
    "http://169.254.169.254/latest/meta-data/",
    "http://192.168.1.10",
    "http://localhost",
    "http://service.local",
    "http://user:pass@example.com",
])
def test_blocks_private_or_credentialed_targets(url):
    with pytest.raises(UnsafeTargetError):
        validate_public_http_url(url)


def test_accepts_public_ip_target():
    assert validate_public_http_url("https://8.8.8.8") == "https://8.8.8.8"
