import { useState, useRef, useEffect } from 'react';
import { Send, Loader2, AlertCircle, CheckCircle, Copy, FileText, Check, Shield, MapPin, Building2, Globe, Mic } from 'lucide-react';
import api from '../api';
import StatusBadge from '../components/StatusBadge';
import LanguageSelector from '../components/LanguageSelector';
import VoiceInput from '../components/VoiceInput';
import SampleComplaintChips from '../components/SampleComplaintChips';
import { AISummaryCard } from '../components/AISummaryCard';
import { UrgencyBadge } from '../components/UrgencyBadge';
import { SLABadge } from '../components/SLABadge';
import { RejectionCard } from '../components/RejectionCard';

const DEPARTMENTS = [
  { code: 'GENERAL', name: 'General Civic Services', description: 'Other public civic issues' },
  { code: 'BBMP', name: 'Bruhat Bengaluru Mahanagara Palike', description: 'Roads, potholes, garbage, drainage, footpaths, trees' },
  { code: 'BESCOM', name: 'Bengaluru Electricity Supply Company', description: 'Power cuts, fallen electric wires, transformer sparks, streetlights' },
  { code: 'BWSSB', name: 'Bangalore Water Supply and Sewerage Board', description: 'Water supply, pipe leaks, sewage overflow, water contamination' },
  { code: 'BTP', name: 'Bengaluru Traffic Police', description: 'Traffic signals, traffic hazards, road obstructions' },
];

const PLACEHOLDERS = {
  English: 'Describe the civic issue in detail (e.g., "Large pothole on MG Road near Metro station")',
  Kannada: 'ನಗರಸಮಸ್ಯ ವಿವರಿಸಿ (ಉದಾ: ಮೆಟ್ರೊ ಗುಂಡು)',
  Hindi: 'नगर समस्या वर्णन करें (उदाहरण: मेट्रो गड्ढा)',
};

const LOCATION_PLACEHOLDERS = {
  English: 'e.g., Koramangala, Whitefield, MG Road',
  Kannada: 'ಉದಾ: ಕೊರಮಂಗಲ, ವೈಟ್‌ಫೀಲ್ಡ್',
  Hindi: 'उदाहरण: कोरमंगला, व्हाइटफील्ड',
};

const LOCALES = {
  English: 'en-IN',
  ಕನ್ನಡ: 'kn-IN',
  हिन्दी: 'hi-IN',
};

// Map locale codes to English language names (what backend expects)
const LOCALE_TO_ENGLISH_NAME = {
  'en-IN': 'English',
  'kn-IN': 'Kannada',
  'hi-IN': 'Hindi',
};

export default function CitizenPortal() {
  const [formData, setFormData] = useState({
    text: '',
    location_area: 'Bengaluru',
    department: 'GENERAL',
  });
  const [selectedLanguage, setSelectedLanguage] = useState('English');
  const [selectedLocale, setSelectedLocale] = useState('en-IN');
  const [inputMode, setInputMode] = useState('text'); // 'text' | 'voice'
  const [voiceContributed, setVoiceContributed] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(null);
  const [rejection, setRejection] = useState(null);
  const [loading, setLoading] = useState(false);
  const [submittedTicket, setSubmittedTicket] = useState(null);
  const [copied, setCopied] = useState(false);
  const [departments, setDepartments] = useState([]);
  const textareaRef = useRef(null);

  // Load department workload on mount
  useEffect(() => {
    const loadDepartments = async () => {
      try {
        const deptData = await api.getDepartments();
        setDepartments(deptData);
      } catch (err) {
        // Silently fail - workload is optional enhancement
        console.debug('Could not load department workload:', err.message);
      }
    };
    loadDepartments();
  }, []);

  // Handle language change
  const handleLanguageChange = (locale, nativeName) => {
    setSelectedLocale(locale);
    setSelectedLanguage(nativeName);
    setVoiceError('');
  };

  // Handle voice transcript
  const handleVoiceTranscript = (transcript) => {
    if (transcript.trim()) {
      setFormData(prev => ({
        ...prev,
        text: prev.text + (prev.text ? ' ' : '') + transcript
      }));
      setInputMode('voice');
      setVoiceContributed(true);
      setVoiceError('');
    }
  };

  // Handle voice error
  const handleVoiceError = (message) => {
    setVoiceError(message);
  };

  // Handle text change - reset input_mode to 'text' only if field was cleared and new text entered
  const handleTextChange = (e) => {
    const newText = e.target.value;
    const wasEmpty = !formData.text.trim();

    setFormData(prev => ({ ...prev, text: newText }));
    if (error) setError('');

    // Reset to 'text' only if field was completely cleared and now has new content
    if (voiceContributed && wasEmpty && newText.trim()) {
      setInputMode('text');
      setVoiceContributed(false);
    }
  };

  // Handle other form fields
  const handleFieldChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (error) setError('');
  };

  // Handle sample complaint selection
  const handleSampleSelect = (sampleText) => {
    const wasEmpty = !formData.text.trim();
    setFormData(prev => ({ ...prev, text: sampleText }));
    if (wasEmpty || !voiceContributed) {
      setInputMode('text');
      setVoiceContributed(false);
    }
    // If voice already contributed and field not empty, keep 'voice'
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setVoiceError('');
    setRejection(null);
    setSuccess(null);
    setSubmittedTicket(null);
    setLoading(true);

    try {
      // Map locale to English language name (backend expects: English, Kannada, Hindi)
      const languageForBackend = LOCALE_TO_ENGLISH_NAME[selectedLocale] || 'English';

      const response = await api.submitComplaint({
        ...formData,
        selected_language: languageForBackend,
        input_mode: inputMode,
      });

      if (response.accepted === false) {
        // Rejected complaint - show rejection card, keep form active
        setRejection({
          reason: response.reason,
          message: response.message,
        });
        // Don't reset form - allow resubmission
      } else {
        // Successful submission
        setSubmittedTicket(response.ticket);
        setSuccess(response.acknowledgement || 'Complaint submitted successfully!');
        // Reset form after successful submission
        setFormData({ text: '', location_area: 'Bengaluru', department: 'GENERAL' });
        setSelectedLanguage('English');
        setSelectedLocale('en-IN');
        setInputMode('text');
        setVoiceContributed(false);
      }
    } catch (err) {
      setError(err.message || 'Failed to submit complaint. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const copyTicketId = () => {
    if (submittedTicket) {
      navigator.clipboard.writeText(submittedTicket.ticket_id);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Hero Section */}
      <section className="bg-navy-900 text-white py-12 sm:py-16">
        <div className="max-w-6xl mx-auto px-4 text-center">
          <div className="inline-flex items-center gap-2 bg-saffron-500/20 text-saffron-300 px-4 py-2 rounded-full text-sm font-medium mb-6">
            <Shield className="w-4 h-4" aria-hidden="true" />
            <span>Bengaluru Civic Helpdesk</span>
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold mb-4">Report Civic Issues in Your Language</h1>
          <p className="text-lg sm:text-xl text-navy-100 max-w-2xl mx-auto mb-8">
            Submit complaints about potholes, streetlights, water supply, garbage, and traffic issues.
            Choose your language - English, Kannada, or Hindi - and use voice input if you prefer.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <a
              href="#complaint-form"
              className="px-8 py-3 bg-saffron-500 text-white font-semibold rounded-lg hover:bg-saffron-600 transition-colors focus:outline-none focus:ring-2 focus:ring-saffron-500 focus:ring-offset-2 focus:ring-offset-navy-900"
            >
              Submit a Complaint
            </a>
            <a
              href="/track"
              className="px-8 py-3 bg-white/10 text-white font-semibold rounded-lg hover:bg-white/20 transition-colors focus:outline-none focus:ring-2 focus:ring-white focus:ring-offset-2 focus:ring-offset-navy-900"
            >
              Track Existing Ticket
            </a>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-4 py-8 -mt-6">
        <div className="grid lg:grid-cols-3 gap-8">
          {/* Complaint Form */}
          <div className="lg:col-span-2" id="complaint-form">
            {/* Rejected Complaint */}
            {rejection && (
              <RejectionCard
                reason={rejection.reason}
                message={rejection.message}
                onRetry={() => setRejection(null)}
              />
            )}

            {/* Successful Submission */}
            {success && submittedTicket && (
              <div className="bg-green-50 border border-green-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-6 animate-fade-in" role="alert">
                <div className="flex items-start gap-3 flex-1">
                  <CheckCircle className="w-5 h-5 text-green-600 mt-0.5 flex-shrink-0" aria-hidden="true" />
                  <div>
                    <p className="font-medium text-green-800">{success}</p>
                    <div className="mt-4 space-y-3">
                      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 text-sm">
                        <span className="font-medium text-gray-900 w-24 sm:w-20 flex-shrink-0">Ticket ID:</span>
                        <div className="flex items-center gap-2 flex-1">
                          <code className="font-mono text-saffron-700 bg-white px-3 py-1.5 rounded border border-gray-200 flex-1 break-all">{submittedTicket.ticket_id}</code>
                          <button
                            onClick={copyTicketId}
                            className="p-2 text-gray-500 hover:text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                            aria-label={copied ? 'Copied!' : 'Copy ticket ID'}
                          >
                            {copied ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>
                      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 text-sm">
                        <span className="font-medium text-gray-900 w-24 sm:w-20 flex-shrink-0">Area:</span>
                        <span className="text-gray-700">{submittedTicket.location_area}</span>
                      </div>
                      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 text-sm">
                        <span className="font-medium text-gray-900 w-24 sm:w-20 flex-shrink-0">Department:</span>
                        <span className="text-gray-700">{submittedTicket.department}</span>
                        {submittedTicket.department_assignment_source && submittedTicket.department_assignment_source !== 'Citizen Selected' && (
                          <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-700">
                            {submittedTicket.department_assignment_source}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 text-sm">
                        <span className="font-medium text-gray-900 w-24 sm:w-20 flex-shrink-0">Status:</span>
                        <StatusBadge status={submittedTicket.status} size="md" />
                      </div>
                      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 text-sm">
                        <span className="font-medium text-gray-900 w-24 sm:w-20 flex-shrink-0">Language:</span>
                        <span className="text-gray-700">{submittedTicket.selected_language || 'English'}</span>
                        {submittedTicket.detected_language && (
                          <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-700">
                            Detected: {submittedTicket.detected_language}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 text-sm">
                        <span className="font-medium text-gray-900 w-24 sm:w-20 flex-shrink-0">Input Mode:</span>
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-saffron-100 text-saffron-700">
                          {submittedTicket.input_mode === 'voice' ? (
                            <>
                              <Mic className="w-3 h-3 mr-1" aria-hidden="true" />
                              Voice
                            </>
                          ) : (
                            'Text'
                          )}
                        </span>
                      </div>

                      {/* AI Triage Fields */}
                      {submittedTicket.category && (
                        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 text-sm">
                          <span className="font-medium text-gray-900 w-24 sm:w-20 flex-shrink-0">Category:</span>
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-700">
                            {submittedTicket.category}
                          </span>
                        </div>
                      )}

                      {submittedTicket.urgency_code && (
                        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 text-sm">
                          <span className="font-medium text-gray-900 w-24 sm:w-20 flex-shrink-0">Urgency:</span>
                          <UrgencyBadge code={submittedTicket.urgency_code} size="md" />
                        </div>
                      )}

                      {submittedTicket.sla_hours && (
                        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 text-sm">
                          <span className="font-medium text-gray-900 w-24 sm:w-20 flex-shrink-0">SLA:</span>
                          <SLABadge sla_hours={submittedTicket.sla_hours} sla_deadline={submittedTicket.sla_deadline} status={submittedTicket.status} />
                        </div>
                      )}

                      {submittedTicket.english_summary && (
                        <AISummaryCard summary={submittedTicket.english_summary} />
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {(error || voiceError) && !rejection && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-start gap-3 mb-6 animate-fade-in" role="alert">
                <AlertCircle className="w-5 h-5 text-red-600 mt-0.5 flex-shrink-0" aria-hidden="true" />
                <p className="text-red-800">{error || voiceError}</p>
              </div>
            )}

            <form onSubmit={handleSubmit} className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 sm:p-8 space-y-6" noValidate>
              {/* Language Selector */}
              <LanguageSelector
                value={selectedLocale}
                onChange={handleLanguageChange}
                disabled={loading}
              />

              {/* Complaint Description */}
              <div>
                <label htmlFor="text" className="block text-sm font-medium text-gray-700 mb-2">
                  Describe the Issue <span className="text-red-500" aria-hidden="true">*</span>
                </label>
                <div className="relative">
                  <textarea
                    ref={textareaRef}
                    id="text"
                    name="text"
                    required
                    minLength={3}
                    rows={5}
                    value={formData.text}
                    onChange={handleTextChange}
                    placeholder={PLACEHOLDERS[selectedLanguage] || PLACEHOLDERS.English}
                    className={`w-full px-4 py-3 pr-14 border rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-saffron-500 focus:border-transparent transition-colors ${error ? 'border-red-300' : 'border-gray-200'}`}
                    aria-describedby="text-hint"
                    aria-invalid={!!error}
                  />
                  <VoiceInput
                    locale={selectedLocale}
                    onTranscript={handleVoiceTranscript}
                    onError={handleVoiceError}
                    disabled={loading}
                  />
                </div>
                <p id="text-hint" className="mt-1.5 text-xs text-gray-500">Minimum 3 characters. Be specific about location and issue.</p>
              </div>

              {/* Sample Complaint Chips */}
              <SampleComplaintChips
                language={selectedLanguage}
                onSelect={handleSampleSelect}
                disabled={loading}
              />

              {/* Location & Department */}
              <div className="grid md:grid-cols-2 gap-6">
                <div>
                  <label htmlFor="location_area" className="block text-sm font-medium text-gray-700 mb-2">
                    Area / Locality <span className="text-red-500" aria-hidden="true">*</span>
                  </label>
                  <div className="relative">
                    <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" aria-hidden="true" />
                    <input
                      type="text"
                      id="location_area"
                      name="location_area"
                      required
                      value={formData.location_area}
                      onChange={handleFieldChange}
                      placeholder={LOCATION_PLACEHOLDERS[selectedLanguage] || LOCATION_PLACEHOLDERS.English}
                      className="w-full pl-10 pr-4 py-3 border border-gray-200 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-saffron-500 focus:border-transparent transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="department" className="block text-sm font-medium text-gray-700 mb-2">
                    Department <span className="text-red-500" aria-hidden="true">*</span>
                  </label>
                  <div className="relative">
                    <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" aria-hidden="true" />
                    <select
                      id="department"
                      name="department"
                      required
                      value={formData.department}
                      onChange={handleFieldChange}
                      className="w-full pl-10 pr-10 py-3 border border-gray-200 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-saffron-500 focus:border-transparent transition-colors appearance-none bg-white"
                    >
                      {DEPARTMENTS.map(dept => (
                        <option key={dept.code} value={dept.code}>
                          {dept.code} - {dept.name}
                        </option>
                      ))}
                    </select>
                    <svg className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                </div>
              </div>

              {/* Department Guide */}
              <div className="bg-navy-50 border border-navy-100 rounded-xl p-5">
                <p className="text-sm font-medium text-navy-800 mb-3 flex items-center gap-2">
                  <Building2 className="w-4 h-4" aria-hidden="true" />
                  Department Guide
                </p>
                <div className="space-y-2 text-xs text-navy-600">
                  {DEPARTMENTS.map(dept => (
                    <div key={dept.code} className="flex gap-3 p-2 bg-white/50 rounded-lg">
                      <span className="font-medium text-navy-900 w-20 flex-shrink-0">{dept.code}</span>
                      <span>{dept.description}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full sm:w-auto px-10 py-4 bg-saffron-500 text-white font-semibold rounded-xl hover:bg-saffron-600 focus:outline-none focus:ring-2 focus:ring-saffron-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-3"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                    Submitting...
                  </>
                ) : (
                  <>
                    <Send className="w-5 h-5" aria-hidden="true" />
                    Submit Complaint
                  </>
                )}
              </button>
            </form>

            {/* Department Workload */}
            {departments.length > 0 && (
              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 mb-6">
                <h3 className="text-sm font-semibold text-navy-900 mb-4 flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-saffron-500" aria-hidden="true" />
                  Department Workload
                </h3>
                <div className="space-y-3">
                  {departments.map(dept => {
                    const capacity = dept.max_capacity || 0;
                    const active = dept.active_tickets || 0;
                    const hasValidCapacity = capacity > 0;
                    const percentage = hasValidCapacity ? Math.round((active / capacity) * 100) : null;
                    let loadStatus = 'Normal';
                    let statusColor = 'bg-green-100 text-green-700';
                    let percentageDisplay = 'Unavailable';
                    let loadStatusDisplay = 'Unavailable';
                    let unavailableColor = 'bg-gray-100 text-gray-600';
                    if (hasValidCapacity) {
                      if (percentage >= 100) {
                        loadStatus = 'Overloaded';
                        statusColor = 'bg-red-100 text-red-700';
                      } else if (percentage >= 70) {
                        loadStatus = 'High';
                        statusColor = 'bg-orange-100 text-orange-700';
                      }
                      percentageDisplay = `${percentage}% (${active}/${capacity})`;
                      loadStatusDisplay = loadStatus;
                    }
                    const percentageColor = hasValidCapacity ? statusColor : unavailableColor;
                    const loadStatusColor = hasValidCapacity ? statusColor : unavailableColor;
                    return (
                      <div key={dept.dept_code} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                        <div className="flex items-center gap-3">
                          <span className="font-medium text-navy-900 w-16">{dept.dept_code}</span>
                          <span className="text-sm text-navy-600">{dept.name}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          {hasValidCapacity && (
                            <div className="w-32 h-2 bg-gray-200 rounded-full overflow-hidden">
                              <div
                                className={`h-full transition-all ${percentage >= 100 ? 'bg-red-500' : percentage >= 70 ? 'bg-orange-500' : 'bg-green-500'}`}
                                style={{ width: `${Math.min(percentage, 100)}%` }}
                              />
                            </div>
                          )}
                          <span className={`text-xs font-medium px-2 py-0.5 rounded ${percentageColor}`}>
                            {percentageDisplay}
                          </span>
                          <span className={`text-xs font-medium px-2 py-0.5 rounded ${loadStatusColor}`}>
                            {loadStatusDisplay}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Track Link */}
            {success && submittedTicket && !loading && (
              <div className="bg-saffron-50 border border-saffron-200 rounded-xl p-5 text-center animate-fade-in">
                <p className="text-saffron-800 font-medium mb-4">Your complaint has been submitted successfully!</p>
                <a
                  href={`/track?t=${submittedTicket.ticket_id}`}
                  className="inline-flex items-center gap-2 px-6 py-3 bg-saffron-500 text-white font-semibold rounded-xl hover:bg-saffron-600 transition-colors"
                >
                  <FileText className="w-4 h-4" aria-hidden="true" />
                  Track This Complaint
                </a>
              </div>
            )}

            {/* Note about backend compatibility */}
            <div className="mt-6 p-4 bg-gray-50 border border-gray-200 rounded-xl">
              <p className="text-xs text-gray-600 text-center">
                <strong className="text-gray-900">Note:</strong> In live API mode, <code className="bg-white px-1.5 py-0.5 rounded text-saffron-700 font-mono">selected_language</code> and <code className="bg-white px-1.5 py-0.5 rounded text-saffron-700 font-mono">input_mode</code> are sent with the request, but the current backend version stores default values (English/text). Mock mode fully persists these fields.
              </p>
            </div>
          </div>

          {/* Sidebar Info */}
          <div className="hidden lg:block">
            <div className="sticky top-24 space-y-6">
              {/* Quick Stats */}
              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                <h3 className="text-lg font-semibold text-navy-900 mb-4 flex items-center gap-2">
                  <Shield className="w-5 h-5 text-saffron-500" aria-hidden="true" />
                  Why Use This Portal?
                </h3>
                <ul className="space-y-3 text-sm text-gray-600">
                  <li className="flex items-start gap-3">
                    <div className="w-2 h-2 mt-2 rounded-full bg-saffron-500 flex-shrink-0" />
                    <span>Direct routing to the right department</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <div className="w-2 h-2 mt-2 rounded-full bg-saffron-500 flex-shrink-0" />
                    <span>Track status with your ticket ID</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <div className="w-2 h-2 mt-2 rounded-full bg-saffron-500 flex-shrink-0" />
                    <span>Submit in English, Kannada, or Hindi</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <div className="w-2 h-2 mt-2 rounded-full bg-saffron-500 flex-shrink-0" />
                    <span>Voice input for hands-free reporting</span>
                  </li>
                </ul>
              </div>

              {/* Language Support */}
              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                <h3 className="text-lg font-semibold text-navy-900 mb-4 flex items-center gap-2">
                  <Globe className="w-5 h-5 text-saffron-500" aria-hidden="true" />
                  Language Support
                </h3>
                <div className="space-y-2">
                  {Object.entries(LOCALES).map(([name, locale]) => (
                    <div key={locale} className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                      <span className="text-sm font-medium text-gray-900 w-24">{name}</span>
                      <span className="text-xs text-gray-500 font-mono px-2 py-1 bg-white rounded border">{locale}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Voice Input Info */}
              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                <h3 className="text-lg font-semibold text-navy-900 mb-4 flex items-center gap-2">
                  <Mic className="w-5 h-5 text-saffron-500" aria-hidden="true" />
                  Voice Input Tips
                </h3>
                <ul className="space-y-2 text-sm text-gray-600">
                  <li className="flex items-start gap-2">
                    <span className="text-saffron-500">-</span>
                    <span>Click microphone, speak clearly, click again to stop</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-saffron-500">-</span>
                    <span>Works best in Chrome, Edge, Safari</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-saffron-500">-</span>
                    <span>Select your language first for accurate recognition</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-saffron-500">-</span>
                    <span>Transcript appends to existing text - no overwriting</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-navy-900 text-navy-200 py-12 mt-12">
        <div className="max-w-6xl mx-auto px-4">
          <div className="grid md:grid-cols-4 gap-8 mb-8">
            <div>
              <div className="flex items-center gap-2 text-white font-semibold text-lg mb-4">
                <Shield className="w-6 h-6 text-saffron-400" aria-hidden="true" />
                <span>Civic Helpdesk</span>
              </div>
              <p className="text-sm text-navy-300">AI-Powered Multilingual Civic Helpdesk and Automated Triage System for Bengaluru.</p>
            </div>
            <div>
              <h4 className="text-white font-semibold mb-4">Quick Links</h4>
              <ul className="space-y-2 text-sm">
                <li><a href="/" className="hover:text-saffron-400 transition-colors">Report Issue</a></li>
                <li><a href="/track" className="hover:text-saffron-400 transition-colors">Track Ticket</a></li>
                <li><a href="/admin" className="hover:text-saffron-400 transition-colors">Admin Portal</a></li>
              </ul>
            </div>
            <div>
              <h4 className="text-white font-semibold mb-4">Departments</h4>
              <ul className="space-y-2 text-sm text-navy-300">
                <li>BBMP - Civic Infrastructure</li>
                <li>BESCOM - Electricity</li>
                <li>BWSSB - Water & Sewerage</li>
                <li>BTP - Traffic Police</li>
              </ul>
            </div>
            <div>
              <h4 className="text-white font-semibold mb-4">Support</h4>
              <ul className="space-y-2 text-sm text-navy-300">
                <li>BBMP Helpline: 1533</li>
                <li>BESCOM Helpline: 1912</li>
                <li>BWSSB Helpline: 1916</li>
                <li>Police Emergency: 100</li>
              </ul>
            </div>
          </div>
          <div className="border-t border-navy-800 pt-8 text-center text-sm text-navy-400">
            <p>&copy; 2025 Bengaluru Civic Helpdesk. Built for citizens, by citizens.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}