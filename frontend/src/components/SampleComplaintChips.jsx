import { Sparkles } from 'lucide-react';

const SAMPLE_COMPLAINTS = {
  English: [
    'Live electrical wire snapped and sparking on 4th Block Jayanagar road, urgent danger!',
    'No Cauvery water supply in Malleshwaram 8th Cross for the past 3 days.',
    'Large deep pothole near Indiranagar Metro station causing heavy traffic congestion.',
  ],
  Kannada: [
    'ನಮ್ಮ ಬೀದಿಯಲ್ಲಿ ವಿದ್ಯುತ್ ತಂತಿ ಕೆಳಗೆ ಬಿದ್ದಿದೆ ಮತ್ತು ಸ್ಪಾರ್ಕ್ ಆಗುತ್ತಿದೆ. ದಯವಿಟ್ಟು ತಕ್ಷಣ ಸರಿಪಡಿಸಿ.',
    'ಮಲ್ಲೇಶ್ವರಂ ಪ್ರದೇಶದಲ್ಲಿ ಕಳೆದ ಮೂರು ದಿನಗಳಿಂದ ಕುಡಿಯುವ ನೀರು ಬರುತ್ತಿಲ್ಲ.',
    'ಎಂ.ಜಿ. ರಸ್ತೆಯ ಮೆಟ್ರೋ ನಿಲ್ದಾಣದ ಬಳಿ ದೊಡ್ಡ ಗುಂಡಿ ಇರುವುದರಿಂದ ವಾಹನ ಸಂಚಾರಕ್ಕೆ ತೊಂದರೆಯಾಗುತ್ತಿದೆ.',
  ],
  Hindi: [
    'जयनगर सड़क पर बिजली का तार टूट कर गिर गया है और चिंगारी निकल रही है, तुरंत मदद करें।',
    'हमारे इलाके मल्लेश्वरम में पिछले दो दिनों से पानी की आपूर्ति नहीं हो रही है।',
    'कोरमंगला 12वीं क्रॉस रोड पर पिछले तीन दिनों से स्ट्रीट लाइट काम नहीं कर रही है।',
  ],
};

export default function SampleComplaintChips({ language = 'English', onSelect, disabled = false }) {
  const samples = SAMPLE_COMPLAINTS[language] || SAMPLE_COMPLAINTS.English;

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
          <Sparkles className="w-3.5 h-3.5 text-orange-500" aria-hidden="true" />
          Try a sample ({language})
        </span>
        <span className="text-[11px] text-slate-400">Fills description only</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {samples.map((sample, index) => (
          <button
            key={index}
            type="button"
            disabled={disabled}
            onClick={() => onSelect(sample)}
            className="text-left p-2.5 rounded-xl border border-slate-200/90 bg-slate-50/70 hover:bg-orange-50/70 hover:border-orange-300 text-xs text-slate-700 leading-relaxed transition-all font-multilingual line-clamp-2 disabled:opacity-50 disabled:cursor-not-allowed"
            title={sample}
          >
            {sample}
          </button>
        ))}
      </div>
    </div>
  );
}
