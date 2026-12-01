import { HttpErrorResponse } from '@angular/common/http';

interface ApiErrorBody {
  error?: string;
  errors?: Record<string, string[]>;
}

export function apiErrorMessage(response: HttpErrorResponse): string {
  const body: ApiErrorBody | null = response.error;
  if (body?.error) return body.error;
  if (body?.errors) {
    return Object.entries(body.errors)
      .map(([field, messages]) => `${field.replace('_', ' ')} ${messages.join(', ')}`)
      .join('. ');
  }
  return 'Something went wrong. Please try again.';
}
