/**
 * AvnoraJS Core - Request Validator & Typed DTOs (mirrors AvnoraPHP Request::validate & Dto)
 */
export class ValidationError extends Error {
  constructor(errors) {
    super('Validation failed.');
    this.status = 422;
    this.errors = errors;
  }
}

export function validate(data, rules) {
  const errors = {};
  for (const [field, ruleStr] of Object.entries(rules)) {
    const ruleList = Array.isArray(ruleStr) ? ruleStr : String(ruleStr).split('|');
    const val = data?.[field];
    const empty = val === undefined || val === null || val === '';
    if (!ruleList.includes('required') && empty) continue;

    for (const rule of ruleList) {
      const [name, param] = rule.split(':');
      if (name === 'required' && empty) (errors[field] ??= []).push(`The ${field} field is required.`);
      else if (name === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(val))) (errors[field] ??= []).push(`The ${field} must be a valid email.`);
      else if (name === 'min' && String(val).length < Number(param)) (errors[field] ??= []).push(`The ${field} must be at least ${param} characters.`);
      else if (name === 'max' && String(val).length > Number(param)) (errors[field] ??= []).push(`The ${field} may not exceed ${param} characters.`);
      else if (name === 'numeric' && Number.isNaN(Number(val))) (errors[field] ??= []).push(`The ${field} must be numeric.`);
      else if (name === 'in' && !String(param).split(',').includes(String(val))) (errors[field] ??= []).push(`The selected ${field} is invalid.`);
      else if (name === 'confirmed' && val !== data?.[`${field}_confirmation`]) (errors[field] ??= []).push(`The ${field} confirmation does not match.`);
    }
  }
  if (Object.keys(errors).length > 0) throw new ValidationError(errors);
  const out = {};
  for (const k of Object.keys(rules)) if (k in (data || {})) out[k] = data[k];
  return out;
}
