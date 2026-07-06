import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';

const cookieOptions = () => ({ httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production', maxAge: 8 * 60 * 60 * 1000, path: '/' });

export async function login(req, res) {
  const { username = '', password = '', portal } = req.body;
  const user = await User.findOne({ username: username.trim().toLowerCase() });
  if (!user || !user.active || !(await bcrypt.compare(password, user.passwordHash)) || (portal && user.role !== portal))
    return res.status(401).json({ message: 'Invalid username, password, or portal' });
  user.lastLoginAt = new Date(); await user.save();
  const token = jwt.sign({ sub: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '8h' });
  res.cookie('vantage_session', token, cookieOptions());
  res.json({ user: { id: user.id, name: user.name, username: user.username, role: user.role } });
}

export const me = (req, res) => res.json({ user: req.user });
export function logout(req, res) { res.clearCookie('vantage_session', { ...cookieOptions(), maxAge: 0 }); res.json({ message: 'Signed out' }); }
