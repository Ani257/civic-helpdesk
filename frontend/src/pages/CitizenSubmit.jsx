import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Send, Loader2, AlertCircle, CheckCircle, FileText } from 'lucide-react';
import api from '../api';

const DEPARTMENTS = [
  { code: 'GENERAL', name: 'General Civic Services', description: 'Other public civic issues' },
  { code: 'BBMP', name: 'Bruhat Bengaluru Mahanagara Palike', description: 'Roads, potholes, garbage, drainage, footpaths, trees' },
  { code: 'BESCOM', name: 'Bengaluru Electricity Supply Company', description: 'Power cuts, fallen electric wires, transformer sparks, streetlights' },
  { code: 'BWSSB', name: 'Bangalore Water Supply and Sewerage Board', description: 'Water supply, pipe leaks, sewage overflow, water contamination' },
  { code: 'BTP', name: 'Bengaluru Traffic Police', description: 'Traffic signals, traffic hazards, road obstructions' },
];

export default function CitizenSubmit() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    text: '',
    location_area: 'Bengaluru',
    department: 'GENERAL',
  });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(null);
  const [loading, setLoading] = useState(false);
  const [submittedTicket, setSubmittedTicket] = useState(null);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (error) setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await api.submitComplaint(formData);
      setSubmittedTicket(response.ticket);
      setSuccess('Complaint submitted successfully!');
      setFormData({ text: '', location_area: 'Bengaluru', department: 'GENERAL' });
    } catch (err) {
      setError(err.message || 'Failed to submit complaint. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleTrack = () => {
    if (submittedTicket) {
      navigate(`/lookup?t=${submittedTicket.ticket_id}`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Submit a Civic Complaint</h1>
        <p className="text-gray-600">Report issues in your area — we'll route it to the right department</p>
      </div>

      {success && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-4 flex items-start gap-3" role="alert">
          <CheckCircle className="w-5 h-5 text-green-600 mt-0.5 flex-shrink-0" aria-hidden="true" />
          <div>
            <p className="font-medium text-green-800">{success}</p>
            {submittedTicket && (
              <div className="mt-3 p-3 bg-white rounded border border-green-100">
                <p className="text-sm text-gray-600">
                  <span className="font-medium text-gray-900">Ticket ID:</span>{' '}
                  <code className="font-mono text-blue-700">{submittedTicket.ticket_id}</code>
                </p>
                <p className="text-sm text-gray-600 mt-1">
                  <span className="font-medium text-gray-900">Department:</span> {submittedTicket.department}
                </p>
                <p className="text-sm text-gray-600 mt-1">
                  <span className="font-medium text-gray-900">Status:</span>{' '}
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                    {submittedTicket.status}
                  </span>
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start gap-3" role="alert">
          <AlertCircle className="w-5 h-5 text-red-600 mt-0.5 flex-shrink-0" aria-hidden="true" />
          <p className="text-red-800">{error}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-6" noValidate>
        <div>
          <label htmlFor="text" className="block text-sm font-medium text-gray-700 mb-2">
            Describe the Issue <span className="text-red-500" aria-hidden="true">*</span>
          </label>
          <textarea
            id="text"
            name="text"
            required
            minLength={3}
            rows={5}
            value={formData.text}
            onChange={handleChange}
            placeholder="Describe the civic issue in detail (e.g., 'Large pothole on MG Road near Metro station causing traffic congestion')"
            className={`w-full px-4 py-3 border rounded-lg text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition ${error ? 'border-red-300' : 'border-gray-300'}`}
            aria-describedby="text-hint"
            aria-invalid={!!error}
          />
          <p id="text-hint" className="mt-1 text-xs text-gray-500">Minimum 3 characters. Be specific about location and issue.</p>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          <div>
            <label htmlFor="location_area" className="block text-sm font-medium text-gray-700 mb-2">
              Area / Locality <span className="text-red-500" aria-hidden="true">*</span>
            </label>
            <input
              type="text"
              id="location_area"
              name="location_area"
              required
              value={formData.location_area}
              onChange={handleChange}
              placeholder="e.g., Koramangala, Whitefield, MG Road"
              className="w-full px-4 py-3 border border-gray-300 rounded-lg text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
            />
          </div>

          <div>
            <label htmlFor="department" className="block text-sm font-medium text-gray-700 mb-2">
              Department <span className="text-red-500" aria-hidden="true">*</span>
            </label>
            <select
              id="department"
              name="department"
              required
              value={formData.department}
              onChange={handleChange}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition appearance-none bg-white"
            >
              {DEPARTMENTS.map(dept => (
                <option key={dept.code} value={dept.code}>
                  {dept.code} — {dept.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="bg-gray-50 rounded-lg p-4">
          <p className="text-sm font-medium text-gray-700 mb-2">Department Guide</p>
          <div className="space-y-1 text-xs text-gray-600">
            {DEPARTMENTS.map(dept => (
              <div key={dept.code} className="flex gap-2">
                <span className="font-medium text-gray-900 w-20">{dept.code}</span>
                <span>{dept.description}</span>
              </div>
            ))}
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full md:w-auto px-8 py-3 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition flex items-center justify-center gap-2"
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

      {submittedTicket && !loading && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-center">
          <p className="text-blue-800 font-medium mb-3">Your complaint has been submitted successfully!</p>
          <button
            onClick={handleTrack}
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition"
          >
            <FileText className="w-4 h-4" aria-hidden="true" />
            Track This Complaint
          </button>
        </div>
      )}
    </div>
  );
}