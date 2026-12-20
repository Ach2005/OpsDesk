import cookie from 'cookie';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';

export default async function protect(req, res, next) {
  let claims;
  try {
    claims = jwt.verify(cookie.parse(req.headers.cookie || '').session, req.app.locals.secret, {
      algorithms: ['HS256'], audience: 'opsdesk-cookie',
    });
  } catch {
    return res.status(401).json({ message: 'Sign in required' });
  }
  try {
    req.user = await User.findById(claims.sub);
    if (!req.user) return res.status(401).json({ message: 'Sign in required' });
    next();
  } catch (error) { next(error); }
}
