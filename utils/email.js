import nodemailer from 'nodemailer';

// Configure the email transporter
const transporter = nodemailer.createTransport({
    service: 'Gmail',
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
    },
});

// Function to send OTP via email
export const sendOTPEmail = async (to, otp) => {
    const mailOptions = {
        from: process.env.EMAIL_USER,
        to,
        subject: 'Votre code OTP pour la connexion',
        text: `Votre code OTP est : ${otp}. Il est valide pendant 5 minutes.`,
    };

    try {
        await transporter.sendMail(mailOptions);
        console.log(`OTP envoyé à ${to}`);
    } catch (error) {
        console.error('Erreur lors de l’envoi de l’email:', error.message);
        throw new Error('Erreur lors de l’envoi de l’email');
    }
};

// Function to send reset password email with a clickable link
export const sendResetEmail = async (to, resetLink) => {
    const mailOptions = {
        from: process.env.EMAIL_USER,
        to,
        subject: 'Réinitialisation de votre mot de passe - Psychat',
        // Use HTML to make the link clickable
        html: `
            <h3>Réinitialisation de mot de passe</h3>
            <p>Vous avez demandé une réinitialisation de mot de passe pour votre compte Psychat.</p>
            <p>Cliquez sur le lien suivant pour réinitialiser votre mot de passe :</p>
            <p><a href="${resetLink}" style="color: #1a73e8; text-decoration: underline;">Réinitialiser mon mot de passe</a></p>
            <p>Ou copiez et collez ce lien dans votre navigateur :</p>
            <p>${resetLink}</p>
            <p>Ce lien est valide pendant 1 heure. Si vous n'avez pas demandé cette réinitialisation, ignorez cet email.</p>
        `,
        // Fallback text for email clients that don't support HTML
        text: `
            Réinitialisation de mot de passe\n\n
            Vous avez demandé une réinitialisation de mot de passe pour votre compte Psychat.\n
            Copiez et collez ce lien dans votre navigateur pour réinitialiser votre mot de passe :\n
            ${resetLink}\n\n
            Ce lien est valide pendant 1 heure. Si vous n'avez pas demandé cette réinitialisation, ignorez cet email.
        `,
    };

    try {
        await transporter.sendMail(mailOptions);
        console.log(`Email de réinitialisation envoyé à ${to}`);
    } catch (error) {
        console.error('Erreur lors de l’envoi de l’email de réinitialisation:', error.message);
        throw new Error('Erreur lors de l’envoi de l’email de réinitialisation');
    }
};