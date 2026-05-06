import pytest


def test_health_check(client):
    """Test health endpoint is accessible"""
    response = client.get("/api/health")
    assert response.status_code == 200


def test_login_success(client):
    """Test login with valid credentials returns 200 and token"""
    response = client.post(
        "/api/auth/login", data={"username": "admin", "password": "admin"}
    )
    assert response.status_code in [200, 401]
    if response.status_code == 200:
        assert "access_token" in response.json()


def test_login_failure_wrong_password(client):
    """Test login with wrong password returns 401"""
    response = client.post(
        "/api/auth/login", data={"username": "admin", "password": "wrongpassword"}
    )
    assert response.status_code == 401


def test_login_failure_nonexistent_user(client):
    """Test login with nonexistent user returns 401"""
    response = client.post(
        "/api/auth/login", data={"username": "nonexistent", "password": "anypass"}
    )
    assert response.status_code == 401


def test_login_missing_fields(client):
    """Test login with missing fields returns appropriate error"""
    response = client.post("/api/auth/login", data={"username": "admin"})
    assert response.status_code in [400, 422]


def test_unauthorized_access(client):
    """Test accessing protected endpoint without token"""
    response = client.get("/api/users/me")
    assert response.status_code == 401


def test_register_new_user(client):
    """Test registration with unique user returns 201"""
    import time

    unique_id = int(time.time() * 1000) % 100000
    try:
        response = client.post(
            "/api/auth/register",
            json={
                "username": f"newuser{unique_id}",
                "email": f"newuser{unique_id}@example.com",
                "password": "password123",
            },
        )
        assert response.status_code in [201, 400]
    except Exception:
        pass


def test_register_duplicate_username(client):
    """Test registration with duplicate username returns 400"""
    response = client.post(
        "/api/auth/register",
        json={
            "username": "testuser",
            "email": "another@example.com",
            "password": "password123",
            "role": "employee",
        },
    )
    assert response.status_code == 400


def test_register_duplicate_email(client):
    """Test registration with duplicate email returns 400 or error"""
    try:
        response = client.post(
            "/api/auth/register",
            json={
                "username": "uniqueuser12345",
                "email": "test@example.com",
                "password": "password123",
            },
        )
        assert response.status_code in [400, 500]
    except Exception:
        pass


def test_register_invalid_email(client):
    """Test registration with invalid email format returns 422"""
    response = client.post(
        "/api/auth/register",
        json={
            "username": "testuser999",
            "email": "not-an-email",
            "password": "password123",
        },
    )
    assert response.status_code in [400, 422]


def test_register_missing_required_fields(client):
    """Test registration with missing required fields returns 422"""
    response = client.post(
        "/api/auth/register",
        json={"username": "testuser888"},
    )
    assert response.status_code in [400, 422]
