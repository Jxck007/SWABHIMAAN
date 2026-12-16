import { localDigits } from '../auth/format';

export const requiredAddressFields = ['line', 'city', 'state', 'postcode'] as const;
export const optionalAddressFields = ['locality', 'district', 'landmark'] as const;
export type AddressField = typeof requiredAddressFields[number] | typeof optionalAddressFields[number];
export type BusinessAddress = Record<typeof requiredAddressFields[number], string> &
  Partial<Record<typeof optionalAddressFields[number], string>>;
export const emptyAddress: BusinessAddress = { line: '', city: '', state: '', postcode: '' };
export const editPinCode = (raw: string) => localDigits(raw).replace(/[^0-9]/g, '').slice(0, 6);
export const validPinCode = (pin: string) => /^[1-9][0-9]{5}$/.test(pin);
export const missingAddressFields = (address: BusinessAddress) =>
  requiredAddressFields.filter(field => field === 'postcode' ? !validPinCode(address.postcode.trim()) : !address[field].trim());
export const validAddress = (address: BusinessAddress) => missingAddressFields(address).length === 0;
export const cleanAddress = (address: BusinessAddress): BusinessAddress => ({
  line:address.line.trim(), city:address.city.trim(), state:address.state.trim(), postcode:address.postcode.trim(),
  locality:address.locality?.trim(), district:address.district?.trim(), landmark:address.landmark?.trim(),
});
export const addressSummary = ({ line, locality, city, state, postcode }: BusinessAddress) => {
  const parts = [line, locality, city, state, postcode].map(value => value?.trim()).filter(Boolean);
  return [...new Map(parts.map(part => [part!.toLocaleLowerCase(),part])).values()].join(', ');
};
