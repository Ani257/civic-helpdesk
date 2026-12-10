import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Send,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Copy,
  Check,
  MapPin,
  Building2,
  Globe,
  Mic,
  Sparkles,
  ArrowRight,
  Clock,
  UserCheck,
  AlertTriangle,
  ShieldCheck,
  FileSearch,
  MessageSquareText,
} from 'lucide-react';
import { getDepartments, submitComplaint } from '../api';
import VoiceInput from '../components/VoiceInput';
import SampleComplaintChips from '../components/SampleComplaintChips';
import PriorityBadge from '../components/PriorityBadge';
import StatusBadge from '../components/StatusBadge';
import { SLABadge, formatLocalDateTime } from '../components/SLABadge';
import { RejectionCard } from '../components/RejectionCard';
import { DuplicateWarning } from '../components/DuplicateWarning';

const LANGUAGES = [
  { id: 'English', nativeLabel: 'English', locale: 'en-IN', badge: 'EN' },
  { id: 'Kannada', nativeLabel: 'ಕನ್ನಡ', locale: 'kn-IN', badge: 'ಕನ್ನಡ' },
  { id: 'Hindi', nativeLabel: 'हिन्दी', locale: 'hi-IN', badge: 'हिन्दी' },
];

const FALLBACK_DEPARTMENTS = [
  { dept_code: 'BBMP', name: 'Bruhat Bengaluru Mahanagara Palike', description: 'Roads, potholes, garbage, drainage, footpaths, trees' },
  { dept_code: 'BESCOM', name: 'Bengaluru Electricity Supply Company', description: 'Power cuts, fallen electric wires, transformer sparks, streetlights' },
  { dept_code: 'BWSSB', name: 'Bangalore Water Supply and Sewerage Board', description: 'Water supply, pipe leaks, sewage overflow, water contamination' },
  { dept_code: 'BTP', name: 'Bengaluru Traffic Police', description: 'Traffic signals, traffic hazards, road obstructions' },
  { dept_code: 'GENERAL', name: 'General Civic Services', description: 'Other public civic issues' },
];

const PLACEHOLDERS = {
  English: 'Describe the civic issue clearly (e.g., "Live wire sparking near Jayanagar 4th Block bus stop" or "No water supply for 2 days")...',
  Kannada: 'ನಾಗರಿಕ ಸಮಸ್ಯೆಯನ್ನು ವಿವರಿಸಿ (ಉದಾ: "ಜಯನಗರದಲ್ಲಿ ವಿದ್ಯುತ್ ತಂತಿ ಕೆಳಗೆ ಬಿದ್ದಿದೆ" ಅಥವಾ "ರಸ್ತೆಯಲ್ಲಿ ದೊಡ್ಡ ಗುಂಡಿ ಇದೆ")...',
  Hindi: 'नागरिक समस्या का विवरण लिखें (उदा: "सड़क पर बिजली का तार गिरा है" या "दो दिनों से पानी नहीं आ रहा है")...',
};

const LOCATION_PLACEHOLDERS = {
  English: 'e.g., Jayanagar 4th Block, Koramangala, Whitefield',
  Kannada: 'ಉದಾ: ಜಯನಗರ, ಕೊರಮಂಗಲ, ವೈಟ್‌ಫೀಲ್ಡ್, ಮಲ್ಲೇಶ್ವರಂ',
  Hindi: 'उदा: जयनगर, कोरमंगला, व्हाइटफील्ड, मल्लेश्वरम',
};

export default function CitizenPortal() {
  const [selectedLang, setSelectedLang] = useState(LANGUAGES[0]);
  const [text, setText] = useState('');
  const [locationArea, setLocationArea] = useState('Bengaluru');
  const [department, setDepartment] = useState('GENERAL');
  const [inputMode, setInputMode] = useState('text');
  const [voiceUsed, setVoiceUsed] = useState(false);

  const [departments, setDepartments] = useState(FALLBACK_DEPARTMENTS);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [voiceError, setVoiceError] = useState('');
  const [rejection, setRejection] = useState(null);
  const [acceptedResult, setAcceptedResult] = useState(null);
  const [copiedId, setCopiedId] = useState(false);

  const formRef = useRef(null);
  const confirmationRef = useRef(null);

  useEffect(() => {
    let active = true;
    getDepartments()
      .then((data) => {
        if (active && Array.isArray(data) && data.length > 0) {
          setDepartments(data);
        }
      })
      .catch(() => {
        // Keep static fallback descriptions cleanly
      });
    return () => {
      active = false;
    };
  }, []);

  const handleLanguageSelect = (lang) => {
    setSelectedLang(lang);
    setVoiceError('');
  };

  const handleVoiceTranscript = (transcript) => {
    if (!transcript.trim()) return;
    setText((prev) => (prev.trim() ? `${prev.trim()} ${transcript.trim()}` : transcript.trim()));
    setInputMode('voice');
    setVoiceUsed(true);
    setVoiceError('');
    setError('');
  };

  const handleTextChange = (e) => {
    const val = e.target.value;
    setText(val);
    if (!val.trim()) {
      setInputMode('text');
      setVoiceUsed(false);
    } else if (!voiceUsed) {
      setInputMode('text');
    }
    if (error) setError('');
  };

  const handleSampleSelect = (sampleText) => {
    setText(sampleText);
    setInputMode('text');
    setVoiceUsed(false);
    setRejection(null);
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (trimmed.length < 3) {
      setError('Please describe your civic issue in at least 3 characters.');
      return;
    }

    setLoading(true);
    setError('');
    setVoiceError('');
    setRejection(null);
    setAcceptedResult(null);

    try {
      const response = await submitComplaint({
        text: trimmed,
        location_area: locationArea.trim() || 'Bengaluru',
        department,
        selected_language: selectedLang.id,
        input_mode: inputMode,
      });

      if (response.accepted === false) {
        setRejection({
          reason: response.reason,
          message: response.message,
        });
      } else {
        setAcceptedResult(response);
        setText('');
        setLocationArea('Bengaluru');
        setDepartment('GENERAL');
        setInputMode('text');
        setVoiceUsed(false);
        setTimeout(() => {
          confirmationRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 80);
      }
    } catch (err) {
      setError(err.message || 'Unable to submit complaint. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyTicketId = () => {
    const id = acceptedResult?.ticket?.ticket_id;
    if (!id) return;
    navigator.clipboard?.writeText(id);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
  };

  const ticket = acceptedResult?.ticket;
  const wasAiRerouted =
    ticket &&
    ticket.citizen_selected_department &&
    ticket.department &&
    ticket.citizen_selected_department !== ticket.department;

  return (
    <div className="w-full min-h-screen bg-slate-50">
      {/* Full-bleed Hero Banner */}
      <section className="w-full bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 text-white border-b border-slate-800/80">
        <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-10 lg:py-14">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-orange-500/15 border border-orange-500/30 text-orange-300 text-xs font-semibold tracking-wide mb-5">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>AI-Powered Multilingual Municipal Triage · Bengaluru</span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white leading-[1.12]">
              Report Civic Issues in{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-orange-400 to-amber-300">
                Your Own Language
              </span>
            </h1>

            <p className="mt-4 text-base sm:text-lg text-slate-300 leading-relaxed max-w-2xl">
              Speak or type in <strong className="text-white font-semibold">Kannada, Hindi, English, Kanglish, or Hinglish</strong>.
              Gemini AI verifies your report, translates it for city engineers, routes it to the right Bengaluru agency, and assigns a live SLA deadline automatically.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3.5">
              <a
                href="#complaint-form"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-sm font-bold shadow-lg shadow-orange-600/25 transition-all"
              >
                <span>Report an Issue</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </a>
              <Link
                to="/track"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-sm font-semibold transition-all"
              >
                <FileSearch className="w-4 h-4" aria-hidden="true" />
                <span>Track Existing Ticket</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Main 12-Column Workspace */}
      <main
        id="complaint-form"
        ref={formRef}
        className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-8 lg:py-10"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left 8 Columns: Form & Confirmation */}
          <div className="lg:col-span-8 space-y-6">
            {/* Rejection Alert */}
            {rejection && (
              <RejectionCard
                reason={rejection.reason}
                message={rejection.message}
                onDismiss={() => setRejection(null)}
              />
            )}

            {/* Accepted Ticket Confirmation Card */}
            {acceptedResult && ticket && (
              <div
                ref={confirmationRef}
                className="rounded-2xl bg-white border border-emerald-200 shadow-sm overflow-hidden animate-fade-in"
                role="status"
              >
                <div className="bg-gradient-to-r from-emerald-600 to-teal-600 px-6 py-5 text-white flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="w-6 h-6 text-emerald-100 shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-emerald-100">
                        Complaint Registered & Triaged
                      </p>
                      <p className="text-base font-bold mt-0.5 font-multilingual">
                        {acceptedResult.acknowledgement}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <code className="px-3 py-1.5 rounded-lg bg-white/15 border border-white/25 font-mono text-sm font-bold tracking-wide">
                      {ticket.ticket_id}
                    </code>
                    <button
                      type="button"
                      onClick={handleCopyTicketId}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white text-emerald-800 hover:bg-emerald-50 text-xs font-bold transition-colors"
                      aria-label="Copy ticket ID"
                    >
                      {copiedId ? (
                        <>
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="p-6 space-y-5">
                  {/* Conditional Objective 4 Indicators */}
                  {ticket.is_duplicate === true && (
                    <DuplicateWarning
                      is_duplicate={ticket.is_duplicate}
                      duplicate_of={ticket.duplicate_of}
                    />
                  )}

                  {ticket.escalated === true && (
                    <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 flex items-center gap-2.5 text-rose-800 text-xs font-semibold">
                      <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" aria-hidden="true" />
                      <span>
                        Escalated to Level {ticket.escalation_level} ({ticket.assigned_officer_role})
                      </span>
                    </div>
                  )}

                  {/* Summary & Original Text */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-4">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                        AI English Summary
                      </p>
                      <p className="text-sm text-slate-800 leading-relaxed">
                        {ticket.english_summary || 'AI summary unavailable — queued for officer review.'}
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-4">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                        Original Citizen Report ({ticket.detected_language || ticket.selected_language})
                      </p>
                      <p className="text-sm text-slate-700 leading-relaxed font-multilingual">
                        {ticket.original_text}
                      </p>
                    </div>
                  </div>

                  {/* Key Triage Metadata */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                    <div className="rounded-xl border border-slate-200/80 p-3.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Routed Agency
                      </p>
                      <div className="mt-1.5 flex items-center flex-wrap gap-1.5">
                        <span className="text-sm font-extrabold text-slate-900">{ticket.department}</span>
                        {wasAiRerouted && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                            AI Re-routed from {ticket.citizen_selected_department}
                          </span>
                        )}
                      </div>
                      {ticket.category && (
                        <p className="text-xs text-slate-500 mt-1">{ticket.category}</p>
                      )}
                    </div>

                    <div className="rounded-xl border border-slate-200/80 p-3.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Priority Level
                      </p>
                      <div className="mt-1.5">
                        <PriorityBadge code={ticket.urgency_code} size="sm" />
                      </div>
                      <p className="text-xs text-slate-500 mt-1.5">
                        Status: <StatusBadge status={ticket.status} size="sm" />
                      </p>
                    </div>

                    <div className="rounded-xl border border-slate-200/80 p-3.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        SLA Target
                      </p>
                      <div className="mt-1.5">
                        <SLABadge
                          sla_hours={ticket.sla_hours}
                          sla_deadline={ticket.sla_deadline}
                          status={ticket.status}
                        />
                      </div>
                      {ticket.sla_deadline && (
                        <p className="text-[11px] text-slate-500 mt-1.5">
                          Due: {formatLocalDateTime(ticket.sla_deadline)}
                        </p>
                      )}
                    </div>

                    <div className="rounded-xl border border-slate-200/80 p-3.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Assigned Officer
                      </p>
                      <p className="mt-1.5 text-sm font-bold text-slate-900 flex items-center gap-1.5">
                        <UserCheck className="w-4 h-4 text-orange-600 shrink-0" aria-hidden="true" />
                        <span>{ticket.assigned_officer_role}</span>
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        Area: {ticket.location_area}
                      </p>
                    </div>
                  </div>

                  {/* Track CTA */}
                  <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100">
                    <p className="text-xs text-slate-500">
                      Save your ticket ID to check live progress and SLA updates anytime.
                    </p>
                    <Link
                      to={`/track?id=${encodeURIComponent(ticket.ticket_id)}`}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors"
                    >
                      <span>Track Ticket {ticket.ticket_id}</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </div>
            )}

            {/* Form Error Banner */}
            {(error || voiceError) && (
              <div
                className="rounded-2xl bg-rose-50 border border-rose-200 p-4 flex items-start gap-3 animate-fade-in"
                role="alert"
              >
                <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
                <p className="text-sm font-medium text-rose-800">{error || voiceError}</p>
              </div>
            )}

            {/* Main Complaint Form Card */}
            <form
              onSubmit={handleSubmit}
              className="rounded-2xl bg-white border border-slate-200/80 shadow-sm p-6 sm:p-8 space-y-6"
              noValidate
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-slate-100">
                <div>
                  <h2 className="text-xl font-extrabold text-slate-900">Submit a Civic Complaint</h2>
                  <p className="text-sm text-slate-500 mt-0.5">
                    Choose your language, type or dictate, and let AI route it instantly.
                  </p>
                </div>

                {/* Language Selector Pills */}
                <div
                  className="inline-flex items-center p-1 rounded-xl bg-slate-100 border border-slate-200/80 self-start"
                  role="group"
                  aria-label="Select complaint language"
                >
                  {LANGUAGES.map((lang) => {
                    const active = selectedLang.id === lang.id;
                    return (
                      <button
                        key={lang.id}
                        type="button"
                        disabled={loading}
                        onClick={() => handleLanguageSelect(lang)}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all font-multilingual ${
                          active
                            ? 'bg-slate-900 text-white shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                        aria-pressed={active}
                      >
                        {lang.nativeLabel}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Complaint Textarea + VoiceInput */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor="complaint-text" className="text-sm font-bold text-slate-800">
                    Describe the Civic Issue <span className="text-rose-500">*</span>
                  </label>
                  <div className="flex items-center gap-2">
                    {inputMode === 'voice' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-orange-50 text-orange-700 border border-orange-200 text-xs font-semibold">
                        <Mic className="w-3 h-3" aria-hidden="true" />
                        Voice Mode
                      </span>
                    )}
                    <VoiceInput
                      locale={selectedLang.locale}
                      onTranscript={handleVoiceTranscript}
                      onError={setVoiceError}
                      disabled={loading}
                    />
                  </div>
                </div>

                <textarea
                  id="complaint-text"
                  name="text"
                  rows={5}
                  required
                  minLength={3}
                  value={text}
                  onChange={handleTextChange}
                  placeholder={PLACEHOLDERS[selectedLang.id]}
                  className="w-full px-4 py-3.5 rounded-xl border border-slate-200 bg-slate-50/40 focus:bg-white text-slate-900 placeholder-slate-400 text-sm leading-relaxed font-multilingual focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500 transition-all resize-y"
                />

                {/* Sample Complaint Chips */}
                <SampleComplaintChips
                  language={selectedLang.id}
                  onSelect={handleSampleSelect}
                  disabled={loading}
                />
              </div>

              {/* Area + Department */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label htmlFor="location-area" className="block text-sm font-bold text-slate-800 mb-2">
                    Locality / Area <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <MapPin
                      className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="location-area"
                      type="text"
                      value={locationArea}
                      onChange={(e) => setLocationArea(e.target.value)}
                      placeholder={LOCATION_PLACEHOLDERS[selectedLang.id]}
                      className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 bg-slate-50/40 focus:bg-white text-sm text-slate-900 placeholder-slate-400 font-multilingual focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500 transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="department-select" className="block text-sm font-bold text-slate-800 mb-2">
                    Department (Optional Suggestion)
                  </label>
                  <div className="relative">
                    <Building2
                      className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <select
                      id="department-select"
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 bg-slate-50/40 focus:bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500 transition-all"
                    >
                      {departments.map((dept) => (
                        <option key={dept.dept_code} value={dept.dept_code}>
                          {dept.dept_code} — {dept.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-500">
                    Not sure which agency? Gemini AI verifies your complaint and auto-routes it to the right department.
                  </p>
                </div>
              </div>

              {/* Submit Button */}
              <div className="pt-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-t border-slate-100">
                <p className="text-xs text-slate-500">
                  Submitting in <strong className="text-slate-700">{selectedLang.id}</strong> via{' '}
                  <strong className="text-slate-700 capitalize">{inputMode}</strong> input.
                </p>
                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-sm font-bold shadow-sm shadow-orange-600/25 disabled:opacity-60 disabled:cursor-not-allowed transition-all"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Analyzing & Submitting...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" aria-hidden="true" />
                      <span>Submit Complaint</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>

          {/* Right 4 Columns: Helpful Sidebar */}
          <aside className="lg:col-span-4 space-y-6">
            {/* 3-Step Visual Flow */}
            <div className="rounded-2xl bg-white border border-slate-200/80 shadow-sm p-6">
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 flex items-center gap-2 mb-5">
                <Sparkles className="w-4 h-4 text-orange-600" aria-hidden="true" />
                How AI Triage Works
              </h3>
              <ol className="space-y-4">
                {[
                  {
                    step: '01',
                    title: 'Speak or Type Naturally',
                    desc: 'Report in Kannada, Hindi, English, Kanglish, or Hinglish using text or voice.',
                    icon: MessageSquareText,
                  },
                  {
                    step: '02',
                    title: 'Gemini AI Verification & Routing',
                    desc: 'Filters spam, summarizes in English, detects duplicates, and routes to the right agency.',
                    icon: ShieldCheck,
                  },
                  {
                    step: '03',
                    title: 'Live SLA & Officer Escalation',
                    desc: 'Assigns priority (2h–72h SLA) and escalates automatically if overdue.',
                    icon: Clock,
                  },
                ].map((item) => (
                  <li key={item.step} className="flex items-start gap-3.5">
                    <div className="w-9 h-9 rounded-xl bg-slate-900 text-orange-400 font-mono text-xs font-bold flex items-center justify-center shrink-0">
                      {item.step}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900">{item.title}</p>
                      <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{item.desc}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            {/* Clickable Language Badges */}
            <div className="rounded-2xl bg-white border border-slate-200/80 shadow-sm p-6">
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 flex items-center gap-2 mb-3">
                <Globe className="w-4 h-4 text-orange-600" aria-hidden="true" />
                Live Language Support
              </h3>
              <p className="text-xs text-slate-500 mb-4">
                Click any language below to switch form placeholders, samples, and voice locale.
              </p>
              <div className="grid grid-cols-3 gap-2">
                {LANGUAGES.map((lang) => {
                  const active = selectedLang.id === lang.id;
                  return (
                    <button
                      key={lang.id}
                      type="button"
                      onClick={() => handleLanguageSelect(lang)}
                      className={`p-3 rounded-xl border text-center transition-all ${
                        active
                          ? 'bg-orange-50 border-orange-300 text-orange-800 shadow-sm'
                          : 'bg-slate-50/70 border-slate-200/80 text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <span className="block text-sm font-bold font-multilingual">{lang.nativeLabel}</span>
                      <span className="block text-[10px] font-mono text-slate-500 mt-0.5">{lang.locale}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Supported Bengaluru Agencies */}
            <div className="rounded-2xl bg-white border border-slate-200/80 shadow-sm p-6">
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 flex items-center gap-2 mb-4">
                <Building2 className="w-4 h-4 text-orange-600" aria-hidden="true" />
                Bengaluru Civic Agencies
              </h3>
              <div className="space-y-2.5">
                {departments.map((dept) => (
                  <div
                    key={dept.dept_code}
                    className="p-3 rounded-xl bg-slate-50/80 border border-slate-200/70 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-extrabold text-slate-900 tracking-wide">
                          {dept.dept_code}
                        </span>
                        {dept.overloaded === true && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-700">
                            High Load
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5 leading-snug">
                        {dept.description}
                      </p>
                    </div>
                    {typeof dept.active_tickets === 'number' && (
                      <span className="text-[11px] font-mono font-semibold text-slate-600 bg-white border border-slate-200 px-2 py-0.5 rounded-md shrink-0">
                        {dept.active_tickets} active
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
