require('dotenv').config();

const config = {
    smtp:{
        email: process.env.EMAIL_USER || 'alhassanegarki2018@gmail.com',
        pass: process.env.EMAIL_PASS || 'izjbxackbgpdtmam'
    }
};


module.exports = config;