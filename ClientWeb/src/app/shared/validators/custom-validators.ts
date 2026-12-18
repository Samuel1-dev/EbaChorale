import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_REGEX = /^\+?[0-9\s\-()]{6,25}$/;
const PROFILE_CODE_REGEX = /^[A-Z][A-Z0-9_]{1,59}$/;
const STRONG_PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/;

export class CustomValidators {
  static requiredField(label = 'Ce champ'): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const value = control.value;
      if (value === null || value === undefined) {
        return { requiredField: `${label} est obligatoire.` };
      }
      if (typeof value === 'string' && value.trim().length === 0) {
        return { requiredField: `${label} est obligatoire.` };
      }
      if (Array.isArray(value) && value.length === 0) {
        return { requiredField: `${label} doit contenir au moins un élément.` };
      }
      return null;
    };
  }

  static emailFormat(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const value = String(control.value ?? '').trim();
      if (!value) {
        return null;
      }
      if (!EMAIL_REGEX.test(value)) {
        return {
          emailFormat:
            'Veuillez saisir une adresse e-mail valide (ex. admin@exemple.com).',
        };
      }
      return null;
    };
  }

  static minChars(min: number, label = 'Ce champ'): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const value = String(control.value ?? '').trim();
      if (!value) {
        return null;
      }
      if (value.length < min) {
        return {
          minChars: `${label} doit contenir au moins ${min} caractères.`,
        };
      }
      return null;
    };
  }

  static maxChars(max: number, label = 'Ce champ'): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const value = String(control.value ?? '').trim();
      if (!value) {
        return null;
      }
      if (value.length > max) {
        return {
          maxChars: `${label} ne doit pas dépasser ${max} caractères.`,
        };
      }
      return null;
    };
  }

  static phoneFormat(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const value = String(control.value ?? '').trim();
      if (!value) {
        return null;
      }
      if (!PHONE_REGEX.test(value)) {
        return {
          phoneFormat:
            'Veuillez saisir un numéro de téléphone valide (chiffres, +, espaces).',
        };
      }
      return null;
    };
  }

  static profileCodeFormat(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const value = String(control.value ?? '').trim();
      if (!value) {
        return null;
      }
      if (!PROFILE_CODE_REGEX.test(value)) {
        return {
          profileCodeFormat:
            'Le code doit commencer par une majuscule et contenir uniquement des lettres majuscules, chiffres ou _ (ex. CHEF_PUPITRE).',
        };
      }
      return null;
    };
  }

  static strongPassword(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const value = String(control.value ?? '');
      if (!value) {
        return null;
      }
      if (value.length < 8) {
        return {
          strongPassword:
            'Le mot de passe doit contenir au moins 8 caractères.',
        };
      }
      if (!STRONG_PASSWORD_REGEX.test(value)) {
        return {
          strongPassword:
            'Le mot de passe doit contenir au moins une majuscule, une minuscule et un chiffre.',
        };
      }
      return null;
    };
  }

  static matchControl(
    otherControlName: string,
    message = 'Les deux champs ne correspondent pas.',
  ): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const parent = control.parent;
      if (!parent) {
        return null;
      }
      const otherControl = parent.get(otherControlName);
      if (!otherControl) {
        return null;
      }
      const value = String(control.value ?? '');
      const otherValue = String(otherControl.value ?? '');
      if (!value && !otherValue) {
        return null;
      }
      return value === otherValue ? null : { matchControl: message };
    };
  }
}
