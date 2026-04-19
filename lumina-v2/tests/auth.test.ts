import { describe, it, expect } from 'vitest';
import request from 'supertest';
import express from 'express';

// Mocking a simple version of our auth route for testing purposes
const app = express();
app.use(express.json());

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  if (email === 'admin@lumina.com' && password === 'admin123') {
    return res.json({ token: 'mock-jwt-token', user: { id: 1, role: 'admin' } });
  }
  return res.status(401).json({ message: 'Invalid credentials' });
});

describe('Auth API Integration Tests', () => {
  it('should return 401 for invalid credentials', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'wrong@email.com', password: 'wrongpassword' });
    
    expect(res.status).toBe(401);
    expect(res.body.message).toBe('Invalid credentials');
  });

  it('should return 200 and a token for valid credentials', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@lumina.com', password: 'admin123' });
    
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('token');
    expect(res.body.user.role).toBe('admin');
  });
});
