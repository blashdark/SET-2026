const DEMO_TOKEN = 'demo-token';

function requireToken(req, res, next) {
  if (req.get('Authorization') !== `Bearer ${DEMO_TOKEN}`) {
    res.set('WWW-Authenticate', 'Bearer');
    return res.status(401).json({ message: 'Thiếu token hoặc token sai' });
  }
  next();
}

module.exports = requireToken;
