from fastapi.testclient import TestClient
from backend.app.main import app


def test_oauth_gateway_limits_methods_paths_and_request_sizes():
    with TestClient(app, base_url="http://127.0.0.1") as client:
        for provider in ('github', 'google'):
            response = client.post(f'/api/auth/oauth/{provider}')
            assert response.status_code == 405
            assert response.headers['allow'] == 'GET'
            assert client.get(f'/api/auth/oauth/{provider}?padding=' + 'x' * 4097).status_code == 413
            assert client.get(f'/api/auth/oauth/{provider}/callback').status_code == 404
        assert client.get('/api/auth/oauth/custom').status_code == 404
        assert client.get('/api/auth/oauth/exchange').status_code == 405
        assert client.post('/api/auth/oauth/exchange', headers={'origin': 'https://attacker.example'}, json={}).status_code == 403
        assert client.post('/api/auth/oauth/exchange', content=b'x' * 16385).status_code == 413


def test_gateway_restricts_destinations_and_mutation_origins():
    with TestClient(app, base_url="http://127.0.0.1") as client:
        assert client.get('/api/auth/admin/users').status_code == 404
        assert client.get('/api/auth/https://attacker.example').status_code == 404
        assert client.post('/api/auth/sessions', headers={'origin': 'https://attacker.example'}, json={}).status_code == 403
        assert client.post('/api/auth/sessions', content=b'x' * 16385).status_code == 413


def test_gateway_uses_public_https_origin_behind_tls_termination(monkeypatch):
    monkeypatch.setattr(app.state, 'public_origin', 'https://benchmark.example')
    with TestClient(app, base_url='http://127.0.0.1') as client:
        for origin, expected_status in [('https://benchmark.example', 413), ('http://benchmark.example', 403)]:
            response = client.post('/api/auth/sessions', headers={'origin': origin}, content=b'x' * 16385)
            assert response.status_code == expected_status
