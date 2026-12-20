import jwt from 'jsonwebtoken';
import User from '../models/User.js';

function publicUser({ id, name, email, role }) {
  return { id, name, email, role };
}

function authenticate(register) {
  return async (req, res, next) => {
    try {
      const { name, email, password } = req.body ?? {};
      if (typeof email !== 'string' || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
          typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72 ||
          (register && (typeof name !== 'string' || !name.trim())))
        return res.status(400).json({ message: 'Check name, email and password (8 characters minimum, 72 bytes maximum)' });

      const address = email.trim().toLowerCase();
      const user = register
        ? await User.create({ name, email: address, password })
        : await User.findOne({ email: address }).select('+password');
      if (!user || (!register && !(await user.comparePassword(password))))
        return res.status(401).json({ message: 'Invalid credentials' });

      const token = jwt.sign({ sub: user.id }, req.app.locals.secret, { expiresIn: '8h', audience: 'opsdesk-cookie' });
      res.cookie('session', token, { ...req.app.locals.cookie, maxAge: 8 * 3600000 });
      res.status(register ? 201 : 200).json({ success: true, user: publicUser(user) });
    } catch (error) { next(error); }
  };
}

export const registerUser = authenticate(true);
export const loginUser = authenticate(false);
export const getMe = (req, res) => res.json({ success: true, user: publicUser(req.user) });
export const logout = (req, res) => res.clearCookie('session', req.app.locals.cookie).sendStatus(204);
