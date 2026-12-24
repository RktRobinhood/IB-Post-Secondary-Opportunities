/**
 * Whose fee `tuitionEuEea` is, in the words that are true of the country.
 *
 * The field holds what an EU/EEA reader pays. Inside the EU/EEA that is a rate
 * of its own. In Hong Kong, Canada or the UK there is no such rate: the reader
 * pays the international fee, and the page must not name one that does not exist.
 */
export const feeGroup = (country) => (country?.eu || country?.eea ? 'EU/EEA' : 'International');
