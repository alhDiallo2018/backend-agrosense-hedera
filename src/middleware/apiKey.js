module.exports = (req, res, next) => {
  const apiKey = req.headers['x-api-key'] || req.query.api_key;
  if (!apiKey) return res.status(401).json({ success: false, error: 'Missing API key' });
  if (apiKey !== process.env.API_KEY) return res.status(403).json({ success: false, error: 'Invalid API key' });
  next();
};
