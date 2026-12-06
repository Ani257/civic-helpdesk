/**
 * Mock API for frontend development and testing without a backend.
 * All functions simulate network delay and use sessionStorage for persistence.
 * Mock behavior mirrors verified backend contract from origin/backend.
 */

// Default mock admin passcode
export const MOCK_ADMIN_PASSCODE = 'admin123';

// Generate a mock ticket ID
function generateTicketId() {
  const year = new Date().getFullYear();
  const seq = String(Math.floor(Math.random() * 10000)).padStart(4, '0');
  return `CIV-${year}-${seq}`;
}

// Get stored complaints from sessionStorage
function getStoredComplaints() {
  try {
    return JSON.parse(sessionStorage.getItem('mockComplaints') || '[]');
  } catch {
    return [];
  }
}

// Save complaints to sessionStorage
function saveComplaints(complaints) {
  sessionStorage.setItem('mockComplaints', JSON.stringify(complaints));
}

// Simulate network delay
function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// --- Mock AI Triage Simulation ---
// NOTE: This is a deterministic keyword-based mock, NOT Gemini AI.
// It produces representative test cases for development only.

function simulateAITriage(payload) {
  const text = (payload.text || '').toLowerCase();
  const citizenDept = payload.department;

  // Simulate rejection for gibberish/spam (keyword-based heuristic)
  const rejectionKeywords = ['gibberish', 'masala dosa', 'asdfg', 'recipe', 'joke', 'spam', 'test only'];
  if (rejectionKeywords.some(k => text.includes(k)) || text.trim().length < 10) {
    return {
      accepted: false,
      reason: 'The message is not a civic complaint.',
      message: 'Please submit a valid civic complaint related to roads, water, electricity, garbage, or traffic.',
      triage_status: 'Rejected',
    };
  }

  // Determine urgency code and SLA (matches backend E/A1/A2/A3 mapping)
  let urgency_code = 'A2';
  let urgency_label = 'Normal';
  let sla_hours = 48;

  if (text.includes('live wire') || text.includes('electrical wire') || text.includes('spark') ||
      text.includes('fire') || text.includes('gas leak') || text.includes('flood') ||
      text.includes('open manhole') || text.includes('dangerous') || text.includes('hazard')) {
    urgency_code = 'E';
    urgency_label = 'Emergency';
    sla_hours = 2;
  } else if (text.includes('no water') || text.includes('water supply') || text.includes('power cut') ||
             text.includes('electricity outage') || text.includes('major road') || text.includes('blocked')) {
    urgency_code = 'A1';
    urgency_label = 'Urgent';
    sla_hours = 12;
  } else if (text.includes('minor') || text.includes('maintenance') || text.includes('request') ||
             text.includes('suggestion') || text.includes('feedback')) {
    urgency_code = 'A3';
    urgency_label = 'Low';
    sla_hours = 72;
  }

  // AI department routing (keyword-based, mirrors backend logic)
  let aiDepartment = citizenDept;
  let assignmentSource = 'Citizen Selected';

  if (text.includes('electric') || text.includes('wire') || text.includes('power') ||
      text.includes('streetlight') || text.includes('transformer')) {
    aiDepartment = 'BESCOM';
    assignmentSource = 'AI Routed';
  } else if (text.includes('water') || text.includes('sewage') || text.includes('pipe') ||
             text.includes('leak') || text.includes('supply')) {
    aiDepartment = 'BWSSB';
    assignmentSource = 'AI Routed';
  } else if (text.includes('traffic') || text.includes('signal') || text.includes('parking') ||
             text.includes('obstruction') || text.includes('road block')) {
    aiDepartment = 'BTP';
    assignmentSource = 'AI Routed';
  } else if (text.includes('garbage') || text.includes('pothole') || text.includes('drainage') ||
             text.includes('footpath') || text.includes('road')) {
    aiDepartment = 'BBMP';
    assignmentSource = 'AI Routed';
  }

  // Category generation
  let category = 'General Civic Issue';
  if (urgency_code === 'E') {
    if (text.includes('wire') || text.includes('electric') || text.includes('spark')) category = 'Live Wire Hazard';
    else if (text.includes('fire')) category = 'Fire Hazard';
    else if (text.includes('flood')) category = 'Major Flooding';
    else category = 'Life Safety Hazard';
  } else if (urgency_code === 'A1') {
    if (text.includes('water')) category = 'Water Supply Disruption';
    else if (text.includes('power') || text.includes('electricity')) category = 'Power Outage';
    else category = 'Essential Service Outage';
  } else if (urgency_code === 'A3') {
    category = 'Minor Maintenance';
  } else {
    if (text.includes('pothole')) category = 'Pothole';
    else if (text.includes('garbage')) category = 'Garbage Collection';
    else if (text.includes('streetlight')) category = 'Broken Streetlight';
    else category = 'Routine Civic Issue';
  }

  // --- Language handling ---
  // Frontend sends selected_language as display names: "English", "Kannada", "Hindi"
  // Backend model: selected_language: Literal["English", "Kannada", "Hindi"]
  // This mock accepts those exact values.
  const selectedLang = payload.selected_language || 'English';
  let detectedLanguage = 'English';
  let isNonEnglish = false;

  if (selectedLang === 'Kannada' || selectedLang === 'ಕನ್ನಡ') {
    detectedLanguage = 'Kannada';
    isNonEnglish = true;
  } else if (selectedLang === 'Hindi' || selectedLang === 'हिन्दी') {
    detectedLanguage = 'Hindi';
    isNonEnglish = true;
  } else if (selectedLang === 'English') {
    detectedLanguage = 'English';
    isNonEnglish = false;
  } else {
    // Fallback for unexpected values
    detectedLanguage = 'English';
    isNonEnglish = false;
  }

  // English summary (mock translation fallback, clearly labeled)
  const englishSummary = isNonEnglish
    ? `[Mock translation] ${category.toLowerCase()} reported in ${payload.location_area}.`
    : payload.text.slice(0, 200);

  const deadline = new Date(Date.now() + sla_hours * 60 * 60 * 1000).toISOString();

  return {
    accepted: true,
    detected_language: detectedLanguage,
    english_summary: englishSummary,
    category,
    urgency_code,
    urgency_label,
    sla_hours,
    sla_deadline: deadline,
    department: aiDepartment,
    department_assignment_source: assignmentSource,
    triage_status: 'Completed',
  };
}

// --- Duplicate Detection (faithful to backend find_duplicate_parent) ---
// Backend algorithm (origin/backend/operations.py):
// 1. _normalize: re.findall(r"\w+", value.casefold(), flags=re.UNICODE) -> " ".join()
// 2. _locations_match: normalized equality OR space-padded containment
// 3. _text_similarity: max(SequenceMatcher.ratio(), Jaccard token overlap) >= 0.55
// 4. 72-hour lookback, same department, active non-duplicate parents only

function _normalize(value) {
  if (!value) return '';
  // Unicode-aware: match word characters (equivalent to \w with re.UNICODE)
  // JavaScript \w in regex with 'u' flag matches Unicode word chars
  return value
    .toLocaleLowerCase()  // Unicode case folding equivalent to str.casefold()
    .match(/[\p{L}\p{N}_]+/gu)  // Unicode word characters (letters, numbers, underscore)
    ?.join(' ') || '';
}

function _locationsMatch(first, second) {
  const left = _normalize(first);
  const right = _normalize(second);
  if (!left || !right) return false;
  // Space-padded containment: " left " in " right " OR exact equality
  return left === right || ` ${left} `.includes(` ${right} `) || ` ${right} `.includes(` ${left} `);
}

// SequenceMatcher.ratio() equivalent using longest common subsequence
// Python's difflib.SequenceMatcher computes 2*M / T where M = matches, T = total length
function _sequenceMatcherRatio(a, b) {
  if (!a || !b) return 0;
  if (a === b) return 1;

  // Dynamic programming for longest common subsequence (LCS)
  const m = a.length;
  const n = b.length;
  const dp = Array(m + 1).fill(0).map(() => Array(n + 1).fill(0));

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (a[i - 1] === b[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
      }
    }
  }

  const lcsLength = dp[m][n];
  // Ratio = 2 * LCS / (len(a) + len(b))  -- matches SequenceMatcher.ratio()
  return (2 * lcsLength) / (m + n);
}

function _textSimilarity(first, second) {
  const left = _normalize(first);
  const right = _normalize(second);
  if (!left || !right) return 0;

  // SequenceMatcher ratio on normalized strings
  const sequenceScore = _sequenceMatcherRatio(left, right);

  // Jaccard token overlap
  const leftTokens = new Set(left.split(/\s+/).filter(Boolean));
  const rightTokens = new Set(right.split(/\s+/).filter(Boolean));
  const union = new Set([...leftTokens, ...rightTokens]);
  const intersection = new Set([...leftTokens].filter(x => rightTokens.has(x)));
  const tokenScore = union.size ? intersection.size / union.size : 0;

  // Backend uses max(sequence_score, token_score)
  return Math.max(sequenceScore, tokenScore);
}

function simulateDuplicateDetection(payload, existingComplaints, category) {
  const text = payload.text || '';
  const location = payload.location_area || '';
  const now = new Date();
  const cutoff = new Date(now.getTime() - 72 * 60 * 60 * 1000); // 72-hour lookback

  // Normalize new issue text (uses english_summary or original_text)
  const newIssueText = payload.english_summary || text;

  for (const existing of existingComplaints) {
    // Only active, non-duplicate tickets within 72 hours
    if (existing.status !== 'Open' && existing.status !== 'In Progress') continue;
    if (existing.is_duplicate) continue;

    const existingCreated = new Date(existing.created_at);
    if (existingCreated < cutoff || existingCreated > now) continue;

    // Same department
    if (existing.department !== payload.department) continue;

    // Location matching (backend _locations_match)
    if (!_locationsMatch(location, existing.location_area)) continue;

    // Category matching (normalized equality)
    const existingCategory = _normalize(existing.category);
    const newCategory = _normalize(category);
    const sameCategory = newCategory && existingCategory && newCategory === existingCategory;

    // Text similarity (backend _text_similarity >= 0.55)
    const existingIssueText = existing.english_summary || existing.original_text || '';
    const similarText = _textSimilarity(newIssueText, existingIssueText) >= 0.55;

    if (sameCategory || similarText) {
      return existing.ticket_id;
    }
  }
  return null;
}

// --- Department Workload (matches backend get_department_workload) ---
function calculateWorkload(baseDepartments, complaints) {
  return baseDepartments.map(dept => {
    const activeTickets = complaints.filter(c =>
      c.department === dept.dept_code &&
      ['Open', 'In Progress'].includes(c.status)
    ).length;

    const percentage = dept.max_capacity > 0
      ? Math.round((activeTickets / dept.max_capacity) * 100 * 10) / 10
      : 0;

    let loadStatus;
    if (percentage < 70) loadStatus = 'Normal';
    else if (percentage < 100) loadStatus = 'High';
    else loadStatus = 'Overloaded';

    return {
      ...dept,
      active_tickets: activeTickets,
      workload_percentage: percentage,
      load_status: loadStatus,
    };
  });
}

// --- Mock API Functions ---
export const mockApi = {
  /**
   * Health check endpoint
   */
  async getHealth() {
    await delay(100);
    return { status: 'ok', database: 'connected (mock)' };
  },

  /**
   * Get list of departments with workload metrics
   */
  async getDepartments() {
    await delay(100);
    const baseDepartments = [
      {
        dept_code: 'BBMP',
        name: 'Bruhat Bengaluru Mahanagara Palike',
        description: 'Roads, potholes, garbage, drainage, footpaths, trees',
        max_capacity: 20,
        active_tickets: 5,
        avg_resolution_hours: 4.0,
      },
      {
        dept_code: 'BESCOM',
        name: 'Bengaluru Electricity Supply Company',
        description: 'Power cuts, fallen electric wires, transformer sparks, streetlights',
        max_capacity: 20,
        active_tickets: 3,
        avg_resolution_hours: 3.5,
      },
      {
        dept_code: 'BWSSB',
        name: 'Bangalore Water Supply and Sewerage Board',
        description: 'Water supply, pipe leaks, sewage overflow, water contamination',
        max_capacity: 20,
        active_tickets: 2,
        avg_resolution_hours: 5.0,
      },
      {
        dept_code: 'BTP',
        name: 'Bengaluru Traffic Police',
        description: 'Traffic signals, traffic hazards, road obstructions',
        max_capacity: 20,
        active_tickets: 4,
        avg_resolution_hours: 2.5,
      },
      {
        dept_code: 'GENERAL',
        name: 'General Civic Services',
        description: 'Other public civic issues',
        max_capacity: 20,
        active_tickets: 1,
        avg_resolution_hours: 6.0,
      },
    ];

    const complaints = getStoredComplaints();
    return calculateWorkload(baseDepartments, complaints);
  },

  /**
   * Submit a new complaint with AI triage simulation
   * Rejected submissions do NOT generate a ticket ID or advance the counter.
   * @param {Object} payload - { text, location_area, department, selected_language?, input_mode? }
   */
  async submitComplaint(payload) {
    await delay(500);

    // Simulate AI triage
    const aiResult = simulateAITriage(payload);

    // Handle rejection - NO ticket ID generated
    if (!aiResult.accepted) {
      return {
        accepted: false,
        reason: aiResult.reason,
        message: aiResult.message,
      };
    }

    // Check for duplicates against existing stored complaints
    const existingComplaints = getStoredComplaints();
    const duplicateOf = simulateDuplicateDetection(payload, existingComplaints, aiResult.category);

    const ticketId = generateTicketId();
    const now = new Date().toISOString();

    const ticket = {
      ticket_id: ticketId,
      original_text: payload.text,
      location_area: payload.location_area,
      citizen_selected_department: payload.department,
      department: aiResult.department,
      department_assignment_source: aiResult.department_assignment_source,
      selected_language: payload.selected_language || 'English',
      input_mode: payload.input_mode || 'text',
      detected_language: aiResult.detected_language,
      english_summary: aiResult.english_summary,
      category: aiResult.category,
      urgency_code: aiResult.urgency_code,
      urgency_label: aiResult.urgency_label,
      sla_hours: aiResult.sla_hours,
      sla_deadline: aiResult.sla_deadline,
      triage_status: aiResult.triage_status,
      status: 'Open',
      is_duplicate: !!duplicateOf,
      duplicate_of: duplicateOf,
      escalation_level: 1,
      assigned_officer_role: 'Junior Engineer (JE)',
      escalated: false,
      created_at: now,
      updated_at: now,
      resolved_at: null,
    };

    const existing = getStoredComplaints();
    existing.unshift(ticket);
    saveComplaints(existing);

    // Include acknowledgement field matching backend ComplaintAccepted model
    const acknowledgement = `Your complaint has been registered. Ticket ID: ${ticketId}.`;

    return { accepted: true, acknowledgement, ticket };
  },

  /**
   * Get a single complaint by ticket ID
   * @param {string} ticketId
   */
  async getComplaint(ticketId) {
    await delay(200);
    const complaints = getStoredComplaints();
    const ticket = complaints.find(c => c.ticket_id === ticketId);
    if (!ticket) {
      const err = new Error('Ticket not found');
      err.status = 404;
      throw err;
    }
    // Ensure backward compatibility for legacy tickets
    return {
      ...ticket,
      selected_language: ticket.selected_language ?? 'English',
      input_mode: ticket.input_mode ?? 'text',
      detected_language: ticket.detected_language ?? null,
      english_summary: ticket.english_summary ?? null,
      category: ticket.category ?? null,
      urgency_code: ticket.urgency_code ?? null,
      urgency_label: ticket.urgency_label ?? null,
      sla_hours: ticket.sla_hours ?? null,
      sla_deadline: ticket.sla_deadline ?? null,
      triage_status: ticket.triage_status ?? 'Not Started',
      department_assignment_source: ticket.department_assignment_source ?? 'Citizen Selected',
      is_duplicate: ticket.is_duplicate ?? false,
      duplicate_of: ticket.duplicate_of ?? null,
      escalation_level: ticket.escalation_level ?? 1,
      assigned_officer_role: ticket.assigned_officer_role ?? 'Junior Engineer (JE)',
      escalated: ticket.escalated ?? false,
    };
  },

  /**
   * Admin login with passcode
   * @param {string} passcode
   */
  async adminLogin(passcode) {
    await delay(200);
    if (passcode !== MOCK_ADMIN_PASSCODE) {
      const err = new Error('Invalid admin passcode');
      err.status = 401;
      throw err;
    }
    return { authenticated: true };
  },

  /**
   * Get all complaints (admin only) with workload metrics
   * @param {string} passcode
   */
  async getAdminComplaints(passcode) {
    await delay(200);
    if (passcode !== MOCK_ADMIN_PASSCODE) {
      const err = new Error('Invalid admin passcode');
      err.status = 401;
      throw err;
    }
    const complaints = getStoredComplaints();
    return complaints.map(ticket => ({
      ...ticket,
      selected_language: ticket.selected_language ?? 'English',
      input_mode: ticket.input_mode ?? 'text',
      detected_language: ticket.detected_language ?? null,
      english_summary: ticket.english_summary ?? null,
      category: ticket.category ?? null,
      urgency_code: ticket.urgency_code ?? null,
      urgency_label: ticket.urgency_label ?? null,
      sla_hours: ticket.sla_hours ?? null,
      sla_deadline: ticket.sla_deadline ?? null,
      triage_status: ticket.triage_status ?? 'Not Started',
      department_assignment_source: ticket.department_assignment_source ?? 'Citizen Selected',
      is_duplicate: ticket.is_duplicate ?? false,
      duplicate_of: ticket.duplicate_of ?? null,
      escalation_level: ticket.escalation_level ?? 1,
      assigned_officer_role: ticket.assigned_officer_role ?? 'Junior Engineer (JE)',
      escalated: ticket.escalated ?? false,
    }));
  },

  /**
   * Update complaint status (admin only)
   * @param {string} ticketId
   * @param {string} status - 'Open', 'In Progress', or 'Resolved'
   * @param {string} passcode
   */
  async updateComplaintStatus(ticketId, status, passcode) {
    await delay(200);
    if (passcode !== MOCK_ADMIN_PASSCODE) {
      const err = new Error('Invalid admin passcode');
      err.status = 401;
      throw err;
    }

    const complaints = getStoredComplaints();
    const idx = complaints.findIndex(c => c.ticket_id === ticketId);
    if (idx === -1) {
      const err = new Error('Ticket not found');
      err.status = 404;
      throw err;
    }

    const now = new Date().toISOString();
    complaints[idx] = {
      ...complaints[idx],
      status,
      updated_at: now,
      resolved_at: status === 'Resolved' ? now : null,
    };
    saveComplaints(complaints);

    return { updated: true, ticket: complaints[idx] };
  },

  /**
   * Manual escalation by admin (Objective 4)
   * Matches backend: max level 3, blocked for resolved tickets.
   * @param {string} ticketId
   * @param {string} passcode
   */
  async escalateComplaint(ticketId, passcode) {
    await delay(200);
    if (passcode !== MOCK_ADMIN_PASSCODE) {
      const err = new Error('Invalid admin passcode');
      err.status = 401;
      throw err;
    }

    const complaints = getStoredComplaints();
    const idx = complaints.findIndex(c => c.ticket_id === ticketId);
    if (idx === -1) {
      const err = new Error('Ticket not found');
      err.status = 404;
      throw err;
    }

    const currentLevel = complaints[idx].escalation_level || 1;
    if (complaints[idx].status === 'Resolved') {
      const err = new Error('Resolved tickets cannot be escalated');
      err.status = 400;
      throw err;
    }
    if (currentLevel >= 3) {
      const err = new Error('Ticket is already at escalation level 3');
      err.status = 400;
      throw err;
    }

    const newLevel = currentLevel + 1;
    const officerRoles = {
      1: 'Junior Engineer (JE)',
      2: 'Assistant Executive Engineer (AEE)',
      3: 'Executive Engineer (EE)',
    };

    const now = new Date().toISOString();
    complaints[idx] = {
      ...complaints[idx],
      escalation_level: newLevel,
      assigned_officer_role: officerRoles[newLevel] || officerRoles[1],
      escalated: true,
      updated_at: now,
    };
    saveComplaints(complaints);

    // Return exact backend response shape: { escalated: true, ticket: Complaint }
    return { escalated: true, ticket: complaints[idx] };
  },

  /**
   * Run automatic SLA-based escalations (Objective 4)
   * Matches backend run_sla_escalations response shape:
   * { checked: number, escalated_count: number, escalated_ticket_ids: string[] }
   * @param {string} passcode
   */
  async runEscalations(passcode) {
    await delay(200);
    if (passcode !== MOCK_ADMIN_PASSCODE) {
      const err = new Error('Invalid admin passcode');
      err.status = 401;
      throw err;
    }

    const now = new Date();
    const complaints = getStoredComplaints();

    // Find overdue active tickets with sla_deadline
    const overdue = complaints.filter(c =>
      ['Open', 'In Progress'].includes(c.status) &&
      c.sla_deadline &&
      new Date(c.sla_deadline) < now
    );

    const escalatedTicketIds = [];

    for (const ticket of overdue) {
      const deadline = new Date(ticket.sla_deadline);
      const escalationDelay = ticket.sla_hours || 24;
      const targetLevel = now > new Date(deadline.getTime() + escalationDelay * 60 * 60 * 1000) ? 3 : 2;
      const currentLevel = ticket.escalation_level || 1;

      if (targetLevel <= currentLevel) continue;

      // Update ticket
      const idx = complaints.findIndex(c => c.ticket_id === ticket.ticket_id);
      if (idx !== -1) {
        const officerRoles = {
          1: 'Junior Engineer (JE)',
          2: 'Assistant Executive Engineer (AEE)',
          3: 'Executive Engineer (EE)',
        };
        complaints[idx] = {
          ...complaints[idx],
          escalation_level: targetLevel,
          assigned_officer_role: officerRoles[targetLevel],
          escalated: true,
          updated_at: now.toISOString(),
        };
        escalatedTicketIds.push(ticket.ticket_id);
      }
    }

    saveComplaints(complaints);

    // Return exact backend response shape
    return {
      checked: overdue.length,
      escalated_count: escalatedTicketIds.length,
      escalated_ticket_ids: escalatedTicketIds,
    };
  },
};

export default mockApi;