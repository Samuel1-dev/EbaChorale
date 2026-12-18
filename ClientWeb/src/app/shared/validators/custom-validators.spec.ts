import { FormControl, FormGroup } from '@angular/forms';
import { CustomValidators } from './custom-validators';

describe('CustomValidators', () => {
  it('valide les champs obligatoires avec un message français personnalisé', () => {
    const control = new FormControl('   ', [CustomValidators.requiredField("L'adresse e-mail")]);
    expect(control.errors).toEqual({
      requiredField: "L'adresse e-mail est obligatoire.",
    });

    control.setValue('admin@eba.org');
    expect(control.errors).toBeNull();
  });

  it('valide le format e-mail', () => {
    const validator = CustomValidators.emailFormat();
    expect(validator(new FormControl('invalide'))).toEqual({
      emailFormat:
        'Veuillez saisir une adresse e-mail valide (ex. admin@exemple.com).',
    });
    expect(validator(new FormControl('admin@chorale-eba.org'))).toBeNull();
  });

  it('valide la longueur minimale et maximale', () => {
    const minVal = CustomValidators.minChars(3, 'Le prénom');
    const maxVal = CustomValidators.maxChars(5, 'Le code');

    expect(minVal(new FormControl('ab'))).toEqual({
      minChars: 'Le prénom doit contenir au moins 3 caractères.',
    });
    expect(maxVal(new FormControl('123456'))).toEqual({
      maxChars: 'Le code ne doit pas dépasser 5 caractères.',
    });
  });

  it('valide le format du code de profil personnalisé', () => {
    const validator = CustomValidators.profileCodeFormat();
    expect(validator(new FormControl('bad-code'))).toBeTruthy();
    expect(validator(new FormControl('CHEF_PUPITRE_1'))).toBeNull();
  });

  it('valide la robustesse du mot de passe et la confirmation', () => {
    const group = new FormGroup({
      newPassword: new FormControl('abc', [CustomValidators.strongPassword()]),
      confirmPassword: new FormControl('autre', [
        CustomValidators.matchControl('newPassword', 'Les mots de passe ne correspondent pas.'),
      ]),
    });
    group.controls.confirmPassword.updateValueAndValidity();

    expect(group.controls.newPassword.errors).toBeTruthy();
    expect(group.controls.confirmPassword.errors).toEqual({
      matchControl: 'Les mots de passe ne correspondent pas.',
    });

    group.controls.newPassword.setValue('ChoraleEba2026!');
    group.controls.confirmPassword.setValue('ChoraleEba2026!');
    group.controls.confirmPassword.updateValueAndValidity();

    expect(group.controls.newPassword.errors).toBeNull();
    expect(group.controls.confirmPassword.errors).toBeNull();
  });
});
