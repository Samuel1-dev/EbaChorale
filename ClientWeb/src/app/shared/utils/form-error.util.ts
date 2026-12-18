import { AbstractControl, FormGroup } from '@angular/forms';

export function shouldDisplayControlError(
  control: AbstractControl | null,
  submitted = false,
): boolean {
  if (!control) {
    return false;
  }
  return control.invalid && (control.touched || control.dirty || submitted);
}

export function getControlErrorMessage(
  control: AbstractControl | null,
  submitted = false,
): string | null {
  if (!shouldDisplayControlError(control, submitted) || !control?.errors) {
    return null;
  }

  const errors = control.errors;
  const order = [
    'requiredField',
    'emailFormat',
    'phoneFormat',
    'profileCodeFormat',
    'strongPassword',
    'minChars',
    'maxChars',
    'matchControl',
    'backendError',
  ];

  for (const key of order) {
    const val = errors[key];
    if (typeof val === 'string') {
      return val;
    }
  }

  const firstKey = Object.keys(errors)[0];
  const firstVal = firstKey ? errors[firstKey] : null;
  return typeof firstVal === 'string'
    ? firstVal
    : 'La valeur saisie est invalide.';
}

export function markFormGroupTouched(form: FormGroup): void {
  Object.values(form.controls).forEach((control) => {
    control.markAsTouched();
    control.updateValueAndValidity({ onlySelf: true });
    if (control instanceof FormGroup) {
      markFormGroupTouched(control);
    }
  });
}
