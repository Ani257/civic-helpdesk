/**
 * Mock API for frontend development and testing without a backend.
 * All functions simulate network delay and use sessionStorage for persistence.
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

// Mock API functions
export const mockApi = {
  /**
   * Health check endpoint
   */
  async getHealth() {
    await delay(100);
    return { status: 'ok', database: 'connected (mock)' };
  },

  /**
   * Get list of departments
   */
  async getDepartments() {
    await delay(100);
    return [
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
  },

  /**
   * Submit a new complaint
   * @param {Object} payload - { text, location_area, department, selected_language?, input_mode? }
   */
  async submitComplaint(payload) {
    await delay(500);
    const ticketId = generateTicketId();
    const now = new Date().toISOString();
    const ticket = {
      ticket_id: ticketId,
      original_text: payload.text,
      location_area: payload.location_area,
      citizen_selected_department: payload.department,
      department: payload.department,
      department_assignment_source: 'Citizen Selected',
      selected_language: payload.selected_language || 'English',
      input_mode: payload.input_mode || 'text',
      detected_language: null,
      english_summary: null,
      category: null,
      urgency_code: null,
      urgency_label: null,
      sla_hours: null,
      sla_deadline: null,
      triage_status: 'Not Started',
      status: 'Open',
      is_duplicate: false,
      duplicate_of: null,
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

    return { accepted: true, ticket };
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
   * Get all complaints (admin only)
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
    // Ensure backward compatibility for legacy tickets
    return complaints.map(ticket => ({
      ...ticket,
      selected_language: ticket.selected_language ?? 'English',
      input_mode: ticket.input_mode ?? 'text',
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
};

export default mockApi;