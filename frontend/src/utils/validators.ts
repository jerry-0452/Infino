export const isBusinessEmail = (email: string): boolean => {
  const restrictedDomains = [
    'gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'live.com', 
    'icloud.com', 'aol.com', 'mail.com', 'gmx.com', 'yandex.com',
    'protonmail.com', 'zoho.com', 'tutanota.com'
  ];
  
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) return false;

  const domain = email.split('@')[1];
  return !restrictedDomains.includes(domain.toLowerCase());
};

export const passwordRequirements = {
  length: (p: string) => p.length >= 8,
  uppercase: (p: string) => /[A-Z]/.test(p),
  lowercase: (p: string) => /[a-z]/.test(p),
  number: (p: string) => /[0-9]/.test(p),
  special: (p: string) => /[!@#$%^&*(),.?":{}|<>]/.test(p),
};

export const getPasswordStrength = (password: string): number => {
  let score = 0;
  if (passwordRequirements.length(password)) score++;
  if (passwordRequirements.uppercase(password)) score++;
  if (passwordRequirements.lowercase(password)) score++;
  if (passwordRequirements.number(password)) score++;
  if (passwordRequirements.special(password)) score++;
  return score;
};
