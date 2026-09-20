// International dialling codes.
//
// The sign-in form used to offer 20 of these, so anyone outside that list simply
// could not register. This is the full set, sorted by country name.
//
// It is deliberately NOT rendered into a native <select>: the option text there
// began with the flag emoji, and a browser's type-ahead matches from the start of
// the option, so pressing "I" looked for an option beginning with a regional
// indicator symbol and found nothing. With 200+ entries that makes the list
// unusable. CountryCodeSelect renders this with a search box instead.

export interface CountryDialCode {
  /** ISO 3166-1 alpha-2, used as the React key — dial codes are not unique. */
  iso: string;
  country: string;
  /** E.164 country calling code, including the leading "+". */
  code: string;
  flag: string;
}

/** Shown first, as the audiences this platform actually serves. */
export const PRIORITY_ISO = ["GB", "IE", "US", "IN", "AE", "SG", "AU", "CA"];

export const COUNTRY_DIAL_CODES: CountryDialCode[] = [
  { iso: "AF", country: "Afghanistan", code: "+93", flag: "🇦🇫" },
  { iso: "AL", country: "Albania", code: "+355", flag: "🇦🇱" },
  { iso: "DZ", country: "Algeria", code: "+213", flag: "🇩🇿" },
  { iso: "AD", country: "Andorra", code: "+376", flag: "🇦🇩" },
  { iso: "AO", country: "Angola", code: "+244", flag: "🇦🇴" },
  { iso: "AG", country: "Antigua and Barbuda", code: "+1268", flag: "🇦🇬" },
  { iso: "AR", country: "Argentina", code: "+54", flag: "🇦🇷" },
  { iso: "AM", country: "Armenia", code: "+374", flag: "🇦🇲" },
  { iso: "AU", country: "Australia", code: "+61", flag: "🇦🇺" },
  { iso: "AT", country: "Austria", code: "+43", flag: "🇦🇹" },
  { iso: "AZ", country: "Azerbaijan", code: "+994", flag: "🇦🇿" },
  { iso: "BS", country: "Bahamas", code: "+1242", flag: "🇧🇸" },
  { iso: "BH", country: "Bahrain", code: "+973", flag: "🇧🇭" },
  { iso: "BD", country: "Bangladesh", code: "+880", flag: "🇧🇩" },
  { iso: "BB", country: "Barbados", code: "+1246", flag: "🇧🇧" },
  { iso: "BY", country: "Belarus", code: "+375", flag: "🇧🇾" },
  { iso: "BE", country: "Belgium", code: "+32", flag: "🇧🇪" },
  { iso: "BZ", country: "Belize", code: "+501", flag: "🇧🇿" },
  { iso: "BJ", country: "Benin", code: "+229", flag: "🇧🇯" },
  { iso: "BT", country: "Bhutan", code: "+975", flag: "🇧🇹" },
  { iso: "BO", country: "Bolivia", code: "+591", flag: "🇧🇴" },
  { iso: "BA", country: "Bosnia and Herzegovina", code: "+387", flag: "🇧🇦" },
  { iso: "BW", country: "Botswana", code: "+267", flag: "🇧🇼" },
  { iso: "BR", country: "Brazil", code: "+55", flag: "🇧🇷" },
  { iso: "BN", country: "Brunei", code: "+673", flag: "🇧🇳" },
  { iso: "BG", country: "Bulgaria", code: "+359", flag: "🇧🇬" },
  { iso: "BF", country: "Burkina Faso", code: "+226", flag: "🇧🇫" },
  { iso: "BI", country: "Burundi", code: "+257", flag: "🇧🇮" },
  { iso: "KH", country: "Cambodia", code: "+855", flag: "🇰🇭" },
  { iso: "CM", country: "Cameroon", code: "+237", flag: "🇨🇲" },
  { iso: "CA", country: "Canada", code: "+1", flag: "🇨🇦" },
  { iso: "CV", country: "Cape Verde", code: "+238", flag: "🇨🇻" },
  { iso: "CF", country: "Central African Republic", code: "+236", flag: "🇨🇫" },
  { iso: "TD", country: "Chad", code: "+235", flag: "🇹🇩" },
  { iso: "CL", country: "Chile", code: "+56", flag: "🇨🇱" },
  { iso: "CN", country: "China", code: "+86", flag: "🇨🇳" },
  { iso: "CO", country: "Colombia", code: "+57", flag: "🇨🇴" },
  { iso: "KM", country: "Comoros", code: "+269", flag: "🇰🇲" },
  { iso: "CG", country: "Congo (Republic)", code: "+242", flag: "🇨🇬" },
  { iso: "CD", country: "Congo (DRC)", code: "+243", flag: "🇨🇩" },
  { iso: "CR", country: "Costa Rica", code: "+506", flag: "🇨🇷" },
  { iso: "CI", country: "Côte d'Ivoire", code: "+225", flag: "🇨🇮" },
  { iso: "HR", country: "Croatia", code: "+385", flag: "🇭🇷" },
  { iso: "CU", country: "Cuba", code: "+53", flag: "🇨🇺" },
  { iso: "CY", country: "Cyprus", code: "+357", flag: "🇨🇾" },
  { iso: "CZ", country: "Czech Republic", code: "+420", flag: "🇨🇿" },
  { iso: "DK", country: "Denmark", code: "+45", flag: "🇩🇰" },
  { iso: "DJ", country: "Djibouti", code: "+253", flag: "🇩🇯" },
  { iso: "DM", country: "Dominica", code: "+1767", flag: "🇩🇲" },
  { iso: "DO", country: "Dominican Republic", code: "+1809", flag: "🇩🇴" },
  { iso: "EC", country: "Ecuador", code: "+593", flag: "🇪🇨" },
  { iso: "EG", country: "Egypt", code: "+20", flag: "🇪🇬" },
  { iso: "SV", country: "El Salvador", code: "+503", flag: "🇸🇻" },
  { iso: "GQ", country: "Equatorial Guinea", code: "+240", flag: "🇬🇶" },
  { iso: "ER", country: "Eritrea", code: "+291", flag: "🇪🇷" },
  { iso: "EE", country: "Estonia", code: "+372", flag: "🇪🇪" },
  { iso: "SZ", country: "Eswatini", code: "+268", flag: "🇸🇿" },
  { iso: "ET", country: "Ethiopia", code: "+251", flag: "🇪🇹" },
  { iso: "FJ", country: "Fiji", code: "+679", flag: "🇫🇯" },
  { iso: "FI", country: "Finland", code: "+358", flag: "🇫🇮" },
  { iso: "FR", country: "France", code: "+33", flag: "🇫🇷" },
  { iso: "GA", country: "Gabon", code: "+241", flag: "🇬🇦" },
  { iso: "GM", country: "Gambia", code: "+220", flag: "🇬🇲" },
  { iso: "GE", country: "Georgia", code: "+995", flag: "🇬🇪" },
  { iso: "DE", country: "Germany", code: "+49", flag: "🇩🇪" },
  { iso: "GH", country: "Ghana", code: "+233", flag: "🇬🇭" },
  { iso: "GR", country: "Greece", code: "+30", flag: "🇬🇷" },
  { iso: "GD", country: "Grenada", code: "+1473", flag: "🇬🇩" },
  { iso: "GT", country: "Guatemala", code: "+502", flag: "🇬🇹" },
  { iso: "GN", country: "Guinea", code: "+224", flag: "🇬🇳" },
  { iso: "GW", country: "Guinea-Bissau", code: "+245", flag: "🇬🇼" },
  { iso: "GY", country: "Guyana", code: "+592", flag: "🇬🇾" },
  { iso: "HT", country: "Haiti", code: "+509", flag: "🇭🇹" },
  { iso: "HN", country: "Honduras", code: "+504", flag: "🇭🇳" },
  { iso: "HK", country: "Hong Kong", code: "+852", flag: "🇭🇰" },
  { iso: "HU", country: "Hungary", code: "+36", flag: "🇭🇺" },
  { iso: "IS", country: "Iceland", code: "+354", flag: "🇮🇸" },
  { iso: "IN", country: "India", code: "+91", flag: "🇮🇳" },
  { iso: "ID", country: "Indonesia", code: "+62", flag: "🇮🇩" },
  { iso: "IR", country: "Iran", code: "+98", flag: "🇮🇷" },
  { iso: "IQ", country: "Iraq", code: "+964", flag: "🇮🇶" },
  { iso: "IE", country: "Ireland", code: "+353", flag: "🇮🇪" },
  { iso: "IL", country: "Israel", code: "+972", flag: "🇮🇱" },
  { iso: "IT", country: "Italy", code: "+39", flag: "🇮🇹" },
  { iso: "JM", country: "Jamaica", code: "+1876", flag: "🇯🇲" },
  { iso: "JP", country: "Japan", code: "+81", flag: "🇯🇵" },
  { iso: "JO", country: "Jordan", code: "+962", flag: "🇯🇴" },
  { iso: "KZ", country: "Kazakhstan", code: "+7", flag: "🇰🇿" },
  { iso: "KE", country: "Kenya", code: "+254", flag: "🇰🇪" },
  { iso: "KI", country: "Kiribati", code: "+686", flag: "🇰🇮" },
  { iso: "KW", country: "Kuwait", code: "+965", flag: "🇰🇼" },
  { iso: "KG", country: "Kyrgyzstan", code: "+996", flag: "🇰🇬" },
  { iso: "LA", country: "Laos", code: "+856", flag: "🇱🇦" },
  { iso: "LV", country: "Latvia", code: "+371", flag: "🇱🇻" },
  { iso: "LB", country: "Lebanon", code: "+961", flag: "🇱🇧" },
  { iso: "LS", country: "Lesotho", code: "+266", flag: "🇱🇸" },
  { iso: "LR", country: "Liberia", code: "+231", flag: "🇱🇷" },
  { iso: "LY", country: "Libya", code: "+218", flag: "🇱🇾" },
  { iso: "LI", country: "Liechtenstein", code: "+423", flag: "🇱🇮" },
  { iso: "LT", country: "Lithuania", code: "+370", flag: "🇱🇹" },
  { iso: "LU", country: "Luxembourg", code: "+352", flag: "🇱🇺" },
  { iso: "MO", country: "Macau", code: "+853", flag: "🇲🇴" },
  { iso: "MG", country: "Madagascar", code: "+261", flag: "🇲🇬" },
  { iso: "MW", country: "Malawi", code: "+265", flag: "🇲🇼" },
  { iso: "MY", country: "Malaysia", code: "+60", flag: "🇲🇾" },
  { iso: "MV", country: "Maldives", code: "+960", flag: "🇲🇻" },
  { iso: "ML", country: "Mali", code: "+223", flag: "🇲🇱" },
  { iso: "MT", country: "Malta", code: "+356", flag: "🇲🇹" },
  { iso: "MH", country: "Marshall Islands", code: "+692", flag: "🇲🇭" },
  { iso: "MR", country: "Mauritania", code: "+222", flag: "🇲🇷" },
  { iso: "MU", country: "Mauritius", code: "+230", flag: "🇲🇺" },
  { iso: "MX", country: "Mexico", code: "+52", flag: "🇲🇽" },
  { iso: "FM", country: "Micronesia", code: "+691", flag: "🇫🇲" },
  { iso: "MD", country: "Moldova", code: "+373", flag: "🇲🇩" },
  { iso: "MC", country: "Monaco", code: "+377", flag: "🇲🇨" },
  { iso: "MN", country: "Mongolia", code: "+976", flag: "🇲🇳" },
  { iso: "ME", country: "Montenegro", code: "+382", flag: "🇲🇪" },
  { iso: "MA", country: "Morocco", code: "+212", flag: "🇲🇦" },
  { iso: "MZ", country: "Mozambique", code: "+258", flag: "🇲🇿" },
  { iso: "MM", country: "Myanmar", code: "+95", flag: "🇲🇲" },
  { iso: "NA", country: "Namibia", code: "+264", flag: "🇳🇦" },
  { iso: "NR", country: "Nauru", code: "+674", flag: "🇳🇷" },
  { iso: "NP", country: "Nepal", code: "+977", flag: "🇳🇵" },
  { iso: "NL", country: "Netherlands", code: "+31", flag: "🇳🇱" },
  { iso: "NZ", country: "New Zealand", code: "+64", flag: "🇳🇿" },
  { iso: "NI", country: "Nicaragua", code: "+505", flag: "🇳🇮" },
  { iso: "NE", country: "Niger", code: "+227", flag: "🇳🇪" },
  { iso: "NG", country: "Nigeria", code: "+234", flag: "🇳🇬" },
  { iso: "KP", country: "North Korea", code: "+850", flag: "🇰🇵" },
  { iso: "MK", country: "North Macedonia", code: "+389", flag: "🇲🇰" },
  { iso: "NO", country: "Norway", code: "+47", flag: "🇳🇴" },
  { iso: "OM", country: "Oman", code: "+968", flag: "🇴🇲" },
  { iso: "PK", country: "Pakistan", code: "+92", flag: "🇵🇰" },
  { iso: "PW", country: "Palau", code: "+680", flag: "🇵🇼" },
  { iso: "PS", country: "Palestine", code: "+970", flag: "🇵🇸" },
  { iso: "PA", country: "Panama", code: "+507", flag: "🇵🇦" },
  { iso: "PG", country: "Papua New Guinea", code: "+675", flag: "🇵🇬" },
  { iso: "PY", country: "Paraguay", code: "+595", flag: "🇵🇾" },
  { iso: "PE", country: "Peru", code: "+51", flag: "🇵🇪" },
  { iso: "PH", country: "Philippines", code: "+63", flag: "🇵🇭" },
  { iso: "PL", country: "Poland", code: "+48", flag: "🇵🇱" },
  { iso: "PT", country: "Portugal", code: "+351", flag: "🇵🇹" },
  { iso: "QA", country: "Qatar", code: "+974", flag: "🇶🇦" },
  { iso: "RO", country: "Romania", code: "+40", flag: "🇷🇴" },
  { iso: "RU", country: "Russia", code: "+7", flag: "🇷🇺" },
  { iso: "RW", country: "Rwanda", code: "+250", flag: "🇷🇼" },
  { iso: "KN", country: "Saint Kitts and Nevis", code: "+1869", flag: "🇰🇳" },
  { iso: "LC", country: "Saint Lucia", code: "+1758", flag: "🇱🇨" },
  { iso: "VC", country: "Saint Vincent and the Grenadines", code: "+1784", flag: "🇻🇨" },
  { iso: "WS", country: "Samoa", code: "+685", flag: "🇼🇸" },
  { iso: "SM", country: "San Marino", code: "+378", flag: "🇸🇲" },
  { iso: "ST", country: "Sao Tome and Principe", code: "+239", flag: "🇸🇹" },
  { iso: "SA", country: "Saudi Arabia", code: "+966", flag: "🇸🇦" },
  { iso: "SN", country: "Senegal", code: "+221", flag: "🇸🇳" },
  { iso: "RS", country: "Serbia", code: "+381", flag: "🇷🇸" },
  { iso: "SC", country: "Seychelles", code: "+248", flag: "🇸🇨" },
  { iso: "SL", country: "Sierra Leone", code: "+232", flag: "🇸🇱" },
  { iso: "SG", country: "Singapore", code: "+65", flag: "🇸🇬" },
  { iso: "SK", country: "Slovakia", code: "+421", flag: "🇸🇰" },
  { iso: "SI", country: "Slovenia", code: "+386", flag: "🇸🇮" },
  { iso: "SB", country: "Solomon Islands", code: "+677", flag: "🇸🇧" },
  { iso: "SO", country: "Somalia", code: "+252", flag: "🇸🇴" },
  { iso: "ZA", country: "South Africa", code: "+27", flag: "🇿🇦" },
  { iso: "KR", country: "South Korea", code: "+82", flag: "🇰🇷" },
  { iso: "SS", country: "South Sudan", code: "+211", flag: "🇸🇸" },
  { iso: "ES", country: "Spain", code: "+34", flag: "🇪🇸" },
  { iso: "LK", country: "Sri Lanka", code: "+94", flag: "🇱🇰" },
  { iso: "SD", country: "Sudan", code: "+249", flag: "🇸🇩" },
  { iso: "SR", country: "Suriname", code: "+597", flag: "🇸🇷" },
  { iso: "SE", country: "Sweden", code: "+46", flag: "🇸🇪" },
  { iso: "CH", country: "Switzerland", code: "+41", flag: "🇨🇭" },
  { iso: "SY", country: "Syria", code: "+963", flag: "🇸🇾" },
  { iso: "TW", country: "Taiwan", code: "+886", flag: "🇹🇼" },
  { iso: "TJ", country: "Tajikistan", code: "+992", flag: "🇹🇯" },
  { iso: "TZ", country: "Tanzania", code: "+255", flag: "🇹🇿" },
  { iso: "TH", country: "Thailand", code: "+66", flag: "🇹🇭" },
  { iso: "TL", country: "Timor-Leste", code: "+670", flag: "🇹🇱" },
  { iso: "TG", country: "Togo", code: "+228", flag: "🇹🇬" },
  { iso: "TO", country: "Tonga", code: "+676", flag: "🇹🇴" },
  { iso: "TT", country: "Trinidad and Tobago", code: "+1868", flag: "🇹🇹" },
  { iso: "TN", country: "Tunisia", code: "+216", flag: "🇹🇳" },
  { iso: "TR", country: "Turkey", code: "+90", flag: "🇹🇷" },
  { iso: "TM", country: "Turkmenistan", code: "+993", flag: "🇹🇲" },
  { iso: "TV", country: "Tuvalu", code: "+688", flag: "🇹🇻" },
  { iso: "UG", country: "Uganda", code: "+256", flag: "🇺🇬" },
  { iso: "UA", country: "Ukraine", code: "+380", flag: "🇺🇦" },
  { iso: "AE", country: "United Arab Emirates", code: "+971", flag: "🇦🇪" },
  { iso: "GB", country: "United Kingdom", code: "+44", flag: "🇬🇧" },
  { iso: "US", country: "United States", code: "+1", flag: "🇺🇸" },
  { iso: "UY", country: "Uruguay", code: "+598", flag: "🇺🇾" },
  { iso: "UZ", country: "Uzbekistan", code: "+998", flag: "🇺🇿" },
  { iso: "VU", country: "Vanuatu", code: "+678", flag: "🇻🇺" },
  { iso: "VA", country: "Vatican City", code: "+379", flag: "🇻🇦" },
  { iso: "VE", country: "Venezuela", code: "+58", flag: "🇻🇪" },
  { iso: "VN", country: "Vietnam", code: "+84", flag: "🇻🇳" },
  { iso: "YE", country: "Yemen", code: "+967", flag: "🇾🇪" },
  { iso: "ZM", country: "Zambia", code: "+260", flag: "🇿🇲" },
  { iso: "ZW", country: "Zimbabwe", code: "+263", flag: "🇿🇼" },
];

/** Priority entries first, then the rest alphabetically. */
export const ORDERED_DIAL_CODES: CountryDialCode[] = [
  ...PRIORITY_ISO
    .map((iso) => COUNTRY_DIAL_CODES.find((c) => c.iso === iso))
    .filter((c): c is CountryDialCode => Boolean(c)),
  ...COUNTRY_DIAL_CODES.filter((c) => !PRIORITY_ISO.includes(c.iso)),
];

/**
 * Match on country name, dial code or ISO code, so "india", "91" and "in" all
 * find the same row. Leading "+" is ignored so pasting "+91" works.
 */
export function matchesDialCode(c: CountryDialCode, query: string): boolean {
  return rankDialCode(c, query) >= 0;
}

/**
 * Relevance of a row to a query. Higher is better; -1 means no match.
 *
 * Ranking matters more than it looks. A plain substring match puts "United
 * Kingdom" at the top for the query "i", because the word contains an i — but
 * someone typing "i" is reaching for India or Ireland, the way a native select's
 * type-ahead jumps to the first option starting with that letter. Names that
 * begin with the query therefore outrank names that merely contain it.
 */
export function rankDialCode(c: CountryDialCode, query: string): number {
  const q = query.trim().toLowerCase().replace(/^\+/, "");
  if (!q) return 0;

  const name = c.country.toLowerCase();
  const digits = c.code.replace(/^\+/, "");

  if (name === q) return 100;                    // exact country name
  if (c.iso.toLowerCase() === q) return 90;      // "in" -> India
  if (digits === q) return 80;                   // "91" -> India
  if (name.startsWith(q)) return 70;             // "ind" -> India
  if (digits.startsWith(q)) return 60;           // "9"   -> +91, +90, ...
  // A word inside the name, so "kingdom" still finds the United Kingdom.
  if (name.split(/[\s(]+/).some((w) => w.startsWith(q))) return 50;
  if (name.includes(q)) return 40;
  return -1;
}

/** Filter and order by relevance, keeping the curated order within a tier. */
export function searchDialCodes(
  list: CountryDialCode[],
  query: string
): CountryDialCode[] {
  if (!query.trim()) return list;
  return list
    .map((c, i) => ({ c, rank: rankDialCode(c, query), i }))
    .filter((x) => x.rank >= 0)
    .sort((a, b) => b.rank - a.rank || a.i - b.i)
    .map((x) => x.c);
}
