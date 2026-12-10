const SAMPLE_COMPLAINTS = {
  English: [
    'Large pothole on MG Road near Metro station causing traffic congestion',
    'Streetlight not working on 12th Cross Road, Koramangala for past 3 days',
    'Garbage not collected from residential area in Whitefield for a week',
  ],
  ಕನ್ನಡ: [
    'ಎಂ.ಜಿ. ರಸ್ತೆಯ ಮೆಟ್ರೋ ನಿಲ್ದಾಣದ ಬಳಿ ದೊಡ್ಡ ಗುಂಡಿ ಇರುವುದರಿಂದ ಸಂಚಾರಕ್ಕೆ ತೊಂದರೆಯಾಗುತ್ತಿದೆ.',
    'ಕೊರಮಂಗಲದ 12ನೇ ಕ್ರಾಸ್ ರಸ್ತೆಯ ಬೀದಿ ದೀಪಗಳು ಕಳೆದ ಮೂರು ದಿನಗಳಿಂದ ಕೆಲಸ ಮಾಡುತ್ತಿಲ್ಲ.',
    'ವೈಟ್‌ಫೀಲ್ಡ್‌ನ ವಸತಿ ಪ್ರದೇಶದಲ್ಲಿ ಒಂದು ವಾರದಿಂದ ಕಸ ಸಂಗ್ರಹವಾಗಿಲ್ಲ.',
  ],
  हिन्दी: [
    'एमजी रोड पर मेट्रो स्टेशन के पास बड़ा गड्ढा होने से यातायात में परेशानी हो रही है।',
    'कोरमंगला की 12वीं क्रॉस रोड पर पिछले तीन दिनों से स्ट्रीट लाइट काम नहीं कर रही है।',
    'व्हाइटफील्ड के आवासीय क्षेत्र में एक सप्ताह से कचरा एकत्र नहीं किया गया है।',
  ],
};

export default function SampleComplaintChips({ language, onSelect, disabled = false }) {
  const samples = SAMPLE_COMPLAINTS[language] || SAMPLE_COMPLAINTS.English;

  if (samples.length === 0) return null;

  return (
    <div className="space-y-2">
      <p className="text-xs font-medium text-gray-600 uppercase tracking-wide">Sample complaints</p>
      <div className="flex flex-wrap gap-2">
        {samples.map((sample, index) => (
          <button
            key={index}
            type="button"
            onClick={() => onSelect(sample)}
            disabled={disabled}
            className="px-3 py-1.5 text-xs font-medium text-gray-700 bg-white border border-gray-200 rounded-full hover:bg-gray-50 hover:border-gray-300 focus:outline-none focus:ring-2 focus:ring-saffron-500 focus:border-transparent transition-colors disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
            aria-label={`Use sample: ${sample}`}
          >
            {sample}
          </button>
        ))}
      </div>
      <p className="text-xs text-gray-500">Click a sample to fill the complaint description. Does not submit automatically.</p>
    </div>
  );
}