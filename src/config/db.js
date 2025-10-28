const mongoose = require('mongoose');

module.exports = async function connectDb() {
  const uri = process.env.MONGODB_URI || 'mongodb+srv://dialloalhassanegarki2018_db_user:FbeISZa88KBLWvm8@agrosense.zffkkyp.mongodb.net/?retryWrites=true&w=majority&appName=agrosense';
  try {
    await mongoose.connect(uri, {
      // options if needed
    });
    console.info('✅ MongoDB connected');
  } catch (err) {
    console.error('❌ MongoDB connection error:', err);
    process.exit(1);
  }
};
