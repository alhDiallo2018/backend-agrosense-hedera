const nodemailer = require('nodemailer');
const config = require('../config/config');

const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: config.smtp?.email,
        pass: config.smtp?.pass
    }
});

/**
 * Envoie un e-mail simple (texte ou HTML).
 */
const sendEmail = async ({ to, subject, text, html }) => {
    try {
        await transporter.sendMail({
            from: `"Sécurité AgroSense" <${config.smtp.email}>`,
            to,
            subject,
            text,
            html
        });
    } catch (error) {
        console.error("Erreur lors de l'envoi de l'email :", error);
        throw new Error("Échec de l'envoi de l'email");
    }
};

module.exports = sendEmail;
