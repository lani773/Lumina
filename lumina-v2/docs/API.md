# API Documentation

## Authentication

### `POST /api/auth/login`
Authenticates a user and returns a JWT token.

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "securepassword"
}
```

**Response (200 OK):**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": 1,
    "username": "Admin",
    "role": "admin"
  }
}
```

## Health Check

### `GET /api/health`
Checks if the API is running.

**Response (200 OK):**
```json
{
  "status": "ok"
}
```

*(Note: In this mock environment, most data operations are handled via the simulated `mockApi` service in the frontend to demonstrate functionality without a live database. In a full production deployment, these would be mapped to standard REST or GraphQL endpoints.)*
