import { Globe } from 'lucide-react';

const LANGUAGES = [
  { code: 'en-IN', name: 'English', nativeName: 'English' },
  { code: 'kn-IN', name: 'Kannada', nativeName: 'ಕನ್ನಡ' },
  { code: 'hi-IN', name: 'Hindi', nativeName: 'हिन्दी' },
];

export default function LanguageSelector({ value, onChange, disabled = false }) {
  return (
    <div className="w-full">
      <label htmlFor="language-select" className="block text-sm font-medium text-gray-700 mb-1.5">
        Language / ಭಾಷೆ / भाषा <span className="text-red-500" aria-hidden="true">*</span>
      </label>
      <div className="relative">
        <Globe className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" aria-hidden="true" />
        <select
          id="language-select"
          value={value}
          onChange={(e) => {
            const selected = LANGUAGES.find(l => l.code === e.target.value);
            if (selected) onChange(selected.code, selected.nativeName);
          }}
          disabled={disabled}
          className="w-full pl-10 pr-10 py-3 border border-gray-300 rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-saffron-500 focus:border-transparent appearance-none bg-white transition-colors disabled:bg-gray-50 disabled:text-gray-500 disabled:cursor-not-allowed"
          aria-describedby="language-hint"
        >
          {LANGUAGES.map(lang => (
            <option key={lang.code} value={lang.code}>
              {lang.nativeName} — {lang.name}
            </option>
          ))}
        </select>
        <svg className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </div>
      <p id="language-hint" className="mt-1 text-xs text-gray-500">Select your preferred language for voice input and complaint submission</p>
    </div>
  );
}