import validator from 'validator';

export const validateInput = (data, options = {}) => {
    const { isRegister = false, isAdminCreate = false } = options;
    let { email, password, full_name, role } = data;

    email = email ? validator.normalizeEmail(validator.trim(email)) : email;
    password = password ? validator.trim(password) : password;
    full_name = full_name ? validator.escape(validator.trim(full_name)) : full_name;

    if (email && !validator.isEmail(email)) {
        return { isValid: false, message: 'Format d’email invalide' };
    }
    if (password && !/^(?=.*[A-Z])(?=.*\d)[A-Za-z\d]{6,}$/.test(password)) {
        return { isValid: false, message: 'Mot de passe invalide' };
    }
    if (full_name && validator.isEmpty(full_name)) {
        return { isValid: false, message: 'Nom complet requis' };
    }

    if (isRegister) {
        if (!full_name || !email || !password) {
            return { isValid: false, message: 'Champs requis manquants' };
        }
        role = 'patient';
    }

    if (isAdminCreate) {
        if (!full_name || !email || !password || !role) {
            return { isValid: false, message: 'Champs requis manquants' };
        }
        if (!['patient', 'psychiatrist'].includes(role)) {
            return { isValid: false, message: 'Rôle invalide' };
        }
    }

    return { isValid: true, sanitizedData: { email, password, full_name, role } };
};