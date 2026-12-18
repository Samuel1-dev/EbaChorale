import { Component, Input } from '@angular/core';
import { AbstractControl } from '@angular/forms';
import { getControlErrorMessage } from '../../utils/form-error.util';

@Component({
  selector: 'app-form-error',
  templateUrl: './form-error.html',
  styleUrl: './form-error.scss',
})
export class FormErrorComponent {
  @Input() control: AbstractControl | null = null;
  @Input() submitted = false;

  get errorMessage(): string | null {
    return getControlErrorMessage(this.control, this.submitted);
  }
}
