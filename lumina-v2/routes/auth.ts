import { Router } from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import { mockApi } from '../services/mockData';

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET || 'super-secret-key';

router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  
  // In a real app, fetch user from DB
  const users = await mockApi.getUsers();
  const user = users.find(u => u.email === email);
  
  if (!user || !(await bcrypt.compare(password, user.password || ''))) {
    return res.status(401).json({ message: 'Invalid credentials' });
  }
  
  const token = jwt.sign({ id: user.id, role: user.role, tenantId: user.tenantId }, JWT_SECRET, { expiresIn: '1h' });
  res.json({ token, user });
});

export default router;
